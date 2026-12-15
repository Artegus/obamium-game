import { Color, Group, MathUtils, Object3D, PointLight, Raycaster, Scene, Vector3 } from 'three';
import { Assets, createPyramidInstance, loadAssets } from './assets';
import { AudioManager } from './audio';
import { Boss } from './boss';
import { BOSS, CRATES, ENEMIES, EnemyKind, GRENADE, MELEE, PICKUPS, PLAYER, RELOAD_SOUND_URL, SCORE, SkinVariant, WEAPONS, WeaponDef } from './config';
import { BreakableCrate, Crates } from './crates';
import { Grenades } from './grenades';
import { Enemy, Target } from './enemies';
import { Hud } from './hud';
import { Input } from './input';
import { Level } from './level';
import { Decals, Particles, Shards } from './particles';
import { Pickups, PickupKind } from './pickups';
import { Player } from './player';
import { Projectiles } from './projectiles';
import { RetroRenderer } from './renderer';
import { HighScore, insertHighScore, loadHighScores, qualifies, ScoreKeeper } from './score';
import { decalTexture } from './textures';
import { inRect, NAME_ALPHABET, nameEntryLayout, pauseLayout, TouchControls } from './touch';
import { WeaponSystem } from './weapons';
import type { World } from './world';

export type GameState = 'loading' | 'title' | 'playing' | 'paused' | 'dead' | 'gameover';

export interface Announcement {
	text: string;
	sub: string;
	color: string;
	t: number;
	duration: number;
}

export interface Popup {
	text: string;
	pos: Vector3;
	color: string;
	t: number;
}

interface WaveState {
	queue: EnemyKind[];
	spawnTimer: number;
	spawnInterval: number;
	maxAlive: number;
	/** Cuenta atrás de la pausa entre rondas (<0 = ronda en curso) */
	intermission: number;
	damageTaken: number;
}

const DEV = import.meta.env.DEV;
const params = new URLSearchParams(location.search);

export class Game implements World {
	readonly scene = new Scene();
	readonly input: Input;
	readonly touch: TouchControls;
	readonly audio = new AudioManager();
	readonly renderer: RetroRenderer;
	readonly hud: Hud;
	readonly score = new ScoreKeeper();
	readonly player: Player;

	assets!: Assets;
	level!: Level;
	weapons!: WeaponSystem;
	particles!: Particles;
	shards!: Shards;
	decals!: Decals;
	projectiles!: Projectiles;
	pickups!: Pickups;
	grenades!: Grenades;
	crates!: Crates;

	state: GameState = 'loading';
	loadProgress = 0;
	loadError = '';
	/** Tiempo de juego (se congela en pausa) */
	time = 0;
	/** Tiempo real, para parpadeos de UI */
	clock = 0;
	round = 0;
	enemies: Enemy[] = [];
	boss: Boss | null = null;
	bossAppearances = 0;
	wave: WaveState = { queue: [], spawnTimer: 0, spawnInterval: 1, maxAlive: 8, intermission: -1, damageTaken: 0 };
	announcement: Announcement | null = null;
	popups: Popup[] = [];
	hitMarker = { t: 0, kill: false, crit: false };
	damageFlash = 0;
	pickupFlash = 0;
	damageIndicators: { angle: number; t: number }[] = [];
	highScores: HighScore[] = loadHighScores();
	nameEntry = '';
	enteringName = false;
	lastEntry: HighScore | null = null;
	deadTimer = 0;
	gameOverT = 0;

	private muzzleLight = new PointLight(0xffc070, 0, 14, 2);
	private raycaster = new Raycaster();
	private titleProps = new Group();
	private titleMinions: Object3D[] = [];
	private last = performance.now();
	private readonly noLock = DEV && params.has('nolock');
	/** Tiempo jugando sin pointer lock (p. ej. si el navegador lo rechazó) */
	private unlockedTime = 0;

	constructor(viewCanvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) {
		this.renderer = new RetroRenderer(viewCanvas);
		this.hud = new Hud(hudCanvas);
		this.input = new Input(viewCanvas);
		this.touch = new TouchControls(viewCanvas, this.input);
		this.touch.onPause = () => {
			if (this.state === 'playing') {
				this.state = 'paused';
				this.audio.select();
			}
		};
		this.touch.onGesture = () => this.onTouchGesture();
		this.player = new Player(this.renderer.width / this.renderer.height);
		this.scene.add(this.player.camera);
		this.scene.add(this.muzzleLight);

		window.addEventListener('resize', () => this.resize());
		// iOS a veces informa del tamaño antiguo justo al girar: se repite un poco después
		window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 300));
		window.visualViewport?.addEventListener('resize', () => this.resize());
		document.addEventListener('visibilitychange', () => {
			if (document.hidden && this.state === 'playing') this.state = 'paused';
		});
		document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
		document.addEventListener('pointerlockerror', () => {
			if (this.state === 'playing' && !this.noLock) this.state = 'paused';
		});
		viewCanvas.addEventListener('click', () => this.onClick());
		this.resize();
		requestAnimationFrame((t) => this.frame(t));
		void this.load();
		if (DEV) (window as unknown as { __game: Game }).__game = this;
	}

	private async load(): Promise<void> {
		try {
			const sounds = [...new Set([...WEAPONS.map((w) => w.soundUrl), RELOAD_SOUND_URL])];
			const [assets] = await Promise.all([loadAssets((p) => (this.loadProgress = p)), this.audio.preload(sounds)]);
			this.assets = assets;
			this.level = new Level(this.scene, assets);
			this.particles = new Particles(this.scene);
			this.shards = new Shards(this.scene);
			this.decals = new Decals(this.scene, decalTexture());
			this.grenades = new Grenades(this.scene);
			this.crates = new Crates(this.scene, this.level);
			this.crates.refill(this.player.position);
			this.projectiles = new Projectiles(this.scene);
			this.pickups = new Pickups(this.scene);
			this.weapons = new WeaponSystem(assets);
			this.buildTitleProps();
			this.resize();
			this.state = 'title';
		} catch (err) {
			console.error(err);
			this.loadError = String(err);
		}
	}

	// ------------------------------------------------------------------ eventos

	private resize(): void {
		this.renderer.resize();
		const aspect = this.renderer.width / this.renderer.height;
		this.player.camera.aspect = aspect;
		this.player.camera.updateProjectionMatrix();
		this.weapons?.setAspect(aspect);
		this.particles?.setViewportHeight(this.renderer.height, this.player.camera.fov);
		this.hud.resize(this.renderer.width, this.renderer.height);
		this.touch.layout(this.renderer.width, this.renderer.height);
	}

	/** Dentro de un gesto táctil: desbloquear audio y, en menús, pedir pantalla completa en horizontal */
	private onTouchGesture(): void {
		void this.audio.unlock();
		if (this.state === 'playing' || this.state === 'dead') return;
		const el = document.documentElement;
		if (document.fullscreenElement || !el.requestFullscreen) return;
		el.requestFullscreen({ navigationUI: 'hide' })
			.then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
			.catch(() => undefined);
	}

	/** Toques de menú (título, pausa, fin de partida) en coordenadas del HUD */
	private onTap(x: number, y: number): void {
		const { width: w, height: h } = this.renderer;
		switch (this.state) {
			case 'title':
				this.startGame();
				break;
			case 'paused': {
				const L = pauseLayout(w, h);
				const p = this.player;
				if (inRect(x, y, L.resume, 3)) {
					this.state = 'playing';
				} else if (inRect(x, y, L.sensDown, 3)) {
					p.setSensitivity(p.sensitivity - 0.0004);
					this.audio.select();
				} else if (inRect(x, y, L.sensUp, 3)) {
					p.setSensitivity(p.sensitivity + 0.0004);
					this.audio.select();
				} else if (inRect(x, y, L.music, 3)) {
					this.audio.toggleMusic();
				} else if (inRect(x, y, L.quit, 3)) {
					this.killPlayer();
					this.enterGameOver();
				}
				break;
			}
			case 'gameover':
				if (this.enteringName) {
					const L = nameEntryLayout(Math.round(w / 2 + 10), 150);
					const name = this.nameEntry.padEnd(3, 'A').slice(0, 3);
					for (let i = 0; i < 3; i++) {
						const dir = inRect(x, y, L.up[i], 3) ? 1 : inRect(x, y, L.down[i], 3) ? -1 : 0;
						if (!dir) continue;
						const n = NAME_ALPHABET.length;
						const next = NAME_ALPHABET[(NAME_ALPHABET.indexOf(name[i]) + dir + n) % n];
						this.nameEntry = name.slice(0, i) + next + name.slice(i + 1);
						this.audio.select();
					}
					if (inRect(x, y, L.ok, 3)) this.saveName();
				} else if (this.gameOverT > 1) {
					this.startGame();
				}
				break;
		}
	}

	private onClick(): void {
		void this.audio.unlock();
		switch (this.state) {
			case 'title':
				this.startGame();
				this.input.requestLock();
				break;
			case 'paused':
				this.input.requestLock();
				if (this.noLock) this.state = 'playing';
				break;
			case 'playing':
				if (!this.input.isLocked()) this.input.requestLock();
				break;
			case 'gameover':
				if (!this.enteringName && this.gameOverT > 1) {
					this.startGame();
					this.input.requestLock();
				}
				break;
		}
	}

	private onPointerLockChange(): void {
		if (this.input.isLocked()) {
			if (this.state === 'paused') this.state = 'playing';
		} else if (this.state === 'playing' && !this.noLock) {
			this.state = 'paused';
		}
	}

	// ------------------------------------------------------------------ partida

	startGame(startRound = 1): void {
		this.clearWorld();
		this.player.reset();
		this.weapons.reset();
		this.score.reset();
		this.round = startRound - 1;
		this.bossAppearances = Math.floor((startRound - 1) / BOSS.everyRounds);
		this.titleProps.visible = false;
		this.enteringName = false;
		this.lastEntry = null;
		this.state = 'playing';
		this.wave.queue = [];
		this.wave.intermission = 2.5;
		this.announce('PREPÁRATE', 'LOS OBAMITAS ESTÁN EN CAMINO', '#ffd24a', 2.5);
		this.audio.setTrack('game');
	}

	private clearWorld(): void {
		this.enemies.forEach((e) => e.dispose(this.scene));
		this.enemies = [];
		this.boss?.dispose();
		this.boss = null;
		this.projectiles.clear();
		this.pickups.clear();
		this.grenades.clear();
		this.crates.clear();
		this.crates.refill(new Vector3(0, -100, 0));
		this.particles.clear();
		this.shards.clear();
		this.decals.clear();
		this.popups = [];
		this.damageIndicators = [];
		this.announcement = null;
	}

	announce(text: string, sub = '', color = '#ffffff', duration = 2.5): void {
		this.announcement = { text, sub, color, t: 0, duration };
	}

	get isBossRound(): boolean {
		return this.round > 0 && this.round % BOSS.everyRounds === 0;
	}

	get enemiesRemaining(): number {
		return this.wave.queue.length + this.enemies.length + (this.boss ? 1 : 0);
	}

	private startRound(round: number): void {
		this.round = round;
		const w = this.wave;
		w.intermission = -1;
		w.damageTaken = 0;
		w.spawnTimer = 0.5;
		const boss = this.isBossRound;
		const count = boss ? BOSS.roundMinionsBase + Math.floor(round / 10) : Math.min(6 + round * 3, 48);
		w.maxAlive = boss ? BOSS.roundMinionsMaxAlive : Math.min(6 + round * 2, 22);
		w.spawnInterval = boss ? 6 : Math.max(0.35, 1.3 - round * 0.06);
		this.crates.refill(this.player.position);
		w.queue = [];
		const pool = Object.values(ENEMIES).filter((d) => d.fromRound <= round);
		const totalWeight = pool.reduce((a, d) => a + d.weight, 0);
		for (let i = 0; i < count; i++) {
			let r = Math.random() * totalWeight;
			let kind: EnemyKind = 'grunt';
			for (const d of pool) {
				r -= d.weight;
				if (r <= 0) {
					kind = d.kind;
					break;
				}
			}
			w.queue.push(kind);
		}
		// las rondas con tanques garantizan al menos uno
		if (!boss && round >= 4 && !w.queue.includes('tank')) w.queue[w.queue.length - 1] = 'tank';

		if (boss) {
			this.bossAppearances++;
			this.boss = new Boss(this, this.bossAppearances);
			w.spawnTimer = 8;
			this.announce(`RONDA ${round}`, '¡¡ OBAMIUM SE ACERCA !!', '#ff5af0', 3.5);
			this.audio.setTrack('boss');
		} else {
			this.announce(`RONDA ${round}`, `${count} OBAMITAS`, '#ffd24a', 2.2);
			this.audio.setTrack('game');
		}
		this.audio.roundStart();
	}

	private roundCleared(): void {
		const w = this.wave;
		let bonus = SCORE.roundBonus * this.round;
		const flawless = w.damageTaken === 0;
		if (flawless) bonus += SCORE.flawlessBonus;
		this.score.add(bonus);
		this.announce(`RONDA ${this.round} SUPERADA`, flawless ? `¡SIN DAÑO! +${bonus}` : `BONUS +${bonus}`, '#6dff6d', 3.5);
		this.audio.roundClear();
		this.audio.setTrack('game');
		w.intermission = 7;
		// suministros entre rondas
		this.pickups.spawn('health', this.randomOpenSpot(), 30);
		this.pickups.spawn('ammo', this.randomOpenSpot(), 30);
		if (this.isBossRound) {
			this.pickups.spawn('health', this.randomOpenSpot(), 30);
			this.pickups.spawn('ammo', this.randomOpenSpot(), 30);
		}
	}

	private randomOpenSpot(): Vector3 {
		for (let i = 0; i < 30; i++) {
			const p = new Vector3((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
			const blocked = this.level.colliders.some((b) => p.x > b.minX - 1 && p.x < b.maxX + 1 && p.z > b.minZ - 1 && p.z < b.maxZ + 1);
			if (!blocked) return p;
		}
		return new Vector3(0, 0, 3);
	}

	private spawnFromQueue(): void {
		const w = this.wave;
		const kind = w.queue.shift();
		if (!kind) return;
		const pp = this.player.position;
		const pads = this.level.spawnPads.filter((p) => Math.hypot(p.x - pp.x, p.z - pp.z) > 14);
		const pad = (pads.length ? pads : this.level.spawnPads)[Math.floor(Math.random() * (pads.length || this.level.spawnPads.length))];
		const pos = pad.clone().add(new Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2));
		this.enemies.push(new Enemy(ENEMIES[kind], this, pos, this.round));
	}

	aliveMinions(): number {
		return this.enemies.filter((e) => e.alive).length;
	}

	spawnMinion(kind: EnemyKind, position: Vector3, dropIn = false): void {
		this.enemies.push(new Enemy(ENEMIES[kind], this, position, this.round, dropIn));
	}

	// ------------------------------------------------------------------ combate

	private fire(def: WeaponDef, spread: number): void {
		const cam = this.player.camera;
		const origin = cam.getWorldPosition(new Vector3());
		const dir = cam.getWorldDirection(new Vector3());
		const right = new Vector3().crossVectors(dir, cam.up).normalize();
		const up = new Vector3().crossVectors(right, dir).normalize();
		const a = Math.random() * Math.PI * 2;
		const r = Math.sqrt(Math.random()) * spread;
		dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();

		this.score.shotsFired++;
		this.raycaster.set(origin, dir);
		this.raycaster.far = 150;
		const targets: Object3D[] = [];
		for (const e of this.enemies) if (e.alive) targets.push(...e.meshes);
		if (this.boss?.alive) targets.push(...this.boss.meshes);
		targets.push(...this.crates.meshes);
		const hits = this.raycaster.intersectObjects([...targets, ...this.level.staticMeshes], false);
		const hit = hits[0];
		if (!hit) return;
		const target = hit.object.userData.target as Target | undefined;
		if (target) {
			const crit = target.isCrit(hit.point, hit.object);
			const damage = def.damage * (crit ? SCORE.critMultiplier : 1);
			const knock = new Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(def.id === 'pistol' ? 3 : 1.5);
			const wasAlive = target.alive;
			if (target instanceof Enemy) {
				target.lastHitCrit = crit;
				target.lastHitMelee = false;
			}
			target.takeDamage(damage, this, knock);
			this.score.shotsHit++;
			const killed = wasAlive && !target.alive;
			this.hitMarker = { t: 0.18, kill: killed, crit };
			this.audio.hit(crit);
			const color = target instanceof Enemy ? target.def.debris : target instanceof BreakableCrate ? 0xa0703a : 0xff5af0;
			this.particles.burst(hit.point, color, crit ? 14 : 8, 5, 0.1, 0.5);
			if (crit) this.particles.burst(hit.point, 0xffffff, 4, 6, 0.08, 0.3);
		} else {
			const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new Vector3(0, 1, 0);
			this.decals.place(hit.point, normal);
			const spark = hit.point.clone().addScaledVector(normal, 0.05);
			this.particles.burst(spark, 0xffd27a, 5, 4, 0.08, 0.3, 10);
			this.particles.burst(spark, 0x888888, 3, 2, 0.12, 0.6, 4);
		}
	}

	/** Culatazo: daña y empuja a todos los enemigos de tierra en un cono delante del jugador */
	private melee(): void {
		const p = this.player;
		const eye = p.eye(new Vector3());
		const fwd = p.forward(new Vector3()).setY(0).normalize();
		const cosMax = Math.cos(MELEE.halfAngle);
		const inReach = (c: Vector3, radius: number, vertical = 2.2) => {
			const dx = c.x - eye.x;
			const dz = c.z - eye.z;
			const d = Math.hypot(dx, dz);
			if (d - radius > MELEE.range || Math.abs(c.y - eye.y) > vertical + radius) return false;
			if (d < radius + 0.4) return true;
			return (dx * fwd.x + dz * fwd.z) / d > cosMax;
		};
		let hits = 0;
		let kill = false;
		for (const e of this.enemies) {
			if (!e.alive) continue;
			const c = e.centerPos(new Vector3());
			if (!inReach(c, e.radius)) continue;
			hits++;
			e.lastHitCrit = false;
			e.lastHitMelee = true;
			const dir = new Vector3(c.x - p.position.x, 0, c.z - p.position.z).normalize();
			e.takeDamage(MELEE.damage, this);
			e.push(dir.multiplyScalar(MELEE.push), MELEE.lift);
			if (!e.alive) kill = true;
			this.particles.burst(c, e.def.debris, 14, 6, 0.12, 0.5);
		}
		const boss = this.boss;
		if (boss?.alive && inReach(boss.centerPos(new Vector3()), boss.size * 0.5, boss.size * 0.5)) {
			hits++;
			boss.takeDamage(MELEE.damage, this);
		}
		for (const c of this.crates.list) {
			if (c.alive && inReach(c.center, CRATES.size * 0.6)) {
				hits++;
				c.takeDamage(MELEE.damage * 2);
			}
		}
		if (hits > 0) {
			this.audio.meleeHit();
			this.hitMarker = { t: 0.2, kill, crit: false };
			p.shake(0.2);
			p.viewPunch(-0.03);
		}
	}

	private throwGrenade(): void {
		const cam = this.player.camera;
		const dir = cam.getWorldDirection(new Vector3());
		const right = new Vector3().crossVectors(dir, cam.up).normalize();
		const origin = cam.getWorldPosition(new Vector3()).addScaledVector(dir, 0.4).addScaledVector(right, 0.15);
		origin.y -= 0.15;
		this.grenades.throw(origin, dir, this.player.velocity);
	}

	private updateGrenades(dt: number): void {
		this.grenades.update(dt, this.level.colliders, {
			touchesEnemy: (pos, r) => {
				for (const e of this.enemies) {
					if (e.alive && e.centerPos(new Vector3()).distanceTo(pos) < e.radius + r + 0.25) return true;
				}
				return !!this.boss?.alive && this.boss.centerPos(new Vector3()).distanceTo(pos) < this.boss.size * 0.45;
			},
			explode: (pos) => {
				for (const e of this.enemies) e.lastHitMelee = false;
				this.explode(pos, GRENADE.radius, GRENADE.damage, 0x9acd32, GRENADE.selfDamage);
			},
			bounce: (_pos, speed) => this.audio.grenadeBounce(Math.min(1, speed / 10)),
		});
	}

	private onCrateBroken(crate: BreakableCrate): void {
		this.audio.crateBreak();
		this.score.add(25);
		const loot = Crates.rollLoot();
		if (loot === 'ammo' && !this.weapons.needsAmmo()) this.pickups.spawn('grenade', crate.base);
		else this.pickups.spawn(loot, crate.base);
	}

	private checkJumpPads(): void {
		const p = this.player;
		if (!p.onGround || !p.alive) return;
		for (const pad of this.level.jumpPads) {
			if (Math.abs(p.position.y - pad.pos.y) < 0.3 && Math.hypot(p.position.x - pad.pos.x, p.position.z - pad.pos.z) < pad.radius) {
				p.launch(Level.launchVelocity(pad, p.position, PLAYER.gravity));
				this.audio.jumpPad();
				this.particles.burst(p.position.clone().setY(0.2), 0x5dff7a, 30, 6, 0.12, 0.6);
				break;
			}
		}
	}

	damagePlayer(amount: number, from: Vector3): void {
		const p = this.player;
		if (!p.alive || this.state !== 'playing') return;
		p.hp = Math.max(0, p.hp - amount);
		this.damageFlash = Math.min(0.6, this.damageFlash + 0.25 + amount * 0.01);
		p.shake(0.25 + amount * 0.015);
		this.audio.playerHurt();
		if (this.touch.enabled) navigator.vibrate?.(Math.min(120, 30 + amount * 2));
		this.score.breakCombo();
		this.wave.damageTaken += amount;
		// indicador de dirección del daño
		const dx = from.x - p.position.x;
		const dz = from.z - p.position.z;
		if (dx * dx + dz * dz > 0.01) {
			const world = Math.atan2(-dx, -dz);
			this.damageIndicators.push({ angle: world - p.yaw, t: 1 });
		}
		if (p.hp <= 0) this.killPlayer();
	}

	private killPlayer(): void {
		this.player.alive = false;
		this.state = 'dead';
		this.deadTimer = 0;
		this.audio.setTrack(null);
		this.audio.gameOver();
		this.announce('HAS MUERTO', `RONDA ${this.round}`, '#ff3030', 3);
	}

	explode(at: Vector3, radius: number, damage: number, color: number, selfDamageScale = 1): void {
		this.particles.burst(at, color, 70, 12, 0.22, 0.9);
		this.particles.burst(at, 0xffcc44, 40, 8, 0.18, 0.6);
		this.audio.explosion();
		const p = this.player;
		const pd = p.center(new Vector3()).distanceTo(at);
		p.shake(Math.max(0.15, 1 - pd / 25));
		if (pd < radius && p.alive) this.damagePlayer(Math.round(damage * selfDamageScale * (1 - (pd / radius) * 0.6)), at);
		for (const e of this.enemies) {
			if (!e.alive) continue;
			const d = e.centerPos(new Vector3()).distanceTo(at);
			if (d < radius) {
				e.lastHitCrit = false;
				const falloff = 1 - d / radius;
				e.takeDamage(damage * 2 * (1 - d / radius / 2), this);
				e.push(e.position.clone().sub(at).setY(0).normalize().multiplyScalar(10 * falloff), 7 * falloff);
			}
		}
		for (const c of this.crates.list) {
			if (c.alive && c.center.distanceTo(at) < radius) c.takeDamage(damage * 2);
		}
		if (this.boss?.alive && this.boss.centerPos(new Vector3()).distanceTo(at) < radius + 3) this.boss.takeDamage(damage * 2, this);
	}

	private onEnemyDead(e: Enemy): void {
		const center = e.centerPos(new Vector3());
		this.particles.burst(center, e.def.debris, 40, 8, 0.15, 0.9);
		this.shards.spawn(center, e.skin.materials.get('Material') ?? e.skin.flash, e.def.kind === 'tank' ? 10 : 6, e.def.size * 0.7);
		this.audio.enemyDie(e.def.kind === 'tank');
		if (e.selfDestructed) return;
		const points = this.score.kill(e.def.score, e.lastHitCrit, e.lastHitMelee ? MELEE.scoreBonus : 1);
		const mult = this.score.multiplier;
		this.popups.push({
			text: `+${points}${e.lastHitCrit ? ' CRÍTICO' : e.lastHitMelee ? ' ¡CULATAZO!' : ''}`,
			pos: center.clone().setY(center.y + e.def.size * 0.6),
			color: e.lastHitCrit ? '#ff6060' : mult > 1 ? '#ffd24a' : '#ffffff',
			t: 0,
		});
		// botín
		const p = this.player;
		const r = Math.random();
		if (r < PICKUPS.healthDropChance * (p.hp < 50 ? 2 : 1)) this.pickups.spawn('health', e.position);
		else if (r < PICKUPS.healthDropChance * 2 + PICKUPS.ammoDropChance) {
			if (this.weapons.needsAmmo()) this.pickups.spawn('ammo', e.position);
		} else if (Math.random() < (e.def.kind === 'tank' ? PICKUPS.tankGrenadeDropChance : PICKUPS.grenadeDropChance)) {
			this.pickups.spawn('grenade', e.position);
		}
	}

	private onBossDead(boss: Boss): void {
		const center = boss.centerPos(new Vector3());
		this.particles.burst(center, 0xff5af0, 200, 20, 0.3, 1.5);
		this.particles.burst(center, 0xffd24a, 150, 16, 0.25, 1.3);
		this.shards.spawn(center, this.assets.skins.boss.materials.get('front')!, 30, 3);
		this.audio.explosion();
		this.player.shake(1.2);
		const points = BOSS.score * boss.appearance;
		this.score.add(points);
		this.score.kills++;
		this.popups.push({ text: `+${points}`, pos: center.clone().setY(center.y + 3), color: '#ff5af0', t: 0 });
		const ground = boss.position.clone();
		ground.y = this.level.surfaceBelow(ground, 0.3);
		this.pickups.spawn('health', ground);
		this.pickups.spawn('ammo', ground.clone().add(new Vector3(1.5, 0, 0)));
		this.pickups.spawn('grenade', ground.clone().add(new Vector3(-1.5, 0, 0)));
		boss.dispose();
		this.boss = null;
		// los súbditos restantes se desintegran
		for (const e of this.enemies) {
			e.selfDestructed = true;
			e.alive = false;
		}
	}

	private collectPickup(kind: PickupKind): boolean {
		if (kind === 'health') {
			if (this.player.hp >= PLAYER.maxHp) return false;
			this.player.hp = Math.min(PLAYER.maxHp, this.player.hp + PICKUPS.health);
		} else if (kind === 'ammo') {
			if (!this.weapons.addAmmo(PICKUPS.ammo)) return false;
		} else if (!this.weapons.addGrenades(PICKUPS.grenades)) {
			return false;
		}
		this.pickupFlash = 0.25;
		this.audio.pickup(kind);
		this.popups.push({
			text: kind === 'health' ? `+${PICKUPS.health} SALUD` : kind === 'ammo' ? `+${PICKUPS.ammo} MUNICIÓN` : '+1 GRANADA',
			pos: this.player.eye(new Vector3()).add(this.player.forward(new Vector3()).multiplyScalar(2)),
			color: kind === 'health' ? '#ff8080' : kind === 'ammo' ? '#80ff80' : '#d8ff60',
			t: 0,
		});
		return true;
	}

	// ------------------------------------------------------------------ bucle

	private frame(now: number): void {
		requestAnimationFrame((t) => this.frame(t));
		const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
		this.last = now;
		this.clock += dt;

		if (this.input.keyPressed('KeyM')) this.audio.toggleMusic();

		// móvil en vertical: se pausa y se pide girar el dispositivo
		const portrait = this.touch.portrait;
		if (portrait && this.state === 'playing') this.state = 'paused';
		for (const tap of this.touch.taps.splice(0)) if (!portrait) this.onTap(tap.x, tap.y);

		switch (this.state) {
			case 'title':
				this.updateTitle(dt);
				break;
			case 'playing': {
				const controls = this.input.isLocked() || this.noLock || this.touch.enabled;
				this.unlockedTime = controls ? 0 : this.unlockedTime + dt;
				if (this.unlockedTime > 0.6) this.state = 'paused';
				this.updatePlaying(dt, controls);
				break;
			}
			case 'dead':
				this.updatePlaying(dt, false);
				this.deadTimer += dt;
				if (this.deadTimer > 2.8) this.enterGameOver();
				break;
			case 'paused':
				this.updatePaused();
				break;
			case 'gameover':
				this.updateGameOver(dt);
				break;
		}

		this.touch.setGameplay(this.state === 'playing' && !portrait);

		if (this.state !== 'loading' && !portrait) {
			const flash = this.damageFlash > 0 ? this.damageFlash : this.pickupFlash;
			const color = this.damageFlash > 0 ? new Color(0.8, 0, 0) : new Color(1, 0.95, 0.5);
			this.renderer.setFlash(color, Math.min(0.55, flash));
			const showWeapon = this.state === 'playing' || this.state === 'dead' || this.state === 'paused';
			this.renderer.render(this.scene, this.player.camera, showWeapon ? this.weapons.scene : undefined, this.weapons?.camera);
		}
		this.hud.draw(this);
		this.input.endFrame();
	}

	private updatePlaying(dt: number, controls: boolean): void {
		this.time += dt;
		const p = this.player;
		p.update(dt, this.input, this.level.colliders, controls);
		this.checkJumpPads();
		this.weapons.update(dt, this.input, p, this.audio, controls, {
			fire: (def, spread) => this.fire(def, spread),
			melee: () => this.melee(),
			throwGrenade: () => this.throwGrenade(),
		});
		this.muzzleLight.position.copy(p.camera.position);
		this.muzzleLight.intensity = this.weapons.flashTime > 0 ? 30 : 0;

		// --- rondas
		const w = this.wave;
		if (w.intermission >= 0) {
			w.intermission -= dt;
			if (w.intermission < 0) this.startRound(this.round + 1);
		} else if (p.alive) {
			w.spawnTimer -= dt;
			const alive = this.enemies.length;
			if (w.queue.length && w.spawnTimer <= 0 && alive < w.maxAlive) {
				this.spawnFromQueue();
				w.spawnTimer = w.spawnInterval * (0.6 + Math.random() * 0.8);
			}
			if (w.queue.length === 0 && this.enemies.length === 0 && !this.boss) this.roundCleared();
		}

		// --- entidades
		for (const e of this.enemies) if (e.alive) e.update(dt, this, this.enemies);
		if (this.boss) {
			this.boss.update(dt);
			if (this.boss.finished) this.onBossDead(this.boss);
		}
		for (let i = this.enemies.length - 1; i >= 0; i--) {
			const e = this.enemies[i];
			if (!e.alive) {
				this.onEnemyDead(e);
				e.dispose(this.scene);
				this.enemies.splice(i, 1);
			}
		}
		this.projectiles.update(dt, this);
		this.updateGrenades(dt);
		this.crates.update(dt, this, (c) => this.onCrateBroken(c));
		this.pickups.update(dt, this.time, p.position, (k) => this.collectPickup(k));
		this.particles.update(dt);
		this.shards.update(dt, this.level.colliders);
		this.level.update(this.time);
		this.score.update(dt);

		this.updateUiTimers(dt);
	}

	private updateUiTimers(dt: number): void {
		this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);
		this.pickupFlash = Math.max(0, this.pickupFlash - dt * 1.5);
		this.hitMarker.t -= dt;
		if (this.announcement) {
			this.announcement.t += dt;
			if (this.announcement.t > this.announcement.duration) this.announcement = null;
		}
		for (const pop of this.popups) pop.t += dt;
		this.popups = this.popups.filter((p) => p.t < 1.2);
		for (const d of this.damageIndicators) d.t -= dt * 1.2;
		this.damageIndicators = this.damageIndicators.filter((d) => d.t > 0);
	}

	private updatePaused(): void {
		const p = this.player;
		if (this.input.keyPressed('Equal') || this.input.keyPressed('NumpadAdd') || this.input.keyPressed('ArrowRight')) {
			p.setSensitivity(p.sensitivity + 0.0004);
			this.audio.select();
		}
		if (this.input.keyPressed('Minus') || this.input.keyPressed('NumpadSubtract') || this.input.keyPressed('ArrowLeft')) {
			p.setSensitivity(p.sensitivity - 0.0004);
			this.audio.select();
		}
		if (this.input.keyPressed('Enter')) {
			// abandonar: cuenta como fin de partida
			this.killPlayer();
			this.enterGameOver();
		}
	}

	private enterGameOver(): void {
		this.state = 'gameover';
		this.gameOverT = 0;
		this.input.exitLock();
		this.enteringName = qualifies(this.score.score, this.highScores);
		// sin teclado se eligen las letras con flechas, estilo recreativa
		this.nameEntry = this.touch.enabled ? 'AAA' : '';
		this.audio.setTrack('title');
	}

	private updateGameOver(dt: number): void {
		this.gameOverT += dt;
		this.updateUiTimers(dt);
		this.particles.update(dt);
		this.shards.update(dt, this.level.colliders);
		if (!this.enteringName) return;
		for (const key of this.input.typed) {
			if (/^[a-zA-ZñÑ0-9]$/.test(key) && this.nameEntry.length < 3) {
				this.nameEntry += key.toUpperCase();
				this.audio.select();
			} else if (key === 'Backspace') {
				this.nameEntry = this.nameEntry.slice(0, -1);
			} else if (key === 'Enter' && this.nameEntry.length > 0) {
				this.saveName();
			}
		}
	}

	private saveName(): void {
		this.lastEntry = { name: this.nameEntry, score: this.score.score, round: this.round };
		this.highScores = insertHighScore(this.lastEntry, this.highScores);
		this.enteringName = false;
		this.gameOverT = 0;
		this.audio.roundClear();
	}

	// ------------------------------------------------------------------ título

	private buildTitleProps(): void {
		const big = createPyramidInstance(this.assets, 'boss').root;
		big.scale.multiplyScalar(6);
		big.name = 'boss';
		this.titleProps.add(big);
		const skins: SkinVariant[] = ['classic', 'red', 'toxic', 'gold', 'void', 'classic', 'red', 'toxic'];
		skins.forEach((skin) => {
			const m = createPyramidInstance(this.assets, skin).root;
			m.scale.multiplyScalar(skin === 'gold' ? 2 : 1.2);
			this.titleProps.add(m);
			this.titleMinions.push(m);
		});
		this.scene.add(this.titleProps);
	}

	private updateTitle(dt: number): void {
		this.time += dt;
		const t = this.time;
		const big = this.titleProps.getObjectByName('boss')!;
		big.position.set(0, 3.5 + Math.sin(t * 1.5) * 0.5, 0);
		big.rotation.y = t * 0.6;
		this.titleMinions.forEach((m, i) => {
			const a = t * 0.5 + (i / this.titleMinions.length) * Math.PI * 2;
			m.position.set(Math.cos(a) * 8, Math.abs(Math.sin(t * 5 + i)) * 0.6, Math.sin(a) * 8);
			m.rotation.y = -a;
		});
		const cam = this.player.camera;
		const ca = t * 0.12;
		cam.position.set(Math.sin(ca) * 20, 5.5, Math.cos(ca) * 20);
		cam.lookAt(0, 5, 0);
		cam.updateMatrixWorld();
		this.level.update(t);
		this.particles.update(dt);
		if (Math.random() < 0.3) {
			const p = this.level.spawnPads[Math.floor(Math.random() * this.level.spawnPads.length)];
			this.particles.burst(p.clone().add(new Vector3(0, 0.2, 0)), 0xff5af0, 1, 2, 0.1, 1, -3);
		}
		if (this.audio.ctx) this.audio.setTrack('title');
	}

	/** Utilidad de desarrollo: empezar directamente en una ronda (p. ej. ?round=5 para el jefe). */
	debugStart(round: number): void {
		void this.audio.unlock();
		this.startGame(round);
		this.wave.intermission = 0.1;
	}

	/** Vista del jefe para el HUD */
	get bossInfo(): { name: string; ratio: number; enraged: boolean } | null {
		if (!this.boss || !this.boss.alive) return null;
		return { name: BOSS.name, ratio: this.boss.hp / this.boss.maxHp, enraged: this.boss.enraged };
	}

	get weaponInfo() {
		const s = this.weapons.state;
		return {
			name: s.def.name,
			mag: s.mag,
			magSize: s.def.magSize,
			reserve: s.reserve,
			reloading: this.weapons.isReloading,
			reloadRatio: this.weapons.isReloading ? this.weapons.reloadT / s.def.reloadTime : 0,
			index: this.weapons.current,
			grenades: this.weapons.grenades,
		};
	}

	/** Proyecta una posición del mundo a píxeles del HUD (null si está detrás) */
	project(pos: Vector3): [number, number] | null {
		const v = pos.clone().project(this.player.camera);
		if (v.z > 1 || v.z < -1) return null;
		return [((v.x + 1) / 2) * this.renderer.width, ((1 - v.y) / 2) * this.renderer.height];
	}

	clampAngle(a: number): number {
		return MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI;
	}
}

