# Art bot log

The bot reads this file first every run (see `ART_BOT.md`). It takes the **first unchecked batch**, ticks it when done, and adds a
dated line under "Runs". The owner can reorder, add or strike out batches at any time; the bot follows this file as it stands.

## Where things stand (2026-12-12)

- **Plains: done.**
  - 39 map objects were redrawn at the characters' density with `unified/rebuild.py` (commit 1774cec).
  - The cliff face, road texture and boulders were redrawn the same way (commit ac0c3bc).
  - Grass, water, trees and the cast-shadow renderer were done earlier.
  - The crafting house and stable keep their earlier drawings: draw-at-2×-and-halve came out coarser (cluster 7.3 against 4.6).
  - The fallen soldiers and the peculiar scarecrow keep their old art by the owner's choice.
- **Every other biome is still on the old art**: 222 old map-object pictures in `frontend/src/assets/mapObjects/`, plus their
  tilesets.
- Art from another sheet whose pixels are bigger or smaller than the characters' is the main thing that makes the game look
  unfinished. Fix pixel size and density first, then palette and lighting.

## Queue

A biome usually takes these batches: (a) inventory and specs: list its objects and their sizes, start its rollout folder, take the
"before" shots; (b) natural objects; (c) man-made objects; (d) buildings; (e) terrain and cliffs. Split a batch when it is too big.

- [ ] Plains: one more try at the crafting house and stable at the characters' density (style-v2 on padded canvases, or inpainting
      over today's drawing). Keep today's drawings unless the new ones are clearly better.
- [ ] Castle grounds (CASTLE_GROUNDS): a, b, c, d, e
- [ ] Outpost grounds (OUTPOST_GROUNDS): a, b, c, d, e
- [ ] Desert (DESERT): a, b, c, d, e
- [ ] Snowy mountains (SNOWY_MOUNTAINS): a, b, c, d, e
- [ ] Interiors, each with objects first and then floors and walls: house, tent, snowy tent, castle, cave, ice cave, desert cave,
      sand castle, catacombs, Panzerian halls
- [ ] Sweep: every biome side by side on one sheet next to the heroes; fix the outliers in density, palette and outline.

## Runs

(none yet)
