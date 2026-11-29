// 2D overlay on the 1920×1080 #ov canvas: subtitles, speech/thought bubbles, chapter banners, sound words, end card
import { seg, back, clamp, eo } from './engine/lib.js';
import { VO, VO_SPLIT, DLG, THINK, CHAPTERS, ACTIONS, END_CARD, REPO } from './story.js';
const INK = '#3a2a24', CREAM = '#fff6e0';

function wrap(x, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function outlined(x, s, px, py, fill = CREAM, stroke = INK, lw = 9) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(s, px, py); x.fillStyle = fill; x.fillText(s, px, py); }

// subtitle cues: narration parts + dialogue translations
export function cues(durEN, durHI) {
  const out = [];
  const read = s => s.replace(/\s/g, '').length / 15 + 1.62;   // reading time (+ a frame or two of margin)
  for (const [id, t0, en] of VO) {
    if (id === 'n15') continue;   // the end card shows the closing line
    const parts = VO_SPLIT[id] || [[0, en]], end = Math.max(t0 + (durEN[id] || 3) + .5, t0 + read(en));
    parts.forEach(([o, s], k) => out.push({ t0: t0 + o, t1: k + 1 < parts.length ? t0 + parts[k + 1][0] : end, text: s, kind: 'vo' }));
  }
  for (const [id, , t0, , en] of DLG) out.push({ t0, t1: t0 + Math.max(1.8, (durHI[id] || 2) + .6, read(en)), text: en, kind: 'dlg' });
  return out.sort((a, b) => a.t0 - b.t0);
}
export function drawSubs(x, t, C) {
  const now = C.filter(c => t >= c.t0 && t < c.t1);
  if (!now.length) return;
  const c = now[now.length - 1];
  x.font = '600 40px Fredoka'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const lines = wrap(x, c.text, 1640), a = Math.min(seg(t, c.t0, c.t0 + .15), 1 - seg(t, c.t1 - .15, c.t1));
  x.save(); x.globalAlpha = a;
  lines.forEach((l, i) => outlined(x, l, 960, 1030 - (lines.length - 1 - i) * 50, c.kind === 'dlg' ? '#fff1a8' : CREAM));
  x.restore();
}

function bubble(x, text, ax, ay, k, o = {}) {
  x.font = `600 ${o.size || 36}px Fredoka`;
  const lines = wrap(x, text, o.maxW || 560), lh = (o.size || 36) * 1.25;
  const w = Math.max(...lines.map(l => x.measureText(l).width)) + 56, h = lines.length * lh + 34;
  let bx = clamp(ax - w / 2 + (o.dx || 0), 30, 1890 - w), by = clamp(ay - h - 70, 20, 1080 - 200 - h);
  x.save(); x.translate(ax, ay - 40); x.scale(k, k); x.translate(-ax, -(ay - 40));
  x.fillStyle = o.fill || '#ffffff'; x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round';
  x.beginPath(); x.roundRect(bx, by, w, h, 28);
  if (o.think) { x.fill(); x.stroke(); for (const [r, f] of [[16, .35], [10, .7]]) { x.beginPath(); x.arc(bx + w / 2 + (ax - bx - w / 2) * f, by + h + (ay - 40 - by - h) * f, r, 0, Math.PI * 2); x.fill(); x.stroke(); } }
  else { const tx = clamp(ax, bx + 40, bx + w - 40); x.moveTo(tx - 22, by + h); x.lineTo(ax, ay - 34); x.lineTo(tx + 22, by + h); x.fill(); x.stroke(); x.beginPath(); x.roundRect(bx, by, w, h, 28); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(tx - 20, by + h - 3); x.lineTo(tx + 20, by + h - 3); x.lineWidth = 8; x.strokeStyle = o.fill || '#fff'; x.stroke(); }
  x.fillStyle = o.col || INK; x.textAlign = 'left'; x.textBaseline = 'top';
  lines.forEach((l, i) => x.fillText(l, bx + 28, by + 18 + i * lh));
  x.restore();
}
// anchors: {ramesh:[sx,sy], agent:[sx,sy], ...} screen positions of heads
export function drawBubbles(x, t, an, durHI) {
  for (const [id, who, t0, text] of DLG) {
    const t1 = t0 + Math.max(2.4, (durHI[id] || 2) + .9, text.replace(/\s/g, '').length / 15 + 1.6);
    if (t < t0 - .05 || t > t1 || !an[who]) continue;
    const k = back(seg(t, t0 - .05, t0 + .3), 2) * (1 - seg(t, t1 - .2, t1));
    bubble(x, text, an[who][0], an[who][1], k, { fill: who === 'agent' ? '#e6fbf6' : '#fff7e3', col: who === 'agent' ? '#1b5e56' : '#5a3417' });
  }
  for (const [t0, t1, text] of THINK) {
    if (t < t0 || t > t1 || !an.ramesh) continue;
    const k = back(seg(t, t0, t0 + .3), 2) * (1 - seg(t, t1 - .2, t1)), dx = text === 'Seat confirm?' ? 260 : -200;
    bubble(x, text, an.ramesh[0], an.ramesh[1], k, { think: true, dx, size: 34, fill: '#fffdf2' });
  }
}
export function drawChapter(x, t) {
  for (const [t0, t1, small, big] of CHAPTERS) {
    if (t < t0 || t > t1) continue;
    const a = Math.min(seg(t, t0, t0 + .35), 1 - seg(t, t1 - .35, t1)), y = 120 - (1 - eo(seg(t, t0, t0 + .5))) * 40;
    x.save(); x.globalAlpha = a; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = 'italic 40px "IM Fell English"'; outlined(x, small, 960, y - 6, '#fff6e0', INK, 7);
    x.font = '84px "Lilita One"'; outlined(x, big, 960, y + 78, '#ffcf3f', INK, 12);
    x.restore();
  }
}
export function drawActions(x, t, an) {
  for (const [t0, text, who, [c1, c2]] of ACTIONS) {
    const p = an[who]; if (!p || t < t0 || t > t0 + 1.3) continue;
    const k = back(seg(t, t0, t0 + .25), 2.4), a = 1 - seg(t, t0 + 1, t0 + 1.3);
    x.save(); x.globalAlpha = a; x.translate(p[0] + 120, p[1] - 90); x.rotate(-.12); x.scale(k, k);
    x.font = '76px "Lilita One"'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const g = x.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, c1); g.addColorStop(1, c2);
    outlined(x, text, 0, 0, g, INK, 12); x.restore();
  }
}
export function drawEnd(x, t) {
  const [t0] = END_CARD; if (t < t0) return;
  const a = seg(t, t0, t0 + .8);
  x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(20,14,10,.45)'; x.fillRect(0, 0, 1920, 1080);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '112px "Lilita One"'; outlined(x, 'Har Website,', 960, 330, '#ffcf3f', INK, 14); outlined(x, 'Bas Ek Phone Call Door', 960, 450, '#ffcf3f', INK, 14);
  x.font = '600 46px Fredoka'; outlined(x, 'Every website, just one phone call away.', 960, 560, CREAM, INK, 9);
  const b = back(seg(t, t0 + 1.2, t0 + 1.6), 2);
  x.save(); x.translate(960, 680); x.scale(b, b); x.fillStyle = '#2fb7a6'; x.strokeStyle = INK; x.lineWidth = 7;
  x.beginPath(); x.roundRect(-330, -55, 660, 110, 40); x.fill(); x.stroke();
  x.font = '600 50px Fredoka'; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText('Bas ek missed call dijiye', 0, 4); x.restore();
  x.textBaseline = 'alphabetic'; x.font = '500 34px Fredoka'; outlined(x, REPO, 960, 820, CREAM, INK, 7);
  x.font = '500 26px Fredoka'; outlined(x, 'Demo data · fictional records · prototype', 960, 880, '#e8dcc4', INK, 6);
  x.restore();
}
