#!/usr/bin/env bash
# The frozen towns (story/encounters/story/frozenTowns.js): an axe coming down on a frozen block, and one string of a frozen fiddle. ElevenLabs sound effects, no voices.
#   bash tools/voice/makeFrozenTownSounds.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=${TMP_TAKES:-$(mktemp -d)}; KEY=${ELEVENLABS_API_KEY:-proxy-injected}; A=frontend/src/assets/audio/sfx/encounters
take() { [ -f "$TMP/$1.mp3" ] || curl -sS -f -m 60 -o "$TMP/$1.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
  -d "{\"text\": \"$2\", \"duration_seconds\": $3, \"prompt_influence\": 0.6}"; }
take axe "a single blow of a heavy wood axe into a frozen wooden block, outdoors in a snowy square, dry, no music" 1.5
take fiddle "one single long slow scraping note bowed on a frozen old violin, thin and out of tune, ice cracking off the string, lonely, no melody, no voice" 4
cut() { ffmpeg -hide_banner -loglevel error -y -i "$TMP/$1.mp3" -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:$3,afade=t=out:st=$4:d=$5,loudnorm=I=$6:TP=-1:LRA=11" -ar 44100 -ac 2 -b:a 128k "$A/$2.mp3"; }
cut axe axe_block 1.2 0.8 0.4 -14
cut fiddle frozen_fiddle 4 3.2 0.8 -18
