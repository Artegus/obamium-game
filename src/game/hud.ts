import { Vector3 } from 'three';
import { GRENADE, PLAYER, SCORE } from './config';
import { drawText, LINE_HEIGHT, measureText } from './font';
import type { Game } from './Game';

const YELLOW = '#ffd24a';
const PINK = '#ff5af0';
const GREEN = '#6dff6d';
const RED = '#ff3a3a';
const GREY = '#9aa0b4';
const PANEL = 'rgba(8, 6, 20, 0.72)';

const tmpV = new Vector3();

/** HUD y menús dibujados en un canvas 2D de baja resolución con fuente bitmap. */
export class Hud {
	private ctx: CanvasRenderingContext2D;
	w = 0;
	h = 0;

	constructor(private readonly canvas: HTMLCanvasElement) {
		this.ctx = canvas.getContext('2d')!;
	}

	resize(w: number, h: number): void {
		this.w = this.canvas.width = w;
		this.h = this.canvas.height = h;
		this.ctx.imageSmoothingEnabled = false;
	}

	draw(game: Game): void {
		const ctx = this.ctx;
		ctx.clearRect(0, 0, this.w, this.h);
		switch (game.state) {
			case 'loading':
				this.drawLoading(game);
				break;
			case 'title':
				this.drawTitle(game);
				break;
			case 'playing':
			case 'dead':
				this.drawGameplay(game);
				break;
			case 'paused':
				this.drawGameplay(game);
				this.drawPause(game);
				break;
			case 'gameover':
				this.drawGameOver(game);
				break;
		}
	}

	// ------------------------------------------------------------ utilidades

	private panel(x: number, y: number, w: number, h: number, border = '#3a2a5a'): void {
		const ctx = this.ctx;
		ctx.fillStyle = PANEL;
		ctx.fillRect(x, y, w, h);
		ctx.fillStyle = border;
		ctx.fillRect(x, y, w, 1);
		ctx.fillRect(x, y + h - 1, w, 1);
		ctx.fillRect(x, y, 1, h);
		ctx.fillRect(x + w - 1, y, 1, h);
	}

	private bar(x: number, y: number, w: number, h: number, ratio: number, color: string, back = '#20142e'): void {
		const ctx = this.ctx;
		ctx.fillStyle = '#000';
		ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
		ctx.fillStyle = back;
		ctx.fillRect(x, y, w, h);
		ctx.fillStyle = color;
		ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, ratio))), h);
		ctx.fillStyle = 'rgba(255,255,255,0.25)';
		ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, ratio))), 1);
	}

	private blink(game: Game, rate = 2): boolean {
		return Math.floor(game.clock * rate * 2) % 2 === 0;
	}

	private logo(cx: number, y: number, scale: number, game: Game): void {
		const text = 'OBAMIUM';
		// sombra "3D" escalonada
		for (let i = 4; i >= 1; i--) drawText(this.ctx, text, cx + i, y + i, { scale, align: 'center', color: i > 2 ? '#2a0a3a' : '#7a1a90', shadow: false });
		const hue = Math.floor(game.clock * 4) % 2 === 0 ? YELLOW : '#ffe680';
		drawText(this.ctx, text, cx, y, { scale, align: 'center', color: hue, shadow: false });
	}

	// ------------------------------------------------------------ pantallas

	private drawLoading(game: Game): void {
		const { w, h } = this;
		const ctx = this.ctx;
		ctx.fillStyle = '#05040f';
		ctx.fillRect(0, 0, w, h);
		this.logo(w / 2, h / 2 - 50, 5, game);
		if (game.loadError) {
			drawText(ctx, 'ERROR AL CARGAR', w / 2, h / 2 + 10, { align: 'center', color: RED, scale: 2 });
			drawText(ctx, game.loadError.slice(0, 60), w / 2, h / 2 + 34, { align: 'center', color: GREY });
			return;
		}
		drawText(ctx, 'CARGANDO...', w / 2, h / 2 + 10, { align: 'center', color: GREY });
		this.bar(w / 2 - 60, h / 2 + 24, 120, 6, game.loadProgress, PINK);
	}

	private drawTitle(game: Game): void {
		const { w, h } = this;
		const ctx = this.ctx;
		this.logo(w / 2, 18, 6, game);
		drawText(ctx, '— ARENA LUNAR —', w / 2, 66, { align: 'center', color: PINK });

		if (this.blink(game, 1.2)) {
			drawText(ctx, 'HAZ CLIC PARA JUGAR', w / 2, h - 30, { align: 'center', color: '#ffffff', scale: 2 });
		}
		drawText(ctx, 'M: MÚSICA ON/OFF', 6, h - 10, { color: GREY });
		drawText(ctx, 'MODELO OBAMIUM: FUZZY_NT', w - 6, h - 10, { align: 'right', color: GREY });

		// controles
		const cw = 150;
		const cx = 10;
		const cy = 86;
		this.panel(cx, cy, cw, 112);
		drawText(ctx, 'CONTROLES', cx + cw / 2, cy + 5, { align: 'center', color: YELLOW });
		const lines: [string, string][] = [
			['WASD', 'MOVERSE'],
			['RATÓN', 'APUNTAR'],
			['CLIC', 'DISPARAR'],
			['CLIC DCHO / F', 'GOLPEAR'],
			['G', 'GRANADA'],
			['ESPACIO', 'SALTAR'],
			['R', 'RECARGAR'],
			['1 2 Q RUEDA', 'ARMAS'],
			['ESC', 'PAUSA'],
		];
		lines.forEach(([k, v], i) => {
			drawText(ctx, k, cx + 6, cy + 17 + i * 10, { color: '#ffffff' });
			drawText(ctx, v, cx + cw - 6, cy + 17 + i * 10, { color: GREY, align: 'right' });
		});

		// récords
		const tx = w - 10 - cw;
		this.drawScoreTable(game, tx, cy, cw, null);
	}

	private drawScoreTable(game: Game, x: number, y: number, width: number, highlight: Game['lastEntry']): void {
		const ctx = this.ctx;
		const rows = game.highScores;
		this.panel(x, y, width, 18 + rows.length * 10 + 4);
		drawText(ctx, 'RÉCORDS', x + width / 2, y + 5, { align: 'center', color: YELLOW });
		rows.forEach((r, i) => {
			const isNew = highlight && r === highlight;
			const color = isNew ? (this.blink(game, 3) ? PINK : '#ffffff') : i === 0 ? YELLOW : '#ffffff';
			const ry = y + 18 + i * 10;
			drawText(ctx, `${i + 1}.`, x + 6, ry, { color: GREY });
			drawText(ctx, r.name.padEnd(3, ' '), x + 22, ry, { color });
			drawText(ctx, `R${r.round}`, x + 50, ry, { color: GREY });
			drawText(ctx, String(r.score), x + width - 6, ry, { color, align: 'right' });
		});
	}

	private drawGameplay(game: Game): void {
		const { w, h } = this;
		const ctx = this.ctx;
		const p = game.player;

		this.drawPopups(game);
		this.drawDamageIndicators(game);

		// --- arriba izquierda: puntos y combo
		drawText(ctx, 'PUNTOS', 6, 5, { color: GREY });
		drawText(ctx, String(game.score.score).padStart(7, '0'), 6, 14, { color: '#ffffff', scale: 2 });
		const mult = game.score.multiplier;
		if (game.score.combo > 1) {
			const color = mult >= 3 ? PINK : mult >= 2 ? YELLOW : '#ffffff';
			drawText(ctx, `COMBO ${game.score.combo}  ×${mult}`, 6, 33, { color });
			this.bar(6, 43, 60, 2, game.score.comboTimer / SCORE.comboWindow, color);
		}

		// --- arriba centro: ronda y enemigos
		const isIntermission = game.wave.intermission >= 0;
		drawText(ctx, game.round > 0 ? `RONDA ${game.round}` : 'RONDA -', w / 2, 5, { align: 'center', color: YELLOW, scale: 2 });
		if (isIntermission && game.round > 0 && game.state === 'playing' && !game.announcement) {
			drawText(ctx, `SIGUIENTE RONDA EN ${Math.ceil(game.wave.intermission)}`, w / 2, 24, { align: 'center', color: '#ffffff' });
		} else if (!isIntermission) {
			drawText(ctx, `ENEMIGOS ${game.enemiesRemaining}`, w / 2, 24, { align: 'center', color: GREY });
		}

		// --- barra del jefe
		const boss = game.bossInfo;
		if (boss) {
			const bw = Math.min(220, w - 160);
			const bx = Math.round(w / 2 - bw / 2);
			drawText(ctx, boss.enraged ? `${boss.name} — ¡FURIOSO!` : boss.name, w / 2, 36, { align: 'center', color: boss.enraged ? RED : PINK });
			this.bar(bx, 46, bw, 5, boss.ratio, boss.enraged ? RED : PINK);
		}

		// --- arriba derecha: radar
		this.drawRadar(game, w - 30, 30, 24);

		// --- abajo izquierda: salud
		const hpRatio = p.hp / PLAYER.maxHp;
		const hpColor = hpRatio > 0.6 ? GREEN : hpRatio > 0.3 ? YELLOW : RED;
		const lowHp = hpRatio <= 0.3 && p.alive;
		this.panel(4, h - 30, 104, 26);
		drawText(ctx, '♥', 10, h - 24, { color: lowHp && this.blink(game, 3) ? '#ffffff' : RED, scale: 2 });
		drawText(ctx, String(Math.ceil(p.hp)), 60, h - 24, { color: hpColor, scale: 2, align: 'right' });
		this.bar(68, h - 21, 34, 5, hpRatio, hpColor);

		// --- abajo derecha: munición
		const wi = game.weaponInfo;
		const pw = 110;
		this.panel(w - pw - 4, h - 38, pw, 34);
		drawText(ctx, `${wi.index + 1} ${wi.name}`, w - 10, h - 33, { align: 'right', color: GREY });
		const reserve = wi.reserve === Infinity ? '∞' : String(wi.reserve);
		const magColor = wi.mag === 0 ? RED : wi.mag <= wi.magSize * 0.25 ? YELLOW : '#ffffff';
		drawText(ctx, `/${reserve}`, w - 10, h - 20, { align: 'right', color: GREY });
		drawText(ctx, String(wi.mag), w - 12 - measureText(`/${reserve}`), h - 24, { align: 'right', color: magColor, scale: 2 });
		const nades = '●'.repeat(wi.grenades) + '○'.repeat(Math.max(0, GRENADE.max - wi.grenades));
		drawText(ctx, `[G] ${nades}`, w - 8, h - 49, { align: 'right', color: wi.grenades > 0 ? '#d8ff60' : GREY });

		// --- centro: mira, hitmarker, recarga
		this.drawCrosshair(game);
		const cx = w / 2;
		const cy = h / 2;
		if (wi.reloading) {
			drawText(ctx, 'RECARGANDO', cx, cy + 14, { align: 'center', color: YELLOW });
			this.bar(cx - 25, cy + 24, 50, 2, wi.reloadRatio, YELLOW);
		} else if (wi.mag === 0 && wi.reserve === 0 && p.alive) {
			if (this.blink(game, 2)) drawText(ctx, 'SIN MUNICIÓN — PULSA 1', cx, cy + 14, { align: 'center', color: RED });
		} else if (wi.mag <= wi.magSize * 0.25 && p.alive) {
			drawText(ctx, 'R PARA RECARGAR', cx, cy + 14, { align: 'center', color: GREY });
		}

		// --- anuncios
		const a = game.announcement;
		if (a) {
			const t = a.t;
			const appear = Math.min(1, t / 0.15);
			const fade = t > a.duration - 0.3 ? Math.floor(t * 20) % 2 === 0 : true;
			if (fade) {
				const scale = appear < 1 ? 5 : 3;
				drawText(ctx, a.text, cx, cy - 52, { align: 'center', color: a.color, scale });
				if (a.sub && t > 0.25 && (a.color !== PINK || this.blink(game, 3))) {
					drawText(ctx, a.sub, cx, cy - 24, { align: 'center', color: '#ffffff' });
				}
			}
		}

		if (lowHp && game.state === 'playing') {
			// bordes rojos pulsantes con salud baja
			ctx.fillStyle = `rgba(255,0,0,${0.12 + Math.sin(game.clock * 8) * 0.08})`;
			ctx.fillRect(0, 0, w, 3);
			ctx.fillRect(0, h - 3, w, 3);
			ctx.fillRect(0, 0, 3, h);
			ctx.fillRect(w - 3, 0, 3, h);
		}
	}

	private drawCrosshair(game: Game): void {
		const ctx = this.ctx;
		const cx = Math.floor(this.w / 2);
		const cy = Math.floor(this.h / 2);
		if (!game.player.alive) return;
		ctx.fillStyle = '#000';
		ctx.fillRect(cx - 4, cy, 9, 1);
		ctx.fillRect(cx, cy - 4, 1, 9);
		ctx.fillStyle = '#7dff7d';
		ctx.fillRect(cx - 4, cy, 3, 1);
		ctx.fillRect(cx + 2, cy, 3, 1);
		ctx.fillRect(cx, cy - 4, 1, 3);
		ctx.fillRect(cx, cy + 2, 1, 3);
		const hm = game.hitMarker;
		if (hm.t > 0) {
			ctx.fillStyle = hm.kill ? RED : hm.crit ? YELLOW : '#ffffff';
			for (let i = 3; i <= 6; i++) {
				ctx.fillRect(cx - i, cy - i, 1, 1);
				ctx.fillRect(cx + i, cy - i, 1, 1);
				ctx.fillRect(cx - i, cy + i, 1, 1);
				ctx.fillRect(cx + i, cy + i, 1, 1);
			}
		}
	}

	private drawPopups(game: Game): void {
		for (const pop of game.popups) {
			const pos = tmpV.copy(pop.pos);
			pos.y += pop.t * 1.5;
			const s = game.project(pos);
			if (!s) continue;
			if (pop.t > 0.9 && Math.floor(pop.t * 20) % 2 === 0) continue;
			drawText(this.ctx, pop.text, s[0], s[1], { align: 'center', color: pop.color });
		}
	}

	private drawDamageIndicators(game: Game): void {
		const ctx = this.ctx;
		const cx = this.w / 2;
		const cy = this.h / 2;
		const R = 34;
		for (const d of game.damageIndicators) {
			ctx.fillStyle = `rgba(255,40,40,${Math.min(1, d.t)})`;
			for (let k = -3; k <= 3; k++) {
				const a = d.angle + k * 0.06;
				const x = cx - Math.sin(a) * R;
				const y = cy - Math.cos(a) * R;
				ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
			}
		}
	}

	private drawRadar(game: Game, cx: number, cy: number, r: number): void {
		const ctx = this.ctx;
		ctx.fillStyle = 'rgba(8,6,20,0.65)';
		for (let y = -r; y <= r; y++) {
			const half = Math.round(Math.sqrt(r * r - y * y));
			ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
		}
		ctx.fillStyle = '#3a2a5a';
		for (let a = 0; a < Math.PI * 2; a += 0.08) ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
		const p = game.player;
		const range = 34;
		const scale = r / range;
		const sin = Math.sin(p.yaw);
		const cos = Math.cos(p.yaw);
		const dot = (x: number, z: number, color: string, size: number) => {
			const rx = x - p.position.x;
			const rz = z - p.position.z;
			// coordenadas relativas a la vista: arriba = hacia delante
			let sx = rx * cos - rz * sin;
			let sy = rx * sin + rz * cos;
			const len = Math.hypot(sx, sy) * scale;
			if (len > r - 2) {
				sx *= (r - 2) / len;
				sy *= (r - 2) / len;
			} else {
				sx *= scale;
				sy *= scale;
			}
			ctx.fillStyle = color;
			ctx.fillRect(Math.round(cx + sx - size / 2), Math.round(cy + sy - size / 2), size, size);
		};
		for (const e of game.enemies) dot(e.position.x, e.position.z, '#' + e.def.debris.toString(16).padStart(6, '0'), 2);
		if (game.boss) dot(game.boss.position.x, game.boss.position.z, this.blink(game, 4) ? PINK : '#ffffff', 4);
		// jugador
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(cx, cy - 2, 1, 1);
		ctx.fillRect(cx - 1, cy - 1, 3, 1);
		ctx.fillRect(cx - 1, cy, 3, 1);
	}

	private drawPause(game: Game): void {
		const { w, h } = this;
		const ctx = this.ctx;
		ctx.fillStyle = 'rgba(5,4,15,0.6)';
		ctx.fillRect(0, 0, w, h);
		drawText(ctx, 'PAUSA', w / 2, h / 2 - 60, { align: 'center', color: YELLOW, scale: 4 });
		if (this.blink(game, 1.2)) drawText(ctx, 'HAZ CLIC PARA CONTINUAR', w / 2, h / 2 - 20, { align: 'center', color: '#ffffff' });
		const sens = Math.round(game.player.sensitivity / 0.0004);
		drawText(ctx, `SENSIBILIDAD  < ${sens} >`, w / 2, h / 2 + 4, { align: 'center', color: '#ffffff' });
		drawText(ctx, '(+ / - O FLECHAS)', w / 2, h / 2 + 4 + LINE_HEIGHT, { align: 'center', color: GREY });
		drawText(ctx, `M: MÚSICA ${game.audio.musicEnabled ? 'ON' : 'OFF'}`, w / 2, h / 2 + 32, { align: 'center', color: '#ffffff' });
		drawText(ctx, 'ENTER: ABANDONAR PARTIDA', w / 2, h / 2 + 50, { align: 'center', color: RED });
	}

	private drawGameOver(game: Game): void {
		const { w, h } = this;
		const ctx = this.ctx;
		ctx.fillStyle = 'rgba(5,4,15,0.7)';
		ctx.fillRect(0, 0, w, h);
		drawText(ctx, 'FIN DE LA PARTIDA', w / 2, 10, { align: 'center', color: RED, scale: 3 });

		const s = game.score;
		const sx = Math.round(w / 2 - 160);
		const sw = 150;
		this.panel(sx, 44, sw, 96);
		const stats: [string, string][] = [
			['PUNTOS', String(s.score)],
			['RONDA', String(game.round)],
			['BAJAS', String(s.kills)],
			['MEJOR COMBO', String(s.bestCombo)],
			['PRECISIÓN', `${Math.round(s.accuracy * 100)}%`],
		];
		stats.forEach(([k, v], i) => {
			drawText(ctx, k, sx + 6, 52 + i * 17, { color: GREY });
			drawText(ctx, v, sx + sw - 6, 52 + i * 17, { color: i === 0 ? YELLOW : '#ffffff', align: 'right', scale: i === 0 ? 2 : 1 });
		});

		const tx = Math.round(w / 2 + 10);
		if (game.enteringName) {
			this.panel(tx, 44, sw, 96, PINK);
			drawText(ctx, '¡NUEVO RÉCORD!', tx + sw / 2, 52, { align: 'center', color: this.blink(game, 3) ? PINK : YELLOW });
			drawText(ctx, 'ESCRIBE TUS INICIALES', tx + sw / 2, 68, { align: 'center', color: '#ffffff' });
			const slots = game.nameEntry.padEnd(3, '_');
			[...slots].forEach((ch, i) => {
				const show = ch !== '_' || i !== game.nameEntry.length || this.blink(game, 3);
				if (show) drawText(ctx, ch, tx + sw / 2 - 30 + i * 22, 86, { color: YELLOW, scale: 3, align: 'left' });
			});
			drawText(ctx, 'ENTER PARA GUARDAR', tx + sw / 2, 124, { align: 'center', color: GREY });
		} else {
			this.drawScoreTable(game, tx, 44, sw, game.lastEntry);
			if (game.gameOverT > 1 && this.blink(game, 1.2)) {
				drawText(ctx, 'HAZ CLIC PARA JUGAR DE NUEVO', w / 2, h - 22, { align: 'center', color: '#ffffff', scale: 1 });
			}
		}
	}
}
