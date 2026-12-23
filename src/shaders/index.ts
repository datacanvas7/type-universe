/* GLSL for TYPE UNIVERSE. All fragment shaders end with tone-mapping + colour-space chunks
   so they behave the same with or without the post-processing composer. */

export const NOISE = /* glsl */ `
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
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*snoise(p); p*=2.03; a*=0.5; } return s; }
`;

const OUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/* ---------------- planet surface ---------------- */
export const planetVert = /* glsl */ `
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
void main(){
  vObj = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

export const planetFrag = /* glsl */ `
uniform float uTime; uniform float uSeed; uniform float uSurface; uniform float uNoise; uniform float uBands;
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uColC; uniform vec3 uGlow; uniform vec3 uEdge;
uniform float uHover; uniform float uAppear;
uniform float uAtmo; uniform float uGlowAmt;
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){
  vec3 p = normalize(vObj);
  vec3 q = p * uNoise + vec3(uSeed);
  // materialise: dissolve in through noise
  float dn = snoise(p * 3.2 + uSeed) * 0.5 + 0.5;
  if (dn > uAppear * 1.15) discard;
  float edgeA = smoothstep(0.12, 0.0, uAppear * 1.15 - dn) * step(uAppear, 0.999);

  vec3 col; vec3 emis = vec3(0.0);
  float n = fbm(q + vec3(0.0, uTime * 0.015, 0.0));
  if (uSurface < 0.5) { // gas giant bands
    float b = sin(p.y * uBands + n * 3.2 + fbm(q * 2.1) * 1.4);
    float b2 = sin(p.y * uBands * 2.4 + n * 5.0);
    col = mix(uColA, uColB, smoothstep(-0.7, 0.9, b));
    col = mix(col, uColC, smoothstep(0.55, 1.0, b2) * 0.55);
  } else if (uSurface < 1.5) { // rock
    float r = fbm(q * 1.6);
    float ridge = 1.0 - abs(snoise(q * 3.1));
    col = mix(uColA * 0.7, uColB, smoothstep(-0.35, 0.6, r));
    col = mix(col, uColC, pow(ridge, 7.0) * 0.6);
    float crater = smoothstep(0.62, 0.7, snoise(q * 4.0 + 7.0));
    col *= 1.0 - crater * 0.35;
  } else if (uSurface < 2.5) { // ice
    float c = abs(snoise(q * 2.6));
    float cracks = smoothstep(0.07, 0.0, c);
    col = mix(uColB, uColC, fbm(q) * 0.5 + 0.5);
    col = mix(col, uColA, 0.25);
    emis += uColC * cracks * 0.45;
  } else if (uSurface < 3.5) { // lava / plasma
    float v = fbm(q * 2.0 + vec3(uTime * 0.04));
    float veins = pow(1.0 - abs(snoise(q * 2.3 + vec3(0.0, uTime * 0.05, 0.0))), 7.0);
    col = mix(uColA * 0.5, uColB * 0.6, v * 0.5 + 0.5);
    emis += mix(uColB, uColC, v * 0.5 + 0.5) * (veins * 2.2 + 0.25);
  } else { // storm swirl
    float a = atan(p.z, p.x) + p.y * 3.0 + n * 2.0 + uTime * 0.05;
    float s = sin(a * 3.0 + fbm(q * 1.5) * 4.0);
    col = mix(uColA, uColB, s * 0.5 + 0.5);
    col = mix(col, uColC, smoothstep(0.75, 1.0, s) * 0.5);
    emis += uColB * 0.25;
  }

  vec3 L = normalize(vec3(-0.55, 0.45, 0.7));
  float nl = dot(vN, L);
  float term = smoothstep(-0.2, 0.65, nl);
  float fres = pow(1.0 - max(dot(vN, vV), 0.0), 2.4);
  vec3 lit = col * (0.09 + term * 1.15);
  lit += emis * (0.55 + 0.45 * term);
  lit += uGlow * fres * (0.55 + uHover * 0.9) * uAtmo * uGlowAmt;

  // soft specular sheen on the lit limb
  vec3 H = normalize(L + vV);
  lit += uColC * pow(max(dot(vN, H), 0.0), 28.0) * 0.18 * term;
  lit += uEdge * edgeA * 2.5;
  gl_FragColor = vec4(lit, 1.0);
  ${OUT}
}`;

/* ---------------- atmosphere shell (back faces, additive) ---------------- */
export const atmoVert = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
export const atmoFrag = /* glsl */ `
uniform vec3 uColor; uniform float uIntensity;
varying vec3 vN; varying vec3 vV;
void main(){
  float d = dot(vN, vV);
  float i = pow(clamp(0.72 + d, 0.0, 1.0), 3.0) * uIntensity;
  gl_FragColor = vec4(uColor * i, i);
  ${OUT}
}`;

/* ---------------- camera-facing quad (keeps object scale) ---------------- */
export const billboardVert = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * s;
  gl_Position = projectionMatrix * mv;
}`;

/* ---------------- billboard glow / corona ---------------- */
export const quadVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

export const glowFrag = /* glsl */ `
uniform vec3 uColor; uniform float uIntensity; uniform float uRays; uniform float uTime; uniform float uSeed;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = vUv - 0.5; float r = length(p) * 2.0;
  float g = pow(max(0.0, 1.0 - r), 2.6);
  if (uRays > 0.0) {
    float a = atan(p.y, p.x);
    float rays = pow(snoise(vec3(cos(a) * 2.5, sin(a) * 2.5, uTime * 0.15 + uSeed)) * 0.5 + 0.5, 3.0);
    g += rays * pow(max(0.0, 1.0 - r), 1.4) * uRays;
  }
  vec3 c = uColor * g * uIntensity;
  gl_FragColor = vec4(c, g);
  ${OUT}
}`;

/* ---------------- planetary rings ---------------- */
export const ringVert = /* glsl */ `
varying vec3 vP;
void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
export const ringFrag = /* glsl */ `
uniform float uInner; uniform float uOuter; uniform vec3 uColA; uniform vec3 uColB; uniform float uOpacity; uniform float uSeed; uniform float uAppear; uniform float uTime; uniform float uHover;
varying vec3 vP;
${NOISE}
void main(){
  float r = (length(vP.xy) - uInner) / (uOuter - uInner);
  if (r > uAppear) discard;
  float bands = 0.5 + 0.5 * sin(r * 46.0 + snoise(vec3(r * 9.0, uSeed, 0.0)) * 3.0);
  float gap = smoothstep(0.0, 0.05, abs(r - 0.62 - 0.05 * sin(uSeed))) ;
  float edge = smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.85, r);
  float a = atan(vP.y, vP.x);
  float sparkle = pow(snoise(vec3(a * 6.0 + uTime * 0.2, r * 30.0, uSeed)) * 0.5 + 0.5, 6.0);
  vec3 col = mix(uColA, uColB, r) * (0.55 + 0.75 * bands) + sparkle * 0.6;
  float alpha = edge * gap * (0.35 + 0.65 * bands) * uOpacity;
  col *= 1.0 + uHover * 0.5;
  gl_FragColor = vec4(col * alpha, alpha);
  ${OUT}
}`;

/* ---------------- pulsar jets ---------------- */
export const beamVert = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
export const beamFrag = /* glsl */ `
uniform vec3 uColor; uniform float uTime; uniform float uAppear; uniform float uSeed;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){
  float along = vUv.y;              // 0 at the star, 1 at the tip
  if (along > uAppear) discard;
  float side = pow(abs(dot(vN, vV)), 1.5);
  float flick = 0.6 + 0.4 * snoise(vec3(along * 8.0 - uTime * 3.0, uSeed, 0.0));
  float a = pow(1.0 - along, 1.6) * side * flick;
  gl_FragColor = vec4(uColor * a * 1.6, a);
  ${OUT}
}`;

/* ---------------- generic additive points ---------------- */
export const pointsVert = /* glsl */ `
attribute float aScale; attribute float aPhase; attribute vec3 aColor;
uniform float uTime; uniform float uSize; uniform float uPixel; uniform float uTwinkle;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 1.0 - uTwinkle + uTwinkle * (0.5 + 0.5 * sin(uTime * (1.0 + aPhase) + aPhase * 6.283));
  gl_PointSize = uSize * aScale * uPixel * (60.0 / -mv.z);
  vColor = aColor; vAlpha = tw;
}`;
export const pointsFrag = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.2) * vAlpha * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor * a, a);
  ${OUT}
}`;

/* ---------------- background stars (fixed-size, twinkling) ---------------- */
export const starsVert = /* glsl */ `
attribute float aScale; attribute float aPhase; attribute vec3 aColor;
uniform float uTime; uniform float uPixel;
varying vec3 vColor; varying float vAlpha;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.65 + 0.35 * sin(uTime * (0.6 + aPhase * 2.0) + aPhase * 40.0);
  gl_PointSize = aScale * uPixel * (0.9 + 0.3 * tw);
  vColor = aColor; vAlpha = tw;
}`;

/* ---------------- dust: drifts and responds to gravity ---------------- */
export const dustVert = /* glsl */ `
attribute float aScale; attribute float aPhase;
uniform float uTime; uniform float uPixel; uniform vec3 uPointer; uniform float uGravity; uniform float uActive; uniform float uCharge;
varying float vA;
${NOISE}
void main(){
  vec3 p = position;
  p += vec3(sin(uTime * 0.05 + aPhase * 6.0), cos(uTime * 0.04 + aPhase * 4.0), sin(uTime * 0.03 + aPhase * 9.0)) * 1.4;
  p.x += snoise(p * 0.05 + uTime * 0.02) * 1.5;
  // typing charge gathers dust towards the centre
  p = mix(p, p * 0.55, uCharge * (0.3 + 0.7 * aPhase));
  vec3 d = uPointer - p;
  float dist = length(d);
  float pull = uGravity * uActive * 7.0 / (1.0 + dist * dist * 0.06);
  vec3 tangent = normalize(cross(d, vec3(0.0, 0.0, 1.0)) + 1e-4);
  p += (normalize(d + 1e-4) * min(pull, dist * 0.8) + tangent * pull * 0.6) * smoothstep(0.0, 3.0, dist);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aScale * uPixel * (34.0 / -mv.z);
  vA = (0.35 + 0.65 * fract(aPhase * 13.0)) * (1.0 + uCharge * 0.8 + pull * 0.15);
}`;
export const dustFrag = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.0) * vA * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
  ${OUT}
}`;

/* ---------------- gathering particles (generation sequence) ---------------- */
export const gatherVert = /* glsl */ `
attribute vec3 aStart; attribute float aDelay; attribute vec3 aColor; attribute float aScale;
uniform float uT; uniform float uPixel;
varying vec3 vColor; varying float vA;
void main(){
  float k = clamp((uT - aDelay) / 1.3, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - k, 3.0);
  vec3 p = mix(aStart, position, e);
  float ang = (1.0 - e) * 2.4;
  float c = cos(ang), s = sin(ang);
  vec3 rel = p - position;
  p = position + vec3(rel.x * c - rel.y * s, rel.x * s + rel.y * c, rel.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aScale * uPixel * (45.0 / -mv.z) * (1.0 + e * 0.8);
  float fadeIn = smoothstep(aDelay, aDelay + 0.3, uT);
  float fadeOut = 1.0 - smoothstep(aDelay + 1.2, aDelay + 2.0, uT);
  vColor = aColor; vA = fadeIn * fadeOut * (0.4 + e);
}`;
export const gatherFrag = /* glsl */ `
varying vec3 vColor; varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.0) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor * a * 1.5, a);
  ${OUT}
}`;

/* ---------------- burst on click ---------------- */
export const burstVert = /* glsl */ `
attribute vec3 aDir; attribute float aSpeed;
uniform float uT; uniform float uPixel; uniform float uScale;
varying float vA;
void main(){
  float t = uT;
  vec3 p = position + aDir * aSpeed * uScale * (1.0 - exp(-t * 3.0)) * 2.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPixel * (40.0 / -mv.z) * (1.0 - t * 0.5) * aSpeed;
  vA = max(0.0, 1.0 - t / 1.4);
}`;
export const burstFrag = /* glsl */ `
uniform vec3 uColor;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.0) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a * 2.0, a);
  ${OUT}
}`;

/* ---------------- orbital lines with travelling light ---------------- */
export const lineVert = /* glsl */ `
attribute float aU;
varying float vU;
void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const lineFrag = /* glsl */ `
uniform vec3 uColor; uniform float uDraw; uniform float uTime; uniform float uOpacity; uniform float uDash;
varying float vU;
void main(){
  if (vU > uDraw) discard;
  float pulse = pow(0.5 + 0.5 * sin((vU * 6.0 - uTime * 0.35) * 6.283), 12.0);
  float dash = uDash > 0.0 ? step(0.45, fract(vU * uDash)) : 1.0;
  float head = smoothstep(uDraw - 0.04, uDraw, vU) * step(uDraw, 0.999);
  float ends = smoothstep(0.0, 0.08, vU) * smoothstep(1.0, 0.92, vU);
  float a = (0.28 * dash + pulse * 0.9 + head * 1.5) * uOpacity * ends;
  gl_FragColor = vec4(uColor * a, a);
  ${OUT}
}`;

/* ---------------- background nebula sphere ---------------- */
export const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
export const skyFrag = /* glsl */ `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uIntensity; uniform float uTime; uniform float uActive;
varying vec3 vDir;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float n1 = fbm(d * 1.6 + vec3(0.0, uTime * 0.004, 0.0));
  float n2 = fbm(d * 3.2 + vec3(4.0, 1.0, uTime * 0.006));
  float band = exp(-pow(d.y * 2.2 + n1 * 0.6, 2.0));     // galactic band
  vec3 col = vec3(0.004, 0.006, 0.016);
  col += uA * smoothstep(-0.3, 0.8, n1) * 0.55;
  col += uB * smoothstep(0.0, 0.9, n2) * band * 0.9;
  col += uC * pow(smoothstep(0.25, 1.0, n1 * n2 * 2.4 + band * 0.2), 2.0) * 0.6;
  col *= uIntensity * (0.75 + 0.35 * uActive);
  gl_FragColor = vec4(col, 1.0);
  ${OUT}
}`;

/* ---------------- volumetric-looking nebula sprite ---------------- */
export const cloudFrag = /* glsl */ `
uniform vec3 uColor; uniform vec3 uColor2; uniform float uTime; uniform float uSeed; uniform float uOpacity;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float n = fbm(vec3(p * 1.6, uSeed + uTime * 0.01));
  float n2 = fbm(vec3(p * 3.4 + n, uSeed * 2.0 - uTime * 0.015));
  float shape = smoothstep(1.0, 0.1, r + n * 0.45);
  float wisps = smoothstep(0.0, 0.8, n2 * 0.5 + 0.5) * shape;
  vec3 col = mix(uColor2, uColor, n2 * 0.5 + 0.5) * wisps;
  float a = wisps * uOpacity;
  gl_FragColor = vec4(col * a, a);
  ${OUT}
}`;

/* ---------------- distant spiral galaxies ---------------- */
export const galaxyFrag = /* glsl */ `
uniform vec3 uColor; uniform float uSeed; uniform float uOpacity;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  p.y *= 2.2;
  float r = length(p); float a = atan(p.y, p.x);
  float arms = 0.5 + 0.5 * sin(a * 2.0 - log(r + 0.05) * 5.0 + uSeed);
  float n = snoise(vec3(p * 4.0, uSeed)) * 0.5 + 0.5;
  float g = exp(-r * 3.2) * (0.4 + arms * 0.9 * n) + exp(-r * 14.0) * 1.5;
  g *= smoothstep(1.0, 0.6, r);
  gl_FragColor = vec4(uColor * g * uOpacity, g * uOpacity);
  ${OUT}
}`;

/* ---------------- gravitational ripple ---------------- */
export const rippleFrag = /* glsl */ `
uniform float uT; uniform vec3 uColor;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
  float a = 0.0;
  for (int i = 0; i < 2; i++) {
    float t = uT - float(i) * 0.35;
    if (t < 0.0) continue;
    float rad = t * 0.9;
    a += smoothstep(0.06, 0.0, abs(r - rad)) * max(0.0, 1.0 - t / 1.1);
  }
  gl_FragColor = vec4(uColor * a, a);
  ${OUT}
}`;

/* ---------------- meteor: tapered trail with a bright round head ----------------
   Quad uv.x runs tail (0) → head (1). uHead = trail length / half its width, so the head stays round. */
export const meteorFrag = /* glsl */ `
uniform float uAlpha; uniform vec3 uColor; uniform float uHead; uniform float uGlow;
varying vec2 vUv;
void main(){
  float x = vUv.x;
  float y = (vUv.y - 0.5) * 2.0;
  float w = mix(0.06, 1.0, pow(x, 1.5));                    // narrows towards the tail
  float core = exp(-pow(y / (0.16 * w + 0.001), 2.0)) * pow(x, 2.4);
  float halo = exp(-pow(y / (0.55 * w + 0.001), 2.0)) * pow(x, 3.2) * 0.32 * uGlow;
  vec2 hp = vec2((x - 0.93) * uHead, y);
  float head = exp(-dot(hp, hp) * 10.0) * 1.7 + exp(-dot(hp, hp) * 1.6) * 0.35 * uGlow;
  float a = (core + halo + head) * uAlpha * smoothstep(1.0, 0.965, x);
  vec3 c = mix(uColor, vec3(1.0), clamp(head * 0.7 + core * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(c * a, a);
  ${OUT}
}`;

/* ---------------- meteor sparks: motion computed on the GPU from birth time ---------------- */
export const sparkVert = /* glsl */ `
attribute vec3 aVel; attribute float aBirth; attribute float aLife; attribute float aSize; attribute vec3 aColor;
uniform float uTime; uniform float uPixel;
varying vec3 vColor; varying float vAlpha;
void main(){
  float age = uTime - aBirth;
  float k = clamp(age / aLife, 0.0, 1.0);
  float alive = step(0.0, age) * step(age, aLife);
  vec3 p = position + aVel * (age - 0.5 * age * k);          // eases to a stop
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = alive * pow(1.0 - k, 1.7) * (0.75 + 0.25 * sin(age * 38.0 + aBirth * 17.0));
  gl_PointSize = alive * aSize * uPixel * (60.0 / -mv.z) * (1.0 - 0.45 * k);
  vColor = aColor;
}`;
