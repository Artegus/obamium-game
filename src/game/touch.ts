import type { Input } from './input';

/**
 * Controles táctiles para móvil/tablet:
 * - mitad izquierda: joystick flotante (aparece donde pones el dedo) para moverse
 * - resto de la pantalla: arrastrar para apuntar
 * - botones a la derecha: fuego (también apunta mientras lo arrastras), salto, golpe, granada y recarga
 * - tocar el panel de munición cambia de arma; botón de pausa arriba
 *
 * Todo trabaja en coordenadas del HUD (la resolución interna de 240 px de alto) y escribe
 * en `Input` como si fueran teclas/ratón, así el resto del juego no sabe que es táctil.
 */

export type TouchButtonId = 'fire' | 'jump' | 'melee' | 'grenade' | 'reload' | 'switch' | 'pause';

export interface TouchButton {
	id: TouchButtonId;
	x: number;
	y: number;
	r: number;
	label: string;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

const KEY_FOR: Record<Exclude<TouchButtonId, 'fire' | 'pause'>, string> = {
	jump: 'Space',
	melee: 'KeyF',
	grenade: 'KeyG',
	reload: 'KeyR',
	switch: 'KeyQ',
};

/** Píxeles de pantalla arrastrados → unidades de "ratón" (luego se aplica la sensibilidad del jugador) */
const LOOK_SCALE = 2;
/** Zona muerta del joystick */
const DEAD_ZONE = 0.12;

export function detectTouch(): boolean {
	return new URLSearchParams(location.search).has('touch') || window.matchMedia('(pointer: coarse)').matches;
}

export function inRect(x: number, y: number, r: Rect, pad = 0): boolean {
	return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

/** Botones del menú de pausa táctil */
export function pauseLayout(w: number, h: number) {
	const bw = 128;
	const x = Math.round(w / 2 - bw / 2);
	const cy = Math.round(h / 2);
	return {
		resume: { x, y: cy - 26, w: bw, h: 20 },
		sensDown: { x: x - 4, y: cy - 2, w: 24, h: 20 },
		sensUp: { x: x + bw - 20, y: cy - 2, w: 24, h: 20 },
		music: { x, y: cy + 22, w: bw, h: 20 },
		quit: { x, y: cy + 46, w: bw, h: 20 },
	};
}

/** Flechas ▲▼ de cada letra y botón OK para escribir las iniciales sin teclado */
export function nameEntryLayout(panelX: number, panelW: number) {
	const letters = [0, 1, 2].map((i) => Math.round(panelX + panelW / 2 - 30 + i * 22));
	return {
		letters,
		up: letters.map((lx) => ({ x: lx - 3, y: 63, w: 21, h: 14 })),
		down: letters.map((lx) => ({ x: lx - 3, y: 103, w: 21, h: 14 })),
		ok: { x: Math.round(panelX + panelW / 2 - 24), y: 120, w: 48, h: 16 },
	};
}

export const NAME_ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789';

interface Stick {
	id: number;
	ox: number;
	oy: number;
	x: number;
	y: number;
}

export class TouchControls {
	/** Modo táctil activo (pantalla táctil detectada o primer toque recibido) */
	enabled = detectTouch();
	/** Dedos controlando al jugador; si es false los toques son "clics" de menú */
	private gameplay = false;
	w = 0;
	h = 0;
	/** Escala de los controles: en tablets los píxeles del HUD son más grandes, así que se encogen */
	k = 1;
	buttons: TouchButton[] = [];
	switchRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
	stickRadius = 28;
	stick: Stick | null = null;
	/** Toques de menú (coordenadas HUD) pendientes de procesar por el juego */
	readonly taps: { x: number; y: number }[] = [];
	/** Botón de pausa pulsado */
	onPause?: () => void;
	/** Se llama dentro del gesto del usuario (para desbloquear audio / pantalla completa) */
	onGesture?: () => void;

	private looks = new Map<number, { x: number; y: number }>();
	private held = new Map<number, TouchButtonId>();
	private menuTouches = new Set<number>();

	constructor(
		private readonly el: HTMLElement,
		private readonly input: Input,
	) {
		const opts = { passive: false };
		el.addEventListener('touchstart', (e) => this.onStart(e), opts);
		el.addEventListener('touchmove', (e) => this.onMove(e), opts);
		el.addEventListener('touchend', (e) => this.onEnd(e), opts);
		el.addEventListener('touchcancel', (e) => this.onEnd(e), opts);
	}

	/** Pantalla en vertical en modo táctil: hay que girar el dispositivo */
	get portrait(): boolean {
		return this.enabled && window.innerHeight > window.innerWidth;
	}

	isHeld(id: TouchButtonId): boolean {
		for (const b of this.held.values()) if (b === id) return true;
		return false;
	}

	setGameplay(on: boolean): void {
		if (on === this.gameplay) return;
		this.gameplay = on;
		if (!on) this.releaseAll();
	}

	layout(w: number, h: number): void {
		this.w = w;
		this.h = h;
		const k = (this.k = Math.min(1.1, Math.max(0.82, 400 / Math.max(1, window.innerHeight))));
		const at = (dx: number, dy: number, r: number, id: TouchButtonId, label: string): TouchButton => ({
			id,
			label,
			x: Math.round(w + dx * k),
			y: Math.round(h + dy * k),
			r: Math.round(r * k),
		});
		this.buttons = [
			// (las etiquetas miden 30 px: los botones con texto no bajan de ~r16 ni en tablets)
			at(-40, -48, 27, 'fire', 'FUEGO'),
			at(-100, -26, 20, 'jump', 'SALTO'),
			at(-94, -90, 20, 'melee', 'GOLPE'),
			at(-42, -116, 17, 'grenade', ''),
			at(-98, -142, 19, 'reload', 'CARGA'),
			{ id: 'pause', label: '', x: w - 72, y: 15, r: 10 },
		];
		this.switchRect = { x: Math.round(w / 2 - 55), y: h - 38, w: 110, h: 34 };
		this.stickRadius = Math.round(28 * k);
	}

	/** Posición de reposo del joystick (se dibuja tenue como pista) */
	get stickHome(): [number, number] {
		const r = this.stickRadius;
		return [14 + r, this.h - 40 - r];
	}

	private toHud(t: Touch): [number, number] {
		const rect = this.el.getBoundingClientRect();
		return [((t.clientX - rect.left) / Math.max(1, rect.width)) * this.w, ((t.clientY - rect.top) / Math.max(1, rect.height)) * this.h];
	}

	private buttonAt(x: number, y: number): TouchButtonId | null {
		for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b.id;
		if (inRect(x, y, this.switchRect)) return 'switch';
		return null;
	}

	private onStart(e: TouchEvent): void {
		e.preventDefault();
		this.enabled = true;
		for (const t of Array.from(e.changedTouches)) {
			if (!this.gameplay) {
				this.menuTouches.add(t.identifier);
				continue;
			}
			const [x, y] = this.toHud(t);
			const id = this.buttonAt(x, y);
			if (id === 'pause') {
				this.onPause?.();
			} else if (id) {
				this.held.set(t.identifier, id);
				if (id === 'fire') {
					this.input.pressMouse(0);
					this.looks.set(t.identifier, { x: t.clientX, y: t.clientY });
				} else {
					this.input.pressKey(KEY_FOR[id]);
				}
			} else if (x < this.w * 0.45 && y > 40 && !this.stick) {
				const r = this.stickRadius;
				const ox = Math.min(this.w * 0.45 - r, Math.max(r + 4, x));
				const oy = Math.min(this.h - r - 4, Math.max(r + 4, y));
				this.stick = { id: t.identifier, ox, oy, x, y };
				this.updateStick();
			} else {
				this.looks.set(t.identifier, { x: t.clientX, y: t.clientY });
			}
		}
	}

	private onMove(e: TouchEvent): void {
		e.preventDefault();
		for (const t of Array.from(e.changedTouches)) {
			const look = this.looks.get(t.identifier);
			if (look) {
				this.input.addLook((t.clientX - look.x) * LOOK_SCALE, (t.clientY - look.y) * LOOK_SCALE);
				look.x = t.clientX;
				look.y = t.clientY;
			}
			if (this.stick && this.stick.id === t.identifier) {
				[this.stick.x, this.stick.y] = this.toHud(t);
				this.updateStick();
			}
		}
	}

	private onEnd(e: TouchEvent): void {
		e.preventDefault();
		for (const t of Array.from(e.changedTouches)) {
			const id = t.identifier;
			if (this.menuTouches.delete(id) && e.type === 'touchend') {
				const [x, y] = this.toHud(t);
				this.taps.push({ x, y });
			}
			this.looks.delete(id);
			const b = this.held.get(id);
			if (b) {
				this.held.delete(id);
				if (b === 'fire') this.input.releaseMouse(0);
				else if (b !== 'pause' && !this.isHeld(b)) this.input.releaseKey(KEY_FOR[b]);
			}
			if (this.stick && this.stick.id === id) {
				this.stick = null;
				this.updateStick();
			}
		}
		this.onGesture?.();
	}

	private updateStick(): void {
		const s = this.stick;
		if (!s) {
			this.input.move.x = 0;
			this.input.move.y = 0;
			return;
		}
		const r = this.stickRadius;
		const dx = (s.x - s.ox) / r;
		const dy = (s.y - s.oy) / r;
		const len = Math.hypot(dx, dy);
		const mag = Math.min(1, len);
		const out = mag < DEAD_ZONE ? 0 : (mag - DEAD_ZONE) / (1 - DEAD_ZONE);
		const f = len > 0 ? out / len : 0;
		this.input.move.x = dx * f;
		this.input.move.y = -dy * f;
	}

	/** Posición del pomo del joystick (limitada al radio) */
	get knob(): [number, number] | null {
		const s = this.stick;
		if (!s) return null;
		const r = this.stickRadius;
		const dx = s.x - s.ox;
		const dy = s.y - s.oy;
		const len = Math.hypot(dx, dy);
		const f = len > r ? r / len : 1;
		return [s.ox + dx * f, s.oy + dy * f];
	}

	private releaseAll(): void {
		for (const b of this.held.values()) {
			if (b === 'fire') this.input.releaseMouse(0);
			else if (b !== 'pause') this.input.releaseKey(KEY_FOR[b]);
		}
		this.held.clear();
		this.looks.clear();
		this.stick = null;
		this.updateStick();
	}
}
