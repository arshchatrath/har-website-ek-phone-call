// Final cut: trims the paper story to fit 3:00 and splices in the full-screen LIVE DEMO (real screen recording of the app,
// from record-demo.mjs) just before the end card: ... book closes -> title card -> demo -> end card. Rewrites subtitles_en.srt to match.
// Usage: node film/tools/splice-demo.mjs <film.mp4 straight from the render> <demo.webm> <bed.wav> <out.mp4>
//   bed.wav: demo-bed.py 33 (= insert length + one crossfade). Run it on the unspliced film and its fresh subtitles_en.srt only.
import { chromium } from 'playwright';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [SRC, DEMO, BED, OUT] = process.argv.slice(2).map(p => path.resolve(p));
const F = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = process.env.LEMO_OPUSCAR_HOME || path.join(os.homedir(), 'lemo-opuscar');
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
const AT = 164.75;                    // splice point (frame 3954): after the book closes, before the end card and its closing line (n15 @ 165.0)
// Story beats cut for the 3:00 limit, on frame boundaries with no voice: the quiet hold before chapter 2, one bar of score before
// the PM-Kisan answer, and chapters 5-6 (train ticket, operator), which the live demo now shows for real.
const CUTS = [[32.25, 34.625], [111.5, 113 + 2 / 3], [135.75, 161.75]];
const CARD = 1.5, IN = 2.6, LEN = 31.0;   // title card; demo clip = demo.webm [IN, IN + LEN] (cuts browser start-up + tail only, nothing in between)
const INS = CARD + LEN, XF = .5;      // insert length; audio crossfade at each join
const URL = 'ek-phone-call.onrender.com';
// Caption cues, seconds from the start of the insert = record-demo.mjs's printed marks - 0.8 s (marks run ~0.3 s behind the video; re-check after re-recording).
const CUES = [
  [1.5, 6.9, 'LIVE DEMO: a call on the real website. The agent greets the caller in Hindi; he asks about his PM-Kisan instalment.'],
  [6.9, 9.7, 'The agent asks for the 10-digit ID. 1111111111 goes in on the keypad.'],
  [9.7, 12.2, 'The agent reads the ID back to confirm, and the caller says yes.'],
  [12.2, 16.2, "Right panel: the agent's cloud browser opens the demo government site, types the ID, clicks Get Data, reads the status."],
  [16.2, 19.6, 'Your PM-Kisan instalment of 2,000 rupees was credited on 24 November.'],
  [19.6, 22.1, 'The same answer goes out as an SMS.'],
  [22.1, 29.0, 'New website? An operator dictates the steps with Wispr Flow (typed here); they become a skill, tested live.'],
  [29.0, INS, 'Test passed: the PNR status is read straight off the page. Save it, and the next call can use it.'],
];

// 1. paper-style overlays (the film's fonts and colours), rendered to transparent PNGs
const css = `<link rel="stylesheet" href="file:///${LIB.replace(/\\/g, '/')}/core/fonts/fonts.css"><style>
  body { margin: 0; width: 1920px; height: 1080px; background: transparent; position: relative; }
  .o { -webkit-text-stroke: 10px #3a2a24; paint-order: stroke fill; }
  .cap { position: absolute; left: 140px; right: 140px; bottom: 34px; text-align: center; font: 600 40px/50px Fredoka; color: #fff6e0; }
  .tag { position: absolute; top: 12px; left: 50%; transform: translateX(-50%) rotate(-1.2deg); background: #fff6e0; border: 5px solid #3a2a24; border-radius: 16px;
         padding: 6px 26px; font: 600 30px Fredoka; color: #3a2a24; box-shadow: 6px 6px 0 rgba(58,42,36,.35); white-space: nowrap; }
  .tag b { font: 34px "Lilita One"; color: #d9442e; letter-spacing: 1px; margin-right: 10px; }
  .tag i { font-style: normal; color: #1d6b4f; margin-left: 14px; }
  .card { position: absolute; inset: 0; background: rgba(20,14,10,.55); display: grid; place-content: center; text-align: center; }
  .card h1 { margin: 0; font: 150px "Lilita One"; color: #ffcf3f; -webkit-text-stroke: 16px #3a2a24; }
  .card p { margin: 18px 0 0; font: 600 50px Fredoka; color: #fff6e0; -webkit-text-stroke: 9px #3a2a24; }
</style>`;
const pages = {
  card: `<div class="card"><h1 class="o">LIVE DEMO</h1><p class="o">the real website, screen recording, unedited</p><p class="o">try it: ${URL}</p></div>`,
  tag: `<div class="tag"><b>LIVE DEMO</b>real website, unedited <i>· try it: ${URL}</i></div>`,
  ...Object.fromEntries(CUES.map(([, , t], i) => ['cap' + i, `<div class="cap o">${t}</div>`])),
};
const browser = await chromium.launch(process.env.BROWSER === 'chromium' ? {} : { channel: process.env.BROWSER || 'msedge' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [n, body] of Object.entries(pages)) {
  const html = path.join(W, n + '.html'); fs.writeFileSync(html, css + body);   // a file:// page, so the file:// fonts load
  await page.goto('file:///' + html.replace(/\\/g, '/')); await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(W, n + '.png'), omitBackground: true });
}
await browser.close();

// 2. picture + sound
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', '24', '-pix_fmt', 'yuvj420p'];
// 2a. the insert, video only: card over the film's frame at AT, then the demo
let g = `[0:v]trim=end_frame=1,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${CARD - 1 / 24}[fz];[fz][2:v]overlay=shortest=1:enable='gte(t,0.1)'[b];`
  + `[1:v]trim=start=${IN}:duration=${LEN},setpts=PTS-STARTPTS,fps=24,scale=1920:1080:flags=lanczos:out_range=full,format=yuvj420p[c0];[c0][3:v]overlay=shortest=1[c1];`;
CUES.forEach(([t0, t1], i) => { g += `[c${i + 1}][${4 + i}:v]overlay=shortest=1:enable='between(t,${t0 - CARD},${t1 - CARD - .01})'[c${i + 2}];`; });
g += `[b][c${CUES.length + 1}]concat=n=2:v=1:a=0[v]`;
const ins = path.join(W, 'insert.mp4'), loop = f => ['-loop', '1', '-i', path.join(W, f + '.png')];
ff('-ss', String(AT), '-i', SRC, '-i', DEMO, ...loop('card'), ...loop('tag'), ...CUES.flatMap((_, i) => loop('cap' + i)),
   '-filter_complex', g, '-map', '[v]', ...enc, '-t', String(INS), ins);
// 2b. kept story pieces + insert + end card; 20 ms fades at the story cuts, the bed crossfades in and out of the film's sound
const keep = [0, ...CUTS.flat(), AT].reduce((a, t, i, all) => i % 2 ? a : [...a, [t, all[i + 1]]], []);
const n = keep.length;
g = `[0:v]split=${n + 1}${keep.map((_, i) => `[s${i}]`).join('')}[sT];[0:a]asplit=${n + 1}${keep.map((_, i) => `[r${i}]`).join('')}[rT];`;
keep.forEach(([a, b], i) => {
  const end = i === n - 1 ? b + XF / 2 : b;
  g += `[s${i}]trim=${a}:${b},setpts=PTS-STARTPTS[k${i}];[r${i}]atrim=${a}:${end},asetpts=PTS-STARTPTS${i ? ',afade=t=in:d=0.02' : ''}${i < n - 1 ? `,afade=t=out:st=${b - a - .02}:d=0.02` : ''}[q${i}];`;
});
g += `[sT]trim=start=${AT},setpts=PTS-STARTPTS[kT];${keep.map((_, i) => `[k${i}]`).join('')}[1:v][kT]concat=n=${n + 2}:v=1:a=0[v];`
  + `${keep.map((_, i) => `[q${i}]`).join('')}concat=n=${n}:v=0:a=1[aa];[rT]atrim=start=${AT - XF / 2},asetpts=PTS-STARTPTS[ad];`
  + `[2:a]volume=11dB[bed];[aa][bed]acrossfade=d=${XF}[ab];[ab][ad]acrossfade=d=${XF}[aout]`;   // +11 dB: bed sits at the film's unducked music level (~-21 LUFS)
const tmp = path.join(W, 'spliced.mp4');
ff('-i', SRC, '-i', ins, '-i', BED, '-filter_complex', g, '-map', '[v]', '-map', '[aout]', ...enc, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', tmp);

// 3. loudness back to -14 LUFS integrated (linear gain, video copied)
const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(spawnSync('ffmpeg', ['-hide_banner', '-i', tmp, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr)[1]);
ff('-i', tmp, '-map', '0', '-c:v', 'copy', '-af', `volume=${(-14 - I).toFixed(2)}dB,alimiter=limit=0.89:level=false`, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', OUT);

// 4. subtitles: drop cues inside the cuts, shift the rest, add the demo cues
const cutBefore = t => CUTS.reduce((s, [a, b]) => s + (t >= b ? b - a : 0), 0);
const map = t => t - cutBefore(t) + (t >= AT ? INS : 0), at = map(AT) - INS;
const ts = s => { const ms = Math.round(s * 1000); return new Date(ms).toISOString().slice(11, 23).replace('.', ','); };
const sec = s => { const [h, m, x] = s.replace(',', '.').split(':'); return h * 3600 + m * 60 + Number(x); };
const SRT = path.join(F, 'subtitles_en.srt');
const old = fs.readFileSync(SRT, 'utf8').trim().split(/\r?\n\r?\n/).map(b => { const [, t, ...txt] = b.split(/\r?\n/); const [a, z] = t.split(' --> ').map(sec); return [a, z, txt.join('\n')]; });
const all = [...old.filter(([a]) => !CUTS.some(([p, q]) => a >= p && a < q)).map(([a, z, t]) => [map(a), Math.min(map(z), CUTS.reduce((m, [p]) => (a < p && z > p ? Math.min(m, map(p)) : m), Infinity)), t]),
  ...CUES.map(([a, z, t]) => [at + a, at + z, t])].sort((p, q) => p[0] - q[0]);
fs.writeFileSync(SRT, all.map(([a, z, t], i) => `${i + 1}\n${ts(a)} --> ${ts(z)}\n${t}\n`).join('\n'));
fs.rmSync(W, { recursive: true, force: true });
console.log('done', OUT, `insert ${at.toFixed(2)}-${(at + INS).toFixed(2)}s, loudness ${I} -> -14 LUFS; subtitles_en.srt ${all.length} cues`);
