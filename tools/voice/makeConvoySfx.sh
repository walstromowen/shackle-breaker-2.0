#!/usr/bin/env bash
# The prologue's convoy (frontend/src/assets/audio/sfx/encounters/story/prologue/): the march and the wind with the line of madmen laughing as they walk
# (convoy_laughing.mp3, a loop as long as prologue_march_wind.mp3, which it is mixed over), and a man dropping dead in the mud (body_drop.mp3, made of
# rock_thud.mp3).
#   ELEVENLABS_API_KEY=... bash tools/voice/makeConvoySfx.sh [folder to keep the raw takes in]      (in a cloud session the network proxy supplies the key)
# A raw take already in that folder is used again, not made again.
set -euo pipefail
cd "$(dirname "$0")/../.."
D=frontend/src/assets/audio/sfx/encounters/story/prologue
TMP=${1:-$(mktemp -d)}; KEY=${ELEVENLABS_API_KEY:-proxy-injected}
make() { [ -s "$TMP/$1.mp3" ] || curl -sS -f -o "$TMP/$1.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
  -d "{\"text\": \"$2\", \"duration_seconds\": $3, \"prompt_influence\": 0.6, \"loop\": $4, \"model_id\": \"eleven_text_to_sound_v2\"}"; }
make laughing "A group of ragged deranged men laughing and giggling to themselves as they trudge along outdoors at night, each on his own, low mad chuckles, wheezing titters, one sudden cackle, no words, no music, no audience, continuous" 30 true
L=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$D/prologue_march_wind.mp3")
# the 30 s take three times, stretched to a third of the march, so that both loops close together
ffmpeg -hide_banner -loglevel error -y -i "$TMP/laughing.mp3" -af "highpass=f=120,loudnorm=I=-25:TP=-6:LRA=11,aresample=44100" -ac 2 "$TMP/laughing.wav"
R=$(python3 -c "import wave;w=wave.open('$TMP/laughing.wav');print(w.getnframes()/w.getframerate()/($L/3))")
ffmpeg -hide_banner -loglevel error -y -i "$D/prologue_march_wind.mp3" -stream_loop 2 -i "$TMP/laughing.wav" \
  -filter_complex "[1:a]atempo=$R[l];[0:a][l]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.8[o]" -map "[o]" -t "$L" -c:a libmp3lame -b:a 128k "$D/convoy_laughing.mp3"
# a body, not a rock: the thud without its crack, and slower
ffmpeg -hide_banner -loglevel error -y -i frontend/src/assets/audio/sfx/encounters/rock_thud.mp3 -af "asetrate=44100*0.8,aresample=44100,lowpass=f=700,loudnorm=I=-15:TP=-2:LRA=11,aresample=44100" -c:a libmp3lame -b:a 128k "$D/body_drop.mp3"
ls -la "$D/convoy_laughing.mp3" "$D/body_drop.mp3"
