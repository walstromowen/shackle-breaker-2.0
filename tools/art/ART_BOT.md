# Art bot playbook

A scheduled task runs this every 6 hours in a fresh cloud session. Each run does **one batch**: it brings one set of the game's art
up to the look the plains now have, a modern top-down pixel-art RPG drawn to match the **current character sprites**. Then it puts the
batch up for review. The owner merges what they like.

## The rules (do not break these)

- **Work only on the `art-bot` branch.** Merge `origin/main` into it at the start of a run. Push only `art-bot`. Never push to
  `main` and never merge the pull request yourself.
- **One pull request**, `art-bot` → `main`. Create it if it is missing and update its description every run (newest batch at the top). End the description with the attribution lines the session asks for.
- **Never handle API keys.** PixelLab calls send `Authorization: Bearer proxy-injected`
  (`tools/art/sources/style_pilot/pl.py`). The environment's network secret replaces it. SpriteCook works the same way
  (`style_pilot/sc.py`), but it is a free tier with about 40 credits, so leave it alone unless the log says otherwise.
- **Budget.** At most about 80 PixelLab generations a run. A generate-image-v2 or generate-with-style-v2 call with 64 outputs
  counts as one generation.
- **Do not change gameplay.** Only change art, the art tools, the loader keys in `frontend/src/main.js`, `shared/world/biomeArt.js`,
  and renderer code that draws art. `npm test` must pass, all of it.
- **Keep what the owner chose.** The plains' fallen soldiers and peculiar scarecrow keep their old art by choice. The plains trees
  were approved: only touch them when the log names a reason.
- LF line endings. Never put a model name in commits, code or files.

## The standard every asset must meet

1. **One pixel size: the characters'.** The game draws 2 screen px per art px. Every asset is drawn at its real size in art pixels,
   on its own canvas. **Never resize pixel art afterwards** (that changes its density). Never draw small and scale up.
2. **One level of detail: the characters'.** Measure it with `house.stats` (`tools/art/sources/unified/house.py`):
   - **cluster** is the mean same-colour cluster size;
   - **busy** is the share of neighbouring pixels that differ.
   Every hero's front frame measures cluster 1.5–3.4 and busy 0.55–0.81. The target is about **2.2 / 0.68**. Reject options outside
   roughly cluster 1.6–3.4 or busy 0.5–0.8.
3. **The method: lineup sheets** (`unified/lineup.py`). The owner judged these best: better than drawing each object on its own
   (`unified/rebuild.py`, kept only as a fallback).
   - A lineup sheet is one 512 px picture. It starts with the two heroes (darkened by the map lift through `unlift`) and
     **reference drawings**: approved plains lineup drawings and, for redraws, the object's current drawing.
   - Each object gets an empty slot the size of its canvas. It is drawn into that slot with inpaint-v3, one slot at a time, so every object is
     drawn looking at the heroes and at everything already on the sheet. The result is one style, one density, one pixel size.
   - Follow `SHEETS` in `lineup.py`:
     - `'=OID'` pastes a reference;
     - `'OID#k'` draws another variant of the same kind;
     - a slot with `'left'` or `'above'` redraws the building whose reference stands there, so its door and windows stay where the game
       expects them.
   - Build a biome's sheets the same way: heroes, a few approved plains drawings as the style anchor, the biome's current drawings as
     references for redraws, then the slots. Group objects of a kind on one sheet.
   - **One artist per set.** Buildings of one place (a village, a castle, a camp) must look drawn by the same hand. Draw one or two
     of them fresh first, then draw every other one fresh on sheets that carry those and each one finished before it, with the
     `v_` lead text (see sheets `v_house`, `v_smithy`, `v_craft`). Keep a building's side view on the same sheet as its front.
   - If a slot comes out wrong or runs into the edge of its box, draw it again with another seed (`redo <sheet> <seed> <slot>`).
   - Install through the rollout: `LINEUP_PICKS` (object → its drawings), then `lineup.py install`, then the rollout's `install`.
   - **Look at every drawing.** Nothing scores them for you, and earlier misses include cotton drawn as a dead bush, a carriage without
     wheels, smeared tulips and a smithy without its forge glow. Check density with `house.stats`.
4. **Sizes and colours (owner's corrections on the plains).**
   - Every object is drawn at the scale chart's height, the small ones included: nothing may simply fill its box (sacks at 29 px
     where the chart says 16 looked too big).
   - Stumps are as wide as the trunks of the trees they come from.
   - Foliage is brought to the biome's ground tone (`LEAF_TONE` in `rollout.py`, measured on screen beside the ground).
   - Lineup drawings skip the ground strip (`prep(..., clean=False)`): it once took a pine's brown trunk for ground.
5. **The look.** Dark fantasy: worn, weathered, gloomy, with desaturated olive and rust browns. Objects use the shared palette (`R.PAL` plus
   `R.ACCENT`) and are drawn dark: the game lifts every map object ×1.3+8. Every object is face-on from a straight top-down RPG view,
   with light from the top-left, a one-pixel dark outline, and no ground or shadow baked in (the renderer adds the standard cast shadow).
6. **Scale** is fixed by the player: `plains_rollout/scale.py` (22 px a metre up to 3 m, half that above). Buildings fill their
   footprint cells. Doors must stay on their door cells, because hitboxes depend on it.
7. **Terrain textures** follow `unified/house.py`:
   - drawn on the art grid against the house style sheet;
   - made to tile (seam cuts);
   - large ones quilted so they do not repeat (`quilt`).
   The plains material renderer is `frontend/src/screens/overworld/materialTerrain.js`.

## How a biome gets its new art

The plains are the worked example: `tools/art/sources/plains_rollout/` together with `unified/lineup.py`.

- `rollout.py` holds `SPECS`: each object's old art file, generation canvas, frame cells, hitbox centre and text.
- `PICKS` and `picks_house.json` hold the chosen options.
- `prep()` cleans up an option and places it in its frame.
- `install()` writes `frontend/src/assets/mapObjects/plains17/`, the `main.js` loader keys, and `shared/world/biomeArt.js`
  (a biome's old object keys mapped to its new drawings).
- For another biome, make the same kind of rollout: a folder next to `plains_rollout`, a new `BIOME_ART` entry and its own art
  folder, reusing the plains code rather than copying it where you can. Find a biome's objects in `shared/world/biomeDefinitions.js`
  and their current sheets in `frontend/src/assets/mapObjects/` and `frontend/src/assets/tilesets/<biome>/`.

## A run, step by step

1. Run `git fetch origin`, then check out `art-bot` (create it from `origin/main` if it is missing) and merge `origin/main`.
   Install what is missing: `npm ci` (repository root and `backend/`, where there is a lockfile) and
   `pip install pillow numpy scipy` (the art scripts need them). Playwright and Chromium are already installed.
2. Read `tools/art/ART_BOT_LOG.md` and take the **first unchecked batch** in its queue. A biome usually takes several batches:
   inventory and specs, objects, buildings, terrain. If the batch is too big for one run, split it in the log and do the first part.
3. Generate, score, look, pick, install. Keep scripts and picks in `tools/art/sources/`; keep generated options out of git
   (`out/` is ignored).
4. **Check it in the game.**
   - Start the server: `cd backend && PORT=3123 nohup node src/server.js --memory > /tmp/server.log 2>&1 &`.
   - Run `node tools/art/shot.js <outPrefix> 1000 '[["name",col,row],...]'` for screenshots at fixed spots. Add spots for the biome you
     worked on; to find them, look the biome up in the world the seed builds.
   - Look at the shots.
   - Save before/after shots in `tools/art/bot_shots/<batch>/` at a size of about 800×450 each.
5. Run `npm test`. It must pass, all of it.
6. Commit with a message that names the batch, then push `art-bot` (`git push -u origin art-bot`, retrying network errors). Create or
   update the pull request with `env -u GH_TOKEN gh pr create|edit --repo walstromowen/shackle-breaker-2.0 ...`. The session's
   `GH_TOKEN` may be stale; without it, the proxy signs GitHub API calls. If no way to open a pull request works, put its text
   in the log with the compare link `https://github.com/walstromowen/shackle-breaker-2.0/compare/main...art-bot`.
   - Its description: what changed, the density numbers before and after, picks you overruled and why, and links to the before/after
     shots in the branch.
   - It ends with the attribution lines.
7. Update `ART_BOT_LOG.md`: tick the batch, add a dated line (what was done, the commit, anything left over), and add new batches
   you found. Commit and push again.
8. If something blocks the run, write it in the log and the pull request, and stop. Examples: a refused host, PixelLab out of
   credit, failing tests you cannot fix.
