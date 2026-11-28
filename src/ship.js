import * as THREE from 'three';

const ZS = -16, ZB = 15; // gövde başı/sonu
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const beam = (u) => (u < 0.5 ? 0.8 + 0.2 * Math.sin((u / 0.5) * Math.PI / 2) : Math.pow(1 - Math.pow((u - 0.5) / 0.5, 2.2), 0.75));
const keelD = (u) => 2.5 * (1 - 0.86 * sstep(0.6, 1, u)) * (0.88 + 0.12 * sstep(0, 0.2, u));
const sheerH = (u) => 2.3 + 1.25 * Math.pow(sstep(0.68, 1, u), 1.2) + 1.35 * (1 - sstep(0, 0.32, u));
const U = (z) => (z - ZS) / (ZB - ZS);
export const deckY = (z) => sheerH(Math.min(1, Math.max(0, U(z)))) - 1.1;
const HB = 4.4;

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function grain(g, w, h, a) { for (let i = 0; i < w * h / 30; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,235,200'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 14, 1); } }

function hullTexture() { // v: y=-3 (altta) .. +5 (üstte)
  return canvasTex(1024, 512, (g, w, h) => {
    const y2v = (y) => h - ((y + 3) / 8) * h;
    const band = (y0, y1, col) => { g.fillStyle = col; g.fillRect(0, y2v(y1), w, y2v(y0) - y2v(y1)); };
    band(-3.2, -0.35, '#5a1c14'); band(-0.35, -0.2, '#d8d2c0'); band(-0.2, 0.9, '#14171c');
    band(0.9, 1.25, '#c9a24a'); band(1.25, 2.3, '#14171c'); band(2.3, 2.45, '#c9a24a'); band(2.45, 5.2, '#2a1f17');
    grain(g, w, h, 0.25);
    for (let y = 0; y < h; y += 14) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, w, 1.5); for (let x = Math.random() * 90; x < w; x += 90 + Math.random() * 110) g.fillRect(x, y, 1.5, 14); }
    // porthole'ler
    for (let x = 60; x < w; x += 128) { g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(x, y2v(1.8) - 0, 11, 0, 7); g.fill(); g.fillStyle = '#05090d'; g.beginPath(); g.arc(x, y2v(1.8), 8, 0, 7); g.fill(); }
  });
}
function deckTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9b7a52'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const s = 100 + Math.random() * 40; g.fillStyle = `rgb(${s + 55},${s + 20},${s - 25})`; g.fillRect(x, 0, 31, h); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + 31, 0, 1.5, h); for (let y = Math.random() * 200; y < h; y += 150 + Math.random() * 150) g.fillRect(x, y, 32, 1.5); }
    grain(g, w, h, 0.3);
  });
}
function sailTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e4dcc4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '120,100,70' : '255,250,235'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    g.fillStyle = 'rgba(90,70,40,0.35)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1.5);
    for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 1.5, h);
  });
}

export function createShip() {
  const root = new THREE.Group(); root.rotation.order = 'YXZ';
  const mats = {
    hull: new THREE.MeshStandardMaterial({ map: hullTexture(), roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide }),
    deck: new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5b4029, roughness: 0.75 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x2b1e14, roughness: 0.7 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb48a3c, roughness: 0.35, metalness: 0.85 }),
    rope: new THREE.LineBasicMaterial({ color: 0x1a1612 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb050, emissiveIntensity: 0.1, roughness: 0.2 }),
    sail: new THREE.MeshStandardMaterial({ map: sailTexture(), color: 0xc9c2ac, roughness: 0.95, side: THREE.DoubleSide, emissive: 0x3a3426, emissiveIntensity: 0.25 }),
  };
  const add = (m, parent = root) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // ---- gövde ----
  const S = 44, M = 14;
  const section = (u, t, shrink = 0) => {
    const keel = keelD(u), sh = sheerH(u), hb = Math.max(0, HB * beam(u) - shrink);
    const y = -keel + (keel + sh) * t, w = t < 0.5 ? Math.pow(Math.sin((t / 0.5) * Math.PI / 2), 0.7) : 1 + 0.04 * (t - 0.5) / 0.5;
    return [hb * w, y];
  };
  const pos = [], uv = [], idx = [];
  const pushRow = (fn, cnt) => { const base = pos.length / 3; for (let j = 0; j <= cnt; j++) { const [x, y, z, a, b] = fn(j / cnt); pos.push(x, y, z); uv.push(a, b); } return base; };
  for (const side of [1, -1]) {
    const rows = [];
    for (let i = 0; i <= S; i++) {
      const u = i / S, z = ZS + u * (ZB - ZS);
      rows.push(pushRow((t) => { const [x, y] = section(u, t); return [side * x, y, z, z / 12, (y + 3) / 8]; }, M));
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < M; j++) { const a = rows[i] + j, b = rows[i + 1] + j; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // küpeşte iç duvarı (inşa)
  for (const side of [1, -1]) {
    const rows = [];
    for (let i = 0; i <= S; i++) {
      const u = i / S, z = ZS + u * (ZB - ZS), sh = sheerH(u), hb = Math.max(0, HB * beam(u) * 1.04 - 0.28);
      rows.push(pushRow((t) => [side * hb, sh - 1.1 + t * 1.1, z, z / 12, (sh - 1.1 + t * 1.1 + 3) / 8], 1));
    }
    for (let i = 0; i < S; i++) { const a = rows[i], b = rows[i + 1]; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    // küpeşte üst kapağı
    const top = [];
    for (let i = 0; i <= S; i++) {
      const u = i / S, z = ZS + u * (ZB - ZS), sh = sheerH(u), hb = HB * beam(u) * 1.04;
      top.push(pushRow((t) => [side * (hb - 0.28 + t * 0.28), sh, z, z / 12, 0.675], 1));
    }
    for (let i = 0; i < S; i++) { const a = top[i], b = top[i + 1]; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // transom (kıç aynalığı)
  { const base = pos.length / 3; for (const side of [1, -1]) for (let j = 0; j <= M; j++) { const [x, y] = section(0, j / M); pos.push(side * x, y, ZS); uv.push(0.5 + side * x / 12, (y + 3) / 8); }
    for (let j = 0; j < M; j++) { const a = base + j, b = base + M + 1 + j; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hullGeo.setIndex(idx);
  hullGeo.computeVertexNormals(); add(new THREE.Mesh(hullGeo, mats.hull));
  // güverte
  { const p = [], u2 = [], ix = [], rows = 60;
    for (let i = 0; i <= rows; i++) { const z = ZS + (i / rows) * (ZB - ZS), uu = U(z), hb = HB * beam(uu) * 1.04 - 0.28, y = sheerH(uu) - 1.1;
      for (let j = 0; j <= 8; j++) { const x = (j / 8 * 2 - 1) * hb; p.push(x, y, z); u2.push(x / 5, z / 7); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j, b = a + 9; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: mats.deck.map, roughness: 0.8, side: THREE.DoubleSide })); add(m); }

  // ---- kıç kamara ----
  const cabinZ0 = -15.2, cabinZ1 = -10, cy = deckY(-12.5);
  { const b = add(new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, cabinZ1 - cabinZ0), mats.wood)); b.position.set(0, cy + 1.2, (cabinZ0 + cabinZ1) / 2);
    const roof = add(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.22, cabinZ1 - cabinZ0 + 0.6), mats.darkWood)); roof.position.set(0, cy + 2.5, (cabinZ0 + cabinZ1) / 2);
    for (let i = -2; i <= 2; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.1), mats.glass); w.position.set(i * 1.35, cy + 1.45, cabinZ0 - 0.04); root.add(w);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.8), mats.glass); if (Math.abs(i) < 2) { w2.position.set(3.62 * (i < 0 ? -1 : 1), cy + 1.45, -12.5 + (i % 2) * 1.2); root.add(w2); } }
    const door = add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.1), mats.darkWood)); door.position.set(0, cy + 0.95, cabinZ1 + 0.03); }
  // dümen
  const wheel = new THREE.Group(); { const wy = deckY(-8.6) + 1.35;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 24), mats.darkWood); wheel.add(ring);
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45 , 5), mats.brass); sp.rotation.z = (i / 8) * Math.PI; wheel.add(sp);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 5), mats.darkWood); const a = (i / 8) * Math.PI * 2; h.position.set(Math.cos(a) * .74, Math.sin(a) * .74, 0); h.rotation.z = a - Math.PI / 2; wheel.add(h); }
    wheel.position.set(0, wy, -8.6); wheel.rotation.x = -0.35; root.add(wheel);
    const post = add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.5), mats.darkWood)); post.position.set(0, deckY(-8.6) + 0.65, -8.55);
    const bin = add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.9, 10), mats.brass)); bin.position.set(0, deckY(-7.4) + 0.45, -7.4); }
  // ambar kapakları, vinç, çıkrık
  for (const z of [3.6, 10.5]) { const hc = add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 2.8), mats.wood)); hc.position.set(0, deckY(z) + 0.25, z); }
  { const cap = add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.0, 10), mats.darkWood)); cap.position.set(0, deckY(12.6) + 0.5, 12.6); }
  // filika
  { const boat = add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mats.wood)); boat.scale.set(1.0, 0.55, 2.4); boat.rotation.x = Math.PI; boat.position.set(0, deckY(-6.5) + 0.2, 4.5 - 11); boat.visible = false; }
  // küpeşte direkleri (stanchion) + korkuluk
  { const pts = []; for (const side of [1, -1]) for (let i = 0; i <= 30; i++) { const z = ZS + 1 + (i / 30) * (ZB - ZS - 5), u = U(z), hb = HB * beam(u) * 1.04 - 0.14, y = sheerH(u); pts.push(side * hb, y, z, side * hb, y + 0.01, z); }
    const sp = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), mats.rope); root.add(sp); }

  // ---- direkler ----
  const mastDefs = [{ z: 8.0, h: 25, name: 'fore' }, { z: -1.3, h: 29, name: 'main' }, { z: -7.2, h: 20, name: 'miz' }];
  const mastTop = {};
  for (const m of mastDefs) {
    const y0 = deckY(m.z) - 0.5;
    const mesh = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, m.h + 0.5, 10), mats.wood)); mesh.position.set(0, y0 + (m.h + 0.5) / 2, m.z);
    mastTop[m.name] = { y: y0 + m.h, z: m.z, y0 };
    const top = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 1.2), mats.darkWood)); top.position.set(0, y0 + m.h * 0.42, m.z);
  }
  // bowsprit
  const bsprit = add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 11, 8), mats.wood));
  const bsBase = new THREE.Vector3(0, deckY(13) + 0.6, 12.5), bsTip = new THREE.Vector3(0, deckY(13) + 4.1, 23.0);
  bsprit.position.copy(bsBase).add(bsTip).multiplyScalar(0.5); bsprit.lookAt(bsTip); bsprit.rotateX(Math.PI / 2);

  // ---- yelkenler ----
  const NU = 10, NV = 8;
  function sailGeo(P) {
    const pos = new Float32Array((NU + 1) * (NV + 1) * 3), uv = new Float32Array((NU + 1) * (NV + 1) * 2), idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = j * (NU + 1) + i, p = P(i / NU, j / NV); pos.set(p, k * 3); uv.set([i / NU * 2, j / NV * 1.5], k * 2); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    g.userData.base = pos.slice(); return g;
  }
  const sails = [];
  function makeSail(P, parent, axis, shape) {
    const mesh = add(new THREE.Mesh(sailGeo(P), mats.sail), parent); mesh.frustumCulled = false;
    const s = { mesh, axis, shape, ph: Math.random() * 6 }; sails.push(s); return s;
  }
  const squares = [];
  const sqShape = (u, v) => Math.pow(Math.sin(Math.PI * u), 0.75) * Math.sin(Math.PI * 0.92 * v);
  const defs = [
    ['fore', [[9.5, 13, 6.4], [16.5, 10.5, 6.6], [22.2, 7, 4.6]]],
    ['main', [[10.5, 15, 7.4], [18.8, 12, 7.6], [25.4, 8.5, 5.2]]],
  ];
  for (const [mn, list] of defs) for (const [yy, w, h] of list) {
    const gr = new THREE.Group(); gr.position.set(0, mastTop[mn].y0 + yy, mastTop[mn].z); root.add(gr);
    const yard = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.6, 6), mats.wood)); yard.rotation.z = Math.PI / 2; gr.add(yard);
    const sl = makeSail((u, v) => [(u - 0.5) * w * (1 - 0.12 * v), -v * h, 0], gr, new THREE.Vector3(0, 0, 1), sqShape);
    sl.group = gr; sl.h = h; sl.w = w; sl.kind = 'sq'; squares.push(sl);
  }
  // kıç randa yelkeni (spanker)
  const spG = new THREE.Group(); const mz = mastTop.miz; spG.position.set(0, mz.y0 + 3.3, mz.z + 0.35); root.add(spG);
  { const boom = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 11.5, 6), mats.wood)); boom.rotation.z = Math.PI / 2; boom.position.x = 5.2; spG.add(boom);
    const sp = makeSail((u, v) => [u * 11 * (1 - 0.42 * v), v * 13.5 * (1 - 0.1 * u), 0], spG, new THREE.Vector3(0, 0, 1), (u, v) => Math.sin(0.85 * Math.PI * u) * Math.sin(0.92 * Math.PI * v));
    sp.kind = 'spanker'; sp.group = spG; }
  // flok yelkenleri
  const jibs = [];
  function jib(tack, head, clew) {
    const sl = makeSail((u, v) => { const x = tack.x + v * (head.x - tack.x) + u * (1 - v) * (clew.x - tack.x), y = tack.y + v * (head.y - tack.y) + u * (1 - v) * (clew.y - tack.y), z = tack.z + v * (head.z - tack.z) + u * (1 - v) * (clew.z - tack.z); return [x, y, z]; }, root, new THREE.Vector3(1, 0, 0), (u, v) => Math.sin(0.85 * Math.PI * u) * Math.sin(Math.PI * (0.1 + 0.8 * v)));
    sl.kind = 'jib'; jibs.push(sl);
  }
  jib(bsTip.clone().add(new THREE.Vector3(0, -0.2, -0.3)), new THREE.Vector3(0, mastTop.fore.y - 1.2, mastTop.fore.z + 0.5), new THREE.Vector3(0, mastTop.fore.y0 + 4.2, 11.6));
  jib(bsTip.clone().lerp(bsBase, 0.45), new THREE.Vector3(0, mastTop.fore.y - 6, mastTop.fore.z + 0.5), new THREE.Vector3(0, mastTop.fore.y0 + 3.5, 9.5));
  // iç flok / stay yelkeni ana-ön direk arası
  jib(new THREE.Vector3(0, mastTop.fore.y0 + 2.5, mastTop.fore.z - 0.6), new THREE.Vector3(0, mastTop.main.y - 9, mastTop.main.z + 0.4), new THREE.Vector3(0, mastTop.main.y0 + 3, 1.6));

  // ---- halatlar ----
  { const pts = [], L = (a, b) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z), V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const m of mastDefs) { const t = mastTop[m.name];
      for (const side of [1, -1]) for (let k = 0; k < 4; k++) { const zz = t.z - 1.5 + k * 1.0, u = U(zz), top = V(side * 0.4, t.y0 + m.h * 0.72, t.z), bot = V(side * (HB * beam(u) * 1.04), sheerH(u), zz); L(top, bot); if (k === 0) for (let r = 1; r < 6; r++) { const f = r / 6; L(V(side * (0.4 + f * (HB * beam(u) - 0.4)), t.y0 + m.h * 0.72 * (1 - f) + sheerH(u) * f, t.z - 1.5 * f), V(side * (0.4 + f * (HB * beam(u) - 0.4)), t.y0 + m.h * 0.72 * (1 - f) + sheerH(u) * f, t.z + 0.8 * f)); } } }
    L(V(0, mastTop.fore.y, mastTop.fore.z), bsTip); L(V(0, mastTop.main.y, mastTop.main.z), V(0, mastTop.fore.y - 3, mastTop.fore.z)); L(V(0, mastTop.miz.y, mastTop.miz.z), V(0, mastTop.main.y - 5, mastTop.main.z));
    L(V(0, mastTop.fore.y * 0.8, mastTop.fore.z), V(0, deckY(15) + 0.5, 15)); L(bsTip, V(0, deckY(15) - 1.2, 15.2)); L(V(0, mastTop.main.y, mastTop.main.z), V(0, deckY(-15), -15.5)); L(V(0, mastTop.miz.y, mastTop.miz.z), V(0, deckY(-15.5), -15.5));
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), mats.rope)); }

  // ---- fener / ışıklar ----
  const lantern = new THREE.PointLight(0xffb060, 0, 40, 1.6); lantern.position.set(0, deckY(-15) + 3.4, -15.8); root.add(lantern);
  const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); lampMesh.position.copy(lantern.position); root.add(lampMesh);
  const lantern2 = new THREE.PointLight(0xffa860, 0, 25, 1.8); lantern2.position.set(0, cy + 1.2, -12.5); root.add(lantern2);

  const _n = new THREE.Vector3();
  // durum: {trim, rudder, wx, wz (rüzgârın gittiği yön, gemi koordinatında), phi (|rüzgar açısı|), power, luff, t, night}
  function update(st) {
    const sx = st.wx >= 0 ? 1 : -1, phi = st.phi;
    const brace = Math.min(1.05, 0.5 * (Math.PI - phi)) * sx;
    const gamma = Math.min(1.35, Math.max(0.1, phi * 0.45));
    for (const s of squares) {
      s.group.rotation.y = brace; s.mesh.scale.y = Math.max(0.05, st.trim);
      s.nsign = Math.sin(brace) * st.wx + Math.cos(brace) * st.wz >= 0 ? 1 : -1;
    }
    spG.rotation.y = Math.atan2(Math.cos(gamma), sx * Math.sin(gamma)); 
    const spS = sails.find((s) => s.kind === 'spanker'); spS.mesh.scale.y = Math.max(0.05, st.trim); spS.nsign = (() => { const a = spG.rotation.y; /* yerel Z -> gemi: (sin a,0,cos a) */ return Math.sin(a) * st.wx + Math.cos(a) * st.wz >= 0 ? 1 : -1; })();
    for (const j of jibs) { j.nsign = sx; j.mesh.scale.setScalar(1); j.mesh.visible = st.trim > 0.12; }
    for (const s of sails) {
      const g = s.mesh.geometry, b = g.userData.base, p = g.attributes.position.array, amp = (s.kind === 'sq' ? s.w * 0.13 : s.kind === 'jib' ? 2.1 : 1.8) * (0.25 + 0.75 * st.power) * (s.kind === 'sq' ? 1 : 1);
      const lf = st.luff;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const k = (j * (NU + 1) + i) * 3, u = i / NU, v = j / NV;
        const sh = s.shape(u, v);
        const fl = lf * 0.55 * Math.sin(st.t * 7.5 + s.ph + u * 6 + v * 4) * (0.3 + 0.7 * u) + (0.05 + 0.04 * st.power) * Math.sin(st.t * 2.1 + s.ph + u * 3 + v * 2);
        const d = (s.nsign * amp * (1 - lf * 0.7) + fl * amp * 0.6) * sh;
        p[k] = b[k] + s.axis.x * d; p[k + 1] = b[k + 1] + s.axis.y * d; p[k + 2] = b[k + 2] + s.axis.z * d;
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    }
    wheel.rotation.z = -st.rudder * 2.4;
    lantern.intensity = st.night * 22; lantern2.intensity = st.night * 9; mats.glass.emissiveIntensity = 0.12 + st.night * 2.2; lampMesh.visible = st.night > 0.05;
  }
  return { root, update, deckY };
}
