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
     shut     the hooded man has not asked for anything yet: the gate barred.
     search   he has asked the player for a report of the village: the gate open, the watch on its rounds at the gate (GATE_WATCH) and in the streets (LEGIONARY_PATROL, WATCHMAN_PATROL), and in six of the
              houses a letter from the governor (HOUSES; story/encounters/story/paludisLetters.js). All six read, the hooded man waits in the main street (MEET).
     storm    the watch has been called in: whoever is left stands before the mansion, and is fought there (story/storyAmbush.js paludisWave).
     sneak    the whole watch is out. Under the floor of one of the houses in the northwest quarter, another in every world, lies the cellar that leads into the mansion
              (PALUDIS_CELLAR; the quest paludis_cellar, story/encounters/story/paludisCellar.js): the player is shown a ring of the town it is somewhere in (cellarArea).
     fallen   Darius is dead, and the watch is gone.
   Every door in the town opens. Behind some of them one, two or three of the mad or the rotting wait in the corners (generators/houseGenerator.js _hideLurkers).
   The mad walk the streets from the day the gate opens (PALUDIS_MADMAN, PALUDIS_MADWOMAN), whatever else happens there. Before the mansion, until they are beaten, stand the
   governor's guards in four groups (GUARDS): two in the square, either side of the way up to the doors, and two on either side of the doors, which are barred behind them. */
import { gameState } from '../core/gameState.js';
import { hasWorldFlag } from '../story/worldStory.js';

/* the wall's box round the middle cell (0, 0), its corners cut CUT cells deep; the open strip outside it; the gate's width; the mansion's first row, its box */
export const PALUDIS = {
    WALL: { x0: -48, y0: -38, x1: 47, y1: 37 }, CUT: [[9, 6], [7, 8], [8, 6], [10, 7]], STRIP: 6, GATE: 6,
    MANSION: { x: -6, y: 1, w: 12, h: 11, door: 5 }, SQUARE: { x0: -15, y0: 2, x1: 14, y1: 12 },
    CAMP: { x: -36, y: 70, fire: [2, 3], r: 9 },   // the tent's door; its clearing's half width
    GATE_WATCH: [[-11, 40], [10, 40], [-11, 35], [10, 35]],   // the patrols at the gate, whenever there are any: two on the road before the wall, two in the street behind it
    PATROLS: 14, SEARCH_PATROLS: 9, MAD: 22,   // on their rounds while the player sneaks in; and while the houses are searched; and the mad, men and women by turns
    HOUSES: [[-34, -23], [30, -23], [-36, 1], [34, 9], [-20, 25], [22, 25]],   // the six with a letter in them: the nearest house to each of these
    AREA: 16,                         // how far round the cellar may be from the middle of the ring that is shown for it
    MEET: [1, 17],                    // where the hooded man waits once they have been searched
    /* the guards before the mansion, `PALUDIS_GUARD_<n>` from 1, in four groups, the first three of each in front: 1-5 and 6-10 in the square, left and right of the way up to
       the doors, then 11-14 and 15-18 left and right of the doors themselves */
    GUARDS: { square: [[-3, 9], [-4, 9], [-5, 9], [-3, 7], [-5, 7], [2, 9], [3, 9], [4, 9], [2, 7], [4, 7]], steps: [[-3, 4], [-4, 4], [-5, 4], [-4, 2], [2, 4], [3, 4], [4, 4], [3, 2]] },
};
export const PALUDIS_LETTERS = 6;   // one in each house, read in this order whichever house is gone into first (flags paludis_letter_1 ..)
/** How many of the governor's letters have been found. */
export const lettersFound = () => { let n = 0; for (let i = 1; i <= PALUDIS_LETTERS; i++) if (hasWorldFlag(`paludis_letter_${i}`)) n++; return n; };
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

/** How things stand in the town: 'shut', 'search', 'storm', 'sneak' or 'fallen' (see above). */
export function paludisMode() {
    if (hasWorldFlag('darius_slain')) return 'fallen';
    return hasWorldFlag('paludis_storm') ? 'storm' : hasWorldFlag('paludis_sneak') ? 'sneak' : hasWorldFlag('paludis_search') ? 'search' : 'shut';
}
/** Who is where in it: that, with which of the guards still stand, and whether the hooded man waits in the street. */
function standing() {
    const mode = paludisMode(), guarded = mode === 'search' || mode === 'storm' || mode === 'sneak';
    return { mode, square: guarded && !hasWorldFlag('paludis_square_taken'), steps: guarded && !hasWorldFlag('paludis_steps_taken'), met: mode === 'search' && lettersFound() >= PALUDIS_LETTERS };
}

/** Lays the town out round (0, 0): { objects: Map 'x,y' -> id, road: Set, gate, houses: [[x, y]] (with a letter), cellar: [x, y] (the door of the house over it), patrols, gateWatch, mad: [[x, y, id]], guards: Map 'x,y' -> id }. Pure: the seed is all it has. */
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
    rand(); rand.int(5, 6);   // (drawn and left, so that the towns already founded stay as they are)
    const wall = new Map();
    for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) {
        if (!isWall(x, y) || inGate(x, y)) continue;
        const conn = (isWall(x, y - 1) ? 1 : 0) | (isWall(x + 1, y) ? 2 : 0) | (isWall(x, y + 1) ? 4 : 0) | (isWall(x - 1, y) ? 8 : 0);
        wall.set(k(x, y), `FORT_PALISADE_${conn + 16 * rand.int(0, 1)}`); solid.add(k(x, y));
    }
    for (const [key, id] of wall) objects.set(key, id);
    objects.set(k(gx, gy), 'FORT_GATE');
    for (let x = gx; x < gx + PALUDIS.GATE; x++) if (x !== -1 && x !== 0) solid.add(k(x, gy));
    // the towers, just inside the gate's piers and the cut corners
    const post = new Set([...PALUDIS.GUARDS.square, ...PALUDIS.GUARDS.steps].map((at) => k(...at)));   // (where the guards stand)
    const put = (x, y, id, w = 1, h = 1) => {
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const c = k(x + dx, y - dy); if (solid.has(c) || keep.has(c) || objects.has(c) || post.has(c)) return false; }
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
    for (const [x, y] of [[-6, 4], [5, 4], [-7, 8], [6, 8], [-7, 11], [6, 11]]) put(x, y, 'STANDING_TORCH');   // (either side of the guards, clear of the well)
    for (const [x, y] of [[-13, 7], [8, 7], [-10, 11], [5, 11]]) put(x, y, 'MARIONETTE_TREE', 5, 2);   // (the hanged)
    put(-8, 5, 'MARKET_WELL', 2, 2);
    put(11, 5, 'MARKET_STALL_3', 3, 2); put(-14, 5, 'MARKET_STALL_1', 3, 2);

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
    // the doors: six into the houses with a letter, the rest into the others, one of which, in the northwest quarter, has the cellar under it
    const houses = [], away = (h, [x, y]) => Math.hypot(h.x - x, h.y - y);
    for (const at of PALUDIS.HOUSES) houses.push(homes.filter((h) => !h.big && !houses.includes(h)).reduce((a, h) => (away(h, at) < away(a, at) ? h : a)));
    for (const h of homes) { objects.set(k(h.x, h.y), houses.includes(h) ? 'PALUDIS_HOUSE_DOOR' : h.big ? 'PALUDIS_BIG_HOUSE_DOOR' : 'PALUDIS_CELLAR_HOUSE_DOOR'); keep.add(k(h.x, h.y + 1)); }
    const northwest = homes.filter((h) => h.x < 0 && h.y < 0 && !houses.includes(h)), cellar = northwest[(seed >>> 5) % northwest.length];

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
    objects.set(k(C.x, C.y), 'PALUDIS_TENT_DOOR');
    put(C.x + C.fire[0], C.y + C.fire[1], 'CAMPFIRE');
    put(C.x - 1, C.y + 4, 'TREE_STUMP'); put(C.x + 4, C.y + 4, 'TREE_STUMP');
    put(C.x + 5, C.y, 'CRATE'); put(C.x + 6, C.y, 'BARREL'); put(C.x - 5, C.y + 1, 'SACKS'); put(C.x - 6, C.y + 2, 'FORT_WEAPON_RACK', 2, 1);

    /* ---- the watch: on the streets' middle rows, each in a chunk of his own, away from the gate and the square; most of them in the northwest quarter, where the cellar is; and the mad between them ---- */
    const posts = [];
    for (const y of ROWS) for (let x = B.x0 + 5; x <= B.x1 - 5; x++) if (!solid.has(k(x, y + 2)) && inBox(x, y + 2) && Math.abs(x) + Math.abs(y + 2 - gy) > 15 && Math.abs(x - PALUDIS.MEET[0]) + Math.abs(y + 2 - PALUDIS.MEET[1]) > 12 && !(x >= SQ.x0 - 2 && x <= SQ.x1 + 2 && y + 2 >= SQ.y0 && y + 2 <= SQ.y1)) posts.push([rand() - (x < 0 && y < 0 ? 0.5 : 0), x, y + 2]);
    posts.sort((a, b) => a[0] - b[0]);
    const patrols = [];
    for (const [, x, y] of posts) {
        if (patrols.length >= PALUDIS.PATROLS) break;
        if (patrols.every(([px, py]) => Math.abs(px - x) + Math.abs(py - y) >= 17)) patrols.push([x, y, patrols.length % 2 ? 'WATCHMAN_PATROL' : 'LEGIONARY_PATROL']);
    }
    const mad = [], far = ([px, py], x, y, d) => Math.abs(px - x) + Math.abs(py - y) >= d;
    for (const [, x, y] of posts.sort((a, b) => (a[0] + 1) % 1 - (b[0] + 1) % 1)) {
        if (mad.length >= PALUDIS.MAD) break;
        if (mad.every((p) => far(p, x, y, 11)) && patrols.every((p) => far(p, x, y, 7))) mad.push([x, y, mad.length % 2 ? 'PALUDIS_MADWOMAN' : 'PALUDIS_MADMAN']);
    }
    // at the gate (behind it, clear of whoever else is about in that street)
    const gateWatch = PALUDIS.GATE_WATCH.map(([x, y], i) => {
        const room = (at) => (solid.has(k(at, y)) ? -1 : Math.min(...[...mad, ...patrols].map(([X, Y]) => Math.abs(X - at) + Math.abs(Y - y))));
        const spots = [0, 1, -1, 2, 3, 4, 5].map((d) => x + d * Math.sign(x));
        return [y > gy ? x : spots.find((at) => room(at) >= 6) ?? spots.reduce((a, b) => (room(b) > room(a) ? b : a)), y, i % 2 ? 'WATCHMAN_PATROL' : 'LEGIONARY_PATROL'];
    });
    const guards = new Map([...PALUDIS.GUARDS.square, ...PALUDIS.GUARDS.steps].map(([x, y], i) => [k(x, y), `PALUDIS_GUARD_${i + 1}`]));
    return { objects, road, ground, solid, isWall, inBox, houses: houses.map((h) => [h.x, h.y]), cellar: [cellar.x, cellar.y], cellarRing: ring([cellar.x, cellar.y], seed), patrols, gateWatch, mad, guards, gate: [gx, gy], camp: [C.x, C.y] };
}

/* the ring the cellar at [x, y] is somewhere in: its middle is put off to a side, another in every world, and kept in the northwest quarter */
function ring([x, y], seed) {
    const R = PALUDIS.AREA, rand = makeRng(seed ^ 0x0ce11a5), turn = rand() * 2 * Math.PI, off = R * (0.35 + 0.4 * rand());
    const in01 = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
    const at = [in01(x + Math.cos(turn) * off, B.x0 + R - 6, 2 - R), in01(y + Math.sin(turn) * off, B.y0 + R - 6, 2 - R)];
    while (Math.hypot(at[0] - x, at[1] - y) > R - 3) { at[0] += Math.sign(x - at[0]); at[1] += Math.sign(y - at[1]); }   // (and the house well inside it)
    return at;
}

/* ---- in the world ---- */
let made = { key: null, plan: null };
/** The town of the world being played, or null where there is none: { c, r (its middle), box: [x0, y0, x1, y1], has(c, r), levelAt(c, r), ... }. */
export function paludisPlan() {
    const w = gameState.world, at = w && w.paludis;
    if (!at) return null;
    const seed = (w.isInterior && w.savedOverworld && w.savedOverworld.seed) || gameState.seed;   // (indoors gameState.seed is the house's own)
    if (made.key !== at || made.seed !== seed) {
        const [c, r] = String(at).split(',').map(Number);
        if (!Number.isFinite(c) || !Number.isFinite(r)) return null;
        made = { key: at, seed, plan: townAt(c, r, seed || 0) };
    }
    return made.plan;
}
function townAt(c, r, seed) {
    const T = layPaludis((seed ^ Math.imul(c, 73856093) ^ Math.imul(r, 19349663)) >>> 0), S = PALUDIS.STRIP;
    const box = [B.x0 - S, B.y0 - S, B.x1 + S, B.y1 + S];
    const inTown = (x, y) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
    const has = (col, row) => { const x = col - c, y = row - r; return inTown(x, y) || (y > box[3] && y <= PALUDIS.CAMP.y + 8 && T.ground.has(k(x, y))); };
    const patrolAt = new Map([...T.gateWatch.map(([x, y, id]) => [k(x, y), { id, i: -1 }]), ...T.patrols.map(([x, y, id], i) => [k(x, y), { id, i }])]), madAt = new Map(T.mad.map(([x, y, id]) => [k(x, y), id])), front = new Set(PALUDIS.GUARDS.square.map(([x, y]) => k(x, y))), meet = k(...PALUDIS.MEET);
    return {
        ...T, c, r, has,
        box: [c + box[0], r + box[1], c + box[2], r + PALUDIS.CAMP.y + 8],
        inWalls: (col, row) => T.inBox(col - c, row - r),
        /** 1 the road, 2 the ground beside it; undefined outside the town */
        levelAt: (col, row) => (has(col, row) ? (T.road.has(k(col - c, row - r)) ? 1 : 2) : undefined),
        objectAt: (col, row, { mode, square, steps, met }) => {
            const x = col - c, y = row - r, key = k(x, y);
            if (!has(col, row)) return undefined;
            if (mode === 'shut' && x === -1 && y === T.gate[1] + 1) return 'FORT_BARRICADE_1';   // (two cells of spikes across the gateway)
            if (T.guards.has(key) && (front.has(key) ? square : steps)) return T.guards.get(key);
            if (met && key === meet) return 'HOODED_STRANGER_NPC';
            const on = patrolAt.get(key); if (on && (mode === 'sneak' || (mode === 'search' && on.i < PALUDIS.SEARCH_PATROLS))) return on.id;
            if (mode !== 'shut' && madAt.has(key)) return madAt.get(key);
            const id = T.objects.get(key) || null;
            if (id === 'PALUDIS_MANSION_DOOR' && mode !== 'fallen' && (steps || mode === 'shut')) return 'PALUDIS_MANSION_DOOR_BARRED';
            return id;
        },
        tentDoor: [c + T.camp[0], r + T.camp[1]],
        mansionDoor: [c + M.x + M.door, r + M.y],
        gateway: [c - 1, r + T.gate[1]],
        meetAt: [c + PALUDIS.MEET[0], r + PALUDIS.MEET[1]],
        houseDoors: T.houses.map(([x, y]) => [c + x, r + y]),
        cellarDoor: [c + T.cellar[0], r + T.cellar[1]],
        cellarArea: [c + T.cellarRing[0], r + T.cellarRing[1]],
    };
}
/** What the town has put at a cell: an object id, null (kept empty), or undefined (not the town's ground). */
export function paludisObjectAt(col, row) {
    const p = paludisPlan();
    return p && col >= p.box[0] && col <= p.box[2] && row >= p.box[1] && row <= p.box[3] ? p.objectAt(col, row, standing()) : undefined;
}
/** What the town's ground is made from now: another seal, other ground (WorldManager._settlePaludis). '' without a town. */
export const paludisSeal = () => (gameState.world && gameState.world.paludis ? `${gameState.world.paludis}|${Object.values(standing()).join()}` : '');
/* the houses in which `id` has been left, [door "col_row"], from the world's changes */
const housesWith = (id) => {
    const all = gameState.world.changes || {}, found = new Set();
    for (const key in all) if (all[key] === id) found.add((/^INT_(-?\d+_-?\d+)_/.exec(key) || [])[1]);
    return found;
};
/** The houses not searched yet, [[col, row] of the door]: none of their letters has been taken up (it leaves PALUDIS_TABLE_READ in its place, in the world's changes). */
export function unsearchedHouses() {
    const p = paludisPlan(); if (!p) return [];
    const read = housesWith('PALUDIS_TABLE_READ');
    return p.houseDoors.filter(([c, r]) => !read.has(`${c}_${r}`));
}
/** Where to look for the cellar: { at: [col, row], radius } a ring of the town it is somewhere in; once it has been found the door of the house it is under, with no radius. Or null. */
export function cellarArea() {
    const p = paludisPlan(); if (!p) return null;
    if (!hasWorldFlag('paludis_cellar_found')) return { at: p.cellarArea, radius: PALUDIS.AREA };
    const [house] = housesWith('PALUDIS_CELLAR');   // (where it was found: in an old save that may be another house)
    return { at: house ? house.split('_').map(Number) : p.cellarDoor };
}
/** Is the cellar under the house `interiorId`? */
export const cellarUnder = (interiorId) => { const p = paludisPlan(); return !!p && p.cellarDoor.join('_') === interiorId; };
/** Is the cell the town's own ground (or the camp's)? */
export function inPaludis(col, row) {
    const p = paludisPlan();
    return !!p && col >= p.box[0] && col <= p.box[2] && row >= p.box[1] && row <= p.box[3] && p.has(col, row);
}
