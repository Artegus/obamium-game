import { SCORE } from './config';

export interface HighScore {
	name: string;
	score: number;
	round: number;
}

const STORAGE_KEY = 'obamium.highscores';
const MAX_ENTRIES = 8;

const DEFAULT_SCORES: HighScore[] = [
	{ name: 'OBA', score: 30000, round: 10 },
	{ name: 'MIU', score: 20000, round: 7 },
	{ name: 'TRI', score: 12000, round: 5 },
	{ name: 'ANG', score: 8000, round: 4 },
	{ name: 'ULO', score: 5000, round: 3 },
	{ name: 'PIX', score: 3000, round: 2 },
	{ name: 'RET', score: 1500, round: 2 },
	{ name: 'CPU', score: 500, round: 1 },
];

export function loadHighScores(): HighScore[] {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return [...DEFAULT_SCORES];
		const parsed = JSON.parse(raw) as HighScore[];
		if (!Array.isArray(parsed)) return [...DEFAULT_SCORES];
		return parsed
			.filter((e) => typeof e.score === 'number' && typeof e.name === 'string')
			.sort((a, b) => b.score - a.score)
			.slice(0, MAX_ENTRIES);
	} catch {
		return [...DEFAULT_SCORES];
	}
}

export function qualifies(score: number, table: HighScore[]): boolean {
	return score > 0 && (table.length < MAX_ENTRIES || score > table[table.length - 1].score);
}

export function insertHighScore(entry: HighScore, table: HighScore[]): HighScore[] {
	const next = [...table, entry].sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);
	localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
	return next;
}

/** Puntuación de la partida actual con sistema de combo. */
export class ScoreKeeper {
	score = 0;
	kills = 0;
	shotsFired = 0;
	shotsHit = 0;
	combo = 0;
	comboTimer = 0;
	bestCombo = 0;

	reset(): void {
		this.score = 0;
		this.kills = 0;
		this.shotsFired = 0;
		this.shotsHit = 0;
		this.combo = 0;
		this.comboTimer = 0;
		this.bestCombo = 0;
	}

	get multiplier(): number {
		return Math.min(SCORE.maxMultiplier, 1 + Math.floor(this.combo / SCORE.killsPerMultiplier));
	}

	get accuracy(): number {
		return this.shotsFired === 0 ? 0 : this.shotsHit / this.shotsFired;
	}

	/** Registra una baja y devuelve los puntos obtenidos */
	kill(base: number, crit: boolean, bonus = 1): number {
		this.kills++;
		this.combo++;
		this.bestCombo = Math.max(this.bestCombo, this.combo);
		this.comboTimer = SCORE.comboWindow;
		const points = Math.round(base * (crit ? SCORE.critMultiplier : 1) * bonus * this.multiplier);
		this.score += points;
		return points;
	}

	add(points: number): void {
		this.score += points;
	}

	breakCombo(): void {
		this.combo = 0;
		this.comboTimer = 0;
	}

	update(dt: number): void {
		if (this.comboTimer > 0) {
			this.comboTimer -= dt;
			if (this.comboTimer <= 0) this.combo = 0;
		}
	}
}
