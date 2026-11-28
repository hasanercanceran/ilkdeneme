import * as THREE from 'three';
import { NW, waves, waveUniforms, WAVE_GLSL } from './waves.js';

// Periyodik fraktal gürültüden normal haritası üretir (detay dalgacıkları + köpük kırıntısı).
function makeNormalTexture() {
  const N = 256, H = new Float32Array(N * N);
  let seed = 1337; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let o = 0, n = 4, amp = 1; o < 6; o++, n *= 2, amp *= 0.55) {
    const lat = new Float32Array(n * n).map(rnd);
    const L = (x, y) => lat[((y % n) + n) % n * n + ((x % n) + n) % n];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * n, fy = (y / N) * n, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const v = (L(ix, iy) * (1 - tx) + L(ix + 1, iy) * tx) * (1 - ty) + (L(ix, iy + 1) * (1 - tx) + L(ix + 1, iy + 1) * tx) * ty;
      H[y * N + x] += v * amp;
    }
  }
  const data = new Uint8Array(N * N * 4);
  const h = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (h(x - 1, y) - h(x + 1, y)) * 2.2, nz = (h(x, y - 1) - h(x, y + 1)) * 2.2;
    const i = (y * N + x) * 4;
    data[i] = Math.max(0, Math.min(255, 128 + nx * 127)); data[i + 1] = Math.max(0, Math.min(255, 128 + nz * 127));
    data[i + 2] = 255; data[i + 3] = Math.max(0, Math.min(255, (h(x, y) / 2.2) * 255));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

function polarGeometry(rings = 250, segs = 240, r0 = 1.5, r1 = 14000) {
  const pos = new Float32Array((rings + 1) * segs * 3), idx = [];
  for (let i = 0; i <= rings; i++) {
    const r = r0 * Math.pow(r1 / r0, i / rings);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, o = (i * segs + j) * 3;
      pos[o] = Math.cos(a) * r; pos[o + 1] = 0; pos[o + 2] = Math.sin(a) * r;
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + (j + 1) % segs, c = (i + 1) * segs + j, d = (i + 1) * segs + (j + 1) % segs;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g;
}

export const TRAIL_N = 64;
export function createOcean(envTexture) {
  const W = [], P = [], trail = [];
  for (let i = 0; i < NW; i++) { W.push(new THREE.Vector4()); P.push(new THREE.Vector2()); }
  for (let i = 0; i < TRAIL_N; i++) trail.push(new THREE.Vector3(0, 0, -1e4));
  const uniforms = {
    uW: { value: W }, uP: { value: P }, uTime: { value: 0 }, uSharp: { value: waves.sharp },
    uEnv: { value: envTexture }, uNormal: { value: makeNormalTexture() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) },
    uDay: { value: 1 }, uShip: { value: new THREE.Vector4(0, 0, 0, 1) }, uSpeedF: { value: 0 },
    uTrail: { value: trail }, uWaveAmp: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, depthWrite: true,
    vertexShader: /* glsl */`
      ${WAVE_GLSL}
      varying vec3 vWorld; varying vec2 vP0;
      void main(){
        vec4 w = modelMatrix*vec4(position,1.);
        vP0 = w.xz; float dist = length(w.xz-cameraPosition.xz);
        w.xyz += gerst(w.xz, dist);
        vWorld = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      ${WAVE_GLSL}
      uniform samplerCube uEnv; uniform sampler2D uNormal;
      uniform vec3 uSunDir, uSunColor; uniform float uDay, uSpeedF, uWaveAmp;
      uniform vec4 uShip; uniform vec3 uTrail[${TRAIL_N}];
      varying vec3 vWorld; varying vec2 vP0;
      void main(){
        float dist = length(vWorld-cameraPosition);
        vec3 V = normalize(cameraPosition-vWorld);
        // analitik Gerstner normali + sıçrama (jacobian) -> köpük
        vec3 n = vec3(0.,1.,0.); float jxx=1., jzz=1., jxz=0.;
        for(int i=0;i<${NW};i++){
          float k=uW[i].z, A=uW[i].w, lam=6.2831853/k;
          float f = 1.-smoothstep(lam*14., lam*40., dist);
          float th = k*dot(uW[i].xy,vP0) - uP[i].x*uTime + uP[i].y;
          float c=cos(th), s=sin(th); vec2 D=uW[i].xy; float ka=k*A*f;
          n.xz -= D*(ka*c); n.y -= uSharp*ka*s*0.35;
          jxx -= uSharp*ka*D.x*D.x*s; jzz -= uSharp*ka*D.y*D.y*s; jxz -= uSharp*ka*D.x*D.y*s;
        }
        float J = jxx*jzz - jxz*jxz;
        // ince detay
        vec2 uv1 = vWorld.xz*0.045 + vec2(uTime*0.017, uTime*0.011);
        vec2 uv2 = vWorld.xz*0.21 + vec2(-uTime*0.04, uTime*0.027);
        vec4 t1 = texture2D(uNormal, uv1), t2 = texture2D(uNormal, uv2);
        float dn = 1.-smoothstep(200., 1500., dist);
        n.xz += ((t1.xy-0.5)*0.9 + (t2.xy-0.5)*0.7)*(0.45+0.55*uWaveAmp)*dn;
        n = normalize(n);
        float nv = max(dot(n,V),0.001);
        float F = 0.02 + 0.98*pow(1.-nv, 5.);
        vec3 R = reflect(-V,n); R.y = max(R.y, 0.015);
        vec3 sky = textureCube(uEnv, R).rgb;
        // su gövdesi + yüzey altı saçılma
        float h = clamp((vWorld.y/(1.+uWaveAmp*1.6))*0.5+0.5, 0., 1.);
        vec3 deep = vec3(0.004,0.022,0.045), shallow = vec3(0.02,0.19,0.22);
        float sss = pow(max(dot(normalize(uSunDir+n*0.4), -V),0.), 3.)*smoothstep(0.35,1.,h);
        vec3 body = mix(deep, shallow, h*0.55 + sss*0.55)*(0.25+0.75*uDay)*(0.55+0.9*length(uSunColor)*0.35);
        vec3 col = mix(body, sky, F);
        float spec = pow(max(dot(R,uSunDir),0.), 900.)*60. + pow(max(dot(R,uSunDir),0.), 60.)*1.2;
        col += uSunColor*spec*uDay*smoothstep(0.,0.1,uSunDir.y);
        // köpük: dalga sırtı + gemi izi
        float foamTex = t1.a*0.6 + texture2D(uNormal, vWorld.xz*0.11).a*0.6;
        float foam = smoothstep(0.78,0.45,J)*smoothstep(0.2,0.8,foamTex+0.3*uWaveAmp);
        vec2 r = vWorld.xz-uShip.xy; float lo=dot(r,uShip.zw), la=dot(r,vec2(uShip.w,-uShip.z));
        if(abs(lo)<60. && abs(la)<30.){
          float e = length(vec2(lo/17.5, la/5.2));
          foam = max(foam, smoothstep(0.8,1.0,e)*smoothstep(1.7,1.05,e)*(0.25+0.75*uSpeedF)*smoothstep(0.1,0.7,foamTex));
        }
        float wk = 0.;
        for(int i=0;i<${TRAIL_N};i++){
          vec3 tp = uTrail[i]; float age = (uTime-tp.z)/38.;
          if(age>1. || age<0.) continue;
          vec2 dd = vWorld.xz-tp.xy; float d2 = dot(dd,dd); float wd = 2.2+age*10.;
          if(d2>wd*wd) continue;
          wk = max(wk, smoothstep(wd,wd*0.35,sqrt(d2))*(1.-age)*(1.-age*0.5));
        }
        foam = max(foam, wk*smoothstep(0.12,0.55,foamTex+0.15)*0.95);
        vec3 foamCol = vec3(0.86,0.9,0.92)*(0.18+0.9*uDay*length(uSunColor)*0.55);
        col = mix(col, foamCol, clamp(foam,0.,1.)*0.9);
        // atmosferik sis
        float fg = 1.-exp(-pow(dist*0.00021,1.15));
        vec3 fogc = textureCube(uEnv, normalize(vec3(-V.x,0.035,-V.z))).rgb;
        col = mix(col, fogc, clamp(fg,0.,1.));
        gl_FragColor = vec4(col,1.);
      }`,
  });
  const mesh = new THREE.Mesh(polarGeometry(), mat);
  mesh.frustumCulled = false; mesh.renderOrder = 0;
  let trailI = 0;
  return {
    mesh, uniforms,
    update(time, cam) {
      uniforms.uTime.value = time; uniforms.uSharp.value = waves.sharp; uniforms.uWaveAmp.value = waves.scale;
      waveUniforms(W, P); mesh.position.set(cam.x, 0, cam.z);
    },
    addTrail(x, z, t) { trail[trailI % TRAIL_N].set(x, z, t); trailI++; },
  };
}

// Kıyı köpüğü + sığ su halkası (adaların etrafında)
export function createShoreRing(contour, uniforms) {
  const n = contour.length, pos = [], edge = [], idx = [];
  const rows = [[-6, 0], [-1, 0.12], [2.5, 0.28], [10, 0.6], [30, 1]];
  for (const [off] of rows) for (let i = 0; i < n; i++) {
    const c = contour[i], d = Math.hypot(c.x - contour.cx, c.z - contour.cz);
    const nx = (c.x - contour.cx) / d, nz = (c.z - contour.cz) / d;
    pos.push(c.x + nx * off, 0, c.z + nz * off); edge.push(off);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n, c = (r + 1) * n + i, d = (r + 1) * n + (i + 1) % n; idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uW: uniforms.uW, uP: uniforms.uP, uTime: uniforms.uTime, uSharp: uniforms.uSharp, uNormal: uniforms.uNormal, uDay: uniforms.uDay },
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `${WAVE_GLSL} attribute float aEdge; varying float vE; varying vec2 vXZ;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vXZ=w.xz; float d=length(w.xz-cameraPosition.xz);
        w.xyz+=gerst(w.xz,d); w.y+=0.12; vE=aEdge; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime, uDay; uniform sampler2D uNormal; varying float vE; varying vec2 vXZ;
      void main(){
        float nz = texture2D(uNormal, vXZ*0.07+vec2(uTime*0.01,0.)).a;
        float surge = 0.5+0.5*sin(uTime*0.9 - vE*0.35 + nz*3.);
        float foam = exp(-pow((vE-1.5-surge*3.)/2.2,2.))*smoothstep(0.15,0.7,nz+0.2)*0.95 + smoothstep(-3.,-6.,vE)*0.0;
        float lag = (1.-smoothstep(0.,30.,vE))*0.55*smoothstep(-6.,-1.,vE);
        vec3 lagCol = vec3(0.05,0.55,0.55)*(0.25+0.75*uDay);
        vec3 col = mix(lagCol, vec3(0.88,0.92,0.93)*(0.2+0.8*uDay), clamp(foam,0.,1.));
        gl_FragColor = vec4(col, clamp(lag+foam,0.,1.)*smoothstep(-6.,-2.,vE));
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}
