#!/usr/bin/env bash
# The madwoman's sounds (frontend/src/assets/audio/sfx/cries/madwoman_cry.mp3, MAD_WOMAN's crySound and deathSound; sfx/encounters/madwoman_weep.mp3 and
# blanket_rattle.mp3, the encounter weeping_woman). ElevenLabs sound effects, no spoken words: the cry cut to 2.04 s and levelled like every other cry.
#   bash tools/voice/makeMadwomanSounds.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=${TMP_TAKES:-$(mktemp -d)}; KEY=${ELEVENLABS_API_KEY:-proxy-injected}; A=frontend/src/assets/audio/sfx
take() { [ -f "$TMP/$1.mp3" ] || curl -sS -f -m 60 -o "$TMP/$1.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
  -d "{\"text\": \"$2\", \"duration_seconds\": $3, \"prompt_influence\": 0.6}"; }
take cry1 "a deranged starving woman's sobbing snaps into a shrill cackling shriek, hoarse and close up, dry, outdoors, no music" 2.5
take weep "a woman quietly weeping and sniffling, hunched over, soft broken sobs, close up, outdoors, no words, no music" 4
take teeth "a handful of small loose teeth and a few metal rings rattling inside a cloth bundle, soft dry rattle, close up, no music" 1.5
cut() { ffmpeg -hide_banner -loglevel error -y -i "$TMP/$1.mp3" -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:$3,afade=t=out:st=$4:d=$5,loudnorm=I=$6:TP=-1:LRA=11" -ar 44100 -ac 2 -b:a 128k "$A/$2.mp3"; }
cut cry1 cries/madwoman_cry 2.04 1.7 0.34 -10
cut weep encounters/madwoman_weep 4 3.2 0.8 -18
cut teeth encounters/blanket_rattle 1.4 1.1 0.3 -16
