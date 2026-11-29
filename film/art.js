// Paper-cut art for "Ramesh Ki Kist": characters (redrawn on pose change) + props + page paintings
import { mulberry, TAU, clamp } from './engine/lib.js';
import { cv, finishCut, sh, blob, smoothOpen, crescent, paperFill, INK, rr } from './engine/paper.js';

const LW = 9, LW2 = 5;
export const PPM = 5200;   // pixels per metre for static props
export function cut(wm, hm, draw, o = {}) {
  const pad = o.pad ?? 30, w = Math.ceil(wm * PPM) + pad * 2, h = Math.ceil(hm * PPM) + pad * 2;
  const c = cv(w, h), x = c.getContext('2d'); x.translate(pad, pad);
  draw(x, w - pad * 2, h - pad * 2);
  const out = o.raw ? c : finishCut(c, o.border ?? 14, o);
  return { c: out, w: w / PPM, h: h / PPM, ax: o.ax ?? .5, ay: o.ay ?? 1 - pad / h, pad };
}
const txt = (x, s, px, py, font, col = INK, align = 'center') => { x.font = font; x.fillStyle = col; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, px, py); };

// ---------- shared body parts ----------
function eye(x, ex, ey, p, k = 1) {
  const { blink = 0, eyes = 'open', look = [0, 0] } = p;
  if (eyes === 'happy') { x.beginPath(); x.moveTo(ex - 24 * k, ey + 6); x.quadraticCurveTo(ex, ey - 34 * k, ex + 24 * k, ey + 6); x.lineWidth = 10; x.strokeStyle = INK; x.lineCap = 'round'; x.stroke(); return; }
  if (blink > .85) { x.beginPath(); x.moveTo(ex - 22 * k, ey + 3); x.quadraticCurveTo(ex, ey + 14 * k, ex + 22 * k, ey + 3); x.lineWidth = 9; x.strokeStyle = INK; x.lineCap = 'round'; x.stroke(); return; }
  const big = eyes === 'wide' ? 1.2 : 1, ry = 40 * k * big * (1 - blink * .9), rx = 21 * k * big;
  x.beginPath(); x.ellipse(ex + look[0] * 8, ey + look[1] * 9, rx, ry, 0, 0, TAU); x.fillStyle = INK; x.fill();
  if (ry > 14) { x.beginPath(); x.ellipse(ex + look[0] * 8 - 7, ey + look[1] * 9 - ry * .4, 8 * k * big, 12 * k * big, -.2, 0, TAU); x.fillStyle = '#fff'; x.fill(); }
}
function mouth(x, mx, my, m, k = 1) {
  x.lineCap = 'round'; x.strokeStyle = INK;
  if (m === 'open' || m === 'o') {
    x.beginPath(); m === 'o' ? x.ellipse(mx, my + 8, 20 * k, 26 * k, 0, 0, TAU) : (x.moveTo(mx - 38 * k, my), x.quadraticCurveTo(mx, my + 62 * k, mx + 38 * k, my), x.closePath());
    sh(x, '#8a2f2a', 6); x.save(); x.clip(); x.beginPath(); x.ellipse(mx, my + 40 * k, 22 * k, 13 * k, 0, 0, TAU); x.fillStyle = '#e8746a'; x.fill(); x.restore(); return;
  }
  x.beginPath(); x.moveTo(mx - 34 * k, my); x.quadraticCurveTo(mx, my + (m === 'flat' ? 6 : 34) * k, mx + 34 * k, my); x.lineWidth = 10; x.stroke();
}
// a two-segment limb from the shoulder; returns the hand position
function limb(x, sx, sy, a1, l1, a2, l2, w, col) {
  const ex = sx + Math.sin(a1) * l1, ey = sy + Math.cos(a1) * l1, hx = ex + Math.sin(a1 + a2) * l2, hy = ey + Math.cos(a1 + a2) * l2;
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.lineTo(hx, hy); x.lineWidth = w + LW2 * 2; x.strokeStyle = INK; x.stroke();
  x.lineWidth = w; x.strokeStyle = col; x.stroke();
  return [hx, hy];
}
function hand(x, hx, hy, skin, r = 30) { x.beginPath(); x.arc(hx, hy, r, 0, TAU); sh(x, skin, LW2); }
function keypadPhone(x, cx, cy, s = 1, rot = 0) {
  x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(s, s);
  rr(x, -34, -62, 68, 124, 16); sh(x, '#2f4b7c', LW2);
  rr(x, -24, -50, 48, 36, 6); sh(x, '#9fe0b0', 4);
  x.fillStyle = '#dfe7f5'; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { x.beginPath(); x.arc(-18 + c * 18, 0 + r * 14, 5, 0, TAU); x.fill(); }
  x.restore();
}

// ---------- Ramesh ----------
export const CH_W = 900, CH_H = 1120;
const R_SKIN = '#b8794c', R_SKIN_S = '#9a5d36', KURTA = '#f6f0de', KURTA_S = '#ddd0b0', PAGDI = '#f3c64a', PAGDI_S = '#d9a12a', GAMCHHA = '#e2552c';
const R_ARMS = {   // [a1, a2] for right (canvas-left) and left (canvas-right) arm; angles from straight down
  idle: [[.18, -.1], [-.18, .1]], phone: [[2.35, 2.2], [-.2, .15]], scratch: [[.18, -.6], [-2.5, -1.9]],
  cheer: [[-2.5, -.35], [2.5, .35]], tap: [[.6, 1.9], [-.6, -1.9]], point: [[.18, -.1], [-1.9, -.1]],
};
export function drawRamesh(x, p = {}) {
  const { arms = 'idle', mouth: m = 'smile', bob = 0, walk = 0, stride = 0 } = p;
  x.clearRect(0, 0, CH_W, CH_H);
  x.save(); x.translate(0, -bob * 30);
  // legs + sandals
  const s = Math.sin(walk) * stride;
  for (const [lx, d] of [[400, s], [500, -s]]) { x.save(); x.translate(lx, 930); x.rotate(d * .35); rr(x, -24, -10, 48, 100, 18); sh(x, R_SKIN, LW2); blob(x, 0, 108, 46, 18, .03, 3); sh(x, '#7a4a2a', LW2); x.restore(); }
  // dhoti
  const dhoti = () => { x.beginPath(); x.moveTo(330, 760); x.lineTo(570, 760); x.lineTo(600, 960); x.quadraticCurveTo(450, 990, 300, 960); x.closePath(); };
  crescent(x, dhoti, '#e6dcc2', 26, 0, '#fbf8ee'); dhoti(); sh(x, null, LW);
  x.beginPath(); x.moveTo(450, 780); x.lineTo(450, 970); x.lineWidth = 4; x.strokeStyle = '#cbbd9a'; x.stroke();
  // arms behind the kurta's edge are drawn after the body (front), so order: body, then arms
  const kurta = () => { x.beginPath(); x.moveTo(350, 470); x.quadraticCurveTo(450, 445, 550, 470); x.lineTo(590, 800); x.quadraticCurveTo(450, 825, 310, 800); x.closePath(); };
  crescent(x, kurta, KURTA_S, 30, 0, KURTA); kurta(); sh(x, null, LW);
  x.beginPath(); x.moveTo(450, 470); x.lineTo(450, 600); x.lineWidth = 4; x.strokeStyle = '#b9ab88'; x.stroke();
  for (const by of [510, 545, 580]) { x.beginPath(); x.arc(458, by, 6, 0, TAU); x.fillStyle = '#b9ab88'; x.fill(); }
  // gamchha over the left shoulder
  x.beginPath(); x.moveTo(520, 455); x.lineTo(575, 470); x.lineTo(600, 720); x.lineTo(555, 730); x.closePath(); sh(x, GAMCHHA, LW2);
  x.strokeStyle = '#fff3c4'; x.lineWidth = 5; for (const yy of [520, 600, 680]) { x.beginPath(); x.moveTo(540, yy); x.lineTo(590, yy + 6); x.stroke(); }
  // head
  x.beginPath(); x.arc(320, 330, 30, 0, TAU); x.arc(580, 330, 30, 0, TAU); sh(x, R_SKIN, LW2);   // ears
  const head = () => blob(x, 450, 330, 140, 150, .03, 11);
  crescent(x, head, R_SKIN_S, 26, 18, R_SKIN); head(); sh(x, null, LW);
  // pagdi (turban)
  const tb = () => { x.beginPath(); x.moveTo(305, 270); x.quadraticCurveTo(310, 140, 450, 135); x.quadraticCurveTo(590, 140, 595, 270); x.quadraticCurveTo(450, 225, 305, 270); x.closePath(); };
  crescent(x, tb, PAGDI_S, 24, 14, PAGDI); tb(); sh(x, null, LW);
  x.strokeStyle = PAGDI_S; x.lineWidth = 6; for (const k of [0, 1, 2]) { x.beginPath(); x.moveTo(320 + k * 20, 245 - k * 30); x.quadraticCurveTo(450, 190 - k * 35, 580 - k * 20, 245 - k * 30); x.stroke(); }
  // face
  eye(x, 400, 320, p); eye(x, 500, 320, p);
  x.beginPath(); x.moveTo(370, 262); x.lineTo(425, 270); x.moveTo(475, 270); x.lineTo(530, 262); x.lineWidth = 9; x.strokeStyle = INK; x.lineCap = 'round'; x.stroke();   // brows
  x.beginPath(); x.moveTo(450, 340); x.quadraticCurveTo(470, 375, 445, 382); x.lineWidth = 6; x.stroke();   // nose
  mouth(x, 450, 425, m, .9);
  x.beginPath(); x.moveTo(380, 405); x.quadraticCurveTo(415, 380, 450, 398); x.quadraticCurveTo(485, 380, 520, 405); x.quadraticCurveTo(485, 412, 450, 404); x.quadraticCurveTo(415, 412, 380, 405); sh(x, INK, 0);   // moustache
  x.beginPath(); x.ellipse(370, 380, 22, 13, 0, 0, TAU); x.ellipse(530, 380, 22, 13, 0, 0, TAU); x.fillStyle = 'rgba(230,90,70,.35)'; x.fill();
  // arms + phone
  const A = R_ARMS[arms] || R_ARMS.idle, wv = p.wave ? Math.sin(p.wave) * .25 : 0;
  const hR = limb(x, 365, 500, A[0][0], 150, A[0][1], 140, 58, KURTA), hL = limb(x, 535, 500, A[1][0] + wv, 150, A[1][1], 140, 58, KURTA);
  hand(x, ...hR, R_SKIN); hand(x, ...hL, R_SKIN);
  if (arms === 'phone') keypadPhone(x, hR[0] + 10, hR[1] - 10, 1, -.35);
  else if (arms === 'tap') keypadPhone(x, (hR[0] + hL[0]) / 2, (hR[1] + hL[1]) / 2 - 40, 1.25, 0);
  else if (arms === 'cheer') keypadPhone(x, hR[0], hR[1] - 50, 1, .3);
  else keypadPhone(x, hR[0], hR[1] + 20, .9, .2);
  x.restore();
}

// ---------- Agent ("Call Dost": a round paper buddy with a headset) ----------
export const AG_W = 760, AG_H = 820;
export function drawAgent(x, p = {}) {
  const { mouth: m = 'smile', wave = 0, bob = 0 } = p;
  x.clearRect(0, 0, AG_W, AG_H);
  x.save(); x.translate(0, -bob * 24);
  for (const fx of [300, 460]) { blob(x, fx, 770, 60, 26, .03, fx); sh(x, '#f08a3c', LW2); }   // feet
  // antenna with signal arcs
  x.beginPath(); x.moveTo(380, 170); x.lineTo(380, 90); x.lineWidth = 12; x.strokeStyle = INK; x.stroke();
  x.beginPath(); x.arc(380, 80, 22, 0, TAU); sh(x, '#ffd23f', LW2);
  x.lineWidth = 9; for (const r of [55, 90]) { x.beginPath(); x.arc(380, 80, r, -2.4, -.75); x.stroke(); }
  const body = () => blob(x, 380, 470, 280, 300, .025, 5);
  crescent(x, body, '#1e8c80', 30, 26, '#2fb7a6'); body(); sh(x, null, LW);
  blob(x, 380, 520, 190, 180, .03, 9); sh(x, '#bdf0e6', 0);   // face patch
  // arms
  const a = Math.sin(wave) * .5;
  limb(x, 130, 520, .5, 110, -.2, 0, 52, '#2fb7a6'); hand(x, 95, 625, '#2fb7a6', 34);
  const hr = limb(x, 630, 500, -2.3 - a, 120, 0, 0, 52, '#2fb7a6'); hand(x, ...hr, '#2fb7a6', 34);
  // headset
  x.beginPath(); x.arc(380, 470, 300, -2.7, -.44); x.lineWidth = 22; x.strokeStyle = INK; x.stroke(); x.lineWidth = 12; x.strokeStyle = '#5a6b7a'; x.stroke();
  for (const ex of [95, 665]) { blob(x, ex, 430, 50, 80, .03, ex); sh(x, '#ff7a45', LW2); }
  x.beginPath(); x.moveTo(110, 490); x.quadraticCurveTo(160, 640, 300, 640); x.lineWidth = 10; x.strokeStyle = INK; x.stroke();
  x.beginPath(); x.arc(305, 640, 18, 0, TAU); sh(x, '#ff7a45', 4);
  eye(x, 315, 470, p, 1.3); eye(x, 445, 470, p, 1.3);
  x.beginPath(); x.ellipse(260, 545, 30, 16, 0, 0, TAU); x.ellipse(500, 545, 30, 16, 0, 0, TAU); x.fillStyle = 'rgba(255,110,90,.4)'; x.fill();
  mouth(x, 380, 570, m, 1.2);
  x.restore();
}

// ---------- Operator ----------
const O_SKIN = '#c4865a', O_SKIN_S = '#a5683f', O_KURTA = '#3aa676', O_KURTA_S = '#2b8259';
export function drawOperator(x, p = {}) {
  const { mouth: m = 'smile', arms = 'mic' } = p;
  x.clearRect(0, 0, CH_W, CH_H);
  // bun + hair
  x.beginPath(); x.arc(450, 150, 70, 0, TAU); sh(x, '#2b1d18', LW2);
  const kurta = () => { x.beginPath(); x.moveTo(340, 480); x.quadraticCurveTo(450, 455, 560, 480); x.lineTo(610, 1040); x.lineTo(290, 1040); x.closePath(); };
  crescent(x, kurta, O_KURTA_S, 30, 0, O_KURTA); kurta(); sh(x, null, LW);
  x.beginPath(); x.moveTo(330, 500); x.quadraticCurveTo(450, 640, 570, 500); x.lineWidth = 34; x.strokeStyle = '#ffc93c'; x.stroke();   // dupatta
  x.beginPath(); x.arc(320, 330, 28, 0, TAU); x.arc(580, 330, 28, 0, TAU); sh(x, O_SKIN, LW2);
  const head = () => blob(x, 450, 330, 135, 150, .03, 21);
  crescent(x, head, O_SKIN_S, 24, 18, O_SKIN); head(); sh(x, null, LW);
  x.beginPath(); x.moveTo(315, 330); x.quadraticCurveTo(320, 170, 450, 175); x.quadraticCurveTo(580, 170, 585, 330); x.quadraticCurveTo(560, 230, 450, 240); x.quadraticCurveTo(340, 230, 315, 330); sh(x, '#2b1d18', LW2);
  eye(x, 400, 335, p, .9); eye(x, 500, 335, p, .9);
  x.lineWidth = 6; x.strokeStyle = INK; x.beginPath(); x.arc(400, 338, 38, 0, TAU); x.moveTo(538, 338); x.arc(500, 338, 38, 0, TAU); x.moveTo(438, 335); x.lineTo(462, 335); x.stroke();   // glasses
  x.beginPath(); x.arc(450, 280, 8, 0, TAU); x.fillStyle = '#d2342c'; x.fill();   // bindi
  mouth(x, 450, 420, m, .85);
  const hR = limb(x, 365, 520, arms === 'mic' ? 2.2 : .2, 150, arms === 'mic' ? 2.0 : -.1, 140, 56, O_KURTA);
  const hL = limb(x, 535, 520, arms === 'point' ? -1.8 : -.2, 150, .1, 140, 56, O_KURTA);
  hand(x, ...hR, O_SKIN); hand(x, ...hL, O_SKIN);
  if (arms === 'mic') { x.save(); x.translate(hR[0] + 20, hR[1] - 40); x.rotate(-.5); rr(x, -14, 0, 28, 110, 10); sh(x, '#3b3b46', LW2); x.beginPath(); x.arc(0, -10, 34, 0, TAU); sh(x, '#9aa3b5', LW2); x.restore(); }
}

// ---------- props ----------
export function hill(wm, hm, col, shade, seed, o = {}) {
  return cut(wm, hm, (x, W, H) => {
    const R = mulberry(seed), n = o.bumps ?? 3, pts = [[0, H]];
    for (let i = 0; i <= n * 2; i++) { const u = i / (n * 2), top = i % 2 === 0 ? (.25 + R() * .45) : (.05 + R() * .2); pts.push([u * W, H * (i % 2 ? top : top + .1) + (i === 0 || i === n * 2 ? H * .35 : 0)]); }
    pts.push([W, H]);
    const path = () => { x.beginPath(); x.moveTo(0, H + 40); x.lineTo(pts[1][0], pts[1][1]); smoothOpen(x, pts.slice(1, -1), false); x.lineTo(W, H + 40); x.closePath(); };
    crescent(x, path, shade, 40, 30, col); path(); sh(x, null, LW);
    if (o.flowers) for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(W * (.05 + R() * .9), H * (.45 + R() * .5), 9 + R() * 7, 0, TAU); x.fillStyle = R() < .8 ? '#ffd52e' : '#fff3a0'; x.fill(); }
  }, { ay: 1, ...o });
}
export function tree(hm, col, shade, seed) {
  return cut(hm * .75, hm, (x, W, H) => {
    rr(x, W / 2 - 22, H * .45, 44, H * .55, 10); sh(x, '#8d5a31', LW2 + 1);
    const c = () => blob(x, W / 2, H * .34, W * .46, H * .32, .08, seed);
    crescent(x, c, shade, 34, 30, col); c(); sh(x, null, LW);
    const R = mulberry(seed); for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(W * (.3 + R() * .4), H * (.2 + R() * .3), 14, 0, TAU); x.fillStyle = '#ff9f3a'; x.fill(); sh(x, null, 4); }
  });
}
export function hut(wm) {
  return cut(wm, wm * .85, (x, W, H) => {
    const wall = () => { rr(x, W * .1, H * .42, W * .8, H * .58, 10); };
    crescent(x, wall, '#c27f48', 30, 0, '#e0a266'); wall(); sh(x, null, LW);
    rr(x, W * .42, H * .62, W * .18, H * .38, 8); sh(x, '#6b3f22', LW2);
    rr(x, W * .17, H * .58, W * .14, W * .12, 6); sh(x, '#ffe39a', LW2);
    const roof = () => { x.beginPath(); x.moveTo(0, H * .48); x.quadraticCurveTo(W * .5, -H * .05, W, H * .48); x.closePath(); };
    crescent(x, roof, '#caa040', 0, 26, '#ecc458'); roof(); sh(x, null, LW);
    x.strokeStyle = '#b98d2d'; x.lineWidth = 5; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(W * i / 9, H * .46); x.lineTo(W * .5 + (W * i / 9 - W * .5) * .5, H * .12); x.stroke(); }
  });
}
export function sign(wm, text, sub) {
  return cut(wm, wm * .8, (x, W, H) => {
    rr(x, W / 2 - 18, H * .32, 36, H * .68, 8); sh(x, '#8d5a31', LW2 + 1);
    const b = () => { x.beginPath(); x.moveTo(W * .03, H * .05); x.lineTo(W * .97, H * .02); x.lineTo(W * .98, H * .5); x.lineTo(W * .02, H * .53); x.closePath(); };
    crescent(x, b, '#b98150', 0, 20, '#d9a36c'); b(); sh(x, null, LW);
    txt(x, text, W / 2, H * .2, `700 ${Math.round(W * .1)}px Fredoka`, '#5a3417'); if (sub) txt(x, sub, W / 2, H * .38, `600 ${Math.round(W * .08)}px Fredoka`, '#7a2b1a');
  });
}
// a paper card: title + lines, optional tick
export function card(wm, hm, title, lines = [], o = {}) {
  return cut(wm, hm, (x, W, H) => {
    rr(x, 0, 0, W, H, 26); sh(x, o.col || '#fffaf0', LW);
    if (o.band) { x.save(); rr(x, 0, 0, W, H, 26); x.clip(); x.fillStyle = o.band; x.fillRect(0, 0, W, H * .3); x.restore(); rr(x, 0, 0, W, H, 26); sh(x, null, LW); }
    txt(x, title, W / 2, H * (o.band ? .15 : .3), `700 ${o.tsize || Math.round(H * .2)}px ${o.font || 'Fredoka'}`, o.tcol || INK);
    lines.forEach((l, i) => txt(x, l, W / 2, H * (o.band ? .45 : .58) + i * H * (o.lh || .2), `600 ${o.lsize || Math.round(H * .14)}px Fredoka`, o.lcol || '#5a3417'));
  }, o);
}
export function websiteCard(wm) {
  return cut(wm, wm * 1.6, (x, W, H) => {
    rr(x, W / 2 - 16, W * .7, 32, H - W * .7, 8); sh(x, '#7d7f86', LW2 + 1);   // pole
    rr(x, 0, 0, W, W * .78, 18); sh(x, '#ffffff', LW);
    x.save(); rr(x, 0, 0, W, W * .78, 18); x.clip(); x.fillStyle = '#cfd8e6'; x.fillRect(0, 0, W, W * .13); x.restore(); rr(x, 0, 0, W, W * .78, 18); sh(x, null, LW);
    for (const [i, c] of [['#ff6159', 0], ['#ffbd2e', 1], ['#28c941', 2]].map(([c, i]) => [i, c])) { x.beginPath(); x.arc(W * (.08 + i * .07), W * .065, W * .022, 0, TAU); x.fillStyle = c; x.fill(); }
    txt(x, 'LOGIN', W / 2, W * .23, `700 ${W * .1}px Fredoka`, '#2f4b7c');
    for (const [k, label] of [[0, 'CAPTCHA  x7Gq2'], [1, 'OTP  _ _ _ _'], [2, 'Password  ****']]) { rr(x, W * .1, W * (.32 + k * .14), W * .8, W * .1, 8); sh(x, '#f3f5f9', 4, '#8c96a8'); txt(x, label, W * .5, W * (.37 + k * .14), `600 ${W * .055}px Fredoka`, '#5d6676'); }
  });
}
export function bigPhone(hm) {   // returns the item; its screen is drawn by a dynamic plane on top
  return cut(hm * .52, hm, (x, W, H) => {
    rr(x, 0, 0, W, H, W * .2); crescent(x, () => rr(x, 0, 0, W, H, W * .2), '#22385e', 30, 0, '#2f4b7c'); rr(x, 0, 0, W, H, W * .2); sh(x, null, LW);
    rr(x, W * .14, H * .08, W * .72, H * .36, 18); sh(x, '#1d2b3f', LW2);
    const keys = '123456789*0#';
    for (let i = 0; i < 12; i++) { const c = i % 3, r = (i / 3) | 0, cx = W * (.24 + c * .26), cy = H * (.55 + r * .1); x.beginPath(); x.ellipse(cx, cy, W * .1, H * .038, 0, 0, TAU); sh(x, '#e7edf7', 4); txt(x, keys[i], cx, cy + 2, `700 ${H * .045}px Fredoka`, '#2f4b7c'); }
  });
}
export const PHONE_SCREEN = { x: .14, y: .08, w: .72, h: .36 };   // fractions of the bigPhone art
export function clockFace(rm) {
  return cut(rm * 2, rm * 2, (x, W) => {
    x.beginPath(); x.arc(W / 2, W / 2, W * .48, 0, TAU); sh(x, '#fffaf0', LW);
    x.beginPath(); x.arc(W / 2, W / 2, W * .48, -Math.PI / 2, -Math.PI / 2 + TAU * 30 / 60); x.lineTo(W / 2, W / 2); x.closePath(); x.fillStyle = 'rgba(47,183,166,.35)'; x.fill();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.beginPath(); x.moveTo(W / 2 + Math.sin(a) * W * .38, W / 2 - Math.cos(a) * W * .38); x.lineTo(W / 2 + Math.sin(a) * W * .44, W / 2 - Math.cos(a) * W * .44); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); }
    txt(x, '30 s', W / 2, W * .7, `700 ${W * .13}px Fredoka`, '#1e8c80');
  }, { ay: .5 });
}
export function clockHand(rm) { return cut(rm * .16, rm * .9, (x, W, H) => { rr(x, 0, 0, W, H, W / 2); sh(x, '#e2552c', LW2); }, { ay: .92, border: 8 }); }
export function stamp(wm, text, col = '#d8342c') {
  return cut(wm, wm * .34, (x, W, H) => {
    rr(x, 8, 8, W - 16, H - 16, 20); x.lineWidth = 16; x.strokeStyle = col; x.stroke(); rr(x, 30, 30, W - 60, H - 60, 12); x.lineWidth = 6; x.stroke();
    txt(x, text, W / 2, H / 2 + 4, `${Math.round(H * .38)}px "Lilita One"`, col);
  }, { border: 10 });
}
export function laptop(wm) {   // screen drawn by a dynamic plane; this is the bezel + base
  return cut(wm, wm * .7, (x, W, H) => {
    rr(x, W * .04, 0, W * .92, H * .82, 22); sh(x, '#3b4150', LW);
    x.beginPath(); x.moveTo(0, H * .86); x.lineTo(W, H * .86); x.lineTo(W * .94, H); x.lineTo(W * .06, H); x.closePath(); sh(x, '#b9c0cc', LW);
    rr(x, W * .07, H * .03, W * .86, H * .74, 8); x.fillStyle = '#ffffff'; x.fill();
  });
}
export const LAPTOP_SCREEN = { x: .07, y: .03, w: .86, h: .74 };
export function cloud(wm, seed, col = '#ffffff') {
  return cut(wm, wm * .55, (x, W, H) => {
    const p = () => { x.beginPath(); x.moveTo(W * .1, H * .9); x.arc(W * .22, H * .66, H * .28, Math.PI * .6, Math.PI * 1.55); x.arc(W * .45, H * .42, H * .38, Math.PI * 1.1, Math.PI * 1.85); x.arc(W * .72, H * .5, H * .32, Math.PI * 1.25, Math.PI * .1); x.arc(W * .82, H * .72, H * .2, Math.PI * 1.6, Math.PI * .5); x.closePath(); };
    crescent(x, p, '#d7e6f2', 0, -22, col); p(); sh(x, null, LW);
  }, { ay: 0 });
}
export function digitTile(d, col = '#ffd23f') {
  return cut(.016, .018, (x, W, H) => { rr(x, 0, 0, W, H, 14); sh(x, col, LW2); txt(x, d, W / 2, H / 2 + 4, `700 ${H * .7}px Fredoka`, INK); }, { border: 8 });
}
export function slots(n) {
  return cut(.19, .03, (x, W, H) => {
    rr(x, 0, 0, W, H, 16); sh(x, '#fffaf0', LW2);
    for (let i = 0; i < n; i++) { rr(x, W * (.03 + i * .097), H * .18, W * .08, H * .64, 8); sh(x, '#efe6d2', 4, '#a89a80'); }
  });
}
export function envelope(wm) {
  return cut(wm, wm * .66, (x, W, H) => {
    rr(x, 0, 0, W, H, 12); sh(x, '#fff5d6', LW);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(W / 2, H * .55); x.lineTo(W, 0); sh(x, null, LW2);
    txt(x, 'SMS', W / 2, H * .78, `700 ${H * .2}px Fredoka`, '#1e8c80');
  });
}
export function trainPart(wm, kind) {
  return cut(wm, wm * .55, (x, W, H) => {
    for (const wx of [.22, .78]) { x.beginPath(); x.arc(W * wx, H * .86, H * .13, 0, TAU); sh(x, '#3b3b46', LW2); x.beginPath(); x.arc(W * wx, H * .86, H * .05, 0, TAU); x.fillStyle = '#c9c2b0'; x.fill(); }
    if (kind === 'engine') {
      rr(x, W * .05, H * .3, W * .9, H * .5, 20); sh(x, '#d8342c', LW); rr(x, W * .55, H * .05, W * .38, H * .4, 14); sh(x, '#b8262a', LW);
      rr(x, W * .62, H * .12, W * .24, H * .18, 6); sh(x, '#ffe39a', LW2); rr(x, W * .12, H * .1, W * .1, H * .22, 6); sh(x, '#3b3b46', LW2);
      x.beginPath(); x.arc(W * .08, H * .5, H * .07, 0, TAU); sh(x, '#ffd23f', LW2);
    } else {
      rr(x, W * .04, H * .15, W * .92, H * .65, 16); sh(x, '#3a7bd5', LW);
      for (let i = 0; i < 4; i++) { rr(x, W * (.1 + i * .21), H * .27, W * .15, H * .2, 6); sh(x, '#ffe39a', LW2); }
      txt(x, kind, W / 2, H * .62, `700 ${H * .14}px Fredoka`, '#fff');
    }
  });
}
export function desk(wm) {
  return cut(wm, wm * .45, (x, W, H) => { rr(x, 0, 0, W, H * .2, 10); sh(x, '#b27a45', LW); rr(x, W * .06, H * .2, W * .08, H * .8, 6); sh(x, '#8d5a31', LW2); rr(x, W * .86, H * .2, W * .08, H * .8, 6); sh(x, '#8d5a31', LW2); });
}

// ---------- pages (2048 × 1396): ground = the lower page, sky = the standing page ----------
export const PW = 2048, PH = 1396;
export function page(col, seed, paint) {
  const c = cv(PW, PH), x = c.getContext('2d'); paperFill(x, PW, PH, col, seed);
  paint?.(x, PW, PH); return c;
}
export const sunDisk = (x, cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = '#ffd84a'; x.fill(); x.lineWidth = 10; x.strokeStyle = INK; x.stroke(); };
export function rows(x, W, H, col, n, y0 = .1) { x.strokeStyle = col; x.lineWidth = 14; x.lineCap = 'round'; for (let i = 0; i < n; i++) { const y = H * (y0 + i * (1 - y0) / n); x.beginPath(); x.moveTo(W * .03, y); x.quadraticCurveTo(W * .5, y + 30, W * .97, y); x.stroke(); } }
export { clamp };
