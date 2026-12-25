#!/usr/bin/env bash
# The Fulgurite Construct's cry (frontend/src/assets/audio/sfx/cries/fulgurite_construct_cry.mp3; fulguriteConstructCry in frontend/src/main.js,
# the FULGURITE_CONSTRUCT entity's crySound and deathSound): glass grinding on glass and a trapped spark. ElevenLabs sound effects, cut to 2.04 s
# like every other cry, faded out and levelled to -10 LUFS. Writes the takes to OUT (default tools/voice/takes/) as fulgurite_construct_cry_<n>.mp3,
# then installs the take PICK.
#   PICK=1 bash tools/voice/makeFulguriteCry.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
OUT=${OUT:-tools/voice/takes}
PICK=${PICK:-2}
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
mkdir -p "$OUT"
PROMPTS=(
  "a monster made of jagged glass shrieking: thick glass grinding and screeching against glass, splinters cracking and tinkling in erratic bursts, a violent electric arc crackling and snapping inside it, harsh, close up, no music"
  "a hollow glass creature jerking awake, sharp stuttering cracks of breaking glass at random, a warped resonant howl through glass tubes, electricity buzzing and popping, close up, no music"
)
n=0
for prompt in "${PROMPTS[@]}"; do
  n=$((n + 1))
  curl -sS -f -o "$TMP/raw.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"$prompt\", \"duration_seconds\": 2.5, \"prompt_influence\": 0.6}"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/raw.mp3" \
    -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:2.04,afade=t=out:st=1.7:d=0.34,loudnorm=I=-10:TP=-1:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k "$OUT/fulgurite_construct_cry_$n.mp3"
  echo "$OUT/fulgurite_construct_cry_$n.mp3"
done
cp "$OUT/fulgurite_construct_cry_$PICK.mp3" frontend/src/assets/audio/sfx/cries/fulgurite_construct_cry.mp3
echo "installed take $PICK"
rm -rf "$TMP"
