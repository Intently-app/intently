// The face rig: eyes with real lids, brows, a mouth and blush, and the feelings that drive them.
import * as THREE from 'three';
import { mix, clamp } from '../math.ts';

/* up/lo: upper and lower lid; arc: how a closed eye curves (+ smiling, - sleeping); tilt: + worried, - cross; wide: eye size; pup: pupil size;
   bh/bt: brow height and tilt; mw/mo/mc: mouth width, opening, curve; tong: tongue out; bl: blush; wink: closes one eye; asym: one brow up */
const N = { up: 0.92, lo: 0, arc: -0.4, tilt: 0.04, wide: 1, pup: 1, bh: 0.25, bt: 0.1, mw: 0.17, mo: 0, mc: 0.55, tong: 0, bl: 0.35, wink: 0, asym: 0 };
export const FEEL = {
	neutral: N,
	happy: { ...N, lo: 0.34, arc: 1, bh: 0.55, mw: 0.27, mo: 0.16, mc: 0.95, bl: 0.75 },
	joy: { ...N, up: 0, lo: 1, arc: 1.15, bh: 0.5, mw: 0.31, mo: 0.34, mc: 1, bl: 1 },
	grin: { ...N, up: 1.08, lo: 0.4, wide: 1.1, pup: 1.1, bh: 0.7, mw: 0.3, mo: 0.3, mc: 1, bl: 1 },
	curious: { ...N, up: 1.04, wide: 1.1, pup: 1.22, bh: 0.55, asym: 0.8, mw: 0.07, mo: 0.07, mc: 0.1 },
	surprised: { ...N, up: 1.2, wide: 1.2, pup: 0.62, bh: 1.1, mw: 0.11, mo: 0.24, mc: 0, bl: 0.2 },
	sleepy: { ...N, up: 0.42, pup: 0.9, bh: 0.1, tilt: 0.12, mw: 0.1, mc: 0.15 },
	asleep: { ...N, up: 0, lo: 0, arc: -1, bh: 0.12, tilt: 0.1, mw: 0.05, mo: 0.05, mc: 0.1, bl: 0.5 },
	sad: { ...N, up: 0.7, tilt: 0.42, pup: 1.18, bh: 0.4, bt: 0.8, mw: 0.15, mc: -0.85, bl: 0.15 },
	shy: { ...N, up: 0.72, lo: 0.22, tilt: 0.2, bh: 0.35, bt: 0.5, mw: 0.09, mc: 0.5, bl: 1.5 },
	proud: { ...N, up: 0.56, lo: 0.3, tilt: -0.06, bh: 0.65, bt: -0.05, mw: 0.22, mc: 1, bl: 0.55 },
	silly: { ...N, up: 1.1, wink: 1, arc: 1, wide: 1.08, bh: 0.6, asym: 1, mw: 0.24, mo: 0.2, mc: 1, tong: 1, bl: 0.7 },
	grumpy: { ...N, up: 0.66, lo: 0.15, tilt: -0.42, bh: -0.1, bt: -0.75, mw: 0.14, mc: -0.7, bl: 0.3 },
	dizzy: { ...N, up: 0.8, pup: 0.5, tilt: 0.2, bh: 0.7, bt: 0.5, mw: 0.19, mo: 0.1, mc: -0.4 },
};
export const FACE_KEYS = Object.keys(N);

/** Mouth and blush, painted on the skin itself so they bend with it. q is measured from the middle of the face. */
export const FACE_GLSL = /* glsl */ `
uniform vec4 uMouth,uMouthAt,uBlushAt; uniform vec3 uBlushC; uniform float uTongue,uFaceOn;
vec3 paintFace(vec3 col, vec2 q, float front){
  if(front<=0.||uFaceOn<.01) return col;
  for(int i=0;i<2;i++){ vec2 b=(q-vec2(i==0?-uBlushAt.x:uBlushAt.x,uBlushAt.y))/vec2(1.25,1.); col=mix(col,uBlushC,uFaceOn*uBlushAt.w*.62*front*(1.-smoothstep(uBlushAt.z*.25,uBlushAt.z*1.25,length(b)))); }
  vec2 m=(q-uMouthAt.xy)/uMouthAt.z; float w=max(uMouth.x,.02), o=uMouth.y, c=uMouth.z, x=m.x/w, ax=min(abs(x),1.);
  float yc=c*(ax*ax-.55)*w*.62, prof=sqrt(max(0.,1.-ax*ax)); float hi=yc+o*prof*mix(.62,.12,clamp(c,0.,1.)), lo=yc-o*prof*mix(.75,1.15,clamp(c,0.,1.));
  float th=.017*(1.-.35*ax*ax), aa=fwidth(m.y)*1.2+.0015; float over=max(abs(m.x)-w,0.); float dl=length(vec2(over,m.y-clamp(m.y,lo,hi)))-th; float inside=1.-smoothstep(-aa,aa,dl);
  vec3 ink=vec3(.035,.02,.075), gum=vec3(.23,.03,.10); float open=smoothstep(.02,.07,o); vec3 mc=mix(ink,gum,open*smoothstep(0.,-.03,dl+th*.6));
  vec2 tq=(m-vec2(0.,lo+o*.18))/vec2(w*.62,max(o*.62,.012)); mc=mix(mc,vec3(.93,.26,.33),open*(1.-smoothstep(.82,1.,length(tq)))*step(dl,-th*.45));
  col=mix(col,mc,inside*uFaceOn*front);
  if(uTongue>.01){ vec2 t=m-vec2(w*.22,lo-.055*uTongue); float d=length(vec2(t.x,max(abs(t.y)-.05*uTongue,0.)))-.062; float k=(1.-smoothstep(-aa,aa,d))*uTongue*uFaceOn*front; vec3 tc=vec3(.95,.33,.39)*(1.-.25*exp(-t.x*t.x*2600.)); col=mix(col,tc,k); }
  return col; }`;
export const faceUniforms = () => ({
	uMouth: { value: new THREE.Vector4(0.17, 0, 0.5, 0) },
	uMouthAt: { value: new THREE.Vector4(0, -0.32, 1, 0) },
	uBlushAt: { value: new THREE.Vector4(0.75, -0.28, 0.16, 0) },
	uBlushC: { value: new THREE.Color('#ff6f9c') },
	uTongue: { value: 0 },
	uFaceOn: { value: 1 },
});

const EV =
	'varying vec3 vP,vN,vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }';
const EF = /* glsl */ `varying vec3 vP,vN,vV; uniform vec2 uGaze; uniform float uIris,uPupil,uLid,uDark,uLit; uniform vec3 uCol,uSunV,uAmb;
void main(){ vec3 d=normalize(vP), n=normalize(vN); vec3 g=normalize(vec3(uGaze.x*.62,uGaze.y*.5,1.)); float a=acos(clamp(dot(d,g),-1.,1.)); float w=fwidth(a)+.004;
  vec3 up=normalize(vec3(0.,1.,0.)-g*g.y), rt=cross(up,g); vec2 e=vec2(dot(d,rt),dot(d,up)); float an=atan(e.y,e.x), rr=a/uIris;
  float sh=.62+.38*clamp(dot(n,uSunV)*.6+.5,0.,1.); vec3 scl=mix(vec3(.98,.985,1.),vec3(.72,.80,.92),smoothstep(.35,1.35,acos(clamp(d.z,-1.,1.))))*sh;
  float fib=.5+.5*sin(an*37.+sin(an*11.)*2.); vec3 ir=uCol*mix(.75,2.1,smoothstep(.45,-.9,e.y/uIris))*(.86+.24*fib*smoothstep(.45,.8,rr)); ir+=uCol*1.5*pow(max(0.,-e.y/uIris),1.6)*(1.-smoothstep(.7,.98,rr)); ir*=1.-.75*smoothstep(.76,1.,rr);
  vec3 c=mix(ir,scl,smoothstep(uIris-w,uIris+w,a)); c=mix(vec3(.006,.008,.02),c,smoothstep(uPupil*uIris-w,uPupil*uIris+w*2.,a)); c=mix(c,c*.35,uDark*step(a,uIris));
  c*=1.-.55*smoothstep(uLid-.75,uLid+.05,atan(d.y,d.z)); c*=mix(vec3(1.),uAmb,.35); c*=uLit;
  vec3 v=normalize(vV), r=reflect(-v,n); float fr=pow(1.-max(dot(n,v),0.),4.); c+=uAmb*fr*.35;
  vec3 l1=normalize(vec3(-.42,.62,.86)); vec2 k=vec2(dot(r,normalize(cross(vec3(0.,1.,0.),l1))),r.y-l1.y*.98); float s=(1.-smoothstep(.19,.24,length(vec2(k.x*.95,k.y*1.12))))*step(0.,r.z); c+=vec3(1.7)*s;
  c+=vec3(.75)*(1.-smoothstep(.05,.10,length(vec2(r.x-.42,r.y+.36))))*step(0.,r.z);
  gl_FragColor=vec4(c,1.); }`;
const LID = /* glsl */ `float lu=uL.x, ll=uL.y; vec3 d=normalize(vLp); d.xy=mat2(cos(uL.z),sin(uL.z),-sin(uL.z),cos(uL.z))*d.xy; float ph=atan(d.y,d.z); float bend=uL.w*(d.x*d.x)*1.15; float eu=ph-(lu-bend), el=(ll-bend)-ph; float e=max(eu,el); if(e<0.) discard; float lw=.075*uLash; float lash=(1.-smoothstep(lw*.55,lw+fwidth(e),eu<0.?9.:eu))*min(1.,uLash)*smoothstep(1.3,1.05,lu); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.02,.06),lash);`;

export class Eye {
	constructor(r, st, skin, side) {
		this.r = r;
		this.side = side;
		this.st = st;
		const g = (this.g = new THREE.Group());
		this.u = {
			uGaze: { value: new THREE.Vector2() },
			uIris: { value: st.iris },
			uPupil: { value: st.pupil },
			uLid: { value: 1.4 },
			uDark: { value: st.dark ?? 0 },
			uLit: { value: 1 },
			uCol: { value: new THREE.Color(st.color) },
			uSunV: { value: new THREE.Vector3(0, 1, 0) },
			uAmb: { value: new THREE.Color('#fff') },
		};
		const sg = new THREE.SphereGeometry(1, 48, 32),
			ball = (this.ball = new THREE.Mesh(sg, new THREE.ShaderMaterial({ vertexShader: EV, fragmentShader: EF, uniforms: this.u })));
		g.add(ball);
		this.L = { value: new THREE.Vector4(1.5, -1.5, 0, 0) };
		const m = skin.clone();
		m.side = THREE.FrontSide;
		this.lash = { value: 1 };
		m.onBeforeCompile = (s) => {
			s.uniforms.uL = this.L;
			s.uniforms.uLash = this.lash;
			s.vertexShader = s.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vLp;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;');
			s.fragmentShader = s.fragmentShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vLp; uniform vec4 uL; uniform float uLash;')
				.replace('#include <color_fragment>', `#include <color_fragment>\n${LID}`);
		};
		m.customProgramCacheKey = () => 'lid';
		this.lid = new THREE.Mesh(sg, m);
		this.lid.scale.setScalar(1.075);
		g.add(this.lid);
		const bg = new THREE.CapsuleGeometry(0.15, 0.92, 10, 20, 18);
		bg.rotateZ(Math.PI / 2);
		const P = bg.attributes.position;
		for (let i = 0; i < P.count; i++) {
			const x = P.getX(i);
			P.setY(i, P.getY(i) * (1.1 - 0.55 * Math.abs(x)) - x * x * 0.62);
			P.setZ(i, P.getZ(i) * 0.9 - x * x * 0.5);
		}
		bg.computeVertexNormals();
		this.brow = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: st.brow ?? '#0a3f8f', roughness: 0.7 }));
		g.add(this.brow);
		g.scale.set(r * (st.w ?? 1), r * (st.h ?? 1), r * (st.d ?? 0.82));
	}
	set(f, gaze, blink, lit) {
		const s = this.side,
			wk = s > 0 ? f.wink : 0,
			up = clamp(f.up * (1 - wk) * (1 - blink), 0, 1.3),
			lo = mix(f.lo, Math.max(f.lo, 0.9), wk),
			shut = 1 - clamp(up / 0.3);
		const lu = mix(-0.08 + 0.3 * Math.max(0, f.arc) * shut, 1.22, Math.min(1.12, up)),
			ll = -1.25 + lo * 0.95 * (up > 0.3 ? 1 : 1) + shut * (1.25 - 0.08 + 0.3 * Math.max(0, f.arc) - lo * 0.95);
		this.L.value.set(lu, Math.min(ll, lu - 0.001), -s * f.tilt, mix(0.16, f.arc * 0.95, shut));
		this.u.uLid.value = lu;
		this.u.uGaze.value.set(gaze.x, gaze.y);
		this.u.uPupil.value = clamp(this.st.pupil * f.pup, 0.1, 0.93);
		const w = f.wide * (1 + 0.05 * f.lo),
			S = this.st;
		this.g.scale.set(this.r * (S.w ?? 1) * w, this.r * (S.h ?? 1) * w * (1 - 0.12 * shut), this.r * (S.d ?? 0.82) * w * (1 - (S.flat ?? 0.42) * shut));
		this.lash.value = 0.6 + shut * 1.1;
		const b = this.brow;
		b.position.set(s * 0.1, 1.24 + f.bh * 0.34 + (s > 0 ? f.asym * 0.34 : -f.asym * 0.06), 0.62);
		b.rotation.z = -s * (f.bt * 0.5);
		b.scale.setScalar((S.browS ?? 0.82) * lit);
		b.visible = lit > 0.03;
		this.u.uLit.value = 1;
	}
}
