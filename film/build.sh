#!/bin/sh
# One-command build of "Ramesh Ki Kist" (paper pop-up demo film, 3:28 incl. a 32.5 s full-screen live demo of the app, 1920x1080, 24 fps).
# Needs the Lemo-Opuscar library with its core, voice and music tiers (sh <skill>/scripts/setup.sh deps voice music),
# its HDRI pack (sh tools/fetch.sh hdri), ffmpeg 7+, and network for the Hindi voices (Microsoft edge-tts).
# The app footage in app/ is already recorded; to re-record it, start the app on :3001 and run tools/record-app.mjs (laptop screens)
# and tools/record-demo.mjs (full-screen LIVE DEMO, then re-check the caption times in tools/splice-demo.mjs).
set -e
LIB=${LEMO_OPUSCAR_HOME:-$HOME/lemo-opuscar}
F=$(cd "$(dirname "$0")" && pwd)
PY="$LIB/.venv/bin/python"; [ -x "$PY" ] || PY="$LIB/.venv/Scripts/python.exe"
cd "$LIB"
# 1. voices + speech check
"$PY" core/tts/tts.py "$F/voices/narration.json" "$F/voices/en"
PYTHONUTF8=1 "$PY" core/tts/tts_zh.py "$F/voices/dialogue.json" "$F/voices/hi"
"$PY" core/tts/asr_check.py "$F/voices/narration.json" "$F/voices/en" || echo "check the narration mismatches above (homophones are expected)"
# 2. app footage frames (12 fps)
for n in call operator; do [ -d "$F/app/$n" ] || { mkdir -p "$F/app/$n"; ffmpeg -v error -y -i "$F/app/$n.webm" -vf "fps=12,scale=1280:720" -q:v 4 "$F/app/$n/f%04d.jpg"; }; done
# 3. picture, sound events, score + mix, master
node core/render/events.mjs "$F"
node core/render/video.mjs "$F" --fps 24 --workers 2 --out "$F/out/video.mp4"
"$PY" core/audio/sampler.py --need marimba glockenspiel shaker claps woodblock
PYTHONUTF8=1 "$PY" "$F/mix.py"
sh core/render/mux.sh "$F/out/video.mp4" "$F/out/mix.wav" "$F/out/film.mp4" 24
node "$F/tools/make-srt.mjs"
# 4. LIVE DEMO insert (real screen recording of the app) before the end card; shifts subtitles_en.srt
"$PY" "$F/tools/demo-bed.py" 33 "$F/out/demo-bed.wav"
node "$F/tools/splice-demo.mjs" "$F/out/film.mp4" "$F/app/demo.webm" "$F/out/demo-bed.wav" "$F/ramesh-ki-kist.mp4"
ffmpeg -v error -y -ss 121.5 -i "$F/ramesh-ki-kist.mp4" -frames:v 1 -q:v 2 "$F/poster.jpg"
echo "done: $F/ramesh-ki-kist.mp4"
