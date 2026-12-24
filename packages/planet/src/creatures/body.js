// The creatures' bodies. An Actor holds feelings, springs and touch; a SoftBody bends a sculpted mesh.
import * as THREE from 'three';
import { BAND } from './logo.js';
import { C } from '../color.ts';
import { clamp, ss, mix } from '../math.ts';
import { stride } from './moves.js';
import { FEEL, FACE_KEYS, FACE_GLSL, faceUniforms, Eye } from './face.js';

export const HEAD = new THREE.Vector3(0.509, 3.251, 0),
	HR = 0.272;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Every value a creature can move. All of them at rest = the logo. */
export const REST = {
	sq: 1,
	leanX: 0,
	leanZ: 0,
	twist: 0,
	breath: 0,
	wob: 0,
	puff: 0,
	jaw: 0,
	wake: 0,
	armL: 0,
	armLf: 0,
	armR: 0,
	armRf: 0,
	strL: 0,
	strR: 0,
	curl: 0,
	sw0: 0,
	sw1: 0,
	sw2: 0,
	sw3: 0,
	up0: 0,
	up1: 0,
	up2: 0,
	up3: 0,
	stepL: 0,
	stepR: 0,
	bulge: 0,
	x: 0,
	y: 0,
	z: 0,
	yaw: 0,
	pitch: 0,
	roll: 0,
	hx: 0,
	hy: 0,
	hz: 0,
	hs: 1,
	hyaw: 0,
	hpitch: 0,
	hroll: 0,
	eye: 1,
	glow: 0,
	ear: 0,
	tongue: 0,
	g: 1,
};
const KEYS = Object.keys(REST),
	RIGID = { y: 1, bulge: 1 };

export class Actor {
	constructor(spec) {
		this.spec = spec;
		this.root = new THREE.Group();
		this.t = 3;
		this.val = { ...REST };
		this.vel = Object.fromEntries(KEYS.map((k) => [k, 0]));
		this.target = { ...REST };
		this.handles = [0, 1, 2].map(() => ({ c: V3(), r: 0.25, d: V3(), v: V3(), to: V3(), held: false }));
		this.nh = 0;
		this.look = { x: 0, y: 0, near: 0 };
		this.face = { ...FEEL.neutral };
		this.f = 'neutral';
		this.gaze = { x: 0, y: 0 };
		this.gazeTo = { x: 0, y: 0 };
		this.gazeAt = 1;
		this.blink = 0;
		this.blinkAt = 2;
		this.mood = { joy: 0.15, calm: 0.5 };
		this.pokes = [];
		this.action = null;
		this.mem = {};
		this.headPos = HEAD.clone();
		this.bulgeC = V3(0, 1.9, 0);
		this.wobPh = 0;
		this.fall = null;
		this.wakeUp = 0;
		this.fx = {};
		this.eyes = [];
		this.sunV = V3(0, 1, 0);
	}
	play(name) {
		const f = this.spec.moves[name];
		this.action = f ? { name, t: 0, f } : null;
		this.mem = {};
		this.g = null;
		this.fx = {};
		if (f) this.wakeUp = 2.5;
	}
	kick(o) {
		for (const k in o) this.vel[k] += o[k];
	}
	once(key, at, f) {
		if (this.action && this.action.t >= at && !this.mem[key]) {
			this.mem[key] = 1;
			f();
		}
	}
	feel(joy) {
		this.mood.joy = clamp(this.mood.joy + joy, -1, 1);
	}

	// ------------------------------------------------------------ touch
	poke(rest, normal, k = 0.3) {
		const h = this.handles[(this.nh = (this.nh + 1) % 3)];
		h.c.copy(rest);
		h.r = 0.2;
		h.held = false;
		h.to.set(0, 0, 0);
		h.d.copy(normal).multiplyScalar(-k * 0.25);
		h.v.copy(normal).multiplyScalar(-k * 26);
		const now = this.t;
		this.pokes = this.pokes.filter((t) => now - t < 3);
		this.pokes.push(now);
		this.feel(this.pokes.length > 3 ? -0.3 : 0.02);
		this.play(this.pokes.length > 3 ? (this.spec.tickled ?? 'fedup') : 'poke');
	}
	grab(rest, normal) {
		const h = this.handles[(this.nh = (this.nh + 1) % 3)];
		h.c.copy(rest);
		h.r = 0.3;
		h.held = true;
		h.base = normal.clone().multiplyScalar(-0.16);
		h.to.copy(h.base);
		this.wakeUp = 3;
		return h;
	}
	/** Let go after a hard pull: it flies off the other way, lands and hops home. */
	fling(vx, vy) {
		this.fall = { x: this.val.x, vx: clamp(vx, -7, 7), vy: clamp(vy, 2.2, 6.5), y: Math.max(0.02, this.val.y), n: 0 };
		this.play('flung');
		this.feel(0.08);
	}
	stroke(dt) {
		this.stroked = 0.35;
		this.feel(dt * 0.3);
		this.wakeUp = 2;
	}

	update(dt) {
		dt = Math.min(dt, 0.05);
		this.t += dt;
		const T = this.target,
			s = this.spec,
			t = this.t;
		Object.assign(T, REST);
		this.f = 'neutral';
		this.g = null;
		this.sayF = null;
		const m = this.mood;
		m.joy += (0.15 - m.joy) * dt * 0.04;
		this.wakeUp = Math.max(0, this.wakeUp - dt);
		this.stroked = Math.max(0, (this.stroked ?? 0) - dt);
		const near = this.look.near * (this.still ? 0 : 1);
		T.wake = near || this.wakeUp > 0 || this.action ? 1 : 0;
		s.idle(this, T, this.still && !this.action ? 0 : t);
		if (!this.action) {
			this.f = m.joy > 0.55 ? 'happy' : m.joy < -0.6 ? 'grumpy' : m.joy < -0.25 ? 'sad' : near ? 'curious' : 'neutral';
			if (near && m.joy > 0.3) this.f = 'happy';
			if ((this.rest ?? 0) > 0.5) this.f = 'sleepy';
		}
		if (this.stroked > 0 && !this.action) {
			this.f = m.joy > 0.7 ? 'joy' : 'proud';
			s.purr?.(this, T, t);
			T.leanX += this.look.x * 0.16;
			T.hroll += -0.22 * this.look.x;
			T.breath += 0.5 * Math.sin(t * 5);
			T.sq *= 0.97;
			this.eyesShut = 0.75;
		} else this.eyesShut = 0;
		if (this.action) {
			this.action.t += dt;
			if (this.action.f(this, T, this.action.t) === false) {
				this.action = null;
				this.mem = {};
				this.fx = {};
			}
		}
		if (this.fall) {
			const F = this.fall;
			F.vy -= 15 * dt;
			F.y += F.vy * dt;
			F.x += F.vx * dt;
			if (F.y <= 0) {
				F.y = 0;
				this.thud = Math.abs(F.vy) * 0.16;
				this.kick({ sq: -Math.abs(F.vy) * 1.2 });
				F.n++;
				if (F.n > 5 || (Math.abs(F.x) < 0.12 && F.n > 1)) {
					this.fall = null;
				} else {
					F.vy = F.n === 1 ? 2.4 : 2.9;
					F.vx = -F.x * (F.n === 1 ? 0.5 : 2.1);
				}
			}
			if (this.fall) {
				T.x = F.x;
				T.y = F.y;
				this.val.x = F.x;
				T.roll = -F.vx * 0.05;
				T.sq *= 1 + Math.min(0.16, Math.abs(F.vy) * 0.03);
			}
		}
		if (this.run > 0.01) stride(T, this.run, this.pace ?? 0);
		if (s.awake && !this.asLogo) {
			const w = T.wake,
				A = s.awake;
			for (const k in A)
				if (k === 'hs' || k === 'eye' || k === 'sq') T[k] *= mix(1, A[k], w);
				else T[k] += A[k] * w;
		}
		if (this.asLogo) {
			Object.assign(T, REST);
			T.glow = s.restGlow ?? 0;
			this.f = 'neutral';
			this.g = [0, 0];
		}

		// the face: feelings melt into each other, eyes jump
		const F = FEEL[s.faceMap?.[this.f] ?? this.f] ?? FEEL.neutral,
			fk = 1 - Math.exp(-(this.f === 'surprised' ? 26 : 11) * dt);
		for (const k of FACE_KEYS) this.face[k] += (F[k] - this.face[k]) * fk;
		if (this.eyesShut) this.face.up += (0 - this.face.up) * fk * this.eyesShut;
		this.gazeAt -= dt;
		if (this.gazeAt < 0) {
			this.gazeAt = 0.7 + Math.random() * 2.2;
			this.gazeTo = { x: (Math.random() - 0.5) * 1.1, y: (Math.random() - 0.45) * 0.7 };
		}
		const G = this.g ? { x: this.g[0], y: this.g[1] } : near ? this.look : this.gazeTo,
			gk = 1 - Math.exp(-24 * dt);
		this.gaze.x += (G.x - this.gaze.x) * gk;
		this.gaze.y += (G.y - this.gaze.y) * gk;
		if (!this.still && this.f !== 'surprised') {
			this.blinkAt -= dt;
			if (this.blinkAt < 0) {
				this.blinkAt = Math.random() < 0.2 ? 0.22 : 1.6 + Math.random() * 3.4;
				this.blinkT = 0.16;
			}
		}
		this.blinkT = Math.max(0, (this.blinkT ?? 0) - dt);
		this.blink = this.blinkT > 0 ? Math.sin(Math.min(1, this.blinkT / 0.16) * Math.PI) ** 0.6 : 0;

		const n = Math.max(1, Math.ceil(dt * 120)),
			h = dt / n;
		for (let i = 0; i < n; i++) {
			for (const k of KEYS) {
				if (RIGID[k] && !this.asLogo) {
					this.val[k] = T[k];
					continue;
				}
				const isH = k[0] === 'h' || k === 'eye',
					f =
						k === 'g'
							? (s.gF ?? 1.4)
							: k === 'wake'
								? 2
								: isH
									? (s.headF ?? s.feel.f * 1.1)
									: k[0] === 'a' || (k[0] === 's' && k[1] === 't')
										? s.feel.f * 0.85
										: s.feel.f,
					z0 = isH ? (s.headZ ?? s.feel.z) : k === 'g' ? 0.8 : s.feel.z,
					z = this.asLogo ? Math.max(0.8, z0) : z0,
					w = f * 6.283;
				this.vel[k] += (w * w * (T[k] - this.val[k]) - 2 * z * w * this.vel[k]) * h;
				this.val[k] += this.vel[k] * h;
			}
			this.val.sq = clamp(this.val.sq, 0.3, 1.75);
			this.val.hs = Math.max(0.01, this.val.hs);
			this.val.eye = clamp(this.val.eye, 0.2, 2.4);
			for (const q of this.handles) {
				const w = (q.held ? 7 : s.feel.f * 1.7) * 6.283,
					z = q.held ? 0.8 : s.feel.z * 0.8;
				q.v
					.addScaledVector(q.to, w * w * h)
					.addScaledVector(q.d, -w * w * h)
					.multiplyScalar(Math.exp(-2 * z * w * h));
				q.d.addScaledVector(q.v, h);
			}
		}
		this.wobPh -= dt * 9;
		this.apply(dt);
	}
	/** Where the head wants to be, and how it turns to keep its face toward you. */
	setHead(goal, dt) {
		const v = this.val,
			k = this.asLogo ? 14 : (this.spec.headLag ?? 9);
		if (dt) this.headPos.lerp(goal, 1 - Math.exp(-k * dt));
		else this.headPos.copy(goal);
		const y = -(this.viewYaw ?? 0) - v.yaw,
			f = this.asLogo ? 0 : clamp(Math.atan2(Math.sin(y), Math.cos(y)), -1.3, 1.3) * (this.spec.faces ?? 0);
		this.turn = mix(this.turn ?? f, f, dt ? 1 - Math.exp(-6 * dt) : 1);
		this.head.position.copy(this.headPos);
		this.head.rotation.set(v.hpitch, v.hyaw + this.turn, v.hroll, 'YXZ');
		const q = clamp(1 + (v.sq - 1) * 0.5, 0.6, 1.4),
			r = 1 / Math.sqrt(q);
		this.head.scale.set(v.hs * r, v.hs * q, v.hs * r);
	}
	/** Eyes, mouth and blush for whoever wears a face. */
	setFace(U, scale = 1) {
		const f = this.face,
			L = this.asLogo ? 0 : 1;
		for (const e of this.eyes) {
			e.set(f, this.gaze, this.blink, clamp(this.val.wake * 1.3) * L);
			e.u.uSunV.value.copy(this.sunV);
			if (this.amb) e.u.uAmb.value.copy(this.amb);
		}
		if (U) {
			U.uMouth.value.set(f.mw * scale, Math.max(0, f.mo + (this.fx.mouth ?? 0)), f.mc, 0);
			U.uTongue.value = f.tong;
			U.uBlushAt.value.w = clamp(f.bl);
		}
	}
}

// ------------------------------------------------------------------------------------------------ a sculpted, bendable body
export const DEFORM = /* glsl */ `
uniform vec4 uArm, uSw, uUp, uBody, uMisc, uStr; uniform vec2 uStep; uniform vec4 uBul; uniform vec4 uHc[3]; uniform vec3 uHd[3];
vec2 rot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(c*v.x-s*v.y, s*v.x+c*v.y); }
vec3 deform(vec3 p){
  for(int i=0;i<3;i++){ vec3 d=p-uHc[i].xyz; p+=uHd[i]*exp(-dot(d,d)/uHc[i].w); }
  { vec3 d=p-uBul.xyz; p+=d*uBul.w*exp(-dot(d,d)/.35); }
  float x0=p.x, y0=p.y;
  p.y+=uMisc.w*exp(-(x0+.05)*(x0+.05)*2.2)*smoothstep(.9,1.7,y0)*(1.-smoothstep(2.2,2.7,y0));
  float wl=1.-smoothstep(.35,1.6,y0), left=1.-smoothstep(-.2,.2,x0), fr=smoothstep(-.14,.14,p.z);
  float sw=mix(mix(uSw.w,uSw.y,fr),mix(uSw.z,uSw.x,fr),left), up=mix(mix(uUp.w,uUp.y,fr),mix(uUp.z,uUp.x,fr),left);
  vec2 hip=mix(vec2(1.15,1.5),vec2(-1.15,1.5),left);
  p.xy=hip+rot(p.xy-hip,sw*wl); p.yz=vec2(1.5,0.)+rot(p.yz-vec2(1.5,0.),mix(uStep.y,uStep.x,left)*wl); p.y+=up*wl;
  float wL=smoothstep(1.85,3.05,y0)*(1.-smoothstep(.1,.5,x0));
  vec2 sh=vec2(-1.1,1.95); p.xy=sh+rot(p.xy-sh,(uArm.x+uStr.z*wL)*wL)*(1.+uStr.x*wL); p.yz=vec2(1.95,0.)+rot(p.yz-vec2(1.95,0.),uArm.y*wL);
  float wR=smoothstep(1.6,2.45,y0)*smoothstep(.5,1.,x0);
  sh=vec2(1.42,1.6); p.xy=sh+rot(p.xy-sh,uArm.z*wR)*(1.+uStr.y*wR); p.yz=vec2(1.6,0.)+rot(p.yz-vec2(1.6,0.),uArm.w*wR);
  float h=clamp(p.y/3.2,0.,1.2), k=1.+(1./sqrt(uBody.x)-1.)*(1.4-.75*h);
  float b=1.+uMisc.x*.05*exp(-(p.y-1.6)*(p.y-1.6)*.7);
  p.xz*=k*b; p.y*=uBody.x*(1.+uMisc.x*.012);
  p.xz=rot(p.xz,uBody.w*h);
  p.x+=uBody.y*h*h*1.6+uMisc.y*sin(uMisc.z+h*4.5)*h; p.z+=uBody.z*h*h*1.6; p.y-=(uBody.y*uBody.y+uBody.z*uBody.z)*h*.35;
  return p;
}`;
export const NOISE = /* glsl */ `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return n3(p)*.55+n3(p*2.1+3.)*.28+n3(p*4.3+7.)*.17; }
vec3 bump(vec3 n, vec3 q, float amt){ float e=.03, a=fbm(q); vec3 g=vec3(fbm(q+vec3(e,0,0))-a,fbm(q+vec3(0,e,0))-a,fbm(q+vec3(0,0,e))-a)/e; return normalize(n-(viewMatrix*vec4(g,0.)).xyz*amt); }
vec2 hair(vec3 p){ vec3 i=floor(p-.5); float d=9.,id=0.; for(int k=0;k<8;k++){ vec3 g=i+vec3(k&1,(k>>1)&1,k>>2); float r=h31(g); vec3 e=p-g-.5-(vec3(r,fract(r*17.3),fract(r*43.7))-.5)*.8; float q=dot(e,e); if(q<d){d=q;id=fract(r*91.7);} } return vec2(sqrt(d),id); }
vec2 strand(vec3 p){ vec3 i=floor(p); float d=9.,id=0.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=i+vec3(x,y,z); vec3 c=g+vec3(h31(g),h31(g+7.),h31(g+13.)); float e=distance(p,c); if(e<d){d=e;id=h31(g+3.);} } return vec2(d,id); }`;

const _r = (o, i, j, ci, cj, a, s1 = 1) => {
	const c = Math.cos(a),
		s = Math.sin(a),
		u = o[i] - ci,
		v = o[j] - cj;
	o[i] = ci + (c * u - s * v) * s1;
	o[j] = cj + (s * u + c * v) * s1;
};
const SHELLS = 18;

export class SoftBody extends Actor {
	constructor(spec, geo, env) {
		super(spec);
		this.geo = geo;
		const v4 = () => ({ value: new THREE.Vector4() });
		this.U = {
			uArm: v4(),
			uSw: v4(),
			uUp: v4(),
			uBody: { value: new THREE.Vector4(1, 0, 0, 0) },
			uMisc: v4(),
			uStr: v4(),
			uStep: { value: new THREE.Vector2() },
			uBul: v4(),
			uHc: { value: this.handles.map(() => new THREE.Vector4(0, 0, 0, 1)) },
			uHd: { value: this.handles.map(() => V3()) },
			uMask: { value: maskTexture() },
			uLightC: { value: C(spec.light ?? '#03a9f4') },
			uDarkC: { value: C(spec.dark ?? '#1784ea') },
			uHead: { value: V3() },
			uGlow: { value: 0 },
			uFur0: { value: spec.fur ?? 0 },
			uLay: { value: 1 },
			uSoft: { value: spec.soft ?? 0.1 },
			uTime: { value: 0 },
			uShells: { value: SHELLS },
			uMark: { value: 1 },
			uDense: { value: 34 },
			uPuff: { value: 0 },
			uSunV: { value: this.sunV },
			uSunC: { value: C('#fff') },
			uSss: { value: spec.sss ?? 0.4 },
			uSssC: { value: C(spec.sssC ?? '#5fd0ff') },
			uGust: { value: V3() },
			uWake: { value: 0 },
			uAlive: { value: 0 },
			uEyeL: { value: new THREE.Vector4() },
			...faceUniforms(),
		};
		const u = this.U,
			S = spec;
		if (S.mouthAt) u.uMouthAt.value.set(...S.mouthAt, 0);
		if (S.blushAt) u.uBlushAt.value.set(...S.blushAt, 0.4);
		if (S.blushC) u.uBlushC.value.set(S.blushC);
		u.uFaceC = { value: new THREE.Vector4(...(S.faceAt ?? [0, 2, 1, 0])) };
		this.body = new THREE.Mesh(geo, this.wire(S.skin(env), S.fur ? 'under' : 'body'));
		this.body.castShadow = true;
		this.body.receiveShadow = !S.noSelfShadow;
		this.body.frustumCulled = false;
		this.body.customDepthMaterial = this.depth();
		this.root.add(this.body);
		this.head = new THREE.Group();
		this.root.add(this.head);
		const hg = new THREE.SphereGeometry(HR, 64, 48),
			one = (n) => new THREE.BufferAttribute(new Float32Array(hg.attributes.position.count).fill(n), 1);
		hg.setAttribute('ao', one(1));
		hg.setAttribute('th', one(0.55));
		this.ball = new THREE.Mesh(hg, S.headSkin ? S.headSkin(env, this) : this.wire(S.skin(env, true), S.fur ? 'headunder' : 'head'));
		this.ball.castShadow = true;
		this.ball.receiveShadow = !S.noSelfShadow;
		this.head.add(this.ball);
		if (S.fur) {
			this.root.add((this.furBody = this.shells(geo, 'fur', env)));
			this.head.add((this.furHead = this.shells(hg, 'headfur', env)));
			this.ball.scale.setScalar(0.8);
		}
		if (S.headEyes) {
			const E = S.headEyes,
				lid = S.skin(env, true);
			lid.color.set(S.lid ?? '#2196f3');
			this.eyes = [-1, 1].map((s) => {
				const e = new Eye(E.r * HR, E, lid, s),
					g = new THREE.Group();
				g.rotation.set(-(E.pitch ?? 0), s * E.yaw, 0, 'YXZ');
				e.g.position.z = HR * (E.out ?? 0.86);
				g.add(e.g);
				this.head.add(g);
				return e;
			});
		}
		this.pins = [];
		S.build?.(this, env);
		this.root.traverse((o) => {
			if (o.isMesh && o.castShadow !== false && !o.userData.quiet) o.castShadow = o !== this.furBody && o !== this.furHead;
		});
	}

	wire(m, kind) {
		const S = this.spec,
			U = this.U,
			head = kind.startsWith('head'),
			fur = kind === 'fur' || kind === 'headfur',
			under = kind.endsWith('under');
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, U);
			if (head) {
				s.uniforms.uMark = { value: 0 };
				s.uniforms.uLightC = { value: C(S.headC ?? '#2196f3') };
				if (S.fur) {
					s.uniforms.uFur0 = { value: 0.062 };
					s.uniforms.uDense = { value: 40 };
				}
			}
			const D = head ? (e) => e : (e) => `deform(${e})`;
			s.vertexShader = s.vertexShader
				.replace(
					'#include <common>',
					`#include <common>\n${DEFORM}\nuniform float uFur0,uShells,uPuff,uLay; uniform vec3 uGust; attribute float ao,th; varying vec3 vRest,vWorldD; varying float vSh,vAo,vTh;`,
				)
				.replace(
					'#include <beginnormal_vertex>',
					`vRest=position; vAo=ao; vTh=th; vSh=${fur ? '(uShells-float(gl_InstanceID))/uShells' : '0.'};
          float uFur=uFur0*uLay; vec3 P0=position+normal*(${head ? '0.' : 'uPuff'}${fur ? '+(vSh-1.)*uFur' : under ? '-uFur' : ''});
          ${fur ? 'P0+=(vec3(0.,-.42,0.)+uGust)*vSh*vSh*uFur; P0+=vec3(sin(position.y*9.+position.z*7.),cos(position.x*8.),sin(position.x*7.+position.y*5.))*vSh*vSh*uFur*.35;' : ''}
          vec3 T=normalize(abs(normal.y)<.9?cross(normal,vec3(0.,1.,0.)):cross(normal,vec3(1.,0.,0.))), B=cross(normal,T);
          vec3 D0=${D('P0')}, D1=${D('P0+T*.012')}, D2=${D('P0+B*.012')};
          vec3 objectNormal=${head ? 'normal' : 'normalize(cross(D1-D0,D2-D0)); if(dot(cross(T,B),normal)<0.) objectNormal=-objectNormal'};
          #ifdef USE_TANGENT
          vec3 objectTangent=T;
          #endif`,
				)
				.replace('#include <begin_vertex>', 'vec3 transformed=D0; vWorldD=D0;');
			if (fur)
				s.vertexShader = s.vertexShader
					.replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.); gl_Position=projectionMatrix*mvPosition;')
					.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*objectNormal;')
					.replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*vec4(transformed,1.);');
			const paint =
				S.paintBody && !head
					? 'diffuseColor.rgb=paintFace(diffuseColor.rgb,vec2((vRest.x-uFaceC.x)*uFaceC.w,vRest.y-uFaceC.y)/uFaceC.z,' + S.paintBody + ');'
					: head && S.headEyes
						? `{ vec3 d=normalize(vRest); diffuseColor.rgb=paintFace(diffuseColor.rgb,d.xy*2./(1.+max(d.z,0.)),smoothstep(.02,.2,d.z)); }`
						: '';
			s.fragmentShader = s.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>\nuniform sampler2D uMask; uniform vec3 uLightC,uDarkC,uHead,uSunV,uSunC,uSssC; uniform vec4 uFaceC,uEyeL; uniform float uGlow,uSoft,uTime,uMark,uDense,uSss,uWake,uAlive; varying vec3 vRest,vWorldD; varying float vSh,vAo,vTh;\n${NOISE}\n${FACE_GLSL}`,
				)
				.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
          float bm=texture2D(uMask,vec2((vRest.x*100.+200.)/400.,1.-(376.-vRest.y*100.)/400.)).r; float fw=fwidth(bm)+.03; bm=smoothstep(.5-fw,.5+fw,bm)*uMark; diffuseColor.rgb=mix(uLightC,uDarkC,bm);
          ${fur ? 'vec3 fq=vRest*uDense; vec2 st=hair(fq); float len=mix(1.,.55+.45*st.y,uAlive); if(vSh>len||st.x>mix(1.3,.80,uAlive)*(1.-.68*uAlive*vSh/len)) discard; diffuseColor.rgb*=mix(.42,1.28,smoothstep(0.,.9,vSh))*(.86+.28*st.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.80,1.),.28*vSh*vSh*st.y);' : under ? 'diffuseColor.rgb*=.4;' : ''}
          ${S.color && !head ? S.color : ''} ${S.headColor && head ? S.headColor : ''} ${under && S.fur && !head ? '' : paint}`,
				)
				.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${S.rough ?? ''}`)
				.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${!fur && S.bump ? S.bump : ''}`)
				.replace(
					'#include <aomap_fragment>',
					'{ float o=mix(1.,vAo,.9); vec3 mb=mix(vec3(o),vec3(1.),diffuseColor.rgb*(1.-o)*.55); reflectedLight.indirectDiffuse*=mb; reflectedLight.indirectSpecular*=o; reflectedLight.directDiffuse*=mix(vec3(1.),mb,.35); }',
				)
				.replace(
					'#include <emissivemap_fragment>',
					`#include <emissivemap_fragment>
          { vec3 N=normalize(normal), V=normalize(vViewPosition); float nv=clamp(dot(N,V),0.,1.); totalEmissiveRadiance+=diffuseColor.rgb*uSoft*(.35+.65*pow(1.-nv,2.2));
            float thin=exp(-vTh*2.6), bk=max(0.,dot(-N,uSunV))*.55+pow(max(dot(-V,uSunV),0.),3.)*1.3+pow(1.-nv,3.)*max(0.,.4+dot(-V,uSunV))*.5; totalEmissiveRadiance+=mix(diffuseColor.rgb,uSssC,.55)*uSunC*bk*(thin+.12)*uSss; ${S.emissive ?? ''} }`,
				)
				.replace(
					'#include <opaque_fragment>',
					`#include <opaque_fragment>
          if(any(equal(floatBitsToUint(gl_FragColor.rgb)&0x7f800000u,uvec3(0x7f800000u)))) gl_FragColor.rgb=vec3(.02,.30,.75);`,
				);
		};
		m.customProgramCacheKey = () => S.id + kind;
		return m;
	}
	depth() {
		const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, this.U);
			s.vertexShader = s.vertexShader
				.replace('#include <common>', `#include <common>\n${DEFORM}\nuniform float uPuff;`)
				.replace('#include <begin_vertex>', 'vec3 transformed=deform(position+normal*uPuff);');
		};
		m.customProgramCacheKey = () => 'depth2';
		return m;
	}
	shells(geo, kind, env) {
		const g = new THREE.InstancedBufferGeometry();
		g.index = geo.index;
		g.attributes = geo.attributes;
		g.instanceCount = SHELLS;
		const o = new THREE.Mesh(g, this.wire(this.spec.skin(env, true, true), kind));
		o.frustumCulled = false;
		o.userData.quiet = 1;
		o.castShadow = false;
		o.receiveShadow = true;
		return o;
	}

	/** The same bend on the CPU, to seat eyes and ears and to know what a finger touches. */
	deform(p, out = V3()) {
		const v = this.val,
			o = [p.x, p.y, p.z];
		for (const h of this.handles) {
			const e = Math.exp(-((o[0] - h.c.x) ** 2 + (o[1] - h.c.y) ** 2 + (o[2] - h.c.z) ** 2) / h.r);
			o[0] += h.d.x * e;
			o[1] += h.d.y * e;
			o[2] += h.d.z * e;
		}
		{
			const c = this.bulgeC,
				dx = o[0] - c.x,
				dy = o[1] - c.y,
				dz = o[2] - c.z,
				e = v.bulge * Math.exp(-(dx * dx + dy * dy + dz * dz) / 0.35);
			o[0] += dx * e;
			o[1] += dy * e;
			o[2] += dz * e;
		}
		const x0 = o[0],
			y0 = o[1];
		o[1] += v.jaw * Math.exp(-((x0 + 0.05) ** 2) * 2.2) * ss(0.9, 1.7, y0) * (1 - ss(2.2, 2.7, y0));
		const wl = 1 - ss(0.35, 1.6, y0),
			left = 1 - ss(-0.2, 0.2, x0),
			fr = ss(-0.14, 0.14, o[2]),
			pick = (a, b, c, d) => mix(mix(d, b, fr), mix(c, a, fr), left);
		_r(o, 0, 1, mix(1.15, -1.15, left), 1.5, pick(v.sw0, v.sw1, v.sw2, v.sw3) * wl);
		_r(o, 1, 2, 1.5, 0, mix(v.stepR, v.stepL, left) * wl);
		o[1] += pick(v.up0, v.up1, v.up2, v.up3) * wl;
		const wL = ss(1.85, 3.05, y0) * (1 - ss(0.1, 0.5, x0));
		_r(o, 0, 1, -1.1, 1.95, (v.armL + v.curl * wL) * wL, 1 + v.strL * wL);
		_r(o, 1, 2, 1.95, 0, v.armLf * wL);
		const wR = ss(1.6, 2.45, y0) * ss(0.5, 1, x0);
		_r(o, 0, 1, 1.42, 1.6, v.armR * wR, 1 + v.strR * wR);
		_r(o, 1, 2, 1.6, 0, v.armRf * wR);
		return this.global(o, out);
	}
	global(o, out) {
		const v = this.val,
			h = clamp(o[1] / 3.2, 0, 1.2),
			k = 1 + (1 / Math.sqrt(v.sq) - 1) * (1.4 - 0.75 * h),
			b = 1 + v.breath * 0.05 * Math.exp(-((o[1] - 1.6) ** 2) * 0.7);
		o[0] *= k * b;
		o[2] *= k * b;
		o[1] *= v.sq * (1 + v.breath * 0.012);
		_r(o, 0, 2, 0, 0, v.twist * h);
		return out.set(
			o[0] + v.leanX * h * h * 1.6 + v.wob * Math.sin(this.wobPh + h * 4.5) * h,
			o[1] - (v.leanX ** 2 + v.leanZ ** 2) * h * 0.35,
			o[2] + v.leanZ * h * h * 1.6,
		);
	}
	/** Pin an object to a spot on the soft surface; it rides every squish. */
	pin(obj, x, y, side = 1, sink = 0, up = 0.35) {
		const ray = new THREE.Raycaster(V3(x, y, 5 * side), V3(0, 0, -side)),
			hit = ray.intersectObject(new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0],
			p = hit ? hit.point.clone() : V3(x, y, 0),
			n = hit ? hit.face.normal.clone() : V3(0, 0, side);
		n.lerp(V3(0, 0, side), up).normalize();
		p.addScaledVector(n, -sink);
		const u = V3(0, 1, 0).addScaledVector(n, -n.y).normalize(),
			r = V3().crossVectors(u, n),
			holder = new THREE.Group();
		holder.add(obj);
		this.root.add(holder);
		this.pins.push({ holder, p, u, r, n });
		return holder;
	}
	apply(dt = 0) {
		const v = this.val,
			U = this.U;
		U.uArm.value.set(v.armL, v.armLf, v.armR, v.armRf);
		U.uSw.value.set(v.sw0, v.sw1, v.sw2, v.sw3);
		U.uUp.value.set(v.up0, v.up1, v.up2, v.up3);
		U.uStep.value.set(v.stepL, v.stepR);
		U.uStr.value.set(v.strL, v.strR, v.curl, 0);
		U.uBody.value.set(v.sq, v.leanX, v.leanZ, v.twist);
		U.uMisc.value.set(v.breath, v.wob, this.wobPh, v.jaw);
		U.uBul.value.set(this.bulgeC.x, this.bulgeC.y, this.bulgeC.z, v.bulge);
		U.uPuff.value = v.puff;
		this.handles.forEach((h, i) => {
			U.uHc.value[i].set(h.c.x, h.c.y, h.c.z, h.r);
			U.uHd.value[i].copy(h.d);
		});
		this.root.position.set(v.x, v.y, v.z);
		this.root.rotation.set(v.pitch, v.yaw, v.roll);
		this.setHead(this.global([HEAD.x + v.hx, HEAD.y + v.hy, v.hz], V3()), dt);
		U.uHead.value.copy(this.headPos);
		U.uGlow.value = v.glow * (this.glowK ?? 1);
		U.uTime.value = this.t;
		U.uWake.value = clamp(v.wake);
		U.uLay.value = 0.22 + 0.78 * U.uAlive.value;
		if (this.spec.fur) this.ball.scale.setScalar(1 - 0.2 * U.uLay.value);
		U.uAlive.value += ((this.asLogo ? 0 : 1) - U.uAlive.value) * (dt ? 1 - Math.exp(-4 * dt) : 1);
		const g = U.uGust.value;
		g.set(
			clamp(-this.vel.x * 0.12 - this.vel.leanX * 0.3 + Math.sin(this.t * 1.3) * 0.12, -1, 1),
			clamp(-this.vel.sq * 0.15 - ((v.y - (this.py ?? v.y)) / (dt || 1)) * 0.16, -1, 1.2),
			clamp(-this.vel.leanZ * 0.3, -1, 1),
		);
		this.py = v.y;
		const a = V3(),
			b = V3(),
			c = V3(),
			M = new THREE.Matrix4(),
			e = 0.03;
		for (const p of this.pins) {
			const q = a.copy(p.p).addScaledVector(p.n, v.puff).clone();
			this.deform(q, a);
			this.deform(b.copy(q).addScaledVector(p.r, e), b);
			this.deform(c.copy(q).addScaledVector(p.u, e), c);
			b.sub(a).normalize();
			c.sub(a);
			c.addScaledVector(b, -c.dot(b)).normalize();
			M.makeBasis(b, c, V3().crossVectors(b, c));
			p.holder.position.copy(a);
			p.holder.quaternion.setFromRotationMatrix(M);
		}
		this.setFace(U, 1);
		this.spec.pose?.(this, v, dt);
	}
	/** What did the pointer touch? Tests the bent body, returns the spot on the resting one. */
	hit(ray, coarse = false) {
		this.root.updateMatrixWorld(true);
		const r = ray.ray.clone().applyMatrix4(this.root.matrixWorld.clone().invert()),
			hs = new THREE.Sphere(this.headPos, HR * this.val.hs * 1.12),
			hp = r.intersectSphere(hs, V3()),
			pos = this.geo.attributes.position,
			nor = this.geo.attributes.normal,
			n = pos.count,
			p = V3(),
			o = V3();
		if (coarse) {
			if (hp) return { head: true };
			for (let i = 0; i < n; i += 23) {
				this.deform(p.fromBufferAttribute(pos, i), o);
				if (r.distanceSqToPoint(o) < 0.012) return { body: true };
			}
			return null;
		}
		const ix = this.geo.index.array,
			d = (this._d ??= new Float32Array(n * 3));
		for (let i = 0; i < n; i++) {
			this.deform(p.fromBufferAttribute(pos, i), o);
			d[i * 3] = o.x;
			d[i * 3 + 1] = o.y;
			d[i * 3 + 2] = o.z;
		}
		const A = V3(),
			B = V3(),
			D = V3(),
			H = V3();
		let best = 1e9,
			bi = -1;
		for (let i = 0; i < ix.length; i += 3) {
			A.fromArray(d, ix[i] * 3);
			B.fromArray(d, ix[i + 1] * 3);
			D.fromArray(d, ix[i + 2] * 3);
			if (r.intersectTriangle(A, B, D, true, H)) {
				const q = H.distanceTo(r.origin);
				if (q < best) {
					best = q;
					bi = ix[i];
				}
			}
		}
		if (hp && hp.distanceTo(r.origin) < best) return { head: true, rest: V3(-0.2, 2.9, 0), normal: V3(0, 0, 1) };
		return bi < 0 ? null : { rest: V3().fromBufferAttribute(pos, bi), normal: V3().fromBufferAttribute(nor, bi) };
	}
	/** The tip of an arm, in the creature's own space. */
	tip(right, out = V3()) {
		return right ? this.deform(V3(1.02, 2.42, 0), out) : this.deform(V3(0.1, 3.1, 0), out);
	}
}

let _mask;
export function maskTexture() {
	if (_mask) return _mask;
	const c = document.createElement('canvas');
	c.width = c.height = 1024;
	const g = c.getContext('2d');
	g.fillStyle = '#000';
	g.fillRect(0, 0, 1024, 1024);
	g.scale(2.56, 2.56);
	g.fillStyle = '#fff';
	g.fill(new Path2D(BAND), 'evenodd');
	g.lineWidth = 3;
	g.strokeStyle = '#fff';
	g.stroke(new Path2D(BAND));
	_mask = new THREE.CanvasTexture(c);
	_mask.anisotropy = 8;
	return _mask;
}
