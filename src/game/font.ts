/**
 * Fuente bitmap 5x7 dibujada a mano. Se rasteriza una vez en un atlas por color
 * y se pinta con drawImage, así el texto queda pixelado como en un juego retro.
 */

const GLYPH_W = 5;
const GLYPH_H = 7;
export const CHAR_ADVANCE = GLYPH_W + 1;
export const LINE_HEIGHT = GLYPH_H + 2;

const GLYPHS: Record<string, string> = {
	A: '.###. #...# #...# ##### #...# #...# #...#',
	B: '####. #...# #...# ####. #...# #...# ####.',
	C: '.###. #...# #.... #.... #.... #...# .###.',
	D: '####. #...# #...# #...# #...# #...# ####.',
	E: '##### #.... #.... ####. #.... #.... #####',
	F: '##### #.... #.... ####. #.... #.... #....',
	G: '.###. #...# #.... #.### #...# #...# .####',
	H: '#...# #...# #...# ##### #...# #...# #...#',
	I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
	J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
	K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
	L: '#.... #.... #.... #.... #.... #.... #####',
	M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
	N: '#...# #...# ##..# #.#.# #..## #...# #...#',
	Ñ: '.##.# #.##. #...# ##..# #.#.# #..## #...#',
	O: '.###. #...# #...# #...# #...# #...# .###.',
	P: '####. #...# #...# ####. #.... #.... #....',
	Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
	R: '####. #...# #...# ####. #.#.. #..#. #...#',
	S: '.#### #.... #.... .###. ....# ....# ####.',
	T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
	U: '#...# #...# #...# #...# #...# #...# .###.',
	V: '#...# #...# #...# #...# #...# .#.#. ..#..',
	W: '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.',
	X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
	Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
	Z: '##### ....# ...#. ..#.. .#... #.... #####',
	'0': '.###. #...# #..## #.#.# ##..# #...# .###.',
	'1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
	'2': '.###. #...# ....# ...#. ..#.. .#... #####',
	'3': '####. ....# ....# .###. ....# ....# ####.',
	'4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
	'5': '##### #.... ####. ....# ....# #...# .###.',
	'6': '.###. #.... #.... ####. #...# #...# .###.',
	'7': '##### ....# ...#. ..#.. .#... .#... .#...',
	'8': '.###. #...# #...# .###. #...# #...# .###.',
	'9': '.###. #...# #...# .#### ....# ....# .###.',
	' ': '..... ..... ..... ..... ..... ..... .....',
	'.': '..... ..... ..... ..... ..... .##.. .##..',
	',': '..... ..... ..... ..... .##.. ..#.. .#...',
	':': '..... .##.. .##.. ..... .##.. .##.. .....',
	'!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
	'¡': '..#.. ..... ..#.. ..#.. ..#.. ..#.. ..#..',
	'?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
	'¿': '..#.. ..... ..#.. .#... #.... #...# .###.',
	'-': '..... ..... ..... .###. ..... ..... .....',
	'—': '..... ..... ..... ##### ..... ..... .....',
	'+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
	'/': '....# ....# ...#. ..#.. .#... #.... #....',
	'(': '...#. ..#.. .#... .#... .#... ..#.. ...#.',
	')': '.#... ..#.. ...#. ...#. ...#. ..#.. .#...',
	'[': '.###. .#... .#... .#... .#... .#... .###.',
	']': '.###. ...#. ...#. ...#. ...#. ...#. .###.',
	'%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
	'×': '..... ..... #...# .#.#. ..#.. .#.#. #...#',
	'*': '..... #.#.# .###. ##### .###. #.#.# .....',
	'<': '...#. ..#.. .#... #.... .#... ..#.. ...#.',
	'>': '.#... ..#.. ...#. ....# ...#. ..#.. .#...',
	'=': '..... ..... ##### ..... ##### ..... .....',
	_: '..... ..... ..... ..... ..... ..... #####',
	'#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
	"'": '..#.. ..#.. .#... ..... ..... ..... .....',
	'"': '.#.#. .#.#. ..... ..... ..... ..... .....',
	'♥': '..... .#.#. ##### ##### .###. ..#.. .....',
	'∞': '..... ..... .#.#. #.#.# .#.#. ..... .....',
	'█': '##### ##### ##### ##### ##### ##### #####',
	'▲': '..... ..#.. ..#.. .###. .###. ##### .....',
	'·': '..... ..... ..... ..#.. ..... ..... .....',
	'●': '..#.. .###. ##### ##### ##### .###. .....',
	'○': '..#.. .#.#. #...# #...# #...# .###. .....',
};

const CHARS = Object.keys(GLYPHS);
const CHAR_INDEX = new Map(CHARS.map((c, i) => [c, i]));

/** Normaliza texto: mayúsculas y sin tildes (excepto Ñ, que tiene glifo propio). */
export function normalizeText(text: string): string {
	let out = '';
	for (const ch of text) {
		if (CHAR_INDEX.has(ch)) {
			out += ch;
			continue;
		}
		const upper = ch.toUpperCase();
		if (CHAR_INDEX.has(upper)) {
			out += upper;
			continue;
		}
		const plain = upper.normalize('NFD').replace(/[̀-ͯ]/g, '');
		out += CHAR_INDEX.has(plain) ? plain : '?';
	}
	return out;
}

const atlasCache = new Map<string, HTMLCanvasElement>();

function getAtlas(color: string): HTMLCanvasElement {
	let atlas = atlasCache.get(color);
	if (atlas) return atlas;
	atlas = document.createElement('canvas');
	atlas.width = CHARS.length * GLYPH_W;
	atlas.height = GLYPH_H;
	const ctx = atlas.getContext('2d')!;
	ctx.fillStyle = color;
	CHARS.forEach((ch, i) => {
		const rows = GLYPHS[ch].split(' ');
		for (let y = 0; y < GLYPH_H; y++) {
			for (let x = 0; x < GLYPH_W; x++) {
				if (rows[y][x] === '#') ctx.fillRect(i * GLYPH_W + x, y, 1, 1);
			}
		}
	});
	atlasCache.set(color, atlas);
	return atlas;
}

export type Align = 'left' | 'center' | 'right';

export interface TextOptions {
	color?: string;
	scale?: number;
	align?: Align;
	shadow?: string | false;
}

export function measureText(text: string, scale = 1): number {
	const len = normalizeText(text).length;
	return len === 0 ? 0 : (len * CHAR_ADVANCE - 1) * scale;
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: TextOptions = {}): void {
	const { color = '#ffffff', scale = 1, align = 'left', shadow = '#000000' } = opts;
	const str = normalizeText(text);
	const width = measureText(str, scale);
	const startX = Math.round(align === 'center' ? x - width / 2 : align === 'right' ? x - width : x);
	const startY = Math.round(y);
	if (shadow) drawRaw(ctx, str, startX + scale, startY + scale, scale, getAtlas(shadow));
	drawRaw(ctx, str, startX, startY, scale, getAtlas(color));
}

function drawRaw(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, scale: number, atlas: HTMLCanvasElement) {
	let cx = x;
	for (const ch of str) {
		const idx = CHAR_INDEX.get(ch) ?? CHAR_INDEX.get('?')!;
		if (ch !== ' ') {
			ctx.drawImage(atlas, idx * GLYPH_W, 0, GLYPH_W, GLYPH_H, cx, y, GLYPH_W * scale, GLYPH_H * scale);
		}
		cx += CHAR_ADVANCE * scale;
	}
}
