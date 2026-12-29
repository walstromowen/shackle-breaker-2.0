#!/usr/bin/env bash
# The cries of the Panzerian halls' foes, and of the Marionette Forest's Hanging Shroud (frontend/src/assets/audio/sfx/cries/: tiger, beast_handler, war_construct and slag_fiend _cry.mp3; tigerCry,
# beastHandlerCry, warConstructCry and slagFiendCry in frontend/src/main.js, each entity's crySound and deathSound both): ElevenLabs sound effects,
# cut to 2.04 s like every other cry, faded out and levelled to -10 LUFS.
#   bash tools/voice/makeHallsCries.sh [name ...]      (in a cloud session the network proxy supplies the key)
set -euo pipefail
cd "$(dirname "$0")/../.."
KEY=${ELEVENLABS_API_KEY:-proxy-injected}
declare -A SOUNDS=(
  [tiger]="a big wild tiger's sudden snarling roar, close up, hoarse and hungry, ending in a low rattling growl, stone hall echo, no music"
  [beast_handler]="a large man shouting one wordless furious command through an iron muzzle, muffled and metallic, a heavy chain cracked like a whip, close up, no music"
  [war_construct]="a huge steam powered iron war machine lurching awake: a hard burst of steam, a deep iron groan like a bellow, pistons slamming twice, close up, no music"
  [slag_fiend]="a massive cursed blacksmith made of cooling slag letting out one deep pained bellow, molten rock cracking and hissing, one heavy hammer blow on an anvil, close up, no music"
  [hanging_shroud]="thick rope creaking under a heavy swinging weight, then a long hoarse smothered human scream through sackcloth, close up, wet forest, no music"
)
make() {
  local name=$1 tmp; tmp=$(mktemp --suffix=.mp3)
  curl -sS -f -o "$tmp" -X POST https://api.elevenlabs.io/v1/sound-generation \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"${SOUNDS[$name]}\", \"duration_seconds\": 2.5, \"prompt_influence\": 0.6}"
  ffmpeg -hide_banner -loglevel error -y -i "$tmp" \
    -af "silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:2.04,afade=t=out:st=1.7:d=0.34,loudnorm=I=-10:TP=-1:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k "frontend/src/assets/audio/sfx/cries/${name}_cry.mp3"
  rm -f "$tmp"; echo "${name}_cry.mp3"
}
for n in "${@:-tiger beast_handler war_construct slag_fiend}"; do for m in $n; do make "$m" & done; done
wait
