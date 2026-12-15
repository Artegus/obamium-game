import {
	BufferAttribute,
	BufferGeometry,
	Color,
	ConeGeometry,
	DynamicDrawUsage,
	Material,
	Mesh,
	PlaneGeometry,
	Points,
	Quaternion,
	Scene,
	ShaderMaterial,
	Texture,
	Vector3,
	MeshBasicMaterial,
} from 'three';
import { AABB } from './collision';

const MAX_PARTICLES = 3000;

/**
 * Partículas cuadradas (puntos) con física simple. Al renderizarse a baja
 * resolución se ven como "píxeles" sueltos, al estilo de los shooters clásicos.
 */
export class Particles {
	private pos = new Float32Array(MAX_PARTICLES * 3);
	private vel = new Float32Array(MAX_PARTICLES * 3);
	private col = new Float32Array(MAX_PARTICLES * 3);
	private size = new Float32Array(MAX_PARTICLES);
	private life = new Float32Array(MAX_PARTICLES);
	private maxLife = new Float32Array(MAX_PARTICLES);
	private gravity = new Float32Array(MAX_PARTICLES);
	private baseSize = new Float32Array(MAX_PARTICLES);
	private cursor = 0;
	private geometry = new BufferGeometry();
	readonly points: Points;

	constructor(scene: Scene) {
		this.geometry.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
		this.geometry.setAttribute('color', new BufferAttribute(this.col, 3).setUsage(DynamicDrawUsage));
		this.geometry.setAttribute('size', new BufferAttribute(this.size, 1).setUsage(DynamicDrawUsage));
		const material = new ShaderMaterial({
			uniforms: { scale: { value: 240 } },
			vertexShader: /* glsl */ `
				attribute float size;
				attribute vec3 color;
				uniform float scale;
				varying vec3 vColor;
				void main() {
					vColor = color;
					vec4 mv = modelViewMatrix * vec4(position, 1.0);
					gl_PointSize = size > 0.0 ? max(1.0, size * scale / -mv.z) : 0.0;
					gl_Position = projectionMatrix * mv;
				}
			`,
			fragmentShader: /* glsl */ `
				varying vec3 vColor;
				void main() { gl_FragColor = vec4(vColor, 1.0); }
			`,
		});
		this.points = new Points(this.geometry, material);
		this.points.frustumCulled = false;
		scene.add(this.points);
	}

	setViewportHeight(h: number, fovDeg: number): void {
		(this.points.material as ShaderMaterial).uniforms.scale.value = h / (2 * Math.tan((fovDeg * Math.PI) / 360));
	}

	spawn(p: Vector3, v: Vector3, color: Color, size: number, life: number, gravity = 18): void {
		const i = this.cursor;
		this.cursor = (this.cursor + 1) % MAX_PARTICLES;
		this.pos.set([p.x, p.y, p.z], i * 3);
		this.vel.set([v.x, v.y, v.z], i * 3);
		this.col.set([color.r, color.g, color.b], i * 3);
		this.baseSize[i] = size;
		this.size[i] = size;
		this.life[i] = life;
		this.maxLife[i] = life;
		this.gravity[i] = gravity;
	}

	burst(p: Vector3, color: Color | number, count: number, speed: number, size = 0.12, life = 0.7, gravity = 18): void {
		const c = color instanceof Color ? color : new Color(color);
		const v = new Vector3();
		const tmp = new Color();
		for (let i = 0; i < count; i++) {
			v.set(Math.random() * 2 - 1, Math.random() * 2 - 0.4, Math.random() * 2 - 1)
				.normalize()
				.multiplyScalar(speed * (0.3 + Math.random() * 0.7));
			tmp.copy(c).multiplyScalar(0.7 + Math.random() * 0.5);
			this.spawn(p, v, tmp, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.8), gravity);
		}
	}

	update(dt: number): void {
		for (let i = 0; i < MAX_PARTICLES; i++) {
			if (this.life[i] <= 0) {
				this.size[i] = 0;
				continue;
			}
			this.life[i] -= dt;
			const k = i * 3;
			this.vel[k + 1] -= this.gravity[i] * dt;
			this.pos[k] += this.vel[k] * dt;
			this.pos[k + 1] += this.vel[k + 1] * dt;
			this.pos[k + 2] += this.vel[k + 2] * dt;
			if (this.pos[k + 1] < 0.02) {
				this.pos[k + 1] = 0.02;
				this.vel[k + 1] *= -0.3;
				this.vel[k] *= 0.6;
				this.vel[k + 2] *= 0.6;
			}
			this.size[i] = this.baseSize[i] * Math.min(1, (this.life[i] / this.maxLife[i]) * 2.5);
		}
		this.geometry.attributes.position.needsUpdate = true;
		this.geometry.attributes.color.needsUpdate = true;
		this.geometry.attributes.size.needsUpdate = true;
	}

	clear(): void {
		this.life.fill(0);
		this.size.fill(0);
	}
}

interface Shard {
	mesh: Mesh;
	vel: Vector3;
	spin: Vector3;
	life: number;
}

/** Trocitos de pirámide que salen volando al destruir un enemigo. */
export class Shards {
	private shards: Shard[] = [];
	private geometry = new ConeGeometry(0.22, 0.32, 3);

	constructor(private readonly scene: Scene) {}

	spawn(p: Vector3, material: Material, count: number, scale = 1): void {
		for (let i = 0; i < count; i++) {
			if (this.shards.length > 80) {
				const old = this.shards.shift()!;
				this.scene.remove(old.mesh);
			}
			const mesh = new Mesh(this.geometry, material);
			mesh.position.copy(p).add(new Vector3((Math.random() - 0.5) * scale, Math.random() * scale, (Math.random() - 0.5) * scale));
			mesh.scale.setScalar(scale * (0.6 + Math.random() * 0.8));
			mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
			this.scene.add(mesh);
			this.shards.push({
				mesh,
				vel: new Vector3((Math.random() - 0.5) * 9, 4 + Math.random() * 6, (Math.random() - 0.5) * 9),
				spin: new Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
				life: 1.6 + Math.random(),
			});
		}
	}

	update(dt: number, colliders: AABB[]): void {
		for (let i = this.shards.length - 1; i >= 0; i--) {
			const s = this.shards[i];
			s.life -= dt;
			s.vel.y -= 22 * dt;
			s.mesh.position.addScaledVector(s.vel, dt);
			const floorY = 0.1 * s.mesh.scale.x;
			if (s.mesh.position.y < floorY) {
				s.mesh.position.y = floorY;
				s.vel.y *= -0.35;
				s.vel.x *= 0.6;
				s.vel.z *= 0.6;
				s.spin.multiplyScalar(0.6);
			}
			for (const b of colliders) {
				const p = s.mesh.position;
				if (p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ && p.y < b.maxY && p.y > b.minY) {
					s.vel.x *= -0.4;
					s.vel.z *= -0.4;
					p.addScaledVector(s.vel, dt * 2);
				}
			}
			s.mesh.rotation.x += s.spin.x * dt;
			s.mesh.rotation.y += s.spin.y * dt;
			s.mesh.rotation.z += s.spin.z * dt;
			if (s.life < 0.4) s.mesh.scale.multiplyScalar(Math.max(0, 1 - dt * 6));
			if (s.life <= 0) {
				this.scene.remove(s.mesh);
				this.shards.splice(i, 1);
			}
		}
	}

	clear(): void {
		this.shards.forEach((s) => this.scene.remove(s.mesh));
		this.shards = [];
	}
}

/** Agujeros de bala en paredes (pool circular). */
export class Decals {
	private pool: Mesh[] = [];
	private index = 0;
	private q = new Quaternion();
	private z = new Vector3(0, 0, 1);

	constructor(scene: Scene, texture: Texture, size = 0.18, max = 90) {
		const geo = new PlaneGeometry(size, size);
		const mat = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
		for (let i = 0; i < max; i++) {
			const m = new Mesh(geo, mat);
			m.visible = false;
			scene.add(m);
			this.pool.push(m);
		}
	}

	place(point: Vector3, normal: Vector3): void {
		const m = this.pool[this.index];
		this.index = (this.index + 1) % this.pool.length;
		m.visible = true;
		m.position.copy(point).addScaledVector(normal, 0.01);
		m.quaternion.copy(this.q.setFromUnitVectors(this.z, normal));
		m.rotateZ(Math.random() * Math.PI);
	}

	clear(): void {
		this.pool.forEach((m) => (m.visible = false));
	}
}
