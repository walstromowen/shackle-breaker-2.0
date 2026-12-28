// shared/world/fortPlanner.js
//
// The desert fort (structures.js DESERT_FORT): how the chunk's roll becomes a wooden fort on the sand. A ring of log palisade with a watchtower over
// each corner, inside it, and the gate in the middle of its south wall; inside, the crafting tent at the head of the yard (the desert's workshop: the Hooded
// Stranger's home in act 2, InteriorFactory.workshopResident), the soldiers' tents down both sides (each a small room inside: TENT_INTERIOR), a
// campfire, weapon racks, stores along the walls, a chest, legionaries on watch and dead ones lying in the yard; outside, spike walls on all four sides. Like the village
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
import { STRUCTURES } from './structures.js';

const N = 1, E = 2, S = 4, W_ = 8;
const k = (x, y) => `${x},${y}`;

/* The fort's outline in its w x h box: a Set of the cells inside or on its wall. A plain rectangle, or (spec.irregular) the rectangle with a
   rectangular notch cut from some of its corners: an L, a T, a stepped shape. A notch never reaches the middle of the north or south wall, where
   the crafting tent and the gate stand, and leaves at least half the box's width and height whole. `rnd(x, y, salt)` gives 0..1. */
export function fortShape(w, h, spec, rnd) {
    const inside = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) inside.add(k(x, y));
    if (!spec.irregular) return inside;
    const mid = w >> 1, keep = Math.max((spec.craftTent.w >> 1) + 2, 5) + (spec.irregular.keep || 0);   // the middle columns stay whole, north and south
    const maxW = Math.max(0, mid - keep - 1), maxH = Math.floor(h / 3);
    const corners = [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]];
    let cut = 0;
    corners.forEach(([cx, cy, sx, sy], i) => {
        if (rnd(i, 0, 31) >= spec.irregular.chance && !(i === 3 && cut === 0)) return;   // (at least one notch)
        const nw = Math.min(maxW, spec.irregular.min + Math.floor(rnd(i, 1, 32) * (maxW - spec.irregular.min + 1)));
        const nh = Math.min(maxH, spec.irregular.min + Math.floor(rnd(i, 2, 33) * (maxH - spec.irregular.min + 1)));
        if (nw < spec.irregular.min || nh < spec.irregular.min) return;
        for (let dy = 0; dy < nh; dy++) for (let dx = 0; dx < nw; dx++) inside.delete(k(cx + sx * dx, cy + sy * dy));
        cut++;
    });
    return inside;
}

export class FortPlanner {
    /* The chunk's fort, in steps: the first size of `spec.sizes` (largest first) that finds flat, free ground with its wall's corner in the chunk.
       The whole of it is checked (_isStructureFootprintValid): the ring, and a free row and column or two round
       them, and no other fort within `spec.spacing` cells of that. What lies further out (the barricades, the path onto the sand) is put down only
       where the ground allows. */
    *_planFortSteps(cx, cy, spec, biomeId, warm) {
        const C = this.CHUNK_SIZE;
        const x0 = cx * C, y0 = cy * C;
        let tried = 0;
        const place = this.terrain.land && this.terrain.land.structureIn(cx, cy, C);
        if (place) {   // (in the middle of its place, or as near it as there is room)
            const near = [];
            for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) near.push([dx, dy]);
            near.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
            for (const [w, h] of spec.sizes) for (const [dx, dy] of near) {
                const c = place.x - (w >> 1) + dx, r = place.y - (h >> 1) + dy;
                if (this._isStructureFootprintValid(c - 2, r - 1, w + 4, h + 3, biomeId) && !this._fortNear(c - 2, r - 1, w + 4, h + 3, spec.spacing)) return this._buildFort(c, r, w, h, spec, biomeId);
                if (warm && ++tried % 16 === 0) yield;
            }
            return;
        }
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
                if (id && (id.startsWith('FORT_') || id.startsWith('OUTPOST_'))) return true;
            }
        }
        return false;
    }

    _fortShape(w, h, spec, rnd) { return fortShape(w, h, spec, rnd); }

    /** The fort's objects and path, by cell relative to the wall's top-left corner: { cells: Map 'x,y' -> id | null, path: Set 'x,y', box }.
     *  `box` is the checked ground ({ x, y, w, h }); cells outside it are only claimed where free. Read by _buildFort (and the tests). */
    _fortLayout(c0, r0, w, h, spec, plan = null) {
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
        const T = spec.tower;                                 // the towers: { w } of their solid feet (two rows deep)
        const P = spec.pieces;                                // the objects it is built of (the wall's frames, the gate, the towers, ...)
        // the outline: the cells inside it, and its wall (the cells inside with any neighbour outside); nothing else stands on the wall or outside
        // the outline but what is put there on purpose
        // (an outpost's `plan` (outpostSites.planOutpost): its outline, and walls raised in the terrain three cells deep, its towers and gatehouse
        // over them; nothing of the wall is put down here, only kept clear: the walls, the row under a wall's face, what the towers' and the
        // gatehouse's pictures rise over, and the yard before each stone flight up onto the walls)
        const shape = plan ? plan.shape : this._fortShape(w, h, spec, rnd);
        const ins = (x, y) => shape.has(k(x, y));
        const isWall = plan ? (x, y) => plan.isWall(x, y) || plan.towerAt.has(k(x, y))
            : (x, y) => ins(x, y) && [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].some(([dx, dy]) => !ins(x + dx, y + dy));
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!ins(x, y) || isWall(x, y)) solid.add(k(x, y));
        if (plan) {
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isWall(x, y - 1) && !isWall(x, y)) solid.add(k(x, y));   // a wall's face
            for (const t of plan.towers) for (let y = t.row - 3; y < t.row + 4; y++) for (let x = t.col; x < t.col + 3; x++) solid.add(k(x, y));
            for (let y = plan.gate.row - 6; y <= plan.gate.row; y++) for (let x = plan.gate.col; x < plan.gate.col + plan.gate.w; x++) solid.add(k(x, y));
            for (const st of plan.stairs) for (let y = st.oy + 1; y <= st.oy + 4; y++) for (let x = st.ox - 1; x <= st.ox + 2; x++) solid.add(k(x, y));
        }

        // the crafting tent at the head of the yard, its doorway on the path; the dirt path runs from there down through the gate and out onto the sand
        const craft = spec.craftTent;
        const doorRow = plan ? plan.craftDoor : craft.h;      // its bottom row (its picture fills the rows above, from row 1: in an outpost, under the wall's face)
        for (let y = doorRow + 1; y <= h + 2; y++) for (const x of [mid - 1, mid]) { path.add(k(x, y)); if (!cells.has(k(x, y))) cells.set(k(x, y), null); }
        if (plan) for (const key of plan.pathSet) { path.add(key); if (!cells.has(key)) cells.set(key, null); }

        // the wall: every wall cell but the gate's six, the gate counting as wall for the way a piece meets its neighbours (so the wall runs on into
        // it); its corners, outer and inner, are the wall's own corner posts.
        const gate = new Set([0, 1, 2, 3, 4, 5].map((i) => k(gx + i, h - 1)));
        const ring = [];
        if (!plan) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isWall(x, y)) ring.push([x, y]);
        const joins = new Set(ring.map(([x, y]) => k(x, y)));
        const wall = ring.filter(([x, y]) => !gate.has(k(x, y)));
        for (const [x, y] of wall) {
            const j = (a, b) => joins.has(k(a, b));
            const conn = (j(x, y - 1) ? N : 0) | (j(x + 1, y) ? E : 0) | (j(x, y + 1) ? S : 0) | (j(x - 1, y) ? W_ : 0);
            put(x, y, `${P.wall}${conn + (rnd(x, y, 1) < 0.5 ? 16 : 0)}`, [[0, 0]], true);
        }
        if (!plan) put(gx, h - 1, P.gate, [[0, 0], [1, 0], [4, 0], [5, 0]], true);
        // the towers: one inside each outer corner of the outline, clear of the wall (where there is room for one)
        const towers = [];
        for (const [x, y] of ring) {
            const out = (dx, dy) => !ins(x + dx, y + dy);
            if (out(0, -1) && out(-1, 0) && !out(1, 0) && !out(0, 1)) towers.push([x + 1, y + 2]);                 // north-west
            else if (out(0, -1) && out(1, 0) && !out(-1, 0) && !out(0, 1)) towers.push([x - T.w, y + 2]);         // north-east
            else if (out(0, 1) && out(-1, 0) && !out(1, 0) && !out(0, -1)) towers.push([x + 1, y - 1]);           // south-west
            else if (out(0, 1) && out(1, 0) && !out(-1, 0) && !out(0, -1)) towers.push([x - T.w, y - 1]);         // south-east
        }
        for (const [tx, ty] of towers) {
            const foot = rect(T.w, 2);
            if (!foot.every(([dx, dy]) => ins(tx + dx, ty + dy) && !isWall(tx + dx, ty + dy) && !solid.has(k(tx + dx, ty + dy)))) continue;
            put(tx, ty, P.tower, foot, true);
            for (const [dx, dy] of rect(T.w, MAP_OBJECTS_DEFINITIONS[P.tower].height)) solid.add(k(tx + dx, ty + dy));   // (nothing under its picture)
        }

        /* a tent: `t` = { id, door, w, solid: [x0, x1] the columns its canvas stands on }, anchored at (x, y); its doorway (the middle column of its
           bottom row) is the door object, and the cell before it is kept clear */
        const tent = (x, y, t, force = false) => {
            const dc = t.w >> 1;
            const foot = [];
            for (let dx = t.solid[0]; dx <= t.solid[1]; dx++) for (const dy of [-1, 0]) if (!(dx === dc && dy === 0)) foot.push([dx, dy]);
            if (!force && (!foot.every(([dx, dy]) => free(x + dx, y + dy)) || !free(x + dc, y) || !free(x + dc, y + 1))) return false;
            if (plan && !force && !rect(t.w, t.h).every(([dx, dy]) => ins(x + dx, y + dy) && !isWall(x + dx, y + dy) && !isWall(x + dx, y + dy - 1))) return false;   // (its picture clear of the walls)
            put(x, y, t.id, foot, true);
            cells.set(k(x + dc, y), null);
            put(x + dc, y, t.door, [[0, 0]], true);
            solid.add(k(x + dc, y + 1));                      // (the step before the doorway stays open)
            if (plan) for (let dx = -1; dx <= t.w; dx++) solid.add(k(x + dx, y + 1));   // (in an outpost the whole row before it: a way along to the yard)
            return true;
        };
        tent(mid - (craft.w >> 1), doorRow, craft, true);
        for (let y = 1; y < doorRow - 1; y++) for (let x = mid - (craft.w >> 1); x < mid - (craft.w >> 1) + craft.w; x++) solid.add(k(x, y));   // under its picture
        if (!plan) {   // two torches outside, flanking the gateway
            put(mid - 2, h, P.torch, [[0, 0]], true);
            put(mid + 1, h, P.torch, [[0, 0]], true);
        }

        // the soldiers' tents down both sides of the yard, one below another while there is room above the bottom towers
        const tt = spec.tent, tw = tt.w;
        // (clear of the bottom towers' pictures; along each row from the side wall inwards, so a notch in the outline only moves a tent along)
        let pitched = 0;
        if (!plan) for (let y = doorRow + 4; y <= h - 9 && pitched < spec.tents; y += 6) {
            for (let x = 2 - tt.solid[0]; x < mid - tt.w - 1 && pitched < spec.tents; x++) if (tent(x, y, tt)) { pitched++; break; }
            for (let x = w - 3 - tt.solid[1]; x > mid + 1 && pitched < spec.tents; x--) if (tent(x, y, tt)) { pitched++; break; }
        }
        else {   // (an outpost's yard: any row with room, each side's tents a tent's height apart)
            const last = [-99, -99];
            for (let y = doorRow + 3; y <= h - 6 && pitched < spec.tents; y++) {
                if (y - last[0] > tt.h) for (let x = 1; x < mid - tt.w - 1 && pitched < spec.tents; x++) if (tent(x, y, tt)) { pitched++; last[0] = y; break; }
                if (y - last[1] > tt.h) for (let x = w - 1 - tt.w; x > mid + 1 && pitched < spec.tents; x--) if (tent(x, y, tt)) { pitched++; last[1] = y; break; }
            }
        }

        // the yard's middle: the campfire, the weapon racks, a chest
        const yard = [];
        for (let y = doorRow + 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) yard.push([rnd(x, y, 7), x, y]);
        yard.sort((a, b) => a[0] - b[0]);
        const away = (x, y, gap) => { for (let dy = -gap; dy <= gap; dy++) for (let dx = -gap; dx <= gap; dx++) if (solid.has(k(x + dx, y + dy)) || path.has(k(x + dx, y + dy))) return false; return true; };
        const scatter = (id, n, foot, gap) => { let placed = 0; for (const [, x, y] of yard) { if (placed >= n) break; if (foot.every(([dx, dy]) => away(x + dx, y + dy, gap)) && put(x, y, id, foot)) placed++; } };
        if (!plan) scatter('CAMPFIRE', 1, [[0, 0]], 2);
        else {   // an outpost's yard: the horde's war banners and standing torches about it
            scatter(P.torch, spec.torches, rect(1, 1), 1);
            scatter(P.banner, spec.banners, rect(2, 1), 1);
        }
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
        machine(P.trebuchet, MAP_OBJECTS_DEFINITIONS[P.trebuchet].width, MAP_OBJECTS_DEFINITIONS[P.trebuchet].height, spec.trebuchets);
        /* the ballistas: near a wall, each aimed out over the wall nearest it (its picture by the way it points: P.ballista[N/S/E/W]) */
        const toWall = (x, y, dx, dy) => { let d = 0; while (d < 40 && ins(x, y) && !isWall(x, y)) { x += dx; y += dy; d++; } return d; };
        let shot = 0;
        for (const [, x, y] of yard) {
            if (shot >= spec.ballistas) break;
            const bw = MAP_OBJECTS_DEFINITIONS[P.ballista.N[0]].width;   // (4 x 4 in the desert, 3 x 3 in an outpost)
            const cx = x + (bw >> 1), cy = y - 1;
            const dists = [['N', toWall(cx, cy, 0, -1)], ['S', toWall(cx, cy, 0, 1)], ['E', toWall(cx, cy, 1, 0)], ['W', toWall(cx, cy, -1, 0)]].sort((a, b) => a[1] - b[1]);
            if (dists[0][1] > 5) continue;                    // (only near a wall)
            const pick = P.ballista[dists[0][0]], id = pick[Math.floor(rnd(x, y, 12) * pick.length) % pick.length];
            if (x + bw > w - 2 || y - bw < 1) continue;
            const pic = rect(bw, bw);
            if (!pic.every(([dx, dy]) => away(x + dx, y + dy, 1))) continue;
            if (put(x, y, id, rect(bw, 2))) { for (const [dx, dy] of pic) solid.add(k(x + dx, y + dy)); shot++; }
        }
        scatter(P.rack, spec.racks, rect(2, 1), 1);
        scatter(spec.chest, 1, [[0, 0]], 1);
        // a desert fort: the dead of the fight that emptied it, legionaries lying in the yard (FALLEN_SOLDIER_1 .. 15, 2 x 2, solid; a walkable
        // cell kept round each, off the path)
        if (!plan) {
            const want = 3 + Math.floor(rnd(0, 0, 21) * 3);   // 3 to 5
            const foot = rect(2, 2);
            // with room round them first; in a crowded yard, beside other things too, but never on or beside the path
            const roomy = (x, y) => foot.every(([dx, dy]) => away(x + dx, y + dy, 1));
            const offPath = (x, y) => foot.every(([dx, dy]) => free(x + dx, y + dy) && [[0, -1], [1, 0], [0, 1], [-1, 0]].every(([ex, ey]) => !path.has(k(x + dx + ex, y + dy + ey))));
            let laid = 0;
            for (const fits of [roomy, offPath]) for (const [, x, y] of yard) {
                if (laid >= want) break;
                if (fits(x, y) && put(x, y, `FALLEN_SOLDIER_${1 + Math.floor(rnd(x, y, 22) * 15) % 15}`, foot)) laid++;
            }
        }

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
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (ins(x, y) && !isWall(x, y) && [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => isWall(x + dx, y + dy))) along.push([x, y]);
        for (const [x, y] of along) {
            if (!free(x, y) || path.has(k(x, y + 1)) || path.has(k(x - 1, y)) || path.has(k(x + 1, y))) continue;
            if (rnd(x, y, 2) < spec.storeChance) put(x, y, stores[Math.floor(rnd(x, y, 3) * stores.length) % stores.length]);
        }

        // the watch: on open ground in the yard, away from the walls and from one another (an outpost's garrison by turns of its kinds)
        const open = [];
        for (let y = doorRow + 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (free(x, y) && !path.has(k(x, y))) open.push([rnd(x, y, 4), x, y]);
        open.sort((a, b) => a[0] - b[0]);
        const posted = [];
        const kinds = spec.patrolKinds || [spec.patrol];
        for (const [, x, y] of open) {
            if (posted.length >= spec.patrols) break;
            if (!away(x, y, 1)) continue;
            if (posted.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < 6)) continue;   // each on a post of his own
            if (put(x, y, kinds[posted.length % kinds.length])) posted.push([x, y]);
        }
        // an outpost's sentries: frozen warriors walking the wall-walk, on its inner edge (the cells of the wall beside the yard), clear of the
        // towers, the gatehouse and the flights, and far apart
        if (plan && spec.sentries) {
            const onWalk = [];
            const nearAny = (x, y) => plan.towers.some((t) => x >= t.col - 2 && x < t.col + 5 && y >= t.row - 2 && y < t.row + 5)
                || plan.stairs.some((st) => Math.abs(st.ox - x) < 5 && Math.abs(st.oy - y) < 5)
                || (Math.abs(x - mid) < 6 && y >= h - 6);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                if (!plan.isWall(x, y) || plan.towerAt.has(k(x, y)) || nearAny(x, y)) continue;
                if (![[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => ins(x + dx, y + dy) && !isWall(x + dx, y + dy))) continue;
                onWalk.push([rnd(x, y, 14), x, y]);
            }
            onWalk.sort((a, b) => a[0] - b[0]);
            const watch = [];
            for (const [, x, y] of onWalk) {
                if (watch.length >= spec.sentries) break;
                if (watch.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < 16)) continue;
                cells.set(k(x, y), 'FROSTBITTEN_WARRIOR_PATROL');
                watch.push([x, y]);
            }
        }

        // outside: open sand before the gate (nothing grows there), and spike walls on all four sides: two before the gate either side of the
        // path and two further out, two beyond the north wall, two off each side
        for (let y = h + 2; y <= h + 5 + (plan ? 3 : 0); y++) for (let x = mid - 9; x <= mid + 8; x++) if (!cells.has(k(x, y))) cells.set(k(x, y), null);
        const B = spec.barricades, run = spec.barricadeRun;
        /* a spike wall: `n` segments (2 cells each) end to end from (x, y), each put down where its ground is free */
        const spikeWall = (x, y, n) => {
            for (let i = 0; i < n; i++) {
                const sx = x + 2 * i, id = B[Math.floor(rnd(sx, y, 6) * B.length) % B.length];
                if (put(sx, y, id, rect(2, 1)) && !cells.has(k(sx + 1, y))) cells.set(k(sx + 1, y), null);
            }
        };
        // before the gate, a run either side of the path, and two more further out; two beyond the north wall; one off each side
        const sy = plan ? 3 : 0;   // (an outpost's gatehouse stands over its wall's face: its spike walls further out)
        const runs = [[mid - 2 - 2 * run - sy, h + 2 + sy, run], [mid + 2 + sy, h + 2 + sy, run], [mid - 6 - 3 * run, h + 5 + sy, run], [mid + 5 + run, h + 5 + sy, run],
            [mid - 3 - 2 * run, -4, run], [mid + 3, -4, run], [-7, (h >> 1) - 1, 2], [w + 3, (h >> 1) - 1, 2]];
        for (const [x, y, n] of runs) if (rnd(x, y, 5) <= spec.barricadeChance) spikeWall(x, y, n);
        // an outpost: the Skirmish in the snow before its gate, beyond the spike walls (an Alterian legion's assault on it: skirmish.js)
        if (plan && spec.skirmish) put(mid - 2, h + 11, spec.skirmish, rect(5, 1));
        return { cells, path, box, shape };
    }

    /* A Panzerian outpost (outpostSites.js) written into the world's changes, once (StructureSpawner._buildCastle): what stands in its yard and
       round it (the layout in its outpost mode, every cell of it inside the outpost's box: that ground is all flat), then its towers and gatehouse.
       Its walls, its stone flights and its cobbled way are the terrain's. Anything else already written in its box (a snowy fort's tents and
       stores, from a world saved before the forts became outposts) is cleared. */
    _buildOutpostSite(site) {
        const outposts = this.terrain.castles.outposts, d = outposts._data(site), spec = STRUCTURES.PANZERIAN_OUTPOST;
        console.log(`[WorldManager] Building a ${d.plan.w} x ${d.plan.h} ${spec.name} at ${d.ox}, ${d.oy}`);
        const { cells } = this._fortLayout(d.ox, d.oy, d.plan.w, d.plan.h, spec, d.plan);
        const changes = gameState.world.changes;
        const write = (c, r, id) => {
            const key = this._s(c, r);
            if (this.objects.has(key)) this._writeGenerated(c, r, null);
            changes[key] = id;
            if (id) this._placeObject(c, r, id);
        };
        const writes = new Map();
        for (const [key, id] of cells) {
            const [x, y] = key.split(',').map(Number);
            const c = d.ox + x, r = d.oy + y;
            if (outposts.siteAt(c, r) !== site || (id && !MAP_OBJECTS_DEFINITIONS[id])) continue;
            writes.set(c + ',' + r, id);
        }
        const B = 64;   // (the outpost's box: OUTPOST_SITES.BOX)
        for (let r = site.by; r < site.by + B; r++) for (let c = site.bx; c < site.bx + B; c++) {
            const key = c + ',' + r;
            if (!writes.has(key) && changes[this._s(c, r)]) writes.set(key, null);
        }
        for (const [key, id] of writes) { const [c, r] = key.split(',').map(Number); write(c, r, id); }
        for (const o of outposts.objects(site)) if (MAP_OBJECTS_DEFINITIONS[o.id]) write(o.col, o.row, o.id);
    }

    /* The fort written into the world: the checked box claims every cell (null where nothing stands, so no cactus grows in the yard); outside it a
       cell is only written while it is free, on the fort's level and no cliff (so a barricade never stands on a ledge, nor over a road). */
    _buildFort(c0, r0, w, h, spec, biomeId) {
        console.log(`[WorldManager] Building a ${w} x ${h} ${spec.name || 'desert fort'} at ${c0}, ${r0}`);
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
            if (this.objects.has(key)) this._writeGenerated(c, r, null);
            changes[key] = id;
            if (id) this._placeObject(c, r, id);
        }
        // the path: dirt (on a cliff level a dirt tile would be a pit, so there it is only drawn as dirt, as a village's paths are)
        for (const key of path) {
            const [x, y] = key.split(',').map(Number);
            const c = c0 + x, r = r0 + y, cell = this._s(c, r);
            if (!inBox(x, y) && changes[cell] !== null) continue;   // outside the box: only where it was claimed just now
            if (isPlateau(this.getTileAt(c, r))) { gameState.world.levelPaths[cell] = 1; this.terrain.touch(c, r); continue; }
            gameState.world.terrainOverrides[cell] = 1;
            this.terrain.invalidateTile(cell);
        }
    }
}
