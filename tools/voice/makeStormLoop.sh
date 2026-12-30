#!/usr/bin/env bash
# The thunderstorm's own loop (thunderstormLoop in main.js, 30 s): thunder rolling far off without an end and the wind, over driving rain. The claps that come with
# lightning are not in it (makeThunder.sh).
#   sources/thunderstorm_roll.mp3   the roll and the wind: ElevenLabs sound effects, 30 s, made as a loop. Its loud and quiet stretches are evened out here
#   weather_rain.wav                the rain, the game's own (10 s, so three turns of it), lower than it is by itself
# Three turns are worked on and the middle one kept, so that the compressor is as it was where the loop starts again.   Run: tools/voice/makeStormLoop.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
SFX=frontend/src/assets/audio/sfx
ffmpeg -v error -y -stream_loop 2 -i tools/voice/sources/thunderstorm_roll.mp3 -stream_loop 8 -i $SFX/weather_rain.wav -filter_complex "
 [0:a]aresample=44100,asetpts=N/SR/TB,highpass=f=35,acompressor=threshold=0.03:ratio=5:attack=60:release=900:makeup=5,lowpass=f=6000[roll];
 [1:a]aresample=44100,asetpts=N/SR/TB,volume=-7dB[rain];
 [roll][rain]amix=inputs=2:normalize=0,alimiter=limit=0.7:level=0,atrim=start=30:end=60,asetpts=N/SR/TB[out]" \
 -map '[out]' -ac 2 -ar 44100 -c:a libmp3lame -b:a 160k $SFX/weather_thunderstorm.mp3
