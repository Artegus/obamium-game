import {
	Box3,
	CanvasTexture,
	Color,
	DoubleSide,
	Group,
	Material,
	Mesh,
	MeshBasicMaterial,
	MeshLambertMaterial,
	MeshStandardMaterial,
	NearestFilter,
	Object3D,
	RepeatWrapping,
	SRGBColorSpace,
	Texture,
	TextureLoader,
	Vector3,
} from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FLASH_TEXTURE_URL, FLOOR_TEXTURE_URL, OBAMIUM_URL, SkinVariant, WEAPONS, WeaponId } from './config';

type ImageSource = CanvasImageSource & { width: number; height: number };

/** Nombres de material del gltf del Obamium → tamaño máximo de textura pixelada */
const SKIN_PARTS = ['front', 'Material', 'back', 'bottom'] as const;

export interface Skin {
	/** material por nombre de material original del gltf */
	materials: Map<string, Material>;
	flash: Material;
}

export interface Assets {
	/** Pirámide normalizada: base en y=0, altura 1, cara frontal mirando a +Z */
	pyramid: Object3D;
	skins: Record<SkinVariant, Skin>;
	guns: Record<WeaponId, Object3D>;
	flashTexture: Texture;
	floorTexture: Texture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	return [canvas, canvas.getContext('2d', { willReadFrequently: true })!];
}

export function pixelTexture(canvas: HTMLCanvasElement, opts: { flipY?: boolean; repeat?: boolean } = {}): CanvasTexture {
	const tex = new CanvasTexture(canvas);
	tex.magFilter = NearestFilter;
	tex.minFilter = NearestFilter;
	tex.generateMipmaps = false;
	tex.colorSpace = SRGBColorSpace;
	tex.flipY = opts.flipY ?? true;
	if (opts.repeat) {
		tex.wrapS = RepeatWrapping;
		tex.wrapT = RepeatWrapping;
	}
	return tex;
}

/** Reduce una imagen a pocos píxeles y aplica un "filtro de skin". */
function processImage(image: ImageSource, maxSize: number, variant: SkinVariant): HTMLCanvasElement {
	const ratio = Math.min(1, maxSize / Math.max(image.width, image.height));
	const w = Math.max(4, Math.round(image.width * ratio));
	const h = Math.max(4, Math.round(image.height * ratio));
	const [canvas, ctx] = makeCanvas(w, h);
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(image, 0, 0, w, h);
	const img = ctx.getImageData(0, 0, w, h);
	const d = img.data;
	for (let i = 0; i < d.length; i += 4) {
		let r = d[i] / 255;
		let g = d[i + 1] / 255;
		let b = d[i + 2] / 255;
		const lum = 0.299 * r + 0.587 * g + 0.114 * b;
		switch (variant) {
			case 'red':
				[r, g, b] = [Math.min(1, lum * 1.6 + 0.15), lum * 0.45, lum * 0.35];
				break;
			case 'toxic':
				[r, g, b] = [lum * 0.5, Math.min(1, lum * 1.5 + 0.1), lum * 0.3];
				break;
			case 'gold': {
				const l = Math.pow(lum, 0.8);
				[r, g, b] = [Math.min(1, l * 1.5 + 0.1), Math.min(1, l * 1.15 + 0.05), l * 0.35];
				break;
			}
			case 'void':
				[r, g, b] = [(1 - r) * 0.8 + 0.1, (1 - g) * 0.35, (1 - b) * 0.9 + 0.1];
				break;
			case 'bossRage':
				[r, g, b] = [Math.min(1, r * 1.2 + 0.08), g * 0.55, b * 0.5];
				break;
			default:
				break;
		}
		// Posterizado ligero: menos tonos = más retro
		const q = 10;
		d[i] = Math.round(Math.round(r * q) / q * 255);
		d[i + 1] = Math.round(Math.round(g * q) / q * 255);
		d[i + 2] = Math.round(Math.round(b * q) / q * 255);
	}
	ctx.putImageData(img, 0, 0);
	return canvas;
}

function buildSkins(originals: Map<string, MeshStandardMaterial>): Record<SkinVariant, Skin> {
	const variants: SkinVariant[] = ['classic', 'red', 'toxic', 'gold', 'void', 'boss', 'bossRage'];
	const cache = new Map<string, CanvasTexture>();
	const imageIds = new Map<unknown, number>();
	const skins = {} as Record<SkinVariant, Skin>;
	for (const variant of variants) {
		const isBoss = variant === 'boss' || variant === 'bossRage';
		const materials = new Map<string, Material>();
		for (const part of SKIN_PARTS) {
			const original = originals.get(part);
			const image = original?.map?.image as ImageSource | undefined;
			if (!original || !image) continue;
			if (!imageIds.has(image)) imageIds.set(image, imageIds.size);
			const key = `${variant}:${imageIds.get(image)}`;
			let tex = cache.get(key);
			if (!tex) {
				tex = pixelTexture(processImage(image, isBoss ? 128 : 64, variant), { flipY: false });
				cache.set(key, tex);
			}
			materials.set(
				part,
				new MeshLambertMaterial({
					map: tex,
					side: DoubleSide,
					emissive: variant === 'bossRage' ? new Color(0.16, 0.01, 0) : variant === 'void' ? new Color(0.12, 0, 0.2) : new Color(0, 0, 0),
					emissiveIntensity: 1,
				}),
			);
		}
		skins[variant] = {
			materials,
			flash: new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }),
		};
	}
	return skins;
}

/** Normaliza el modelo del Obamium: base en el suelo, altura 1, cara mirando +Z. */
function buildPyramid(gltf: GLTF): { pyramid: Object3D; originals: Map<string, MeshStandardMaterial> } {
	const originals = new Map<string, MeshStandardMaterial>();
	const scene = gltf.scene;
	scene.updateMatrixWorld(true);
	let frontCenter: Vector3 | null = null;
	scene.traverse((obj) => {
		const mesh = obj as Mesh;
		if (!mesh.isMesh) return;
		const mat = mesh.material as MeshStandardMaterial;
		originals.set(mat.name, mat);
		mesh.userData.skinPart = mat.name;
		if (mat.name === 'front') frontCenter = new Box3().setFromObject(mesh).getCenter(new Vector3());
	});

	const box = new Box3().setFromObject(scene);
	const size = box.getSize(new Vector3());
	const center = box.getCenter(new Vector3());

	const facing = new Group();
	facing.add(scene);
	scene.position.set(-center.x, -box.min.y, -center.z);
	if (frontCenter) {
		const fc = frontCenter as Vector3;
		const angle = Math.atan2(fc.x - center.x, fc.z - center.z);
		facing.rotation.y = -angle;
	}
	const root = new Group();
	root.add(facing);
	root.scale.setScalar(1 / size.y);
	// las pirámides tienen la base cuadrada; ajusta ancho para que quede "gordita"
	root.scale.x = root.scale.z = (1 / size.y) * 1.05;
	return { pyramid: root, originals };
}

function prepareGun(gltf: GLTF, viewLength: number): Object3D {
	const scene = gltf.scene;
	scene.traverse((obj) => {
		const mesh = obj as Mesh;
		if (!mesh.isMesh) return;
		const mat = mesh.material as MeshStandardMaterial;
		const emissive = mat.emissive && (mat.emissive.r > 0 || mat.emissive.g > 0 || mat.emissive.b > 0);
		mesh.material = emissive
			? new MeshBasicMaterial({ color: mat.emissive.clone(), side: DoubleSide })
			: new MeshLambertMaterial({ color: new Color(0x4a5263), side: DoubleSide });
	});
	scene.updateMatrixWorld(true);
	const box = new Box3().setFromObject(scene);
	const size = box.getSize(new Vector3());
	const center = box.getCenter(new Vector3());
	const root = new Group();
	root.add(scene);
	scene.position.set(-center.x, -center.y, -center.z);
	root.scale.setScalar(viewLength / size.z);
	root.userData.halfLength = size.z / 2;
	root.userData.muzzleY = (box.max.y - center.y) * 0.55;
	return root;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
	const img = new Image();
	img.src = url;
	await img.decode();
	return img;
}

export async function loadAssets(onProgress: (p: number) => void): Promise<Assets> {
	const gltfLoader = new GLTFLoader();
	let done = 0;
	const total = 2 + WEAPONS.length;
	const track = <T>(p: Promise<T>) =>
		p.then((v) => {
			done++;
			onProgress(done / total);
			return v;
		});

	const [obamium, floorImg, flashImg, ...gunGltfs] = await Promise.all([
		track(gltfLoader.loadAsync(OBAMIUM_URL)),
		track(loadImage(FLOOR_TEXTURE_URL)),
		new TextureLoader().loadAsync(FLASH_TEXTURE_URL),
		...WEAPONS.map((w) => track(gltfLoader.loadAsync(w.modelUrl))),
	]);

	const { pyramid, originals } = buildPyramid(obamium);
	const skins = buildSkins(originals);

	const guns = {} as Record<WeaponId, Object3D>;
	WEAPONS.forEach((w, i) => (guns[w.id] = prepareGun(gunGltfs[i], w.viewLength)));

	// Suelo lunar reducido a 64x64 para que se vean los píxeles
	const floorCanvas = processImage(floorImg, 64, 'classic');
	const floorTexture = pixelTexture(floorCanvas, { repeat: true });

	// Fogonazo reducido
	const flashCanvas = document.createElement('canvas');
	flashCanvas.width = 32;
	flashCanvas.height = 32;
	const fctx = flashCanvas.getContext('2d')!;
	fctx.drawImage(flashImg.image as HTMLImageElement, 0, 0, 32, 32);
	const flashTexture = pixelTexture(flashCanvas);

	return { pyramid, skins, guns, flashTexture, floorTexture };
}

/** Clona la pirámide aplicando una skin. Devuelve las mallas para poder hacer "flash" al recibir daño. */
export function createPyramidInstance(assets: Assets, variant: SkinVariant): { root: Object3D; meshes: Mesh[] } {
	const root = assets.pyramid.clone(true);
	const meshes: Mesh[] = [];
	const skin = assets.skins[variant];
	root.traverse((obj) => {
		const mesh = obj as Mesh;
		if (!mesh.isMesh) return;
		const part = mesh.userData.skinPart as string;
		mesh.material = skin.materials.get(part) ?? skin.materials.get('Material')!;
		meshes.push(mesh);
	});
	return { root, meshes };
}

export function applySkin(meshes: Mesh[], skin: Skin, flash = false): void {
	for (const mesh of meshes) {
		mesh.material = flash ? skin.flash : skin.materials.get(mesh.userData.skinPart as string) ?? skin.materials.get('Material')!;
	}
}
