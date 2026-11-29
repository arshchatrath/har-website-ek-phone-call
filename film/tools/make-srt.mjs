// Writes subtitles_en.srt (the same cues the film burns in). Usage: node film/tools/make-srt.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cues } from '../hud.js';
import { END_CARD } from '../story.js';

const F = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dur = p => JSON.parse(fs.readFileSync(path.join(F, 'voices', p, 'dur.json'), 'utf8'));
const ts = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const C = cues(dur('en'), dur('hi')).filter(c => c.t0 < END_CARD[0]);
fs.writeFileSync(path.join(F, 'subtitles_en.srt'), C.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.t1)}\n${c.text}\n`).join('\n'));
console.log('subtitles_en.srt', C.length, 'cues');
