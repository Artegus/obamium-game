import { Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Scene, Vector3 } from 'three';
import { applySkin, createPyramidInstance, Skin } from './assets';
import { groundHeightAt, resolveCylinder, segmentBlocked } from './collision';
import { ARENA_HALF, EnemyDef } from './config';
import { Level, NavAccess, Platform } from './level';
import { blobShadowTexture } from './textures';
import type { World } from './world';

/** Algo a lo que se le puede disparar */
export interface Target {
	readonly isBoss: boolean;
	readonly root: Object3D;
	readonly meshes: Mesh[];
	alive: boolean;
	/** ¿El impacto en ese punto/malla es crítico? */
	isCrit(point: Vector3, mesh: Object3D): boolean;
	takeDamage(amount: number, world: World, knock?: Vector3): void;
}

let shadowGeo: PlaneGeometry | null = null;
let shadowMat: MeshBasicMaterial | null = null;

export function makeBlobShadow(size: number): Mesh {
	shadowGeo ??= new PlaneGeometry(1, 1);
	shadowMat ??= new MeshBasicMaterial({ map: blobShadowTexture(), transparent: true, depthWrite: false });
	const m = new Mesh(shadowGeo, shadowMat);
	m.rotation.x = -Math.PI / 2;
	m.position.y = 0.03;
	m.scale.setScalar(size);
	return m;
}

export function angleLerp(a: number, b: number, t: number): number {
	let d = b - a;
	while (d > Math.PI) d -= Math.PI * 2;
	while (d < -Math.PI) d += Math.PI * 2;
	return a + d * t;
}

const tmpA = new Vector3();
const tmpB = new Vector3();

const GRAVITY = 25;
const STEP_HEIGHT = 0.45;

export class Enemy implements Target {
	readonly isBoss = false;
	readonly root = new Group();
	private readonly body = new Group();
	readonly meshes: Mesh[];
	readonly skin: Skin;
	readonly radius: number;
	hp: number;
	maxHp: number;
	alive = true;
	/** Murió explotando por sí mismo (sin puntos) */
	selfDestructed = false;
	lastHitCrit = false;
	lastHitMelee = false;
	private speed: number;
	private spawnT = 0;
	private attackTimer = 0.5;
	private rangedTimer: number;
	private hopPhase = Math.random() * Math.PI;
	private flashTimer = 0;
	/** Velocidad horizontal externa (retroceso, empujones, plataformas de salto) */
	private knock = new Vector3();
	private vy = 0;
	/** En el aire por un empujón o un salto: no camina hasta aterrizar */
	private airborne = false;
	private sidestep = 0;
	private sidestepSign = 1;
	private stuckCheckT = 0;
	private stuckFrom = new Vector3();
	private strafeSign = Math.random() < 0.5 ? -1 : 1;
	private strafeT = 0;
	private fuse = -1;
	private lunge = 0;
	/** Ruta para subir/bajar de una plataforma */
	private nav: { access: NavAccess; up: boolean; stage: 0 | 1; platform: Platform } | null = null;
	private navCheckT = 0;

	constructor(
		readonly def: EnemyDef,
		world: World,
		position: Vector3,
		round: number,
		private readonly dropIn = false,
	) {
		const { root: model, meshes } = createPyramidInstance(world.assets, def.skin);
		this.meshes = meshes;
		this.skin = world.assets.skins[def.skin];
		meshes.forEach((m) => (m.userData.target = this));
		model.scale.multiplyScalar(def.size);
		this.body.add(model);
		this.root.add(this.body);
		this.root.add(makeBlobShadow(def.size * 1.1));
		this.root.position.copy(position);
		this.radius = def.size * 0.45;
		const r = Math.max(0, round - 1);
		this.maxHp = this.hp = Math.round(def.hp * (1 + 0.09 * r));
		this.speed = def.speed * Math.min(1.35, 1 + 0.025 * r) * (0.9 + Math.random() * 0.2);
		this.rangedTimer = 1 + Math.random() * 1.5;
		this.body.scale.setScalar(dropIn ? 1 : 0.01);
		this.airborne = dropIn;
		this.stuckFrom.copy(this.root.position);
		world.scene.add(this.root);

		if (!dropIn) {
			// columna de partículas de teletransporte
			for (let i = 0; i < 24; i++) {
				tmpA.set(position.x + (Math.random() - 0.5) * 1.4, position.y + Math.random() * 3, position.z + (Math.random() - 0.5) * 1.4);
				world.particles.burst(tmpA, 0xff5af0, 1, 1.5, 0.12, 0.8, -3);
			}
		}
	}

	get position(): Vector3 {
		return this.root.position;
	}

	get isHeavy(): boolean {
		return this.def.kind === 'tank';
	}

	/** Crítico: impactos en la punta de la pirámide */
	isCrit(point: Vector3): boolean {
		return point.y >= this.root.position.y + this.body.position.y + this.def.size * 0.62 * this.body.scale.y;
	}

	takeDamage(amount: number, world: World, knock?: Vector3): void {
		if (!this.alive) return;
		this.hp -= amount;
		this.flashTimer = 0.07;
		if (knock) this.knock.addScaledVector(knock, this.isHeavy ? 0.3 : 1);
		if (this.hp <= 0) {
			this.alive = false;
			if (this.def.explode) {
				world.explode(this.centerPos(new Vector3()), this.def.explode.radius, this.def.explode.damage, this.def.debris);
			}
		}
	}

	/** Empujón que lo levanta del suelo (golpe cuerpo a cuerpo, explosiones) */
	push(horizontal: Vector3, lift: number): void {
		const k = this.isHeavy ? 0.4 : 1;
		this.knock.addScaledVector(horizontal, k);
		this.vy = Math.max(this.vy, lift * k);
		this.airborne = true;
		this.lunge = 0;
		this.fuse = this.fuse >= 0 ? Math.max(this.fuse, 0.3) : this.fuse;
	}

	/** Lanzamiento balístico (plataforma de salto) */
	launch(velocity: Vector3): void {
		this.knock.set(velocity.x, 0, velocity.z);
		this.vy = velocity.y;
		this.airborne = true;
	}

	centerPos(target: Vector3): Vector3 {
		return target.copy(this.root.position).setY(this.root.position.y + this.body.position.y + this.def.size * 0.4);
	}

	/** Decide si necesita una escalera/plataforma de salto para llegar al jugador */
	private updateNav(dt: number, world: World): void {
		this.navCheckT -= dt;
		if (this.def.ranged) {
			this.nav = null;
			return;
		}
		const level = world.level;
		const playerPl = level.platformAt(world.player.position);
		const myPl = level.platformAt(this.root.position);
		if (playerPl === myPl) {
			this.nav = null;
			return;
		}
		if (this.nav && this.navCheckT > 0) return;
		this.navCheckT = 0.5;
		const pos = this.root.position;
		const d2 = (v: Vector3) => (v.x - pos.x) ** 2 + (v.z - pos.z) ** 2;
		if (myPl && myPl.accesses.some((a) => a.kind === 'walk')) {
			// bajar por la escalera más cercana
			if (this.nav && !this.nav.up && this.nav.platform === myPl) return;
			const access = myPl.accesses.filter((a) => a.kind === 'walk').sort((a, b) => d2(a.top) - d2(b.top))[0];
			this.nav = { access, up: false, stage: 0, platform: myPl };
		} else if (playerPl && !myPl) {
			if (this.nav && this.nav.up && this.nav.platform === playerPl) return;
			const access = [...playerPl.accesses].sort((a, b) => d2(a.bottom) - d2(b.bottom))[0];
			this.nav = { access, up: true, stage: 0, platform: playerPl };
		} else {
			// desde una torre se baja saltando sin más
			this.nav = null;
		}
	}

	/** Punto hacia el que caminar (el jugador o un punto de la ruta) */
	private navGoal(target: Vector3): Vector3 {
		const nav = this.nav!;
		const pos = this.root.position;
		const a = nav.access;
		const first = nav.up ? a.bottom : a.top;
		const second = nav.up ? a.top : a.bottom;
		if (nav.stage === 0) {
			if (Math.hypot(first.x - pos.x, first.z - pos.z) < (a.kind === 'jump' ? 0.6 : 1)) nav.stage = 1;
			return target.copy(first);
		}
		if (!nav.up && Math.hypot(second.x - pos.x, second.z - pos.z) < 1) this.nav = null;
		return target.copy(second);
	}

	update(dt: number, world: World, others: Enemy[]): void {
		const pos = this.root.position;
		const player = world.player;
		const colliders = world.level.colliders;

		// --- aparición
		if (this.spawnT < 0.55) {
			this.spawnT += dt;
			const t = Math.min(1, this.spawnT / 0.55);
			const back = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
			if (!this.dropIn) {
				this.body.scale.setScalar(Math.max(0.01, back));
				this.updateFlash(dt);
				return;
			}
		}
		this.body.scale.setScalar(1);

		// --- objetivo: el jugador o un punto de la ruta
		this.updateNav(dt, world);
		const goal = this.nav ? this.navGoal(tmpB) : tmpB.copy(player.position);
		const dx = player.position.x - pos.x;
		const dz = player.position.z - pos.z;
		const dist = Math.hypot(dx, dz) || 0.001;
		const gx = goal.x - pos.x;
		const gz = goal.z - pos.z;
		const gdist = Math.hypot(gx, gz) || 0.001;
		const nx = gx / gdist;
		const nz = gz / gdist;
		let mx = nx;
		let mz = nz;
		let speed = this.speed;

		if (this.def.ranged) {
			const pref = this.def.ranged.preferredDistance;
			this.strafeT -= dt;
			if (this.strafeT <= 0) {
				this.strafeT = 1.5 + Math.random() * 2;
				this.strafeSign *= -1;
			}
			if (dist < pref - 3) {
				mx = -nx;
				mz = -nz;
			} else if (dist < pref + 2) {
				mx = -nz * this.strafeSign;
				mz = nx * this.strafeSign;
				speed *= 0.7;
			}
		}

		if (this.fuse >= 0 || this.airborne || !player.alive) speed = 0;

		if (this.sidestep > 0) {
			this.sidestep -= dt;
			mx = mx * 0.3 + -nz * this.sidestepSign;
			mz = mz * 0.3 + nx * this.sidestepSign;
			const l = Math.hypot(mx, mz);
			mx /= l;
			mz /= l;
		}

		// separación entre enemigos (a la misma altura)
		let sx = 0;
		let sz = 0;
		for (const o of others) {
			if (o === this || !o.alive || Math.abs(o.root.position.y - pos.y) > 1) continue;
			const ox = pos.x - o.root.position.x;
			const oz = pos.z - o.root.position.z;
			const min = this.radius + o.radius;
			const d2 = ox * ox + oz * oz;
			if (d2 < min * min && d2 > 1e-6) {
				const d = Math.sqrt(d2);
				sx += (ox / d) * (min - d);
				sz += (oz / d) * (min - d);
			}
		}

		const meleeRange = this.radius + 0.4 + 0.55;
		const sameLevel = Math.abs(player.position.y - pos.y) < this.def.size + 0.5;
		const inMelee = dist < meleeRange && sameLevel && !this.def.ranged && !this.def.explode;
		if (inMelee) speed = 0;

		pos.x += (mx * speed + this.knock.x) * dt + sx * 0.5;
		pos.z += (mz * speed + this.knock.z) * dt + sz * 0.5;
		if (!this.airborne) this.knock.multiplyScalar(Math.max(0, 1 - dt * 8));
		resolveCylinder(pos, this.radius, this.def.size, STEP_HEIGHT, colliders);
		const lim = ARENA_HALF - this.radius;
		pos.x = MathUtils.clamp(pos.x, -lim, lim);
		pos.z = MathUtils.clamp(pos.z, -lim, lim);

		// --- gravedad, escalones y aterrizajes
		const ground = groundHeightAt(pos, this.radius, STEP_HEIGHT, colliders);
		if (this.airborne || pos.y > ground + 0.5) {
			this.vy -= GRAVITY * dt;
			pos.y += this.vy * dt;
			if (pos.y <= ground && this.vy <= 0) {
				if (this.vy < -8) world.particles.burst(tmpA.copy(pos).setY(ground + 0.1), 0xbbbbbb, 8, 3, 0.1, 0.4);
				pos.y = ground;
				this.vy = 0;
				this.airborne = false;
				this.knock.multiplyScalar(0.3);
			}
		} else {
			// sube escalones y se pega al suelo al bajarlos
			pos.y = ground;
			this.vy = 0;
		}

		// --- plataformas de salto
		if (!this.airborne) {
			for (const pad of world.level.jumpPads) {
				if (Math.abs(pos.y - pad.pos.y) < 0.3 && Math.hypot(pos.x - pad.pos.x, pos.z - pad.pos.z) < pad.radius) {
					this.launch(Level.launchVelocity(pad, pos, GRAVITY, tmpA));
					if (this.nav?.access.kind === 'jump') this.nav.stage = 1;
					break;
				}
			}
		}

		// --- atascos: si no avanza, rodea el obstáculo
		this.stuckCheckT += dt;
		if (this.stuckCheckT > 0.6) {
			const moved = tmpA.copy(pos).sub(this.stuckFrom).setY(0).length();
			if (speed > 0 && !inMelee && moved < speed * this.stuckCheckT * 0.3 && this.sidestep <= 0) {
				this.sidestep = 0.9 + Math.random() * 0.6;
				this.sidestepSign = Math.random() < 0.5 ? -1 : 1;
			}
			this.stuckCheckT = 0;
			this.stuckFrom.copy(pos);
		}

		// --- orientación y animación
		const face = this.nav && dist > 6 ? Math.atan2(gx, gz) : Math.atan2(dx, dz);
		this.root.rotation.y = angleLerp(this.root.rotation.y, face, Math.min(1, dt * 8));
		if (this.airborne) {
			this.body.rotation.x += dt * 10;
			this.body.position.y = 0;
		} else if (this.def.hop) {
			this.body.rotation.x = 0;
			this.hopPhase += dt * (speed > 0 ? speed * 1.5 : 6);
			const h = Math.abs(Math.sin(this.hopPhase));
			this.body.position.y = h * 0.35 * this.def.size * (speed > 0 || !player.alive ? 1 : 0.4);
			const squash = h < 0.2 ? 1 - (0.2 - h) * 0.8 : 1;
			this.body.scale.set(2 - squash, squash, 2 - squash);
		} else {
			this.body.rotation.x = 0;
			this.hopPhase += dt * 14;
			this.body.rotation.z = Math.sin(this.hopPhase) * 0.12;
			this.body.position.y = Math.abs(Math.sin(this.hopPhase * 0.5)) * 0.08;
		}
		if (this.lunge > 0) {
			this.lunge = Math.max(0, this.lunge - dt * 4);
			this.body.position.z = Math.sin(this.lunge * Math.PI) * 0.6;
		} else {
			this.body.position.z = 0;
		}

		// --- ataques
		this.attackTimer -= dt;
		if (player.alive && !this.airborne) {
			if (inMelee && this.attackTimer <= 0) {
				this.attackTimer = this.def.attackCooldown;
				this.lunge = 1;
				world.damagePlayer(this.def.damage, pos);
			}
			if (this.def.ranged) this.updateRanged(dt, world, dist);
			if (this.def.explode) this.updateFuse(dt, world, Math.hypot(dist, player.position.y - pos.y));
		}

		this.updateFlash(dt);
	}

	private updateRanged(dt: number, world: World, dist: number): void {
		const r = this.def.ranged!;
		this.rangedTimer -= dt;
		if (this.rangedTimer > 0.35) return;
		// telegrafía el disparo parpadeando
		if (this.rangedTimer > 0) {
			if (Math.floor(this.rangedTimer * 20) % 2 === 0) this.flashTimer = 0.03;
			return;
		}
		this.rangedTimer = r.cooldown * (0.8 + Math.random() * 0.4);
		if (dist > 34) return;
		const from = tmpA.copy(this.root.position);
		from.y += this.body.position.y + this.def.size * 0.75;
		const to = world.player.center(tmpB);
		if (segmentBlocked(from, to, world.level.colliders)) return;
		// apunta un poco por delante del jugador
		const lead = dist / r.projectileSpeed;
		to.x += world.player.velocity.x * lead * 0.5;
		to.z += world.player.velocity.z * lead * 0.5;
		world.projectiles.fire(from, to.sub(from), r.projectileSpeed, r.damage, 'toxic', 0.6);
		world.audio.enemyShoot();
	}

	private updateFuse(dt: number, world: World, dist: number): void {
		const e = this.def.explode!;
		if (this.fuse < 0) {
			if (dist < e.triggerDistance) {
				this.fuse = e.fuse;
				world.audio.fuse();
			}
			return;
		}
		this.fuse -= dt;
		this.flashTimer = Math.floor(this.fuse * 24) % 2 === 0 ? 0.03 : 0;
		this.body.scale.setScalar(1 + (1 - this.fuse / e.fuse) * 0.5);
		if (this.fuse <= 0) {
			this.alive = false;
			this.selfDestructed = true;
			world.explode(this.centerPos(new Vector3()), e.radius, e.damage, this.def.debris);
		}
	}

	private updateFlash(dt: number): void {
		const was = this.flashTimer > 0;
		this.flashTimer -= dt;
		const now = this.flashTimer > 0;
		if (was !== now || now) applySkin(this.meshes, this.skin, now);
	}

	dispose(scene: Scene): void {
		scene.remove(this.root);
	}
}
