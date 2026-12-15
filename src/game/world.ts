import { Scene, Vector3 } from 'three';
import type { Assets } from './assets';
import type { AudioManager } from './audio';
import type { EnemyKind } from './config';
import type { Level } from './level';
import type { Particles, Shards } from './particles';
import type { Player } from './player';
import type { Projectiles } from './projectiles';

/** Lo que las entidades (enemigos, jefe, proyectiles...) pueden ver y hacer en el mundo. */
export interface World {
	time: number;
	round: number;
	scene: Scene;
	assets: Assets;
	level: Level;
	player: Player;
	particles: Particles;
	shards: Shards;
	audio: AudioManager;
	projectiles: Projectiles;
	damagePlayer(amount: number, from: Vector3): void;
	/** Explosión que daña a jugador y enemigos en un radio */
	explode(at: Vector3, radius: number, damage: number, color: number, selfDamageScale?: number): void;
	spawnMinion(kind: EnemyKind, position: Vector3, dropIn?: boolean): void;
	/** Súbditos vivos ahora mismo */
	aliveMinions(): number;
}
