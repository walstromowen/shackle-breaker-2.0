// shared/world/structureSpawner.js
//
// Where a chunk's structure (a village, a desert fort, a graveyard) goes and how a PREFAB is written into the world: the objects of a prefab (wear, scatter, the
// graveyard's stones), the terrain it lays, and the check that a footprint is flat and free. Methods of the WorldManager, like the village planner:
// worldManager.js copies them onto WorldManager.prototype, so `this` is the WorldManager.
import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { STRUCTURES } from './structures.js';
import { BRIDGE_SITES } from './bridgeSites.js';
import { isPlateau } from './biomeDefinitions.js';
import { gameState } from '../core/gameState.js';
import { drain } from './villagePlanner.js';
import { paludisPlan } from './paludis.js';

// How far ahead the world plans structures while the player walks: first every chunk within NEAR_RADIUS chunks (a chunk is generated when it comes near the
// view, and asks for the structures of the chunks up to 2 away), then, once the chunks about the view are generated, those within AHEAD_RADIUS.
const NEAR_RADIUS = 5;
const AHEAD_RADIUS = 7;
// and how far a loading screen does (it may take its time: what is built there never has to be built on the way)
const LOAD_RADIUS = 10;
// chunks between two structures that cannot get in each other's way: a plan this near a running one waits for it (_ensureStructuresSpawned)
const APART = 8;
// The chunks a loading screen generates around the player (prebuildSteps), and the look-ahead keeps generated as the player walks: what the
// view and its margin ask for, and a little more (chunks further than about 5 away are unloaded again, WorldManager.prune).
const PREBUILD_RADIUS = 3;
const PREGEN_RADIUS = 3;
// The terrain a structure job works out before it plans (cells round the chunk's centre): a village's roads and yards reach far, a graveyard does not.
const WARM_VILLAGE = 56;
const WARM_PREFAB = 12;
const WARM_FORT = 32;   // a fort's wall may start anywhere in the chunk and reach 26 cells on

export class StructureSpawner {
    /* Each chunk gets its turn at a structure ONCE per world. The record (gameState.world.structureChunks) is saved with the world: without it,
       every new WorldManager (loading a save, leaving a house or cave) ran the roll again, found the old structure in the way and built another
       copy beside it.
       Planning a village is the heaviest thing the world does (half a second to a second), so it is normally done ahead of the player, a few
       milliseconds per frame (prepareAhead). Anything that needs a chunk's structure NOW (a chunk being generated) first finishes the job that is
       running if that is near it, so the world is never read half-built, and otherwise does the work at once as before. A job further off runs on (what it writes
       into a chunk that is there already is put in place there, _writePrefabToGlobalState). */
    _ensureStructuresSpawned(cx, cy) {
        const at = this._structureJob && (this._structureJobAt || [cx, cy]), off = at ? Math.max(Math.abs(at[0] - cx), Math.abs(at[1] - cy)) : 0;
        if (at && (off === 0 || (off <= APART && !this._structureSpawnedChunks.has(`${cx},${cy}`)))) this._finishStructureJob();
        if (!this._claimStructureChunk(cx, cy)) return;
        drain(this._spawnStructuresSteps(cx, cy, false));
    }
    /* Marks the chunk's turn as taken; false when it was taken already (this session, or in the saved record). */
    _claimStructureChunk(cx, cy) {
        const key = `${cx},${cy}`;
        if (this._structureSpawnedChunks.has(key)) return false;
        this._structureSpawnedChunks.add(key);
        if (this.terrain && this.terrain.glass) this.terrain.glass.settle(cx * this.CHUNK_SIZE, cy * this.CHUNK_SIZE);   // (a Sea of Glass seen stays where it is)
        const record = this._structureRecord();
        if (record.chunks[key]) return false;
        record.chunks[key] = 1;
        const town = paludisPlan(), C = this.CHUNK_SIZE;   // (nothing else is built on the ground of Vicus Paludis)
        if (town && cx * C <= town.box[2] && cx * C + C > town.box[0] && cy * C <= town.box[3] && cy * C + C > town.box[1]) return false;
        /* a save from before the record: a chunk that has anything written in it has had its turn already */
        if (record.legacy && this._chunkHasChanges(cx * this.CHUNK_SIZE, cy * this.CHUNK_SIZE)) return false;
        return true;
    }
    /* { seed, chunks: { 'cx,cy': 1 }, legacy } for this world. A record for another seed, or one left beside an emptied world (a test, a reset), is
       started afresh; a world with changes but no record at all is a save from before the record existed (legacy). */
    _structureRecord() {
        const world = gameState.world;
        let record = world.structureChunks;
        if (record && record.seed === this.seed && record.chunks) {
            if (this._recordChecked === record) return record;
        }
        let hasChanges = false;
        for (const k in (world.changes || {})) { hasChanges = true; break; }
        if (!record || record.seed !== this.seed || (!hasChanges && Object.keys(record.chunks || {}).length > 0)) {
            record = { seed: this.seed, chunks: {}, legacy: !record && hasChanges };
            world.structureChunks = record;
        }
        if (!record.chunks) record.chunks = {};
        this._recordChecked = record;
        return record;
    }
    _chunkHasChanges(startCol, startRow) {
        const changes = gameState.world.changes || {};
        for (let r = startRow; r < startRow + this.CHUNK_SIZE; r++) {
            for (let c = startCol; c < startCol + this.CHUNK_SIZE; c++) {
                if (changes[this._s(c, r)] !== undefined) return true;
            }
        }
        return false;
    }
    /* The chunk's structure, rolled and placed, in steps (see villagePlanner.drain). With `warm`, the terrain the structure will read is worked out
       first, a little at a time (that is most of the cost of a village's first look at the land). */
    *_spawnStructuresSteps(cx, cy, warm) {
        const startCol = cx * this.CHUNK_SIZE;
        const startRow = cy * this.CHUNK_SIZE;
        const centerCol = startCol + Math.floor(this.CHUNK_SIZE / 2);
        const centerRow = startRow + Math.floor(this.CHUNK_SIZE / 2);
        /* a chunk a castle's plateau reaches (castleSites.js): the castle is written into the world (once), and nothing else is built there */
        const castles = this.terrain && this.terrain.castles;
        if (warm && this.terrain.land) yield* this.terrain.warmSteps(startCol - 12, startRow - 12, startCol + this.CHUNK_SIZE + 12, startRow + this.CHUNK_SIZE + 12);
        if (castles) {
            const sites = castles.sitesIn(startCol, startRow, startCol + this.CHUNK_SIZE - 1, startRow + this.CHUNK_SIZE - 1);
            if (sites.length) {
                for (const site of sites) this._buildCastle(site);
                return;
            }
        }
        const biome = this.getBiomeAt(centerCol, centerRow);
        const structureId = this._chunkStructureId(cx, cy);
        if (!structureId) return;
        const prefabOrBlueprint = STRUCTURES[structureId];
        if (!prefabOrBlueprint) return;
        /* a desert fort (fortPlanner.js): it finds its own ground, trying its sizes largest first */
        if (prefabOrBlueprint.type === 'FORT') {
            if (warm) yield* this._warmTerrainSteps(centerCol, centerRow, WARM_FORT);
            yield* this._planFortSteps(cx, cy, prefabOrBlueprint, biome.id, warm);
            return;
        }
        const isVillage = prefabOrBlueprint.type === 'BLUEPRINT';
        if (isVillage && warm && this.terrain.land) yield* this.terrain.warmSteps(startCol - 90, startRow - 90, startCol + 106, startRow + 106);
        if (warm) yield* this._warmTerrainSteps(centerCol, centerRow, isVillage ? WARM_VILLAGE : WARM_PREFAB);
        const checkWidth = isVillage ? STRUCTURES[prefabOrBlueprint.centerPrefab].width : prefabOrBlueprint.width;
        const checkHeight = isVillage ? STRUCTURES[prefabOrBlueprint.centerPrefab].height : prefabOrBlueprint.height;
        const maxLocalCol = Math.max(1, this.CHUNK_SIZE - checkWidth);
        const maxLocalRow = Math.max(1, this.CHUNK_SIZE - checkHeight);
        const startX = Math.floor(this.pseudoRandom(cx * 401, cy * 503) * maxLocalCol);
        const startY = Math.floor(this.pseudoRandom(cx * 607, cy * 701) * maxLocalRow);
        const bridges = this.terrain.castles && this.terrain.castles.bridges, V = BRIDGE_SITES.VILLAGE_CLEAR;
        const nearBridge = (c, r) => !!bridges && !this.terrain.land && bridges.near(c - V, r - V, c + checkWidth + V, r + checkHeight + V);
        let tried = 0;
        const place = this.terrain.land && this.terrain.land.structureIn(cx, cy, this.CHUNK_SIZE);
        const order = [];   // (as near the middle of its place as there is room; a graveyard keeps to its chunk)
        if (place) {
            const mc = Math.round(place.x - checkWidth / 2) - startCol, mr = Math.round(place.y - checkHeight / 2) - startRow, D = 14;
            for (let r = mr - D; r <= mr + D; r++) for (let c = mc - D; c <= mc + D; c++)
                if (isVillage || (r >= 0 && c >= 0 && r < maxLocalRow && c < maxLocalCol)) order.push([c, r, Math.hypot(c - mc, r - mr)]);
            order.sort((a, b) => a[2] - b[2]);
            if (!order.length) return;
        }
        const wide = place ? order.length : maxLocalCol;
        for (let rOffset = 0; rOffset < (place ? 1 : maxLocalRow); rOffset++) {
            for (let cOffset = 0; cOffset < wide; cOffset++) {
                const at = order[cOffset];
                const localCol = at ? at[0] : (startX + cOffset) % maxLocalCol;
                const localRow = at ? at[1] : (startY + rOffset) % maxLocalRow;
                const originCol = startCol + localCol;
                const originRow = startRow + localRow;
                if (!(isVillage && nearBridge(originCol, originRow)) && this._isStructureFootprintValid(originCol, originRow, checkWidth, checkHeight, biome.id)) {
                    if (isVillage) {
                        if (warm) yield* this._planBlueprintSteps(originCol, originRow, prefabOrBlueprint, cx, cy);
                        else this._planBlueprint(originCol, originRow, prefabOrBlueprint, cx, cy);
                    } else {
                        this._writePrefabToGlobalState(originCol, originRow, prefabOrBlueprint);
                    }
                    return;
                }
                if (warm && ++tried % 8 === 0) yield;
            }
        }
    }
    /* The structure a chunk's roll gives it, from the world's seed alone (a village, else perhaps a landmark: a graveyard), or null. Whether it then
       finds flat, free ground in the chunk is another matter (_spawnStructuresSteps). A chunk a castle reaches builds the castle instead. */
    _chunkStructureId(cx, cy) {
        if (this.terrain && this.terrain.land) { const p = this.terrain.land.structureIn(cx, cy, this.CHUNK_SIZE); return p ? p.id : null; }   // (where a place asks for one: landPlan.js)
        const biome = this.getBiomeAt(cx * this.CHUNK_SIZE + Math.floor(this.CHUNK_SIZE / 2), cy * this.CHUNK_SIZE + Math.floor(this.CHUNK_SIZE / 2));
        /* a chunk with no village may get a landmark (a graveyard), on its own roll */
        return biome.getStructureId(this.pseudoRandom(cx * 137, cy * 193)) || biome.getLandmarkId(this.pseudoRandom(cx * 271 + 19, cy * 313 + 23)) || null;
    }
    /* The gravestones a small graveyard (structures.js GRAVEYARD*) has written into the chunk (cx, cy): [[col, row], ...]. A graveyard's 7 x 7 box always
       lies inside its chunk. */
    _graveyardStonesIn(cx, cy) {
        if (!this._graveStoneIds) {
            this._graveStoneIds = new Set();
            for (const p of Object.values(STRUCTURES)) if (p && p.graveyard) { this._graveStoneIds.add(p.graveyard.stone); this._graveStoneIds.add(p.graveyard.encounterStone); }
        }
        const changes = gameState.world.changes || {}, out = [];
        for (let r = cy * this.CHUNK_SIZE; r < (cy + 1) * this.CHUNK_SIZE; r++)
            for (let c = cx * this.CHUNK_SIZE; c < (cx + 1) * this.CHUNK_SIZE; c++)
                if (this._graveStoneIds.has(changes[this._s(c, r)])) out.push([c, r]);
        return out;
    }
    /* A castle's map objects written into the world's changes, once per world (gameState.world.castlesBuilt): its towers, keep and gatehouse, its
       houses and their doors, its clutter. Whatever the plains had put on those cells goes. */
    _buildCastle(site) {
        const world = gameState.world;
        if (!world.castlesBuilt) world.castlesBuilt = {};
        if (world.castlesBuilt[site.id]) return;
        world.castlesBuilt[site.id] = site.bx + ',' + site.by;
        if (!world.changes) world.changes = {};
        if (site.kind === 'outpost') { this._buildOutpostSite(site); return; }   // a Panzerian outpost (outpostSites.js, fortPlanner.js)
        for (const o of this.terrain.castles.objects(site)) {
            if (!MAP_OBJECTS_DEFINITIONS[o.id]) continue;
            const key = this._s(o.col, o.row);
            if (this.objects.has(key)) this._writeGenerated(o.col, o.row, null);
            world.changes[key] = o.id;
            this._placeObject(o.col, o.row, o.id);
        }
    }
    /* The tiles and natural stairs within `radius` cells of (col, row), worked out a row at a time. Nothing in the world changes: it only fills the
       terrain's caches, so the structure that comes next reads them instead of computing them all in one go. */
    *_warmTerrainSteps(col, row, radius) {
        const t = this.terrain;
        for (let r = row - radius; r <= row + radius; r++) {
            for (let c = col - radius; c <= col + radius; c++) { t.getTileAt(c, r); if ((c - col + radius) % 24 === 23) yield; }
            yield;
        }
        if (!t.getStairAt) return;
        const B = t.STAIR_BLOCK || 32;
        for (let r = row - radius; r <= row + radius + B; r += B) {
            for (let c = col - radius; c <= col + radius + B; c += B) { t.getStairAt(c, r); yield; }
        }
    }

    // ------------------------------------------------------------------ ahead of the player

    /**
     * Called every overworld frame with where the player stands: spends up to `budgetMs` on the world around them, so a village is planned bit by bit before
     * the player gets near it instead of all at once when they do. In this order, nearest first: the structures within NEAR_RADIUS chunks, the chunks within
     * PREGEN_RADIUS generated (so walking into a new row of chunks finds them ready), the structures within AHEAD_RADIUS.
     */
    prepareAhead(col, row, budgetMs = 4) {
        if (gameState.world.isInterior || !this.GENERATE_MAP_OBJECTS) return;
        const deadline = performance.now() + budgetMs;
        const pcx = Math.floor(col / this.CHUNK_SIZE), pcy = Math.floor(row / this.CHUNK_SIZE);
        while (performance.now() < deadline) {
            // the running plan first, unless it is a far one and a chunk about the view is waiting for nothing else
            const at = this._structureJob && this._structureJobAt, far = !!at && Math.max(Math.abs(at[0] - pcx), Math.abs(at[1] - pcy)) > NEAR_RADIUS;
            if (this._structureJob && (!far || this._nextChunkAhead(pcx, pcy, NEAR_RADIUS))) { this._stepStructureJob(); continue; }
            if (!this._structureJob && this._startStructureJob(pcx, pcy, NEAR_RADIUS)) continue;
            if (this._chunkJob || !this._pregenDone(pcx, pcy)) {
                if (!this._chunkJob) { const c = this._nextChunkToGenerate(pcx, pcy); this._chunkJob = this._generateChunkSteps(c.cx, c.cy); }
                if (this._chunkJob.next().done) this._chunkJob = null;
                continue;
            }
            if (this._structureJob) { this._stepStructureJob(); continue; }
            if (!this._startStructureJob(pcx, pcy, AHEAD_RADIUS)) break;
        }
    }
    _stepStructureJob() { if (this._structureJob.next().done) this._structureJob = null; }
    /* begin the plan of the nearest chunk within `radius` that has not had its turn; false when all have */
    _startStructureJob(pcx, pcy, radius) {
        for (;;) {
            const next = this._nextChunkAhead(pcx, pcy, radius);
            if (!next) return false;
            if (!this._claimStructureChunk(next.cx, next.cy)) continue;
            this._structureJobAt = [next.cx, next.cy];
            this._structureJob = this._spawnStructuresSteps(next.cx, next.cy, true);
            return true;
        }
    }
    _pregenDone(pcx, pcy) { return !this._nextChunkToGenerate(pcx, pcy); }
    /* generateChunk with the land under it worked out first, a little at a time (nothing in the world changes until the last step) */
    *_generateChunkSteps(cx, cy) {
        const S = this.CHUNK_SIZE, x0 = cx * S, y0 = cy * S, key = `${cx},${cy}`;
        if (this.terrain.land) yield* this.terrain.warmSteps(x0 - 14, y0 - 14, x0 + S + 14, y0 + S + 14);
        for (let r = y0 - 2; r < y0 + S + 2; r++) {
            for (let c = x0 - 2; c < x0 + S + 2; c++) { this.getBiomeAt(c, r); this.getTileAt(c, r); }
            yield;
        }
        if (!this.chunks.has(key)) for (let r = y0; r < y0 + S; r++) { for (let c = x0; c < x0 + S; c++) this._getRawProceduralId(c, r); yield; }
        if (!this.chunks.has(key)) this.generateChunk(cx, cy, key);
    }
    /* the nearest chunk within PREGEN_RADIUS of the player's that is not generated yet, or null */
    _nextChunkToGenerate(pcx, pcy) {
        for (let d = 0; d <= PREGEN_RADIUS; d++) {
            for (let dy = -d; dy <= d; dy++) {
                for (let dx = -d; dx <= d; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
                    if (!this.chunks.has(`${pcx + dx},${pcy + dy}`)) return { cx: pcx + dx, cy: pcy + dy };
                }
            }
        }
        return null;
    }
    /* the nearest chunk within `radius` whose structure has not been rolled yet, or null */
    _nextChunkAhead(pcx, pcy, radius) {
        const record = this._structureRecord();
        for (let d = 0; d <= radius; d++) {
            for (let dy = -d; dy <= d; dy++) {
                for (let dx = -d; dx <= d; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
                    const key = `${pcx + dx},${pcy + dy}`;
                    if (!this._structureSpawnedChunks.has(key) && !record.chunks[key]) return { cx: pcx + dx, cy: pcy + dy };
                }
            }
        }
        return null;
    }
    /* Finish the structure being planned ahead (before a save, or before the overworld is left for a house or a cave). */
    finishPendingWork() { this._finishStructureJob(); }
    hasPendingWork() { return !!this._structureJob; }
    /* Forget it unfinished: only when this world is being thrown away (a new game, a loaded save). */
    dropPendingWork() { this._structureJob = this._chunkJob = null; }
    _finishStructureJob() {
        const job = this._structureJob;
        this._structureJob = null;
        if (job) drain(job);
    }
    /**
     * The world around (col, row) built ahead, in steps (for a loading screen: run it a few milliseconds a frame). Every structure within
     * LOAD_RADIUS chunks and the land they stand on, then the chunks within PREBUILD_RADIUS generated. Yields { done, total } as it goes.
     */
    *prebuildSteps(col, row) {
        if (gameState.world.isInterior || !this.GENERATE_MAP_OBJECTS) return;
        this._finishStructureJob();
        const pcx = Math.floor(col / this.CHUNK_SIZE), pcy = Math.floor(row / this.CHUNK_SIZE);
        const todo = [];
        for (let d = 0; d <= LOAD_RADIUS; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d) todo.push([pcx + dx, pcy + dy]);
        const chunks = [];
        for (let dy = -PREBUILD_RADIUS; dy <= PREBUILD_RADIUS; dy++) for (let dx = -PREBUILD_RADIUS; dx <= PREBUILD_RADIUS; dx++) chunks.push([pcx + dx, pcy + dy]);
        const total = todo.length + chunks.length;
        let done = 0;
        yield { done, total };
        if (this.terrain.castles && !this.terrain.castles.castles.ready) { this.terrain.castles.castles.prepare(); yield { done, total }; }   // (the capital's plan)
        for (const [cx, cy] of todo) {
            if (this._claimStructureChunk(cx, cy)) {
                for (const _ of this._spawnStructuresSteps(cx, cy, true)) yield { done, total };
            }
            done++;
            yield { done, total };
        }
        for (const [cx, cy] of chunks) {
            const key = `${cx},${cy}`;
            if (!this.chunks.has(key)) for (const _ of this._generateChunkSteps(cx, cy)) yield { done, total };
            done++;
            yield { done, total };
        }
    }
    /* The objects of a prefab as they will be placed: the grid in the prefab, with
         wear     { fence, gate }             what is left of an old fence (_wornFence)
                  { fenceBreak }              or a kept one: a share of the straight pieces gone (never a corner or the gate)
         scatter  { chance, pool, rect? }     ground decoration on empty, non-dirt cells (inside `rect` = { x, y, w, h } when given)
       Both are decided per cell from the seed, so a yard looks the same every time it is generated. */
    _prefabObjects(originCol, originRow, prefab) {
        const grid = [];
        for (let r = 0; r < prefab.height; r++) {
            grid.push(Array.from({ length: prefab.width }, (_, c) => prefab.objects?.[r]?.[c] ?? null));
        }
        const rnd = (c, r, salt) => this.pseudoRandom((originCol + c) * 13 + salt * 101, (originRow + r) * 17 + salt * 53);
        const wear = prefab.wear;
        if (wear && wear.fenceBreak) {
            for (let r = 0; r < prefab.height; r++) {
                for (let c = 0; c < prefab.width; c++) {
                    const id = grid[r][c];
                    if ((id === 'WOODEN_FENCE_H' || id === 'WOODEN_FENCE_V') && rnd(c, r, 1) < wear.fenceBreak) grid[r][c] = null;
                }
            }
        }
        if (wear && wear.fence) this._wornFence(grid, prefab, rnd);
        if (prefab.graveyard) this._graveyardObjects(grid, prefab, rnd);
        if (prefab.battlefield) this._battlefieldObjects(grid, prefab, rnd);
        const sc = prefab.scatter;
        if (sc && sc.chance && sc.pool && sc.pool.length > 0) {
            const rect = sc.rect || { x: 0, y: 0, w: prefab.width, h: prefab.height };
            for (let r = rect.y; r < rect.y + rect.h; r++) {
                for (let c = rect.x; c < rect.x + rect.w; c++) {
                    if (grid[r]?.[c] !== null || prefab.terrain?.[r]?.[c] === 1) continue;
                    if (rnd(c, r, 2) >= sc.chance) continue;
                    const id = sc.pool[Math.floor(rnd(c, r, 3) * sc.pool.length)];
                    if (MAP_OBJECTS_DEFINITIONS[id]) grid[r][c] = id;
                }
            }
        }
        return grid;
    }
    /* An old yard's fence as the years have left it (structures.js FENCE_WEAR): followed right round from its gate, it stands for a stretch, is gone for a
       stretch, and so on back to the gate, corners and all, so nothing of it looks nibbled at. */
    _wornFence(grid, prefab, rnd) {
        const { fence: F, gate: [gx, gy] } = prefab.wear, is = (x, y) => /^WOODEN_FENCE_/.test(grid[y]?.[x] || '');
        const ring = [], seen = new Set([gx + ',' + gy]);
        for (let at = [gx, gy]; at;) {
            const [x, y] = at;
            at = [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].find(([a, b]) => is(a, b) && !seen.has(a + ',' + b));
            if (at) { ring.push(at); seen.add(at[0] + ',' + at[1]); }
        }
        let n = 0;
        const roll = () => rnd(n++, 0, 21), between = ([a, b]) => a + Math.floor(roll() * (b - a + 1));
        const ruined = roll() < F.ruined, keep = new Set(), end = ring.length - between(F.gate);
        for (let i = between(F.gate), left = ruined ? 1 + Math.floor(roll() * 2) : 99; i < end && left > 0; left--) {
            if (ruined) i += Math.floor(roll() * ring.length * 0.5);
            for (const to = Math.min(end, i + between(F.stand)); i < to; i++) keep.add(i);
            i += between(F.gap);
        }
        ring.forEach(([x, y], i) => {
            if (keep.has(i)) return;
            const lies = i > 2 && i < ring.length - 3 && (keep.has(i - 1) || keep.has(i + 1)) && roll() < F.fallen;
            grid[y][x] = lies ? 'WOODEN_FENCE_FALLEN' : null;
        });
    }
    /* A graveyard (a prefab with `graveyard`, see structures.js): `stones` gravestones at random cells of the box, one of them the OLD_GRAVESTONE with
       the chance `encounterChance`; then every free cell touching a stone may hold bones or small rocks, and a few diagonal ones a boulder (never one
       straight beside a stone, so each grave can be walked up to). Written into `grid`, decided per cell from the seed. */
    _graveyardObjects(grid, prefab, rnd) {
        const gy = prefab.graveyard;
        const W = prefab.width, H = prefab.height;
        const lo = Math.max(1, gy.stones?.min ?? 3);
        const hi = Math.max(lo, gy.stones?.max ?? 5);
        const count = lo + Math.floor(rnd(0, 0, 11) * (hi - lo + 1));
        /* the stones: random cells, a shuffled list of all cells, taken in order */
        const cells = [];
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) cells.push({ c, r, k: rnd(c, r, 12) });
        cells.sort((a, b) => a.k - b.k);
        const stones = cells.slice(0, Math.min(count, cells.length));
        const isStone = (c, r) => stones.some((s) => s.c === c && s.r === r);
        const pick = (pool, c, r, salt) => pool[Math.floor(rnd(c, r, salt) * pool.length) % pool.length];
        const withEncounter = gy.encounterStone && MAP_OBJECTS_DEFINITIONS[gy.encounterStone] && rnd(1, 1, 13) < (gy.encounterChance ?? 0);
        const special = withEncounter ? Math.min(stones.length - 1, Math.floor(rnd(2, 2, 14) * stones.length)) : -1;
        stones.forEach((s, i) => { grid[s.r][s.c] = i === special ? gy.encounterStone : gy.stone; });
        /* what lies beside them */
        let boulders = 0;
        const orthStone = (c, r) => isStone(c - 1, r) || isStone(c + 1, r) || isStone(c, r - 1) || isStone(c, r + 1);
        for (let r = 0; r < H; r++) {
            for (let c = 0; c < W; c++) {
                if (grid[r][c] !== null) continue;
                let touching = false;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && isStone(c + dx, r + dy)) touching = true;
                if (!touching) continue;
                const roll = rnd(c, r, 15);
                const bo = gy.boulders, bn = gy.bones, rk = gy.rocks;
                if (bo && bo.pool?.length && !orthStone(c, r) && boulders < (gy.boulderMax ?? 3) && roll < bo.chance) {
                    grid[r][c] = pick(bo.pool, c, r, 16);
                    boulders++;
                } else if (bn && bn.pool?.length && rnd(c, r, 17) < bn.chance) {
                    grid[r][c] = pick(bn.pool, c, r, 18);
                } else if (rk && rk.pool?.length && rnd(c, r, 19) < rk.chance) {
                    grid[r][c] = pick(rk.pool, c, r, 20);
                }
                if (grid[r][c] && !MAP_OBJECTS_DEFINITIONS[grid[r][c]]) grid[r][c] = null;
            }
        }
    }
    /* A battlefield (a prefab with `battlefield`, see structures.js): the centre object in the middle, then `bodies` fallen soldiers at random cells,
       none touching the centre or another body (they are 2 x 2 tiles of art), and a few loose stones. Decided per cell from the seed. */
    _battlefieldObjects(grid, prefab, rnd) {
        const bf = prefab.battlefield;
        const W = prefab.width, H = prefab.height;
        const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
        if (bf.centre && MAP_OBJECTS_DEFINITIONS[bf.centre]) grid[cy][cx] = bf.centre;
        const lo = Math.max(1, bf.bodies?.min ?? 5), hi = Math.max(lo, bf.bodies?.max ?? 8);
        const want = lo + Math.floor(rnd(0, 0, 21) * (hi - lo + 1));
        const cells = [];
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) cells.push({ c, r, k: rnd(c, r, 22) });
        cells.sort((a, b) => a.k - b.k);
        // what is solid: the remains' tile, and each body's 2 x 2 footprint (its anchor and the tiles right of and above it). Every body keeps a
        // walkable tile between its footprint and any other, so the dead never wall off the grass between them.
        const solid = new Set([`${cx},${cy}`]);
        const footprint = (c, r) => [[c, r], [c + 1, r], [c, r - 1], [c + 1, r - 1]];
        const clearAround = (c, r) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (solid.has(`${c + dc},${r + dr}`)) return false; return true; };
        let placed = 0;
        for (const { c, r } of cells) {
            if (placed >= want) break;
            if (c >= W - 1 || r < 1) continue;   // (2 x 2 art: keep it inside the box)
            const fp = footprint(c, r);
            if (fp.some(([fc, fr]) => grid[fr][fc] !== null || !clearAround(fc, fr))) continue;
            const id = bf.pool[Math.floor(rnd(c, r, 23) * bf.pool.length) % bf.pool.length];
            if (!MAP_OBJECTS_DEFINITIONS[id]) continue;
            grid[r][c] = id;
            for (const [fc, fr] of fp) solid.add(`${fc},${fr}`);
            placed++;
        }
        const near = (c, r) => solid.has(`${c},${r}`);   // (bones and stones only on open grass)
        // bones, then loose stones, in the free grass (not under the remains or a body)
        const strew = (spec, s1, s2) => {
            if (!spec || !spec.pool?.length) return;
            for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
                if (grid[r][c] !== null || near(c, r)) continue;
                if (rnd(c, r, s1) < spec.chance) {
                    const id = spec.pool[Math.floor(rnd(c, r, s2) * spec.pool.length) % spec.pool.length];
                    if (MAP_OBJECTS_DEFINITIONS[id]) grid[r][c] = id;
                }
            }
            // at least `min` of them: the rest go on the free cells the seed ranks first
            const placed = grid.flat().filter(id => spec.pool.includes(id)).length;
            if (spec.min && placed < spec.min) {
                const free = [];
                for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (grid[r][c] === null && !near(c, r)) free.push([rnd(c, r, s1 + 2), c, r]);
                free.sort((a, b) => a[0] - b[0]);
                for (const [, c, r] of free.slice(0, spec.min - placed)) {
                    const id = spec.pool[Math.floor(rnd(c, r, s2) * spec.pool.length) % spec.pool.length];
                    if (MAP_OBJECTS_DEFINITIONS[id]) grid[r][c] = id;
                }
            }
        };
        strew(bf.bones, 26, 27);
        strew(bf.rocks, 24, 25);
    }

    _writePrefabToGlobalState(originCol, originRow, prefab) {
        const cells = this._prefabObjects(originCol, originRow, prefab);
        for (let r = 0; r < prefab.height; r++) {
            for (let c = 0; c < prefab.width; c++) {
                const key = this._s(originCol + c, originRow + r);
                const explicitObjId = cells[r][c];
                if (this.objects.has(key)) {
                    this._writeGenerated(originCol + c, originRow + r, null);
                }
                gameState.world.changes[key] = explicitObjId;
                if (explicitObjId) {
                    this._placeObject(originCol + c, originRow + r, explicitObjId);
                }
            }
        }
        if (prefab.terrain) {
            /* on a cliff level a dirt tile would be a pit, so a path there is only drawn as dirt (gameState.world.levelPaths, see isLevelPath); other tiles are left as they are.
               Asked before anything is written: painting a neighbour changes what a cell reads as. */
            const onCliff = prefab.terrain.map((line, r) => line.map((tileId, c) => tileId !== null && isPlateau(this.getTileAt(originCol + c, originRow + r))));
            for (let r = 0; r < prefab.height; r++) {
                for (let c = 0; c < prefab.width; c++) {
                    const tileId = prefab.terrain[r][c];
                    if (tileId === null) continue;
                    const key = this._s(originCol + c, originRow + r);
                    if (onCliff[r][c]) {
                        if (tileId === 1) { gameState.world.levelPaths[key] = 1; this.terrain.touch(originCol + c, originRow + r); }
                        continue;
                    }
                    gameState.world.terrainOverrides[key] = tileId;
                    this.terrain.invalidateTile(key);
                }
            }
        }
    }
    /* Can a structure of w x h cells stand with its top-left corner at (col, row)? Every cell is free (nothing written there yet), on one level, and
       not a cliff face or the ground under one. With `biomeId`, every cell is in that biome: a structure is dressed for the biome that rolled it,
       so it may not reach over a border (that is also where the rivers run). And no higher ground right beside it, or in the two rows above it
       (_higherNear): a house's roof, a tree's crown or a gravestone is drawn taller than its cell and would lie over the rock face. */
    _isStructureFootprintValid(col, row, w, h, biomeId = null) {
        const baseElev = this.getElevation(col, row);
        if (baseElev <= 0) return false;
        for (let r = row; r < row + h; r++) {
            for (let c = col; c < col + w; c++) {
                const key = this._s(c, r);
                if (gameState.world.changes[key] !== undefined) return false;
                if (this.getElevation(c, r) !== baseElev) return false;
                if (this.isBlockedByFace(c, r)) return false;
                if (this.isCliffFace(c, r)) return false;
                const here = this.getBiomeAt(c, r);
                if ((biomeId && here.id !== biomeId) || here.river) return false;   // (nor by a river's water)
                if (this._clearedSiteAt && this._clearedSiteAt(c, r) !== undefined) return false;   // the ground the sand castle keeps clear
                if (this.terrain.castles && this.terrain.castles.levelAt(c, r) >= 0) return false;   // a castle's or a Panzerian outpost's ground
                if (this.terrain.castles && this.terrain.castles.works && this.terrain.castles.works.clearAt(c, r)) return false;   // nor the banks of the border river where it is crossed (borderWorks.js)
            }
        }
        return !this._higherNear(col, row, w, h, baseElev);
    }
    /* is any cell in the ring round the w x h box at (col, row), or in the two rows above it, on a higher level than `elev`? */
    _higherNear(col, row, w, h, elev) {
        for (let r = row - 2; r <= row + h; r++) {
            for (let c = col - 1; c <= col + w; c++) {
                const inside = r >= row && r < row + h && c >= col && c < col + w;
                if (!inside && this.getElevation(c, r) > elev) return true;
            }
        }
        return false;
    }
}
