#!/usr/bin/env bash
# The Glass Golem's cry (frontend/src/assets/audio/sfx/cries/glass_golem_cry.mp3; glassGolemCry in frontend/src/main.js,
# the GLASS_GOLEM entity's crySound): great slabs of glass grinding as it moves. ElevenLabs sound effects, cut to 2.04 s
# like every other cry, faded out and levelled to -10 LUFS. Writes the takes to OUT (default tools/voice/takes/) as glass_golem_cry_<n>.mp3,
# then installs the take PICK.
#   PICK=1 bash tools/voice/makeGlassGolemCry.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
OUT=${OUT:-tools/voice/takes}
PICK=${PICK:-2}
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
mkdir -p "$OUT"
PROMPTS=(
  "a gigantic golem made of thick glass slabs waking: a very deep slow groaning growl resonating through hollow glass, massive slabs grinding heavily against each other, a low glassy ring underneath, powerful, close up, no music"
  "a huge stone and glass giant letting out a low rumbling bellow, heavy scraping of thick glass blocks, deep crystal resonance, one weighty thud, close up, no music"
)
n=0
for prompt in "${PROMPTS[@]}"; do
  n=$((n + 1))
  curl -sS -f -o "$TMP/raw.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"$prompt\", \"duration_seconds\": 2.5, \"prompt_influence\": 0.6}"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/raw.mp3" \
    -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:2.04,afade=t=out:st=1.7:d=0.34,loudnorm=I=-10:TP=-1:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k "$OUT/glass_golem_cry_$n.mp3"
  echo "$OUT/glass_golem_cry_$n.mp3"
done
cp "$OUT/glass_golem_cry_$PICK.mp3" frontend/src/assets/audio/sfx/cries/glass_golem_cry.mp3
echo "installed take $PICK"
rm -rf "$TMP"
