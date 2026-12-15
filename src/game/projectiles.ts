import { AdditiveBlending, Color, Scene, Sprite, SpriteMaterial, Texture, Vector3 } from 'three';
import { pointInBoxes } from './collision';
import { orbTexture } from './textures';
import type { World } from './world';

export type ProjectileStyle = 'toxic' | 'boss';

interface Projectile {
	sprite: Sprite;
	vel: Vector3;
	damage: number;
	life: number;
	radius: number;
	color: Color;
}

const STYLE: Record<ProjectileStyle, { core: string; glow: string; color: number }> = {
	toxic: { core: '#8cff5a', glow: '#2f8f1a', color: 0x8cff5a },
	boss: { core: '#ff5af0', glow: '#7a1a90', color: 0xff5af0 },
};

/** Proyectiles enemigos: bolas de energía que se pueden esquivar. */
export class Projectiles {
	private list: Projectile[] = [];
	private materials = new Map<ProjectileStyle, SpriteMaterial>();
	private tmp = new Vector3();

	constructor(private readonly scene: Scene) {
		for (const style of Object.keys(STYLE) as ProjectileStyle[]) {
			const s = STYLE[style];
			const tex: Texture = orbTexture(s.core, s.glow);
			this.materials.set(style, new SpriteMaterial({ map: tex, blending: AdditiveBlending, depthWrite: false, fog: false }));
		}
	}

	fire(from: Vector3, dir: Vector3, speed: number, damage: number, style: ProjectileStyle, size = 0.6): void {
		const sprite = new Sprite(this.materials.get(style)!);
		sprite.position.copy(from);
		sprite.scale.setScalar(size);
		this.scene.add(sprite);
		this.list.push({
			sprite,
			vel: dir.clone().normalize().multiplyScalar(speed),
			damage,
			life: 6,
			radius: size * 0.45,
			color: new Color(STYLE[style].color),
		});
	}

	update(dt: number, world: World): void {
		const playerCenter = world.player.center(this.tmp);
		for (let i = this.list.length - 1; i >= 0; i--) {
			const p = this.list[i];
			p.life -= dt;
			p.sprite.position.addScaledVector(p.vel, dt);
			const pos = p.sprite.position;
			let dead = p.life <= 0;
			if (!dead && world.player.alive) {
				const dx = pos.x - playerCenter.x;
				const dz = pos.z - playerCenter.z;
				const dy = pos.y - playerCenter.y;
				if (dx * dx + dz * dz < (0.45 + p.radius) ** 2 && Math.abs(dy) < 1 + p.radius) {
					world.damagePlayer(p.damage, pos);
					dead = true;
				}
			}
			if (!dead && (pos.y < 0 || pointInBoxes(pos, world.level.colliders))) {
				dead = true;
			}
			if (dead) {
				world.particles.burst(pos, p.color, 10, 4, 0.12, 0.4, 6);
				this.scene.remove(p.sprite);
				this.list.splice(i, 1);
			}
		}
	}

	clear(): void {
		this.list.forEach((p) => this.scene.remove(p.sprite));
		this.list = [];
	}
}
