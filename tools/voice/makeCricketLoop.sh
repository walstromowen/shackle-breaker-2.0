#!/usr/bin/env bash
# The plains' night (frontend/src/assets/audio/sfx/night_crickets.wav, key nightCrickets in frontend/src/main.js): crickets in the grass, played
# under whatever weather is on while it is night in the plains (audioManager setNightBed, sceneManager resolveNightBed). Three 30-second looping
# ElevenLabs ambiences of crickets, chained with 6-second equal-power crossfades and closed into a seamless 72-second loop, levelled to -20 LUFS
# (a bed under everything else). Mono 24 kHz WAV: an MP3's encoder padding would put a gap in the loop.
#   ELEVENLABS_API_KEY=... bash tools/voice/makeCricketLoop.sh      (in a cloud session the network proxy supplies the key)
# The generations differ every run: listen, and run again if one comes back with birds or a voice in it.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=frontend/src/assets/audio/sfx/night_crickets.wav
TMP=$(mktemp -d)
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
PROMPTS=(
  "Crickets chirping in tall grass on an open plain at night, many crickets near and far in a steady gentle chorus, calm warm night air, no birds, no frogs, no voices, no music, continuous ambient bed"
  "Field crickets at night in a quiet meadow, soft rhythmic chirping from several crickets, distant chorus behind, very faint breeze in the grass, no birds, no voices, no music, continuous ambient bed"
  "Night grassland ambience: a gentle layered chorus of crickets and katydids, soft and even, far from any town, no owls, no voices, no music, continuous ambient bed"
)
for i in "${!PROMPTS[@]}"; do
  curl -sS -f -o "$TMP/c$i.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"${PROMPTS[$i]}\", \"duration_seconds\": 30, \"prompt_influence\": 0.6, \"loop\": true, \"model_id\": \"eleven_text_to_sound_v2\"}"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/c$i.mp3" -af "highpass=f=120,lowpass=f=10000" -ac 2 -ar 44100 -f f32le "$TMP/c$i.f32"
done
python3 - "$TMP" <<'PY'
import sys, numpy as np
tmp = sys.argv[1]; SR = 44100; X = 6 * SR
clips = [np.fromfile(f'{tmp}/c{i}.f32', dtype=np.float32).reshape(-1, 2).astype(np.float64) for i in range(3)]
clips = [c / np.sqrt(np.mean(c ** 2)) for c in clips]   # each as loud as the others
t = np.linspace(0, np.pi / 2, X)[:, None]; fin, fout = np.sin(t), np.cos(t)
out = clips[0]
for c in clips[1:]:
    out = np.concatenate([out[:-X], out[-X:] * fout + c[:X] * fin, c[X:]])
loop = np.concatenate([out[-X:] * fout + out[:X] * fin, out[X:-X]])   # the tail fades into the head: no seam
loop /= np.max(np.abs(loop)) * 1.05
loop.astype(np.float32).tofile(f'{tmp}/loop.f32')
PY
ffmpeg -hide_banner -loglevel error -y -f f32le -ar 44100 -ac 2 -i "$TMP/loop.f32" \
  -af "loudnorm=I=-20:TP=-3:LRA=11:linear=true,aresample=24000" -ac 1 -ar 24000 -c:a pcm_s16le "$OUT"
rm -rf "$TMP"
echo "$OUT"
