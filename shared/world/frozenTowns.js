/* THE THREE FROZEN TOWNS (quest frozen_towns, "Nobody Goes Inside"; story/encounters/story/frozenTowns.js). Panzeria laughs as Altus does. Its people went mad at their work, laughing, and
   went on with it when the cold came: nobody went inside. They stand in every town of the snow where it took them (structures.js `folk`, FROZEN_FOLK_*), and not all of them are dead.
   Nikolai was dragged north through three of these towns in chains, and left a sign in each:
     Holzheim     they split wood until there was no more room for it, and never lit a fire
     Aschfeld     they burnt their houses, one after another, to keep warm, and knelt down around the ashes
     Hohenfest    there was a wedding, and nobody has sat down since

   WHERE. world.frozenTowns is "gx,gy|gx,gy|gx,gy": the places of the land's plan (landPlan.js, TOWN) they are at, in the order they are come to, each the nearest to the one before (the first to
   Nikolai's camp) that nobody has seen yet; picked once and the same for everyone in the world (pickTowns; WorldManager.noticeFrozenTowns).
   WHAT STANDS THERE (frozenTownObjects, story objects: never written into the world's changes): the town is the one the world builds there, and is changed where it stands, for good: its square, its
   houses (Aschfeld), its stores (Holzheim), and who is in its streets. The sign in a town is only there once the one before has been read. What the town was built with has to be known for
   that, so nothing stands there until it has been (town()).
   THE MARKER is a ring round the town (townArea). */
import { gameState } from '../core/gameState.js';
import { hasWorldFlag } from '../story/worldStory.js';
import { LAND } from './landPlan.js';

export const FROZEN_QUEST = 'frozen_towns', SNOW = 'SNOWY_MOUNTAINS';
/** the towns in order: `flag` its sign has been read, `down` those who moved in it have been put down, `rest` the first of them has lain down by himself */
export const TOWNS = [1, 2, 3].map((n) => ({ n, name: ['Holzheim', 'Aschfeld', 'Hohenfest'][n - 1], flag: `frozen_sign_${n}`, down: `frozen_down_${n}`, rest: `frozen_rest_${n}` }));
const HUB = 11, MID = 5;              // a town's square (structures.js buildCenter): its size, and where its fire is
const FAR = 52, RINGS = 40;           // how far a town's houses reach from its square; how many rings of the plan's squares are looked through
const RADIUS = 30;

const places = () => String((gameState.world && gameState.world.frozenTowns) || '').split('|').map((s) => s.split(',').map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite));
const changes = () => gameState.world.changes || {};
/* the cells a town's square may start at, nearest the middle of its place first: the spots its builder tries, in its order (structureSpawner.js) */
function* spots(n) {
    const mc = Math.round(n.x - HUB / 2), mr = Math.round(n.y - HUB / 2), D = 14, out = [];
    for (let r = mr - D; r <= mr + D; r++) for (let c = mc - D; c <= mc + D; c++) out.push([c, r, Math.hypot(c - mc, r - mr)]);
    yield* out.sort((a, b) => a[2] - b[2]);
}
/* where the square of the town at the place `n` is, by the fire in its middle: [col, row] of its top left cell; null while the town has not been built */
function squareOf(n) {
    const w = changes();
    for (const [c, r] of spots(n)) if (w[`${c + MID},${r + MID}`] === 'CAMPFIRE') return [c, r];
    return null;
}

/* ---- which towns ---- */
function* pickSteps(wm, from) {
    const terrain = wm.terrain, land = terrain.land, got = [];
    let at = from;
    while (got.length < TOWNS.length) {
        const gx = Math.floor(at[0] / LAND.CELL), gy = Math.floor(at[1] / LAND.CELL), off = (n) => Math.hypot(n.x - at[0], n.y - at[1]);
        let found = [], pick = null;
        for (let k = 0; k <= RINGS && !pick; k++) {
            for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
                if (terrain._naturalBiomeAt((gx + x + 0.5) * LAND.CELL | 0, (gy + y + 0.5) * LAND.CELL | 0).id !== SNOW) continue;
                const n = land.node(gx + x, gy + y);
                if (n.kind === 'TOWN' && n.biome === SNOW && !got.some(([a, b]) => a === gx + x && b === gy + y)) found.push([gx + x, gy + y, n]);
                yield;
            }
            yield;
            // (one nearer than any of the next ring can be, as Nikolai's camp is looked for)
            for (const p of found.filter((p) => off(p[2]) <= k * LAND.CELL).sort((a, b) => off(a[2]) - off(b[2]))) {
                found = found.filter((q) => q !== p);
                if (!squareOf(p[2]) && (yield* roomSteps(wm, p[2]))) { pick = p; break; }   // (not one that has been seen: it was not burnt then)
            }
        }
        if (!pick) return null;
        got.push([pick[0], pick[1]]); at = [pick[2].x, pick[2].y];
    }
    return got;
}
/* is there ground for the town's square there? (A place the plan calls a town has none where the land is too broken.) */
function* roomSteps(wm, n) {
    const land = wm.terrain.land, C = wm.CHUNK_SIZE;
    if (!land.structureIn || !land.structureIn(Math.floor(n.x / C), Math.floor(n.y / C), C)) return false;
    if (land.warmSteps) yield* land.warmSteps(Math.round(n.x) - 24, Math.round(n.y) - 24, Math.round(n.x) + 24, Math.round(n.y) + 24);
    for (const [c, r] of spots(n)) { if (wm._isStructureFootprintValid(c, r, HUB, HUB, SNOW)) return true; yield; }
    return false;
}
let search = null;   // { key: the world and where it is looked for from, steps, towns }
/** Goes on looking for them, `ms` milliseconds at a time: undefined while they are being looked for, then [[gx, gy], ...], or null where there are not enough. Kept for the session. */
export function pickTowns(wm, from, ms = Infinity) {
    if (!wm.terrain || !wm.terrain.land || !wm.terrain.land.node) return null;
    const key = `${gameState.seed}:${from}`;
    if (!search || search.key !== key || search.wm !== wm) search = { key, wm, steps: pickSteps(wm, from), towns: undefined };
    for (const t0 = performance.now(); search.steps && performance.now() - t0 < ms;) { const s = search.steps.next(); if (s.done) { search.towns = s.value; search.steps = null; } }
    return search.towns;
}

/* ---- what a town was built with ---- */
const HOUSE = /^ABANDONED_(HOUSE_1|STONE_HOUSE)(_LEFT|_RIGHT)?$/, STORES = new Set(['BARREL', 'CRATE', 'SACKS', 'CRATE_SACK']), FOLK = /^FROZEN_FOLK_/;
const dice = (c, r, n) => { const h = Math.imul(c * 73856093 ^ r * 19349663 ^ (gameState.seed | 0), 2654435761) >>> 8; return h % n; };
let known = new Map();   // "seed|gx,gy" -> { at: [col, row] of its square, houses, stores, folk, gone }
/* The town at the place p, or null until it has been built (and nothing of it is still being built, near the player) */
function town(wm, p) {
    const key = `${gameState.seed}|${p}`, had = known.get(key);
    if (had) return had;
    const n = wm.terrain.land.node(...p), me = gameState.player || {};
    if (Math.abs(n.x - (me.col || 0)) > 150 || Math.abs(n.y - (me.row || 0)) > 150) return null;
    const job = wm._structureJob && wm._structureJobAt, C = wm.CHUNK_SIZE;   // (built a little at a time: not half-way)
    if (wm._structureJob && (!job || Math.hypot(job[0] * C - n.x, job[1] * C - n.y) < 40)) return null;
    const at = squareOf(n); if (!at) return null;
    const w = changes(), t = { at, houses: [], stores: [], folk: [], gone: [] }, inSquare = (c, r) => c >= at[0] && c < at[0] + HUB && r >= at[1] && r < at[1] + HUB;
    for (let r = at[1] + MID - FAR; r <= at[1] + MID + FAR; r++) for (let c = at[0] + MID - FAR; c <= at[0] + MID + FAR; c++) {
        const id = w[`${c},${r}`];
        if (!id || inSquare(c, r)) continue;
        if (HOUSE.test(id)) { const door = w[`${c + 2},${r}`]; t.houses.push({ c, r, id, door: /_LEFT$|_RIGHT$/.test(id) ? null : door }); }
        else if (STORES.has(id)) t.stores.push([c, r]);
        else if (FOLK.test(id) || id === 'MADMAN_NPC') t.folk.push([c, r]);
        else if (/_PATROL$|^PECULIAR_SCARECROW$/.test(id)) t.gone.push([c, r]);   // (no soldiers left on its streets)
    }
    // Aschfeld: which houses burnt. The workshop and the shopkeeper's stay, and now and then another
    for (const h of t.houses) h.burnt = h.door !== 'SHOPKEEPER_HOUSE_DOOR' && dice(h.c, h.r, 7) > 0;
    // ... and the step the old woman sits on: of a burnt house a little way from the square
    const far = (h) => Math.hypot(h.c + 2 - at[0] - MID, h.r - at[1] - MID);
    const step = t.houses.filter((h) => h.burnt && h.door && far(h) > 11).sort((a, b) => Math.abs(far(a) - 18) - Math.abs(far(b) - 18))[0];
    t.step = step ? [step.c + 2, step.r + 1] : [at[0] + 8, at[1] + 8];
    known.set(key, t);
    return t;
}

/* ---- what stands there ---- */
const WORK = ['CHOP_1', 'CHOP_2', 'BUCKET_1', 'BUCKET_2', 'SWEEP_1', 'SHOVEL_1', 'SHOVEL_2', 'SMITH', 'CHOP_1'];
const ASHES = ['HANDS_1', 'HANDS_2', 'SLUMP_1', 'SLUMP_2', 'HANDS_1', 'SWEEP_2', 'HANDS_2'];
const WEDDING = ['DANCE_1', 'DANCE_2', 'TOAST_1', 'TOAST_2', 'SIT_1', 'SIT_2', 'DANCE_1', 'SLUMP_2'];
/* the square, in cells from its top left: who and what stands in it. The roads through it (rows and columns 4 to 6) stay open. `wake`: those who still move, [col, row, which way, man or woman] */
const SQUARES = [
    { at: { '5,5': 'CAMPFIRE_OUT', '0,1': 'FIREWOOD_STACK', '2,1': 'FIREWOOD_STACK', '8,1': 'FIREWOOD_STACK', '0,9': 'FIREWOOD_STACK', '9,9': 'FIREWOOD_STACK', '2,3': 'FROZEN_FOLK_CHOP_1', '8,3': 'FROZEN_FOLK_BUCKET_1', '1,7': 'FROZEN_FOLK_SHOVEL_1', '3,8': 'FROZEN_FOLK_CHOP_2', '10,7': 'FROZEN_FOLK_SWEEP_1' },
        sign: [7, 7, 'NIKOLAI_SIGN_BLOCK'], wake: [[8, 8, 'LEFT', 'MAN'], [2, 7, 'RIGHT', 'MAN'], [9, 3, 'DOWN', 'WOMAN']] },
    { at: { '5,5': 'CAMPFIRE_OUT', '3,3': 'FROZEN_FOLK_HANDS_1', '2,8': 'FROZEN_FOLK_SLUMP_1', '8,8': 'FROZEN_FOLK_SLUMP_2', '9,2': 'FROZEN_FOLK_SWEEP_2' } },
    { at: { '5,5': 'FESTIVAL_POLE', '3,3': 'FROZEN_FOLK_DANCE_1', '8,8': 'FROZEN_FOLK_DANCE_2', '2,8': 'FROZEN_FOLK_DANCE_2', '1,2': 'FROZEN_FOLK_FIDDLE', '10,3': 'FROZEN_FOLK_TOAST_1', '1,9': 'FROZEN_FOLK_SIT_1', '9,9': 'FROZEN_FOLK_SLUMP_1' },
        sign: [7, 2, 'NIKOLAI_SIGN_FEAST'], wake: [[7, 7, 'UP', 'WOMAN'], [3, 7, 'UP', 'MAN'], [2, 3, 'RIGHT', 'MAN'], [8, 3, 'LEFT', 'WOMAN']] }
];
const ON_ROAD = ([x, y]) => (x >= 4 && x <= 6) || (y >= 4 && y <= 6);

/** what stands in the three towns, as far as they have been built and the story has come */
export function frozenTownObjects(out, wm) {
    if (!wm.terrain || !wm.terrain.land) return;
    places().forEach((p, i) => {
        const t = town(wm, p); if (!t) return;
        const { at: [ox, oy] } = t, S = SQUARES[i], set = (c, r, id) => out.set(`${c},${r}`, id), flags = TOWNS[i];
        for (let y = 0; y < HUB; y++) for (let x = 0; x < HUB; x++) if (!ON_ROAD([x, y])) set(ox + x, oy + y, null);
        for (const [k, id] of Object.entries(S.at)) { const [x, y] = k.split(',').map(Number); set(ox + x, oy + y, id); }
        set(ox + 3, oy + 10, `JAEGER_NOTICE_${i + 1}`);
        t.gone.forEach(([c, r]) => set(c, r, null));
        const crowd = [WORK, ASHES, WEDDING][i]; t.folk.forEach(([c, r]) => set(c, r, `FROZEN_FOLK_${crowd[dice(c, r, crowd.length)]}`));
        if (i === 0) t.stores.forEach(([c, r]) => set(c, r, 'FIREWOOD_STACK'));
        if (i === 1) for (const h of t.houses) {
            if (!h.burnt) continue;
            set(h.c, h.r, h.id.replace('ABANDONED', 'BURNT')); if (!h.door) continue;
            set(h.c + 2, h.r, null);
            if (dice(h.c, h.r, 3) && (h.c + 2 !== t.step[0] || h.r + 1 !== t.step[1])) set(h.c + 1, h.r + 2, `FROZEN_FOLK_HANDS_${1 + dice(h.r, h.c, 2)}`);
        }
        // those who still move: where they stood, or where they lie
        const wake = i === 1 ? [[-2, 1, 'RIGHT', 'MAN'], [2, 1, 'LEFT', 'WOMAN'], [-1, 2, 'UP', 'MAN'], [2, 3, 'UP', 'WOMAN']].map(([x, y, ...w]) => [t.step[0] - ox + x, t.step[1] - oy + y, ...w]) : S.wake;
        wake.forEach(([x, y, way, who], n) => set(ox + x, oy + y, hasWorldFlag(flags.down) || (n === 0 && hasWorldFlag(flags.rest)) ? `FROZEN_TOWNS${who}_DEAD` : `FROZEN_WAKER_${who}_${way}`));
        // the sign Nikolai left: the old woman sits there either way
        const open = !i || hasWorldFlag(TOWNS[i - 1].flag), sign = i === 1 ? [t.step[0] - ox, t.step[1] - oy, 'NIKOLAI_SIGN_CLOAK'] : S.sign;
        set(ox + sign[0], oy + sign[1], `${sign[2]}${open ? '' : '_SHUT'}`);
    });
}
/** how many of the towns are known by now (WorldManager.noticeFrozenTowns makes one over as soon as it has been built) */
export const townsKnown = (wm) => places().filter((p) => town(wm, p)).length;
/** Where the road through them ends: [col, row] of the last town, or null */
export function roadEnd(wm) { const p = places()[TOWNS.length - 1], n = p && wm.terrain && wm.terrain.land && wm.terrain.land.node(...p); return n ? [Math.round(n.x), Math.round(n.y)] : null; }
/** What the quest's marker shows: [col, row, radius], the town whose sign is still to be found. Null while they have not been picked */
export function townArea(wm) {
    const i = TOWNS.findIndex((t) => !hasWorldFlag(t.flag)), p = places()[i];
    if (!p || !wm.terrain || !wm.terrain.land) return null;
    const t = known.get(`${gameState.seed}|${p}`), n = !t && wm.terrain.land.node(...p);
    return t ? [t.at[0] + MID, t.at[1] + MID, RADIUS] : [Math.round(n.x), Math.round(n.y), RADIUS];
}
