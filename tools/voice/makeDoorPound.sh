#!/usr/bin/env bash
# A fist on the workshop door (frontend/src/assets/audio/sfx/encounters/door_pound.mp3, `doorPound` in frontend/src/main.js; hoodedStranger.js knock):
# an ElevenLabs sound effect.
#   bash tools/voice/makeDoorPound.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=${TMP_TAKES:-$(mktemp -d)}; KEY=${ELEVENLABS_API_KEY:-proxy-injected}
[ -f "$TMP/k.mp3" ] || curl -sS -f -m 60 -o "$TMP/k.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
  -d '{"text":"three slow heavy pounding blows of an armored fist on a thick old wooden door, heard from inside the house, the door rattling on its iron hinges, dry, close, no voice, no music","duration_seconds":3.5,"prompt_influence":0.6}'
ffmpeg -hide_banner -loglevel error -y -i "$TMP/k.mp3" -af "atrim=0.08:2.35,asetpts=PTS-STARTPTS,afade=t=out:st=2:d=0.27,loudnorm=I=-12:TP=-1:LRA=11" -ar 44100 -ac 2 -b:a 128k frontend/src/assets/audio/sfx/encounters/door_pound.mp3
