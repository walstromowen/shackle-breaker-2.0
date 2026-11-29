// shared/world/fortPlanner.js
//
// The desert fort (structures.js DESERT_FORT): how the chunk's roll becomes a wooden fort on the sand. A ring of log palisade with a watchtower over
// each corner, inside it, and the gate in the middle of its south wall; inside, the crafting tent at the head of the yard (the desert's workshop: the Hooded
// Stranger's home in act 3, InteriorFactory.workshopResident), the soldiers' tents down both sides (each a small room inside: TENT_INTERIOR), a
// campfire, weapon racks, stores along the walls, a chest and legionaries on watch; outside, spike walls on all four sides. Like the village
// planner these are methods of the WorldManager (worldManager.js copies them onto its prototype, so `this` is the WorldManager).
//
// Cells are counted from the wall's top-left corner (0, 0); the wall ring is W x H:
//
//      0  1 .. 5          mid             W-1
//   0   + - - - - - - - - - - - - - - - - - +
//   1   | [ T ]    [ crafting ]     [ T ] |     T  a tower (5 x 2 solid), inside each corner, clear of the wall
//  ..   |            [ tent ] :           |     :  the dirt path from the crafting tent's doorway down through the gate and out onto the sand
//  ..   | tent           :           tent |
//  H-2  | [ T ]          :          [ T ] |
//  H-1  + - - - - - - [ gate ] - - - - - +
//   H                 i  :  i                   torches flanking the gateway; spike walls out on the sand: before the gate, beyond the north wall,
//                                               off each side
// Nothing about it is random but the seeded rolls (pseudoRandom), so a fort is the same every time it is generated.
import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { gameState } from '../core/gameState.js';
import { isPlateau } from './biomeDefinitions.js';

const N = 1, E = 2, S = 4, W_ = 8;
const k = (x, y) => `${x},${y}`;

export class FortPlanner {
    /* The chunk's fort, in steps: the first size of `spec.sizes` (largest first) that finds flat, free ground with its wall's corner in the chunk.
       The whole of it is checked (_isStructureFootprintValid): the ring, and a free row and column or two round
       them, and no other fort within `spec.spacing` cells of that. What lies further out (the barricades, the path onto the sand) is put down only
       where the ground allows. */
    *_planFortSteps(cx, cy, spec, biomeId, warm) {
        const C = this.CHUNK_SIZE;
        const x0 = cx * C, y0 = cy * C;
        let tried = 0;
        for (const [w, h] of spec.sizes) {
            const sx = Math.floor(this.pseudoRandom(cx * 401 + w, cy * 503) * C), sy = Math.floor(this.pseudoRandom(cx * 607, cy * 701 + h) * C);
            for (let dr = 0; dr < C; dr++) {
                for (let dc = 0; dc < C; dc++) {
                    const c = x0 + (sx + dc) % C, r = y0 + (sy + dr) % C;
                    if (this._isStructureFootprintValid(c - 2, r - 1, w + 4, h + 3, biomeId) && !this._fortNear(c - 2, r - 1, w + 4, h + 3, spec.spacing)) {
                        this._buildFort(c, r, w, h, spec, biomeId);
                        return;
                    }
                    if (warm && ++tried % 16 === 0) yield;
                }
            }
        }
    }

    /* Is any piece of another fort within `gap` cells of the box at (col, row)? (Forts keep apart: two never stand wall to wall.) */
    _fortNear(col, row, w, h, gap = 10) {
        const changes = gameState.world.changes;
        for (let r = row - gap; r < row + h + gap; r++) {
            for (let c = col - gap; c < col + w + gap; c++) {
                const id = changes[this._s(c, r)];
                if (id && id.startsWith('FORT_')) return true;
            }
        }
        return false;
    }

    /** The fort's objects and path, by cell relative to the wall's top-left corner: { cells: Map 'x,y' -> id | null, path: Set 'x,y', box }.
     *  `box` is the checked ground ({ x, y, w, h }); cells outside it are only claimed where free. Read by _buildFort (and the tests). */
    _fortLayout(c0, r0, w, h, spec) {
        const rnd = (x, y, salt) => this.pseudoRandom((c0 + x) * 13 + salt * 101, (r0 + y) * 17 + salt * 53);
        const cells = new Map();          // what is written: an object id at its anchor, null on every other cell claimed
        const solid = new Set();          // cells something stands on (or that must stay clear: the path, before a door)
        const path = new Set();
        const box = { x: -2, y: -1, w: w + 4, h: h + 3 };   // the ring and a free cell or two round it
        for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) cells.set(k(x, y), null);
        const free = (x, y) => !solid.has(k(x, y)) && !path.has(k(x, y));
        /* an object at (x, y) whose solid cells are `foot` ([dx, dy] from the anchor): placed only when they are all free */
        const put = (x, y, id, foot = [[0, 0]], force = false) => {
            if (!MAP_OBJECTS_DEFINITIONS[id]) return false;
            if (!force && !foot.every(([dx, dy]) => free(x + dx, y + dy))) return false;
            cells.set(k(x, y), id);
            solid.add(k(x, y));                               // (its anchor too, where its picture is pinned, even when it stands beside it)
            for (const [dx, dy] of foot) solid.add(k(x + dx, y + dy));
            return true;
        };
        const rect = (w2, h2) => { const f = []; for (let dy = -(h2 - 1); dy <= 0; dy++) for (let dx = 0; dx < w2; dx++) f.push([dx, dy]); return f; };
        const mid = w >> 1;
        const gx = mid - 3;                                   // the gate's left edge (it is 6 wide: post and door, two open cells mid - 1 and mid, door and post)
        const T = spec.tower;                                 // the towers: { w, h } of their solid feet; the middle column stands on the corner

        // the crafting tent at the head of the yard, its doorway on the path; the dirt path runs from there down through the gate and out onto the sand
        const craft = spec.craftTent;
        const doorRow = craft.h;                              // its bottom row (its picture fills the rows above, from row 1)
        for (let y = doorRow + 1; y <= h + 2; y++) for (const x of [mid - 1, mid]) { path.add(k(x, y)); if (!cells.has(k(x, y))) cells.set(k(x, y), null); }

        // the wall: every cell of the ring but the gate's six, the gate counting as wall for the way a piece meets its neighbours (so the wall runs
        // on into it); its corners are the wall's own corner posts. The towers stand inside the corners, clear of the wall.
        const towers = [[1, 2], [w - 1 - T.w, 2], [1, h - 2], [w - 1 - T.w, h - 2]];
        const gate = new Set([0, 1, 2, 3, 4, 5].map((i) => k(gx + i, h - 1)));
        const ring = [];
        for (let x = 0; x < w; x++) { ring.push([x, 0]); ring.push([x, h - 1]); }
        for (let y = 1; y < h - 1; y++) { ring.push([0, y]); ring.push([w - 1, y]); }
        const joins = new Set(ring.map(([x, y]) => k(x, y)));
        const wall = ring.filter(([x, y]) => !gate.has(k(x, y)));
        for (const [x, y] of wall) {
            const j = (a, b) => joins.has(k(a, b));
            const conn = (j(x, y - 1) ? N : 0) | (j(x + 1, y) ? E : 0) | (j(x, y + 1) ? S : 0) | (j(x - 1, y) ? W_ : 0);
            put(x, y, `FORT_PALISADE_${conn + (rnd(x, y, 1) < 0.5 ? 16 : 0)}`, [[0, 0]], true);
        }
        put(gx, h - 1, 'FORT_GATE', [[0, 0], [1, 0], [4, 0], [5, 0]], true);
        for (const [tx, ty] of towers) put(tx, ty, 'FORT_TOWER', rect(T.w, 2), true);

        /* a tent: `t` = { id, door, w, solid: [x0, x1] the columns its canvas stands on }, anchored at (x, y); its doorway (the middle column of its
           bottom row) is the door object, and the cell before it is kept clear */
        const tent = (x, y, t, force = false) => {
            const dc = t.w >> 1;
            const foot = [];
            for (let dx = t.solid[0]; dx <= t.solid[1]; dx++) for (const dy of [-1, 0]) if (!(dx === dc && dy === 0)) foot.push([dx, dy]);
            if (!force && (!foot.every(([dx, dy]) => free(x + dx, y + dy)) || !free(x + dc, y) || !free(x + dc, y + 1))) return false;
            put(x, y, t.id, foot, true);
            cells.set(k(x + dc, y), null);
            put(x + dc, y, t.door, [[0, 0]], true);
            solid.add(k(x + dc, y + 1));                      // (the step before the doorway stays open)
            return true;
        };
        tent(mid - (craft.w >> 1), doorRow, craft, true);
        for (let y = 1; y < doorRow - 1; y++) for (let x = mid - (craft.w >> 1); x < mid - (craft.w >> 1) + craft.w; x++) solid.add(k(x, y));   // under its picture
        put(mid - 2, h, 'STANDING_TORCH', [[0, 0]], true);   // two torches outside, flanking the gateway
        put(mid + 1, h, 'STANDING_TORCH', [[0, 0]], true);

        // the soldiers' tents down both sides of the yard, one below another while there is room above the bottom towers
        const tt = spec.tent, tw = tt.w;
        const tents = [];
        for (let y = doorRow + 4; y <= h - 9; y += 6) tents.push([1 - tt.solid[0] + 1, y], [w - 2 - tt.solid[1] - 1, y]);   // (clear of the bottom towers' pictures)
        let pitched = 0;
        for (const [x, y] of tents) if (pitched < spec.tents && tent(x, y, tt)) pitched++;

        // the yard's middle: the campfire, the weapon racks, a chest
        const yard = [];
        for (let y = doorRow + 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) yard.push([rnd(x, y, 7), x, y]);
        yard.sort((a, b) => a[0] - b[0]);
        const away = (x, y, gap) => { for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) if (solid.has(k(x + dx, y + dy)) || path.has(k(x + dx, y + dy))) return false; return true; };
        const scatter = (id, n, foot, gap) => { let placed = 0; for (const [, x, y] of yard) { if (placed >= n) break; if (foot.every(([dx, dy]) => away(x + dx, y + dy, gap)) && put(x, y, id, foot)) placed++; } };
        scatter('CAMPFIRE', 1, [[0, 0]], 2);
        // the war machines: a trebuchet, then ballistas, on open ground with room round them (their pictures rise above their bases: nothing put there)
        const machine = (id, mw, mh, n) => {
            let placed = 0;
            for (const [, x, y] of yard) {
                if (placed >= n) break;
                if (x + mw > w - 2 || y - mh < 1) continue;
                const pic = rect(mw, mh);
                if (!pic.every(([dx, dy]) => away(x + dx, y + dy, 1))) continue;
                if (put(x, y, id, rect(mw, 2))) { for (const [dx, dy] of pic) solid.add(k(x + dx, y + dy)); placed++; }
            }
        };
        machine('FORT_TREBUCHET', 5, 6, spec.trebuchets);
        for (let i = 0; i < spec.ballistas; i++) machine(i % 2 ? 'FORT_BALLISTA_2' : 'FORT_BALLISTA_1', 3, 3, 1);
        scatter('FORT_WEAPON_RACK', spec.racks, rect(2, 1), 1);
        scatter(spec.chest, 1, [[0, 0]], 1);

        // rocks about the yard: loose stones on the sand (picked up, never in the way), and now and then a boulder off by itself
        for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
            if (!free(x, y) || path.has(k(x, y + 1))) continue;
            const roll = rnd(x, y, 8);
            if (roll < spec.boulderChance && away(x, y, 1)) put(x, y, spec.boulders[Math.floor(rnd(x, y, 9) * spec.boulders.length) % spec.boulders.length]);
            else if (roll < spec.boulderChance + spec.rockChance) { const id = spec.rocks[Math.floor(rnd(x, y, 9) * spec.rocks.length) % spec.rocks.length]; cells.set(k(x, y), id); }
        }

        // stores along the inside of the walls (never beside the path)
        const stores = spec.stores;
        const along = [];
        for (let x = 1; x < w - 1; x++) along.push([x, 1]);
        for (let y = 2; y < h - 2; y++) { along.push([1, y]); along.push([w - 2, y]); }
        for (const [x, y] of along) {
            if (!free(x, y) || path.has(k(x, y + 1)) || path.has(k(x - 1, y)) || path.has(k(x + 1, y))) continue;
            if (rnd(x, y, 2) < spec.storeChance) put(x, y, stores[Math.floor(rnd(x, y, 3) * stores.length) % stores.length]);
        }

        // the watch: legionaries on open ground in the yard, away from the walls and from one another
        const open = [];
        for (let y = doorRow + 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (free(x, y) && !path.has(k(x, y))) open.push([rnd(x, y, 4), x, y]);
        open.sort((a, b) => a[0] - b[0]);
        const posted = [];
        for (const [, x, y] of open) {
            if (posted.length >= spec.patrols) break;
            if (!away(x, y, 1)) continue;
            if (posted.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < 6)) continue;   // each on a post of his own
            if (put(x, y, spec.patrol)) posted.push([x, y]);
        }

        // outside: open sand before the gate (nothing grows there), and spike walls on all four sides: two before the gate either side of the
        // path and two further out, two beyond the north wall, two off each side
        for (let y = h + 2; y <= h + 5; y++) for (let x = mid - 9; x <= mid + 8; x++) if (!cells.has(k(x, y))) cells.set(k(x, y), null);
        const B = spec.barricades, run = spec.barricadeRun;
        /* a spike wall: `n` segments (2 cells each) end to end from (x, y), each put down where its ground is free */
        const spikeWall = (x, y, n) => {
            for (let i = 0; i < n; i++) {
                const sx = x + 2 * i, id = B[Math.floor(rnd(sx, y, 6) * B.length) % B.length];
                if (put(sx, y, id, rect(2, 1)) && !cells.has(k(sx + 1, y))) cells.set(k(sx + 1, y), null);
            }
        };
        // before the gate, a run either side of the path, and two more further out; two beyond the north wall; one off each side
        const runs = [[mid - 2 - 2 * run, h + 2, run], [mid + 2, h + 2, run], [mid - 6 - 3 * run, h + 5, run], [mid + 5 + run, h + 5, run],
            [mid - 3 - 2 * run, -4, run], [mid + 3, -4, run], [-7, (h >> 1) - 1, 2], [w + 3, (h >> 1) - 1, 2]];
        for (const [x, y, n] of runs) if (rnd(x, y, 5) <= spec.barricadeChance) spikeWall(x, y, n);
        return { cells, path, box };
    }

    /* The fort written into the world: the checked box claims every cell (null where nothing stands, so no cactus grows in the yard); outside it a
       cell is only written while it is free, on the fort's level and no cliff (so a barricade never stands on a ledge, nor over a road). */
    _buildFort(c0, r0, w, h, spec, biomeId) {
        console.log(`[WorldManager] Building a ${w} x ${h} desert fort at ${c0}, ${r0}`);
        const { cells, path, box } = this._fortLayout(c0, r0, w, h, spec);
        const changes = gameState.world.changes;
        const elev = this.getElevation(c0, r0);
        const inBox = (x, y) => x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
        const ground = (x, y) => {
            const c = c0 + x, r = r0 + y;
            return changes[this._s(c, r)] === undefined && this.getElevation(c, r) === elev && !this.isBlockedByFace(c, r) && !this.isCliffFace(c, r)
                && this.getBiomeAt(c, r).id === biomeId;
        };
        /* an object outside the box is only put down when every cell it stands on is good ground */
        const def = (id) => id && MAP_OBJECTS_DEFINITIONS[id];
        const footOk = (x, y, id) => {
            const hb = def(id).hitbox || { xOffset: 0, yOffset: 0, w: 1, h: 1 };
            for (let dy = hb.yOffset; dy < hb.yOffset + hb.h; dy++) for (let dx = hb.xOffset; dx < hb.xOffset + hb.w; dx++) if (!ground(x + dx, y + dy)) return false;
            return true;
        };
        const writes = [];
        for (const [key, id] of cells) {
            const [x, y] = key.split(',').map(Number);
            if (!inBox(x, y) && (!ground(x, y) || (id && !footOk(x, y, id)))) continue;
            writes.push([x, y, id]);
        }
        for (const [x, y, id] of writes) {
            const c = c0 + x, r = r0 + y, key = this._s(c, r);
            if (this.objects.has(key)) this.modifyWorld(c, r, null);
            changes[key] = id;
            if (id) this._placeObject(c, r, id);
        }
        // the path: dirt (on a cliff level a dirt tile would be a pit, so there it is only drawn as dirt, as a village's paths are)
        let paths = false;
        for (const key of path) {
            const [x, y] = key.split(',').map(Number);
            const c = c0 + x, r = r0 + y, cell = this._s(c, r);
            if (!inBox(x, y) && changes[cell] !== null) continue;   // outside the box: only where it was claimed just now
            if (isPlateau(this.getTileAt(c, r))) { gameState.world.levelPaths[cell] = 1; paths = true; continue; }
            gameState.world.terrainOverrides[cell] = 1;
            this.terrain.invalidateTile(cell);
        }
        if (paths) this.terrain.overrideVersion = (this.terrain.overrideVersion || 0) + 1;
    }
}
