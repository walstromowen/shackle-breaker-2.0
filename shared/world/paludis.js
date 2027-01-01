/* VICUS PALUDIS - the walled town in the Marionette Forest that Darius the Groveler governs, and the hooded man's camp in the wood south of it.

   There is one in a world, and only once the story calls for it (after the Arc Knight: WorldManager.claimPaludis picks a place of the forest and keeps its middle as
   gameState.world.paludis, "col,row"). Everything else comes from that and the world's seed, the same for every player; nothing is written into the world. The
   world manager and the terrain ask for a cell (paludisPlan().has / levelAt, paludisObjectAt) before they ask the land, and what has been changed there
   since (a patrol killed, a crate emptied: world.changes) comes first, as it does everywhere.

   The town, from the outside in: a strip of open ground with a road round it, where the forest's own paths end; a palisade with its corners cut, towers on
   them, and one gate in the south; a road inside the wall; then nine streets, each with a row of houses shoulder to shoulder along its north side and an
   alley between every two or three of them; and in the middle of it all a square, and the mansion. Every street is three cells deep and its middle row is
   kept clear, and every alley runs from one street to the next, so no door is ever cut off.

   What changes with the story (paludisMode):
     shut     nothing chosen yet: the gate barred, the palisade whole.
     storm    the gate stands open, nobody walks the streets: they are all waiting for you (story/storyAmbush.js paludisWaveDue).
     sneak    the gate barred, a stretch of the palisade down on one side, and the watch on its rounds in the streets (LEGIONARY_PATROL, WATCHMAN_PATROL).
     fallen   Darius is dead: the gate open, the breach open, the streets empty. */
import { gameState } from '../core/gameState.js';
import { hasWorldFlag } from '../story/worldStory.js';

/* the wall's box round the middle cell (0, 0), its corners cut CUT cells deep; the open strip outside it; the gate's width; the mansion's first row, its box */
export const PALUDIS = {
    WALL: { x0: -48, y0: -38, x1: 47, y1: 37 }, CUT: [[9, 6], [7, 8], [8, 6], [10, 7]], STRIP: 6, GATE: 6,
    MANSION: { x: -6, y: 1, w: 12, h: 11, door: 5 }, SQUARE: { x0: -15, y0: 2, x1: 14, y1: 12 },
    CAMP: { x: -36, y: 70, fire: [2, 3], r: 9 },   // the tent's door; its clearing's half width
    PATROLS: 16,
};
const k = (x, y) => x + ',' + y;
const B = PALUDIS.WALL, M = PALUDIS.MANSION, SQ = PALUDIS.SQUARE;
const ROWS = []; for (let y = B.y0 + 7; y <= B.y1 - 4; y += 8) ROWS.push(y);   // the houses' bottom rows; the street is the three rows below

/* a seeded 0..1 generator (mulberry32) */
function makeRng(seed) {
    let h = seed >>> 0;
    const rand = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    rand.int = (a, b) => a + Math.floor(rand() * (b - a + 1));
    rand.pick = (list) => list[Math.floor(rand() * list.length)];
    return rand;
}

/** How things stand in the town: 'shut', 'storm', 'sneak' or 'fallen' (see above). */
export function paludisMode() {
    if (hasWorldFlag('darius_slain')) return 'fallen';
    return hasWorldFlag('paludis_storm') ? 'storm' : hasWorldFlag('paludis_sneak') ? 'sneak' : 'shut';
}

/** Lays the town out round (0, 0): { objects: Map 'x,y' -> id, road: Set, gate, breach, stations, patrols: [[x, y, id, facing]] }. Pure: the seed is all it has. */
export function layPaludis(seed) {
    const rand = makeRng(seed ^ 0x70616c75);
    const objects = new Map(), solid = new Set(), road = new Set(), keep = new Set();   // (keep: ground nothing may be put down on)
    /* ---- the wall ---- */
    const inBox = (x, y) => {
        if (x < B.x0 || x > B.x1 || y < B.y0 || y > B.y1) return false;
        const [nw, ne, se, sw] = PALUDIS.CUT, w = x - B.x0, e = B.x1 - x, n = y - B.y0, s = B.y1 - y;
        return !(w < nw[0] && n < nw[1]) && !(e < ne[0] && n < ne[1]) && !(e < se[0] && s < se[1]) && !(w < sw[0] && s < sw[1]);
    };
    const isWall = (x, y) => inBox(x, y) && !(inBox(x - 1, y) && inBox(x + 1, y) && inBox(x, y - 1) && inBox(x, y + 1) && inBox(x - 1, y - 1) && inBox(x + 1, y - 1) && inBox(x - 1, y + 1) && inBox(x + 1, y + 1));
    const gx = -PALUDIS.GATE / 2, gy = B.y1;
    const inGate = (x, y) => y === gy && x >= gx && x < gx + PALUDIS.GATE;
    // the breach: four rows of the west or the east wall down, level with one of the streets
    const west = rand() < 0.5, by = ROWS[rand.int(5, 6)] + 1, bx = west ? B.x0 : B.x1;
    const breach = { x: bx, y0: by - 1, y1: by + 3, cells: [] };
    const wall = new Map();
    for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) {
        if (!isWall(x, y) || inGate(x, y)) continue;
        const conn = (isWall(x, y - 1) ? 1 : 0) | (isWall(x + 1, y) ? 2 : 0) | (isWall(x, y + 1) ? 4 : 0) | (isWall(x - 1, y) ? 8 : 0);
        wall.set(k(x, y), `FORT_PALISADE_${conn + 16 * rand.int(0, 1)}`); solid.add(k(x, y));
        if (x === bx && y >= breach.y0 && y <= breach.y1) breach.cells.push(k(x, y));
    }
    for (const [key, id] of wall) objects.set(key, id);
    objects.set(k(gx, gy), 'FORT_GATE');
    for (let x = gx; x < gx + PALUDIS.GATE; x++) if (x !== -1 && x !== 0) solid.add(k(x, gy));
    // the towers, just inside the gate's piers and the cut corners
    const put = (x, y, id, w = 1, h = 1) => {
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const c = k(x + dx, y - dy); if (solid.has(c) || keep.has(c) || objects.has(c)) return false; }
        objects.set(k(x, y), id);
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) solid.add(k(x + dx, y - dy));
        return true;
    };

    /* ---- the streets: what is road, and what has to stay open ---- */
    const pave = (x0, y0, x1, y1, clear = false) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inBox(x, y) && !isWall(x, y)) { road.add(k(x, y)); if (clear) keep.add(k(x, y)); } };
    for (const y of ROWS) { pave(B.x0 + 1, y + 1, B.x1 - 1, y + 3); pave(B.x0 + 1, y + 2, B.x1 - 1, y + 2, true); }
    pave(SQ.x0, SQ.y0, SQ.x1, SQ.y1);
    pave(-2, SQ.y1 + 1, 1, B.y1 - 1, true);                                   // the main street, from the gate to the square
    for (let x = -1; x <= 0; x++) for (let y = gy; y <= gy + PALUDIS.STRIP; y++) { road.add(k(x, y)); keep.add(k(x, y)); }
    pave(B.x0 + 1, B.y1 - 2, B.x1 - 1, B.y1 - 1, true);                       // along the inside of the wall
    for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) {
        if (!inBox(x, y) || isWall(x, y)) continue;
        if ([1, 2].some((d) => isWall(x - d, y) || isWall(x + d, y))) { road.add(k(x, y)); keep.add(k(x, y)); }
    }
    for (let y = breach.y0; y <= breach.y1; y++) for (let d = -3; d <= 3; d++) keep.add(k(bx + d, y));

    /* ---- the mansion, and the square before it ---- */
    const around = { x0: M.x - 3, x1: M.x + M.w + 2, y0: M.y - M.h - 1, y1: M.y };
    for (let y = around.y0; y <= around.y1; y++) for (let x = around.x0; x <= around.x1; x++) {
        const edge = x < M.x - 1 || x > M.x + M.w || y < M.y - M.h + 1;
        if (edge) { road.add(k(x, y)); keep.add(k(x, y)); }
    }
    objects.set(k(M.x, M.y), 'PALUDIS_MANSION');
    for (let y = M.y - M.h + 1; y <= M.y; y++) for (let x = M.x; x < M.x + M.w; x++) solid.add(k(x, y));
    objects.set(k(M.x + M.door, M.y), 'PALUDIS_MANSION_DOOR');
    for (let y = SQ.y0; y <= SQ.y1; y++) for (let x = -2; x <= 1; x++) keep.add(k(x, y));          // the way up to its door
    for (let x = SQ.x0; x <= SQ.x1; x++) { keep.add(k(x, SQ.y0)); keep.add(k(x, SQ.y1)); }
    for (const x of [-4, 3]) for (const y of [3, 7, 11]) put(x, y, 'STANDING_TORCH');
    for (const [x, y] of [[-13, 7], [8, 7], [-10, 11], [5, 11]]) put(x, y, 'MARIONETTE_TREE', 5, 2);   // (the hanged)
    put(-8, 5, 'MARKET_WELL', 2, 2);
    put(6, 4, 'MARKET_STALL_2', 3, 2); put(11, 5, 'MARKET_STALL_3', 3, 2); put(-14, 5, 'MARKET_STALL_1', 3, 2);
    for (let n = 0, t = 0; n < 7 && t < 90; t++) if (put(rand.int(SQ.x0, SQ.x1 - 1), rand.int(SQ.y0 + 2, SQ.y1 - 1), `FALLEN_SOLDIER_${rand.int(1, 15)}`, 2, 2)) n++;

    /* ---- the houses, row by row ---- */
    const homes = [], corners = [];
    const clear = (x, y, w, h) => { for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const c = k(x + dx, y - dy); if (!inBox(x + dx, y - dy) || solid.has(c) || keep.has(c) || road.has(c)) return false; } return true; };
    for (const y of ROWS) {
        let x = B.x0 + 3, run = rand.int(2, 3);
        while (x < B.x1 - 6) {
            const big = rand() < 0.16, w = big ? 7 : 5, h = big ? 6 : 5;
            if (!clear(x, y, w, big ? 5 : h)) { x++; run = rand.int(2, 3); continue; }
            const id = big ? 'CRAFTING_HOUSE' : rand.pick(['ABANDONED_HOUSE_1', 'ABANDONED_HOUSE_1', 'ABANDONED_STONE_HOUSE', 'ABANDONED_HOUSE_1_LEFT', 'ABANDONED_HOUSE_1_RIGHT']);
            objects.set(k(x, y), id);
            for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < w; dx++) solid.add(k(x + dx, y - dy));
            const front = !/_(LEFT|RIGHT)$/.test(id);
            if (front) homes.push({ x: x + 2, y, big });
            x += w;
            if (--run <= 0) {   // an alley through to the next street
                corners.push([x, y + 1]);
                for (let yy = y - 4; yy <= y; yy++) for (let xx = x; xx < x + 2; xx++) if (!solid.has(k(xx, yy)) && inBox(xx, yy)) { road.add(k(xx, yy)); keep.add(k(xx, yy)); }
                x += 2; run = rand.int(2, 3);
            }
        }
    }
    // the doors: most are barred; one house in six or so can be gone into (never the big ones: a workshop is the hooded man's)
    let open = 0;
    homes.forEach((h, i) => { const way = !h.big && (i * 5 + 2) % 6 === 0 && open < 14; if (way) open++; objects.set(k(h.x, h.y), way ? 'HOUSE_DOOR_WOODEN' : h.big ? 'PALUDIS_BIG_DOOR_BARRED' : 'PALUDIS_DOOR_BARRED'); keep.add(k(h.x, h.y + 1)); });

    /* ---- what lies about: torches at the alleys' mouths, stores against the walls of the houses, the dead in the streets ---- */
    corners.forEach(([x, y], i) => { if (i % 2 === 0) put(x - 1, y, 'STANDING_TORCH'); });
    /* one of the dead (2 x 2) across the lower two rows of a street: the row above is left open past him instead */
    const body = (x, y) => {
        const past = [-1, 0, 1, 2].map((d) => k(x + d, y - 2)), feet = [k(x, y - 1), k(x + 1, y - 1)];
        if (past.some((c) => solid.has(c)) || feet.some((c) => solid.has(c)) || [k(x - 1, y - 1), k(x + 2, y - 1)].some((c) => solid.has(c)) || Math.abs(x) < 5) return;
        feet.forEach((c) => keep.delete(c));
        if (put(x, y, `FALLEN_SOLDIER_${rand.int(1, 15)}`, 2, 2)) past.forEach((c) => keep.add(c));
        else feet.forEach((c) => keep.add(c));
    };
    for (const y of ROWS) for (let x = B.x0 + 4; x < B.x1 - 4; x++) {
        const under = solid.has(k(x, y)), roll = rand();
        if (under && roll < 0.1) put(x, y + 1, rand.pick(['BARREL', 'CRATE', 'CRATE_SACK', 'SACKS', 'RUINED_BARREL', 'ANCIENT_BARREL']));
        else if (under && roll < 0.125) put(x, y + 1, `WHEELBARROW_${rand.int(1, 3)}`, 2, 1);
        else if (roll > 0.975) put(x, y + 3, 'BONE_PILE');
        else if (road.has(k(x, y + 4)) || road.has(k(x + 1, y + 4))) continue;   // (never before an alley)
        else if (roll > 0.962) put(x, y + 3, 'FORT_BARRICADE_' + rand.int(1, 2), 2, 1);
        else if (roll > 0.93) body(x, y + 3);
    }

    /* ---- outside: the towers' feet, spikes before the gate, the road round the wall ---- */
    const S = PALUDIS.STRIP;
    for (const x of [gx - 6, gx + PALUDIS.GATE + 1]) put(x, gy + 2, 'FORT_TOWER', 5, 2);
    for (const [x, y] of [[-14, 4], [-9, 5], [7, 5], [12, 4]]) for (let i = 0; i < 2; i++) put(x + 2 * i, gy + y, 'FORT_BARRICADE_' + rand.int(1, 2), 2, 1);
    for (const x of [-4, 3]) put(x, gy + 2, 'STANDING_TORCH');
    for (let y = B.y0 - S; y <= B.y1 + S; y++) for (let x = B.x0 - S; x <= B.x1 + S; x++) {
        if (inBox(x, y) || solid.has(k(x, y))) continue;
        const far = x < B.x0 - 2 || x > B.x1 + 2 || y < B.y0 - 2 || y > B.y1 + 3;
        if (far && x >= B.x0 - 4 && x <= B.x1 + 4 && y >= B.y0 - 4 && y <= B.y1 + 5) road.add(k(x, y));
    }

    /* ---- the camp, and the trail from it to the road ---- */
    const C = PALUDIS.CAMP, ground = new Set();
    for (let y = C.y - 8; y <= C.y + 7; y++) for (let x = C.x - C.r - 1; x <= C.x + C.r + 1; x++) if (((x - C.x) / (C.r + 1.2)) ** 2 + ((y - C.y + 0.5) / 8.2) ** 2 <= 1) ground.add(k(x, y));
    for (let y = B.y1 + 4; y <= C.y + 2; y++) {
        const t = (y - B.y1 - 4) / (C.y - 2 - B.y1), x = Math.round(C.x + 12 + (1 - t) * 14 + 3 * Math.sin(y * 0.33));
        for (let d = -2; d <= 2; d++) { ground.add(k(x + d, y)); if (Math.abs(d) < 2 && d < 1) road.add(k(x + d, y)); }
    }
    for (let x = C.x; x <= C.x + 15; x++) for (let y = C.y + 1; y <= C.y + 2; y++) { ground.add(k(x, y)); road.add(k(x, y)); keep.add(k(x, y)); }
    objects.set(k(C.x - 3, C.y), 'FORT_CRAFT_TENT');
    for (let y = C.y - 1; y <= C.y; y++) for (let x = C.x - 3; x <= C.x + 3; x++) solid.add(k(x, y));
    objects.set(k(C.x, C.y), 'FORT_CRAFT_TENT_DOOR');
    put(C.x + C.fire[0], C.y + C.fire[1], 'CAMPFIRE');
    put(C.x - 1, C.y + 4, 'TREE_STUMP'); put(C.x + 4, C.y + 4, 'TREE_STUMP');
    put(C.x + 5, C.y, 'CRATE'); put(C.x + 6, C.y, 'BARREL'); put(C.x - 5, C.y + 1, 'SACKS'); put(C.x - 6, C.y + 2, 'FORT_WEAPON_RACK', 2, 1);

    /* ---- the watch (sneaking in): on the streets' middle rows, each in a chunk of his own, far from the breach and off the mansion's steps ---- */
    const posts = [];
    for (const y of ROWS) for (let x = B.x0 + 5; x <= B.x1 - 5; x++) if (!solid.has(k(x, y + 2)) && inBox(x, y + 2) && Math.abs(x - bx) + Math.abs(y + 2 - by) > 15 && !(Math.abs(x) < 8 && y + 2 > 0 && y + 2 < 8)) posts.push([rand(), x, y + 2]);
    posts.sort((a, b) => a[0] - b[0]);
    const patrols = [];
    for (const [, x, y] of posts) {
        if (patrols.length >= PALUDIS.PATROLS) break;
        if (patrols.every(([px, py]) => Math.abs(px - x) + Math.abs(py - y) >= 17)) patrols.push([x, y, patrols.length % 2 ? 'WATCHMAN_PATROL' : 'LEGIONARY_PATROL']);
    }
    return { objects, road, ground, solid, isWall, inBox, breach, patrols, gate: [gx, gy], camp: [C.x, C.y] };
}

/* ---- in the world ---- */
let made = { key: null, plan: null };
/** The town of the world being played, or null where there is none: { c, r (its middle), box: [x0, y0, x1, y1], has(c, r), levelAt(c, r), ... }. */
export function paludisPlan() {
    const w = gameState.world, at = w && w.paludis;
    if (!at) return null;
    if (made.key !== at || made.seed !== gameState.seed) {
        const [c, r] = String(at).split(',').map(Number);
        if (!Number.isFinite(c) || !Number.isFinite(r)) return null;
        made = { key: at, seed: gameState.seed, plan: townAt(c, r, gameState.seed || 0) };
    }
    return made.plan;
}
function townAt(c, r, seed) {
    const T = layPaludis((seed ^ Math.imul(c, 73856093) ^ Math.imul(r, 19349663)) >>> 0), S = PALUDIS.STRIP;
    const box = [B.x0 - S, B.y0 - S, B.x1 + S, B.y1 + S];
    const inTown = (x, y) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
    const has = (col, row) => { const x = col - c, y = row - r; return inTown(x, y) || (y > box[3] && y <= PALUDIS.CAMP.y + 8 && T.ground.has(k(x, y))); };
    const patrolAt = new Map(T.patrols.map(([x, y, id]) => [k(x, y), id])), down = new Set(T.breach.cells);
    return {
        ...T, c, r, has,
        box: [c + box[0], r + box[1], c + box[2], r + PALUDIS.CAMP.y + 8],
        inWalls: (col, row) => T.inBox(col - c, row - r),
        /** 1 the road, 2 the ground beside it; undefined outside the town */
        levelAt: (col, row) => (has(col, row) ? (T.road.has(k(col - c, row - r)) ? 1 : 2) : undefined),
        objectAt: (col, row, mode) => {
            const x = col - c, y = row - r, key = k(x, y);
            if (!has(col, row)) return undefined;
            if ((mode === 'shut' || mode === 'sneak') && x === -1 && y === T.gate[1] + 1) return 'FORT_BARRICADE_1';   // (two cells of spikes across the gateway)
            if ((mode === 'sneak' || mode === 'fallen') && down.has(key)) return y === T.breach.y0 ? 'BONE_PILE' : null;
            return (mode === 'sneak' && patrolAt.get(key)) || T.objects.get(key) || null;
        },
        tentDoor: [c + T.camp[0], r + T.camp[1]],
        mansionDoor: [c + M.x + M.door, r + M.y],
        gateway: [c - 1, r + T.gate[1]],
        breachAt: [c + T.breach.x, r + T.breach.y0 + 2],
    };
}
/** What the town has put at a cell: an object id, null (kept empty), or undefined (not the town's ground). */
export function paludisObjectAt(col, row) {
    const p = paludisPlan();
    return p && col >= p.box[0] && col <= p.box[2] && row >= p.box[1] && row <= p.box[3] ? p.objectAt(col, row, paludisMode()) : undefined;
}
/** What the town's ground is made from now: another seal, other ground (WorldManager._settlePaludis). '' without a town. */
export const paludisSeal = () => (gameState.world && gameState.world.paludis ? `${gameState.world.paludis}|${paludisMode()}` : '');
/** Is the cell the town's own ground (or the camp's)? */
export function inPaludis(col, row) {
    const p = paludisPlan();
    return !!p && col >= p.box[0] && col <= p.box[2] && row >= p.box[1] && row <= p.box[3] && p.has(col, row);
}
