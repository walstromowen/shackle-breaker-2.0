#!/usr/bin/env bash
# The Ancient Cultist's cry (frontend/src/assets/audio/sfx/cries/ancient_cultist_cry.mp3; ancientCultistCry in frontend/src/main.js, the
# ANCIENT_CULTIST entity's crySound and deathSound): a skeleton priest of a forgotten order. ElevenLabs sound effects, cut to 2.04 s like every
# other cry, faded out and levelled to -10 LUFS. Writes the takes to OUT (default tools/voice/takes/) as ancient_cultist_cry_<n>.mp3, then
# installs the take PICK.
#   PICK=2 bash tools/voice/makeCultistCry.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
OUT=${OUT:-tools/voice/takes}
PICK=${PICK:-1}
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
mkdir -p "$OUT"
PROMPTS=(
  "an ancient skeletal priest chanting one rising guttural incantation in a dead language, a dry hollow voice with no lungs, bones rattling and clattering, echoing in a stone crypt, close up, no music"
  "a skeleton cultist letting out a dry rattling hiss that swells into a hollow, echoing ritual wail, jaw bones clacking, a whisper of many voices chanting under it, crypt reverb, close up, no music"
  "a dead sorcerer's skull cackling a dry, wheezing, bony laugh that breaks into a harsh chanted word of power, rattling bones and a low unholy hum, echoing tomb, close up, no music"
)
n=0
for prompt in "${PROMPTS[@]}"; do
  n=$((n + 1))
  curl -sS -f -o "$TMP/raw.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"$prompt\", \"duration_seconds\": 2.5, \"prompt_influence\": 0.6}"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/raw.mp3" \
    -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:2.04,afade=t=out:st=1.7:d=0.34,loudnorm=I=-10:TP=-1:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k "$OUT/ancient_cultist_cry_$n.mp3"
  echo "$OUT/ancient_cultist_cry_$n.mp3"
done
cp "$OUT/ancient_cultist_cry_$PICK.mp3" frontend/src/assets/audio/sfx/cries/ancient_cultist_cry.mp3
echo "installed take $PICK"
rm -rf "$TMP"
