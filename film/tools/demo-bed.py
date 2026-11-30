# Music bed under the LIVE DEMO insert: the film's score (same instruments, D-Bm-G-A, 100 bpm), unducked.
# Usage (from the library root): .venv/Scripts/python <film>/tools/demo-bed.py <seconds> <out.wav>
# Ends get only a click guard: splice-demo.mjs crossfades the bed into the film audio.
import os, sys, numpy as np, soundfile as sf
sys.path.insert(0, os.getcwd())   # library root (core/)
from core.audio import sampler as S, pluck as P
from core.audio.sfx import SR, add

DUR = float(sys.argv[1]); OUT = sys.argv[2]
CH = {'D': ['D', 'F#', 'A'], 'Bm': ['B', 'D', 'F#'], 'G': ['G', 'B', 'D'], 'A': ['A', 'C#', 'E']}
PROG = ['D', 'Bm', 'G', 'A']
beat = 60 / 100; ev = []; plk = []
for i in range(int(DUR / (4 * beat)) + 1):
    t = i * 4 * beat; ch = CH[PROG[i % 4]]
    plk += [(t, 'upright_bass_pizz', ch[0] + '2', beat * 1.8, .7), (t + 2 * beat, 'upright_bass_pizz', ch[2] + '2', beat * 1.8, .7)]
    plk += [(t + k * beat / 2, 'kalimba', ch[k % 3] + ('5' if k % 4 < 2 else '4'), beat, .5) for k in range(8)]
    ev += [(t + k * beat + beat / 2, 'marimba', ch[k % 3] + '4', beat * .5, .45, .25) for k in range(4)]
    ev += [(t + k * beat / 2, 'shaker', 'down' if k % 2 else 'up', None, .25 if k % 2 else .35, .4) for k in range(8)]
ev = [e for e in ev if e[0] < DUR - .5]
music = S.render(ev, dur=DUR, master=False)
for (t0, inst, p, d, v) in plk:
    if t0 < DUR - .5: add(music, P.pluck(inst, p, d, vel=v), t0, .55, 0)
music = S.room(music, size=.4, mix=.15) * .5
n = int(.05 * SR); fade = np.linspace(0, 1, n)[:, None]; music[:n] *= fade; music[-n:] *= fade[::-1]
sf.write(OUT, music.astype(np.float32), SR)
print('bed', DUR, 's ->', OUT)
