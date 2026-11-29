// "Ramesh Ki Kist": a pop-up book about one phone call. Scene + timeline + window.render(t)
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp, seg, ss, eio, eo, back, TAU, track, hash, mulberry } from './engine/lib.js';
import { cv, finishCut, INK } from './engine/paper.js';
import { makeBook, coverCanvases, texOf, BW, BD, PG } from './engine/book.js';
import { cutMesh, mats, particles, blobShadow } from './engine/cutmesh.js';
import { makePost } from './engine/post.js';
import * as A from './art.js';
import * as S from './story.js';
import * as HUD from './hud.js';

const W = 1920, H = 1080, HALF = Math.PI / 2;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(renderer.domElement);
const OX = document.getElementById('ov').getContext('2d');
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, W / H, .004, 30);
const post = makePost(renderer, scene, cam, W, H);

// ---------- assets ----------
await Promise.all(['500 40px Fredoka', '600 40px Fredoka', '700 40px Fredoka', '40px "Lilita One"', 'italic 40px "IM Fell English"'].map(f => document.fonts.load(f, 'Aa')));
const DEN = await (await fetch('voices/en/dur.json')).json(), DHI = await (await fetch('voices/hi/dur.json')).json();
const hdr = await new RGBELoader().loadAsync('/core/assets/polyhaven/lythwood_lounge_2k.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr; scene.background = hdr; scene.backgroundBlurriness = .22;
scene.backgroundRotation.set(0, 2.3, 0); scene.environmentRotation.set(0, 2.3, 0);
const tl = new THREE.TextureLoader();
const wt = n => { const t = tl.load(`/core/assets/polyhaven/walnut_${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.2, 1.4); t.anisotropy = 12; return t; };
const wdiff = wt('diff'); wdiff.colorSpace = THREE.SRGBColorSpace;
const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, .04, 1.7), new THREE.MeshStandardMaterial({ map: wdiff, normalMap: wt('nor'), roughnessMap: wt('rough'), color: '#c9a88a', envMapIntensity: .8 }));
deskTop.position.set(0, -.02, .25); deskTop.receiveShadow = true; scene.add(deskTop);
const lamp = (await new GLTFLoader().loadAsync('/core/assets/polyhaven/desk_lamp_arm_01/desk_lamp_arm_01.gltf')).scene;
lamp.position.set(-.36, 0, .5); lamp.scale.setScalar(.55); lamp.rotation.y = -.76; lamp.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(lamp);
// app footage frames (real recordings of the running prototype)
const FRAMES = {};
await Promise.all(Object.entries(S.FOOTAGE_FRAMES).map(async ([k, n]) => {
  FRAMES[k] = await Promise.all([...Array(n)].map((_, i) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `app/${k}/f${String(i + 1).padStart(4, '0')}.jpg`; })));
}));

// ---------- book + pages ----------
const cover = coverCanvases((x, px, py, w, h) => { const c = cv(A.CH_W, A.CH_H); A.drawRamesh(c.getContext('2d'), { arms: 'cheer', mouth: 'open', eyes: 'happy' }); x.drawImage(c, px, py, w, h); });
const book = makeBook(cover); scene.add(book.root);
const gx = x => (x / BW + .5) * A.PW, gz = z => z / BD * A.PH, sy = y => (1 - y / BD) * A.PH;
const birds = (x, pts) => { x.strokeStyle = INK; x.lineWidth = 7; x.lineCap = 'round'; for (const [bx, by, s] of pts) { x.beginPath(); x.moveTo(bx - 30 * s, by); x.quadraticCurveTo(bx - 14 * s, by - 18 * s, bx, by); x.quadraticCurveTo(bx + 14 * s, by - 18 * s, bx + 30 * s, by); x.stroke(); } };
const SKY = [null,
  A.page('#a7dcf5', 1, (x, W, H) => { A.sunDisk(x, 1640, 330, 150); x.fillStyle = '#c8e9a6'; x.fillRect(0, H * .8, W, H * .2); x.fillStyle = '#b4dd8e'; x.fillRect(0, H * .88, W, H * .12); birds(x, [[500, 300, 1], [600, 260, .8], [1150, 380, .9]]); }),
  A.page('#bfe8e0', 2, (x, W, H) => { x.strokeStyle = 'rgba(30,140,128,.35)'; x.lineWidth = 16; for (const r of [200, 320, 440]) { x.beginPath(); x.arc(W * .2, H * .62, r, -1.2, -.2); x.stroke(); } }),
  A.page('#c9f0dc', 3, (x, W, H) => { x.fillStyle = 'rgba(255,255,255,.55)'; for (const [cx, cy, r] of [[400, 300, 120], [520, 280, 150], [1500, 420, 130], [1630, 400, 100]]) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); } }),
  A.page('#7ec4ef', 4, (x, W, H) => { x.fillStyle = 'rgba(255,255,255,.5)'; for (const [cx, cy, r] of [[300, 900, 200], [480, 950, 240], [1650, 880, 220], [1450, 960, 200]]) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); } }),
  A.page('#ffd49a', 5, (x, W, H) => { A.sunDisk(x, 1450, 880, 220); x.fillStyle = '#f2b06a'; x.fillRect(0, H * .85, W, H * .15); birds(x, [[500, 380, 1], [620, 340, .8]]); }),
  A.page('#f4e3c3', 6, (x, W, H) => { x.fillStyle = '#9fd3f0'; x.fillRect(1250, 200, 560, 420); x.lineWidth = 18; x.strokeStyle = '#b27a45'; x.strokeRect(1250, 200, 560, 420); x.beginPath(); x.moveTo(1530, 200); x.lineTo(1530, 620); x.moveTo(1250, 410); x.lineTo(1810, 410); x.stroke();
    x.fillStyle = '#fff8e6'; x.fillRect(250, 260, 420, 300); x.strokeStyle = INK; x.lineWidth = 8; x.strokeRect(250, 260, 420, 300); x.font = '700 64px Fredoka'; x.fillStyle = '#1e8c80'; x.textAlign = 'center'; x.fillText('SKILLS', 460, 350); x.font = '600 44px Fredoka'; x.fillStyle = '#5a3417'; x.fillText('Kisan ✓  PNR ✓', 460, 450); }),
];
const GROUND = [null,
  A.page('#9fd57a', 11, (x, W, H) => { A.rows(x, W, H * .7, 'rgba(60,140,50,.35)', 7, .05); x.fillStyle = '#e2b878'; x.beginPath(); x.moveTo(gx(-.02), H); x.quadraticCurveTo(gx(-.05), gz(.15), gx(-.12), gz(.1)); x.lineTo(gx(-.09), gz(.1)); x.quadraticCurveTo(gx(.03), gz(.17), gx(.06), H); x.fill(); }),
  A.page('#ffd98a', 12, (x, W, H) => { x.strokeStyle = 'rgba(216,52,44,.25)'; x.lineWidth = 40; for (let i = 0; i < W; i += 160) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } for (let j = 0; j < H; j += 160) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); } }),
  A.page('#f6c8d8', 13, (x, W, H) => { const R = mulberry(4); x.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(R() * W, R() * H, 18 + R() * 14, 0, TAU); x.fill(); } }),
  A.page('#e9f4fb', 14, (x, W, H) => { const R = mulberry(5); x.fillStyle = 'rgba(126,196,239,.25)'; for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(R() * W, R() * H, 60 + R() * 90, 0, TAU); x.fill(); } }),
  A.page('#a9d68a', 15, (x, W, H) => { const z0 = gz(.16), z1 = gz(.19); x.fillStyle = '#c9a77a'; x.fillRect(0, z0 - 40, W, z1 - z0 + 80); x.fillStyle = '#7a5230'; for (let i = 0; i < W; i += 70) x.fillRect(i, z0 - 30, 26, z1 - z0 + 60); x.fillStyle = '#8c96a8'; x.fillRect(0, z0, W, 14); x.fillRect(0, z1, W, 14); }),
  A.page('#d9b48a', 16, (x, W, H) => { x.strokeStyle = 'rgba(120,80,40,.3)'; x.lineWidth = 6; for (let j = 60; j < H; j += 140) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); } }),
];
const SKYT = SKY.map(c => c && texOf(c)), GRT = GROUND.map(c => c && texOf(c));

// ---------- pop-ups ----------
const SPREAD_START = s => s === 1 ? S.OPEN[1] - .2 : S.TURNS.find(T => T[3] === s)[1];
const SPREAD_END = s => s === 6 ? S.CLOSE[0] : S.TURNS.find(T => T[2] === s)[0];
const POPS = [];
function pop(item, spread, x, y, z, o = {}) {
  const g = new THREE.Group(), m = item.isObject3D ? item : cutMesh(item, { s: o.s }); g.add(m); g.position.set(x, y, z);
  (o.sky ? book.sky : book.stage).add(g);
  const P = { g, spread, sky: !!o.sky, rise: o.at ?? SPREAD_START(spread) + .25 + z * 1.6, fold: SPREAD_END(spread) - 1.0 + z * 1.2, sway: o.sway || 0, ph: o.ph || 0 };
  POPS.push(P); return P;
}
const popK = (P, t) => back(seg(t, P.rise, P.rise + .55), 1.7) * (1 - ss(seg(t, P.fold, P.fold + .45)));
function updatePops(t) {
  for (const P of POPS) {
    const k = popK(P, t); P.g.visible = k > .002; if (!P.g.visible) continue;
    if (P.sky) { P.g.scale.setScalar(Math.max(.001, k)); P.g.rotation.z = P.sway * Math.sin(t * 1.3 + P.ph); }
    else { P.g.rotation.x = -HALF * (1 - k); P.g.rotation.z = P.sway * Math.sin(t * 1.1 + P.ph); }
  }
}
// dynamic screen: a plane with its own canvas, laid on a cut item (fractions of the item's art)
function screenOn(item, fr, cw, ch) {
  const c = cv(cw, ch), tex = texOf(c), wm = item.w - 2 * item.pad / A.PPM, hm = item.h - 2 * item.pad / A.PPM;
  const pw = fr.w * wm, ph = fr.h * hm, cx = -wm / 2 + (fr.x + fr.w / 2) * wm, cy = (1 - fr.y - fr.h / 2) * hm;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .5, roughness: .55 }));
  m.position.set(cx, cy, .0007); m.receiveShadow = true;
  return { mesh: m, c, x: c.getContext('2d'), tex, key: '' };
}
function withScreen(item, fr, cw, ch) { const g = new THREE.Group(), body = cutMesh(item), s = screenOn(item, fr, cw, ch); g.add(body, s.mesh); return { g, s }; }

// spread 1: village
pop(A.hill(.42, .08, '#b5e39a', '#93cc78', 3, { bumps: 4 }), 1, 0, 0, .03);
pop(A.hill(.26, .045, '#d7ea86', '#bccf63', 7, { bumps: 2, flowers: true }), 1, .06, 0, .07);
pop(A.hut(.1), 1, -.13, 0, .085);
pop(A.tree(.1, '#5cbf4a', '#3e9a34', 2), 1, .02, 0, .095, { sway: .02 });
pop(A.tree(.075, '#7ccf52', '#4fa83a', 6), 1, -.19, 0, .13, { sway: .02, ph: 1 });
const WEB = pop(A.websiteCard(.075), 1, .15, 0, .05, { at: 19.6, sway: .015 });
const SIGN = pop(A.sign(.075, 'Cyber cafe 12 km', 'fee: Rs 30'), 1, .11, 0, .2, { at: 26.8 });
// spread 2: missed call
const phoneItem = A.bigPhone(.13), PH = withScreen(phoneItem, A.PHONE_SCREEN, 512, 260);
const PHONE = pop(PH.g, 2, 0, 0, .15);
pop(A.clockFace(.03), 2, .1, .17, .006, { sky: true, at: 39.2 });
const CLOCK_HAND = new THREE.Group(); { const h = cutMesh(A.clockHand(.03)); CLOCK_HAND.add(h); }
const CH = pop(CLOCK_HAND, 2, .1, .17, .009, { sky: true, at: 39.3 });
const MISSED = pop(A.stamp(.1, 'MISSED CALL · Rs 0'), 2, .1, 0, .235, { at: 37.9 });
// spread 3: conversation
const SLOTS = pop(A.slots(10), 3, 0, 0, .25, { at: 73.0 });
const INTENT = pop(A.card(.07, .042, 'PM-Kisan', ['kist status'], { band: '#2fb7a6', tcol: '#fff' }), 3, 0, 0, .07, { at: 60.9 });
pop(A.cloud(.07, 3), 3, -.13, .26, .006, { sky: true, sway: .03 }); pop(A.cloud(.06, 8), 3, .14, .25, .006, { sky: true, sway: .03, ph: 2 });
// spread 4: cloud browser
const cbItem = A.cloud(.28, 12); cbItem.ay = .95; const cloudBase = cutMesh(cbItem); cloudBase.scale.y = .32; cloudBase.position.y = -.004;
pop(cloudBase, 4, 0, 0, .1);
const LAP = withScreen(A.laptop(.2), A.LAPTOP_SCREEN, 1280, 770);
pop(LAP.g, 4, 0, 0, .07);
pop(A.cloud(.08, 21), 4, -.15, .22, .006, { sky: true, sway: .03 }); pop(A.cloud(.07, 22), 4, .15, .24, .006, { sky: true, sway: .03, ph: 1.5 });
// spread 5: train
const TRAIN = new THREE.Group();
[['engine', 0], ['S4', -.085], ['B2', -.17]].forEach(([k, dx]) => { const m = cutMesh(A.trainPart(.08, k)); m.position.x = dx; TRAIN.add(m); });
pop(TRAIN, 5, 0, 0, .165);
const TICKET = pop(A.card(.08, .05, 'PNR 5555555555', ['WAITING LIST', 'No. 12'], { band: '#ff9a2e', tcol: '#fff', lh: .22 }), 5, .12, 0, .235, { at: 139.4 });
// spread 6: operator
pop(A.desk(.17), 6, .05, 0, .08);
const LAP2 = withScreen(A.laptop(.15), A.LAPTOP_SCREEN, 1280, 770);
pop(LAP2.g, 6, .05, .074, .083);
const STEP = [['OPEN', 'PNR Status'], ['TYPE', 'PNR Number'], ['CLICK', 'Get Status'], ['READ', 'Booking Status']];
const CARDS = STEP.map(([a, b], i) => pop(A.card(.07, .045, a, [b], { band: ['#3a7bd5', '#2fb7a6', '#ff9a2e', '#d8342c'][i], tcol: '#fff', lsize: 52 }), 6, -.135 + i * .09, 0, .245, { at: 153.0 + i * .6 }));
const tickItem = A.cut(.016, .016, (x, W) => { x.beginPath(); x.arc(W / 2, W / 2, W * .48, 0, TAU); x.fillStyle = '#3aa676'; x.fill(); x.lineWidth = 6; x.strokeStyle = INK; x.stroke(); x.beginPath(); x.moveTo(W * .26, W * .52); x.lineTo(W * .44, W * .7); x.lineTo(W * .76, W * .32); x.lineWidth = 14; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.stroke(); }, { border: 8, ay: .5 });
STEP.forEach((_, i) => pop(tickItem, 6, -.135 + i * .09 + .03, .04, .247, { at: 156.0 + i * .45 }));
const SAVED = pop(A.stamp(.11, 'SKILL SAVED', '#3aa676'), 6, -.12, .135, .008, { sky: true, at: 158.8 });

// ---------- characters ----------
function makeActor(draw, cw, ch, Hm, ay) {
  const c = cv(cw, ch), src = cv(cw, ch), tex = texOf(c), wm = Hm * cw / ch;
  const geo = new THREE.PlaneGeometry(wm, Hm); geo.translate(0, ay * Hm - Hm / 2, 0);
  const M = mats(tex), f = new THREE.Mesh(geo, M.front), b = new THREE.Mesh(geo, M.back);
  f.castShadow = true; f.customDepthMaterial = M.depth; f.receiveShadow = b.receiveShadow = true;
  const root = new THREE.Group(), body = new THREE.Group(); body.add(f, b); root.add(body);
  const shadow = blobShadow(Hm * .28, .45); let key = '';
  return { root, body, shadow, Hm,
    pose(p) { const k = JSON.stringify(p, (kk, v) => typeof v === 'number' ? Math.round(v * 20) / 20 : v); if (k === key) return; key = k;
      draw(src.getContext('2d'), p); const out = finishCut(src, 12); const x = c.getContext('2d'); x.clearRect(0, 0, cw, ch); x.drawImage(out, 0, 0); tex.needsUpdate = true; },
    head(v = new THREE.Vector3()) { return v.set(0, Hm * .95, 0).applyMatrix4(body.matrixWorld); } };
}
const ramesh = makeActor(A.drawRamesh, A.CH_W, A.CH_H, .07, 1050 / A.CH_H);
const agent = makeActor(A.drawAgent, A.AG_W, A.AG_H, .075, 790 / A.AG_H);
const oper = makeActor(A.drawOperator, A.CH_W, A.CH_H, .07, 1040 / A.CH_H);
for (const a of [ramesh, agent, oper]) { book.stage.add(a.root, a.shadow); a.pop = { rise: 0, fold: 0 }; }

const talkSpans = who => S.DLG.filter(d => d[1] === who).map(([id, , t0]) => [t0, t0 + (DHI[id] || 2)]);
const SPANS = { ramesh: talkSpans('ramesh'), agent: talkSpans('agent'), oper: [[152.9, 155.6]] };
const talking = (who, t) => SPANS[who].some(([a, b]) => t >= a && t <= b - .1);
const mouthAt = (who, t) => talking(who, t) ? (Math.floor(t * 8) % 3 === 2 ? 'smile' : 'open') : 'smile';
const blinkAt = (t, o = 0) => { const p = (t + o) % 3.7; return p < .12 ? 1 : 0; };
// where each actor stands in each spread: [spread, x, z]
const PLACE = { ramesh: [[1, -.05, .17], [2, -.12, .21], [3, -.075, .16], [4, -.1, .21]], agent: [[3, .075, .14], [4, .135, .11], [5, -.03, .235]], oper: [[6, -.19, .2]] };
function spreadAt(t) { if (t < S.OPEN[1] - .2) return 1; let s = 1; for (const T of S.TURNS) if (t >= T[0]) s = T[3]; return s; }
function actorK(spread, z, t) { const P = { rise: SPREAD_START(spread) + .25 + z * 1.6, fold: SPREAD_END(spread) - 1.0 + z * 1.2 }; return popK(P, t); }
function rameshPose(t) {
  const p = { arms: 'idle', mouth: mouthAt('ramesh', t), blink: blinkAt(t), look: [0, 0], eyes: 'open' };
  if (t >= 13.5 && t < 18.3) Object.assign(p, { arms: 'tap', look: [0, 1] });
  else if (t >= 18.9 && t < 25.8) p.look = [1, -1];
  else if (t >= 26.6 && t < 32) Object.assign(p, { arms: 'scratch', eyes: 'wide' });
  else if (t >= 34.6 && t < 38.5) Object.assign(p, { arms: 'tap', look: [1, 0] });
  else if (t >= 38.5 && t < 44) p.look = [1, -1];
  else if (t >= 44 && t < 47) Object.assign(p, { arms: 'tap', eyes: 'wide' });
  else if (t >= 47 && t < 120.9) p.arms = 'phone';
  else if (t >= 120.9 && t < 124.2) Object.assign(p, { arms: 'cheer', eyes: 'happy', mouth: 'open', bob: Math.abs(Math.sin((t - 120.9) * 6)) * .6 });
  else if (t >= 124.2 && t < 131.6) p.arms = 'phone';
  else if (t >= 131.6) Object.assign(p, { arms: 'tap', eyes: 'happy', look: [0, 1] });
  if (t >= 47 && t < 96 && p.look[0] === 0) p.look = [1, 0];
  return p;
}
function placeActor(a, who, t, pose) {
  const s = spreadAt(t), pl = PLACE[who].find(q => q[0] === s);
  if (!pl) { a.root.visible = a.shadow.visible = false; return false; }
  const k = actorK(s, pl[2], t); a.root.visible = a.shadow.visible = k > .002;
  if (!a.root.visible) return false;
  a.pose(pose); a.root.position.set(pl[1], 0, pl[2]); a.root.rotation.x = -HALF * (1 - k);
  a.shadow.position.set(pl[1], .0004, pl[2]); a.shadow.scale.setScalar(Math.max(.01, k));
  a.body.position.y = (pose.bob || 0) * .01;
  return k > .6;
}

// thread between Ramesh's phone and the agent (spread 3)
const THREAD = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.082, .043, .161), new THREE.Vector3(0, .02, .15), new THREE.Vector3(.068, .014, .141)]), 40, .00035, 6), new THREE.MeshStandardMaterial({ color: '#6b5a4a', roughness: .8 }));
THREAD.castShadow = true; book.stage.add(THREAD);
// digit tiles (spread 3): Hindi words yellow, English words blue
const WORDS = ['ek', 'ek', 'one', 'one', 'ek', 'ek', 'one', 'one', 'ek', 'ek'];
const TILES = WORDS.map((w, i) => { const g = cutMesh(A.digitTile('1', w === 'ek' ? '#ffd23f' : '#8fd3ff')); book.stage.add(g); return { g, t0: 73.5 + i * .42, x: -.0855 + i * .019 }; });
// flying cards (spread 4)
const RESULT = cutMesh(A.card(.075, .05, 'PAID', ['Rs 2,000', '24 Nov'], { band: '#3aa676', tcol: '#fff', lh: .22 })); book.stage.add(RESULT);
const ENV = cutMesh(A.envelope(.04)); book.stage.add(ENV);
// confetti
const CONF_COLS = ['#ffd23f', '#ff6159', '#2fb7a6', '#3a7bd5', '#ff9a2e'].map(c => new THREE.Color(c));
const confetti = particles(new THREE.PlaneGeometry(.004, .006), new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: .8 }), 90, (i, t) => {
  const t0 = 120.9 + hash(i) * .3, u = t - t0; if (u < 0 || u > 3.2) return null;
  const a = hash(i + 7) * TAU, sp = .05 + hash(i + 3) * .06;
  return { x: -.1 + Math.cos(a) * sp * u * .6, y: .06 + (.11 + hash(i + 9) * .06) * u - .09 * u * u, z: .21 + Math.sin(a) * sp * u * .4, rx: u * 6 + i, ry: u * 4, rz: i, s: u < 3 ? 1 : 0, col: CONF_COLS[i % 5] };
});
confetti.castShadow = true; book.stage.add(confetti);

// ---------- screens ----------
function drawPhoneScreen(t) {
  const s = PH.s, st = t < 35.6 ? 'home' : t < 36.6 ? 'dial' : t < 37.7 ? 'calling' : t < 43.9 ? 'missed' : 'incoming';
  const ring = st === 'incoming' ? Math.floor(t * 4) % 2 : 0, key = st + ring + (st === 'dial' ? Math.floor((t - 35.6) * 5) : '');
  if (key === s.key) return; s.key = key;
  const x = s.x; x.fillStyle = st === 'incoming' ? (ring ? '#c6ffd2' : '#9fe0b0') : '#9fe0b0'; x.fillRect(0, 0, 512, 260);
  x.fillStyle = '#1d3b2a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const T = (s1, s2) => { x.font = '700 64px Fredoka'; x.fillText(s1, 256, s2 ? 95 : 130); if (s2) { x.font = '600 46px Fredoka'; x.fillText(s2, 256, 180); } };
  if (st === 'home') T('12:30', 'Kisan Seva');
  else if (st === 'dial') T('1800-' + '000'.slice(0, Math.min(3, Math.floor((t - 35.6) * 5))), 'dialling…');
  else if (st === 'calling') T('Calling…', 'Kisan Seva');
  else if (st === 'missed') T('Missed call', 'Rs 0 · free');
  else T('Incoming call', 'Kisan Seva');
  s.tex.needsUpdate = true;
}
function drawFootage(scr, folder, ft) {
  const fr = FRAMES[folder], i = clamp(Math.floor(ft * 12), 0, fr.length - 1), key = folder + i;
  if (key === scr.key) return; scr.key = key; const im = fr[i]; const x = scr.x;
  x.fillStyle = '#f5f2ea'; x.fillRect(0, 0, 1280, 770); if (im) x.drawImage(im, 0, 25, 1280, 720);
  scr.tex.needsUpdate = true;
}
function updateScreens(t) {
  if (PHONE.g.visible) drawPhoneScreen(t);
  for (const [a, b, folder, f0] of S.FOOTAGE) {
    const scr = folder === 'call' ? LAP.s : LAP2.s;
    if (t < a - 3 || t > b + 30) continue;
    drawFootage(scr, folder, f0 + clamp(t, a, b) - a);
  }
}

// ---------- lights ----------
const sun = new THREE.DirectionalLight('#fff3e0', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.00008; sun.shadow.normalBias = .0003; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -.3, right: .3, top: .3, bottom: -.3, near: .1, far: 3 }); sun.position.set(-.35, .55, .75); sun.target.position.set(0, .05, .12); scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#cfe6ff', '#caa27a', .5); scene.add(hemi);

// ---------- camera: [t, px,py,pz, tx,ty,tz, fov, aper] ----------
const WIDE = [0, .17, .62, 0, .07, .12];
const K = [
  [0, .42, .36, 1.1, 0, .03, .15, 32, 2.6], [3.0, .25, .3, .86, 0, .05, .15, 31, 2.6], [6.4, ...WIDE, 30, 2.2],
  [11.5, -.05, .085, .42, -.07, .05, .14, 30, 2.3], [18.4, -.03, .1, .46, -.02, .06, .13, 30, 2.3], [22.0, .08, .11, .46, .1, .08, .08, 30, 2.3],
  [26.4, .06, .1, .45, .06, .06, .13, 30, 2.3], [31.6, ...WIDE, 30, 2], [34.6, ...WIDE, 30, 2],
  [36.0, .0, .1, .42, .0, .065, .15, 30, 2.4], [39.0, .02, .09, .38, .02, .06, .15, 30, 2.4], [40.4, .06, .12, .42, .08, .15, .02, 30, 2.4],
  [43.6, .0, .09, .38, .0, .065, .15, 30, 2.4], [45.0, ...WIDE, 30, 2], [47.0, ...WIDE, 30, 2],
  [49.0, .0, .085, .42, 0, .045, .15, 30, 2.2], [58.4, -.03, .075, .34, -.06, .045, .15, 30, 2.3], [61.2, .0, .085, .41, 0, .045, .13, 30, 2.2],
  [67.0, .03, .08, .36, .05, .045, .14, 30, 2.3], [73.0, .0, .075, .4, .0, .03, .22, 30, 2.4], [78.2, .0, .075, .39, .0, .03, .22, 30, 2.4],
  [81.6, .0, .085, .42, 0, .045, .15, 30, 2.2], [88.8, -.03, .075, .35, -.06, .045, .15, 30, 2.3], [93.4, ...WIDE, 30, 2], [96.0, ...WIDE, 30, 2],
  [98.5, .0, .12, .42, .0, .085, .06, 30, 2.2], [104.0, .0, .095, .37, .0, .078, .07, 30, 2.6], [110.4, .0, .095, .37, .0, .078, .07, 30, 2.6],
  [113.4, -.03, .1, .45, -.05, .05, .14, 30, 2.3], [121.0, -.06, .085, .4, -.08, .055, .18, 30, 2.4], [129.4, -.03, .1, .44, -.04, .05, .15, 30, 2.3],
  [133.2, ...WIDE, 30, 2], [135.8, ...WIDE, 30, 2], [137.2, -.09, .08, .4, -.07, .04, .15, 30, 2.4], [143.0, .07, .085, .42, .07, .04, .16, 30, 2.4],
  [144.2, ...WIDE, 30, 2], [146.6, ...WIDE, 30, 2], [148.6, .02, .14, .4, .04, .13, .08, 30, 2.2], [151.6, .045, .14, .34, .05, .135, .08, 30, 2.4], [153.6, .0, .12, .7, .0, .04, .2, 30, 1.8],
  [158.6, -.02, .13, .66, -.02, .07, .14, 30, 1.8], [161.4, ...WIDE, 30, 2], [164.6, .2, .34, .92, 0, .03, .15, 31, 2.6], [175, .3, .42, 1.08, 0, .03, .15, 32, 2.6],
];
const CAM = track(K.map(k => [k[0], k.slice(1)]));
const toScreen = v => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
const tmpV = new THREE.Vector3();

// ---------- sound events for mix.py ----------
const EV = [];
EV.push({ t: S.OPEN[0], type: 'creak' }, { t: S.OPEN[1] - .2, type: 'thump' }, { t: S.CLOSE[0] + .3, type: 'creak' }, { t: S.CLOSE[1] - .1, type: 'thump' });
for (const T of S.TURNS) EV.push({ t: T[0] + .2, type: 'turn' });
for (const P of POPS) EV.push({ t: P.rise + .12, type: 'pop', g: P.sky ? .5 : .8 });
for (let i = 0; i < 6; i++) EV.push({ t: 35.6 + i * .2, type: 'beep', p: i });
EV.push({ t: 36.8, type: 'ring', d: .9 }, { t: 44.0, type: 'ring', d: 1.1 }, { t: 45.5, type: 'ring', d: 1.1 }, { t: 47.0, type: 'pickup' }, { t: 37.9, type: 'stamp' }, { t: 158.8, type: 'stamp' });
for (let i = 0; i < 17; i++) EV.push({ t: 39.4 + i * .25, type: 'tick' });
for (const T of TILES) EV.push({ t: T.t0 + .55, type: 'tile' });
for (let i = 0; i < 14; i++) EV.push({ t: 99.0 + i * .13 + hash(i) * .05, type: 'key' });
EV.push({ t: 111.0, type: 'whoosh' }, { t: 113.5, type: 'ching' }, { t: 120.9, type: 'ching' }, { t: 120.9, type: 'confetti' }, { t: 129.6, type: 'whoosh' }, { t: 132.0, type: 'ding' });
EV.push({ t: 135.9, type: 'train', d: 6 }, { t: 136.5, type: 'whistle' });
for (let i = 0; i < 4; i++) EV.push({ t: 156.0 + i * .45, type: 'tickpop' });
for (const [id, t0] of S.VO) EV.push({ t: t0, type: 'vo', id: 'en/' + id });
for (const [id, , t0] of S.DLG) EV.push({ t: t0, type: 'vo', id: 'hi/' + id });
EV.push({ t: 6.2, type: 'amb', name: 'birds', d: 26.4 }, { t: 47.0, type: 'amb', name: 'birds', d: 47 }, { t: 96.0, type: 'amb', name: 'air', d: 38 }, { t: 146.6, type: 'amb', name: 'room', d: 15 });
EV.sort((a, b) => a.t - b.t);
const CUES = HUD.cues(DEN, DHI);

// ---------- render ----------
window.render = t => {
  // book open / close
  book.setOpen(HALF * eio(seg(t, S.OPEN[0], S.OPEN[1])) * (1 - eio(seg(t, S.CLOSE[0], S.CLOSE[1]))));
  // pages and turns
  let gs = spreadAt(t), ss_ = gs; book.setLeaf(0);
  for (const [a, b, from, to] of S.TURNS) if (t >= a && t < b) {
    const u = eio(seg(t, a, b)); book.setLeaf(u); gs = to; ss_ = from;
    book.leafFront.material.map = GRT[from]; book.leafBack.material.map = SKYT[to]; book.leafFront.material.needsUpdate = book.leafBack.material.needsUpdate = true;
  }
  if (book.groundMat.map !== GRT[gs]) { book.groundMat.map = GRT[gs]; book.groundMat.needsUpdate = true; }
  if (book.backMat.map !== SKYT[ss_]) { book.backMat.map = SKYT[ss_]; book.backMat.needsUpdate = true; }
  updatePops(t);
  // phone shake while ringing, clock hand
  const ringing = (t > 36.8 && t < 37.7) || (t > 44 && t < 47);
  PHONE.g.children[0].rotation.z = ringing ? Math.sin(t * 60) * .04 : 0;
  CLOCK_HAND.rotation.z = -TAU * eio(seg(t, 39.4, 43.6));
  // actors
  const an = {};
  if (placeActor(ramesh, 'ramesh', t, rameshPose(t))) an.ramesh = toScreen(ramesh.head(tmpV));
  if (placeActor(agent, 'agent', t, { mouth: mouthAt('agent', t), blink: blinkAt(t, 1.3), wave: t > 47.4 && t < 50 ? (t - 47.4) * 8 : (t > 113.5 && t < 115 ? (t - 113.5) * 8 : 0), bob: talking('agent', t) ? Math.abs(Math.sin(t * 5)) * .15 : 0, eyes: t > 120.9 && t < 124 ? 'happy' : 'open' })) an.agent = toScreen(agent.head(tmpV));
  if (placeActor(oper, 'oper', t, { mouth: mouthAt('oper', t), blink: blinkAt(t, 2.1), arms: t > 156 ? 'point' : 'mic' })) an.oper = toScreen(oper.head(tmpV));
  // spread 3: thread + digit tiles
  const s3 = popK({ rise: SPREAD_START(3) + .4, fold: SPREAD_END(3) - .9 }, t);
  THREAD.visible = s3 > .9;
  for (const T of TILES) {
    const u = seg(t, T.t0, T.t0 + .55), vis = t >= T.t0 && s3 > .02; T.g.visible = vis; if (!vis) continue;
    const e = eio(u), x = lerp(-.075, T.x, e), z = lerp(.16, .252, e), y = lerp(.06, .006, e) + Math.sin(Math.PI * u) * .03;
    T.g.position.set(x, y * s3, z); T.g.rotation.set(-HALF * (1 - s3), 0, (1 - e) * 3);
    T.g.scale.setScalar(lerp(.5, 1, e));
  }
  // spread 4: result card and SMS envelope fly
  { const u = seg(t, 111.0, 113.5), vis = t > 111 && t < 133.4; RESULT.visible = vis;
    if (vis) { const e = eio(u), f = 1 - ss(seg(t, 132.6, 133.4)); RESULT.position.set(lerp(0, -.035, e), lerp(.07, .012, e) + Math.sin(Math.PI * u) * .03, lerp(.075, .19, e)); RESULT.scale.setScalar(lerp(.4, .55, e) * Math.max(.01, f)); RESULT.rotation.z = (1 - e) * .6; } }
  { const u = seg(t, 129.6, 132.0), vis = t > 129.6 && t < 132.2; ENV.visible = vis;
    if (vis) { const e = eio(u); ENV.position.set(lerp(0, -.095, e), lerp(.08, .045, e) + Math.sin(Math.PI * u) * .05, lerp(.075, .21, e)); ENV.rotation.z = Math.sin(u * TAU * 2) * .3; ENV.scale.setScalar(lerp(.6, 1, e)); } }
  confetti.userData.update(t);
  // spread 5: the train runs in from the left
  TRAIN.position.x = lerp(-.36, .07, eio(seg(t, 135.9, 141.6))); TRAIN.position.y = Math.abs(Math.sin(t * 18)) * .0008 * (t > 135.9 && t < 141.6 ? 1 : 0);
  updateScreens(t);
  // camera
  const c = CAM(t); cam.position.set(c[0], c[1], c[2]); cam.fov = c[6]; cam.lookAt(c[3], c[4], c[5]); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  post.dof.focus = Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]); post.dof.aper = c[7]; post.dof.maxCoc = 14;
  post.vig.uniforms.warm.value = .12; post.vig.uniforms.fade.value = 1;
  scene.environmentIntensity = .5; scene.backgroundIntensity = .75;
  scene.updateMatrixWorld(true); post.composer.render();
  // overlay
  OX.clearRect(0, 0, W, H);
  if (PHONE.g.visible) an.phone = toScreen(tmpV.set(.03, .13, .15).applyMatrix4(book.stage.matrixWorld));
  if (SAVED.g.visible) an.saved = toScreen(tmpV.set(-.17, .15, .01).applyMatrix4(book.sky.matrixWorld));
  if (!an.ramesh && t > 120 && t < 133) an.ramesh = toScreen(tmpV.set(-.1, .06, .21).applyMatrix4(book.stage.matrixWorld));
  HUD.drawChapter(OX, t);
  HUD.drawActions(OX, t, an);
  HUD.drawBubbles(OX, t, an, DHI);
  if (t < S.END_CARD[0]) HUD.drawSubs(OX, t, CUES);   // the end card itself shows the last line
  HUD.drawEnd(OX, t);
  if (t < 1.2 || t > S.DUR - 1.2) { OX.fillStyle = `rgba(0,0,0,${1 - seg(t, 0, 1.2) * (1 - seg(t, S.DUR - 1.2, S.DUR))})`; OX.fillRect(0, 0, W, H); }
};
window.DUR = S.DUR; window.EV = EV;
window.TEXTS = t => {
  const out = [];
  const live = CUES.map((c, i) => [c, i]).filter(([c]) => t >= c.t0 && t < c.t1 && t < S.END_CARD[0]).pop();   // drawSubs shows the newest
  if (live) out.push({ id: 'sub' + live[1], text: live[0].text, x0: 140, y0: 940, x1: 1780, y1: 1060 });
  for (const [t0, t1, a, b] of S.CHAPTERS) if (t >= t0 && t < t1) out.push({ id: 'ch' + t0, text: a + ' ' + b, x0: 300, y0: 40, x1: 1620, y1: 220 });
  for (const [id, , t0, text] of S.DLG) if (t >= t0 && t < t0 + Math.max(2.4, (DHI[id] || 2) + .9, text.replace(/\s/g, '').length / 15 + 1.6)) out.push({ id: 'bub_' + id, text, x0: 200, y0: 80, x1: 1720, y1: 700 });
  for (const [t0, t1, text] of S.THINK) if (t >= t0 && t < t1) out.push({ id: 'think' + t0, text, x0: 200, y0: 80, x1: 1720, y1: 700 });
  if (t >= S.END_CARD[0]) out.push({ id: 'end', text: 'Har Website, Bas Ek Phone Call Door. Every website, just one phone call away. Bas ek missed call dijiye', x0: 300, y0: 250, x1: 1620, y1: 900 });
  return out;
};
window.render(0);
window.READY = true;
