import { AdditiveBlending, Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, RingGeometry, Vector3 } from 'three';
import { applySkin, createPyramidInstance, Skin } from './assets';
import { ARENA_HALF, BOSS, EnemyKind } from './config';
import { angleLerp, makeBlobShadow, Target } from './enemies';
import type { World } from './world';

type BossState = 'intro' | 'hover' | 'burst' | 'slam' | 'summon' | 'charge' | 'dying';

const tmp = new Vector3();
const tmp2 = new Vector3();

/** OBAMIUM: el gran triángulo. Flota, dispara ráfagas, aplasta el suelo, embiste e invoca súbditos. */
export class Boss implements Target {
	readonly isBoss = true;
	readonly root = new Group();
	private readonly body = new Group();
	/** Pivote en el centro para inclinar la pirámide hacia el jugador y que se le vea la cara */
	private readonly pivot = new Group();
	readonly meshes: Mesh[];
	private skin: Skin;
	private rageSkin: Skin;
	readonly size = BOSS.size;
	hp: number;
	maxHp: number;
	alive = true;
	/** true cuando termina la animación de muerte */
	finished = false;
	enraged = false;
	state: BossState = 'intro';
	private stateT = 0;
	private attackTimer = 2.5;
	private lastAttack: BossState = 'hover';
	private orbitAngle = Math.random() * Math.PI * 2;
	private flashTimer = 0;
	private contactCooldown = 0;
	private volleys = 0;
	private volleyTimer = 0;
	private chargeDir = new Vector3();
	private slamPhase = 0;
	private shockwave: Mesh;
	private shockRadius = -1;
	/** Altura de la superficie donde aterrizó el último aplastamiento */
	private slamY = 0;
	private shockHit = false;
	private spin = 6;
	private deathBoom = 0;
	private shadow: Mesh;

	constructor(
		private readonly world: World,
		readonly appearance: number,
	) {
		const { root: model, meshes } = createPyramidInstance(world.assets, 'boss');
		this.meshes = meshes;
		this.skin = world.assets.skins.boss;
		this.rageSkin = world.assets.skins.bossRage;
		meshes.forEach((m) => (m.userData.target = this));
		model.scale.multiplyScalar(this.size);
		model.position.y = -this.size * 0.4;
		this.pivot.position.y = this.size * 0.4;
		this.pivot.add(model);
		this.body.add(this.pivot);
		this.root.add(this.body);
		this.shadow = makeBlobShadow(this.size * 1.2);
		world.scene.add(this.shadow);
		this.maxHp = this.hp = Math.round(BOSS.baseHp * (1 + BOSS.hpPerAppearance * (appearance - 1)));
		this.root.position.set(0, 45, 0);
		world.scene.add(this.root);

		this.shockwave = new Mesh(
			new RingGeometry(0.85, 1, 48),
			new MeshBasicMaterial({ color: 0xff5af0, transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2 }),
		);
		this.shockwave.rotation.x = -Math.PI / 2;
		this.shockwave.visible = false;
		world.scene.add(this.shockwave);
	}

	get position(): Vector3 {
		return this.root.position;
	}

	get invulnerable(): boolean {
		return this.state === 'intro' || this.state === 'dying';
	}

	/** Crítico: disparos a la cara */
	isCrit(_point: Vector3, mesh: Object3D): boolean {
		return mesh.userData.skinPart === 'front';
	}

	takeDamage(amount: number, world: World): void {
		if (!this.alive || this.invulnerable) return;
		this.hp -= amount;
		this.flashTimer = 0.05;
		if (!this.enraged && this.hp < this.maxHp * 0.5) {
			this.enraged = true;
			world.audio.bossRoar();
			world.player.shake(0.8);
			world.particles.burst(this.centerPos(tmp), 0xff2020, 80, 14, 0.25, 1.2);
		}
		if (this.hp <= 0) {
			this.hp = 0;
			this.setState('dying');
			world.projectiles.clear();
		}
	}

	centerPos(target: Vector3): Vector3 {
		return target.copy(this.root.position).setY(this.root.position.y + this.size * 0.4);
	}

	private setState(state: BossState): void {
		this.state = state;
		this.stateT = 0;
	}

	private cooldown(base: number): number {
		return base * (this.enraged ? 0.6 : 1) * (0.85 + Math.random() * 0.3);
	}

	update(dt: number): void {
		const world = this.world;
		const pos = this.root.position;
		const player = world.player;
		this.stateT += dt;
		this.contactCooldown -= dt;

		const toPlayer = tmp.set(player.position.x - pos.x, 0, player.position.z - pos.z);
		const dist = toPlayer.length() || 0.001;
		const faceAngle = Math.atan2(toPlayer.x, toPlayer.z);
		const hover = BOSS.hoverHeight + Math.sin(world.time * 1.7) * 0.6;

		switch (this.state) {
			case 'intro': {
				pos.y = MathUtils.lerp(pos.y, hover, Math.min(1, dt * 1.2));
				this.spin = MathUtils.lerp(this.spin, 0, dt * 0.8);
				this.root.rotation.y += this.spin * dt;
				if (this.stateT > 0.2 && this.stateT - dt <= 0.2) world.audio.bossRoar();
				if (this.stateT > 3.2) {
					player.shake(0.6);
					this.setState('hover');
				}
				break;
			}
			case 'hover': {
				this.orbitAngle += dt * (this.enraged ? 0.45 : 0.3);
				const radius = 13;
				const tx = MathUtils.clamp(player.position.x + Math.cos(this.orbitAngle) * radius, -ARENA_HALF + 5, ARENA_HALF - 5);
				const tz = MathUtils.clamp(player.position.z + Math.sin(this.orbitAngle) * radius, -ARENA_HALF + 5, ARENA_HALF - 5);
				const k = Math.min(1, dt * (this.enraged ? 1.3 : 0.9));
				pos.x = MathUtils.lerp(pos.x, tx, k);
				pos.z = MathUtils.lerp(pos.z, tz, k);
				pos.y = MathUtils.lerp(pos.y, hover, Math.min(1, dt * 2));
				this.root.rotation.y = angleLerp(this.root.rotation.y, faceAngle, Math.min(1, dt * 4));
				this.attackTimer -= dt;
				if (this.attackTimer <= 0 && player.alive) this.chooseAttack(dist);
				break;
			}
			case 'burst': {
				this.root.rotation.y = angleLerp(this.root.rotation.y, faceAngle, Math.min(1, dt * 6));
				pos.y = MathUtils.lerp(pos.y, hover, Math.min(1, dt * 2));
				this.volleyTimer -= dt;
				if (this.volleyTimer <= 0 && this.volleys > 0) {
					this.volleys--;
					this.volleyTimer = this.enraged ? 0.32 : 0.45;
					this.fireVolley();
				}
				if (this.volleys <= 0 && this.volleyTimer <= 0) this.endAttack(2.6);
				break;
			}
			case 'slam':
				this.updateSlam(dt, hover);
				break;
			case 'summon': {
				this.root.rotation.y += dt * 8 * Math.min(1, this.stateT);
				pos.y = MathUtils.lerp(pos.y, hover + 1.5, Math.min(1, dt * 2));
				if (Math.random() < 0.6) world.particles.burst(this.centerPos(tmp2), 0xff5af0, 2, 6, 0.15, 0.6, -2);
				if (this.stateT > 1.1 && this.stateT - dt <= 1.1) this.summon();
				if (this.stateT > 1.6) this.endAttack(3);
				break;
			}
			case 'charge':
				this.updateCharge(dt, faceAngle);
				break;
			case 'dying': {
				this.root.rotation.y += dt * (2 + this.stateT * 3);
				this.body.position.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0);
				pos.y = Math.max(0, pos.y - dt * 1.2);
				this.deathBoom -= dt;
				if (this.deathBoom <= 0) {
					this.deathBoom = 0.18;
					tmp2.copy(this.centerPos(tmp2)).add(new Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.3) * 5, (Math.random() - 0.5) * 5));
					world.particles.burst(tmp2, Math.random() < 0.5 ? 0xffaa22 : 0xff5af0, 30, 10, 0.25, 0.8);
					world.audio.enemyDie(true);
					player.shake(0.25);
				}
				this.flashTimer = Math.floor(this.stateT * 12) % 2 === 0 ? 0.03 : 0;
				if (this.stateT > 2.8) {
					this.alive = false;
					this.finished = true;
				}
				break;
			}
		}

		// daño por contacto
		if (player.alive && this.state !== 'dying' && this.state !== 'intro' && this.contactCooldown <= 0) {
			const py = player.position.y;
			if (dist < this.size * 0.5 && py + 1.8 > pos.y && py < pos.y + this.size * 0.8) {
				this.contactCooldown = 1;
				const dmg = this.state === 'charge' ? BOSS.chargeDamage : BOSS.contactDamage;
				world.damagePlayer(dmg, pos);
				// empuja al jugador lejos del jefe
				player.launch(new Vector3((toPlayer.x / dist) * 14, 6, (toPlayer.z / dist) * 14));
			}
		}

		this.updateShockwave(dt);

		// inclinación hacia el jugador
		const centerY = pos.y + this.size * 0.4;
		const elev = Math.atan2(centerY - (player.position.y + 1.6), dist);
		const flat = this.state === 'slam' || this.state === 'charge' || this.state === 'dying';
		const tilt = flat ? 0 : MathUtils.clamp(elev + 0.35, 0, 1.1);
		this.pivot.rotation.x = MathUtils.lerp(this.pivot.rotation.x, tilt, Math.min(1, dt * 3));

		this.shadow.position.set(pos.x, 0.04, pos.z);
		this.shadow.scale.setScalar(this.size * 1.2 * MathUtils.clamp(1 - pos.y / 30, 0.3, 1));

		const was = this.flashTimer > 0;
		this.flashTimer -= dt;
		const flashing = this.flashTimer > 0;
		if (flashing || was) applySkin(this.meshes, this.enraged ? this.rageSkin : this.skin, flashing);
	}

	private chooseAttack(dist: number): void {
		const options: BossState[] = ['burst', 'slam', 'summon', 'charge'];
		const weights = options.map((o): number => {
			if (o === this.lastAttack) return 0.2;
			if (o === 'charge' && dist < 6) return 0.3;
			if (o === 'summon') return this.world.aliveMinions() >= BOSS.summonCap ? 0 : 0.5;
			return 1;
		});
		let r = Math.random() * weights.reduce((a, b) => a + b, 0);
		let choice: BossState = 'burst';
		for (let i = 0; i < options.length; i++) {
			r -= weights[i];
			if (r <= 0) {
				choice = options[i];
				break;
			}
		}
		this.lastAttack = choice;
		this.setState(choice);
		if (choice === 'burst') {
			this.volleys = this.enraged ? 6 : 4;
			this.volleyTimer = 0.4;
		} else if (choice === 'slam') {
			this.slamPhase = 0;
		} else if (choice === 'charge') {
			this.chargeDir.set(0, 0, 0);
		}
	}

	private endAttack(next: number): void {
		this.attackTimer = this.cooldown(next);
		this.setState('hover');
	}

	private fireVolley(): void {
		const world = this.world;
		const from = tmp2.copy(this.root.position);
		from.y += this.size * 0.45;
		const target = world.player.center(new Vector3());
		const dir = target.sub(from).normalize();
		const count = this.enraged ? 5 : 3;
		const spread = 0.12;
		for (let i = 0; i < count; i++) {
			const a = (i - (count - 1) / 2) * spread;
			const d = dir.clone().applyAxisAngle(new Vector3(0, 1, 0), a);
			world.projectiles.fire(from, d, this.enraged ? 19 : 15, BOSS.projectileDamage, 'boss', 0.9);
		}
		world.audio.bossShoot();
		this.body.position.z = -0.4;
		setTimeout(() => (this.body.position.z = 0), 60);
	}

	private updateSlam(dt: number, hover: number): void {
		const pos = this.root.position;
		const world = this.world;
		const player = world.player;
		if (this.slamPhase === 0) {
			// sube y se coloca sobre el jugador
			pos.y = MathUtils.lerp(pos.y, 11, Math.min(1, dt * 3));
			pos.x = MathUtils.lerp(pos.x, player.position.x, Math.min(1, dt * 1.6));
			pos.z = MathUtils.lerp(pos.z, player.position.z, Math.min(1, dt * 1.6));
			const lim = ARENA_HALF - 3;
			pos.x = MathUtils.clamp(pos.x, -lim, lim);
			pos.z = MathUtils.clamp(pos.z, -lim, lim);
			this.root.rotation.y += dt * 4;
			if (this.stateT > (this.enraged ? 1.0 : 1.4)) {
				this.slamPhase = 1;
				this.stateT = 0;
			}
		} else if (this.slamPhase === 1) {
			pos.y -= dt * 38;
			const surface = world.level.surfaceBelow(pos, 1.5);
			if (pos.y <= surface) {
				pos.y = surface;
				this.slamY = surface;
				this.slamPhase = 2;
				this.stateT = 0;
				world.audio.slam();
				player.shake(1.1);
				world.particles.burst(tmp2.copy(pos).setY(surface + 0.3), 0xbbbbbb, 70, 14, 0.2, 1);
				this.shockRadius = 1;
				this.shockHit = false;
				this.shockwave.visible = true;
				// anillo de proyectiles a ras de suelo
				const n = this.enraged ? 22 : 14;
				for (let i = 0; i < n; i++) {
					const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
					const from = tmp2.set(pos.x + Math.cos(a) * 3, surface + 1.1, pos.z + Math.sin(a) * 3);
					world.projectiles.fire(from, new Vector3(Math.cos(a), 0, Math.sin(a)), 9, BOSS.projectileDamage, 'boss', 0.8);
				}
			}
		} else {
			if (this.stateT > 0.9) pos.y = MathUtils.lerp(pos.y, hover, Math.min(1, dt * 2.5));
			if (this.stateT > 1.8) this.endAttack(2.4);
		}
	}

	private updateShockwave(dt: number): void {
		if (this.shockRadius < 0) return;
		const world = this.world;
		const player = world.player;
		this.shockRadius += dt * 16;
		const r = this.shockRadius;
		this.shockwave.position.set(this.root.position.x, this.slamY + 0.15, this.root.position.z);
		this.shockwave.scale.setScalar(r);
		(this.shockwave.material as MeshBasicMaterial).opacity = Math.max(0, 1 - r / 30);
		const d = Math.hypot(player.position.x - this.shockwave.position.x, player.position.z - this.shockwave.position.z);
		if (!this.shockHit && player.alive && Math.abs(d - r) < 0.9 && Math.abs(player.position.y - this.slamY) < 0.6) {
			this.shockHit = true;
			world.damagePlayer(BOSS.slamDamage, this.shockwave.position);
		}
		if (r > 30) {
			this.shockRadius = -1;
			this.shockwave.visible = false;
		}
	}

	private updateCharge(dt: number, faceAngle: number): void {
		const pos = this.root.position;
		const world = this.world;
		const windup = this.enraged ? 0.7 : 1.0;
		if (this.stateT < windup) {
			// tiembla y apunta
			this.root.rotation.y = angleLerp(this.root.rotation.y, faceAngle, Math.min(1, dt * 8));
			this.body.position.set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
			pos.y = MathUtils.lerp(pos.y, world.level.surfaceBelow(pos, 1.5) + 0.4, Math.min(1, dt * 4));
			this.flashTimer = Math.floor(this.stateT * 16) % 2 === 0 ? 0.03 : 0;
			return;
		}
		if (this.chargeDir.lengthSq() === 0) {
			this.chargeDir.set(world.player.position.x - pos.x, 0, world.player.position.z - pos.z).normalize();
			this.body.position.set(0, 0, 0);
			world.audio.bossRoar();
		}
		const speed = this.enraged ? 30 : 25;
		pos.addScaledVector(this.chargeDir, speed * dt);
		// pasa por encima de lo que encuentre (escaleras, zigurat...)
		const surface = world.level.surfaceBelow(pos, 1.5);
		pos.y = Math.max(surface + 0.4, MathUtils.lerp(pos.y, surface + 0.4, Math.min(1, dt * 6)));
		if (Math.random() < 0.8) world.particles.burst(tmp2.copy(pos).setY(surface + 0.2), 0x999999, 3, 3, 0.15, 0.5);
		const lim = ARENA_HALF - 3.5;
		const hitWall = Math.abs(pos.x) > lim || Math.abs(pos.z) > lim;
		if (hitWall || this.stateT > windup + 1.4) {
			pos.x = MathUtils.clamp(pos.x, -lim, lim);
			pos.z = MathUtils.clamp(pos.z, -lim, lim);
			if (hitWall) {
				world.audio.slam();
				world.player.shake(0.5);
			}
			pos.y = Math.max(pos.y, 0.4);
			this.endAttack(2.2);
		}
	}

	private summon(): void {
		const world = this.world;
		const room = BOSS.summonCap - world.aliveMinions();
		const count = Math.min(room, this.enraged ? BOSS.summonCountEnraged : BOSS.summonCount);
		if (count <= 0) return;
		const pool: EnemyKind[] = ['grunt', 'runner'];
		if (this.appearance >= 2) pool.push('spitter', 'kamikaze');
		for (let i = 0; i < count; i++) {
			const a = (i / count) * Math.PI * 2;
			const p = new Vector3(
				MathUtils.clamp(this.root.position.x + Math.cos(a) * 3.5, -ARENA_HALF + 2, ARENA_HALF - 2),
				this.root.position.y + 2,
				MathUtils.clamp(this.root.position.z + Math.sin(a) * 3.5, -ARENA_HALF + 2, ARENA_HALF - 2),
			);
			world.spawnMinion(pool[Math.floor(Math.random() * pool.length)], p, true);
		}
		world.audio.bossShoot();
	}

	dispose(): void {
		this.world.scene.remove(this.root, this.shockwave, this.shadow);
	}
}
