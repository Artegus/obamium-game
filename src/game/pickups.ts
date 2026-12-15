import { BoxGeometry, Mesh, MeshLambertMaterial, Scene, Vector3 } from 'three';
import { PICKUPS } from './config';
import { ammoTexture, grenadePickupTexture, healthTexture } from './textures';

export type PickupKind = 'health' | 'ammo' | 'grenade';

interface Pickup {
	kind: PickupKind;
	mesh: Mesh;
	life: number;
	base: Vector3;
}

/** Botiquines y cajas de munición que flotan y giran. */
export class Pickups {
	private list: Pickup[] = [];
	private geometry = new BoxGeometry(0.6, 0.6, 0.6);
	private materials: Record<PickupKind, MeshLambertMaterial>;

	constructor(private readonly scene: Scene) {
		this.materials = {
			health: new MeshLambertMaterial({ map: healthTexture(), emissive: 0x401010 }),
			ammo: new MeshLambertMaterial({ map: ammoTexture(), emissive: 0x103010 }),
			grenade: new MeshLambertMaterial({ map: grenadePickupTexture(), emissive: 0x202808 }),
		};
	}

	spawn(kind: PickupKind, at: Vector3, lifetime = PICKUPS.lifetime): void {
		const mesh = new Mesh(this.geometry, this.materials[kind]);
		const base = at.clone().setY(at.y + 0.6);
		mesh.position.copy(base);
		this.scene.add(mesh);
		this.list.push({ kind, mesh, life: lifetime, base });
	}

	/** @param tryCollect decide si el jugador puede recoger ese tipo ahora mismo */
	update(dt: number, time: number, playerPos: Vector3, tryCollect: (kind: PickupKind) => boolean): void {
		for (let i = this.list.length - 1; i >= 0; i--) {
			const p = this.list[i];
			p.life -= dt;
			p.mesh.rotation.y = time * 2 + i;
			p.mesh.position.y = p.base.y + Math.sin(time * 3 + i) * 0.15;
			p.mesh.visible = p.life > 4 || Math.floor(p.life * 8) % 2 === 0;
			const dx = playerPos.x - p.base.x;
			const dz = playerPos.z - p.base.z;
			const near = dx * dx + dz * dz < 1.3 * 1.3 && Math.abs(playerPos.y - p.base.y) < 2;
			if ((near && tryCollect(p.kind)) || p.life <= 0) {
				this.scene.remove(p.mesh);
				this.list.splice(i, 1);
			}
		}
	}

	clear(): void {
		this.list.forEach((p) => this.scene.remove(p.mesh));
		this.list = [];
	}
}
