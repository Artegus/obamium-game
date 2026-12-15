import {
	Camera,
	Color,
	HalfFloatType,
	Mesh,
	NearestFilter,
	OrthographicCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	UnsignedByteType,
	WebGLRenderTarget,
	WebGLRenderer,
} from 'three';
import { RENDER_HEIGHT } from './config';

/**
 * Pipeline retro: la escena se dibuja en un render target de baja resolución
 * y una pasada final cuantiza el color con dithering ordenado (Bayer 4x4).
 * El canvas se escala por CSS con `image-rendering: pixelated`.
 */
export class RetroRenderer {
	readonly renderer: WebGLRenderer;
	private target: WebGLRenderTarget;
	private postScene = new Scene();
	private postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private postMaterial: ShaderMaterial;
	width = 0;
	height = 0;

	constructor(private readonly canvas: HTMLCanvasElement) {
		this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
		this.renderer.setPixelRatio(1);
		this.renderer.autoClear = false;
		// Algunas GPU móviles no pueden renderizar a half-float: entonces 8 bits (algo más de banding en sombras)
		const ext = this.renderer.extensions;
		const halfFloat = ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float');
		this.target = new WebGLRenderTarget(1, 1, {
			minFilter: NearestFilter,
			magFilter: NearestFilter,
			type: halfFloat ? HalfFloatType : UnsignedByteType,
			depthBuffer: true,
		});
		this.postMaterial = new ShaderMaterial({
			uniforms: {
				tDiffuse: { value: this.target.texture },
				levels: { value: 14 },
				flashColor: { value: new Color(1, 0, 0) },
				flashAmount: { value: 0 },
			},
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = vec4(position.xy, 0.0, 1.0);
				}
			`,
			fragmentShader: /* glsl */ `
				uniform sampler2D tDiffuse;
				uniform float levels;
				uniform vec3 flashColor;
				uniform float flashAmount;
				varying vec2 vUv;

				float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
				float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

				void main() {
					vec3 c = texture2D(tDiffuse, vUv).rgb;
					c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
					c = mix(c, flashColor, flashAmount);
					float edge = length(vUv - 0.5);
					c *= mix(1.0, 0.72, smoothstep(0.35, 0.75, edge));
					float d = bayer4(gl_FragCoord.xy) - 0.5;
					c = floor(c * levels + d + 0.5) / levels;
					gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
				}
			`,
			depthTest: false,
			depthWrite: false,
		});
		this.postScene.add(new Mesh(new PlaneGeometry(2, 2), this.postMaterial));
		this.resize();
	}

	resize(): void {
		const aspect = window.innerWidth / Math.max(1, window.innerHeight);
		this.height = RENDER_HEIGHT;
		this.width = Math.round(RENDER_HEIGHT * aspect);
		this.renderer.setSize(this.width, this.height, false);
		this.target.setSize(this.width, this.height);
		this.canvas.style.width = '100%';
		this.canvas.style.height = '100%';
	}

	setFlash(color: Color, amount: number): void {
		this.postMaterial.uniforms.flashColor.value.copy(color);
		this.postMaterial.uniforms.flashAmount.value = amount;
	}

	/** Dibuja la escena del mundo y después el arma (con depth limpio) sobre ella. */
	render(world: Scene, camera: Camera, overlay?: Scene, overlayCamera?: Camera): void {
		const r = this.renderer;
		r.setRenderTarget(this.target);
		r.setClearColor((world.background as Color) ?? 0x000000, 1);
		r.clear();
		r.render(world, camera);
		if (overlay && overlayCamera) {
			r.clearDepth();
			r.render(overlay, overlayCamera);
		}
		r.setRenderTarget(null);
		r.render(this.postScene, this.postCamera);
	}
}
