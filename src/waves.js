// Gerstner dalgaları: CPU (gemi fiziği) ve GPU (okyanus gölgelendiricisi) aynı parametreleri kullanır.
export const NW = 6;
const LAM = [190, 115, 72, 42, 23, 12.5];
const AMP = [1.15, 0.85, 0.5, 0.26, 0.12, 0.06];
const OFF = [0, -0.35, 0.45, -0.7, 0.95, -1.15];
const G = 9.81;
export const waves = { dir: 0.6, scale: 1, sharp: 1.5, time: 0 };

export function waveUniforms(W, P) {
  for (let i = 0; i < NW; i++) {
    const k = (2 * Math.PI) / LAM[i], a = waves.dir + OFF[i];
    W[i].set(Math.sin(a), Math.cos(a), k, AMP[i] * waves.scale);
    P[i].set(Math.sqrt(G * k), i * 1.7);
  }
}

const out = { x: 0, z: 0, y: 0 };
function sample(x, z, t) {
  let dx = 0, dz = 0, y = 0;
  for (let i = 0; i < NW; i++) {
    const k = (2 * Math.PI) / LAM[i], a = waves.dir + OFF[i], A = AMP[i] * waves.scale;
    const Dx = Math.sin(a), Dz = Math.cos(a);
    const th = k * (Dx * x + Dz * z) - Math.sqrt(G * k) * t + i * 1.7;
    const c = Math.cos(th);
    dx += Dx * waves.sharp * A * c; dz += Dz * waves.sharp * A * c; y += A * Math.sin(th);
  }
  out.x = dx; out.z = dz; out.y = y; return out;
}
export function waveHeight(x, z, t = waves.time) {
  let px = x, pz = z;
  for (let i = 0; i < 3; i++) { const o = sample(px, pz, t); px = x - o.x; pz = z - o.z; }
  return sample(px, pz, t).y;
}

export const WAVE_GLSL = /* glsl */`
uniform vec4 uW[${NW}]; uniform vec2 uP[${NW}]; uniform float uTime; uniform float uSharp;
vec3 gerst(vec2 p, float dist){
  vec3 r = vec3(0.);
  for(int i=0;i<${NW};i++){
    float k=uW[i].z, A=uW[i].w, lam=6.2831853/k;
    float f = 1.-smoothstep(lam*3.5, lam*9., dist);
    float th = k*dot(uW[i].xy,p) - uP[i].x*uTime + uP[i].y;
    float c=cos(th);
    r.xz += uW[i].xy*(uSharp*A*c*f); r.y += A*sin(th)*f;
  }
  return r;
}`;
