#!/usr/bin/env bash
# The gong of the studio's screen (frontend/src/assets/audio/sfx/ui/studio_gong.mp3; studioGong in frontend/src/main.js, screens/boot/studioSplash.js).
# ElevenLabs sound effects, cut to 4.6 s, faded out and levelled.
#   bash tools/voice/makeStudioGong.sh      (in a cloud session the network proxy supplies the key; each run spends credits)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
curl -sS -f -o "$TMP/raw.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
  -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
  -d '{"text": "one deep bronze temple gong struck once in a quiet stone monastery hall, warm low strike, long shimmering resonant decay, faint low drum under the strike, cinematic, close up, no music, no voices", "duration_seconds": 5, "prompt_influence": 0.6}'
ffmpeg -hide_banner -loglevel error -y -i "$TMP/raw.mp3" \
  -af "silenceremove=start_periods=1:start_threshold=-45dB,afade=t=out:st=3.2:d=1.4,atrim=0:4.6,loudnorm=I=-16:TP=-1.5:LRA=11" \
  -ar 44100 -ac 2 -b:a 128k frontend/src/assets/audio/sfx/ui/studio_gong.mp3
rm -rf "$TMP"
