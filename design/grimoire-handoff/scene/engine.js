import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const TH = 0.34, CV = 0.075, OV = 0.17, YP = TH + CV;
const DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, t) => a + (b - a) * t;
function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

const MOODS = {
  dusk:  { key: '#ffc890', ki: 2.0, kp: [-6, 11, -6], sky: '#7a6a80', gnd: '#2c1a12', ai: 0.95, candle: 20, env: 0.22 },
  night: { key: '#8fb0ff', ki: 2.1, kp: [7, 11, -7], sky: '#55699f', gnd: '#141424', ai: 1.0, candle: 24, env: 0.16 },
  day:   { key: '#fff0cf', ki: 3.3, kp: [8, 11, -4], sky: '#c3cfdd', gnd: '#5c4130', ai: 1.1, candle: 0, env: 0.4 },
  trial: { key: '#ff8d48', ki: 2.5, kp: [-9, 8, 2], sky: '#7a4034', gnd: '#220c0a', ai: 0.95, candle: 24, env: 0.18 },
};

/* Geometry shared by the live scene and the still pictures. Design pixels: 100 px = 1 unit. */
export function plan(w, h) {
  const single = w / h < 0.95;
  if (!single) return { single, pw: 600, ph: 780 };
  const pw = Math.round(clamp(w * 0.98, 360, 620));
  const ph = Math.round(clamp((pw / (w * 0.97)) * (h - 92), pw * 1.18, pw * 2));
  return { single, pw, ph };
}
function cameraFor(cam, w, h, pl, open, side, sway) {
  const PW = pl.pw / 100, PH = pl.ph / 100;
  cam.aspect = w / h; cam.fov = 27; cam.near = 0.5; cam.far = 90;
  const sx = pl.single ? side * (PW / 2) : 0;
  const O = { tilt: pl.single ? 7 : 12, x0: pl.single ? sx - PW / 2 - 0.04 : -PW - 0.62, x1: pl.single ? sx + PW / 2 + 0.04 : PW + 0.62, z0: -PH / 2 - 0.82, z1: PH / 2 + (pl.single ? 0.06 : 0.24), y: YP };
  const cw = pl.single ? PW * 0.5 + 0.55 : PW * 0.5 + 1.2;
  const K = { tilt: 37, x0: -cw, x1: cw, z0: -PH / 2 - (pl.single ? 1.5 : 1.35), z1: PH / 2 + (pl.single ? 1.7 : 1.25), y: YP };
  const solve = (R) => {
    const tilt = R.tilt * DEG; let lo = 4, hi = 80, tz = (R.z0 + R.z1) / 2, tx = (R.x0 + R.x1) / 2;
    const v = new T.Vector3();
    const put = (d) => { cam.position.set(tx, R.y + Math.cos(tilt) * d, tz + Math.sin(tilt) * d); cam.up.set(0, 0, -1); cam.lookAt(tx, R.y, tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
    const ext = () => { let a = 9, b = -9, c = 9, d = -9; for (const x of [R.x0, R.x1]) for (const z of [R.z0, R.z1]) { v.set(x, R.y, z).project(cam); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); d = Math.max(d, v.y); } return [a, b, c, d]; };
    for (let k = 0; k < 4; k++) {
      lo = 4; hi = 80;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; put(m); const e = ext(); if (e[1] - e[0] > 2 || e[3] - e[2] > 2) lo = m; else hi = m; }
      put(hi); const e = ext(); const s = Math.tan(cam.fov * DEG / 2) * hi; tz -= ((e[2] + e[3]) / 2) * s; 
    }
    return { tx, tz, d: hi, tilt, y: R.y };
  };
  const a = solve(K), b = solve(O), t = open;
  const tx = mix(a.tx, b.tx, t) + sway.x * 0.5 * (1 - t), tz = mix(a.tz, b.tz, t), d = mix(a.d, b.d, t) , tilt = mix(a.tilt, b.tilt, t) + sway.y * 0.05 * (1 - t);
  cam.position.set(tx + sway.x * 1.6 * (1 - t), mix(a.y, b.y, t) + Math.cos(tilt) * d, tz + Math.sin(tilt) * d);
  cam.up.set(0, 0, -1); cam.lookAt(tx, mix(a.y, b.y, t), tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
}
/* CSS matrix that lays a w x h pixel element on the open spread. (0,0) of the element is design px (ox,oy). */
function cssMatrix(cam, w, h, ox, oy) {
  const m = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const y = YP + 0.03, col = (a, b, c, d) => [m[0] * a + m[4] * b + m[8] * c + m[12] * d, m[1] * a + m[5] * b + m[9] * c + m[13] * d, m[3] * a + m[7] * b + m[11] * c + m[15] * d];
  const X = col(0.01, 0, 0, 0), Z = col(0, 0, 0.01, 0), O = col(ox / 100, y, oy / 100, 1);
  const f = (c) => [(c[0] + c[2]) * w / 2, (c[2] - c[1]) * h / 2, c[2]];
  const a = f(X), b = f(Z), o = f(O), k = 1 / o[2];
  const n = (v) => (v * k).toFixed(9);
  return `matrix3d(${n(a[0])},${n(a[1])},0,${n(a[2])},${n(b[0])},${n(b[1])},0,${n(b[2])},0,0,1,0,${n(o[0])},${n(o[1])},0,1)`;
}
export function stillMatrix(w, h, side, ox, oy) {
  const cam = new T.PerspectiveCamera(); const pl = plan(w, h);
  cameraFor(cam, w, h, pl, 1, side, { x: 0, y: 0 });
  return cssMatrix(cam, w, h, ox(pl), oy(pl));
}

async function bitmap(url) {
  const r = await fetch(url); const b = await r.blob();
  return createImageBitmap(b, { imageOrientation: 'flipY' });
}
function tex(url, srgb, rep, done) {
  const t = new T.Texture(); t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; if (rep) t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.ready = bitmap(url).then((i) => { t.image = i; t.needsUpdate = true; done && done(); }).catch((e) => console.error('texture', url, e));
  return t;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const planarUV = (g, s, ax = 'x', az = 'z') => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const gx = ax === 'x' ? p.getX(i) : p.getY(i); u.setXY(i, gx / s + 0.37, (az === 'z' ? p.getZ(i) : p.getY(i)) / s + 0.11); } return g; };

export function create(opt) {
  const { canvas, art } = opt;
  const reduce = opt.reduce || false;
  const R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.06;
  const S = new T.Scene(); S.background = new T.Color('#120a08');
  const cam = new T.PerspectiveCamera();
  const pm = new T.PMREMGenerator(R); const envS = new RoomEnvironment(); S.environment = pm.fromScene(envS, 0.05).texture;
  let dirty = 6; const touch = () => { dirty = Math.max(dirty, 3); };
  const tx = {
    leather: tex(art.leather_rgb, 1, 0, touch), leatherN: tex(art.leather_nrm, 0, 0, touch),
    wood: tex(art.wood_rgb, 1, 0, touch), woodN: tex(art.wood_nrm, 0, 0, touch),
    paper: tex(art.paper_rgb, 1, 0, touch), paperN: tex(art.paper_nrm, 0, 0, touch),
    gold: tex(art.gold, 0, 0, touch),
  };
  const ready = Promise.all(Object.values(tx).map((t) => t.ready));

  const M = {
    leather: new T.MeshStandardMaterial({ map: tx.leather, normalMap: tx.leatherN, normalScale: new T.Vector2(0.9, 0.9), roughness: 0.56, metalness: 0.02 }),
    leatherD: new T.MeshStandardMaterial({ map: tx.leather, normalMap: tx.leatherN, color: '#6d4a44', roughness: 0.62 }),
    paper: new T.MeshStandardMaterial({ map: tx.paper, normalMap: tx.paperN, normalScale: new T.Vector2(0.35, 0.35), roughness: 0.95, side: T.DoubleSide, vertexColors: true, envMapIntensity: 0.6 }),
    slip: (c) => new T.MeshStandardMaterial({ map: tx.paper, normalMap: tx.paperN, normalScale: new T.Vector2(0.4, 0.4), roughness: 0.95, side: T.DoubleSide, color: c, envMapIntensity: 0.6 }),
    brass: new T.MeshStandardMaterial({ color: '#86602c', metalness: 1, roughness: 0.4, normalMap: tx.leatherN, normalScale: new T.Vector2(0.05, 0.05), envMapIntensity: 2 }),
    iron: new T.MeshStandardMaterial({ color: '#5b5450', metalness: 1, roughness: 0.46, normalMap: tx.leatherN, normalScale: new T.Vector2(0.35, 0.35), envMapIntensity: 2.2 }),
    cord: new T.MeshStandardMaterial({ color: '#b59a70', roughness: 0.95 }),
    gold: new T.MeshStandardMaterial({ color: '#e7b661', metalness: 0.92, roughness: 0.34, alphaMap: tx.gold, transparent: true, normalMap: tx.leatherN, normalScale: new T.Vector2(0.5, 0.5), envMapIntensity: 3, emissive: '#6a3f10', emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }),
    gem: new T.MeshPhysicalMaterial({ color: '#c4480c', emissive: '#ff4a05', emissiveIntensity: 0.6, roughness: 0.12, metalness: 0, clearcoat: 1, envMapIntensity: 2 }),
    wax: new T.MeshPhysicalMaterial({ color: '#e9d8b4', roughness: 0.5, sheen: 0.3, emissive: '#ff9a40', emissiveIntensity: 0.12 }),
    glass: new T.MeshPhysicalMaterial({ color: '#20242c', roughness: 0.08, metalness: 0.1, clearcoat: 1, envMapIntensity: 2.4 }),
    black: new T.MeshStandardMaterial({ color: '#0b0709', roughness: 0.25 }),
  };
  const edge = canvasTex(64, 256, (g, w, h) => { const r = rng(5); g.fillStyle = '#cdb68c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '70,44,24' : '250,232,196'},${0.12 + r() * 0.4})`; g.fillRect(0, y, w, 1 + r()); } });
  const edgeM = new T.MeshStandardMaterial({ map: edge, roughness: 0.95 });

  /* ---- table ---- */
  { const g = new T.PlaneGeometry(46, 34); g.rotateX(-Math.PI / 2); planarUV(g, 8.5); const m = new T.MeshStandardMaterial({ map: tx.wood, normalMap: tx.woodN, normalScale: new T.Vector2(1.1, 1.1), roughness: 0.72, envMapIntensity: 0.7 }); const t = new T.Mesh(g, m); t.receiveShadow = true; S.add(t); }

  const mesh = (g, m, p, parent, cast = true) => { const o = new T.Mesh(g, m); if (p) o.position.set(...p); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };

  /* ---- props ---- */
  const props = new T.Group(); S.add(props);
  let quill; const candle = new T.Group(), inkset = new T.Group(), keyG = new T.Group(); props.add(candle, inkset, keyG);
  const lathe = (pts, m, parent, seg = 48) => mesh(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg), m, null, parent);
  lathe([[0, 0.02], [0.98, 0.02], [1.06, 0.1], [1.02, 0.16], [0.9, 0.09], [0.34, 0.08], [0.3, 0.14], [0.34, 0.34], [0.3, 0.34], [0.27, 0.16], [0, 0.16]], M.brass, candle);
  { const r = mesh(new T.TorusGeometry(0.26, 0.055, 14, 36), M.brass, [1.26, 0.16, 0], candle); r.rotation.x = Math.PI / 2; r.scale.y = 0.9; }
  const waxG = new T.Group(); candle.add(waxG); waxG.position.y = 0.16;
  const wax = lathe([[0, 0], [0.25, 0], [0.25, 0.9], [0.235, 0.97], [0.16, 0.95], [0, 0.93]], M.wax, waxG, 40);
  { const r = rng(9); for (let i = 0; i < 9; i++) { const a = r() * 6.28, L = 0.12 + r() * 0.34; const d = mesh(new T.CapsuleGeometry(0.035 + r() * 0.02, L, 6, 10), M.wax, [Math.cos(a) * 0.25, 0.92 - L / 2, Math.sin(a) * 0.25], waxG); d.userData.L = L; } }
  const wickG = new T.Group(); candle.add(wickG);
  mesh(new T.CylinderGeometry(0.014, 0.018, 0.13, 8), M.black, [0, 0.05, 0], wickG);
  const flameT = canvasTex(128, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const f = (rw, rh, y, c) => { const gr = g.createRadialGradient(w / 2, y, 0, w / 2, y, rh); c.forEach(([o, s]) => gr.addColorStop(o, s)); g.save(); g.translate(w / 2, y); g.scale(rw / rh, 1); g.translate(-w / 2, -y); g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2, y - rh); g.quadraticCurveTo(w / 2 + rh * 0.95, y + rh * 0.1, w / 2, y + rh * 0.62); g.quadraticCurveTo(w / 2 - rh * 0.95, y + rh * 0.1, w / 2, y - rh); g.fill(); g.restore(); }; f(46, 118, 150, [[0, 'rgba(255,214,120,1)'], [0.55, 'rgba(255,150,40,.95)'], [1, 'rgba(255,80,10,0)']]); f(24, 74, 168, [[0, 'rgba(255,255,235,1)'], [0.7, 'rgba(255,236,170,.9)'], [1, 'rgba(255,200,90,0)']]); });
  const flame = new T.Mesh(new T.PlaneGeometry(0.34, 0.68), new T.MeshBasicMaterial({ map: flameT, transparent: true, depthWrite: false, toneMapped: false })); wickG.add(flame); flame.position.set(0, 0.46, -0.2); flame.scale.setScalar(1.5);
  const glowT = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,70,.55)'); gr.addColorStop(0.35, 'rgba(255,120,40,.18)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowT, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); glow.scale.set(5, 5, 1); wickG.add(glow); glow.position.y = 0.3;
  const cl = new T.PointLight('#ffa552', 30, 26, 1.35); wickG.add(cl); cl.position.y = 2.9;
  /* inkwell + quill */
  lathe([[0, 0.01], [0.5, 0.01], [0.56, 0.1], [0.52, 0.42], [0.3, 0.56], [0.22, 0.62], [0.22, 0.76], [0.28, 0.8], [0.26, 0.84], [0.18, 0.82], [0.17, 0.62], [0, 0.6]], M.glass, inkset);
  { const q = new T.Group(); props.add(q); quill = q; q.rotation.order = 'YXZ';
    const n = 46, L = 4.3, pos = [], col = [], idx = [], r = rng(3); const c1 = new T.Color('#1b2236'), c2 = new T.Color('#4b5a86'), c3 = new T.Color('#d9cdb6');
    const curve = (t) => [0.55 * Math.sin(t * 1.3) * t, t * L, -0.25 * t * t];
    for (let i = 0; i <= n; i++) { const t = i / n, c = curve(t); let w = t < 0.22 ? 0.02 : 0.5 * Math.sin(Math.PI * Math.pow((t - 0.22) / 0.78, 0.62)) + 0.015; const nick = r() < 0.16 ? 0.55 + r() * 0.3 : 0.93 + r() * 0.07, nick2 = r() < 0.16 ? 0.55 + r() * 0.3 : 0.93 + r() * 0.07; const C = t < 0.34 ? c3.clone().lerp(c1, clamp((t - 0.24) / 0.1)) : c1.clone().lerp(c2, r() * 0.7); for (const [x, y, z] of [[-w * nick, 0.22 * w, 0.14 * w], [0, 0, 0.02], [w * nick2 * 0.72, 0.22 * w, 0.14 * w]]) { pos.push(c[0] + x, c[1] + y, c[2] + z); col.push(C.r, C.g, C.b); } if (i < n) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.6 }), null, q);
    const pts = []; for (let i = 0; i <= 20; i++) { const c = curve(i / 20 * 0.97); pts.push(new T.Vector3(c[0], c[1], c[2] + 0.03)); } mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 30, 0.03, 8), new T.MeshStandardMaterial({ color: '#cbb892', roughness: 0.5 }), null, q); }
  /* key */
  { const k = keyG; const t = (g, p, rx = Math.PI / 2) => { const o = mesh(g, M.brass, p, k); o.rotation.x = rx; return o; };
    t(new T.TorusGeometry(0.3, 0.06, 12, 32), [0, 0.09, 0]); t(new T.TorusGeometry(0.15, 0.04, 10, 24), [-0.33, 0.09, -0.2]); t(new T.TorusGeometry(0.15, 0.04, 10, 24), [-0.33, 0.09, 0.2]);
    const s = mesh(new T.CylinderGeometry(0.055, 0.055, 1.7, 14), M.brass, [1.12, 0.09, 0], k); s.rotation.z = Math.PI / 2; mesh(new T.SphereGeometry(0.1, 18, 12), M.brass, [0.42, 0.09, 0], k);
    mesh(new RoundedBoxGeometry(0.12, 0.07, 0.42, 2, 0.02), M.brass, [1.86, 0.08, 0.22], k); mesh(new RoundedBoxGeometry(0.12, 0.07, 0.3, 2, 0.02), M.brass, [1.62, 0.08, 0.17], k); }
  /* loose sheets under the book */
  const sheetArt = (kind) => canvasTex(512, 660, (g, w, h) => { const r = rng(kind * 31 + 7); g.fillStyle = kind === 1 ? '#25304a' : '#e3d2ab'; g.fillRect(0, 0, w, h); g.strokeStyle = kind === 1 ? 'rgba(226,214,180,.85)' : 'rgba(28,19,18,.85)'; g.fillStyle = g.strokeStyle; g.lineWidth = 2;
    if (kind === 1) { for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.arc(r() * w, r() * h, 0.8 + r() * 2.2, 0, 7); g.fill(); } g.globalAlpha = 0.8; for (let c = 0; c < 6; c++) { let x = 60 + r() * 390, y = 50 + r() * 560; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 150; y += (r() - 0.5) * 150; g.lineTo(x, y); g.moveTo(x + 5, y); g.arc(x, y, 5, 0, 7); g.moveTo(x, y); } g.stroke(); } g.globalAlpha = 0.35; for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(w / 2, h / 2, k * 70, 0, 7); g.stroke(); } }
    else { for (let y = 60; y < h - 40; y += 24) { g.beginPath(); let x = 46; g.moveTo(x, y); while (x < w - 50 - r() * 60) { x += 6; g.lineTo(x, y + (r() - 0.5) * 9); if (r() < 0.13) { x += 12; g.moveTo(x, y); } } g.globalAlpha = 0.62; g.lineWidth = 1.7; g.stroke(); } }
    g.globalAlpha = 1; });
  const sheet = (w, h, kind, x, z, rot) => { const g = new T.PlaneGeometry(w, h, 14, 18); g.rotateX(-Math.PI / 2); const p = g.attributes.position, r = rng(kind * 13 + 3); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); const e = Math.max(Math.abs(X) / w, Math.abs(Z) / h) * 2; p.setY(i, 0.012 + 0.05 * Math.pow(e, 4) * (0.5 + 0.5 * Math.sin(X * 2 + Z * 1.4))); if (e > 0.99) { p.setX(i, X * (1 - r() * 0.022)); p.setZ(i, Z * (1 - r() * 0.02)); } } g.computeVertexNormals(); const o = mesh(g, new T.MeshStandardMaterial({ map: sheetArt(kind), normalMap: tx.paperN, roughness: 0.95, side: T.DoubleSide }), [x, 0, z], props); o.rotation.y = rot; return o; };
  const sheets = [sheet(4.2, 5.4, 1, 0, 0, 0), sheet(3.9, 5.1, 2, 0, 0, 0)];

  /* ---- book ---- */
  const book = new T.Group(); S.add(book);
  let left, right, spine, strap, flip, tabL = [], slip, pl = { pw: 600, ph: 780, single: false }, W = 1, H = 1, coverEye = [];
  const pageY = (x, PW) => YP + 0.035 * Math.sin(Math.PI * clamp(x / PW)) - 0.13 * Math.exp(-x / 0.17) - 0.02 * Math.pow(x / PW, 6);
  function pageSheet(PW, PH, sgn, seed, dy = 0, grow = 0) {
    const nx = 44, nz = 50, g = new T.BufferGeometry(), pos = [], uv = [], col = [], idx = [], r = rng(seed); const jag = []; for (let j = 0; j <= nz; j++) jag.push((r() - 0.5) * 0.045 + (r() < 0.06 ? -0.05 * r() : 0)); const jt = [], jb = []; for (let i = 0; i <= nx; i++) { jt.push((r() - 0.5) * 0.03); jb.push((r() - 0.5) * 0.03); }
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = Math.pow(i / nx, 1.5), v = j / nz; let x = u * (PW + grow), z = (v - 0.5) * (PH + grow * 1.2); if (i === nx) x += jag[j]; if (j === 0) z += jt[i]; if (j === nz) z += jb[i]; pos.push(sgn * x, pageY(x, PW) + dy, z); uv.push((sgn * x) / 8.2 + seed * 0.137, z / 8.2 + seed * 0.21); const ao = 1 - 0.62 * Math.exp(-x / 0.34), ed = 1 - 0.30 * Math.pow(clamp(x / PW), 22) - 0.26 * Math.pow(Math.abs(v - 0.5) * 2, 30); const s = ao * ed; col.push(s, s * (0.93 + 0.07 * ed), s * (0.82 + 0.16 * ed)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (sgn > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function cornerShape(s) { const p = new T.Shape(); p.moveTo(0, 0); p.lineTo(s, 0); p.quadraticCurveTo(s * 0.86, s * 0.2, s * 0.66, s * 0.2); p.quadraticCurveTo(s * 0.62, s * 0.4, s * 0.46, s * 0.46); p.quadraticCurveTo(s * 0.4, s * 0.62, s * 0.2, s * 0.66); p.quadraticCurveTo(s * 0.2, s * 0.86, 0, s); p.lineTo(0, 0); return p; }
  function coverParts(parent, PW, PH, sgn) {
    const cw = PW + OV, ch = PH + OV * 2;
    const b = new RoundedBoxGeometry(cw, CV, ch, 3, 0.03); planarUV(b, 4.2); mesh(b, M.leather, [sgn * cw / 2, CV / 2, 0], parent);
    const inn = new T.PlaneGeometry(cw - 0.1, ch - 0.1); inn.rotateX(-Math.PI / 2); planarUV(inn, 4.2); mesh(inn, M.leatherD, [sgn * cw / 2, CV + 0.002, 0], parent, false);
    for (const zs of [-1, 1]) { const g = new T.ExtrudeGeometry(cornerShape(1.12), { depth: CV + 0.035, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.02, bevelSegments: 2, curveSegments: 10 }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); const o = new T.Mesh(g, M.iron); o.castShadow = o.receiveShadow = true;
      o.rotation.x = Math.PI / 2; o.scale.set(-sgn, -zs, 1); o.position.set(sgn * (cw + 0.02), CV + 0.018, zs * (ch / 2 + 0.02)); if (-sgn * -zs < 0) o.material = M.ironB; parent.add(o);
      const gx = sgn * (cw - 0.27), gz = zs * (ch / 2 - 0.27); const gem = mesh(new T.SphereGeometry(0.13, 28, 18), M.gem, [gx, -0.03, gz], parent); gem.scale.y = 0.55; const ring = mesh(new T.TorusGeometry(0.145, 0.028, 10, 32), M.brass, [gx, -0.03, gz], parent); ring.rotation.x = Math.PI / 2;
      for (const [a, c] of [[0.78, 0.1], [0.1, 0.78]]) mesh(new T.SphereGeometry(0.042, 14, 10), M.brass, [sgn * (cw - a), -0.022, zs * (ch / 2 - c)], parent); }
    return { cw, ch };
  }
  M.ironB = M.iron.clone(); M.ironB.side = T.DoubleSide; M.iron.side = T.DoubleSide;
  const dispose = (g) => g && g.traverse((o) => o.geometry && o.geometry.dispose());
  function build() {
    const PW = pl.pw / 100, PH = pl.ph / 100; dispose(book); book.clear(); tabL = [];
    right = new T.Group(); left = new T.Group(); book.add(right); const pivot = new T.Group(); pivot.position.set(0, YP, 0); left.position.set(0, -YP, 0); pivot.add(left); book.add(pivot); book.userData.pivot = pivot;
    const { cw, ch } = coverParts(right, PW, PH, 1); coverParts(left, PW, PH, -1);
    /* foil on the outside of the front cover */
    { const g = new T.PlaneGeometry(cw, ch, 1, 1); g.rotateX(Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { u.setXY(i, 0.5 - p.getX(i) / cw, 0.5 - p.getZ(i) / ch); } const o = mesh(g, M.gold, [-cw / 2, -0.004, 0], left, false); o.renderOrder = 2; }
    { const ex = -cw * 0.5313, ez = (0.4245 - 0.5) * ch; const e = mesh(new T.SphereGeometry(0.058, 20, 14), M.gem, [ex, -0.02, ez], left); e.scale.set(1.5, 0.6, 1); }
    for (const [g, s] of [[right, 1], [left, -1]]) { const b = new T.BoxGeometry(PW - 0.3, TH - 0.075, PH - 0.02, 1, 1, 1); mesh(b, edgeM, [s * (PW / 2 + 0.13), CV + (TH - 0.075) / 2, 0], g); const b2 = new T.BoxGeometry(0.34, TH - 0.17, PH - 0.02); mesh(b2, edgeM, [s * 0.16, CV + (TH - 0.17) / 2, 0], g);
      mesh(pageSheet(PW, PH, s, s > 0 ? 11 : 17, -0.026, 0.035), M.paper, null, g, false); mesh(pageSheet(PW, PH, s, s > 0 ? 5 : 8, -0.013, 0.012), M.paper, null, g, false); mesh(pageSheet(PW, PH, s, s > 0 ? 3 : 4), M.paper, null, g); }
    /* rounded spine */
    { const g = new T.CylinderGeometry(YP, YP, ch, 28, 1, true, 0.14, Math.PI - 0.28); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.4, u.getY(i) * ch / 4.2); g.rotateX(Math.PI / 2); g.rotateZ(-Math.PI / 2); const m = M.leather.clone(); m.side = T.DoubleSide; spine = new T.Group(); const o = mesh(g, m, null, spine); spine.position.set(0, YP, 0); book.add(spine); for (let k = -2; k <= 2; k++) { const r = mesh(new T.TorusGeometry(YP + 0.005, 0.045, 10, 26, Math.PI - 0.7), M.leather, [0, 0, k * ch * 0.19], spine); r.rotation.z = Math.PI + 0.35; } }
    /* lacing through the front cover */
    { const n = pl.single ? 7 : 8; for (let i = 0; i < n; i++) { const z = (i / (n - 1) - 0.5) * (ch - 0.9); const ring = mesh(new T.TorusGeometry(0.075, 0.026, 10, 24), M.iron, [-0.36, -0.008, z], left); ring.rotation.x = Math.PI / 2; const hole = mesh(new T.CircleGeometry(0.06, 18), M.black, [-0.36, -0.006, z], left, false); hole.rotation.x = Math.PI / 2; if (i < n - 1) { const z2 = ((i + 1) / (n - 1) - 0.5) * (ch - 0.9); const up = i % 2 === 0; const c = new T.CatmullRomCurve3(up ? [new T.Vector3(-0.36, 0.02, z), new T.Vector3(-0.35, -0.055, z + 0.1), new T.Vector3(-0.35, -0.06, (z + z2) / 2), new T.Vector3(-0.35, -0.055, z2 - 0.1), new T.Vector3(-0.36, 0.02, z2)] : [new T.Vector3(-0.36, 0.02, z), new T.Vector3(-0.22, -0.06, z + 0.12), new T.Vector3(-0.05, -0.03, (z + z2) / 2), new T.Vector3(-0.22, -0.06, z2 - 0.12), new T.Vector3(-0.36, 0.02, z2)]); mesh(new T.TubeGeometry(c, 22, 0.042, 8), M.cord, null, left); } } }
    /* ribbons */
    for (const [x, c, l, a] of [[0.12, '#8e2f2a', 1.15, 0.12], [0.42, '#2f5560', 0.85, -0.1]]) { const s = new T.Shape(); s.moveTo(-0.12, 0); s.lineTo(0.12, 0); s.lineTo(0.12, l); s.lineTo(0, l - 0.16); s.lineTo(-0.12, l); s.closePath(); const g = new T.ShapeGeometry(s); g.rotateX(Math.PI / 2); const o = mesh(g, new T.MeshStandardMaterial({ color: c, roughness: 0.7, side: T.DoubleSide }), [x, 0.05, PH / 2 - 0.05], right); o.rotation.y = a; }
    /* strap */
    { const n = 26, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array((n + 1) * 4 * 3), 3)); const uv = [], idx = []; for (let i = 0; i <= n; i++) for (let k = 0; k < 4; k++) uv.push(i / n * 0.6, k * 0.06); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = M.leatherD.clone(); m.side = T.DoubleSide; m.color = new T.Color('#b08a78'); const o = mesh(g, m, null, book); o.frustumCulled = false; const cl2 = new T.Group(); book.add(cl2); mesh(new RoundedBoxGeometry(0.62, 0.07, 0.62, 3, 0.03), M.brass, null, cl2); const rr = mesh(new T.TorusGeometry(0.17, 0.035, 10, 28), M.brass, [0, 0.045, 0], cl2); rr.rotation.x = Math.PI / 2; const gg = mesh(new T.SphereGeometry(0.14, 24, 16), M.gem, [0, 0.04, 0], cl2); gg.scale.y = 0.5; strap = { o, n, clasp: cl2, cw }; }
    /* turning page */
    { const nx = 34, nz = 26, g = new T.PlaneGeometry(PW, PH, nx, nz), r = rng(23), n = (nx + 1) * (nz + 1), col = new Float32Array(n * 3), u = g.attributes.uv, jag = Array.from({ length: nz + 1 }, () => (r() - 0.5) * 0.045); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = i / nx * PW, v = j / nz, ed = 1 - 0.30 * Math.pow(x / PW, 22) - 0.26 * Math.pow(Math.abs(v - 0.5) * 2, 30), s = (1 - 0.62 * Math.exp(-x / 0.34)) * ed; col[k * 3] = s; col[k * 3 + 1] = s * (0.93 + 0.07 * ed); col[k * 3 + 2] = s * (0.82 + 0.16 * ed); u.setXY(k, x / 8.2 + 0.411, (v - 0.5) * PH / 8.2 + 0.63); } g.setAttribute('color', new T.BufferAttribute(col, 3)); flip = new T.Mesh(g, M.paper); flip.castShadow = flip.receiveShadow = true; flip.visible = false; flip.frustumCulled = false; book.add(flip); flip.userData = { nx, nz, PW, PH, jag }; }
    placeProps(); setTabs(tabSpec); setSlip(slipSpec);
  }
  function placeProps() {
    const PW = pl.pw / 100, PH = pl.ph / 100;
    if (pl.single) { candle.position.set(-PW / 2 + 0.2, 0, -PH / 2 - 1.15); candle.scale.setScalar(0.6); inkset.position.set(PW / 2 - 0.1, 0, -PH / 2 - 1.1); inkset.scale.setScalar(0.8); keyG.position.set(PW / 2 - 1.3, 0, PH / 2 + 0.95); keyG.rotation.y = 0.3; keyG.scale.setScalar(0.7); quill.position.set(-PW / 2 + 0.3, 0.12, PH / 2 + 2.2); quill.rotation.set(-Math.PI / 2, -0.9, 0); sheets[0].position.set(PW / 2 + 0.4, 0, -PH / 2 + 0.6); sheets[0].rotation.y = -0.3; sheets[1].position.set(-PW / 2 - 0.3, 0.02, PH / 2 - 0.4); sheets[1].rotation.y = 0.25; }
    else { candle.position.set(-PW - 0.86, 0, -2.75); candle.scale.setScalar(0.6); inkset.position.set(PW + 0.98, 0, -3.35); inkset.scale.setScalar(0.86); keyG.position.set(-PW - 0.72, 0.03, 1.5); keyG.rotation.y = -1.35; keyG.scale.setScalar(0.82); quill.position.set(PW + 0.55, 0.12, 4.75); quill.rotation.set(-Math.PI / 2, -0.12, 0); sheets[0].position.set(PW + 0.15, 0, -2.1); sheets[0].rotation.y = -0.22; sheets[1].position.set(-PW - 0.1, 0.02, 2.6); sheets[1].rotation.y = 0.2; }
  }
  let tabSpec = [], slipSpec = null;
  /* tabs: [{x,w,out,color}] x = left edge in design px from the spine */
  function setTabs(list) {
    tabSpec = list || []; if (!left) return; const PH = pl.ph / 100;
    const key = JSON.stringify(tabSpec.map((t) => [t.x, t.w, t.color]));
    if (tabL.key !== key) { tabL.forEach((t) => { t.parent.remove(t); t.geometry.dispose(); }); tabL = tabSpec.map((t, i) => { const w = t.w / 100, h = 1.25; const g = new T.PlaneGeometry(w, h, 8, 8), r = rng(i * 17 + 5); g.rotateX(-Math.PI / 2); planarUV(g, 5); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k); if (z < -h / 2 + 0.01) p.setZ(k, z + r() * 0.035); if (Math.abs(p.getX(k)) > w / 2 - 0.01) p.setX(k, p.getX(k) * (1 - r() * 0.02)); } const cx0 = t.x / 100 + w / 2; for (let k = 0; k < p.count; k++) p.setY(k, pageY(Math.abs(cx0 + p.getX(k)), pl.pw / 100) - YP - 0.016 - (i % 2) * 0.003); g.computeVertexNormals(); const par = t.x + t.w / 2 < 0 ? left : right; const o = mesh(g, M.slip(t.color), [t.x / 100 + w / 2, YP, 0], par); o.userData.out = t.out / 100; return o; }); tabL.key = key; }
    tabL.forEach((o, i) => { o.userData.goal = tabSpec[i].out / 100; }); touch();
  }
  function setSlip(s) { slipSpec = s; if (slip) { slip.parent && slip.parent.remove(slip); slip = null; } if (!s || !right) return touch(); const g = new T.PlaneGeometry(s.w / 100, s.h / 100, 6, 6); g.rotateX(-Math.PI / 2); planarUV(g, 6); slip = mesh(g, M.slip(s.color), [s.x / 100, YP - 0.008, s.y / 100], right); slip.rotation.y = -s.rot * DEG; touch(); }

  /* ---- light ---- */
  const hemi = new T.HemisphereLight('#fff', '#000', 1); S.add(hemi);
  const key = new T.DirectionalLight('#fff', 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -11; key.shadow.camera.right = 11; key.shadow.camera.top = 9; key.shadow.camera.bottom = -9; key.shadow.camera.near = 1; key.shadow.camera.far = 40; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5; S.add(key, key.target);
  const gemL = new T.PointLight('#ff7a20', 0, 5, 1.6); S.add(gemL);
  const cur = { k: new T.Color(), s: new T.Color(), g: new T.Color(), ki: 0, ai: 0, c: 0, e: 0, p: new T.Vector3() };
  const toMood = (m, t) => { const a = MOODS[m] || MOODS.dusk; cur.k.lerp(new T.Color(a.key), t); cur.s.lerp(new T.Color(a.sky), t); cur.g.lerp(new T.Color(a.gnd), t); cur.ki = mix(cur.ki, a.ki, t); cur.ai = mix(cur.ai, a.ai, t); cur.c = mix(cur.c, a.candle, t); cur.e = mix(cur.e, a.env, t); cur.p.lerp(new T.Vector3(...a.kp), t); };
  let mood = 'dusk'; toMood(mood, 1);

  /* ---- state + animation ---- */
  const st = { open: 0, strap: 0, side: 1, sideT: 1, hover: 0, hoverT: 0, burn: 1, burnT: 1, mx: 0, my: 0, sx: 0, sy: 0, flip: -1, flipDir: 1, rustle: 0 };
  let anim = null, flipAnim = null, raf = 0, last = 0, vis = true, moving = 0, dead = false;
  function strapPose(t) {
    const { o, n, clasp, cw } = strap, hw = 0.2, p = o.geometry.attributes.position, L1 = 2 * YP + 0.06, L = L1 + 0.72, x0 = cw + 0.035; const lift = Math.sin(Math.PI * t) * 1.0;
    const A = (s) => (s < L1 ? [x0, s] : [x0 - (s - L1), L1]), B = (s) => [x0 + s * 0.98, 0.03]; let prev = null, dir = [0, 1];
    const P = []; for (let i = 0; i <= n; i++) { const s = i / n * L, a = A(s), b = B(s); P.push([mix(a[0], b[0], t) + (s / L) * lift * 0.35, mix(a[1], b[1], t) + lift * (s / L) * 0.9]); }
    for (let i = 0; i <= n; i++) { const q = P[Math.min(n, i + 1)], r = P[Math.max(0, i - 1)]; const dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy) || 1; const nx = dy / l * 0.022, ny = -dx / l * 0.022; const [x, y] = P[i]; [[x - nx, y - ny, -hw], [x - nx, y - ny, hw], [x + nx, y + ny, hw], [x + nx, y + ny, -hw]].forEach((v, k) => p.setXYZ(i * 4 + k, ...v)); if (i === n) { clasp.position.set(x, y + 0.03, 0); clasp.rotation.z = Math.atan2(dy, dx) + Math.PI * (1 - 0); } }
    p.needsUpdate = true; o.geometry.computeVertexNormals();
  }
  function flipPose(t, dirn) {
    const { nx, nz, PW, PH, jag } = flip.userData, p = flip.geometry.attributes.position; const e = ease(t), th = (dirn > 0 ? e : 1 - e) * Math.PI; const k = 1.15 * Math.sin(th) * (dirn > 0 ? 1 : -1); let x = 0, y = YP + 0.02; const X = [0], Y = [y]; const ds = PW / nx;
    for (let i = 1; i <= nx; i++) { const u = i / nx; const a = th + k * (0.55 - u) * -1; x += Math.cos(a) * ds; y += Math.sin(a) * ds; X.push(x); Y.push(Math.max(y, pageY(Math.abs(x), PW) + 0.02)); }
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) p.setXYZ(j * (nx + 1) + i, X[i] + (i === nx ? jag[j] * Math.cos(th) : 0), Y[i], (j / nz - 0.5) * PH); p.needsUpdate = true; flip.geometry.computeVertexNormals();
  }
  function applyBook() {
    const pv = book.userData.pivot, o = clamp(st.open); const a = Math.max(o, st.hover * 0.02 * (1 - o)); pv.rotation.z = -Math.PI * (1 - a); spine.rotation.z = -Math.PI / 2 * (1 - a); book.position.x = -(pl.pw / 200) * (1 - o); strapPose(clamp(st.strap));
    if (slip) slip.visible = o > 0.5;
  }
  let onMatrix = opt.onMatrix || (() => {}), box = opt.box || ((p) => [-(p.pw + 120), -(p.ph / 2 + 90)]);
  function frame(now) {
    raf = 0; if (dead) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; moving = 0;
    if (anim) { anim.t += dt / anim.d; const t = clamp(anim.t); const f = anim.to > 0; st.strap = f ? ease(clamp(t / 0.36)) : 1 - ease(clamp((t - 0.66) / 0.34)); st.open = f ? ease(clamp((t - 0.2) / 0.8)) : 1 - ease(clamp(t / 0.78)); moving = 1; if (t >= 1) { const d = anim.done; anim = null; d && d(); } }
    if (flipAnim) { flipAnim.t += dt / flipAnim.d; const t = clamp(flipAnim.t); flip.visible = true; flipPose(t, flipAnim.dir); moving = 1; if (t > 0.55 && flipAnim.mid) { const m = flipAnim.mid; flipAnim.mid = null; m(); } if (t >= 1) { const d = flipAnim.done; flipAnim = null; flip.visible = false; d && d(); } }
    const ap = (k, g, r) => { const v = st[g] - st[k]; if (Math.abs(v) > 0.0008) { st[k] += v * Math.min(1, dt * r); moving = 1; } else st[k] = st[g]; };
    ap('side', 'sideT', 5); ap('hover', 'hoverT', 7); ap('burn', 'burnT', 1.4); ap('sx', 'mx', 3); ap('sy', 'my', 3);
    tabL.forEach((o) => { const g = o.userData.goal; if (Math.abs(g - o.userData.out) > 0.002) { o.userData.out += (g - o.userData.out) * Math.min(1, dt * 9); moving = 1; } o.position.z = -(pl.ph / 200) - o.userData.out + 0.625; });
    toMood(mood, reduce ? 1 : Math.min(1, dt * 2.4));
    applyBook();
    hemi.color.copy(cur.s); hemi.groundColor.copy(cur.g); hemi.intensity = cur.ai; key.color.copy(cur.k); key.intensity = cur.ki; key.position.copy(cur.p); S.environmentIntensity = cur.e;
    const fl = reduce ? 1 : 1 + 0.07 * Math.sin(now * 0.011) + 0.05 * Math.sin(now * 0.023 + 1) + 0.04 * Math.sin(now * 0.041); const lit = cur.c > 1.5; cl.intensity = cur.c * fl; flame.visible = glow.visible = lit; glow.material.opacity = 0.9 * fl * Math.min(1, cur.c / 30); flame.scale.set(2.1, 1.35 + 0.2 * fl, 1);
    const hgt = 0.22 + 0.86 * st.burn; wax.scale.y = hgt; waxG.children.forEach((c) => { if (c !== wax) c.position.y = 0.95 * hgt - c.userData.L / 2; }); wickG.position.set(0, 0.16 + 0.93 * hgt, 0);
    M.gem.emissiveIntensity = 0.42 + 1.5 * st.hover + 0.1 * Math.sin(now * 0.002); gemL.intensity = (2 + 5 * st.hover) * (1 - st.open); gemL.position.set(book.position.x + pl.pw / 200, 1.6, -0.6);
    cameraFor(cam, W, H, pl, ease(clamp(st.open)), st.side, { x: st.sx, y: st.sy });
    flame.quaternion.copy(cam.quaternion); { const u = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); flame.position.set(0, 0.16, 0).addScaledVector(u, 0.42); }
    onMatrix(cssMatrix(cam, W, H, ...box(pl)));
    R.render(S, cam); if (dirty > 0) dirty--;
    loop();
  }
  let idle = 0;
  function loop() { if (raf || dead || !vis) return; if (moving || dirty > 0 || anim || flipAnim) raf = requestAnimationFrame(frame); else if (!reduce && cur.c > 1.5) { clearTimeout(idle); idle = setTimeout(() => { if (!raf && vis && !dead) raf = requestAnimationFrame(frame); }, 70); } else { clearTimeout(idle); idle = setTimeout(() => { if (!raf && (dirty > 0)) raf = requestAnimationFrame(frame); }, 60); if (Math.abs(cur.ki - MOODS[mood].ki) > 0.01) raf = requestAnimationFrame(frame); } }
  const kick = () => { touch(); clearTimeout(idle); if (!raf && vis && !dead) raf = requestAnimationFrame(frame); };
  const api = {
    ready: ready.then(() => { kick(); }),
    resize(w, h, dpr) { W = Math.max(2, w); H = Math.max(2, h); const p = plan(W, H); const re = !left || p.pw !== pl.pw || p.ph !== pl.ph || p.single !== pl.single; pl = p; R.setPixelRatio(Math.min(dpr || 1, 1.75)); R.setSize(W, H, false); if (re) build(); kick(); return pl; },
    open(done) { if (reduce) { st.open = st.strap = 1; kick(); done && done(); return; } anim = { t: 0, d: 2.3, to: 1, done }; kick(); },
    close(done) { if (reduce) { st.open = st.strap = 0; kick(); done && done(); return; } anim = { t: 0, d: 1.9, to: 0, done }; kick(); },
    jumpOpen(v) { st.open = st.strap = v ? 1 : 0; kick(); },
    turn(dir, mid, done) { if (reduce) { mid && mid(); done && done(); return; } if (flipAnim) { flipAnim.mid && flipAnim.mid(); flipAnim.done && flipAnim.done(); } flipAnim = { t: 0, d: 0.78, dir, mid, done }; kick(); },
    mood(m) { mood = MOODS[m] ? m : 'dusk'; kick(); },
    side(s, now) { st.sideT = s; if (now || reduce) st.side = s; kick(); },
    hover(v) { st.hoverT = v ? 1 : 0; kick(); },
    look(x, y) { if (reduce) return; st.mx = x; st.my = y; if (st.open < 1) kick(); },
    burn(v, now) { st.burnT = clamp(v); if (now) st.burn = st.burnT; kick(); },
    setTabs(l) { setTabs(l); kick(); }, setSlip(s) { setSlip(s); kick(); },
    visible(v) { vis = v; if (v) kick(); },
    snap(now = 0) { toMood(mood, 1); tabL.forEach((o) => { o.userData.out = o.userData.goal; }); st.side = st.sideT; st.burn = st.burnT; last = now; cancelAnimationFrame(raf); raf = 0; frame(now); },
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(idle); pm.dispose(); R.dispose(); },
    get plan() { return pl; }, _st: st,
  };
  return api;
}
