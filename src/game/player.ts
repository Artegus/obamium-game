import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { AABB, groundHeightAt, resolveCylinder } from './collision';
import { PLAYER } from './config';
import { Input } from './input';

const PLAYER_HEIGHT = 1.8;

export class Player {
	readonly camera: PerspectiveCamera;
	readonly position = new Vector3();
	readonly velocity = new Vector3();
	yaw = 0;
	pitch = 0;
	hp = PLAYER.maxHp;
	alive = true;
	onGround = true;
	sensitivity: number;

	/** Fase/amplitud del balanceo al caminar (lo usa también el arma) */
	bobPhase = 0;
	bobAmount = 0;
	private shakeAmount = 0;
	private punch = 0;
	private deathTime = 0;
	private landDip = 0;
	/** Lanzado por una plataforma de salto o un empujón: conserva la inercia hasta aterrizar */
	launched = false;
	/** Desfase de cámara al subir escalones, para que no dé tirones */
	private stepOffset = 0;

	constructor(aspect: number) {
		this.camera = new PerspectiveCamera(72, aspect, 0.05, 400);
		this.camera.rotation.order = 'YXZ';
		const saved = Number(localStorage.getItem('obamium.sensitivity'));
		this.sensitivity = saved > 0 ? saved : PLAYER.defaultSensitivity;
		this.reset();
	}

	reset(): void {
		this.position.set(0, 0, 14);
		this.velocity.set(0, 0, 0);
		this.yaw = 0;
		this.pitch = 0;
		this.hp = PLAYER.maxHp;
		this.alive = true;
		this.onGround = true;
		this.shakeAmount = 0;
		this.punch = 0;
		this.deathTime = 0;
		this.launched = false;
		this.stepOffset = 0;
	}

	launch(velocity: Vector3): void {
		this.velocity.copy(velocity);
		this.onGround = false;
		this.launched = true;
	}

	setSensitivity(value: number): void {
		this.sensitivity = MathUtils.clamp(value, 0.0004, 0.008);
		localStorage.setItem('obamium.sensitivity', String(this.sensitivity));
	}

	eye(target = new Vector3()): Vector3 {
		return target.set(this.position.x, this.position.y + PLAYER.eyeHeight, this.position.z);
	}

	/** Centro del cuerpo, para colisiones con proyectiles */
	center(target = new Vector3()): Vector3 {
		return target.set(this.position.x, this.position.y + 1, this.position.z);
	}

	forward(target = new Vector3()): Vector3 {
		return this.camera.getWorldDirection(target);
	}

	shake(amount: number): void {
		this.shakeAmount = Math.min(1.2, this.shakeAmount + amount);
	}

	viewPunch(amount: number): void {
		this.punch += amount;
	}

	update(dt: number, input: Input, colliders: AABB[], controls: boolean): void {
		if (!this.alive) {
			this.deathTime += dt;
			this.velocity.x *= 0.9;
			this.velocity.z *= 0.9;
		}

		// --- mirar
		if (controls && this.alive) {
			const [mx, my] = input.consumeMouseDelta();
			this.yaw -= mx * this.sensitivity;
			this.pitch -= my * this.sensitivity;
			this.pitch = MathUtils.clamp(this.pitch, -1.5, 1.5);
		} else {
			input.consumeMouseDelta();
		}

		// --- moverse
		let fx = 0;
		let fz = 0;
		if (controls && this.alive) {
			if (input.key('KeyW') || input.key('ArrowUp')) fz += 1;
			if (input.key('KeyS') || input.key('ArrowDown')) fz -= 1;
			if (input.key('KeyD') || input.key('ArrowRight')) fx += 1;
			if (input.key('KeyA') || input.key('ArrowLeft')) fx -= 1;
			fx += input.move.x;
			fz += input.move.y;
		}
		const sin = Math.sin(this.yaw);
		const cos = Math.cos(this.yaw);
		let wx = -sin * fz + cos * fx;
		let wz = -cos * fz - sin * fx;
		// el teclado da longitud 1 (o √2 en diagonal); el joystick puede dar menos para andar despacio
		const len = Math.hypot(wx, wz);
		if (len > 1) {
			wx /= len;
			wz /= len;
		}
		const targetX = wx * PLAYER.speed;
		const targetZ = wz * PLAYER.speed;
		if (!this.launched) {
			const accel = PLAYER.accel * (this.onGround ? 1 : PLAYER.airControl) * dt;
			this.velocity.x = approach(this.velocity.x, targetX, accel);
			this.velocity.z = approach(this.velocity.z, targetZ, accel);
		} else if (len > 0) {
			// un poco de control en el aire durante el vuelo
			this.velocity.x += wx * PLAYER.accel * 0.08 * dt;
			this.velocity.z += wz * PLAYER.accel * 0.08 * dt;
		}

		if (controls && this.alive && this.onGround && input.key('Space')) {
			this.velocity.y = PLAYER.jumpVelocity;
			this.onGround = false;
		}
		this.velocity.y -= PLAYER.gravity * dt;

		const wasOnGround = this.onGround;
		const fallSpeed = this.velocity.y;
		this.position.addScaledVector(this.velocity, dt);
		resolveCylinder(this.position, PLAYER.radius, PLAYER_HEIGHT, PLAYER.stepHeight, colliders);
		const ground = groundHeightAt(this.position, PLAYER.radius, PLAYER.stepHeight, colliders);
		if (this.position.y <= ground) {
			const stepUp = ground - this.position.y;
			if (wasOnGround && stepUp > 0.05) this.stepOffset -= stepUp;
			this.position.y = ground;
			this.launched = false;
			if (!wasOnGround && fallSpeed < -6) this.landDip = Math.min(0.25, -fallSpeed * 0.02);
			this.velocity.y = 0;
			this.onGround = true;
		} else if (this.onGround && this.position.y - ground < 0.5 && this.velocity.y <= 0) {
			// bajar escalones pequeños pegado al suelo
			this.stepOffset += this.position.y - ground;
			this.position.y = ground;
			this.velocity.y = 0;
		} else {
			this.onGround = false;
		}

		// --- balanceo
		const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
		const moving = this.onGround && horizSpeed > 0.5;
		this.bobAmount = approach(this.bobAmount, moving ? Math.min(1, horizSpeed / PLAYER.speed) : 0, dt * 6);
		if (moving) this.bobPhase += dt * horizSpeed * 1.35;

		this.updateCamera(dt);
	}

	private updateCamera(dt: number): void {
		const cam = this.camera;
		this.eye(cam.position);
		this.stepOffset = approach(this.stepOffset, 0, dt * (2 + Math.abs(this.stepOffset) * 14));
		cam.position.y += Math.abs(Math.sin(this.bobPhase)) * 0.07 * this.bobAmount - this.landDip + this.stepOffset;
		this.landDip = Math.max(0, this.landDip - dt * 0.8);

		this.punch = approach(this.punch, 0, dt * (0.4 + this.punch * 6));
		let roll = 0;
		if (!this.alive) {
			const t = Math.min(1, this.deathTime / 0.8);
			cam.position.y = MathUtils.lerp(cam.position.y, this.position.y + 0.35, t);
			roll = t * 0.9;
		}

		let sx = 0;
		let sy = 0;
		if (this.shakeAmount > 0) {
			this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.2);
			const s = this.shakeAmount * this.shakeAmount * 0.12;
			sx = (Math.random() - 0.5) * s;
			sy = (Math.random() - 0.5) * s;
		}
		cam.rotation.set(this.pitch + this.punch + sy, this.yaw + sx, roll);
		cam.updateMatrixWorld();
	}
}

function approach(value: number, target: number, step: number): number {
	if (value < target) return Math.min(target, value + step);
	return Math.max(target, value - step);
}
