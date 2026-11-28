import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { createShoreRing } from './ocean.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------- GÖKYÜZÜ ----------------
export function createSky(renderer, scene) {
  const sky = new Sky(); sky.scale.setScalar(40000); sky.renderOrder = -10; scene.add(sky);
  sky.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'float mx = max(texColor.r, max(texColor.g, texColor.b)); texColor *= min(1.0, 1.3 / mx); gl_FragColor = vec4( texColor, 1.0 );'); };
  const su = sky.material.uniforms;
  su.showSunDisc.value = 0; su.turbidity.value = 4.5; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.82;

  const cloudMat = new THREE.ShaderMaterial({
    transparent: false, depthWrite: false, depthTest: false, blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(.3, .4, .6) }, uCover: { value: 0.5 }, uDark: { value: 0 }, uWind: { value: new THREE.Vector2(0, 1) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uCover,uDark; uniform vec3 uSun,uSunCol,uAmb; uniform vec2 uWind; varying vec3 vW;
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
      void main(){
        float dist = length(vW.xz-cameraPosition.xz);
        vec2 p = vW.xz*0.00028 + uWind*uTime*0.0016;
        float d = fbm(p), d2 = fbm(p + uSun.xz*0.025);
        float a = smoothstep(uCover, uCover+0.22, d);
        float lit = clamp(0.55 + (d-d2)*9., 0., 1.);
        vec3 sunC = uSunCol*(1.3);
        vec3 col = mix(uAmb*0.75, sunC, lit*(1.-0.5*uDark)) ;
        col = mix(col, col*0.45, uDark*smoothstep(uCover,uCover+0.5,d));
        a *= 1.-smoothstep(25000.,75000.,dist);
        gl_FragColor = vec4(col, a*0.92);
      }`,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(150000, 150000), cloudMat);
  clouds.rotation.x = -Math.PI / 2; clouds.position.y = 1700; clouds.renderOrder = -9; clouds.frustumCulled = false; scene.add(clouds);

  // yıldızlar
  const sp = new Float32Array(2200 * 3); for (let i = 0; i < 2200; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.98 + 0.02; v.normalize().multiplyScalar(30000); sp.set([v.x, v.y, v.z], i * 3); }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
  stars.renderOrder = -11; stars.frustumCulled = false; scene.add(stars);

  const gc = document.createElement('canvas'); gc.width = gc.height = 256; { const g = gc.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.035, 'rgba(255,255,255,1)'); r.addColorStop(0.06, 'rgba(255,255,255,.55)'); r.addColorStop(0.18, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  sunSprite.scale.setScalar(9000); sunSprite.renderOrder = 2; sunSprite.frustumCulled = false; scene.add(sunSprite);
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cubeCam = new THREE.CubeCamera(1, 90000, cubeRT);
  scene.add(cubeCam);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const sunDir = new THREE.Vector3(), sunCol = new THREE.Color(), amb = new THREE.Color();
  const api = {
    sky, sunSprite, clouds, stars, cubeRT, sunDir, sunCol, day: 1, night: 0, elev: 0.5, hidden: [],
    setSun(hour) {
      const el = (52 * Math.PI / 180) * Math.sin(((hour - 6) / 12) * Math.PI) + (hour > 6 && hour < 18 ? 0 : 0);
      const az = ((hour - 6) / 12) * Math.PI + 0.9; // doğu -> batı
      sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
      su.sunPosition.value.copy(sunDir); api.elev = el;
      const k = sstep(-0.02, 0.45, sunDir.y);
      sunCol.setRGB(1.0, 0.45 + 0.5 * k, 0.2 + 0.72 * k);
      api.day = sstep(-0.1, 0.1, sunDir.y); api.night = 1 - sstep(-0.22, 0.02, sunDir.y);
      amb.setRGB(0.35, 0.5, 0.8).multiplyScalar(0.2 + 0.8 * api.day).lerp(new THREE.Color(0.9, 0.5, 0.35), (1 - k) * api.day * 0.5);
      cloudMat.uniforms.uSun.value.copy(sunDir); cloudMat.uniforms.uSunCol.value.copy(sunCol).multiplyScalar(0.25 + 0.75 * api.day); cloudMat.uniforms.uAmb.value.copy(amb);
      stars.material.opacity = Math.min(1, api.night * 1.3);
    },
    setWeather(cover, dark, wind) { cloudMat.uniforms.uCover.value = cover; cloudMat.uniforms.uDark.value = dark; cloudMat.uniforms.uWind.value.set(Math.sin(wind), Math.cos(wind)); },
    follow(cam, time) { sunSprite.position.copy(cam.position).addScaledVector(sunDir, 20000); sunSprite.material.color.copy(sunCol).multiplyScalar(2.2 * api.day + 0.0); sunSprite.visible = sunDir.y > -0.08; sky.position.copy(cam.position); stars.position.copy(cam.position); clouds.position.x = cam.position.x; clouds.position.z = cam.position.z; cloudMat.uniforms.uTime.value = time; },
    captureEnv(cam) {
      for (const o of api.hidden) o.visible = false; stars.visible = false;
      cubeCam.position.set(cam.position.x, 4, cam.position.z); cubeCam.update(renderer, scene);
      for (const o of api.hidden) o.visible = true; stars.visible = true;
      if (envRT) envRT.dispose(); envRT = pmrem.fromCubemap(cubeRT.texture); scene.environment = envRT.texture;
    },
  };
  return api;
}

// ---------------- ADALAR ----------------
function vnoise(x, z, seed) {
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return (h(ix, iz) * (1 - fx) + h(ix + 1, iz) * fx) * (1 - fz) + (h(ix, iz + 1) * (1 - fx) + h(ix + 1, iz + 1) * fx) * fz;
}
const fbm = (x, z, s) => vnoise(x, z, s) * 0.5 + vnoise(x * 2.1, z * 2.1, s + 1) * 0.25 + vnoise(x * 4.3, z * 4.3, s + 2) * 0.125 + vnoise(x * 8.7, z * 8.7, s + 3) * 0.0625;

export const ISLANDS = [
  { x: 650, z: 900, R: 260, peak: 70, seed: 1 }, { x: -900, z: 1500, R: 380, peak: 110, seed: 2 }, { x: 1700, z: 300, R: 200, peak: 45, seed: 3 },
  { x: -1500, z: -500, R: 300, peak: 85, seed: 4 }, { x: 300, z: -1900, R: 340, peak: 95, seed: 5 }, { x: 2100, z: 2300, R: 450, peak: 130, seed: 6 },
  { x: -2500, z: 2300, R: 240, peak: 55, seed: 7 }, { x: -300, z: 3300, R: 300, peak: 75, seed: 8 },
];
export function islandHeight(I, x, z) {
  const dx = x - I.x, dz = z - I.z, d = Math.hypot(dx, dz);
  const warp = 1 + (fbm(x * 0.006, z * 0.006, I.seed) - 0.5) * 0.9;
  const t = d / (I.R * warp);
  let h = I.peak * (1 - Math.pow(t, 1.7)) * (0.55 + 0.9 * fbm(x * 0.012 + 5, z * 0.012, I.seed + 9));
  if (t < 1) h += 3 - 3 * t * t;
  if (h > -1 && h < 4) h = h * 0.55 + (h > 0 ? 0.6 : 0); // sahil düzlüğü
  return Math.max(h, -25);
}
export function terrainAt(x, z) {
  let m = -100;
  for (const I of ISLANDS) { if (Math.hypot(x - I.x, z - I.z) < I.R * 2) m = Math.max(m, islandHeight(I, x, z)); }
  return m;
}

export function createIslands(scene, oceanUniforms) {
  const group = new THREE.Group(); const treeGeo = new THREE.ConeGeometry(1.7, 7, 6); treeGeo.translate(0, 3.5, 0);
  const treeMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const trunkCache = [];
  for (const I of ISLANDS) {
    const ext = I.R * 1.9, N = 150, g = new THREE.PlaneGeometry(ext * 2, ext * 2, N, N); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + I.x, z = p.getZ(i) + I.z; p.setY(i, islandHeight(I, x, z)); p.setX(i, x); p.setZ(i, z); }
    g.computeVertexNormals(); const nrm = g.attributes.normal;
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i), slope = 1 - nrm.getY(i), n = vnoise(p.getX(i) * 0.08, p.getZ(i) * 0.08, 3) * 0.2;
      if (h < 0.2) c.setRGB(0.55, 0.5, 0.36); else if (h < 3.2) c.setRGB(0.82 - n, 0.74 - n, 0.52 - n);
      else if (slope > 0.34 || h > I.peak * 0.8) c.setRGB(0.36 + n, 0.33 + n, 0.3 + n);
      else c.setRGB(0.12 + n * 0.5, 0.26 + n * 0.8, 0.07);
      if (h > I.peak * 0.93) c.setRGB(0.85, 0.87, 0.9);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.receiveShadow = true; group.add(m);
    // ağaçlar
    const pts = []; let sd = I.seed * 99;
    for (let k = 0; k < 7000 && pts.length < 450; k++) { sd = (sd * 16807) % 2147483647; const a = sd / 2147483647; sd = (sd * 16807) % 2147483647; const b = sd / 2147483647;
      const x = I.x + (a * 2 - 1) * ext * 0.8, z = I.z + (b * 2 - 1) * ext * 0.8, h = islandHeight(I, x, z);
      if (h < 5 || h > I.peak * 0.62) continue; const s = 1 - Math.min(1, Math.hypot(islandHeight(I, x + 3, z) - h, islandHeight(I, x, z + 3) - h) / 4); if (s < 0.5) continue;
      if (fbm(x * 0.02, z * 0.02, 11) < 0.42) continue; pts.push([x, h, z]); }
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, pts.length); trees.castShadow = true; const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color();
    pts.forEach(([x, h, z], i) => { const s = 0.8 + ((x * 13 + z * 7) % 1 + 1) % 1 * 1.0; mm.compose(new THREE.Vector3(x, h - 0.5, z), q, new THREE.Vector3(s, s * (0.9 + ((x * 3.1) % 0.5)), s)); trees.setMatrixAt(i, mm); cc.setRGB(0.05 + (i % 5) * 0.012, 0.2 + (i % 7) * 0.02, 0.06); trees.setColorAt(i, cc); });
    group.add(trees);
    // kıyı çizgisi (h=0)
    const contour = []; contour.cx = I.x; contour.cz = I.z;
    for (let k = 0; k < 160; k++) { const a = (k / 160) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let r = I.R * 1.8; for (; r > 0; r -= 2) if (islandHeight(I, I.x + dx * r, I.z + dz * r) > 0.05) break; contour.push({ x: I.x + dx * (r + 1), z: I.z + dz * (r + 1) }); }
    I.contour = contour; group.add(createShoreRing(contour, oceanUniforms));
  }
  scene.add(group); return group;
}

// ---------------- SIÇRAMA PARÇACIKLARI ----------------
export function createSpray(count = 2500) {
  const pos = new Float32Array(count * 3), life = new Float32Array(count), size = new Float32Array(count), vel = new Float32Array(count * 3), max = new Float32Array(count);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aLife', new THREE.BufferAttribute(life, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uScale: { value: 400 }, uDay: { value: 1 } },
    vertexShader: `attribute float aLife; attribute float aSize; varying float vL; uniform float uScale; void main(){ vL=aLife; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize = aLife>0. ? aSize*uScale/-mv.z : 0.; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vL; uniform float uDay; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.1,d)*vL*0.55; if(a<.01) discard; gl_FragColor=vec4(vec3(.92,.95,.97)*(0.2+0.8*uDay),a); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 3; let cur = 0;
  return {
    points: pts, material: m,
    emit(x, y, z, vx, vy, vz, s, l) { const i = cur++ % count; pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = 1; max[i] = l; size[i] = s; },
    update(dt) {
      for (let i = 0; i < count; i++) { if (life[i] <= 0) continue; life[i] -= dt / max[i]; if (life[i] <= 0) { life[i] = 0; continue; }
        vel[i * 3 + 1] -= 9.8 * dt; vel[i * 3] *= 1 - dt * 0.8; vel[i * 3 + 2] *= 1 - dt * 0.8;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; size[i] += dt * 1.5; if (pos[i * 3 + 1] < -0.5) life[i] = 0; }
      g.attributes.position.needsUpdate = g.attributes.aLife.needsUpdate = g.attributes.aSize.needsUpdate = true;
    },
  };
}
