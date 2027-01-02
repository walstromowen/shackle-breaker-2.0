/* NIKOLAI'S CAMP (quest nikolai_camp; story/encounters/story/nikolaiCamp.js, and nikoli.js for the man himself).
   ACT I. Nikolai Ironson camps alone where the snow begins: the first time the player comes near, three snow leopards are closing in on his fire (nikoli.js `meet`); after that he stands by it for
   the rest of the act, told where Mentoras is or not.
   ACT II (from the moment Darius is dead). Mentoras parts ways with the player and sends them there (actTwo.js). Nikolai is not there any more: three of his brother Jaeger's men lie dead by his
   cold fire, and snow leopards are at them.

   WHERE. world.nikolaiCamp is "col,row", the cell of the fire: open ground off the paths in a clearing of the snowy mountains, picked once and the same for everyone in the world. In act I it is the
   first such clearing the player comes near (campNear; WorldManager.noticeNikolaiFire); if they never went into the snow, the one nearest the hooded man's workshop, as the quest begins (pickCamp;
   WorldManager.noticeNikolaiCamp).
   (In a save from before that he may sit by a campfire of the road instead: world.nikoliCampfire, WorldManager._storyObjects. His camp is then in the clearing nearest that fire.)
   WHAT STANDS THERE (nikolaiCampObjects, story objects: never written into the world's changes): his tent and his fire, and act I's people or act II's dead.
   THE MARKER is only a wide ring somewhere in which the camp is (campArea), until it has been found or the player has met him there; then it is the camp itself. */
import { gameState } from '../core/gameState.js';
import { hasWorldFlag } from '../story/worldStory.js';
import { LAND } from './landPlan.js';

export const CAMP_QUEST = 'nikolai_camp', SNOW = 'SNOWY_MOUNTAINS';
/* its ground, in cells from the fire: [x0, y0, x1, y1], and what stands on it (the tent: its bottom left cell, and its doorway) */
export const CAMP_BOX = [-7, -6, 6, 5];
const TENT = [-6, -2], DOOR = [-4, -2], BODIES = [[3, -2], [4, 2], [-2, 3]], CATS = [[2, -2, 'RIGHT'], [5, 2, 'LEFT'], [-3, 3, 'RIGHT']];
const KINDS = new Set(['MEADOW', 'GROVE', 'QUARRY', 'HOLLOW', 'LAKE']);
const RINGS = 60, REACH = 17;
const SPOTS = [];
for (let dr = -REACH; dr <= REACH; dr++) for (let dc = -REACH; dc <= REACH; dc++) SPOTS.push([dc, dr, Math.hypot(dc, dr)]);
SPOTS.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
/* act I: how far off the camp is when it is put down, in cells: out of sight, but near enough to be walked into */
const SEEN = [38, 27], NEAR = [58, 48];
/* the ring on the map: how wide, and how far its middle is from the camp at most */
const RADIUS = 70, ASIDE = [18, 46];

const at = () => { const [c, r] = String((gameState.world && gameState.world.nikolaiCamp) || '').split(',').map(Number); return Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };

/* room for the camp round (c, r)? Level snow with nothing built on it, no path and no water, and no great thing standing half in it */
function fits(terrain, c, r) {
    const land = terrain.land, level = land.levelAt(c, r), [x0, y0, x1, y1] = CAMP_BOX;
    if (level < 1) return false;
    for (let y = r + y0 - 1; y <= r + y1 + 1; y++) for (let x = c + x0 - 1; x <= c + x1 + 1; x++) {
        if (land.levelAt(x, y) !== level || land.onPath(x, y) || land.stairAt(x, y) || terrain._naturalBiomeAt(x, y).id !== SNOW) return false;
        if (terrain.castles && terrain.castles.works && terrain.castles.works.clearAt(x, y)) return false;
        if (terrain.castles && (terrain.castles.isCastleCell(x, y) || (terrain.castles.groundsBiomeAt && terrain.castles.groundsBiomeAt(x, y)))) return false;
    }
    for (let y = r + y0 - 2; y <= r + y1 + 6; y++) for (let x = c + x0 - 7; x <= c + x1 + 2; x++) if (/TENT|CARRIAGE|CAMPFIRE|CAVE|WAYPOINT|CHEST/.test(land.thingAt(x, y, SNOW) || '')) return false;
    return true;
}
/* the fire's cell in the clearing `n`, as near its middle as there is room; null where there is none. In steps */
function* spotSteps(terrain, n) {
    const land = terrain.land;
    if (land.warmSteps) yield* land.warmSteps(n.x - REACH - 16, n.y - REACH - 10, n.x + REACH + 10, n.y + REACH + 13);
    for (const [dc, dr] of SPOTS) {
        if (fits(terrain, Math.round(n.x) + dc, Math.round(n.y) + dr)) return [Math.round(n.x) + dc, Math.round(n.y) + dr];
        yield;
    }
    return null;
}
/* The fire's cell, [col, row]: in the nearest clearing of the snow to `from` with room for the camp, looked for ring by ring of the land's squares. Null where there is none. In steps:
   the land out there has to be worked out first */
function* pickSteps(terrain, from) {
    const land = terrain && terrain.land;
    if (!land || !land.node) return null;
    const gx = Math.floor(from[0] / LAND.CELL), gy = Math.floor(from[1] / LAND.CELL), off = (n) => Math.hypot(n.x - from[0], n.y - from[1]);
    for (let k = 0, found = []; k <= RINGS; k++) {
        for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
            if (terrain._naturalBiomeAt((gx + x + 0.5) * LAND.CELL | 0, (gy + y + 0.5) * LAND.CELL | 0).id !== SNOW) continue;
            const n = land.node(gx + x, gy + y);
            if (KINDS.has(n.kind) && n.biome === SNOW) found.push(n);
            yield;
        }
        yield;
        // (one nearer than any of the next ring can be: those are looked at, nearest first)
        const near = found.filter((n) => off(n) <= k * LAND.CELL).sort((a, b) => off(a) - off(b) || a.x - b.x);
        for (const n of near) {
            const spot = yield* spotSteps(terrain, n);
            if (spot) return spot;
        }
        found = found.filter((n) => !near.includes(n));
    }
    return null;
}

let search = null;   // { key: the world and where it is looked for from, steps, spot }
/** Goes on looking for it, `ms` milliseconds at a time: undefined while it is being looked for, then the fire's cell, or null where there is none. Kept for the session. */
export function pickCamp(terrain, from, ms = Infinity) {
    const key = `${gameState.seed}:${from}`;
    if (!search || search.key !== key) search = { key, steps: pickSteps(terrain, from), spot: undefined };
    for (const t0 = performance.now(); search.steps && performance.now() - t0 < ms;) { const s = search.steps.next(); if (s.done) { search.spot = s.value; search.steps = null; } }
    return search.spot;
}

let places = { key: null };   // the clearings of this world looked at so far: "gx,gy" -> { steps, spot }
/** Act I: the fire's cell in a clearing of the snow just out of the player's sight, or null while there is none (or it is still being looked for: `ms` milliseconds at a time). */
export function campNear(terrain, col, row, ms = Infinity) {
    const land = terrain && terrain.land;
    if (!land || !land.node) return null;
    if (places.key !== gameState.seed) places = { key: gameState.seed, seen: new Map() };
    const gx = Math.floor(col / LAND.CELL), gy = Math.floor(row / LAND.CELL), t0 = performance.now(), near = [];
    for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
        const n = land.node(x, y);
        if (n.biome === SNOW && KINDS.has(n.kind) && Math.abs(n.x - col) <= NEAR[0] + REACH && Math.abs(n.y - row) <= NEAR[1] + REACH) near.push([Math.hypot(n.x - col, n.y - row), `${x},${y}`, n]);
    }
    for (const [, key, n] of near.sort((a, b) => a[0] - b[0])) {
        let p = places.seen.get(key);
        if (!p) places.seen.set(key, p = { steps: spotSteps(terrain, n), spot: undefined });
        while (p.steps && performance.now() - t0 < ms) { const s = p.steps.next(); if (s.done) { p.spot = s.value; p.steps = null; } }
        if (p.steps) return null;
        const [dc, dr] = p.spot ? [Math.abs(p.spot[0] - col), Math.abs(p.spot[1] - row)] : [0, 0];
        if (p.spot && dc <= NEAR[0] && dr <= NEAR[1] && (dc > SEEN[0] || dr > SEEN[1])) return p.spot;
    }
    return null;
}

/** what stands in the camp now */
export function nikolaiCampObjects(out) {
    const fire = at(); if (!fire) return;
    const [c, r] = fire, set = ([x, y], id) => out.set(`${c + x},${r + y}`, id), cleared = hasWorldFlag('nikolai_camp_cleared'), home = !hasWorldFlag('darius_slain');
    for (let y = CAMP_BOX[1]; y <= CAMP_BOX[3]; y++) for (let x = CAMP_BOX[0]; x <= CAMP_BOX[2]; x++) set([x, y], null);
    set(TENT, 'OUTPOST_TENT'); set(DOOR, 'OUTPOST_TENT_DOOR'); set([0, 0], home ? 'CAMPFIRE' : 'CAMPFIRE_OUT'); set([1, 1], 'SNOWY_TREE_STUMP');
    if (home) {
        NIKOLAI_AT_HOME().forEach(([x, y, id]) => set([x, y], id));
        if (hasWorldFlag('nikoli_met')) STALKERS.forEach((p) => set(p, 'SNOW_LEOPARD_DEAD'));   // (they lie where they fell)
        return;
    }
    BODIES.forEach((p, n) => set(p, `NIKOLAI_HUNTER_${cleared ? 'DEAD' : 'EATEN'}_${n + 1}`));
    CATS.forEach(([x, y, dir]) => set([x, y], cleared ? 'SNOW_LEOPARD_DEAD' : `SNOW_LEOPARD_FEEDING_${dir}`));
}
const STALKERS = [[-1, -4], [0, -5], [1, -4]];
/** Act I, at his fire, in cells from it: he stands just north of it, his back to it, the cats coming down on him, until he has been met; then there is only him, looking at whoever comes. */
export const NIKOLAI_AT_HOME = () => (hasWorldFlag('nikoli_met') ? [[0, -1, 'NIKOLI_NPC']]
    : [[0, -1, 'NIKOLI_NPC_WATCHING'], ...STALKERS.map((p) => [...p, 'SNOW_LEOPARD_STALKING'])]);
/** What the quest's marker shows: the camp, once it has been found (or he was met there in act I); before that [col, row, radius], a wide ring it is somewhere in. Null while the world has no camp. */
export function campArea() {
    const fire = at(); if (!fire) return null;
    if (hasWorldFlag('nikolai_camp_found') || (hasWorldFlag('nikoli_met') && !gameState.world.nikoliCampfire)) return fire;
    const h = Math.abs(fire[0] * 73 + fire[1] * 151), a = (h % 360) * Math.PI / 180, d = ASIDE[0] + h % (ASIDE[1] - ASIDE[0]);
    return [Math.round(fire[0] + Math.cos(a) * d), Math.round(fire[1] + Math.sin(a) * d), RADIUS];
}
