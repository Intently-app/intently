// Bodies that are not a mesh at all: a distance field, traced per pixel. One gathers from drops, one grows from a seed.
import * as THREE from 'three';
import { C } from '../color.ts';
import { clamp, ss, mix } from '../math.ts';
import { Actor, HEAD, HR, maskTexture, NOISE } from './body.js';
import { FACE_GLSL, faceUniforms } from './face.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
	LO = [-1.85, -0.25, 0],
	SZ = [3.7, 3.7, 1.05];
export const DROPS = 10;
const MAP = /* glsl */ `
precision highp sampler3D; uniform sampler3D uVol; uniform vec3 uDim; uniform sampler2D uGeo; uniform vec4 uB[${DROPS}]; uniform vec4 uHc[3]; uniform vec3 uHd[3]; uniform float uG,uK,uGrow,uTime,uRip;
float vol(vec3 p){ vec3 q=vec3(p.x,p.y,abs(p.z)); vec3 u=(q-vec3(-1.85,-.25,0.))/vec3(3.7,3.7,1.05), c=clamp(u,0.,1.); return texture(uVol,(c*(uDim-1.)+.5)/uDim).r+length((u-c)*vec3(3.7,3.7,1.05)); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float map(vec3 p){ for(int i=0;i<3;i++){ vec3 d=p-uHc[i].xyz-uHd[i]*.6; p-=uHd[i]*exp(-dot(d,d)/uHc[i].w); }
#ifdef GROW
  float g=texture2D(uGeo,((p.xy-vec2(-1.85,-.25))/3.7*127.+.5)/128.).r; float L=vol(p); float bk=clamp((uG*1.06-g)/.36,0.,1.); float thin=(.34*pow(1.-bk,2.2)+.13*(1.-smoothstep(.35,.95,uG)))*(1.-smoothstep(.84,1.,uG)); float cut=(g-uG*1.06)*3.2; float a=L+thin, k=.30; float h=max(k-abs(a-cut),0.)/k; float d=max(a,cut)+h*h*k*.25*(1.-smoothstep(.93,1.,uG)); return uG<.004?9.:d+uRip*.02*sin(p.y*9.-uTime*7.);
#else
  if(uG>.999) return min(vol(p),length(p-uB[${DROPS - 1}].xyz)-uB[${DROPS - 1}].w)+uRip*.028*sin(p.y*6.-uTime*8.+p.x*3.); float L=uG>.001?vol(p):9., d=9.; for(int i=0;i<${DROPS - 1};i++){ vec3 q=p-uB[i].xyz; float r=uB[i].w; if(r>.004) d=smin(d,length(q)-r,uK); } float w=smoothstep(0.,1.,uG); if(uG>.001) d=mix(d,L,w); d=smin(d,length(p-uB[${DROPS - 1}].xyz)-uB[${DROPS - 1}].w,.34*(1.-w)+.002); return d+uRip*.028*sin(p.y*6.-uTime*8.+p.x*3.);
#endif
}`;
const VS = 'varying vec3 vL; void main(){ vL=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const BOX = 'vec2 bx(vec3 o,vec3 d){ vec3 a=(uLo-o)/d,b=(uHi-o)/d; vec3 n=min(a,b),f=max(a,b); return vec2(max(max(n.x,n.y),n.z),min(min(f.x,f.y),f.z)); }';
const FS = (S) => /* glsl */ `
#include <common>
#include <packing>
varying vec3 vL; uniform vec3 uCam,uLo,uHi,uSun,uSunC,uLightC,uDarkC,uHeadP; uniform samplerCube uEnv; uniform sampler2D uMask; uniform mat4 projectionMatrix,modelViewMatrix; uniform mat3 uN; uniform float uGloss,uEnvI,uWet; uniform vec4 uFc; ${FACE_GLSL} ${MAP} ${BOX} ${NOISE.replace('viewMatrix', 'mat4(1.)')}
/* The light around, from a sharp reflection (0) to all of it at once (1). */
vec3 around(vec3 d,float r){ return textureLod(uEnv,d,floor(log2(float(textureSize(uEnv,0).x)))*r*(2.-r)).rgb; }
vec3 nor(vec3 p){ vec2 e=vec2(.022,-.022); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
void main(){ vec3 rd=normalize(vL-uCam), ro=uCam; vec2 b=bx(ro,rd); float t=max(b.x,0.); bool hit=false; float d; vec3 p; for(int i=0;i<72;i++){ p=ro+rd*t; d=map(p); if(d<.0018*(1.+t*.02)){hit=true;break;} t+=d*.82; if(t>b.y) break; } if(!hit) discard;
  vec4 cp=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_FragDepth=(cp.z/cp.w)*.5+.5; vec3 n=nor(p), v=-rd; vec3 nw=normalize(uN*n), vw=normalize(uN*v);
  float ao=clamp(1.-(max(0.,.10-map(p+n*.10))*2.2+max(0.,.28-map(p+n*.28))*1.0+max(0.,.6-map(p+n*.6))*.35),0.,1.); float th=clamp(-map(p-n*.22)/.22,0.,1.)*.5+clamp(-map(p+uSun*-.0-n*.5)/.5,0.,1.)*.5;
  float bm=texture2D(uMask,vec2((p.x*100.+200.)/400.,1.-(376.-p.y*100.)/400.)).r; bm=smoothstep(.42,.58,bm)*smoothstep(.55,1.,uG); vec3 base=mix(uLightC,uDarkC,bm); ${S.tint ?? ''} ${S.grow ? '' : 'base=paintFace(base,(p.xy-uFc.xy)/uFc.z,smoothstep(.1,.35,n.z)*step(-.2,p.z));'}
  float sh=1.; { float q=.06; for(int i=0;i<8;i++){ float h=map(p+n*.03+uSun*q); sh=min(sh,8.*h/q); q+=clamp(h,.07,.38); if(sh<.01||q>2.2) break; } sh=clamp(sh,0.,1.); sh=sh*sh*(3.-2.*sh); }
  float nl=dot(n,uSun), nv=max(dot(n,v),0.), fr=.04+.62*pow(1.-nv,5.);
  vec3 irr=around(nw,1.)*uEnvI; vec3 col=base*(irr*.8*mix(vec3(ao),vec3(1.),base*(1.-ao)*.4)+uSunC*(max(0.,(nl+.10)/1.10)*sh)*1.12);
  col+=mix(base,vec3(.35,.85,1.),.6)*uSunC*(1.-th)*(.30*max(0.,-nl)+.8*pow(max(dot(rd,uSun),0.),3.)+.10); col+=base*.09*(1.-nv);
  vec3 r=reflect(rd,n), rw=normalize(uN*r); vec3 sp=around(rw,uGloss)*uEnvI; vec3 hv=normalize(uSun+v); float sg=pow(max(dot(n,hv),0.),mix(700.,40.,uGloss))*mix(12.,.6,uGloss)*sh; col+=(sp*mix(.35,1.,ao)+uSunC*sg)*mix(fr*1.25+.015,fr*.7+.03,uGloss)*uWet;
  gl_FragColor=vec4(col,1.); }`;
const DS = /* glsl */ `#include <common>
#include <packing>
varying vec3 vL; uniform vec3 uSun,uLo,uHi; uniform mat4 projectionMatrix,modelViewMatrix; ${MAP} ${BOX}
void main(){ vec3 rd=-uSun, p, ro=vL-rd*20.; vec2 bb=bx(ro,rd); float t=bb.x; bool hit=false; for(int i=0;i<44;i++){ p=ro+rd*t; float d=map(p); if(d<.006){hit=true;break;} t+=d*.9; if(t>bb.y) break; } if(!hit) discard; vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.); float z=c.z/c.w*.5+.5; gl_FragDepth=z; gl_FragColor=packDepthToRGBA(z); }`;

export class Liquid extends Actor {
	constructor(spec, vol, env) {
		super(spec);
		this.vol = vol;
		const lo = spec.box?.[0] ?? [-2.5, -0.02, -1.5],
			hi = spec.box?.[1] ?? [2.5, 4.4, 1.5],
			v = (a) => ({ value: V3(...a) });
		this.U = {
			uVol: { value: vol.t },
			uDim: { value: V3(...vol.dim) },
			uGeo: { value: vol.g },
			uB: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(0, 1, 0, 0)) },
			uHc: { value: this.handles.map(() => new THREE.Vector4(0, 0, 0, 1)) },
			uHd: { value: this.handles.map(() => V3()) },
			uG: { value: 1 },
			uK: { value: 0.42 },
			uTime: { value: 0 },
			uRip: { value: 0 },
			uCam: v([0, 0, 9]),
			uLo: v(lo),
			uHi: v(hi),
			uSun: v([0, 1, 0]),
			uSunC: { value: C('#fff') },
			uLightC: { value: C(spec.light ?? '#03a9f4') },
			uDarkC: { value: C(spec.dark ?? '#1784ea') },
			uHeadP: v([0, 0, 0]),
			uEnv: { value: env },
			uMask: { value: maskTexture() },
			uN: { value: new THREE.Matrix3() },
			uGloss: { value: spec.gloss ?? 0.06 },
			uEnvI: { value: spec.envI ?? 1 },
			uWet: { value: spec.wet ?? 1 },
			uFc: { value: new THREE.Vector4(0, 1, 1, 0) },
			...faceUniforms(),
		};
		const def = spec.grow ? { GROW: 1 } : {},
			g = new THREE.BoxGeometry(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
		g.translate((hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2, (hi[2] + lo[2]) / 2);
		this.skin = new THREE.Group();
		this.root.add(this.skin);
		this.body = new THREE.Mesh(
			g,
			new THREE.ShaderMaterial({ defines: def, uniforms: this.U, vertexShader: VS, fragmentShader: FS(spec), side: THREE.BackSide }),
		);
		this.body.frustumCulled = false;
		this.body.castShadow = true;
		this.body.customDepthMaterial = new THREE.ShaderMaterial({ defines: def, uniforms: this.U, vertexShader: VS, fragmentShader: DS, side: THREE.FrontSide });
		this.skin.add(this.body);
		this.body.onBeforeRender = (r, s, cam) => {
			this.body.updateMatrixWorld();
			this.U.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.body.matrixWorld.clone().invert());
			this.U.uN.value.setFromMatrix4(this.body.matrixWorld);
			this.body.material.uniformsNeedUpdate = true;
		};
		this.head = new THREE.Group();
		this.root.add(this.head);
		this.drops = Array.from({ length: DROPS }, () => ({ p: V3(0, 1, 0), v: V3(), to: V3(0, 1, 0), r: 0.3, rt: 0.3, k: 60, z: 9 }));
		spec.build?.(this, env);
	}
	/** Signed distance on the CPU, for eyes and fingers. */
	dist(p) {
		const g = this.val.g,
			L = this.vol.at(p);
		if (this.spec.grow) return Math.max(L, (this.vol.geo(p.x, p.y) - g * 1.06) * 3.2);
		const smin = (a, b, k) => {
			const h = Math.max(k - Math.abs(a - b), 0) / k;
			return Math.min(a, b) - h * h * k * 0.25;
		};
		let d = 9;
		const last = this.drops[DROPS - 1];
		for (const q of this.drops) if (q !== last && q.r > 0.004) d = smin(d, p.distanceTo(q.p) - q.r, this.U.uK.value);
		const w = ss(0, 1, g);
		return mix(d, L, w);
	}
	/** Walk in from the front until the skin is reached. */
	front(x, y, out = V3()) {
		let z = 2.6;
		for (let i = 0; i < 30; i++) {
			const d = this.dist(out.set(x, y, z));
			if (d < 0.01) return z;
			z -= d * 0.9;
			if (z < -1.2) break;
		}
		return null;
	}
	apply(dt = 0) {
		const v = this.val,
			U = this.U;
		this.root.position.set(v.x, v.y, v.z);
		this.root.rotation.set(v.pitch, v.yaw, v.roll);
		const r = 1 / Math.sqrt(v.sq),
			b = 1 + v.breath * 0.02;
		this.skin.scale.set(r * b, v.sq * b, r * b);
		this.skin.rotation.z = -v.leanX * 0.5;
		this.skin.rotation.x = v.leanZ * 0.5;
		U.uTime.value = this.t;
		U.uG.value = clamp(v.g);
		U.uRip.value = v.wob * 8;
		this.handles.forEach((h, i) => {
			U.uHc.value[i].set(h.c.x, h.c.y, h.c.z, h.r);
			U.uHd.value[i].copy(h.d);
		});
		this.spec.drops?.(this, dt);
		if (dt)
			for (const q of this.drops) {
				const n = Math.ceil(dt * 90),
					h = dt / n;
				for (let i = 0; i < n; i++) {
					q.v
						.addScaledVector(q.to, q.k * h)
						.addScaledVector(q.p, -q.k * h)
						.multiplyScalar(Math.exp(-q.z * h));
					q.p.addScaledVector(q.v, h);
				}
				q.r += (q.rt - q.r) * (1 - Math.exp(-7 * dt));
			}
		this.drops.forEach((q, i) => U.uB.value[i].set(q.p.x, q.p.y, q.p.z, q.r));
		this.spec.pose?.(this, v, dt);
		U.uHeadP.value.copy(this.headPos);
	}
	/** Sun and set, handed over in the body's own space. */
	light(sunW, sunC) {
		this.body.updateMatrixWorld();
		this.U.uSun.value.copy(sunW).transformDirection(this.body.matrixWorld.clone().invert()).normalize();
		this.U.uSunC.value.copy(sunC);
	}
	hit(ray, coarse) {
		this.root.updateMatrixWorld(true);
		const r = ray.ray.clone().applyMatrix4(this.body.matrixWorld.clone().invert()),
			hp = this.hasHead
				? ray.ray
						.clone()
						.applyMatrix4(this.root.matrixWorld.clone().invert())
						.intersectSphere(new THREE.Sphere(this.headPos, HR * this.val.hs * 1.1), V3())
				: null;
		if (hp) return { head: true, rest: V3(0, 2, 0), normal: V3(0, 0, 1) };
		const p = V3(),
			d = r.direction.clone().normalize();
		let t = Math.max(0, r.origin.length() - 6);
		for (let i = 0; i < 60; i++) {
			p.copy(r.origin).addScaledVector(d, t);
			const q = this.dist(p);
			if (q < 0.02) {
				if (coarse) return { body: true };
				const e = 0.03,
					f = (x, y, z) => this.dist(V3(p.x + x, p.y + y, p.z + z));
				return { rest: p.clone(), normal: V3(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).normalize() };
			}
			t += Math.max(0.02, q * 0.85);
			if (t > r.origin.length() + 6) break;
		}
		return null;
	}
}
