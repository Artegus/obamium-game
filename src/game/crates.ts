import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Scene, Vector3 } from 'three';
import { AABB } from './collision';
import { CRATES } from './config';
import type { Target } from './enemies';
import type { Level } from './level';
import { breakableCrateTexture } from './textures';
import type { World } from './world';

export type CrateLoot = 'grenade' | 'health' | 'ammo';

/** Caja de suministros que se rompe a tiros, a golpes o con explosiones. */
export class BreakableCrate implements Target {
	readonly isBoss = false;
	readonly root = new Group();
	readonly meshes: Mesh[];
	alive = true;
	hp = CRATES.hp;
	private flashTimer = 0;
	readonly collider: AABB;

	constructor(
		readonly base: Vector3,
		private readonly material: MeshLambertMaterial,
		private readonly flashMaterial: MeshBasicMaterial,
		geometry: BoxGeometry,
	) {
		const s = CRATES.size;
		const mesh = new Mesh(geometry, material);
		mesh.position.y = s / 2;
		mesh.rotation.y = Math.random() * 0.4 - 0.2;
		mesh.userData.target = this;
		this.meshes = [mesh];
		this.root.add(mesh);
		this.root.position.copy(base);
		this.collider = { minX: base.x - s / 2, maxX: base.x + s / 2, minY: base.y, maxY: base.y + s, minZ: base.z - s / 2, maxZ: base.z + s / 2 };
	}

	get center(): Vector3 {
		return this.base.clone().setY(this.base.y + CRATES.size / 2);
	}

	isCrit(): boolean {
		return false;
	}

	takeDamage(amount: number): void {
		if (!this.alive) return;
		this.hp -= amount;
		this.flashTimer = 0.06;
		this.meshes[0].material = this.flashMaterial;
		if (this.hp <= 0) this.alive = false;
	}

	update(dt: number): void {
		if (this.flashTimer > 0) {
			this.flashTimer -= dt;
			if (this.flashTimer <= 0) this.meshes[0].material = this.material;
		}
	}
}

/** Gestiona las cajas rompibles del nivel y las repone entre rondas. */
export class Crates {
	readonly list: BreakableCrate[] = [];
	private material = new MeshLambertMaterial({ map: breakableCrateTexture() });
	private flash = new MeshBasicMaterial({ color: 0xffffff });
	private geometry = new BoxGeometry(CRATES.size, CRATES.size, CRATES.size);

	constructor(
		private readonly scene: Scene,
		private readonly level: Level,
	) {}

	/** Coloca cajas en los huecos libres (no encima del jugador ni de otras cajas) */
	refill(playerPos: Vector3): void {
		for (const spot of this.level.crateSpots) {
			if (this.list.some((c) => c.base.equals(spot))) continue;
			if (Math.hypot(playerPos.x - spot.x, playerPos.z - spot.z) < 1.5 && Math.abs(playerPos.y - spot.y) < 2) continue;
			const crate = new BreakableCrate(spot.clone(), this.material, this.flash, this.geometry);
			this.list.push(crate);
			this.scene.add(crate.root);
			this.level.colliders.push(crate.collider);
		}
	}

	get meshes(): Object3D[] {
		return this.list.filter((c) => c.alive).flatMap((c) => c.meshes);
	}

	/** Actualiza parpadeos y devuelve las que se acaban de romper */
	update(dt: number, world: World, onBroken: (crate: BreakableCrate) => void): void {
		for (let i = this.list.length - 1; i >= 0; i--) {
			const c = this.list[i];
			c.update(dt);
			if (c.alive) continue;
			this.remove(i);
			world.particles.burst(c.center, 0xa0703a, 40, 7, 0.14, 0.9);
			world.particles.burst(c.center, 0xffd24a, 10, 5, 0.1, 0.5);
			onBroken(c);
		}
	}

	private remove(i: number): void {
		const c = this.list[i];
		this.scene.remove(c.root);
		const idx = this.level.colliders.indexOf(c.collider);
		if (idx >= 0) this.level.colliders.splice(idx, 1);
		this.list.splice(i, 1);
	}

	clear(): void {
		for (let i = this.list.length - 1; i >= 0; i--) this.remove(i);
	}

	static rollLoot(): CrateLoot {
		const r = Math.random();
		if (r < CRATES.grenadeChance) return 'grenade';
		if (r < CRATES.grenadeChance + CRATES.healthChance) return 'health';
		return 'ammo';
	}
}
