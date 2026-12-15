import { IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Scene, Vector3 } from 'three';
import { AABB } from './collision';
import { GRENADE } from './config';

interface LiveGrenade {
	mesh: Mesh;
	light: Mesh;
	vel: Vector3;
	fuse: number;
	bounces: number;
}

export interface GrenadeHooks {
	/** ¿Hay un enemigo tocando este punto? (detona al impactar) */
	touchesEnemy(p: Vector3, radius: number): boolean;
	explode(p: Vector3): void;
	bounce(p: Vector3, speed: number): void;
}

const RADIUS = 0.14;

/** Granadas del jugador: física simple con rebotes contra el suelo y las cajas de colisión. */
export class Grenades {
	private list: LiveGrenade[] = [];
	private geometry = new IcosahedronGeometry(RADIUS, 0);
	private material = new MeshLambertMaterial({ color: 0x55652a, flatShading: true });
	private lightGeometry = new IcosahedronGeometry(0.05, 0);
	private lightMaterial = new MeshBasicMaterial({ color: 0xff2020 });

	constructor(private readonly scene: Scene) {}

	throw(from: Vector3, dir: Vector3, inherit: Vector3): void {
		const mesh = new Mesh(this.geometry, this.material);
		mesh.position.copy(from);
		const light = new Mesh(this.lightGeometry, this.lightMaterial);
		light.position.y = RADIUS;
		mesh.add(light);
		this.scene.add(mesh);
		const vel = dir.clone().normalize().multiplyScalar(GRENADE.throwSpeed);
		vel.y += GRENADE.throwUp;
		vel.x += inherit.x * 0.5;
		vel.z += inherit.z * 0.5;
		this.list.push({ mesh, light, vel, fuse: GRENADE.fuse, bounces: 0 });
	}

	update(dt: number, colliders: AABB[], hooks: GrenadeHooks): void {
		for (let i = this.list.length - 1; i >= 0; i--) {
			const g = this.list[i];
			g.fuse -= dt;
			g.vel.y -= GRENADE.gravity * dt;
			const p = g.mesh.position;
			// movimiento eje a eje para saber contra qué cara rebota
			for (const axis of ['x', 'y', 'z'] as const) {
				const before = p[axis];
				p[axis] += g.vel[axis] * dt;
				if (this.inside(p, colliders) || (axis === 'y' && p.y < RADIUS)) {
					p[axis] = axis === 'y' && p.y < RADIUS ? RADIUS : before;
					const speed = Math.abs(g.vel[axis]);
					g.vel[axis] *= axis === 'y' ? -0.4 : -0.5;
					if (axis === 'y') {
						g.vel.x *= 0.7;
						g.vel.z *= 0.7;
					}
					if (speed > 2) hooks.bounce(p, speed);
					g.bounces++;
				}
			}
			g.mesh.rotation.x += g.vel.z * dt * 3;
			g.mesh.rotation.z -= g.vel.x * dt * 3;
			// la luz parpadea más rápido al acercarse la explosión
			const rate = g.fuse < 0.6 ? 20 : 6;
			g.light.visible = Math.floor(g.fuse * rate) % 2 === 0;

			if (g.fuse <= 0 || hooks.touchesEnemy(p, RADIUS)) {
				hooks.explode(p.clone());
				this.scene.remove(g.mesh);
				this.list.splice(i, 1);
			}
		}
	}

	private inside(p: Vector3, boxes: AABB[]): boolean {
		for (const b of boxes) {
			if (
				p.x > b.minX - RADIUS &&
				p.x < b.maxX + RADIUS &&
				p.y > b.minY - RADIUS &&
				p.y < b.maxY + RADIUS &&
				p.z > b.minZ - RADIUS &&
				p.z < b.maxZ + RADIUS
			)
				return true;
		}
		return false;
	}

	clear(): void {
		this.list.forEach((g) => this.scene.remove(g.mesh));
		this.list = [];
	}
}
