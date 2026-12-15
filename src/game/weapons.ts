import { AdditiveBlending, DirectionalLight, Group, HemisphereLight, Object3D, PerspectiveCamera, Scene, Sprite, SpriteMaterial } from 'three';
import type { Assets } from './assets';
import type { AudioManager, SoundHandle } from './audio';
import { GRENADE, MELEE, RELOAD_SOUND_URL, WEAPONS, WeaponDef } from './config';
import type { Input } from './input';
import type { Player } from './player';

interface WeaponState {
	def: WeaponDef;
	mag: number;
	reserve: number;
	model: Object3D;
}

const SWITCH_TIME = 0.36;
const THROW_TIME = 0.4;

export interface WeaponActions {
	/** Disparo hitscan con la dispersión actual */
	fire(def: WeaponDef, spread: number): void;
	/** Momento de impacto del golpe cuerpo a cuerpo */
	melee(): void;
	/** Momento en que la granada sale de la mano */
	throwGrenade(): void;
}

/**
 * Armas en primera persona: estado (cargador, reserva, recarga, cambio) y el
 * "viewmodel" que se dibuja encima del mundo con su propia cámara.
 */
export class WeaponSystem {
	readonly scene = new Scene();
	readonly camera = new PerspectiveCamera(58, 1, 0.01, 10);
	readonly states: WeaponState[];
	current = 0;
	/** Tiempo restante de fogonazo (lo usa el juego para la luz) */
	flashTime = 0;
	reloadT = -1;
	private holder = new Group();
	private flash: Sprite;
	private cooldown = 0;
	private bloom = 0;
	private switchT = 0;
	private switchTo = -1;
	private kickZ = 0;
	private kickRot = 0;
	private swayX = 0;
	private swayY = 0;
	private lastYaw = 0;
	private lastPitch = 0;
	private triggerHeld = false;
	private reloadSound: SoundHandle | null = null;
	grenades = GRENADE.start;
	/** Progreso del golpe cuerpo a cuerpo (<0 = inactivo) */
	private meleeT = -1;
	private meleeCooldown = 0;
	private meleeDone = false;
	private throwT = -1;
	private throwDone = false;
	private throwCooldown = 0;

	constructor(assets: Assets) {
		this.scene.add(new HemisphereLight(0xdde4ff, 0x302830, 1.7));
		const key = new DirectionalLight(0xffffff, 1.8);
		key.position.set(1, 2, 1.5);
		this.scene.add(key);
		this.scene.add(this.camera);
		this.camera.add(this.holder);

		this.states = WEAPONS.map((def) => {
			const model = assets.guns[def.id].clone(true);
			model.visible = false;
			this.holder.add(model);
			return { def, mag: def.magSize, reserve: def.startReserve, model };
		});

		this.flash = new Sprite(new SpriteMaterial({ map: assets.flashTexture, blending: AdditiveBlending, depthWrite: false, transparent: true }));
		this.flash.visible = false;
		this.holder.add(this.flash);
		this.reset();
	}

	get state(): WeaponState {
		return this.states[this.current];
	}

	get isReloading(): boolean {
		return this.reloadT >= 0;
	}

	get isSwitching(): boolean {
		return this.switchT > 0;
	}

	reset(): void {
		for (const s of this.states) {
			s.mag = s.def.magSize;
			s.reserve = s.def.startReserve;
		}
		this.current = 1;
		this.reloadT = -1;
		this.switchT = 0;
		this.switchTo = -1;
		this.cooldown = 0;
		this.bloom = 0;
		this.grenades = GRENADE.start;
		this.meleeT = -1;
		this.throwT = -1;
		this.meleeCooldown = 0;
		this.throwCooldown = 0;
		this.showCurrent();
	}

	setAspect(aspect: number): void {
		this.camera.aspect = aspect;
		this.camera.updateProjectionMatrix();
	}

	/** Devuelve true si se ha podido añadir munición */
	addAmmo(amount: number): boolean {
		let added = false;
		for (const s of this.states) {
			if (s.reserve === Infinity || s.reserve >= s.def.maxReserve) continue;
			s.reserve = Math.min(s.def.maxReserve, s.reserve + amount);
			added = true;
		}
		return added;
	}

	/** Devuelve true si se ha podido añadir granadas */
	addGrenades(amount: number): boolean {
		if (this.grenades >= GRENADE.max) return false;
		this.grenades = Math.min(GRENADE.max, this.grenades + amount);
		return true;
	}

	get busy(): boolean {
		return this.meleeT >= 0 || this.throwT >= 0;
	}

	needsAmmo(): boolean {
		return this.states.some((s) => s.reserve !== Infinity && s.reserve < s.def.maxReserve);
	}

	private showCurrent(): void {
		this.states.forEach((s, i) => (s.model.visible = i === this.current));
		const def = this.state.def;
		this.flash.position.set(0, 0.02, -def.viewLength / 2 - 0.04);
		this.flash.scale.setScalar(def.id === 'rifle' ? 0.2 : 0.15);
	}

	private startSwitch(index: number, audio: AudioManager): void {
		if (index === this.current || index < 0 || index >= this.states.length || this.busy) return;
		if (this.switchT > 0 && this.switchTo === index) return;
		this.cancelReload();
		this.switchTo = index;
		this.switchT = SWITCH_TIME;
		audio.weaponSwitch();
	}

	private cancelReload(): void {
		this.reloadT = -1;
		this.reloadSound?.stop(0.15);
		this.reloadSound = null;
	}

	private startReload(audio: AudioManager): void {
		const s = this.state;
		if (this.isReloading || s.mag >= s.def.magSize || s.reserve <= 0) return;
		this.reloadT = 0;
		this.reloadSound = audio.playSample(RELOAD_SOUND_URL, 0.5, { duration: s.def.reloadTime, rate: 2.05 / Math.max(1.2, s.def.reloadTime + 0.3) });
	}

	update(dt: number, input: Input, player: Player, audio: AudioManager, controls: boolean, actions: WeaponActions): void {
		this.cooldown -= dt;
		this.meleeCooldown -= dt;
		this.throwCooldown -= dt;
		this.flashTime -= dt;
		this.bloom = Math.max(0, this.bloom - dt * 0.12);

		if (controls && player.alive) {
			// cambio de arma
			if (input.keyPressed('Digit1')) this.startSwitch(0, audio);
			if (input.keyPressed('Digit2')) this.startSwitch(1, audio);
			const wheel = input.consumeWheel();
			if (wheel !== 0 || input.keyPressed('KeyQ')) {
				const base = this.switchT > 0 ? this.switchTo : this.current;
				this.startSwitch((base + 1) % this.states.length, audio);
			}
			if (input.keyPressed('KeyR') && !this.busy) this.startReload(audio);

			// golpe cuerpo a cuerpo (clic derecho o F)
			if ((input.mouseClicked(2) || input.keyPressed('KeyF')) && this.meleeCooldown <= 0 && !this.busy && this.switchT <= 0) {
				this.cancelReload();
				this.meleeT = 0;
				this.meleeDone = false;
				this.meleeCooldown = MELEE.cooldown;
				audio.whoosh();
			}
			// granada
			if (input.keyPressed('KeyG') && this.grenades > 0 && this.throwCooldown <= 0 && !this.busy && this.switchT <= 0) {
				this.cancelReload();
				this.grenades--;
				this.throwT = 0;
				this.throwDone = false;
				this.throwCooldown = GRENADE.cooldown;
				audio.whoosh();
			}
		} else {
			input.consumeWheel();
		}

		if (this.meleeT >= 0) {
			this.meleeT += dt;
			if (!this.meleeDone && this.meleeT >= MELEE.impactTime) {
				this.meleeDone = true;
				actions.melee();
			}
			if (this.meleeT >= MELEE.duration) this.meleeT = -1;
		}
		if (this.throwT >= 0) {
			this.throwT += dt;
			if (!this.throwDone && this.throwT >= THROW_TIME * 0.4) {
				this.throwDone = true;
				actions.throwGrenade();
			}
			if (this.throwT >= THROW_TIME) this.throwT = -1;
		}

		// progreso del cambio
		if (this.switchT > 0) {
			const before = this.switchT;
			this.switchT -= dt;
			if (before > SWITCH_TIME / 2 && this.switchT <= SWITCH_TIME / 2) {
				this.current = this.switchTo;
				this.showCurrent();
			}
			if (this.switchT <= 0) {
				this.switchT = 0;
				this.switchTo = -1;
			}
		}

		// recarga
		const s = this.state;
		if (this.reloadT >= 0) {
			this.reloadT += dt;
			if (this.reloadT >= s.def.reloadTime) {
				const take = Math.min(s.def.magSize - s.mag, s.reserve);
				s.mag += take;
				if (s.reserve !== Infinity) s.reserve -= take;
				this.reloadT = -1;
				this.reloadSound = null;
			}
		}

		// disparo
		const trigger = controls && player.alive && input.mouse(0);
		const pressedNow = trigger && !this.triggerHeld;
		this.triggerHeld = trigger;
		if (trigger && (s.def.auto || pressedNow) && this.cooldown <= 0 && this.switchT <= 0 && this.reloadT < 0 && !this.busy) {
			if (s.mag > 0) {
				s.mag--;
				this.cooldown = s.def.fireInterval;
				actions.fire(s.def, s.def.spread + this.bloom);
				this.bloom = Math.min(s.def.maxBloom, this.bloom + s.def.bloom);
				audio.playSample(s.def.soundUrl, s.def.soundVolume, { rate: 0.95 + Math.random() * 0.1 });
				this.kickZ = s.def.kick;
				this.kickRot = s.def.kick * 2.2;
				this.flashTime = 0.05;
				this.flash.material.rotation = Math.random() * Math.PI * 2;
				player.viewPunch(s.def.viewPunch);
				if (s.mag === 0) this.startReload(audio);
			} else if (pressedNow) {
				audio.empty();
				if (s.reserve > 0) this.startReload(audio);
				else {
					// sin balas: cambia a un arma que tenga munición
					const next = this.states.findIndex((w) => w.mag > 0 || w.reserve > 0);
					if (next >= 0) this.startSwitch(next, audio);
				}
			}
		}

		this.animate(dt, player);
	}

	private animate(dt: number, player: Player): void {
		const def = this.state.def;
		// inercia al girar la cámara
		const dyaw = player.yaw - this.lastYaw;
		const dpitch = player.pitch - this.lastPitch;
		this.lastYaw = player.yaw;
		this.lastPitch = player.pitch;
		this.swayX += (Math.max(-0.08, Math.min(0.08, dyaw * 0.6)) - this.swayX) * Math.min(1, dt * 10);
		this.swayY += (Math.max(-0.08, Math.min(0.08, dpitch * 0.6)) - this.swayY) * Math.min(1, dt * 10);

		this.kickZ += -this.kickZ * Math.min(1, dt * 14);
		this.kickRot += -this.kickRot * Math.min(1, dt * 12);

		const bob = player.bobAmount;
		const phase = player.bobPhase;
		let x = def.viewOffset[0] + Math.sin(phase) * 0.014 * bob + this.swayX;
		let y = def.viewOffset[1] - Math.abs(Math.cos(phase)) * 0.012 * bob - this.swayY * 0.6;
		const z = def.viewOffset[2] + this.kickZ;
		let rx = this.kickRot - this.swayY;
		let ry = 0.04;
		let rz = this.swayX * 0.8;
		let zz = z;

		if (this.reloadT >= 0) {
			const t = this.reloadT / def.reloadTime;
			const k = Math.sin(Math.min(1, t) * Math.PI);
			y -= 0.12 * k;
			rx -= 0.5 * k;
			rz += 0.45 * k;
			x -= 0.04 * k;
		}
		if (this.meleeT >= 0) {
			// culatazo: el arma gira y se lanza hacia delante a la izquierda
			const k = this.meleeT / MELEE.duration;
			const strike = k < 0.25 ? -Math.sin((k / 0.25) * Math.PI * 0.5) * 0.3 : Math.sin(((k - 0.25) / 0.75) * Math.PI);
			x -= 0.16 * strike;
			y += 0.04 * strike;
			zz -= 0.24 * strike;
			ry += 1.0 * strike;
			rz += 0.6 * strike;
			rx += 0.15 * strike;
		}
		if (this.throwT >= 0) {
			const k = Math.sin((this.throwT / THROW_TIME) * Math.PI);
			y -= 0.25 * k;
			rx -= 0.5 * k;
			rz -= 0.3 * k;
		}
		if (this.switchT > 0) {
			const half = SWITCH_TIME / 2;
			const k = this.switchT > half ? 1 - (this.switchT - half) / half : this.switchT / half;
			y -= 0.4 * k;
			rx -= 0.6 * k;
		}
		if (!player.alive) y -= 0.5;

		this.holder.position.set(x, y, zz);
		this.holder.rotation.set(rx, ry, rz);
		this.flash.visible = this.flashTime > 0;
	}
}
