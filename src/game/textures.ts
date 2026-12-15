import { CanvasTexture } from 'three';
import { pixelTexture } from './assets';

/** Texturas pixel-art generadas por código (sin assets externos). */

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void;

function seeded(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

function paint(w: number, h: number, painter: Painter, repeat = true, seed = 1): CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d')!;
	painter(ctx, w, h, seeded(seed));
	return pixelTexture(canvas, { repeat });
}

function noiseFill(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, colors: string[]) {
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
			ctx.fillRect(x, y, 1, 1);
		}
	}
}

export const wallTexture = () =>
	paint(32, 32, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#3b4252', '#394050', '#3e4556', '#363c4b']);
		// paneles
		ctx.fillStyle = '#242a36';
		ctx.fillRect(0, 0, w, 1);
		ctx.fillRect(0, 15, w, 1);
		ctx.fillRect(0, 0, 1, h);
		ctx.fillRect(15, 0, 1, 16);
		ctx.fillRect(24, 16, 1, 16);
		ctx.fillStyle = '#5a6478';
		ctx.fillRect(1, 1, w - 1, 1);
		ctx.fillRect(1, 16, w - 1, 1);
		// remaches
		ctx.fillStyle = '#7d889c';
		for (const [x, y] of [
			[3, 3], [12, 3], [18, 3], [28, 3], [3, 12], [12, 12], [18, 12], [28, 12], [4, 20], [20, 20], [28, 20], [4, 29], [20, 29], [28, 29],
		]) ctx.fillRect(x, y, 1, 1);
		// franja de peligro
		for (let x = 0; x < w; x++) {
			ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? '#d9a521' : '#1b1b1b';
			ctx.fillRect(x, 24, 1, 3);
		}
		ctx.fillStyle = '#20252f';
		ctx.fillRect(0, 31, w, 1);
	});

export const pillarTexture = () =>
	paint(16, 32, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#4c566a', '#48526a', '#505a70']);
		ctx.fillStyle = '#2e3440';
		ctx.fillRect(0, 0, 1, h);
		ctx.fillRect(w - 1, 0, 1, h);
		ctx.fillStyle = '#6e7a92';
		ctx.fillRect(1, 0, 1, h);
		// luz azul
		ctx.fillStyle = '#4fc3ff';
		ctx.fillRect(7, 6, 2, 20);
		ctx.fillStyle = '#b8ecff';
		ctx.fillRect(7, 10, 2, 2);
		ctx.fillStyle = '#2e3440';
		ctx.fillRect(0, 0, w, 2);
		ctx.fillRect(0, h - 2, w, 2);
	}, true, 7);

export const crateTexture = () =>
	paint(16, 16, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#6b6f4a', '#666a46', '#70744e']);
		ctx.fillStyle = '#3e4129';
		ctx.strokeStyle = '#3e4129';
		ctx.fillRect(0, 0, w, 1);
		ctx.fillRect(0, h - 1, w, 1);
		ctx.fillRect(0, 0, 1, h);
		ctx.fillRect(w - 1, 0, 1, h);
		for (let i = 1; i < 15; i++) ctx.fillRect(i, i, 1, 1);
		for (let i = 1; i < 15; i++) ctx.fillRect(15 - i, i, 1, 1);
		ctx.fillStyle = '#e0e0c0';
		ctx.fillRect(2, 2, 3, 1);
	}, true, 3);

export const lowWallTexture = () =>
	paint(16, 16, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#5f5a66', '#59545f', '#635e6b']);
		ctx.fillStyle = '#3c3842';
		ctx.fillRect(0, 7, w, 1);
		ctx.fillRect(7, 0, 1, 7);
		ctx.fillRect(3, 8, 1, 8);
		ctx.fillRect(11, 8, 1, 8);
		ctx.fillRect(0, 15, w, 1);
	}, true, 11);

export const padTexture = () =>
	paint(32, 32, (ctx, w, h) => {
		ctx.clearRect(0, 0, w, h);
		const cx = w / 2 - 0.5;
		const cy = h / 2 - 0.5;
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const d = Math.hypot(x - cx, y - cy);
				if (d > 15.5) continue;
				if (d > 13.5) ctx.fillStyle = '#ff3cf2';
				else if (d > 12) ctx.fillStyle = '#6a1a66';
				else if (Math.floor(d) % 4 === 0) ctx.fillStyle = '#c42cc0';
				else ctx.fillStyle = '#2a0a2c';
				ctx.fillRect(x, y, 1, 1);
			}
		}
	}, false);

export const healthTexture = () =>
	paint(16, 16, (ctx) => {
		ctx.fillStyle = '#e8e8e8';
		ctx.fillRect(0, 0, 16, 16);
		ctx.fillStyle = '#9a9a9a';
		ctx.fillRect(0, 15, 16, 1);
		ctx.fillRect(15, 0, 1, 16);
		ctx.fillStyle = '#e01b24';
		ctx.fillRect(6, 3, 4, 10);
		ctx.fillRect(3, 6, 10, 4);
	}, false);

export const ammoTexture = () =>
	paint(16, 16, (ctx) => {
		ctx.fillStyle = '#2f5d2f';
		ctx.fillRect(0, 0, 16, 16);
		ctx.fillStyle = '#1d3a1d';
		ctx.fillRect(0, 15, 16, 1);
		ctx.fillRect(15, 0, 1, 16);
		for (const x of [3, 7, 11]) {
			ctx.fillStyle = '#f0c040';
			ctx.fillRect(x, 6, 2, 7);
			ctx.fillStyle = '#c08a20';
			ctx.fillRect(x, 4, 2, 2);
			ctx.fillStyle = '#ffe9a0';
			ctx.fillRect(x, 6, 1, 6);
		}
	}, false);

export const orbTexture = (core: string, glow: string) =>
	paint(16, 16, (ctx) => {
		for (let y = 0; y < 16; y++) {
			for (let x = 0; x < 16; x++) {
				const d = Math.hypot(x - 7.5, y - 7.5);
				if (d < 3) ctx.fillStyle = '#ffffff';
				else if (d < 5) ctx.fillStyle = core;
				else if (d < 7.5) ctx.fillStyle = glow;
				else continue;
				ctx.fillRect(x, y, 1, 1);
			}
		}
	}, false);

export const blobShadowTexture = () =>
	paint(16, 16, (ctx) => {
		for (let y = 0; y < 16; y++) {
			for (let x = 0; x < 16; x++) {
				const d = Math.hypot(x - 7.5, y - 7.5);
				if (d > 7.5) continue;
				ctx.fillStyle = `rgba(0,0,0,${d < 5 ? 0.55 : 0.3})`;
				ctx.fillRect(x, y, 1, 1);
			}
		}
	}, false);

export const decalTexture = () =>
	paint(8, 8, (ctx) => {
		ctx.fillStyle = 'rgba(10,10,14,0.9)';
		ctx.fillRect(2, 2, 4, 4);
		ctx.fillStyle = 'rgba(10,10,14,0.5)';
		ctx.fillRect(1, 3, 6, 2);
		ctx.fillRect(3, 1, 2, 6);
	}, false);

export const earthTexture = () =>
	paint(48, 48, (ctx, w, h, rand) => {
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const dx = x - 23.5;
				const dy = y - 23.5;
				const d = Math.hypot(dx, dy);
				if (d > 23) continue;
				const n = Math.sin(x * 0.45) * Math.cos(y * 0.38) + Math.sin((x + y) * 0.2) + rand() * 0.3;
				let col = n > 0.6 ? '#3f8f3a' : '#2a62c9';
				if (n > 1.1) col = '#7bbf4a';
				if (rand() < 0.08 || Math.abs(Math.sin(y * 0.7 + x * 0.1)) > 0.97) col = '#e8f0ff';
				const shade = dx * 0.6 + dy * 0.3;
				if (shade > 10) col = '#0a1428';
				else if (shade > 6 && (x + y) % 2 === 0) col = '#0a1428';
				ctx.fillStyle = col;
				ctx.fillRect(x, y, 1, 1);
			}
		}
	}, false, 5);

export const breakableCrateTexture = () =>
	paint(16, 16, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#9a6a34', '#94652f', '#a0703a']);
		// tablones
		ctx.fillStyle = '#6a4420';
		for (const y of [0, 5, 10, 15]) ctx.fillRect(0, y, w, 1);
		ctx.fillRect(0, 0, 1, h);
		ctx.fillRect(w - 1, 0, 1, h);
		ctx.fillStyle = '#c08a4a';
		for (const y of [1, 6, 11]) ctx.fillRect(1, y, w - 2, 1);
		// marca de suministros
		ctx.fillStyle = '#ffd24a';
		ctx.fillRect(6, 4, 4, 1);
		ctx.fillRect(9, 5, 1, 2);
		ctx.fillRect(7, 7, 2, 1);
		ctx.fillRect(7, 8, 1, 1);
		ctx.fillRect(7, 10, 1, 1);
		// clavos
		ctx.fillStyle = '#3a2410';
		for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) ctx.fillRect(x, y, 1, 1);
	}, true, 21);

export const grenadePickupTexture = () =>
	paint(16, 16, (ctx) => {
		ctx.fillStyle = '#3d4a2a';
		ctx.fillRect(0, 0, 16, 16);
		ctx.fillStyle = '#262e1a';
		ctx.fillRect(0, 15, 16, 1);
		ctx.fillRect(15, 0, 1, 16);
		// granada
		ctx.fillStyle = '#7a8a3a';
		ctx.fillRect(5, 6, 6, 7);
		ctx.fillRect(4, 7, 8, 5);
		ctx.fillStyle = '#5a6a2a';
		ctx.fillRect(5, 9, 6, 1);
		ctx.fillRect(7, 6, 1, 7);
		ctx.fillStyle = '#c0c0c0';
		ctx.fillRect(6, 4, 4, 2);
		ctx.fillRect(10, 3, 2, 1);
		ctx.fillStyle = '#ffd24a';
		ctx.fillRect(11, 4, 2, 2);
	}, false);

export const jumpPadTexture = () =>
	paint(32, 32, (ctx, w, h) => {
		const cx = w / 2 - 0.5;
		const cy = h / 2 - 0.5;
		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const d = Math.hypot(x - cx, y - cy);
				if (d > 15.5) continue;
				if (d > 13.5) ctx.fillStyle = '#5dff7a';
				else if (d > 12) ctx.fillStyle = '#1a5a2a';
				else ctx.fillStyle = Math.floor(d) % 3 === 0 ? '#2fae4a' : '#0d2a14';
				ctx.fillRect(x, y, 1, 1);
			}
		}
		// flechas hacia arriba
		ctx.fillStyle = '#d8ffd8';
		for (const oy of [6, 14]) {
			for (let i = 0; i < 6; i++) ctx.fillRect(15 - i, oy + i, 2 + i * 2, 1);
		}
	}, false);

export const gratingTexture = () =>
	paint(16, 16, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#4a4f5c', '#464b58', '#4e5360']);
		ctx.fillStyle = '#2c303a';
		for (let i = 0; i < 16; i += 4) {
			ctx.fillRect(i, 0, 1, h);
			ctx.fillRect(0, i, w, 1);
		}
		ctx.fillStyle = '#6a7080';
		ctx.fillRect(0, 15, w, 1);
	}, true, 31);

export const stepTexture = () =>
	paint(16, 16, (ctx, w, h, rand) => {
		noiseFill(ctx, w, h, rand, ['#545a68', '#50566a', '#585e6c']);
		// borde amarillo de peldaño
		for (let x = 0; x < w; x++) {
			ctx.fillStyle = Math.floor(x / 2) % 2 === 0 ? '#d9a521' : '#1b1b1b';
			ctx.fillRect(x, 0, 1, 2);
		}
		ctx.fillStyle = '#353a46';
		ctx.fillRect(0, h - 1, w, 1);
	}, true, 41);
