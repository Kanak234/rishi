// =============================================================================
// pointcloud.js — turns painted (or photo) pixels into a living 3D point cloud.
// WHY: A THREE.Points cloud with one point per pixel is the cheapest way to make
//      an image feel 3D: the fixed camera sees it as a picture, but fighters can
//      walk "inside" it, and points can melt away like smoke when hit.
// WHAT: BufferGeometry (position + colour) + a custom GLSL shader:
//      - round soft points sized to fill the screen like pixels
//      - "melt": points near a disturbance (player, explosion, boss slam) are
//        pushed along a curl-noise flow field and drift back when it fades
//      - "dissolve": whole scene breaks into rising smoke for transitions
// NEXT: game.js adds the cloud to the scene and feeds disturbances every frame.
// =============================================================================
import * as THREE from 'three';

export const MAX_DISTURB = 8; // how many simultaneous "melt" sources the shader supports

// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT licence) + curl built from it.
const NOISE_GLSL = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y); vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
// curl of a noise vector field = swirling, divergence-free motion (looks like smoke)
vec3 curl(vec3 p){
  const float e=0.1;
  vec3 dx=vec3(e,0.0,0.0), dy=vec3(0.0,e,0.0), dz=vec3(0.0,0.0,e);
  float x1=snoise(p+dy+vec3(31.4))-snoise(p-dy+vec3(31.4));
  float x2=snoise(p+dz+vec3(12.7))-snoise(p-dz+vec3(12.7));
  float y1=snoise(p+dz)-snoise(p-dz);
  float y2=snoise(p+dx+vec3(31.4))-snoise(p-dx+vec3(31.4));
  float z1=snoise(p+dx+vec3(12.7))-snoise(p-dx+vec3(12.7));
  float z2=snoise(p+dy)-snoise(p-dy);
  return vec3(x1-x2, y1-y2, z1-z2)/(2.0*e);
}`;

const VERT = /* glsl */`
uniform float uPix;        // base point size in screen pixels
uniform float uTime;
uniform float uDissolve;   // 0 = solid scene, 1 = fully turned to smoke
uniform vec4  uDis[${MAX_DISTURB}]; // xyz = where, w = strength (0 = off)
uniform float uDisR[${MAX_DISTURB}]; // radius of each disturbance
attribute vec3 color;
varying vec3 vColor;
varying float vAlpha;
${NOISE_GLSL}
void main(){
  vec3 p = position;
  // ---- MELT: sum how strongly nearby disturbances affect this point ----
  float f = 0.0;
  for(int i=0;i<${MAX_DISTURB};i++){
    if(uDis[i].w <= 0.0) continue;
    float d = distance(p, uDis[i].xyz);
    f += uDis[i].w * smoothstep(uDisR[i], 0.0, d);
  }
  float total = f + uDissolve * 3.0;
  if(total > 0.001){
    // only pay for the expensive curl noise on points that actually move
    vec3 flow = curl(p * 0.35 + vec3(0.0, uTime * 0.25, 0.0));
    p += flow * total * 0.6 + vec3(0.0, 1.0, 0.0) * total * (0.6 + uDissolve * 4.0);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // points disturbed grow a little (puffy smoke) and dissolve fades them out
  gl_PointSize = uPix * (1.0 + min(total, 2.0) * 0.6);
  vColor = color * (1.0 + min(f, 1.5) * 0.35);
  vAlpha = 1.0 - uDissolve;
}`;

const FRAG = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main(){
  // PERF (v1.1.1): solid square points. The old round points used discard on EVERY fragment,
  // which switches off the GPU's early depth test → every hidden point got fully shaded.
  // At ~1 screen-pixel scale squares and circles look identical. We still discard only while the
  // scene is dissolving (stippled fade), which happens a few seconds per level.
  if(vAlpha < 0.999 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453) > vAlpha) discard;
  // colours are stored as sRGB (like the painting); the render pipeline works in linear light
  // and converts back to sRGB at the end, so decode here → the painting shows 1:1 on screen
  gl_FragColor = vec4(pow(vColor, vec3(2.2)), 1.0);
}`;

// buildCloud(): wraps painter output into a THREE.Points object.
export function buildCloud({ positions, colors }, pixelSize) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3, true)); // Uint8 → 0..1
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPix: { value: pixelSize },
      uTime: { value: 0 },
      uDissolve: { value: 0 },
      uDis: { value: Array.from({ length: MAX_DISTURB }, () => new THREE.Vector4()) },
      uDisR: { value: new Array(MAX_DISTURB).fill(1) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    toneMapped: false, // colours are baked from the painting — don't re-tone-map them
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

// =============================================================================
// Disturbances — a tiny manager so gameplay code can say
//   disturb.add(position, strength, radius, seconds)
// and the shader receives the strongest active ones every frame.
// =============================================================================
export class Disturbances {
  constructor() { this.list = []; }
  add(pos, strength = 1, radius = 3, life = 1) {
    this.list.push({ x: pos.x, y: pos.y, z: pos.z, s: strength, r: radius, life, max: life });
  }
  update(dt, mat, persistent = []) {
    this.list = this.list.filter((d) => (d.life -= dt) > 0);
    const all = persistent.concat(this.list.map((d) => ({ ...d, s: d.s * (d.life / d.max) })));
    all.sort((a, b) => b.s - a.s);
    for (let i = 0; i < MAX_DISTURB; i++) {
      const d = all[i];
      if (d) { mat.uniforms.uDis.value[i].set(d.x, d.y, d.z, d.s); mat.uniforms.uDisR.value[i] = d.r; }
      else mat.uniforms.uDis.value[i].w = 0;
    }
  }
}
