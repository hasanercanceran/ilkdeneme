import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { waves, waveHeight } from './waves.js';
import { createOcean } from './ocean.js';
import { createShip } from './ship.js';
import { createSky, createIslands, createSpray, terrainAt, ISLANDS } from './world.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.environmentIntensity = 0.7;
const camera = new THREE.PerspectiveCamera(60, 1, 0.4, 100000); scene.add(camera);

const sky = createSky(renderer, scene);
const ocean = createOcean(sky.cubeRT.texture); scene.add(ocean.mesh);
const islands = createIslands(scene, ocean.uniforms);
const shipM = createShip(); scene.add(shipM.root);
const spray = createSpray(); scene.add(spray.points);
sky.hidden = [sky.sunSprite, ocean.mesh, shipM.root, islands, spray.points];

const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8aa4ff, 0); scene.add(moon);
const hemi = new THREE.HemisphereLight(0x9bbcff, 0x14323f, 0.5); scene.add(hemi);

let composer, bloom, quality = 2, bloomOn = true;
function resize() {
  const pr = [0.7, 1, Math.min(devicePixelRatio, 2)][quality]; renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  const rt = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, { type: THREE.HalfFloatType, samples: quality ? 4 : 0 });
  if (composer) composer.dispose();
  composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.7, 1.6); bloom.enabled = bloomOn; composer.addPass(bloom);
  composer.addPass(new OutputPass());
  spray.material.uniforms.uScale.value = innerHeight * pr * 0.9;
  sun.shadow.mapSize.set([1024, 2048, 3072][quality], [1024, 2048, 3072][quality]); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
addEventListener('resize', resize); resize();

// ---------- oyun durumu ----------
const S = {
  x: 0, z: 0, heading: 0.0, speed: 0, rudder: 0, yawRate: 0, trim: 0.65, anchor: false, windAngle: 1.9, windTarget: 1.9, windSpeed: 11,
  sea: parseInt(q.get('s') || '3'), hour: parseFloat(q.get('h') || '16.8'), heave: 0, hv: 0, pitch: 0, pv: 0, roll: 0, rv: 0, heel: 0, shake: 0,
  cam: 0, yawO: 0, pitchO: 0.22, dist: 58, camHead: 0, lastDrag: -99, trailDist: 0, lastEnv: -99, wasHour: -1, luff: 0, power: 0, phi: 1.5, started: false, paused: false, mute: false,
};
const SEA = [null, { w: 0.3, wind: 5, cover: 0.42, dark: 0 }, { w: 0.6, wind: 8, cover: 0.52, dark: 0.05 }, { w: 1.0, wind: 11, cover: 0.58, dark: 0.15 }, { w: 1.5, wind: 16, cover: 0.68, dark: 0.45 }, { w: 2.1, wind: 22, cover: 0.78, dark: 0.85 }];
S.heading = parseFloat(q.get('hd') || '0'); S.x = parseFloat(q.get('x') || '0'); S.z = parseFloat(q.get('z') || '0');
let audio = null, time = 0;
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyC') { S.cam = (S.cam + 1) % 2; setCamMode(); }
  if (e.code.startsWith('Digit') && +e.key >= 1 && +e.key <= 5) S.sea = +e.key;
  if (e.code === 'KeyR') S.windTarget += Math.PI / 4;
  if (e.code === 'KeyB') { bloomOn = !bloomOn; bloom.enabled = bloomOn; }
  if (e.code === 'KeyG') { quality = (quality + 1) % 3; resize(); $('qual').textContent = ['Düşük', 'Orta', 'Yüksek'][quality]; }
  if (e.code === 'KeyH') $('help').classList.toggle('hide');
  if (e.code === 'KeyP') $('hud').classList.toggle('hide');
  if (e.code === 'KeyM') { S.mute = !S.mute; audio && audio.mute(S.mute); }
  if (e.code === 'KeyF') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.code === 'Space') { S.anchor = !S.anchor; }
  if (e.code === 'Escape') { S.paused = !S.paused; $('pause').classList.toggle('hide', !S.paused); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = false;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = true; renderer.domElement.setPointerCapture(e.pointerId); });
addEventListener('pointerup', () => (drag = false));
addEventListener('pointermove', (e) => { if (!drag) return; S.yawO -= e.movementX * 0.005; S.pitchO = clamp(S.pitchO + e.movementY * 0.004, -0.15, 1.2); S.lastDrag = time; });
renderer.domElement.addEventListener('wheel', (e) => { S.dist = clamp(S.dist * (1 + Math.sign(e.deltaY) * 0.08), 22, 160); e.preventDefault(); }, { passive: false });
function setCamMode() { if (S.cam === 1) { shipM.root.add(camera); camera.position.set(1.0, shipM.deckY(-9.6) + 2.05, -9.9); S.yawO = 0; S.pitchO = 0; } else { scene.add(camera); S.pitchO = 0.22; S.yawO = 0; } }

$('go').onclick = () => { S.started = true; $('start').classList.add('hide'); try { audio = createAudio(); } catch (e) { } };
if (q.has('go')) { S.started = true; $('start').classList.add('hide'); }

// ---------- yardımcılar ----------
const polar = [[0, 0], [0.5, 0.0], [0.78, 0.42], [1.05, 0.7], [1.57, 0.95], [2.1, 1.0], [2.6, 0.93], [3.14, 0.7]];
function polarF(a) { for (let i = 1; i < polar.length; i++) if (a <= polar[i][0]) { const [a0, v0] = polar[i - 1], [a1, v1] = polar[i]; const t = (a - a0) / (a1 - a0); return lerp(v0, v1, t * t * (3 - 2 * t)); } return polar[polar.length - 1][1]; }
const v3 = new THREE.Vector3();
function spring(x, v, target, w, z, dt) { const a = (target - x) * w * w - 2 * z * w * v; v += a * dt; return [x + v * dt, v]; }

// ---------- HUD ----------
const mini = $('mini').getContext('2d'); const compass = $('compass');
(function buildCompass() { let h = ''; for (let d = -540; d <= 900; d += 15) { const n = ((d % 360) + 360) % 360, lab = { 0: 'K', 90: 'D', 180: 'G', 270: 'B' }[n] || (n % 45 === 0 ? n : ''); h += `<i style="left:${d * 4}px" class="${n % 90 === 0 ? 'c' : ''}">${lab}</i>`; } $('tape').innerHTML = h; })();
function drawMini() {
  const W = 200, sc = 0.085; mini.clearRect(0, 0, W, W); mini.save(); mini.translate(W / 2, W / 2); mini.beginPath(); mini.arc(0, 0, W / 2 - 1, 0, 7); mini.fillStyle = 'rgba(8,30,48,.78)'; mini.fill(); mini.clip();
  mini.rotate(-S.heading);
  for (const I of ISLANDS) { if (!I.contour) continue; mini.beginPath(); I.contour.forEach((p, i) => { const x = (p.x - S.x) * sc, y = -(p.z - S.z) * sc; i ? mini.lineTo(x, y) : mini.moveTo(x, y); }); mini.closePath(); mini.fillStyle = '#6f8f4f'; mini.fill(); mini.strokeStyle = '#d8cfa4'; mini.stroke(); }
  mini.restore(); mini.save(); mini.translate(W / 2, W / 2);
  mini.fillStyle = '#ffd35a'; mini.beginPath(); mini.moveTo(0, -9); mini.lineTo(6, 8); mini.lineTo(0, 4); mini.lineTo(-6, 8); mini.closePath(); mini.fill();
  const wr = S.windAngle - S.heading; mini.strokeStyle = '#8fe3ff'; mini.lineWidth = 2; mini.beginPath(); const ex = Math.sin(wr) * 30, ey = -Math.cos(wr) * 30; mini.moveTo(-ex, -ey - 0); mini.lineTo(ex, ey); mini.stroke();
  mini.beginPath(); mini.moveTo(ex, ey); mini.lineTo(ex - Math.sin(wr - 0.5) * 9, ey + Math.cos(wr - 0.5) * 9); mini.moveTo(ex, ey); mini.lineTo(ex - Math.sin(wr + 0.5) * 9, ey + Math.cos(wr + 0.5) * 9); mini.stroke();
  mini.restore();
}
const fmtHour = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
function hud() {
  const hd = ((S.heading * 180 / Math.PI) % 360 + 360) % 360;
  $('spd').textContent = (S.speed * 1.944).toFixed(1); $('hdg').textContent = String(Math.round(hd)).padStart(3, '0') + '°';
  $('tape').style.transform = `translateX(${-hd * 4}px)`;
  $('trimv').style.width = (S.trim * 100) + '%'; $('trimt').textContent = Math.round(S.trim * 100) + '%';
  $('rud').style.left = (50 + S.rudder * 50) + '%';
  $('wnd').textContent = (S.windSpeed * 1.944).toFixed(0) + ' kn'; $('sea').textContent = ['', 'Sakin', 'Hafif', 'Orta', 'Dalgalı', 'Fırtına'][S.sea]; $('clk').textContent = fmtHour(S.hour);
  const pp = Math.round(S.phi * 180 / Math.PI); $('pos').textContent = S.phi < 0.6 ? 'Rüzgâra karşı (yelken çırpıyor!)' : S.phi < 1.2 ? 'Orsa' : S.phi < 2.0 ? 'Apaz / Lodos' : S.phi < 2.7 ? 'Geniş apaz' : 'Pupa';
  $('anc').classList.toggle('hide', !S.anchor); drawMini();
}

// ---------- ana döngü ----------
const clock = new THREE.Clock(); let hudT = 0, wasCol = false;
const fwd = new THREE.Vector2(), port = new THREE.Vector2();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05); if (S.paused || !S.started && !q.has('go')) { composer.render(); return; }
  time += dt; waves.time = time;

  // hava / deniz durumu
  const T = SEA[S.sea]; waves.scale = lerp(waves.scale, T.w, 1 - Math.exp(-dt * 0.5));
  S.windSpeed = lerp(S.windSpeed, T.wind, 1 - Math.exp(-dt * 0.4)); S.windAngle += angDiff(S.windTarget, S.windAngle) * (1 - Math.exp(-dt * 0.5));
  S.windAngle += Math.sin(time * 0.013) * 0.0015; waves.dir = S.windAngle;
  const gust = 1 + 0.1 * Math.sin(time * 0.37) + 0.06 * Math.sin(time * 1.31 + 1);
  if (keys.has('KeyQ')) S.hour = (S.hour - dt * 1.2 + 24) % 24; if (keys.has('KeyE')) S.hour = (S.hour + dt * 1.2) % 24;
  if (Math.abs(S.hour - S.wasHour) > 1e-4) { sky.setSun(S.hour); S.wasHour = S.hour; S.lastEnv = Math.min(S.lastEnv, time - 0.4); }
  sky.setWeather(lerp(sky.cover || 0.5, T.cover, 0.02), lerp(sky.dk || 0, T.dark, 0.02), S.windAngle); sky.cover = lerp(sky.cover || 0.5, T.cover, 0.02); sky.dk = lerp(sky.dk || 0, T.dark, 0.02);

  // giriş
  const L = keys.has('KeyA') || keys.has('ArrowLeft'), R = keys.has('KeyD') || keys.has('ArrowRight');
  const target = (L ? 1 : 0) - (R ? 1 : 0); S.rudder += clamp(target - S.rudder, -dt * (target ? 1.1 : 0.7), dt * (target ? 1.1 : 0.7));
  if (keys.has('KeyW') || keys.has('ArrowUp')) S.trim = clamp(S.trim + dt * 0.35, 0, 1); if (keys.has('KeyS') || keys.has('ArrowDown')) S.trim = clamp(S.trim - dt * 0.35, 0, 1);

  // rüzgâr geometrisi
  fwd.set(Math.sin(S.heading), Math.cos(S.heading)); port.set(Math.cos(S.heading), -Math.sin(S.heading));
  const wt = new THREE.Vector2(Math.sin(S.windAngle), Math.cos(S.windAngle));
  const wx = wt.dot(port), wz = wt.dot(fwd); const phi = Math.acos(clamp(-wz, -1, 1)); S.phi = phi;
  const pol = polarF(phi), W = S.windSpeed * gust;
  const vt = S.anchor ? 0 : 0.62 * W * pol * S.trim * (1 - 0.18 * Math.abs(S.rudder)) * (1 - 0.06 * waves.scale);
  const tau = S.anchor ? 3 : vt > S.speed ? 7 : 11; S.speed += (vt - S.speed) * (1 - Math.exp(-dt / tau)); if (S.anchor) S.speed *= 1 - dt * 0.25;
  S.power = clamp(pol * S.trim * (W / 14), 0, 1) * (S.anchor ? 0.4 : 1);
  S.luff = clamp(1 - (phi - 0.35) / 0.35, 0, 1) * (S.trim > 0.15 ? 1 : 0.3);
  const yawT = S.rudder * 0.2 * clamp(S.speed / 3.5, 0, 1) * (0.5 + 0.5 * clamp(S.speed / 2, 0, 1)); // rad/s
  S.yawRate += (yawT - S.yawRate) * (1 - Math.exp(-dt * 0.9)); S.heading += S.yawRate * dt;
  S.x += Math.sin(S.heading) * S.speed * dt; S.z += Math.cos(S.heading) * S.speed * dt;

  // adalarla çarpışma
  let hit = false;
  for (const [lz, lx] of [[14, 0], [7, 0], [0, 0], [-8, 0], [-14, 0], [0, 4], [0, -4]]) {
    const px = S.x + fwd.x * lz + port.x * lx, pz = S.z + fwd.y * lz + port.y * lx, h = terrainAt(px, pz);
    if (h > -2.6) { hit = true; const g = new THREE.Vector2(terrainAt(px + 4, pz) - terrainAt(px - 4, pz), terrainAt(px, pz + 4) - terrainAt(px, pz - 4)); if (g.lengthSq() < 1e-6) g.set(Math.random() - 0.5, Math.random() - 0.5); g.normalize().multiplyScalar(-1);
      S.x += g.x * dt * 8; S.z += g.y * dt * 8; S.speed *= 1 - dt * 1.5; }
  }
  if (hit && !wasCol) { audio && audio.thump(); S.shake = Math.min(1, S.speed / 4 + 0.3); } wasCol = hit;

  // dalga hareketi (yüzdürme)
  const pS = (lz, lx) => waveHeight(S.x + fwd.x * lz + port.x * lx, S.z + fwd.y * lz + port.y * lx, time);
  const hb = pS(13, 0), hs = pS(-13, 0), hp = pS(0, 4.5), hst = pS(0, -4.5), hc = pS(0, 0);
  const tHeave = (hb + hs + hp + hst + hc * 2) / 6 - 0.35 - S.speed * 0.01;
  const tPitch = -Math.atan2(hb - hs, 26) * 0.95, tRoll = Math.atan2(hp - hst, 9) * 0.8;
  const sx = wx >= 0 ? 1 : -1; const heelT = -sx * clamp(S.power * Math.abs(Math.sin(phi)) * 0.28 * (0.5 + W / 20), 0, 0.42) - S.yawRate * S.speed * 0.012;
  S.heel = lerp(S.heel, heelT, 1 - Math.exp(-dt * 0.8));
  [S.heave, S.hv] = spring(S.heave, S.hv, tHeave, 3.2, 0.75, dt); [S.pitch, S.pv] = spring(S.pitch, S.pv, tPitch, 2.6, 0.6, dt); [S.roll, S.rv] = spring(S.roll, S.rv, tRoll + S.heel, 2.0, 0.55, dt);
  S.shake *= Math.exp(-dt * 3);
  const ship = shipM.root; ship.position.set(S.x, S.heave, S.z); ship.rotation.set(S.pitch + Math.sin(time * 50) * S.shake * 0.004, S.heading, S.roll + Math.sin(time * 40) * S.shake * 0.005);
  shipM.update({ trim: S.trim, rudder: S.rudder, wx, wz, phi, power: S.power, luff: S.luff, t: time, night: sky.night });

  // iz + sıçrama
  S.trailDist += S.speed * dt;
  if (S.trailDist > 3.5) { S.trailDist = 0; const sx2 = S.x - fwd.x * 12, sz2 = S.z - fwd.y * 12; ocean.addTrail(sx2, sz2, time); ocean.addTrail(S.x - fwd.x * 4 + port.x * 3.2, S.z - fwd.y * 4 + port.y * 3.2, time - 12); ocean.addTrail(S.x - fwd.x * 4 - port.x * 3.2, S.z - fwd.y * 4 - port.y * 3.2, time - 12); }
  const rate = (S.speed * S.speed * 0.9 + Math.max(0, -S.pv) * 6 * S.speed) * dt * (0.6 + waves.scale * 0.5);
  for (let i = 0, n = rate; i < n; i++) { if (Math.random() > n - i && n - i < 1) break; const side = Math.random() < 0.5 ? -1 : 1, bz = 11 + Math.random() * 3.5;
    const bxw = S.x + fwd.x * bz + port.x * side * 0.3, bzw = S.z + fwd.y * bz + port.y * side * 0.3; const y = waveHeight(bxw, bzw, time) + 0.4;
    const out = 2 + Math.random() * 4 + S.speed * 0.3; spray.emit(bxw, y, bzw, port.x * side * out + fwd.x * S.speed * 0.5, 2.5 + Math.random() * 4 + S.speed * 0.3, port.y * side * out + fwd.y * S.speed * 0.5, 0.7 + Math.random() * 0.8, 0.9 + Math.random() * 0.8); }
  if (waves.scale > 0.9) for (let i = 0; i < waves.scale * dt * 25; i++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 30, wxw = S.x + Math.cos(a) * r, wzw = S.z + Math.sin(a) * r; if (waveHeight(wxw + 0.1, wzw, time) - waveHeight(wxw - 0.1, wzw, time) > 0.4 * waves.scale) spray.emit(wxw, waveHeight(wxw, wzw, time), wzw, Math.sin(S.windAngle) * 4, 1 + Math.random() * 2, Math.cos(S.windAngle) * 4, 1.2, 1.2); }
  spray.update(dt);

  // kamera
  if (S.cam === 0) {
    if (time - S.lastDrag > 3) S.yawO *= Math.exp(-dt * 0.6);
    S.camHead += angDiff(S.heading, S.camHead) * (1 - Math.exp(-dt * 1.6));
    const a = S.camHead + Math.PI + S.yawO, cp = Math.cos(S.pitchO) * S.dist;
    const ty = 5 + S.heave * 0.4; camera.position.set(S.x + Math.sin(a) * cp, ty + Math.sin(S.pitchO) * S.dist + 3, S.z + Math.cos(a) * cp);
    camera.position.y = Math.max(camera.position.y, waveHeight(camera.position.x, camera.position.z, time) + 2.2);
    camera.lookAt(S.x, ty + 4, S.z); camera.rotateZ(S.roll * 0.15);
  } else { camera.rotation.set(-S.pitchO * 0.8, Math.PI + S.yawO, 0, 'YXZ'); }
  camera.updateMatrixWorld(true);
  const cw = camera.getWorldPosition(v3.clone());

  // ışık / gökyüzü
  sky.follow({ position: cw }, time);
  if (time - S.lastEnv > 3) { sky.captureEnv({ position: cw }); S.lastEnv = time; }
  const d = sky.day, nt = sky.night;
  sun.color.copy(sky.sunCol); sun.intensity = 2.4 * d * (0.4 + 0.6 * sstep(0, 0.25, sky.sunDir.y)) * (1 - 0.5 * T.dark);
  sun.position.copy(ship.position).addScaledVector(sky.sunDir, 150); sun.target.position.copy(ship.position);
  moon.intensity = 0.35 * nt; moon.position.copy(ship.position).set(S.x - sky.sunDir.x * 100, Math.max(40, -sky.sunDir.y * 100), S.z - sky.sunDir.z * 100); moon.target.position.copy(ship.position);
  hemi.intensity = 0.15 + 0.5 * d; hemi.color.setRGB(0.6, 0.72, 1).multiplyScalar(0.6 + 0.4 * d);
  scene.environmentIntensity = 0.12 + 0.75 * d;
  renderer.toneMappingExposure = lerp(0.62, 1.1, nt) * (1 - 0.15 * T.dark);
  const u = ocean.uniforms; u.uSunDir.value.copy(sky.sunDir); u.uSunColor.value.copy(sky.sunCol); u.uDay.value = d * (1 - 0.35 * T.dark) + 0.04;
  u.uShip.value.set(S.x, S.z, fwd.x, fwd.y); u.uSpeedF.value = clamp(S.speed / 4, 0, 1);
  ocean.update(time, { x: cw.x, z: cw.z }); spray.material.uniforms.uDay.value = d + 0.05;

  if (audio) audio.update(time, { speed: S.speed, wind: W, sea: waves.scale / 2, luff: S.luff * (S.trim > 0.15 ? 1 : 0), heel: S.heel });
  composer.render();
  hudT += dt; if (hudT > 0.1) { hudT = 0; hud(); }
}
window.G = { bloom: () => bloom, S, scene, camera, renderer, sky, ship: shipM };
hud(); frame();
