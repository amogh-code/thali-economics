// The steel thali on a red-oxide floor. Everything is generated; no model files.
import * as T from 'three';

const R = 2.6;                       // plate radius
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
const rr = (a, b) => a + rnd() * (b - a);

export const SPOT = {                // where each food sits, and where its label hangs
  tur: [-1.62, -1.02], potato: [-0.45, -1.82], milk: [0.86, -1.72], tomato: [1.72, -0.55],
  onion: [1.62, 0.72], rice: [-0.72, 0.62], atta: [0.5, 1.45], lpg: [2.72, -2.42],
};
const BOWL = 0.56;

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function blotch(g, w, h, n, cols, r0, r1, a) {
  for (let i = 0; i < n; i++) {
    const x = rr(0, w), y = rr(0, h), r = rr(r0, r1), c = cols[Math.floor(rnd() * cols.length)];
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
    }
  }
}

export function makeScene(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const sc = new T.Scene(); sc.background = new T.Color('#4a1510');
  const cam = new T.PerspectiveCamera(24, 1, 1, 60);
  cam.position.set(0, 13.2, 8.2); cam.lookAt(0, 0, 0);

  // --- light: one big window, a warm wall, a dim room. This is what the steel reflects.
  const room = new T.Scene();
  const card = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); return m; };
  room.background = new T.Color('#2a1d18');
  const win = card('#fff1d6', 9, 7, 5, -8, 8, -6);
  card('#120d0b', 1, .5, 5.2, -7.6, 7.6, -5.7);
  const wall = card('#c98d62', 1.3, 14, 7, 10, 5, 2);
  card('#e9e4da', .72, 16, 7, 1, 11, -8.5); card('#8fa0ad', 1.0, 12, 4, 2, 9, 9); card('#5c1a12', 1.2, 30, 30, 0, -8, 0);
  const pm = new T.PMREMGenerator(gl); let env = null;
  const bakeEnv = () => { const e = pm.fromScene(room, .02); if (env) env.dispose(); env = e; sc.environment = e.texture; };
  const sun = new T.DirectionalLight('#ffe2b4', 3.0); sun.position.set(-6, 9, -4.5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 26 });
  sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sc.add(sun);
  const fill = new T.HemisphereLight('#ffe9d2', '#5a1d13', .35); sc.add(fill);

  // --- floor
  const fcol = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#6b2118'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 90, ['88,26,18', '118,44,31', '76,21,16', '112,37,26'], 60, 260, .3);
    blotch(g, w, h, 700, ['60,16,12', '140,66,48'], 1, 6, .2);
    g.lineWidth = 1; for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(230,170,140,${rr(.02, .07)})`; g.beginPath(); const x = rr(0, w), y = rr(0, h), a = rr(0, 6.3), l = rr(20, 160); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  });
  const frou = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, w, h); blotch(g, w, h, 120, ['80,80,80', '190,190,190'], 20, 110, .35); }, false);
  for (const t of [fcol, frou]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); }
  const floorM = new T.MeshStandardMaterial({ map: fcol, roughnessMap: frou, roughness: .82, metalness: 0, envMapIntensity: .55 });
  const floor = new T.Mesh(new T.PlaneGeometry(44, 44), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);

  // --- steel
  const brushed = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${rnd() > .5 ? '190,190,190' : '60,60,60'},.10)`; g.beginPath(); const y = rr(0, h); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, false);
  brushed.wrapS = brushed.wrapT = T.RepeatWrapping;
  const steel = new T.MeshStandardMaterial({ color: '#d3d6d8', metalness: 1, roughness: .5, roughnessMap: brushed, side: 2, envMapIntensity: 1.3 });
  const lathe = (pts, n = 128) => { const m = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), steel); m.castShadow = m.receiveShadow = true; return m; };
  const plate = new T.Group(); sc.add(plate);
  plate.add(lathe([[0, .06], [2.18, .06], [2.27, .075], [2.33, .13], [2.38, .25], [2.42, .285], [R - .06, .30], [R, .325], [R + .025, .305], [R, .275], [2.44, .25], [2.36, .05], [2.25, .01], [0, .01]], 200));
  // name dotted into the rim, the way families mark their steel
  const rimT = canvasTex(2048, 2048, (g, w) => {
    g.clearRect(0, 0, w, w); const off = document.createElement('canvas'); off.width = 1500; off.height = 60; const o = off.getContext('2d');
    o.font = '600 54px Anek, sans-serif'; o.textBaseline = 'middle'; o.fillText('Built by Amogh Sai Krishnan', 0, 32);
    const px = o.getImageData(0, 0, 1500, 60).data, len = o.measureText('Built by Amogh Sai Krishnan').width, r = w / 2 * (2.515 / R);
    for (let x = 0; x < len; x += 4) for (let y = 0; y < 60; y += 4) if (px[(y * 1500 + x) * 4 + 3] > 120) {
      const a = Math.PI / 2 + (len / 2 - x) / r * .98, q = r - (y - 30) * -1 * .9; g.fillStyle = 'rgba(24,20,18,.8)'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q, 1.7, 0, 7); g.fill();
    }
  });
  const rim = new T.Mesh(new T.RingGeometry(2.42, R, 128), new T.MeshBasicMaterial({ map: rimT, transparent: true, depthWrite: false })); rim.rotation.x = -Math.PI / 2; rim.position.y = .318; plate.add(rim);

  // --- food
  const food = {}, amount = {}, target = {};
  const add = (k, o, set) => { food[k] = { o, set }; amount[k] = target[k] = 0; plate.add(o); };
  const mat = (c, r = .6, x = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: r, envMapIntensity: .5, ...x });
  const sh = m => { m.castShadow = m.receiveShadow = true; return m; };

  function katori(k, build) {
    const g = new T.Group(); g.position.set(SPOT[k][0], .06, SPOT[k][1]);
    g.add(lathe([[0, .02], [.36, .02], [.44, .06], [.52, .2], [BOWL, .43], [BOWL + .03, .45], [BOWL + .015, .465], [BOWL - .015, .445], [.5, .21], [.42, .085], [.34, .05], [0, .05]], 96));
    const inside = new T.Group(); g.add(inside);
    const set = build(inside); add(k, g, a => { inside.visible = a > .02; set(Math.max(.02, a)); });
    plate.add(g);
  }
  const surface = (m, r = 1) => { const s = new T.Mesh(new T.CircleGeometry(r, 72), m); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; return s; };
  const level = a => { const y = .07 + .31 * Math.min(1.15, a); return [y, .42 + (y - .07) * .37]; };
  katori('tur', g => {
    const tx = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d79a1d'; c.fillRect(0, 0, w, h); blotch(c, w, h, 160, ['232,178,52', '190,120,18', '240,196,84'], 10, 60, .4); blotch(c, w, h, 70, ['150,42,10'], 4, 22, .5); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '246,212,110' : '176,108,20'},.55)`; c.beginPath(); c.ellipse(rr(0, w), rr(0, h), rr(3, 8), rr(2, 5), rr(0, 3), 0, 7); c.fill(); } });
    const s = surface(mat('#fff', .22, { map: tx, clearcoat: .7, clearcoatRoughness: .15 })); g.add(s);
    const bits = new T.Group(); g.add(bits);
    for (let i = 0; i < 9; i++) { const a = rr(0, 6.3), q = rr(0, .3), m = sh(new T.Mesh(new T.SphereGeometry(.05, 10, 6), mat(i < 6 ? '#2f7a27' : '#8c1409', .5))); m.scale.set(i < 6 ? 1.3 : 1.9, .16, i < 6 ? .7 : .35); m.rotation.y = rr(0, 6); m.position.set(Math.cos(a) * q, .012, Math.sin(a) * q); bits.add(m); }
    for (let i = 0; i < 40; i++) { const a = rr(0, 6.3), q = rr(0, .4), m = new T.Mesh(new T.SphereGeometry(.013, 6, 4), mat('#2c1608')); m.scale.x = 1.8; m.rotation.y = rr(0, 6); m.position.set(Math.cos(a) * q, .008, Math.sin(a) * q); bits.add(m); }
    return a => { const [y, r] = level(a); s.position.y = bits.position.y = y; s.scale.setScalar(r); bits.scale.setScalar(Math.min(1, r / .5)); };
  });
  katori('milk', g => {
    const s = surface(mat('#fbf6ea', .3, { clearcoat: .5, clearcoatRoughness: .3 })); g.add(s);
    const p = new T.Group(); g.add(p); for (let i = 0; i < 34; i++) { const a = rr(0, 6.3), q = Math.abs(rr(-.2, .2)); const m = new T.Mesh(new T.SphereGeometry(.012, 5, 4), mat(i % 3 ? '#a8481d' : '#5c3a1a')); m.position.set(Math.cos(a) * q, .004, Math.sin(a) * q); p.add(m); }
    const sw = new T.Mesh(new T.TorusGeometry(.26, .02, 8, 60, 4.4), mat('#fffdf6', .35)); sw.rotation.x = -Math.PI / 2; sw.scale.z = .5; p.add(sw);
    return a => { const [y, r] = level(a); s.position.y = p.position.y = y; s.scale.setScalar(r); };
  });
  katori('potato', g => {
    const s = surface(mat('#8f4a12', .35, { clearcoat: .5 })); g.add(s); const N = 26, cs = [];
    const cg = new T.BoxGeometry(.2, .16, .19, 3, 3, 3); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i); const n = v.clone().normalize().multiplyScalar(.13); v.lerp(n, .32); p.setXYZ(i, v.x, v.y, v.z); } cg.computeVertexNormals(); }
    for (let i = 0; i < N; i++) { const lay = i < 13 ? 0 : i < 22 ? 1 : 2, a = i * 2.4, q = [.4, .27, .12][lay] * Math.sqrt(rr(.25, 1)); const m = sh(new T.Mesh(cg, mat(['#e2a52f', '#d99427', '#ecb84a'][i % 3], .42, { clearcoat: .3 }))); m.rotation.set(rr(-.5, .5), rr(0, 6), rr(-.5, .5)); m.position.set(Math.cos(a) * q, lay * .1, Math.sin(a) * q); g.add(m); cs.push(m); }
    for (let i = 0; i < 12; i++) { const m = sh(new T.Mesh(new T.SphereGeometry(.04, 8, 5), mat('#3b8a2b'))); m.scale.set(1.3, .2, .7); m.position.set(rr(-.3, .3), .3 - .1 * rnd(), rr(-.3, .3)); m.rotation.y = rr(0, 6); g.add(m); m.userData.g = 1; cs.push(m); }
    return a => { const [y, r] = level(a * .55); s.position.y = y; s.scale.setScalar(r); cs.forEach((m, i) => { m.visible = m.userData.g ? a > .6 : i < Math.round(N * Math.min(1, a)); m.userData.y ??= m.position.y; m.position.y = m.userData.y + y + (m.userData.g ? .02 : .02); }); };
  });
  { // rice: a mound of grains
    const N = 2600, g = new T.Group(); g.position.set(SPOT.rice[0], .06, SPOT.rice[1]);
    const gg = new T.CapsuleGeometry(.0165, .062, 2, 6), im = new T.InstancedMesh(gg, mat('#fffaf0', .48, { sheen: .3 }), N); im.castShadow = im.receiveShadow = true; g.add(im);
    const core = sh(new T.Mesh(new T.SphereGeometry(1, 48, 20, 0, 6.3, 0, 1.57), mat('#efe6d3', .8))); g.add(core);
    const seeds = Array.from({ length: N }, () => { const loose = rnd() < .05; return { a: rnd() * 6.283, u: Math.sqrt(rnd()) * (loose ? 1.13 : 1), r: [rr(-.7, .7), rr(0, 6.3), 1.57 + rr(-.6, .6)], j: rnd(), t: .92 + rnd() * .16 }; });
    const M = new T.Object3D(), col = new T.Color(); seeds.forEach((s, i) => im.setColorAt(i, col.setScalar(s.t)));
    add('rice', g, a => { const k = Math.cbrt(a), rad = .98 * k, ht = .5 * k; g.visible = a > .02; core.scale.set(rad * .95, ht * .93, rad * .95);
      seeds.forEach((s, i) => { const u = Math.min(1, s.u), h = Math.pow(1 - u * u, .8) * ht * (1 + .06 * Math.sin(s.a * 3)); M.position.set(Math.cos(s.a) * s.u * rad, h + .012 + s.j * .02, Math.sin(s.a) * s.u * rad); M.rotation.set(...s.r); M.scale.setScalar(1); M.updateMatrix(); im.setMatrixAt(i, M.matrix); }); im.instanceMatrix.needsUpdate = true; });
  }
  { // three rotis; the last one shrinks to a torn piece
    const g = new T.Group(); g.position.set(SPOT.atta[0], .07, SPOT.atta[1]); const rs = [];
    for (let i = 0; i < 3; i++) {
      const tx = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#dcb27a'; c.fillRect(0, 0, w, h); blotch(c, w, h, 60, ['238,208,158', '205,158,98', '226,186,128'], 20, 90, .45); blotch(c, w, h, 34, ['108,56,20', '80,38,14'], 6, 26, .62); blotch(c, w, h, 130, ['120,66,26'], 2, 8, .55); });
      const S = new T.Shape(); for (let k = 0; k <= 90; k++) { const a = k / 90 * Math.PI * 2, q = .66 * (1 + .012 * Math.sin(a * 5 + i) + .01 * Math.sin(a * 9)); k ? S.lineTo(Math.cos(a) * q, Math.sin(a) * q) : S.moveTo(q, 0); }
      const geo = new T.PlaneGeometry(1.34, 1.34, 48, 48), p = geo.attributes.position, keep = [];
      for (let v = 0; v < p.count; v++) { let x = p.getX(v), y = p.getY(v); const d = Math.max(Math.abs(x), Math.abs(y)) || 1e-6, l = Math.hypot(x, y) || 1e-6, f = d / l; x *= f; y *= f; const wob = 1 + .015 * Math.sin(Math.atan2(y, x) * 5 + i * 2); p.setXY(v, x * wob, y * wob); const e = Math.hypot(x, y) / .67; p.setZ(v, .035 * Math.sin(x * 5 + i) * Math.cos(y * 6 + i * 2) * (1 - e * .5) + .045 * (1 - Math.pow(e, 8))); }
      geo.computeVertexNormals(); const m = sh(new T.Mesh(geo, mat('#fff', .78, { map: tx, side: 2 }))); m.rotation.set(-Math.PI / 2, 0, i * 1.3); m.position.set([-.2, .06, .3][i], .02 + i * .06, [.02, -.06, .06][i]); g.add(m); rs.push(m);
    }
    add('atta', g, a => { const n = a * 3; g.visible = a > .02; rs.forEach((m, i) => { const f = Math.max(0, Math.min(1, n - i)); m.visible = f > .05; m.scale.setScalar(Math.sqrt(Math.max(.05, f))); }); });
  }
  { // tomato: slices, fanned
    const tx = canvasTex(512, 512, (c, w, h) => { const o = w / 2; c.fillStyle = '#c4200f'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2492c'; c.beginPath(); c.arc(o, o, o * .9, 0, 7); c.fill(); for (let i = 0; i < 6; i++) { c.save(); c.translate(o, o); c.rotate(i * Math.PI / 3); c.fillStyle = '#b31a0c'; c.beginPath(); c.ellipse(o * .53, 0, o * .28, o * .2, 0, 0, 7); c.fill(); for (let k = 0; k < 9; k++) { c.fillStyle = '#f3cf74'; c.beginPath(); c.ellipse(o * rr(.33, .74), o * rr(-.14, .14), 9, 5, rr(-.5, .5), 0, 7); c.fill(); } c.restore(); } c.fillStyle = '#ee7a58'; c.beginPath(); c.arc(o, o, o * .16, 0, 7); c.fill(); });
    const side = mat('#b8170b', .22, { clearcoat: .8 }), top = mat('#fff', .2, { map: tx, clearcoat: .9, clearcoatRoughness: .1 }), geo = new T.CylinderGeometry(.3, .3, .055, 48);
    const g = new T.Group(); g.position.set(SPOT.tomato[0], .07, SPOT.tomato[1]); const N = 7, ms = [];
    for (let i = 0; i < N; i++) { const t = i / (N - 1), m = sh(new T.Mesh(geo, [side, top, side])); m.position.set(.2 - .3 * Math.sin(t * 2.2) + .12 * t, .03 + i * .035, -.52 + t * .98); m.rotation.set(-.22, rr(0, 6), .06); m.scale.setScalar(rr(.9, 1.05)); g.add(m); ms.push(m); }
    add('tomato', g, a => { const n = a * N; ms.forEach((m, i) => { const f = Math.max(0, Math.min(1, n - i)); m.visible = f > .08; m.scale.setScalar(Math.sqrt(Math.max(.05, f))); }); });
  }
  { // onion: rings
    const pink = mat('#a83263', .25, { clearcoat: .7 }), white = mat('#f2dbe4', .3, { clearcoat: .6, transparent: true, opacity: .93 }), g = new T.Group(); g.position.set(SPOT.onion[0], .07, SPOT.onion[1]); const N = 9, ms = [];
    for (let i = 0; i < N; i++) { const s = new T.Group(); for (let k = 0; k < 4; k++) { const r = .27 - k * .062; if (r < .06) break; const w = sh(new T.Mesh(new T.TorusGeometry(r, .024, 10, 44), white)), p = new T.Mesh(new T.TorusGeometry(r + .012, .0195, 8, 44), pink); w.scale.z = p.scale.z = 1.2; s.add(w, p); if (i % 3 == 1 && k == 1) break; }
      const a = i * 2.4, q = .33 * Math.sqrt(i / N); s.position.set(Math.cos(a) * q, .035 + i * .026, Math.sin(a) * q); s.rotation.set(-Math.PI / 2 + rr(-.18, .18), rr(-.18, .18), 0); g.add(s); ms.push(s); }
    add('onion', g, a => { const n = a * N; ms.forEach((m, i) => { const f = Math.max(0, Math.min(1, n - i)); m.visible = f > .08; m.scale.setScalar(Math.sqrt(Math.max(.05, f))); }); });
  }
  // --- gas ring
  { const g = new T.Group(); g.position.set(SPOT.lpg[0], 0, SPOT.lpg[1]); const iron = new T.MeshStandardMaterial({ color: '#2b2a2a', roughness: .55, metalness: .7 });
    const body = sh(new T.Mesh(new T.CylinderGeometry(.4, .46, .2, 48), iron)), cap = sh(new T.Mesh(new T.CylinderGeometry(.27, .3, .1, 48), new T.MeshStandardMaterial({ color: '#b58a42', roughness: .35, metalness: 1 }))); body.position.y = .1; cap.position.y = .24; g.add(body, cap);
    for (let i = 0; i < 4; i++) { const b = sh(new T.Mesh(new T.BoxGeometry(.5, .06, .07), iron)); b.position.set(Math.cos(i * 1.571 + .785) * .55, .36, Math.sin(i * 1.571 + .785) * .55); b.rotation.y = -(i * 1.571 + .785); g.add(b); const l = sh(new T.Mesh(new T.BoxGeometry(.07, .36, .07), iron)); l.position.set(Math.cos(i * 1.571 + .785) * .77, .18, Math.sin(i * 1.571 + .785) * .77); g.add(l); }
    const ft = canvasTex(64, 128, (c, w, h) => { const q = c.createLinearGradient(0, h, 0, 0); q.addColorStop(0, 'rgba(40,110,255,.95)'); q.addColorStop(.45, 'rgba(60,150,255,.6)'); q.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(6, h); c.quadraticCurveTo(4, h * .5, w / 2, 0); c.quadraticCurveTo(w - 4, h * .5, w - 6, h); c.fill(); });
    const fl = []; for (let i = 0; i < 22; i++) { const m = new T.Mesh(new T.PlaneGeometry(.13, .4).translate(0, .2, 0), new T.MeshBasicMaterial({ map: ft, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: 2, toneMapped: false })); const a = i / 22 * 6.283; m.position.set(Math.cos(a) * .3, .25, Math.sin(a) * .3); m.rotation.y = -a + 1.57; m.rotation.order = 'YXZ'; m.rotation.x = .5; g.add(m); fl.push(m); }
    const lamp = new T.PointLight('#4f8dff', 0, 3); lamp.position.y = .6; g.add(lamp);
    add('lpg', g, a => { fl.forEach(m => m.visible = a > .02); lamp.intensity = a > .02 ? 3 : 0; }); plate.remove(g); sc.add(g); food.lpg.flames = fl;
  }

  // --- rain in the air
  const RN = 420, rp = new Float32Array(RN * 6), rs = Array.from({ length: RN }, () => [rr(-9, 9), rr(0, 8), rr(-6, 6), rr(.8, 1.3)]);
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  const rainM = new T.LineBasicMaterial({ color: '#cfe6f2', transparent: true, opacity: 0, depthWrite: false }), rainO = new T.LineSegments(rg, rainM); rainO.frustumCulled = false; sc.add(rainO);

  let wet = 0, wetT = 0, baked = null, layout = { x: .33, y: .52, d: 600 }, W = 1, H = 1, dirty = 3;
  function mood(w) {
    // dry: hot low sun, dusty floor. wet: grey sky, shining floor.
    const p = Math.max(0, w), q = Math.max(0, -w), c = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);
    sun.color = c(q ? '#ffe2b4' : '#ffe2b4', q ? '#ffb765' : '#b9cfdf', p || q); sun.intensity = 3 + q * .9 - p * 2.1;
    fill.intensity = .35 + p * .5; fill.color = c('#ffe9d2', '#a9c4d6', p);
    floorM.roughness = .82 + q * .3 - p * .62; floorM.envMapIntensity = .55 + p * .8 - q * .25; floorM.color = c('#ffffff', q ? '#ffd9b0' : '#8d8a92', (p || q) * .7);
    win.material.color = c('#fff1d6', q ? '#ffcf8a' : '#c4d9e8', p || q).multiplyScalar(9 - p * 4); wall.material.color = c('#c98d62', '#6f8496', p).multiplyScalar(1.3);
    rainM.opacity = Math.max(0, p - .08) * .42; rainO.visible = rainM.opacity > .01;
    const k = Math.round(w * 6); if (k !== baked) { baked = k; bakeEnv(); }
  }
  function place() {
    // put the plate where the layout wants it, at the size it wants
    const wpp = 2 * R / layout.d, dist = H * wpp / 2 / Math.tan(T.MathUtils.degToRad(cam.fov / 2)), v = new T.Vector3(0, 13.2, 8.2).setLength(dist);
    cam.position.copy(v); cam.lookAt(0, 0, 0); cam.aspect = W / H; cam.near = dist * .4; cam.far = dist * 2.4;
    cam.setViewOffset(W, H, W * (.5 - layout.x), H * (.5 - layout.y), W, H); cam.updateProjectionMatrix(); dirty = 3;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v3 = new T.Vector3();
  const api = {
    amount: target,
    set(k, a, now) { target[k] = a; if (now || still) { amount[k] = a; food[k].set(a); gl.shadowMap.needsUpdate = true; } dirty = 3; },
    wet(v) { wetT = Math.max(-1, Math.min(1, v)); if (still) wet = wetT; dirty = 3; },
    resize(w, h, l) { W = w; H = h; layout = l; gl.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 2 : 1.75)); gl.setSize(W, H, false); place(); },
    screen(k) { v3.set(SPOT[k][0], k === 'rice' ? .55 : .5, SPOT[k][1]); v3.project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; },
    frame(t, dt) {
      let moved = false;
      for (const k in food) { const d = target[k] - amount[k]; if (Math.abs(d) > .002) { food[k].v = (food[k].v || 0) + (d * 60 - (food[k].v || 0) * 11) * dt; amount[k] = Math.max(0, amount[k] + food[k].v * dt); food[k].set(amount[k]); moved = true; } else if (food[k].v) { amount[k] = target[k]; food[k].v = 0; food[k].set(amount[k]); moved = true; } }
      if (Math.abs(wetT - wet) > .004) { wet += (wetT - wet) * Math.min(1, dt * 3); moved = true; }
      mood(wet);
      const lit = amount.lpg > .02;
      if (lit && !still) food.lpg.flames.forEach((m, i) => m.scale.set(1, (.8 + .28 * Math.sin(t * 13 + i * 2.3) * Math.sin(t * 7.1 + i)) * (.6 + .5 * amount.lpg), 1));
      if (rainO.visible && !still) { rs.forEach((r, i) => { r[1] -= dt * 13 * r[3]; if (r[1] < 0) r[1] += 8; rp.set([r[0], r[1], r[2], r[0] + .02, r[1] + .42, r[2]], i * 6); }); rg.attributes.position.needsUpdate = true; }
      if (moved) { dirty = 3; gl.shadowMap.needsUpdate = true; }
      if (dirty > 0 || ((lit || rainO.visible) && !still && (api.tick = !api.tick))) { gl.render(sc, cam); dirty--; }
    },
  };
  for (const k in food) food[k].set(0);
  mood(0); gl.shadowMap.needsUpdate = true;
  return api;
}
