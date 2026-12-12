# Art bot log

The bot reads this file first every run (see `ART_BOT.md`). It takes the **first unchecked batch**, ticks it when done, and adds a
dated line under "Runs". The owner can reorder, add or strike out batches at any time; the bot follows this file as it stands.

## Where things stand (2026-12-12)

- **Plains: done, and the owner's pick of method.**
  - Every plains map object comes from the lineup sheets in `unified/lineup.py` (commit 431724d), which the owner judged better
    than drawing each object on its own: sheet 1, trees, house, stone, smithy, crafting2, stable2 and fit.
  - The cliff face, road texture and boulders were redrawn at the characters' density (commit ac0c3bc).
  - Grass, water and the cast-shadow renderer were done earlier.
  - Lessons from the plains sheets:
    - a building drawn beside its old drawing is copied, flaws and all, so draw coarse old buildings fresh among approved ones;
    - make each slot the scale chart's size, because a taller drawing is shrunk on install;
    - small 1×1 props need 29 px-tall slots (frame padding 3).
  - The village buildings were then redrawn by one hand (commit e27e7c9), at the owner's request.
  - Then the small objects were brought to chart size, stumps to their trunks' widths and leaves to the plains' tone (commit bba50bd).
  - The fallen soldiers and the peculiar scarecrow keep their old art by the owner's choice.
  - `tools/art/shot.js` can find an object by type for a screenshot: `'[["stable","find:STABLE"]]'`. The plains crafting house
    front is not placed in the plains (workshops use the smithy front), so it cannot be shot there.
- **Desert: done the plains' way** (commit f5f2ef8), at the owner's request.
  - `desert_rollout/desert.py` registers four lineup sheets with `unified/lineup.py`: d_nature (cacti, aloe, salt, skull, rocks,
    great skeleton), d_fort1 and d_fort2 (the frontier fort, drawn beside the village house so it is the same artist's), d_castle
    (the sand castle). Sand drifts are drawn in code from the desert sand. `desert.py install` writes `desert17/`, main.js keys and
    the DESERT block of `shared/world/biomeArt.js` (now per-biome blocks, written by `tools/art/sources/biome_art.py`).
  - Terrain: `desert_rollout/ground.py` (sand, salt pan, sandstone) and `cliff.py`, through the plains material renderer; a biome
    opts in with `blobTileset.material`, which can also set rubble and tuft colours and the cliff lip's light.
  - Lessons from the desert sheets:
    - a drawing larger than its slot comes out clipped; redo it with another seed (`desert.py redo <sheet> <seed> <OIDs>`);
    - the model paints pale ground under pieces: install strips near-grey pale pixels from the lowest third (`unspeck`) and
      grey ground patches (`unpatch`);
    - a scrap of the next slot can come along under a big drawing and drop its cast shadow far below it; install now drops a
      small piece below a gap of empty rows (`unstray`);
    - fort pieces in another biome take that biome's art only if biomeArt.js has a block for it.
  - `shot.js` also takes `["name","biome:DESERT"]`, `["name","site:SAND_CASTLE"]` (region-picked sites), `SHOT_WAIT` and
    `SHOT_WEATHER=SANDSTORM` (weather-only objects such as the sand castle).
- **Every other biome is still on the old art**: 222 old map-object pictures in `frontend/src/assets/mapObjects/`, plus their
  tilesets.
- Art from another sheet whose pixels are bigger or smaller than the characters' is the main thing that makes the game look
  unfinished. Fix pixel size and density first, then palette and lighting.

## Queue

A biome usually takes these batches: (a) inventory and specs: list its objects and their sizes, start its rollout folder, take the
"before" shots; (b) natural objects; (c) man-made objects; (d) buildings; (e) terrain and cliffs. Split a batch when it is too big.

- [ ] Castle grounds (CASTLE_GROUNDS): a, b, c, d, e
- [ ] Outpost grounds (OUTPOST_GROUNDS): a, b, c, d, e
- [x] Desert (DESERT): a, b, c, d, e (done by hand, 2026-12-12, commit f5f2ef8)
- [ ] Snowy mountains (SNOWY_MOUNTAINS): a, b, c, d, e
- [ ] Interiors, each with objects first and then floors and walls: house, tent, snowy tent, castle, cave, ice cave, desert cave,
      sand castle, catacombs, Panzerian halls
- [ ] Sweep: every biome side by side on one sheet next to the heroes; fix the outliers in density, palette and outline.

## Runs

(none yet)
