#!/usr/bin/env bash
# The incantations (frontend/src/assets/audio/sfx/voices/incantation_<element>.mp3, ui/revelation.js): what calls when an Insight is let in. One for each
# element: the same calling in no known tongue, "Tho she-ath Katan", and then the name of what is called (shared/abilities/forbiddenTruths.js INCANTATIONS).
#   ELEVENLABS_API_KEY=... bash tools/voice/makeIncantations.sh [element ...]        (in a cloud session the network proxy supplies the key)
# Spoken in Dolos's voice (voices.json), which the game never says: its pauses are cut short, a voice an octave and one a fifth beneath are laid under it
# and a whisper above, the whole of it rings in a great dark place, and its element stirs far behind it. A take once made is kept (tools/voice/sources).
set -euo pipefail
cd "$(dirname "$0")/../.."
TMPDIR=$(mktemp -d); trap 'rm -rf "$TMPDIR"' EXIT
OUT=frontend/src/assets/audio/sfx/voices; SRC=tools/voice/sources/incantations; BEDS=frontend/src/assets/audio/sfx/abilities/insight
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
mkdir -p "$SRC"
NAMES=("fire|Ah-ZHOOR|immolate" "water|Oo-mah-RAYTH|maelstrom" "earth|Goh-ROOM|../earthquake/earthquake_1" "lightning|Kah-ZEER|thunderstorm" "ice|Iss-kah-ELL|blizzard" "wind|Voh-ROON|hurricane"
  "arcane|Ee-thah-ELL|mind_siphon" "light|Oh-shee-ELL|radiance" "dark|Nool-TOHR|soul_harvest")
for e in "${NAMES[@]}"; do
  IFS='|' read -r name word bed <<< "$e"
  [ $# -eq 0 ] || [[ " $* " == *" $name "* ]] || continue
  raw="$SRC/$name.mp3"
  [ -f "$raw" ] || curl -sS -f -m 60 -o "$raw" -X POST "https://api.elevenlabs.io/v1/text-to-speech/MBA3jwiDgtESSaVtALOi?output_format=mp3_44100_128" \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"[slow, dark ritual incantation, deep and hollow] Thoh, shee-ath, Kah-TAHN. [pause] $word.\", \"model_id\": \"eleven_v3\", \"voice_settings\": {\"stability\": 0.5}}"
  back=(-f lavfi -i "anullsrc=r=44100:cl=mono"); lvl=0
  [ -f "$BEDS/$bed.mp3" ] && { back=(-i "$BEDS/$bed.mp3"); lvl=0.16; }
  ffmpeg -hide_banner -loglevel error -y -i "$raw" "${back[@]}" -filter_complex "
    [0:a]aformat=channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.22:stop_threshold=-38dB:stop_silence=0.18,asetrate=44100*0.93,aresample=44100,adelay=250,apad=pad_dur=1.8,asplit=4[v][o][f][w];
    [o]asetrate=44100*0.5,aresample=44100,atempo=2.0,lowpass=f=900,volume=1.0[oct];
    [f]asetrate=44100*0.667,aresample=44100,atempo=1.5,adelay=40,lowpass=f=1700,volume=0.5[fif];
    [w]adelay=90,highpass=f=2200,lowpass=f=7000,volume=0.7[whi];
    [1:a]aformat=channel_layouts=mono,asetrate=44100*0.7,aresample=44100,lowpass=f=1600,adelay=1400,volume=$lvl[bed];
    [v][oct][fif][whi][bed]amix=inputs=5:duration=first:normalize=0,asplit=2[dry][wet];
    [wet]aecho=0.8:0.75:190|310|470|730:0.5|0.4|0.3|0.2,lowpass=f=2600,volume=0.55[hall];
    [dry][hall]amix=inputs=2:normalize=0,highpass=f=38,lowpass=f=7500,acompressor=threshold=0.12:ratio=3:attack=8:release=200,loudnorm=I=-17:TP=-2:LRA=9[m]" \
    -map "[m]" -ar 44100 -ac 2 -b:a 128k "$TMPDIR/inc_$name.wav"
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMPDIR/inc_$name.wav")
  ffmpeg -hide_banner -loglevel error -y -i "$TMPDIR/inc_$name.wav" -af "afade=t=out:st=$(python3 -c "print(max(0,$d-1.6))"):d=1.6" -b:a 128k "$OUT/incantation_$name.mp3"
  echo "incantation_$name.mp3 $d"
done
