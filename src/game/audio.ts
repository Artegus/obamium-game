/**
 * Audio: samples del proyecto (disparos, recarga) + efectos sintetizados estilo chiptune
 * y una pequeña música procedural con secuenciador.
 */

type Wave = OscillatorType;

export interface SoundHandle {
	stop(fade?: number): void;
}

const NOOP_HANDLE: SoundHandle = { stop: () => undefined };

const midiToFreq = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Track {
	bpm: number;
	/** Fundamental (midi) de cada compás de 8 pasos */
	roots: number[];
	/** Intervalos del arpegio sobre la fundamental */
	arp: number[];
	leadWave: Wave;
	bassWave: Wave;
}

const TRACKS: Record<'game' | 'boss' | 'title', Track> = {
	title: { bpm: 100, roots: [45, 41, 48, 43], arp: [12, 15, 19, 24, 19, 15, 12, 7], leadWave: 'triangle', bassWave: 'triangle' },
	game: { bpm: 140, roots: [45, 41, 48, 43], arp: [12, 19, 24, 15, 12, 19, 27, 24], leadWave: 'square', bassWave: 'sawtooth' },
	boss: { bpm: 168, roots: [45, 45, 46, 44], arp: [12, 13, 19, 24, 12, 18, 19, 25], leadWave: 'square', bassWave: 'sawtooth' },
};

export class AudioManager {
	ctx: AudioContext | null = null;
	private master!: GainNode;
	private sfx!: GainNode;
	private music!: GainNode;
	private buffers = new Map<string, AudioBuffer>();
	private rawData = new Map<string, ArrayBuffer>();
	private noiseBuffer!: AudioBuffer;
	musicEnabled = true;
	private track: Track | null = null;
	private step = 0;
	private nextStepTime = 0;
	private timer: number | null = null;

	/** Descarga los samples (sin decodificar: el AudioContext sólo puede crearse tras un gesto del usuario). */
	async preload(urls: string[]): Promise<void> {
		await Promise.all(
			urls.map(async (url) => {
				const res = await fetch(url);
				this.rawData.set(url, await res.arrayBuffer());
			}),
		);
	}

	/** Llamar desde un evento de clic/tecla. */
	async unlock(): Promise<void> {
		if (this.ctx) {
			if (this.ctx.state === 'suspended') await this.ctx.resume();
			return;
		}
		const ctx = new AudioContext();
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.gain.value = 0.8;
		this.master.connect(ctx.destination);
		this.sfx = ctx.createGain();
		this.sfx.connect(this.master);
		this.music = ctx.createGain();
		this.music.gain.value = this.musicEnabled ? 0.16 : 0;
		this.music.connect(this.master);

		this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = this.noiseBuffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

		await Promise.all(
			[...this.rawData.entries()].map(async ([url, raw]) => {
				try {
					this.buffers.set(url, await ctx.decodeAudioData(raw.slice(0)));
				} catch (err) {
					console.warn('No se pudo decodificar', url, err);
				}
			}),
		);
		this.timer = window.setInterval(() => this.scheduleMusic(), 25);
	}

	toggleMusic(): void {
		this.musicEnabled = !this.musicEnabled;
		if (this.ctx) this.music.gain.setTargetAtTime(this.musicEnabled ? 0.16 : 0, this.ctx.currentTime, 0.1);
	}

	setTrack(name: keyof typeof TRACKS | null): void {
		const next = name ? TRACKS[name] : null;
		if (next === this.track) return;
		this.track = next;
		this.step = 0;
		if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.05;
	}

	dispose(): void {
		if (this.timer !== null) clearInterval(this.timer);
		void this.ctx?.close();
	}

	// ---------------------------------------------------------------- samples

	playSample(url: string, volume = 1, opts: { rate?: number; duration?: number } = {}): SoundHandle {
		const ctx = this.ctx;
		const buffer = this.buffers.get(url);
		if (!ctx || !buffer) return NOOP_HANDLE;
		const src = ctx.createBufferSource();
		src.buffer = buffer;
		src.playbackRate.value = opts.rate ?? 1;
		const gain = ctx.createGain();
		gain.gain.value = volume;
		src.connect(gain).connect(this.sfx);
		const now = ctx.currentTime;
		src.start(now);
		if (opts.duration) {
			gain.gain.setValueAtTime(volume, now + Math.max(0, opts.duration - 0.12));
			gain.gain.linearRampToValueAtTime(0, now + opts.duration);
			src.stop(now + opts.duration + 0.02);
		}
		return {
			stop: (fade = 0.08) => {
				const t = ctx.currentTime;
				gain.gain.cancelScheduledValues(t);
				gain.gain.setValueAtTime(gain.gain.value, t);
				gain.gain.linearRampToValueAtTime(0, t + fade);
				try {
					src.stop(t + fade + 0.01);
				} catch {
					/* ya detenido */
				}
			},
		};
	}

	// ---------------------------------------------------------------- síntesis

	private tone(freq: number, endFreq: number, dur: number, wave: Wave, volume: number, delay = 0, out?: AudioNode): void {
		const ctx = this.ctx;
		if (!ctx) return;
		const t = ctx.currentTime + delay;
		const osc = ctx.createOscillator();
		osc.type = wave;
		osc.frequency.setValueAtTime(freq, t);
		osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
		const gain = ctx.createGain();
		gain.gain.setValueAtTime(volume, t);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		osc.connect(gain).connect(out ?? this.sfx);
		osc.start(t);
		osc.stop(t + dur + 0.02);
	}

	private noise(dur: number, volume: number, filterFreq: number, filterEnd = filterFreq, delay = 0, out?: AudioNode): void {
		const ctx = this.ctx;
		if (!ctx) return;
		const t = ctx.currentTime + delay;
		const src = ctx.createBufferSource();
		src.buffer = this.noiseBuffer;
		src.loop = true;
		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(filterFreq, t);
		filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t + dur);
		const gain = ctx.createGain();
		gain.gain.setValueAtTime(volume, t);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		src.connect(filter).connect(gain).connect(out ?? this.sfx);
		src.start(t, Math.random() * 0.5);
		src.stop(t + dur + 0.02);
	}

	hit(crit: boolean): void {
		this.tone(crit ? 1400 : 900, crit ? 2200 : 600, 0.06, 'square', 0.08);
	}

	enemyDie(big = false): void {
		this.noise(big ? 0.5 : 0.25, 0.35, 3000, 200);
		this.tone(big ? 300 : 520, 60, big ? 0.45 : 0.25, 'square', 0.12);
	}

	explosion(): void {
		this.noise(0.8, 0.6, 2400, 80);
		this.tone(140, 30, 0.6, 'sawtooth', 0.25);
	}

	playerHurt(): void {
		this.tone(220, 70, 0.22, 'sawtooth', 0.22);
		this.noise(0.12, 0.15, 1200, 300);
	}

	enemyShoot(): void {
		this.tone(700, 180, 0.18, 'sine', 0.12);
	}

	bossShoot(): void {
		this.tone(320, 90, 0.25, 'square', 0.1);
	}

	pickup(kind: 'health' | 'ammo' | 'grenade'): void {
		const base = kind === 'health' ? 660 : kind === 'ammo' ? 520 : 440;
		[0, 4, 7, 12].forEach((semi, i) => this.tone(base * Math.pow(2, semi / 12), base * Math.pow(2, semi / 12), 0.08, 'square', 0.1, i * 0.05));
	}

	empty(): void {
		this.tone(1800, 1500, 0.03, 'square', 0.06);
	}

	weaponSwitch(): void {
		this.tone(400, 800, 0.06, 'triangle', 0.1);
		this.tone(600, 1200, 0.05, 'triangle', 0.08, 0.06);
	}

	roundStart(): void {
		[0, 3, 7, 12].forEach((semi, i) => this.tone(330 * Math.pow(2, semi / 12), 330 * Math.pow(2, semi / 12), 0.14, 'square', 0.12, i * 0.12));
	}

	roundClear(): void {
		[0, 4, 7, 12, 16, 19, 24].forEach((semi, i) =>
			this.tone(392 * Math.pow(2, semi / 12), 392 * Math.pow(2, semi / 12), 0.12, 'square', 0.1, i * 0.07),
		);
	}

	bossRoar(): void {
		this.tone(90, 40, 2.2, 'sawtooth', 0.35);
		this.tone(95, 45, 2.2, 'square', 0.2);
		this.noise(2, 0.35, 900, 100);
	}

	slam(): void {
		this.noise(0.9, 0.7, 800, 40);
		this.tone(80, 25, 0.8, 'sine', 0.6);
	}

	fuse(): void {
		this.tone(1200, 2400, 0.5, 'square', 0.07);
	}

	whoosh(): void {
		this.noise(0.18, 0.25, 2500, 600);
	}

	meleeHit(): void {
		this.noise(0.12, 0.6, 1400, 120);
		this.tone(160, 60, 0.12, 'square', 0.25);
	}

	grenadeBounce(volume: number): void {
		this.tone(1800, 1300, 0.04, 'square', 0.05 * volume);
	}

	jumpPad(): void {
		this.tone(180, 900, 0.35, 'square', 0.14);
		this.tone(240, 1200, 0.3, 'triangle', 0.1, 0.03);
	}

	crateBreak(): void {
		this.noise(0.25, 0.45, 1800, 200);
		this.tone(220, 90, 0.15, 'square', 0.12);
	}

	select(): void {
		this.tone(880, 880, 0.05, 'square', 0.08);
	}

	gameOver(): void {
		[12, 7, 3, 0, -5].forEach((semi, i) => this.tone(220 * Math.pow(2, semi / 12), 220 * Math.pow(2, semi / 12) * 0.98, 0.3, 'square', 0.12, i * 0.22));
	}

	// ---------------------------------------------------------------- música

	private scheduleMusic(): void {
		const ctx = this.ctx;
		const track = this.track;
		if (!ctx || !track) return;
		const stepDur = 60 / track.bpm / 2;
		if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.02;
		while (this.nextStepTime < ctx.currentTime + 0.12) {
			this.playStep(track, this.step, this.nextStepTime - ctx.currentTime, stepDur);
			this.step++;
			this.nextStepTime += stepDur;
		}
	}

	private playStep(track: Track, step: number, delay: number, stepDur: number): void {
		const bar = Math.floor(step / 8) % track.roots.length;
		const s = step % 8;
		const root = track.roots[bar];
		const bassPattern = [0, 0, 12, 0, 0, 12, 0, 7];
		const bassNote = root - 12 + bassPattern[s];
		this.tone(midiToFreq(bassNote), midiToFreq(bassNote), stepDur * 0.9, track.bassWave, 0.5, delay, this.music);
		const lead = root + track.arp[(s + Math.floor(step / 32) * 2) % track.arp.length];
		this.tone(midiToFreq(lead), midiToFreq(lead), stepDur * 0.6, track.leadWave, 0.18, delay, this.music);
		if (track !== TRACKS.title) {
			if (s % 4 === 0) this.tone(150, 40, 0.12, 'sine', 0.9, delay, this.music);
			if (s % 2 === 1) this.noise(0.04, 0.25, 9000, 6000, delay, this.music);
			if (s === 4) this.noise(0.12, 0.35, 3000, 1500, delay, this.music);
		}
	}
}
