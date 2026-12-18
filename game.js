/* Superbike GP – standalone Three.js racing game (r128). No build tools, no assets. */
(() => {
'use strict';
const $ = i => document.getElementById(i), PI = Math.PI, LAPS = 3, HALF = 7, NB = 6, PIDX = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = Math.random;
const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
const BIKES = [
  {n:'FALCON R1', c1:0x1b4fd0, c2:0xf4f4f4, top:1,    acc:1,   hd:1},
  {n:'VORTEX S',  c1:0xf0f0f0, c2:0xc8102e, top:1.03, acc:.94, hd:1.08, r:0x1c3f94},
  {n:'CORSA V4',  c1:0xc8102e, c2:0x151515, top:.98,  acc:1.1, hd:.96}
];
const AIC = [[0xd01616,0xffffff],[0xf2f2f2,0x1e1e1e],[0x2b2b2b,0xe8b000],[0x0a7a3a,0xffffff],[0xff7a00,0x111111]];

/* ---------- renderer / scene ---------- */
const R = new THREE.WebGLRenderer({canvas:$('c'), antialias:!mobile, powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
R.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcfe6f7, 300, 2100);
const cam = new THREE.PerspectiveCamera(60, 1, .5, 4500); let baseFov = 60;
function rs(){ const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; baseFov = w / h < 1 ? 80 : 60; }
addEventListener('resize', rs); addEventListener('orientationchange', () => setTimeout(rs, 250)); rs();
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

scene.add(new THREE.HemisphereLight(0xbfdfff, 0x5a7a3a, .78));
const sun = new THREE.DirectionalLight(0xfff0d8, .95); sun.castShadow = true;
const sm = mobile ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
Object.assign(sun.shadow.camera, {left:-30, right:30, top:30, bottom:-30, near:1, far:260}); sun.shadow.bias = -.0006;
scene.add(sun, sun.target);

function tex(w, h, draw, rx, ry){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
  t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t;
}

/* sky, ground, mountains, clouds */
const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 16, 10), new THREE.MeshBasicMaterial({side:THREE.BackSide, fog:false,
  map:tex(4, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2a74d4'); q.addColorStop(.35, '#6fb0ea'); q.addColorStop(.5, '#cfe6f7'); q.addColorStop(1, '#cfe6f7'); g.fillStyle = q; g.fillRect(0, 0, w, h); })}));
scene.add(sky);
const gnd = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshLambertMaterial({map:tex(128, 128, (g, w, h) => {
  g.fillStyle = '#4f8a2f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++){ g.fillStyle = `hsl(${85 + rnd() * 25},${40 + rnd() * 20}%,${25 + rnd() * 18}%)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }, 500, 500)}));
gnd.rotation.x = -PI / 2; gnd.receiveShadow = true; scene.add(gnd);
for (let i = 0; i < 28; i++){
  const a = i / 28 * PI * 2 + rnd() * .1, d = 1250 + rnd() * 350, h = 160 + rnd() * 260, r = h * (.9 + rnd() * .5), g = new THREE.Group();
  const m1 = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({color:rnd() > .5 ? 0x6f7b66 : 0x7a7468, flatShading:true}));
  m1.scale.set(r, h, r); m1.position.y = h / 2; g.add(m1);
  if (h > 250){ const m2 = new THREE.Mesh(m1.geometry, new THREE.MeshLambertMaterial({color:0xf4f6f8, flatShading:true})); m2.scale.set(r * .32, h * .32, r * .32); m2.position.y = h * .84; g.add(m2); }
  g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(g);
}
const puff = tex(128, 64, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
for (let i = 0; i < 14; i++){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:puff, fog:false, transparent:true, opacity:.9, depthWrite:false})), a = rnd() * PI * 2, d = 500 + rnd() * 1300;
  s.scale.set(300 + rnd() * 300, 110 + rnd() * 70, 1); s.position.set(Math.cos(a) * d, 260 + rnd() * 160, Math.sin(a) * d); scene.add(s);
}

/* ---------- track ---------- */
const cps = [];
for (let i = 0; i < 18; i++){ const a = i / 18 * PI * 2, r = 380 * (1 + .3 * Math.sin(2 * a + 1) + .15 * Math.sin(3 * a + 2)); cps.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
const curve = new THREE.CatmullRomCurve3(cps, true, 'centripetal'); curve.arcLengthDivisions = 2000;
const N = 720, pts = curve.getSpacedPoints(N);
let L = 0; for (let i = 0; i < N; i++) L += pts[i].distanceTo(pts[i + 1]);
const DS = L / N, px = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), kr = new Float32Array(N), kk = new Float32Array(N);
for (let i = 0; i < N; i++){
  px[i] = pts[i].x; pz[i] = pts[i].z;
  const a = pts[(i + 1) % N], b = pts[(i + N - 1) % N], dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l;
}
for (let i = 0; i < N; i++){ const j = (i + 1) % N; kr[i] = (tz[i] * tx[j] - tx[i] * tz[j]) / DS; }
for (let i = 0; i < N; i++){ let s = 0; for (let d = -6; d <= 6; d++) s += kr[(i + d + N) % N]; kk[i] = s / 13; }
let S0 = 0, bestK = 1e9;   /* start line on the straightest section */
for (let i = 0; i < N; i++){ let s = 0; for (let d = -30; d <= 30; d++) s += Math.abs(kk[(i + d + N) % N]); if (s < bestK){ bestK = s; S0 = i * DS; } }
const P = {x:0, z:0, tx:0, tz:0, rx:0, rz:0, k:0};
function sIdx(u){
  u = ((u % N) + N) % N; const i = Math.floor(u), f = u - i, j = (i + 1) % N;
  P.x = px[i] + (px[j] - px[i]) * f; P.z = pz[i] + (pz[j] - pz[i]) * f;
  const a = tx[i] + (tx[j] - tx[i]) * f, b = tz[i] + (tz[j] - tz[i]) * f, l = Math.hypot(a, b);
  P.tx = a / l; P.tz = b / l; P.rx = -P.tz; P.rz = P.tx; P.k = kk[i];
}
const sample = s => sIdx((s + S0) / DS);

function ribbon(o1, o2, y, reps, mat){
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++){
    sIdx(i); pos.push(P.x + P.rx * o1, y, P.z + P.rz * o1, P.x + P.rx * o2, y, P.z + P.rz * o2); uv.push(0, i / N * reps, 1, i / N * reps);
    if (i < N){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
}
const roadT = tex(256, 256, (g, w, h) => {
  g.fillStyle = '#3b3d40'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++){ g.fillStyle = (rnd() > .5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + rnd() * .07 + ')'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(w * .3, 0, w * .12, h); g.fillRect(w * .58, 0, w * .12, h);
  g.fillStyle = '#eee'; g.fillRect(w * .035, 0, w * .02, h); g.fillRect(w * .945, 0, w * .02, h); g.fillRect(w * .492, 0, w * .016, h * .4);
});
const curbT = tex(32, 64, (g, w, h) => { g.fillStyle = '#c81e1e'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#f2f2f2'; g.fillRect(0, h / 2, w, h / 2); });
ribbon(-HALF, HALF, .06, Math.round(L / 24), new THREE.MeshLambertMaterial({map:roadT}));
const cm = new THREE.MeshLambertMaterial({map:curbT}), cr = Math.round(L / 2.4);
ribbon(-HALF - 1.4, -HALF, .07, cr, cm); ribbon(HALF, HALF + 1.4, .07, cr, cm);

/* start line, gates */
sample(0);
const chk = tex(128, 32, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++){ g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } });
const sl = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 2.4), new THREE.MeshBasicMaterial({map:chk})); sl.rotation.x = -PI / 2; sl.position.set(P.x, .09, P.z);
const startYaw = Math.atan2(P.tx, P.tz), sg = new THREE.Group(); sg.rotation.y = startYaw; sg.position.copy(sl.position); sl.position.set(0, 0, 0); sg.add(sl); scene.add(sg);
function banner(txt, checker, col){
  return tex(512, 64, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h);
    if (checker) for (let i = 0; i < 64; i++){ g.fillStyle = i % 2 ? '#fff' : '#111'; g.fillRect(i * 8, 0, 8, 8); g.fillRect(i * 8, h - 8, 8, 8); }
    g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText(txt, w / 2, 46); });
}
function gate(s, txt, checker, col){
  sample(s); const g = new THREE.Group(), pm = new THREE.MeshLambertMaterial({color:0xdddddd});
  [-11.5, 11.5].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(.6, 8, .6), pm); p.position.set(x, 4, 0); g.add(p); });
  const b = new THREE.Mesh(new THREE.PlaneGeometry(23, 2.4), new THREE.MeshBasicMaterial({map:banner(txt, checker, col), side:THREE.DoubleSide})); b.position.y = 7; g.add(b);
  g.position.set(P.x, 0, P.z); g.rotation.y = Math.atan2(P.tx, P.tz); scene.add(g);
}
gate(0, 'START / FINISH', true, '#1b2a4a');
[.25, .5, .75].forEach((f, i) => gate(L * f, 'CHECKPOINT ' + (i + 1), false, '#b8860b'));

/* grandstands */
const crowd = tex(128, 64, (g, w, h) => { g.fillStyle = '#555'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++){ g.fillStyle = `hsl(${rnd() * 360},55%,${40 + rnd() * 30}%)`; g.fillRect(rnd() * w, rnd() * h, 3, 3); } }, 6, 1);
function stand(side, len){
  sample(0); const g = new THREE.Group(), cmat = new THREE.MeshLambertMaterial({map:crowd}), roof = new THREE.MeshLambertMaterial({color:0xd9d9d9});
  for (let i = 0; i < 5; i++){ const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5 * (i + 1), len), cmat); b.position.set(-side * (i * 3.2 + 1.6), .75 * (i + 1), 0); g.add(b); }
  const r = new THREE.Mesh(new THREE.BoxGeometry(18, .4, len + 2), new THREE.MeshLambertMaterial({color:0xc8102e})); r.position.set(-side * 9, 10.5, 0); g.add(r);
  [-1, 1].forEach(z => [4, 16].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 10, .4), roof); p.position.set(-side * x, 5.2, z * len / 2); g.add(p); }));
  g.position.set(P.x + P.rx * side * 19, 0, P.z + P.rz * side * 19); g.rotation.y = startYaw; scene.add(g);
}
stand(1, 70); stand(-1, 40);

/* barriers (instanced) */
{
  const cnt = Math.floor(L / 4) * 2, m = new THREE.InstancedMesh(new THREE.BoxGeometry(.35, .95, 4.1), new THREE.MeshLambertMaterial({color:0xffffff}), cnt), d = new THREE.Object3D(); let n = 0;
  for (let i = 0; i < cnt / 2; i++) [-1, 1].forEach(sd => {
    sample(i * 4); d.position.set(P.x + P.rx * sd * 10.2, .48, P.z + P.rz * sd * 10.2); d.rotation.y = Math.atan2(P.tx, P.tz); d.updateMatrix();
    m.setMatrixAt(n, d.matrix); m.setColorAt(n, new THREE.Color(i % 2 ? 0xd62020 : 0xf2f2f2)); n++; });
  m.frustumCulled = false; scene.add(m);
}
/* trees (instanced) */
{
  const cnt = mobile ? 380 : 900, tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .38, 2.6, 5), new THREE.MeshLambertMaterial({color:0x5b4025}), cnt),
    cr1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 6, 7), new THREE.MeshLambertMaterial({color:0xffffff}), cnt), d = new THREE.Object3D(), d2 = new THREE.Object3D(), ref = [];
  for (let i = 0; i < N; i += 5){ sIdx(i); ref.push([P.x, P.z]); }
  sample(0); const sx = P.x, sz = P.z; let n = 0, tries = 0;
  while (n < cnt && tries++ < 20000){
    sIdx(rnd() * N); const sd = rnd() > .5 ? 1 : -1, dist = 16 + Math.pow(rnd(), 1.6) * 110, x = P.x + P.rx * sd * dist, z = P.z + P.rz * sd * dist;
    if (Math.hypot(x - sx, z - sz) < 70) continue; if (ref.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 15 * 15)) continue;
    const s = .8 + rnd() * .9; d.position.set(x, 1.3 * s, z); d.scale.setScalar(s); d.updateMatrix(); tm.setMatrixAt(n, d.matrix);
    d2.position.set(x, 1.3 * s + 4.2 * s, z); d2.scale.setScalar(s); d2.updateMatrix(); cr1.setMatrixAt(n, d2.matrix);
    cr1.setColorAt(n, new THREE.Color().setHSL(.27 + rnd() * .06, .5, .2 + rnd() * .12)); n++;
  }
  tm.count = cr1.count = n; tm.frustumCulled = cr1.frustumCulled = false; scene.add(tm, cr1);
}

/* ---------- bike model ---------- */
const G = {cyl:new THREE.CylinderGeometry(1, 1, 1, 8), sph:new THREE.SphereGeometry(1, 14, 10), box:new THREE.BoxGeometry(1, 1, 1), cone:new THREE.ConeGeometry(1, 1, 10), tor:new THREE.TorusGeometry(.27, .075, 8, 18)};
const mc = {}, M = (c, sh) => mc[c + ',' + sh] || (mc[c + ',' + sh] = new THREE.MeshPhongMaterial({color:c, shininess:sh || 30}));
const MB = c => new THREE.MeshBasicMaterial({color:c});
function part(par, g, m, x, y, z, sx, sy, sz, rx){ const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); if (rx) o.rotation.x = rx; o.castShadow = true; par.add(o); return o; }
function limb(par, a, b, r, m){
  a = new THREE.Vector3(...a); b = new THREE.Vector3(...b); const d = b.clone().sub(a), o = new THREE.Mesh(G.cyl, m);
  o.scale.set(r, d.length(), r); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; par.add(o);
}
function makeBike(c1, c2, rc){
  const root = new THREE.Group(), ln = new THREE.Group(); root.add(ln);
  const b1 = M(c1, 80), b2 = M(c2, 80), blk = M(0x1b1b1b, 20), sil = M(0xb8bcc2, 90), tire = M(0x101010, 5), suit = M(rc, 40), glass = new THREE.MeshPhongMaterial({color:0x223344, transparent:true, opacity:.45});
  const wh = z => { const w = new THREE.Group(); w.position.set(0, .33, z); const t = new THREE.Mesh(G.tor, tire); t.rotation.y = PI / 2; t.castShadow = true; w.add(t);
    part(w, G.cyl, sil, 0, 0, 0, .2, .12, .2).rotation.z = PI / 2; part(w, G.box, blk, 0, 0, 0, .02, .42, .1); part(w, G.box, blk, 0, 0, 0, .02, .1, .42); ln.add(w); return w; };
  const fw = wh(.68), rw = wh(-.68);
  part(ln, G.sph, b1, 0, .62, .28, .3, .3, .72); part(ln, G.cone, b1, 0, .68, .92, .17, .5, .17, PI / 2);
  part(ln, G.sph, b2, 0, .86, .05, .21, .16, .4); part(ln, G.box, blk, 0, .8, -.42, .24, .1, .55);
  part(ln, G.box, b1, 0, .87, -.78, .22, .14, .5, -.25); part(ln, G.box, blk, 0, .42, .02, .28, .32, .5); part(ln, G.box, b2, 0, .33, .15, .3, .14, .7);
  limb(ln, [.2, .3, -.1], [.17, .4, -.95], .065, sil); limb(ln, [0, .38, -.1], [0, .33, -.68], .05, blk);
  [-.09, .09].forEach(x => limb(ln, [x, 1, .5], [x, .33, .68], .03, sil)); limb(ln, [-.32, 1, .42], [.32, 1, .42], .025, blk);
  [-.1, .1].forEach(x => part(ln, G.sph, MB(0xfff6d0), x, .74, .98, .09, .07, .05)); part(ln, G.box, glass, 0, .98, .6, .24, .2, .015, -.7); part(ln, G.box, MB(0xcc1111), 0, .9, -1.03, .1, .04, .03);
  part(ln, G.box, suit, 0, 1.12, -.05, .34, .55, .2, 1.1); part(ln, G.sph, M(c2, 90), 0, 1.32, .3, .16, .16, .18); part(ln, G.sph, M(0x0a0a0a, 100), 0, 1.31, .4, .12, .06, .08);
  [-1, 1].forEach(s => { limb(ln, [s * .2, 1.22, .18], [s * .3, 1, .44], .05, suit); limb(ln, [s * .16, .98, -.3], [s * .3, .78, .1], .08, suit); limb(ln, [s * .3, .78, .1], [s * .22, .42, -.12], .065, suit); part(ln, G.box, blk, s * .22, .4, -.1, .08, .08, .22); });
  return {m:root, ln, fw, rw};
}
const V = [];
for (let i = 0; i < NB; i++){
  let o; if (i === PIDX){ const b = BIKES[0]; o = makeBike(b.c1, b.c2, b.r || b.c2); } else { const a = AIC[i > PIDX ? i - 1 : i]; o = makeBike(a[0], a[1], a[1]); }
  scene.add(o.m); Object.assign(o, {s:0, off:0, v:0, vl:0, lz:0, hit:0, fin:0, cp:0, vmax:70, base:0, ph:0, yaw:0, k:0}); V.push(o);
}
const pl = V[PIDX];

/* ---------- state ---------- */
let st = 'menu', st0 = '', sel = 0, steer = 0, cdT = 0, cdN = 0, raceTime = 0, lapStart = 0, finCount = 0, finT = 0, finalT = 0, shake = 0, camYaw = 0, om = 0, fr = 0, spdTxt = -1;
let bestLap = 0; try { bestLap = +localStorage.getItem('sbgp') || 0; } catch (e) {}
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };
let tt = 0; function toast(m, ms){ const e = $('toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), ms || 1700); }
function setPlayer(i){
  sel = i; const b = BIKES[i], o = makeBike(b.c1, b.c2, b.r || b.c2); scene.remove(pl.m); scene.add(o.m); pl.m = o.m; pl.ln = o.ln; pl.fw = o.fw; pl.rw = o.rw; place(pl, 0);
  document.querySelectorAll('.bk').forEach((e, j) => e.classList.toggle('sel', j === i));
}
function place(b, dt){
  sample(b.s); b.yaw = Math.atan2(P.tx, P.tz); b.k = P.k;
  b.m.position.set(P.x + P.rx * b.off, .06, P.z + P.rz * b.off); b.m.rotation.y = b.yaw - Math.atan2(b.vl, Math.max(b.v, 8));
  b.ln.rotation.z = b.lz; const sp = b.v * dt / .33; b.fw.rotation.x += sp; b.rw.rotation.x += sp;
}
function reset(){
  V.forEach((b, i) => { Object.assign(b, {s:-10 - (i >> 1) * 8, off:i % 2 ? 2.4 : -2.4, v:0, vl:0, lz:0, hit:0, fin:0, cp:0, vmax:68 + rnd() * 10, base:(rnd() - .5) * 6, ph:rnd() * 6}); place(b, 0); });
  raceTime = lapStart = finCount = finT = finalT = 0; steer = 0; spdTxt = -1; $('best').textContent = 'BEST ' + (bestLap ? fmt(bestLap) : '--');
}
const score = b => b.fin ? 1e7 - b.finT : b.s, rank = b => 1 + V.filter(o => score(o) > score(b)).length;
function finish(b){ b.fin = 1; b.finT = raceTime; b.place = ++finCount; if (b === pl){ finalT = raceTime; toast('FINISHED  P' + b.place, 3000); } }

/* ---------- input ---------- */
const K = {l:0, r:0, g:0, b:0}, T = {l:0, r:0, g:0, b:0};
const KM = {ArrowLeft:'l', KeyA:'l', ArrowRight:'r', KeyD:'r', ArrowUp:'g', KeyW:'g', ArrowDown:'b', KeyS:'b', Space:'b'};
addEventListener('keydown', e => { if (KM[e.code]){ K[KM[e.code]] = 1; e.preventDefault(); } if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); });
addEventListener('keyup', e => { if (KM[e.code]){ K[KM[e.code]] = 0; e.preventDefault(); } });
[['bl', 'l'], ['br', 'r'], ['bb', 'b'], ['bg', 'g']].forEach(([id, k]) => {
  const e = $(id), on = ev => { ev.preventDefault(); T[k] = 1; e.classList.add('on'); }, off = ev => { ev.preventDefault(); T[k] = 0; e.classList.remove('on'); };
  ['pointerdown', 'touchstart'].forEach(n => e.addEventListener(n, on, {passive:false}));
  ['pointerup', 'pointercancel', 'pointerleave', 'touchend', 'touchcancel'].forEach(n => e.addEventListener(n, off, {passive:false}));
});
addEventListener('blur', () => { for (const k in K) K[k] = T[k] = 0; if (st === 'race' || st === 'count') togglePause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && (st === 'race' || st === 'count')) togglePause(); });

/* ---------- UI flow ---------- */
const screens = ['menu', 'select', 'pause', 'result'];
function show(id){ screens.forEach(s => $(s).classList.toggle('hide', s !== id)); }
function hud(on){ $('hud').classList.toggle('hide', !on); $('touch').classList.toggle('hide', !on || !(matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0)); }
function toMenu(){ reset(); st = 'menu'; show('menu'); hud(false); }
function startRace(){ reset(); camYaw = pl.yaw; show(''); hud(true); st = 'count'; cdT = 4; cdN = 0; $('big').style.opacity = 1; }
function togglePause(){
  if (st === 'race' || st === 'count'){ st0 = st; st = 'pause'; show('pause'); } else if (st === 'pause'){ st = st0; show(''); }
}
function showResult(timeUp){
  st = 'done'; const p = pl.place || rank(pl);
  $('rTitle').textContent = timeUp ? 'TIME UP' : p === 1 ? 'VICTORY!' : p <= 3 ? 'PODIUM FINISH' : 'GAME OVER';
  $('rSub').textContent = timeUp ? 'You ran out of race time.' : p <= 3 ? 'You finished P' + p + ' of ' + NB + '.' : 'You finished P' + p + ' of ' + NB + '. Podium needs top 3.';
  $('rStats').innerHTML = `<span>Position</span><b>${p} / ${NB}</b><span>Race time</span><b>${fmt(finalT || raceTime)}</b><span>Best lap</span><b>${bestLap ? fmt(bestLap) : '--'}</b><span>Bike</span><b>${BIKES[sel].n}</b>`;
  show('result'); $('toast').classList.remove('show');
}
$('cards').innerHTML = BIKES.map((b, i) => {
  const c = n => '#' + ('000000' + n.toString(16)).slice(-6);
  return `<button class="bk" data-i="${i}"><h3><span class="sw" style="background:${c(b.c1)}"></span>${b.n}</h3><div class="st"><span>Speed</span><i style="width:${b.top * 85}%"></i><span>Accel</span><i style="width:${b.acc * 85}%"></i><span>Handling</span><i style="width:${b.hd * 85}%"></i></div></button>`;
}).join('');
document.querySelectorAll('.bk').forEach(e => e.onclick = () => setPlayer(+e.dataset.i));
$('bPlay').onclick = () => { show('select'); setPlayer(sel); st = 'select'; };
$('bBack').onclick = toMenu; $('bStart').onclick = startRace;
$('bPause').onclick = togglePause; $('bResume').onclick = togglePause;
$('bRestart').onclick = $('bRest2').onclick = $('bAgain').onclick = startRace;
$('bMenu').onclick = $('bHome').onclick = toMenu;
$('bChange').onclick = () => { reset(); st = 'select'; show('select'); hud(false); };

/* ---------- simulation ---------- */
function playerUpdate(dt){
  const b = pl, bk = BIKES[sel], vmax = 80 * bk.top, auto = b.fin;
  let st_ = K.r || T.r ? 1 : 0; st_ -= K.l || T.l ? 1 : 0; let gas = K.g || T.g, brk = K.b || T.b;
  if (auto){ gas = 0; brk = b.v > 30 ? .4 : 0; st_ = clamp(-b.off * .15, -.6, .6); }
  steer += (st_ - steer) * Math.min(1, dt * 7);
  const offRoad = Math.abs(b.off) > HALF + 1.4; let a = 0;
  if (gas) a += 26 * bk.acc * (1 - (b.v / vmax) ** 2); if (brk) a -= 52 * (brk === true ? 1 : brk);
  a -= 2 + .0009 * b.v * b.v; if (offRoad && b.v > 25) a -= 24;
  b.v = Math.max(0, b.v + a * dt);
  sample(b.s); const A = 42 * bk.hd * Math.min(1, b.v / 14);
  b.vl += (steer * A - b.vl * 4 + P.k * b.v * b.v * .28) * dt; b.off += b.vl * dt;
  const lim = HALF + 2.4;
  if (Math.abs(b.off) > lim){ const sg = Math.sign(b.off); b.off = sg * lim; if (b.vl * sg > 0) b.vl *= -.25; if (b.hit <= 0){ b.v *= .8; b.hit = .5; shake = .6; toast('CRASH!', 900); } }
  b.hit -= dt; b.s += b.v * dt;
  b.lzT = clamp(steer * .45 - clamp(P.k * b.v * .6, -.5, .5), -.75, .75);
  b.lz += (b.lzT - b.lz) * Math.min(1, dt * 6);
  b.ln.rotation.x += ((gas && b.v < 35 ? -.12 : brk ? .06 : 0) - b.ln.rotation.x) * Math.min(1, dt * 5);
  const c = Math.floor(b.s / L * 4);
  if (c > b.cp){ b.cp = c;
    if (c % 4) toast('CHECKPOINT ' + (c % 4) + '/4   ' + fmt(raceTime - lapStart));
    else { const lt = raceTime - lapStart; lapStart = raceTime; if (!bestLap || lt < bestLap){ bestLap = lt; try { localStorage.setItem('sbgp', lt); } catch (e) {} $('best').textContent = 'BEST ' + fmt(lt); }
      if (c / 4 >= LAPS) finish(b); else toast('LAP ' + (c / 4 + 1) + '/' + LAPS + '   ' + fmt(lt)); } }
}
function aiUpdate(b, dt){
  sample(b.s); const k = Math.abs(P.k), tv = b.vmax * (1 - Math.min(.22, k * 28));
  b.v += clamp((tv - b.v) * 1.5, -30, 12) * dt;
  let tgt = b.base - clamp(P.k * 450, -4, 4) + Math.sin(raceTime * .4 + b.ph) * .8;
  for (const o of V){ if (o === b) continue; let ds = o.s - b.s; ds -= Math.round(ds / L) * L;
    if (ds > 0 && ds < 14 && Math.abs(o.off - b.off) < 1.8){ tgt = b.off + (b.off >= o.off ? 2.2 : -2.2); if (ds < 8) b.v = Math.min(b.v, o.v + (ds - 3) * .5); } }
  tgt = clamp(tgt, -5.5, 5.5); b.vl += (clamp((tgt - b.off) * 2.2, -6, 6) - b.vl) * Math.min(1, dt * 5); b.off = clamp(b.off + b.vl * dt, -5.8, 5.8);
  b.s += b.v * dt; b.lz += (clamp(-P.k * b.v * .7 + b.vl / 12 * .3, -.7, .7) - b.lz) * Math.min(1, dt * 6);
  if (!b.fin && b.s >= LAPS * L) finish(b);
}
function collide(){
  for (let i = 0; i < NB; i++) for (let j = i + 1; j < NB; j++){
    const a = V[i], b = V[j]; let ds = a.s - b.s; ds -= Math.round(ds / L) * L;
    if (Math.abs(ds) < 2.1){ const dl = a.off - b.off; if (Math.abs(dl) < .85){
      const push = (.85 - Math.abs(dl)) / 2 + .02, sg = dl >= 0 ? 1 : -1; a.off += push * sg; b.off -= push * sg; a.vl += sg * 3; b.vl -= sg * 3;
      const rear = ds < 0 ? a : b, front = rear === a ? b : a; if (rear.v > front.v) rear.v = front.v * .96;
      if ((a === pl || b === pl) && shake < .2){ shake = .35; } } }
  }
}
function updateHud(){
  const v = Math.round(pl.v * 3.6); if (v !== spdTxt){ spdTxt = v; $('spd').textContent = v; $('gear').textContent = pl.v < 1 ? 'N' : Math.min(6, 1 + Math.floor(pl.v / (BIKES[sel].top * 80) * 6)); }
  const f = clamp(pl.v / 90, 0, 1), arc = $('arc'); arc.setAttribute('stroke-dasharray', (358 * f).toFixed(1) + ' 478'); arc.setAttribute('stroke', `hsl(${50 - f * 50},90%,${60 - f * 8}%)`);
  $('lap').textContent = 'LAP ' + Math.min(LAPS, Math.max(0, Math.floor(pl.cp / 4)) + 1) + '/' + LAPS; $('pos').textContent = 'POS ' + rank(pl) + '/' + NB; $('cp').textContent = 'CP ' + (pl.cp % 4) + '/4';
  $('time').textContent = fmt(finalT || raceTime);
}
/* minimap */
const mmc = $('mm').getContext('2d'), mmB = document.createElement('canvas'); mmB.width = mmB.height = 120;
let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (let i = 0; i < N; i++){ mnx = Math.min(mnx, px[i]); mxx = Math.max(mxx, px[i]); mnz = Math.min(mnz, pz[i]); mxz = Math.max(mxz, pz[i]); }
const msc = 100 / Math.max(mxx - mnx, mxz - mnz), mmx = x => 10 + (x - mnx) * msc, mmz = z => 10 + (z - mnz) * msc;
{ const g = mmB.getContext('2d'); g.strokeStyle = '#e8e8e8'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= N; i += 4){ const j = i % N; i ? g.lineTo(mmx(px[j]), mmz(pz[j])) : g.moveTo(mmx(px[j]), mmz(pz[j])); } g.closePath(); g.stroke(); }
function drawMap(){
  mmc.clearRect(0, 0, 120, 120); mmc.drawImage(mmB, 0, 0);
  V.forEach((b, i) => { sample(b.s); mmc.fillStyle = b === pl ? '#ffb21a' : '#d03030'; mmc.beginPath(); mmc.arc(mmx(P.x + P.rx * b.off), mmz(P.z + P.rz * b.off), b === pl ? 5 : 3.5, 0, PI * 2); mmc.fill(); if (b === pl){ mmc.strokeStyle = '#fff'; mmc.lineWidth = 1.5; mmc.stroke(); } });
}

/* ---------- camera + loop ---------- */
function camera(dt){
  const p = pl.m.position;
  if (st === 'menu' || st === 'select'){
    om += dt * .4; cam.position.set(p.x + Math.sin(om) * 4.4, 1.5, p.z + Math.cos(om) * 4.4); cam.fov = 45; cam.lookAt(p.x, .75, p.z);
  } else {
    let dy = ((pl.yaw - camYaw + PI * 3) % (PI * 2)) - PI; camYaw += dy * Math.min(1, dt * 4);
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw), vf = pl.v / 80, d = (6.2 + vf * 1.6) * (cam.aspect < 1 ? 1.25 : 1), k = 1 - Math.exp(-dt * 8);
    cam.position.x += (p.x - fx * d - cam.position.x) * k; cam.position.y += ((2.7 + vf * .4) * (cam.aspect < 1 ? 1.2 : 1) - cam.position.y) * k; cam.position.z += (p.z - fz * d - cam.position.z) * k;
    if (shake > 0){ cam.position.x += (rnd() - .5) * shake * .5; cam.position.y += (rnd() - .5) * shake * .4; shake = Math.max(0, shake - dt * 1.5); }
    cam.fov = baseFov + vf * 12; cam.lookAt(p.x + fx * 7, 1.3, p.z + fz * 7);
  }
  cam.updateProjectionMatrix(); sky.position.copy(cam.position);
  sun.target.position.set(p.x, 0, p.z); sun.position.set(p.x + 60, 90, p.z + 40);
}
let last = performance.now();
function loop(t){
  requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; fr++;
  if (st === 'count'){
    cdT -= dt; const n = Math.ceil(cdT - 1);
    if (n !== cdN && n > 0){ cdN = n; $('big').textContent = n; $('big').style.opacity = 1; }
    if (cdT <= 1){ st = 'race'; $('big').textContent = 'GO!'; setTimeout(() => $('big').style.opacity = 0, 900); }
    V.forEach(b => place(b, 0));
  }
  if (st === 'race'){
    raceTime += dt; playerUpdate(dt); V.forEach(b => b !== pl && aiUpdate(b, dt)); collide(); V.forEach(b => place(b, dt));
    if (pl.fin){ finT += dt; if (finT > 2.4) showResult(false); } else if (raceTime > 480) showResult(true);
  }
  if (st === 'race' || st === 'count' || st === 'pause'){ updateHud(); if (fr % 3 === 0) drawMap(); }
  camera(st === 'pause' ? 0 : dt); R.render(scene, cam);
}
reset(); setPlayer(0); camYaw = pl.yaw;
requestAnimationFrame(loop);
})();
