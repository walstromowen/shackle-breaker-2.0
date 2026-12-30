#!/usr/bin/env bash
# The prologue's man dropping dead in the mud (frontend/src/assets/audio/sfx/encounters/story/prologue/body_drop.mp3): rock_thud.mp3 without its crack, and slower.
set -euo pipefail
cd "$(dirname "$0")/../../frontend/src/assets/audio/sfx/encounters"
ffmpeg -hide_banner -loglevel error -y -i rock_thud.mp3 -af "asetrate=44100*0.8,aresample=44100,lowpass=f=700,loudnorm=I=-15:TP=-2:LRA=11,aresample=44100" -c:a libmp3lame -b:a 128k story/prologue/body_drop.mp3
