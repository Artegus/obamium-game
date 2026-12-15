/** Parámetros de ajuste del juego. Todo lo "tuneable" vive aquí. */

/** Ruta a un fichero de `public/` respetando el `base` de Vite (GitHub Pages sirve desde una subcarpeta). */
const asset = (path: string): string => import.meta.env.BASE_URL + path;

/** Altura interna de render: el juego se dibuja a esta resolución y se escala con píxeles duros. */
export const RENDER_HEIGHT = 240;

export const ARENA_HALF = 32;
export const WALL_HEIGHT = 7;

export const PLAYER = {
	radius: 0.4,
	eyeHeight: 1.6,
	maxHp: 100,
	speed: 8.5,
	airControl: 0.35,
	accel: 70,
	friction: 12,
	jumpVelocity: 8.6,
	gravity: 24,
	stepHeight: 0.45,
	defaultSensitivity: 0.0022,
};

export type WeaponId = 'pistol' | 'rifle';

export interface WeaponDef {
	id: WeaponId;
	name: string;
	damage: number;
	fireInterval: number;
	auto: boolean;
	magSize: number;
	/** Infinity = munición de reserva ilimitada */
	startReserve: number;
	maxReserve: number;
	reloadTime: number;
	spread: number;
	/** Dispersión extra acumulada por disparo seguido */
	bloom: number;
	maxBloom: number;
	modelUrl: string;
	soundUrl: string;
	soundVolume: number;
	/** Largo deseado del modelo en la vista (unidades de cámara) */
	viewLength: number;
	viewOffset: [number, number, number];
	kick: number;
	viewPunch: number;
}

export const WEAPONS: WeaponDef[] = [
	{
		id: 'pistol',
		name: 'PISTOLA LÁSER',
		damage: 30,
		fireInterval: 0.2,
		auto: false,
		magSize: 12,
		startReserve: Infinity,
		maxReserve: Infinity,
		reloadTime: 1.0,
		spread: 0.004,
		bloom: 0,
		maxBloom: 0,
		modelUrl: asset('assets/guns/pistol_poly_gltf/pistol_poly_v0.gltf'),
		soundUrl: asset('assets/audio/laser-gun-shot-simple.mp3'),
		soundVolume: 0.35,
		viewLength: 0.3,
		viewOffset: [0.15, -0.15, -0.38],
		kick: 0.09,
		viewPunch: 0.035,
	},
	{
		id: 'rifle',
		name: 'RIFLE DE PLASMA',
		damage: 17,
		fireInterval: 0.085,
		auto: true,
		magSize: 30,
		startReserve: 90,
		maxReserve: 300,
		reloadTime: 1.6,
		spread: 0.008,
		bloom: 0.004,
		maxBloom: 0.04,
		modelUrl: asset('assets/guns/rifle_poly_gltf_v2/rifle_poly_v2.gltf'),
		soundUrl: asset('assets/audio/single-shoot-ak47.wav'),
		soundVolume: 0.22,
		viewLength: 0.5,
		viewOffset: [0.18, -0.18, -0.44],
		kick: 0.05,
		viewPunch: 0.012,
	},
];

export const RELOAD_SOUND_URL = asset('assets/audio/reload_weapon_rifle.wav');
export const FLASH_TEXTURE_URL = asset('assets/pics/flash_shoot.png');
export const FLOOR_TEXTURE_URL = asset('assets/pics/floor.png');
export const OBAMIUM_URL = asset('assets/obamium/obama/final_obama.gltf');

export type EnemyKind = 'grunt' | 'runner' | 'spitter' | 'tank' | 'kamikaze';
export type SkinVariant = 'classic' | 'red' | 'toxic' | 'gold' | 'void' | 'boss' | 'bossRage';

export interface EnemyDef {
	kind: EnemyKind;
	name: string;
	hp: number;
	speed: number;
	/** Altura del triángulo en metros */
	size: number;
	damage: number;
	attackCooldown: number;
	score: number;
	skin: SkinVariant;
	hop: boolean;
	/** Color de las partículas al morir */
	debris: number;
	ranged?: { preferredDistance: number; cooldown: number; projectileSpeed: number; damage: number };
	explode?: { triggerDistance: number; fuse: number; radius: number; damage: number };
	/** Ronda a partir de la que aparece */
	fromRound: number;
	weight: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
	grunt: {
		kind: 'grunt',
		name: 'OBAMITA',
		hp: 40,
		speed: 3.8,
		size: 1.3,
		damage: 10,
		attackCooldown: 0.9,
		score: 100,
		skin: 'classic',
		hop: true,
		debris: 0xc9a27e,
		fromRound: 1,
		weight: 10,
	},
	runner: {
		kind: 'runner',
		name: 'OBAMITA VELOZ',
		hp: 22,
		speed: 7.2,
		size: 0.9,
		damage: 7,
		attackCooldown: 0.6,
		score: 150,
		skin: 'red',
		hop: false,
		debris: 0xff4433,
		fromRound: 2,
		weight: 6,
	},
	spitter: {
		kind: 'spitter',
		name: 'OBAMITA TÓXICO',
		hp: 36,
		speed: 3,
		size: 1.2,
		damage: 8,
		attackCooldown: 1,
		score: 200,
		skin: 'toxic',
		hop: true,
		debris: 0x66ff44,
		ranged: { preferredDistance: 13, cooldown: 2.4, projectileSpeed: 13, damage: 9 },
		fromRound: 3,
		weight: 5,
	},
	tank: {
		kind: 'tank',
		name: 'OBAMITA DE ORO',
		hp: 170,
		speed: 2.3,
		size: 2.2,
		damage: 22,
		attackCooldown: 1.3,
		score: 400,
		skin: 'gold',
		hop: true,
		debris: 0xffd24a,
		fromRound: 4,
		weight: 3,
	},
	kamikaze: {
		kind: 'kamikaze',
		name: 'OBAMITA DEL VACÍO',
		hp: 18,
		speed: 5.8,
		size: 1,
		damage: 0,
		attackCooldown: 1,
		score: 250,
		skin: 'void',
		hop: false,
		debris: 0xb04aff,
		explode: { triggerDistance: 2.4, fuse: 0.55, radius: 4, damage: 28 },
		fromRound: 6,
		weight: 4,
	},
};

export const BOSS = {
	name: 'OBAMIUM',
	baseHp: 2200,
	hpPerAppearance: 0.6,
	size: 6,
	hoverHeight: 5.5,
	score: 5000,
	contactDamage: 18,
	slamDamage: 22,
	chargeDamage: 30,
	projectileDamage: 12,
	everyRounds: 5,
	/** Súbditos que aparecen por portales en una ronda de jefe (además de los que invoca) */
	roundMinionsBase: 2,
	roundMinionsMaxAlive: 3,
	/** El jefe no invoca si ya hay este número de súbditos vivos */
	summonCap: 4,
	summonCount: 2,
	summonCountEnraged: 3,
};

export const SCORE = {
	comboWindow: 3,
	killsPerMultiplier: 4,
	maxMultiplier: 5,
	critMultiplier: 1.75,
	roundBonus: 250,
	flawlessBonus: 1000,
};

export const PICKUPS = {
	health: 25,
	ammo: 60,
	grenades: 1,
	healthDropChance: 0.1,
	ammoDropChance: 0.14,
	grenadeDropChance: 0.06,
	/** Los obamitas de oro sueltan granada más a menudo */
	tankGrenadeDropChance: 0.35,
	lifetime: 25,
};

export const GRENADE = {
	start: 2,
	max: 5,
	throwSpeed: 17,
	throwUp: 4.5,
	gravity: 22,
	fuse: 1.8,
	radius: 4.5,
	damage: 75,
	/** Fracción del daño que recibe el propio jugador */
	selfDamage: 0.35,
	cooldown: 0.7,
};

export const MELEE = {
	damage: 35,
	range: 2.3,
	/** Medio ángulo del cono de golpe (radianes) */
	halfAngle: 0.9,
	cooldown: 0.6,
	/** Momento del golpe dentro de la animación */
	impactTime: 0.09,
	duration: 0.38,
	push: 15,
	lift: 5,
	scoreBonus: 1.5,
};

export const CRATES = {
	hp: 40,
	size: 1.1,
	grenadeChance: 0.5,
	healthChance: 0.25,
};
