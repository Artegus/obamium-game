import { Vector3 } from 'three';

export interface AABB {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	minZ: number;
	maxZ: number;
}

/**
 * Empuja un cilindro (pies en pos.y, altura height) fuera de las cajas en el plano XZ.
 * Las cajas cuya parte superior está por debajo de pos.y + stepHeight se ignoran (se pueden pisar).
 */
export function resolveCylinder(pos: Vector3, radius: number, height: number, stepHeight: number, boxes: AABB[]): boolean {
	let hit = false;
	for (const b of boxes) {
		if (b.maxY <= pos.y + stepHeight || b.minY >= pos.y + height) continue;
		const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
		const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
		const dx = pos.x - cx;
		const dz = pos.z - cz;
		const d2 = dx * dx + dz * dz;
		if (d2 >= radius * radius) continue;
		hit = true;
		if (d2 > 1e-8) {
			const d = Math.sqrt(d2);
			const push = radius - d;
			pos.x += (dx / d) * push;
			pos.z += (dz / d) * push;
		} else {
			// centro dentro de la caja: sale por el lado más cercano
			const left = pos.x - b.minX + radius;
			const right = b.maxX - pos.x + radius;
			const back = pos.z - b.minZ + radius;
			const front = b.maxZ - pos.z + radius;
			const m = Math.min(left, right, back, front);
			if (m === left) pos.x -= left;
			else if (m === right) pos.x += right;
			else if (m === back) pos.z -= back;
			else pos.z += front;
		}
	}
	return hit;
}

/** Altura del suelo bajo un círculo: 0 o la tapa de una caja pisable. */
export function groundHeightAt(pos: Vector3, radius: number, stepHeight: number, boxes: AABB[]): number {
	let ground = 0;
	const r = radius * 0.6;
	for (const b of boxes) {
		if (b.maxY > pos.y + stepHeight) continue;
		if (pos.x + r < b.minX || pos.x - r > b.maxX || pos.z + r < b.minZ || pos.z - r > b.maxZ) continue;
		if (b.maxY > ground) ground = b.maxY;
	}
	return ground;
}

export function pointInBoxes(p: Vector3, boxes: AABB[], margin = 0): boolean {
	for (const b of boxes) {
		if (
			p.x > b.minX - margin &&
			p.x < b.maxX + margin &&
			p.y > b.minY - margin &&
			p.y < b.maxY + margin &&
			p.z > b.minZ - margin &&
			p.z < b.maxZ + margin
		)
			return true;
	}
	return false;
}

/** Comprueba si el segmento a→b atraviesa alguna caja (slab test). */
export function segmentBlocked(a: Vector3, b: Vector3, boxes: AABB[]): boolean {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const dz = b.z - a.z;
	for (const box of boxes) {
		let tmin = 0;
		let tmax = 1;
		const axes: [number, number, number, number][] = [
			[a.x, dx, box.minX, box.maxX],
			[a.y, dy, box.minY, box.maxY],
			[a.z, dz, box.minZ, box.maxZ],
		];
		let miss = false;
		for (const [o, d, mn, mx] of axes) {
			if (Math.abs(d) < 1e-9) {
				if (o < mn || o > mx) {
					miss = true;
					break;
				}
				continue;
			}
			let t1 = (mn - o) / d;
			let t2 = (mx - o) / d;
			if (t1 > t2) [t1, t2] = [t2, t1];
			tmin = Math.max(tmin, t1);
			tmax = Math.min(tmax, t2);
			if (tmin > tmax) {
				miss = true;
				break;
			}
		}
		if (!miss) return true;
	}
	return false;
}
