import {
	AdditiveBlending,
	BoxGeometry,
	BufferGeometry,
	Color,
	DirectionalLight,
	Float32BufferAttribute,
	Fog,
	Group,
	HemisphereLight,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	Object3D,
	PlaneGeometry,
	PointLight,
	Points,
	PointsMaterial,
	Scene,
	Sprite,
	SpriteMaterial,
	Vector3,
} from 'three';
import { Assets } from './assets';
import { AABB } from './collision';
import { ARENA_HALF, WALL_HEIGHT } from './config';
import {
	crateTexture,
	earthTexture,
	gratingTexture,
	jumpPadTexture,
	lowWallTexture,
	padTexture,
	pillarTexture,
	stepTexture,
	wallTexture,
} from './textures';

/** BoxGeometry con UVs escaladas al tamaño de cada cara para que la textura repita con tamaño constante. */
function tiledBox(w: number, h: number, d: number, tile: number): BoxGeometry {
	const geo = new BoxGeometry(w, h, d);
	const uv = geo.attributes.uv;
	// orden de caras: +x, -x, +y, -y, +z, -z (4 vértices por cara)
	const faceDims: [number, number][] = [
		[d, h],
		[d, h],
		[w, d],
		[w, d],
		[w, h],
		[w, h],
	];
	for (let f = 0; f < 6; f++) {
		for (let v = 0; v < 4; v++) {
			const i = f * 4 + v;
			uv.setXY(i, uv.getX(i) * (faceDims[f][0] / tile), uv.getY(i) * (faceDims[f][1] / tile));
		}
	}
	return geo;
}

/** Forma de subir a una plataforma: escalera (se camina) o plataforma de salto */
export interface NavAccess {
	kind: 'walk' | 'jump';
	bottom: Vector3;
	top: Vector3;
}

/** Zona elevada a la que los enemigos saben llegar */
export interface Platform {
	name: string;
	minX: number;
	maxX: number;
	minZ: number;
	maxZ: number;
	topY: number;
	accesses: NavAccess[];
}

export interface JumpPad {
	pos: Vector3;
	target: Vector3;
	radius: number;
	/** Tiempo de vuelo del salto */
	flightTime: number;
	mesh: Mesh;
}

export class Level {
	readonly group = new Group();
	/** Colisiones. Las cajas rompibles añaden/quitan las suyas en tiempo de juego. */
	readonly colliders: AABB[] = [];
	/** Mallas contra las que impactan las balas */
	readonly staticMeshes: Object3D[] = [];
	readonly spawnPads: Vector3[] = [];
	readonly platforms: Platform[] = [];
	readonly jumpPads: JumpPad[] = [];
	/** Posiciones (base) donde aparecen cajas rompibles */
	readonly crateSpots: Vector3[] = [];
	private padMeshes: Mesh[] = [];
	private padLights: PointLight[] = [];
	private earth: Sprite;

	constructor(scene: Scene, assets: Assets) {
		const bg = new Color(0x05040f);
		scene.background = bg;
		scene.fog = new Fog(bg, 22, 75);
		scene.add(this.group);

		// --- luces
		this.group.add(new HemisphereLight(0xb8c4ff, 0x3a3040, 2.2));
		const sun = new DirectionalLight(0xfff1d6, 2.4);
		sun.position.set(20, 40, 10);
		this.group.add(sun);

		// --- suelo
		const floorTex = assets.floorTexture.clone();
		floorTex.needsUpdate = true;
		floorTex.repeat.set(ARENA_HALF / 4, ARENA_HALF / 4);
		const floor = new Mesh(new PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2), new MeshLambertMaterial({ map: floorTex, color: 0xb8b0a8 }));
		floor.rotation.x = -Math.PI / 2;
		this.group.add(floor);
		this.staticMeshes.push(floor);

		// --- materiales
		const wallMat = new MeshLambertMaterial({ map: wallTexture() });
		const pillarMat = new MeshLambertMaterial({ map: pillarTexture() });
		const crateMat = new MeshLambertMaterial({ map: crateTexture() });
		const lowMat = new MeshLambertMaterial({ map: lowWallTexture() });
		const gratingMat = new MeshLambertMaterial({ map: gratingTexture() });
		const stepMat = new MeshLambertMaterial({ map: stepTexture() });

		// --- muros perimetrales
		const t = 2;
		const L = ARENA_HALF * 2 + t * 2;
		this.addBox(0, WALL_HEIGHT / 2, -ARENA_HALF - t / 2, L, WALL_HEIGHT, t, wallMat, 3.5);
		this.addBox(0, WALL_HEIGHT / 2, ARENA_HALF + t / 2, L, WALL_HEIGHT, t, wallMat, 3.5);
		this.addBox(-ARENA_HALF - t / 2, WALL_HEIGHT / 2, 0, t, WALL_HEIGHT, L, wallMat, 3.5);
		this.addBox(ARENA_HALF + t / 2, WALL_HEIGHT / 2, 0, t, WALL_HEIGHT, L, wallMat, 3.5);

		// --- balcones norte y sur con dos escaleras cada uno
		for (const side of [-1, 1]) this.buildBalcony(side, gratingMat, stepMat, wallMat);

		// --- torres este y oeste (se sube con plataformas de salto)
		for (const side of [-1, 1]) this.buildTower(side, pillarMat, gratingMat);

		// --- zigurat central (pirámide escalonada, se sube caminando)
		const tiers = [14, 10.6, 7.2, 3.8];
		tiers.forEach((size, i) => this.addBox(0, (0.4 * (i + 1)) / 2, 0, size, 0.4 * (i + 1), size, stepMat, 0.4));
		this.crateSpots.push(new Vector3(0, 1.6, 0));

		// --- pilares
		const pillarH = 4.2;
		for (const [x, z] of [
			[-12, -12], [12, -12], [-12, 12], [12, 12],
		]) {
			this.addBox(x, pillarH / 2, z, 2.4, pillarH, 2.4, pillarMat, 2.4);
		}

		// --- cajas fijas: pilas escalonadas por las que se puede trepar saltando
		const c = 1.2;
		const stacks: [number, number, number][] = [
			[18.8, 18, 1], [20, 18, 2], [20, 19.2, 1],
			[-18.8, -18, 1], [-20, -18, 2], [-20, -19.2, 1],
			[-20, 18, 1], [20, -18, 1],
			[27, 12, 2], [27, 10.8, 1], [25.8, 12, 1], [27, 13.2, 3],
			[-27, -12, 2], [-27, -10.8, 1], [-25.8, -12, 1], [-27, -13.2, 3],
		];
		for (const [x, z, n] of stacks) {
			for (let s = 0; s < n; s++) this.addBox(x, c / 2 + s * c, z, c, c, c, crateMat, c);
		}

		// --- muretes de cobertura
		this.addBox(0, 0.6, -11, 5, 1.2, 0.8, lowMat, 1.2);
		this.addBox(0, 0.6, 11, 5, 1.2, 0.8, lowMat, 1.2);
		for (const [x, z] of [
			[17, 15], [-17, -15], [17, -15], [-17, 15],
		]) {
			this.addBox(x, 0.6, z, 5, 1.2, 0.8, lowMat, 1.2);
		}

		// --- huecos de cajas rompibles a ras de suelo
		for (const [x, z] of [
			[4, 16], [-4, -16], [16, -8], [-16, 8], [24, -22], [-24, 22],
		]) {
			this.crateSpots.push(new Vector3(x, 0, z));
		}

		// --- portales de aparición (esquinas + uno en cada balcón)
		const padMat = new MeshBasicMaterial({ map: padTexture(), transparent: true, depthWrite: false, alphaTest: 0.1 });
		for (const [x, y, z, color] of [
			[-27, 0, -27, 0xff3cf2], [27, 0, -27, 0xff3cf2], [-27, 0, 27, 0xff3cf2], [27, 0, 27, 0xff3cf2],
			[0, 3.2, -29, 0xaa44ff], [0, 3.2, 29, 0xaa44ff],
		]) {
			const pad = new Mesh(new PlaneGeometry(3.4, 3.4), padMat);
			pad.rotation.x = -Math.PI / 2;
			pad.position.set(x, y + 0.02, z);
			this.group.add(pad);
			this.padMeshes.push(pad);
			const light = new PointLight(color, 12, 9, 2);
			light.position.set(x, y + 1.2, z);
			this.group.add(light);
			this.padLights.push(light);
			this.spawnPads.push(new Vector3(x, y, z));
		}

		// --- cielo: estrellas + tierra
		const starPos: number[] = [];
		for (let i = 0; i < 700; i++) {
			const theta = Math.random() * Math.PI * 2;
			const phi = Math.acos(Math.random() * 0.95);
			const r = 180;
			starPos.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 5, r * Math.sin(phi) * Math.sin(theta));
		}
		const starGeo = new BufferGeometry();
		starGeo.setAttribute('position', new Float32BufferAttribute(starPos, 3));
		const stars = new Points(starGeo, new PointsMaterial({ color: 0xffffff, size: 1, sizeAttenuation: false, fog: false }));
		this.group.add(stars);

		this.earth = new Sprite(new SpriteMaterial({ map: earthTexture(), fog: false, depthWrite: false }));
		this.earth.scale.setScalar(26);
		this.earth.position.set(-90, 60, -120);
		this.group.add(this.earth);

		// borde luminoso sobre los muros
		const trimMat = new MeshBasicMaterial({ color: 0xff3cf2, blending: AdditiveBlending, transparent: true, opacity: 0.6 });
		for (const [x, z, w, d] of [
			[0, -ARENA_HALF, L, 0.15], [0, ARENA_HALF, L, 0.15], [-ARENA_HALF, 0, 0.15, L], [ARENA_HALF, 0, 0.15, L],
		]) {
			const trim = new Mesh(new BoxGeometry(w, 0.12, d), trimMat);
			trim.position.set(x, WALL_HEIGHT - 0.3, z);
			this.group.add(trim);
		}
	}

	/** Balcón pegado al muro norte (side=-1) o sur (side=1), altura 3.2, con dos escaleras */
	private buildBalcony(side: number, deckMat: MeshLambertMaterial, stepMat: MeshLambertMaterial, wallMat: MeshLambertMaterial): void {
		const topY = 3.2;
		const depth = 7;
		const halfW = 16;
		const edgeZ = side * (ARENA_HALF - depth); // borde delantero (z = ±25)
		const centerZ = side * (ARENA_HALF - depth / 2);
		this.addBox(0, topY / 2, centerZ, halfW * 2, topY, depth, deckMat, 1.6);

		const platform: Platform = {
			name: side < 0 ? 'balcón norte' : 'balcón sur',
			minX: -halfW,
			maxX: halfW,
			minZ: Math.min(edgeZ, side * ARENA_HALF),
			maxZ: Math.max(edgeZ, side * ARENA_HALF),
			topY,
			accesses: [],
		};

		// escaleras: 7 peldaños de 0.4 x 0.6 que bajan hacia el centro
		const stepDepth = 0.6;
		const steps = 7;
		for (const sx of [-11.5, 11.5]) {
			for (let j = 0; j < steps; j++) {
				const h = topY - 0.4 * (j + 1);
				const z = edgeZ - side * (j + 0.5) * stepDepth;
				this.addBox(sx, h / 2, z, 3, h, stepDepth, stepMat, 0.4);
			}
			platform.accesses.push({
				kind: 'walk',
				bottom: new Vector3(sx, 0, edgeZ - side * (steps * stepDepth + 0.8)),
				top: new Vector3(sx, topY, edgeZ + side * 1.2),
			});
		}

		// barandilla en el borde, con huecos en las escaleras
		const railH = 0.7;
		for (const [x0, x1] of [
			[-halfW, -13], [-10, 10], [13, halfW],
		]) {
			this.addBox((x0 + x1) / 2, topY + railH / 2, edgeZ + side * 0.2, x1 - x0, railH, 0.4, wallMat, 1.4);
		}
		this.platforms.push(platform);
		this.crateSpots.push(new Vector3(side * -6, topY, side * 29));
	}

	/** Torre en el este (side=1) u oeste (side=-1), altura 5, con plataforma de salto */
	private buildTower(side: number, wallMat: MeshLambertMaterial, deckMat: MeshLambertMaterial): void {
		const cx = side * 22;
		const topY = 5;
		const size = 6;
		this.addBox(cx, topY / 2, 0, size, topY, size, wallMat, 2.4);
		const deck = new Mesh(new PlaneGeometry(size, size), deckMat);
		deck.rotation.x = -Math.PI / 2;
		deck.position.set(cx, topY + 0.01, 0);
		this.group.add(deck);
		// almenas en las esquinas
		for (const dx of [-1, 1]) {
			for (const dz of [-1, 1]) {
				this.addBox(cx + dx * (size / 2 - 0.5), topY + 0.45, dz * (size / 2 - 0.5), 1, 0.9, 1, wallMat, 1);
			}
		}

		const padPos = new Vector3(side * 15.5, 0, 0);
		const target = new Vector3(cx - side * 1.2, topY, 0);
		const mat = new MeshBasicMaterial({ map: jumpPadTexture(), transparent: true, depthWrite: false, alphaTest: 0.1 });
		const mesh = new Mesh(new PlaneGeometry(2.4, 2.4), mat);
		mesh.rotation.x = -Math.PI / 2;
		mesh.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
		mesh.position.set(padPos.x, 0.03, padPos.z);
		this.group.add(mesh);
		const light = new PointLight(0x5dff7a, 8, 7, 2);
		light.position.set(padPos.x, 1, padPos.z);
		this.group.add(light);
		this.jumpPads.push({ pos: padPos, target, radius: 1.1, flightTime: 0.95, mesh });

		this.platforms.push({
			name: side < 0 ? 'torre oeste' : 'torre este',
			minX: cx - size / 2,
			maxX: cx + size / 2,
			minZ: -size / 2,
			maxZ: size / 2,
			topY,
			accesses: [{ kind: 'jump', bottom: padPos.clone(), top: target.clone() }],
		});
		this.crateSpots.push(new Vector3(cx + side * 1.6, topY, 0));
	}

	private addBox(x: number, y: number, z: number, w: number, h: number, d: number, mat: MeshLambertMaterial, tile: number): void {
		const mesh = new Mesh(tiledBox(w, h, d, tile), mat);
		mesh.position.set(x, y, z);
		this.group.add(mesh);
		this.staticMeshes.push(mesh);
		this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
	}

	/** Plataforma sobre la que está (o justo encima) una posición */
	platformAt(p: Vector3): Platform | null {
		for (const pl of this.platforms) {
			if (p.x >= pl.minX - 0.3 && p.x <= pl.maxX + 0.3 && p.z >= pl.minZ - 0.3 && p.z <= pl.maxZ + 0.3 && p.y >= pl.topY - 0.6) return pl;
		}
		return null;
	}

	/** Altura del punto más alto de geometría bajo una posición (ignora la altura actual) */
	surfaceBelow(p: Vector3, radius: number, maxY = Infinity): number {
		let top = 0;
		for (const b of this.colliders) {
			if (b.maxY > maxY) continue;
			if (p.x + radius < b.minX || p.x - radius > b.maxX || p.z + radius < b.minZ || p.z - radius > b.maxZ) continue;
			if (b.maxY > top) top = b.maxY;
		}
		return top;
	}

	/** Velocidad inicial para que un cuerpo con gravedad g vaya de una plataforma de salto a su destino */
	static launchVelocity(pad: JumpPad, from: Vector3, gravity: number, out = new Vector3()): Vector3 {
		const T = pad.flightTime;
		return out.set((pad.target.x - from.x) / T, (pad.target.y - from.y + 0.5 * gravity * T * T) / T, (pad.target.z - from.z) / T);
	}

	update(time: number): void {
		this.padMeshes.forEach((pad, i) => {
			pad.rotation.z = time * 0.8 + i;
		});
		this.padLights.forEach((light, i) => {
			light.intensity = 10 + Math.sin(time * 3 + i) * 4;
		});
		this.jumpPads.forEach((jp, i) => {
			const s = 1 + Math.sin(time * 6 + i) * 0.06;
			jp.mesh.scale.set(s, s, 1);
		});
	}
}
