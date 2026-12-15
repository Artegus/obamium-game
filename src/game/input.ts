/**
 * Teclado + ratón con pointer lock. Acumula eventos y se consume una vez por frame.
 * Los controles táctiles escriben aquí también (teclas virtuales, giro y joystick analógico).
 */
export class Input {
	/** Joystick analógico (-1..1). `y` positivo = hacia delante. */
	readonly move = { x: 0, y: 0 };
	private down = new Set<string>();
	private pressed = new Set<string>();
	private mouseDown = new Set<number>();
	private mousePressed = new Set<number>();
	private dx = 0;
	private dy = 0;
	private wheel = 0;
	/** Teclas tecleadas (para escribir iniciales) */
	readonly typed: string[] = [];

	constructor(private readonly element: HTMLElement) {
		window.addEventListener('keydown', (e) => {
			if (!this.down.has(e.code)) this.pressed.add(e.code);
			this.down.add(e.code);
			this.typed.push(e.key);
			if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
		});
		window.addEventListener('keyup', (e) => this.down.delete(e.code));
		window.addEventListener('blur', () => {
			this.down.clear();
			this.mouseDown.clear();
		});
		element.addEventListener('mousedown', (e) => {
			this.mouseDown.add(e.button);
			this.mousePressed.add(e.button);
		});
		window.addEventListener('mouseup', (e) => this.mouseDown.delete(e.button));
		window.addEventListener('mousemove', (e) => {
			if (this.isLocked()) {
				this.dx += e.movementX;
				this.dy += e.movementY;
			}
		});
		window.addEventListener(
			'wheel',
			(e) => {
				this.wheel += Math.sign(e.deltaY);
			},
			{ passive: true },
		);
		element.addEventListener('contextmenu', (e) => e.preventDefault());
	}

	// --- entrada virtual (controles táctiles)

	pressKey(code: string): void {
		if (!this.down.has(code)) this.pressed.add(code);
		this.down.add(code);
	}

	releaseKey(code: string): void {
		this.down.delete(code);
	}

	pressMouse(button: number): void {
		this.mouseDown.add(button);
		this.mousePressed.add(button);
	}

	releaseMouse(button: number): void {
		this.mouseDown.delete(button);
	}

	/** Giro de cámara en las mismas unidades que el movimiento del ratón */
	addLook(dx: number, dy: number): void {
		this.dx += dx;
		this.dy += dy;
	}

	isLocked(): boolean {
		return document.pointerLockElement === this.element;
	}

	requestLock(): void {
		try {
			const result = this.element.requestPointerLock() as unknown;
			if (result instanceof Promise) result.catch(() => undefined);
		} catch {
			// Chrome rechaza re-bloquear justo después de salir con ESC; el siguiente clic lo reintentará.
		}
	}

	exitLock(): void {
		if (this.isLocked()) document.exitPointerLock();
	}

	key(code: string): boolean {
		return this.down.has(code);
	}

	keyPressed(code: string): boolean {
		return this.pressed.has(code);
	}

	mouse(button = 0): boolean {
		return this.mouseDown.has(button);
	}

	mouseClicked(button = 0): boolean {
		return this.mousePressed.has(button);
	}

	consumeMouseDelta(): [number, number] {
		const d: [number, number] = [this.dx, this.dy];
		this.dx = 0;
		this.dy = 0;
		return d;
	}

	consumeWheel(): number {
		const w = this.wheel;
		this.wheel = 0;
		return w;
	}

	/** Se llama al final de cada frame */
	endFrame(): void {
		this.pressed.clear();
		this.mousePressed.clear();
		this.typed.length = 0;
	}
}
