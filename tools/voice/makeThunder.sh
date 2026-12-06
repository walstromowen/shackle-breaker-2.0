#!/usr/bin/env bash
# A thunderstorm's thunder (frontend/src/assets/audio/sfx/thunder/*.mp3; thunderClose1..3, thunderMid1..3, thunderFar1..3 in frontend/src/main.js,
# played by WeatherRenderer.updateLightning through AudioManager.playThunder, which adds the echo off the land, the distance and the side it struck on):
# ElevenLabs sound effects, three of each distance so no two storms sound alike, levelled to -14 LUFS (the far ones quieter in the mix by volume).
#   ELEVENLABS_API_KEY=... bash tools/voice/makeThunder.sh      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
OUT=frontend/src/assets/audio/sfx/thunder
mkdir -p "$OUT"
# name | seconds | prompt
SOUNDS=(
  "close_1|8|a realistic lightning strike very close by: a sudden violent sharp crack that splits the air, then a huge deep rolling boom of thunder rumbling away, outdoors in heavy rain, no music"
  "close_2|8|realistic close thunder: an ear-splitting tearing crackle of lightning overhead, a massive explosive boom, then deep thunder rolling and grumbling across open country, recorded outdoors, no music"
  "close_3|8|realistic thunderclap right overhead: a fast ripping crackle and a single enormous concussive bang of thunder, followed by long low rumbling that slowly dies away, outdoor field recording, no music"
  "mid_1|9|realistic thunder a mile away: a heavy deep boom that rolls and tumbles for several seconds through hills and valleys, rising and falling, outdoor field recording in a storm, no music"
  "mid_2|9|realistic thunder at middle distance: a long rolling peal of thunder that cracks, then rumbles unevenly, echoing off mountains, outdoor field recording, no music"
  "mid_3|9|realistic rolling thunder some distance off: low growling thunder that builds into a deep boom then rumbles away in waves, outdoor recording, no music"
  "far_1|9|realistic distant thunder far on the horizon: a soft low deep rumble that rolls slowly and fades, muffled by distance, outdoor field recording, no music"
  "far_2|9|realistic very distant thunder: a long faint low growl rolling across the plains, deep and muffled, slowly fading out, outdoor recording, no music"
  "far_3|9|realistic far away thunder: a quiet deep murmuring rumble that swells and fades over the hills, muffled by miles of air, outdoor field recording, no music"
)
for entry in "${SOUNDS[@]}"; do
  IFS='|' read -r name secs prompt <<< "$entry"
  curl -sS -f -o "$TMP/$name.mp3" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"$prompt\", \"duration_seconds\": $secs, \"prompt_influence\": 0.55}"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/$name.mp3" \
    -af "silenceremove=start_periods=1:start_threshold=-50dB,afade=t=in:d=0.01,areverse,silenceremove=start_periods=1:start_threshold=-55dB,afade=t=in:d=1.2,areverse,loudnorm=I=-14:TP=-1:LRA=14" \
    -ar 44100 -ac 2 -b:a 128k "$OUT/$name.mp3"
  echo "$OUT/$name.mp3"
done
rm -rf "$TMP"
