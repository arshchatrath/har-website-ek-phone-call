# Score + voices + paper/phone foley + ambience -> out/mix.wav
# Usage (from the library root): .venv/Scripts/python <film>/mix.py
import json, os, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.getcwd())   # library root (core/)
from core.audio import sampler as S, pluck as P
from core.audio.sfx import SR, add, limit, compress, noise, bp, lp, hp, t_, env_exp, whoosh, creak, thump, click, clack, ding, pop

EVD = json.load(open(os.path.join(HERE, 'events.json'), encoding='utf-8'))
DUR = EVD['dur']; EV = EVD['ev']; N = int(DUR * SR)
rng = np.random.default_rng(7)
voice = np.zeros((N, 2)); fx = np.zeros((N, 2)); amb = np.zeros((N, 2))

# ---------- voices ----------
PAN = {'en': 0.0, 'ramesh': -.25, 'agent': .25}
WHO = {}
for d in __import__('re').findall(r"\['(\w+)', '(\w+)', ([\d.]+),", open(os.path.join(HERE, 'story.js'), encoding='utf-8').read()): WHO[d[0]] = d[1]
spans = []
for e in EV:
    if e['type'] != 'vo': continue
    x, sr = sf.read(os.path.join(HERE, 'voices', e['id'] + '.wav'), dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    x = resample_poly(x, SR, sr); x = hp(x, 90); x = compress(x / (np.abs(x).max() + 1e-9) * .8, thr=.3, ratio=3)
    lang, vid = e['id'].split('/'); pan = PAN['en'] if lang == 'en' else PAN.get(WHO.get(vid, 'agent'), 0)
    add(voice, x * (.9 if lang == 'en' else .95), e['t'], 1.0, pan); spans.append((e['t'], e['t'] + len(x) / SR))

# ---------- foley ----------
def tone(f, d, a=.004, tau=.15): t = t_(d); return np.sin(2 * np.pi * f * t) * np.minimum(1, t / a) * np.exp(-t / tau)
def paper_pop(v=1):   # quick paper "fwip": band-passed noise rising
    d = .16; t = t_(d); x = bp(noise(d), 1800, 6500) * np.sin(np.pi * t / d) ** 2; return x / (np.abs(x).max() + 1e-9) * .5 * v
def page_turn():
    d = 1.1; t = t_(d); x = bp(noise(d), 600, 5000) * np.sin(np.pi * t / d) ** 1.5 * (1 + .4 * np.sin(2 * np.pi * 7 * t)); return x / (np.abs(x).max() + 1e-9) * .5
def ring(d):   # old phone trill
    t = t_(d); trill = (np.sin(2 * np.pi * 20 * t) > 0); x = (np.sin(2 * np.pi * 1000 * t) * trill + np.sin(2 * np.pi * 1250 * t) * (1 - trill)) * .35
    return x * np.minimum(1, t / .01) * np.minimum(1, (d - t) / .03)
DTMF = [(697, 1209), (697, 1336), (697, 1477), (770, 1209), (770, 1336), (770, 1477)]
def beep(i): f1, f2 = DTMF[i % 6]; t = t_(.12); return (np.sin(2 * np.pi * f1 * t) + np.sin(2 * np.pi * f2 * t)) * .18 * np.minimum(1, (.12 - t) / .01)
def stamp():
    x = thump(1.0, 90) * .9; y = bp(noise(.08), 800, 3000) * env_exp(.08, .02) * .4; x[:len(y)] += y[:len(x)]; return x
def chug(d):
    out = np.zeros(int(d * SR))
    for k, tt in enumerate(np.arange(0, d - .2, .22)):
        y = bp(noise(.16), 150 + 80 * (k % 2), 900) * env_exp(.16, .05) * (.5 if k % 4 else .8); i = int(tt * SR); out[i:i + len(y)] += y[:len(out) - i]
    return out * np.minimum(1, t_(d) / .5) * np.minimum(1, (d - t_(d)) / .6)
def whistle(): t = t_(1.1); return (np.sin(2 * np.pi * 880 * t) + .6 * np.sin(2 * np.pi * 1108 * t)) * .22 * np.minimum(1, t / .05) * np.minimum(1, (1.1 - t) / .2)
def rustle(d=1.2): t = t_(d); return bp(noise(d), 2000, 8000) * np.exp(-t / .5) * (np.abs(np.sin(2 * np.pi * 9 * t)) ** 2) * .35
def chirp():
    d = .09; t = t_(d); f = 3200 + 1800 * t / d; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * .08

for e in EV:
    ty, t0 = e['type'], e['t']
    if ty == 'pop': add(fx, paper_pop(e.get('g', 1)), t0, .7, rng.uniform(-.3, .3))
    elif ty == 'turn': add(fx, page_turn(), t0, .8)
    elif ty == 'creak': add(fx, creak(.6), t0, .6)
    elif ty == 'thump': add(fx, thump(.7), t0, .7)
    elif ty == 'beep': add(fx, beep(e['p']), t0, .8, .1)
    elif ty == 'ring': add(fx, ring(e['d']), t0, .55, .1)
    elif ty == 'pickup': add(fx, clack(1.2, .8), t0, .6)
    elif ty == 'stamp': add(fx, stamp(), t0, .9)
    elif ty == 'tick': add(fx, click(1.6, .5), t0, .35, .3)
    elif ty == 'tile': add(fx, clack(1.4, .7), t0, .5, rng.uniform(-.2, .2))
    elif ty == 'key': add(fx, click(2.2, .6), t0, .35, .05)
    elif ty == 'whoosh': add(fx, whoosh(.45, .8), t0, .5)
    elif ty == 'ching': add(fx, ding(.9), t0, .55); add(fx, ding(.7), t0 + .09, .4)
    elif ty == 'ding': add(fx, ding(.8), t0, .5)
    elif ty == 'confetti': add(fx, rustle(1.6), t0, .7)
    elif ty == 'train': add(fx, chug(e['d']), t0, .7, -.2)
    elif ty == 'whistle': add(fx, whistle(), t0, .6, -.3)
    elif ty == 'tickpop': add(fx, paper_pop(.8), t0, .6); add(fx, tone(1760, .25, tau=.08), t0 + .03, .25)
    elif ty == 'amb':
        a, d = t0, e['d']
        if e['name'] == 'birds':
            for tt in np.arange(a + .5, a + d - 1, .9):
                if rng.random() < .55: [add(amb, chirp(), tt + k * .11, .7, rng.uniform(-.6, .6)) for k in range(rng.integers(1, 4))]
            wind = lp(noise(d), 500) * .02; add(amb, wind * np.minimum(1, t_(d) / 1) * np.minimum(1, (d - t_(d)) / 1), a, 1)
        elif e['name'] == 'air': add(amb, lp(noise(d), 900) * .018 * np.minimum(1, t_(d) / 1.5) * np.minimum(1, (d - t_(d)) / 1.5), a, 1)
        elif e['name'] == 'room': add(amb, (lp(noise(d), 200) * .03 + np.sin(2 * np.pi * 100 * t_(d)) * .004) * np.minimum(1, t_(d) / 1) * np.minimum(1, (d - t_(d)) / 1), a, 1)

# ---------- score (original): D major, toy-like folk ----------
CH = {'D': ['D', 'F#', 'A'], 'G': ['G', 'B', 'D'], 'A': ['A', 'C#', 'E'], 'Bm': ['B', 'D', 'F#'], 'Em': ['E', 'G', 'B']}
PROG = ['D', 'Bm', 'G', 'A']
MEL = [[0, 'A5', 1], [1, 'B5', .5], [1.5, 'A5', .5], [2, 'F#5', 1], [3, 'D5', 1], [4, 'E5', 1], [5, 'F#5', .5], [5.5, 'A5', .5], [6, 'B5', 2]]   # beats, 2 bars
ev = []; plk = []
def bars(a, b, bpm, parts, start_bar=0):
    beat = 60 / bpm; bar = 4 * beat; nb = int((b - a) / bar)
    for i in range(nb):
        t = a + i * bar; ch = PROG[(i + start_bar) % 4]; root = ch[0] if len(ch) == 1 or ch[1] != 'm' else ch[0]
        if 'bass' in parts:
            for k, off in enumerate([0, 2]): plk.append((t + off * beat, 'upright_bass_pizz', (CH[ch][0] if k == 0 else CH[ch][2]) + '2', beat * 1.8, .7))
        if 'marimba' in parts:
            for k in range(4): ev.append((t + k * beat + beat / 2, 'marimba', CH[ch][k % 3] + '4', beat * .5, .45, .25))
        if 'kalimba' in parts:
            for k in range(8): plk.append((t + k * beat / 2, 'kalimba', CH[ch][k % 3] + ('5' if k % 4 < 2 else '4'), beat, .5))
        if 'melody' in parts and i % 2 == 0:
            for bt, p, d in MEL: ev.append((t + bt * beat, 'glockenspiel' if 'glock' in parts else 'marimba', p if 'glock' in parts else p.replace('5', '4'), d * beat, .5, -.2))
        if 'shaker' in parts:
            for k in range(8): ev.append((t + k * beat / 2, 'shaker', 'down' if k % 2 else 'up', None, .25 if k % 2 else .35, .4))
        if 'claps' in parts:
            for k in (1, 3): ev.append((t + k * beat, 'claps', 'group', None, .4, -.3))
        if 'wood' in parts:
            for k in range(4): ev.append((t + k * beat, 'woodblock', 'a' if k % 2 else 'b', None, .3, .3))
# sections (seconds)
for k, n in enumerate(['A5', 'F#5', 'D5', 'E5', 'F#5', 'A5', 'D6']): plk.append((.6 + k * .55, 'music_box', n, 1.2, .55))
bars(6.2, 32.2, 100, ['bass', 'marimba', 'melody', 'shaker'])
bars(34.6, 42.2, 100, ['kalimba', 'wood'])
bars(47.6, 93.8, 96, ['bass', 'marimba', 'shaker'])
bars(96.0, 111.0, 110, ['kalimba', 'bass', 'shaker'])
bars(111.0, 133.6, 110, ['bass', 'marimba', 'melody', 'glock', 'shaker', 'claps'])
bars(135.8, 144.4, 132, ['bass', 'marimba', 'shaker', 'wood'])
bars(146.6, 161.8, 104, ['bass', 'kalimba', 'shaker'])
bars(161.8, 172.0, 100, ['bass', 'marimba', 'melody', 'glock', 'claps'])
ev.append((172.0, 'glockenspiel', 'D6', 3, .55, 0)); plk.append((172.0, 'upright_bass_pizz', 'D2', 3, .8))
music = S.render([e for e in ev if e[0] < DUR - .5], dur=DUR, master=False)
for (t0, inst, p, d, v) in plk:
    if t0 < DUR - .5: add(music, P.pluck(inst, p, d, vel=v), t0, .55, rng.uniform(-.3, .3))
music = S.room(music, size=.4, mix=.15)

# ---------- ducking + master ----------
env = np.ones(N)
for a, b in spans: env[int(max(0, a - .15) * SR):int(min(DUR, b + .25) * SR)] = .28
k = int(.12 * SR); env = np.convolve(env, np.ones(k) / k, mode='same')
music *= (env * .5)[:, None]; amb *= (.6 + .4 * env)[:, None]
mix = voice + fx * .8 + amb + music
mix = np.stack([limit(mix[:, 0]), limit(mix[:, 1])], 1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('mix', DUR, 's, voice lines', len(spans))
