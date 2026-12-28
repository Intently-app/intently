/**
 * The film side: one renderer drawing to one canvas, in floating point, then depth of field, bloom,
 * grading, a little grain, and (when the visitor leaves for an app) that app's colour blooming out.
 */
import * as THREE from 'three';
import { C } from './color.ts';

export interface Look {
	/** Distance that is sharp, and how far around it stays so. */
	focus: number;
	range: number;
	/** 0 no depth of field … 1. */
	dof: number;
	bloom: number;
	/** Brightness from which things bloom. */
	threshold: number;
	vignette: number;
	/** How much of the picture `color` has taken, blooming from `from` (0 … 1 across and up). */
	fill?: { amount: number; color: readonly [number, number, number]; from: readonly [number, number] };
}

type Uniforms = Record<string, THREE.IUniform>;
const u = (value: unknown = null): THREE.IUniform => ({ value });
const FULL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader: string, uniforms: Uniforms) =>
	new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

/** How blurred a pixel is, from its depth. The sky (the far plane) always stays sharp. */
const BLUR = /* glsl */ `
uniform sampler2D tD; uniform float uN,uF,uFocus,uRange,uDof;
float coc(vec2 q){ float d=texture2D(tD,q).r; if(d>.99999) return 0.; float z=uN*uF/(uF-d*(uF-uN)); return uDof*smoothstep(0.,1.,(abs(z-uFocus)-uRange)/(uRange*3.2)); }`;
/** One invalid pixel must never reach the blurs, or it blacks out the whole picture. */
const OK = /* glsl */ `
vec3 ok(vec3 c){ return any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)))?vec3(.2):c; }`;

export class Film {
	readonly gl: THREE.WebGLRenderer;
	readonly main: THREE.WebGLRenderTarget;
	w = 0;
	h = 0;
	private half: THREE.WebGLRenderTarget[];
	private quarter: THREE.WebGLRenderTarget[];
	private depth: Uniforms;
	private pre: THREE.ShaderMaterial;
	private blur: THREE.ShaderMaterial;
	private bright: THREE.ShaderMaterial;
	private out: THREE.ShaderMaterial;
	private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
	private flat = new THREE.Scene();
	private flatCamera = new THREE.OrthographicCamera();

	/** `anyway`: also where it can only be drawn without graphics hardware (tests); a visitor there keeps the still pictures. */
	constructor(canvas: HTMLCanvasElement, anyway = false) {
		const gl = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !anyway }));
		gl.setPixelRatio(1);
		gl.toneMapping = THREE.NoToneMapping;
		gl.outputColorSpace = THREE.LinearSRGBColorSpace;
		gl.shadowMap.enabled = true;
		gl.shadowMap.type = THREE.VSMShadowMap;
		this.quad.frustumCulled = false;
		this.flat.add(this.quad);

		this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
		const small = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
		this.half = [small(), small()];
		this.quarter = [small(), small()];
		const z = (this.depth = { tD: u(this.main.depthTexture), uN: u(0.1), uF: u(100), uFocus: u(20), uRange: u(2), uDof: u(1) });
		this.pre = pass(`varying vec2 vUv; uniform sampler2D t; ${BLUR} ${OK} void main(){ float c=coc(vUv); gl_FragColor=vec4(min(ok(texture2D(t,vUv).rgb),vec3(6.))*(c+.002),c+.002); }`, { t: u(), ...z });
		this.blur = pass(
			'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-7;i<8;i++){ float g=exp(-float(i*i)/26.); s+=texture2D(t,vUv+d*float(i))*g; w+=g; } gl_FragColor=s/w; }',
			{ t: u(), d: u(new THREE.Vector2()) },
		);
		this.bright = pass(
			`varying vec2 vUv; uniform sampler2D t; uniform float th; ${OK} void main(){ vec3 c=min(ok(texture2D(t,vUv).rgb),vec3(12.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th,th+.7,l),1.); }`,
			{ t: u(), th: u(1) },
		);
		this.out = pass(
			/* glsl */ `varying vec2 vUv; uniform sampler2D t,tB,tG; uniform float uBloom,uTime,uVig,uAsp; uniform vec4 uFill; uniform vec2 uFrom; ${BLUR} ${OK}
			vec3 neutral(vec3 c){ const float s=.8-.04, d=.15; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float e=1.-s; float n=1.-e*e/(p+e-s); c*=n/p; float g=1.-1./(d*(p-n)+1.); return mix(c,vec3(n),g); }
			float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
			void main(){
				vec3 c=ok(texture2D(t,vUv).rgb); vec4 b=texture2D(tB,vUv); vec2 px=1.25/vec2(textureSize(t,0));
				float k=min(coc(vUv),min(min(coc(vUv+vec2(px.x,0.)),coc(vUv-vec2(px.x,0.))),min(coc(vUv+vec2(0.,px.y)),coc(vUv-vec2(0.,px.y)))));
				c=mix(c,b.rgb/max(b.a,.002),smoothstep(.02,.45,k)); c+=texture2D(tG,vUv).rgb*uBloom;
				c=neutral(max(c,0.)); float l=dot(c,vec3(.21,.72,.07)); c=mix(vec3(l),c,1.06);
				vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.25,.95,length(q*vec2(1.05,1.)));
				c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
				if(uFill.a>0.){ float r=length((vUv-uFrom)*vec2(uAsp,1.)), R=uFill.a*(length(vec2(uAsp,1.))+.5); c=mix(c,uFill.rgb,max(smoothstep(R,R-.5,r),smoothstep(.75,1.,uFill.a))); }
				c+=(h(gl_FragCoord.xy+fract(uTime)*97.)-.5)*.016; gl_FragColor=vec4(c,1.);
			}`,
			{ t: u(this.main.texture), tB: u(), tG: u(), uBloom: u(0.5), uTime: u(0), uVig: u(0.3), uAsp: u(1), uFill: u(new THREE.Vector4()), uFrom: u(new THREE.Vector2()), ...z },
		);
	}

	size(w: number, h: number): void {
		this.w = w;
		this.h = h;
		this.gl.setSize(w, h, false);
		this.main.setSize(w, h);
		for (const t of this.half) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
		for (const t of this.quarter) t.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
	}

	private go(material: THREE.Material, to: THREE.WebGLRenderTarget | null): void {
		this.quad.material = material;
		this.gl.setRenderTarget(to);
		this.gl.render(this.flat, this.flatCamera);
	}

	private soften([a, b]: THREE.WebGLRenderTarget[], x: (pass: number) => number, y: (pass: number) => number): void {
		const { t, d } = this.blur.uniforms;
		for (let i = 0; i < 2; i++) {
			t.value = a.texture;
			d.value.set(x(i), 0);
			this.go(this.blur, b);
			t.value = b.texture;
			d.value.set(0, y(i));
			this.go(this.blur, a);
		}
	}

	render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, look: Look, time: number): void {
		const z = this.depth;
		z.uN.value = camera.near;
		z.uF.value = camera.far;
		z.uFocus.value = look.focus;
		z.uRange.value = look.range;
		z.uDof.value = look.dof;
		this.gl.setRenderTarget(this.main);
		this.gl.render(scene, camera);

		if (look.dof > 0.01) {
			const k = (1.1 * this.h) / 1000;
			this.pre.uniforms.t.value = this.main.texture;
			this.go(this.pre, this.half[0]);
			this.soften(this.half, (i) => ((1 + i * 0.6) * k) / this.half[0].width, (i) => ((1 + i * 0.6) * k) / this.half[0].height);
		}
		this.bright.uniforms.t.value = this.main.texture;
		this.bright.uniforms.th.value = look.threshold;
		this.go(this.bright, this.quarter[0]);
		this.soften(this.quarter, (i) => (1.4 + i * 1.6) / this.quarter[0].width, (i) => (1.4 + i * 1.6) / this.quarter[0].height);

		const o = this.out.uniforms;
		o.tB.value = this.half[0].texture;
		o.tG.value = this.quarter[0].texture;
		o.uTime.value = time;
		o.uBloom.value = look.bloom;
		o.uVig.value = look.vignette;
		o.uAsp.value = this.w / this.h;
		if (look.fill) {
			o.uFill.value.set(...look.fill.color, look.fill.amount);
			o.uFrom.value.set(...look.fill.from);
		} else o.uFill.value.w = 0;
		this.go(this.out, null);
	}

	/** Light from around: the sky, the ground and three big soft lamps, for reflections. */
	environment(sky: readonly [string, string, string], ground: string, lamp = 4): THREE.Texture {
		const calm = (hex: string) => {
			const c = C(hex);
			const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
			return c.lerp(new THREE.Color(l, l * 1.02, l * 1.08), 0.5);
		};
		const s = new THREE.Scene();
		s.add(
			new THREE.Mesh(
				new THREE.SphereGeometry(30, 32, 24),
				new THREE.ShaderMaterial({
					side: THREE.BackSide,
					uniforms: { a: u(calm(sky[0])), b: u(calm(sky[1])), c: u(calm(sky[2])), g: u(calm(ground)) },
					vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
					fragmentShader:
						'varying vec3 d; uniform vec3 a,b,c,g; void main(){ float y=normalize(d).y; vec3 k=y>0.?mix(mix(c,b,smoothstep(0.,.35,y)),a,smoothstep(.3,.95,y)):mix(c,g,smoothstep(0.,-.18,y)); gl_FragColor=vec4(k,1.); }',
				}),
			),
		);
		const box = (w: number, h: number, at: [number, number, number], strength: number) => {
			const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C('#fff').multiplyScalar(strength), side: THREE.DoubleSide }));
			p.position.set(...at);
			p.lookAt(0, 0, 0);
			s.add(p);
		};
		box(9, 5, [-7, 11, 8], lamp);
		box(3, 11, [14, 5, 3], lamp * 0.5);
		box(3, 9, [-14, 5, -7], lamp * 0.55);
		const pmrem = new THREE.PMREMGenerator(this.gl);
		const t = pmrem.fromScene(s, 0.02).texture;
		pmrem.dispose();
		return t;
	}

	dispose(): void {
		for (const t of [this.main, ...this.half, ...this.quarter]) t.dispose();
		this.gl.dispose();
	}
}
