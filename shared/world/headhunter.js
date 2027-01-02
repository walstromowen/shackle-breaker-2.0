/* THE HEADHUNTER'S CAMP, AND THE LONG TRAIL (story/encounters/story/headhunter.js). Ignacio Cuervo of the Headhunters has his camp in the Marionette Forest, in the first
   clearing of it the player comes upon; from it the tracks of the Poacher's Nightmare run from clearing to clearing along the forest's paths, some hundreds of steps, to the mouth of
   an overgrown cave.

   WHERE. world.headhunterCamp is "col,row|gx,gy|gx,gy|...": where he stands, then the places of the land's plan (landPlan.js, one to an 80 x 80 square) the trail goes by, from
   his clearing to the cave's: picked once (pickTrail; WorldManager.noticeHeadhunter), the same for everyone in the world. All the rest (trailPlan) is worked out from that and the land.
   WHAT STANDS THERE (headhunterObjects, story objects: never written into the world's changes):
     the camp       always: him, his fire, and his trophy rack
     the trail      while the hunt is on (quest headhunters_trial), a leg at a time: the first leg's end is a bear it has killed (SIGNS), and that read shows the rest of the way.
                    What has been read stays as it is. Nothing on the map gives the end of it away: the quest's marker is only a wide ring round the tracks (huntArea).
     the cave       from the kill on, for good: FOREST_CAVE_ENTRANCE, a mouth in the rock as every cave's is (into the interior FOREST_CAVE, which there is only one of). The rock it is in stands
                    there from the day he has his camp (hillLevel, TerrainGenerator.builtLevel): a low terrace, and on it, back from its front by a step, the wall */
import { gameState } from '../core/gameState.js';
import { hasWorldFlag } from '../story/worldStory.js';
import { paludisPlan } from './paludis.js';

export const HUNT = 'headhunters_trial';
/* the signs along the trail, in order: the flag of having read it, what is there until then, and what is left there after */
export const SIGNS = [
    { flag: 'nightmare_sign_3', id: 'NIGHTMARE_KILL', after: 'NIGHTMARE_KILL_READ' }
];
const LEGS = [3, 5];          // how many places the trail goes on to, at least and at most
const PRINT_EVERY = 3;        // steps from one print to the next
const SIGN_AT = [3 / 4];      // how far along the trail each sign is (one for each of SIGNS)
const SIGN_BACK = 13;         // a sign lies this far before the middle of the place it is at, beside the path
const FOREST = 'MARIONETTE_FOREST';

export const huntOn = () => !!(gameState.quests && gameState.quests.active && gameState.quests.active[HUNT]);
/** is the beast still to be put down by this player? (another of this world may have done it without them: it is there for them yet) */
export const nightmareWaits = () => huntOn() && !(((gameState.quests.active[HUNT].progress || {}).obj_kill_nightmare || 0) >= 1);
export const signsRead = () => SIGNS.filter((s) => hasWorldFlag(s.flag)).length;

const inTown = (c, r, more = 4) => { const t = paludisPlan(); return !!t && c >= t.box[0] - more && c <= t.box[2] + more && r >= t.box[1] - more && r <= t.box[3] + more; };
const wood = (terrain, c, r) => terrain._naturalBiomeAt(Math.round(c), Math.round(r)).id === FOREST && !(terrain.ocean && terrain.ocean.river(Math.round(c), Math.round(r))) && !inTown(c, r);
/* the way from place a to place b, two neighbouring squares, as points in order; or null */
function way(land, a, b) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]], back = dx + dy < 0, [gx, gy] = back ? b : a, dir = dy ? 1 : 0;
    const e = land.joined(gx, gy, dir) && land.edge(gx, gy, dir);
    return e ? (back ? [...e.pts].reverse() : e.pts) : null;
}
/* the whole way by those places, a step at a time */
function stepsAlong(land, places) {
    const steps = [];
    for (let i = 1; i < places.length; i++) {
        const pts = way(land, places[i - 1], places[i]) || [];
        for (let k = 1; k < pts.length; k++) {
            const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
            for (let j = 0; j < n; j++) steps.push([Math.round(x0 + (x1 - x0) * j / n), Math.round(y0 + (y1 - y0) * j / n)]);
        }
    }
    return steps;
}
/** The places the trail goes by from the place (gx, gy): [[gx, gy], ...], the first of them it; as many as there are up to LEGS[1] more, ending as far off as it can. Null with
 *  fewer than LEGS[0]. Every step of it is in the forest, and there is room for the cave's rock where it ends. */
export function pickTrail(terrain, gx, gy) {
    const land = terrain.land, kept = new Map();
    const whole = (a, b) => {
        const key = [a, b].map(String).sort().join('|');
        if (!kept.has(key)) { const pts = way(land, a, b); kept.set(key, !!pts && pts.every(([x, y]) => wood(terrain, x, y))); }
        return kept.get(key);
    };
    const middle = (p) => { const n = land.node(...p); return [n.x, n.y]; }, from = middle([gx, gy]);
    let best = null, far = -1;
    const on = (path) => {
        const at = path[path.length - 1], n = land.node(...at);
        if (path.length > LEGS[0] && n.kind === 'MIRE') { const d = (path.length - 1) * 1000 + Math.hypot(n.x - from[0], n.y - from[1]); if (d > far && mouthSpot(terrain, Math.round(n.x), Math.round(n.y), stepsAlong(land, path.slice(-2)))) { far = d; best = path; } }
        if (path.length > LEGS[1]) return;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
            const to = [at[0] + dx, at[1] + dy];
            if (path.some((p) => p[0] === to[0] && p[1] === to[1]) || !whole(at, to) || !wood(terrain, ...middle(to))) continue;
            on([...path, to]);
        }
    };
    on([[gx, gy]]);
    return best;
}
/* level, dry ground with no path over it? */
const firm = (terrain, c, r) => { const l = terrain.land; return l.levelAt(c, r) >= 1 && l.levelAt(c, r) <= 2 && !l.bogAt(c, r) && wood(terrain, c, r); };
/** Open ground `w` by `h` cells about the middle (x, y) of a place, off its paths: [col, row] of its bottom left cell, the nearest there is; or null. */
export function plot(terrain, x, y, w, h, reach = 13) {
    const spots = [];
    for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) spots.push([x + dc, y + dr, Math.hypot(dc + w / 2, dr - h / 2)]);
    spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
    const fits = ([c, r]) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!firm(terrain, c + i, r - j) || terrain.land.onPath(c + i, r - j)) return false; return true; };
    const at = spots.find(fits);
    return at ? [at[0], at[1]] : null;
}
const facing = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : dy > 0 ? 'DOWN' : 'UP');

export const CAMP_PLOT = [6, 5];      // his camp's ground: the rack at the back, he before it, his fire beside him
/* the cave's rock, in cells from the middle of its mouth: half as wide as the terrace and as the wall on it, how far back each goes, and the open ground before the mouth */
const ROCK = { WIDE: 8, DEEP: 11, WALL: 4, BACK: 7, FRONT: 2 }, GROUND = 2;
const rockBox = ([c, r]) => [c - ROCK.WIDE - 1, r - ROCK.DEEP - 1, c + ROCK.WIDE + 1, r + ROCK.FRONT];
/** the level of a cell of that rock and of the ground cleared for it, or undefined: never more than one above the cell beside it */
export function hillLevel(terrain, c, r) {
    if (!gameState.world || !gameState.world.headhunterCamp) return undefined;
    const p = trailPlan(terrain);
    if (!p || !p.rock || c < p.rock[0] || c > p.rock[2] || r < p.rock[1] || r > p.rock[3]) return undefined;
    const x = Math.abs(c - p.door[0]), y = p.door[1] - r;   // (y: rows behind the mouth's)
    if (x <= ROCK.WALL && y >= 3 && y <= ROCK.BACK) return GROUND + 2;
    return x <= ROCK.WIDE - (y > ROCK.DEEP - 3 ? 4 : 0) && y >= 2 && y <= ROCK.DEEP ? GROUND + 1 : GROUND;
}
/* where the mouth goes ([col, row] of its middle): the nearest spot to the middle of the last clearing with dry level ground for all of its rock, off the paths, and a dry way up to it
   from the trail (`steps`; `anyhow`: dry or not); and that way. Null where there is none */
function mouthSpot(terrain, x, y, steps, reach = 30, anyhow = false) {
    const land = terrain.land, spots = [], seen = new Map();
    const dry = (c, r) => { const k = c * 65536 + r; let v = seen.get(k); if (v === undefined) seen.set(k, (v = firm(terrain, c, r))); return v; };
    for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) if (((x + dc) & 3) === 1) spots.push([x + dc, y + dr, Math.hypot(dc, dr - ROCK.DEEP / 2)]);
    spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
    for (const [c, r] of spots) {
        const b = rockBox([c, r]);
        let ok = true;
        for (let j = b[3]; ok && j >= b[1]; j--) for (let i = b[0]; ok && i <= b[2]; i++) ok = dry(i, j) && !(j <= r && land.onPath(i, j));
        if (!ok) continue;
        const end = [c, r + 2], near = steps.reduce((m, p, i) => { const d = Math.hypot(p[0] - end[0], p[1] - end[1]); return d < m[0] ? [d, i] : m; }, [Infinity, 0])[1], walk = [];
        let [a, q] = steps[near] || end;
        while (a !== end[0] || q !== end[1]) { if (Math.abs(end[0] - a) >= Math.abs(end[1] - q)) a += Math.sign(end[0] - a); else q += Math.sign(end[1] - q); walk.push([a, q]); }
        if (!anyhow && walk.some(([i, j]) => !(land.onPath(i, j) || dry(i, j)) || (j <= r && i >= b[0] && i <= b[2] && j >= b[1]))) continue;
        return { door: [c, r], near, walk: [...walk, [c, r + 1]] };
    }
    return null;
}
let kept = { key: null, plan: null };
/** { npc: [col, row], camp: [x0, y0, x1, y1], legs: [[[col, row, facing], ...] x one more than the signs], signs: [[col, row] x SIGNS], cave: [col, row] (its mouth's anchor), door: [col, row], clear: [cells kept open] },
 *  or null before there is one. */
export function trailPlan(terrain) {
    const spec = gameState.world && gameState.world.headhunterCamp;
    if (!spec || !terrain || !terrain.land) return null;
    const key = `${gameState.seed}|${spec}`;
    if (kept.key === key && kept.terrain === terrain) return kept.plan;
    const [npc, ...places] = String(spec).split('|').map((s) => s.split(',').map(Number)), land = terrain.land;
    const plan = { npc, camp: [npc[0] - 2, npc[1] - 2, npc[0] + 3, npc[1] + 2], legs: [...SIGNS, null].map(() => []), signs: [], cave: null, door: null, rock: null, clear: [] };
    kept = { key, terrain, plan };
    // the whole way, a step at a time
    const steps = stepsAlong(land, places);
    // the cave, in the last clearing, and the last steps up to its mouth
    const last = land.node(...places[places.length - 1]), lx = Math.round(last.x), ly = Math.round(last.y), leg = steps.length - stepsAlong(land, places.slice(-2)).length;
    const at = mouthSpot(terrain, lx, ly, steps.slice(leg)) || mouthSpot(terrain, lx, ly, steps.slice(leg), 44, true) || { door: [(lx & ~3) + 1, ly - 8], near: steps.length - leg - 1, walk: [[(lx & ~3) + 1, ly - 7]] };   // (pickTrail has seen to it that there is room: the others are for a trail begun before there was a rock)
    plan.door = at.door; plan.cave = [at.door[0] - 1, at.door[1]]; plan.rock = rockBox(at.door);
    steps.length = leg + at.near + 1;
    for (const [c, r] of at.walk) { steps.push([c, r]); plan.clear.push([c, r], [c + 1, r], [c, r + 1]); }
    // where the signs are: each a little short of a clearing, beside the path
    const total = steps.length, cuts = [0];
    for (let n = 1; n <= SIGNS.length; n++) {
        const part = SIGN_AT[n - 1], k = Math.round((places.length - 1) * part) || 1, mid = land.node(...places[Math.min(k, places.length - 2)]);
        let i = steps.reduce((b, p, j) => { const d = Math.hypot(p[0] - mid.x, p[1] - mid.y); return d < b[0] ? [d, j] : b; }, [Infinity, 0])[1] - SIGN_BACK;
        if (i <= cuts[n - 1] + 30) i = Math.round(total * part);
        let spot = null;
        for (let far = 0; far < 24 && !spot; far++) for (const j of [i + far, i - far]) {
            const p = steps[j];
            if (spot || !p || j <= cuts[n - 1] + 12) continue;
            for (const [dx, dy] of [[0, -2], [2, 0], [-2, 0], [0, 2], [0, -3], [3, 0], [-3, 0], [0, 3]]) {
                const c = p[0] + dx, r = p[1] + dy;
                if (!spot && firm(terrain, c, r) && !land.onPath(c, r) && !steps.some((q) => q[0] === c && q[1] === r)) { spot = [c, r]; i = j; }
            }
        }
        plan.signs.push(spot || steps[i]);
        cuts.push(i);
    }
    cuts.push(total);
    for (let n = 0; n <= SIGNS.length; n++) for (let i = cuts[n] + (n ? 2 : 4); i < cuts[n + 1]; i += PRINT_EVERY) {
        const [c, r] = steps[i], b = steps[Math.min(i + 4, total - 1)], a = steps[Math.max(0, Math.min(i, total - 5))];
        if (terrain.land.levelAt(c, r) >= 1 && !(c >= plan.camp[0] && c <= plan.camp[2] && r >= plan.camp[1] && r <= plan.camp[3])) plan.legs[n].push([c, r, total - i < 5 ? 'UP' : facing(b[0] - a[0], b[1] - a[1])]);   // (the last of them go in)
    }
    return plan;
}
/** does the trail, or anything along it, come into this box? (the town of Vicus Paludis, founded later, keeps clear of it: WorldManager._paludisSite) */
export function trailIn(terrain, x0, y0, x1, y1) {
    const p = trailPlan(terrain);
    return !!p && [p.npc, p.cave, [p.rock[0], p.rock[1]], [p.rock[2], p.rock[1]], [p.rock[0], p.rock[3]], [p.rock[2], p.rock[3]], ...p.signs, ...p.legs.flat()].some(([c, r]) => c >= x0 && c <= x1 && r >= y0 && r <= y1);
}
/* what stands along it now, for this player */
const box = (out, x0, y0, x1, y1) => { for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) out.set(`${c},${r}`, null); };
export function headhunterObjects(out, terrain) {
    const p = trailPlan(terrain);
    if (!p) return;
    const set = ([c, r], id) => out.set(`${c},${r}`, id), read = signsRead(), on = huntOn(), [c, r] = p.npc;
    box(out, ...p.camp);
    set([c - 1, r - 2], 'TROPHY_RACK'); set([c + 2, r], 'CAMPFIRE');
    set(p.npc, hasWorldFlag('headhunter_met') ? 'HEADHUNTER_NPC' : 'HEADHUNTER_NPC_WAITING');
    if (on) for (let n = 0; n <= read; n++) for (const [x, y, dir] of p.legs[n]) set([x, y], `NIGHTMARE_TRACKS_${dir}`);
    p.signs.forEach((at, n) => {
        if (n >= read && !(on && n === read)) return;
        box(out, at[0] - 1, at[1] - 1, at[0] + 1, at[1] + 1);
        set(at, n >= read ? SIGNS[n].id : SIGNS[n].after);
    });
    // the rock the cave is in, nothing against it, and a tree or two on top
    box(out, p.rock[0] - 2, p.rock[1], p.rock[2], p.rock[3] + 1);
    set([p.door[0] - 3, p.door[1] - 5], 'DEAD_TREE'); set([p.door[0] + 1, p.door[1] - 6], 'OAK_TREE_1');
    if (read < SIGNS.length) return;
    for (const at of p.clear) if (!out.get(`${at[0]},${at[1]}`)) set(at, null);
    set(p.cave, 'FOREST_CAVE_ENTRANCE');
    if (on) for (const [x, y, dir] of p.legs[SIGNS.length].slice(-2)) if (y > p.cave[1]) set([x, y], `NIGHTMARE_TRACKS_${dir}`);
}
/** What the quest's marker shows of the hunt: [col, row, radius], a wide ring somewhere in which are the tracks that are followed now. Its middle is pushed aside from theirs, so that
 *  neither the middle nor the rim of it tells where they end. */
export function huntArea(terrain) {
    const p = trailPlan(terrain); if (!p) return null;
    const n = Math.min(signsRead(), SIGNS.length), all = [...p.legs[n], ...(n ? [p.signs[n - 1]] : [p.npc])], of = (i) => all.map((t) => t[i]);
    const [x0, x1, y0, y1] = [Math.min(...of(0)), Math.max(...of(0)), Math.min(...of(1)), Math.max(...of(1))], x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    const far = Math.max(...all.map(([c, r]) => Math.hypot(c - x, r - y))), push = Math.max(12, far * 0.35), a = ((p.npc[0] * 73 + p.npc[1] * 151 + n * 977) % 360) * Math.PI / 180;
    return [Math.round(x + Math.cos(a) * push), Math.round(y + Math.sin(a) * push), Math.round(far + push + 14)];
}
/** Which way the tracks go on from the last sign, for whoever stands there: two places on them, one in sight and one farther on, and one beside the nearer, out of the way of them
 *  ({ near, on, beside }, each { col, row }); or null where there is no trail. */
export function tracksLead() {
    const p = kept.plan, at = p && gameState.world && gameState.world.headhunterCamp && p.signs[SIGNS.length - 1]; if (!at) return null;
    const way = p.legs[SIGNS.length], off = ([c, r]) => Math.hypot(c - at[0], r - at[1]), near = way.find((t) => off(t) >= 6), on = way.find((t) => off(t) >= 13) || way[way.length - 1];
    if (!near || on === near) return null;
    const d = Math.hypot(on[0] - near[0], on[1] - near[1]), [ux, uy] = [(on[0] - near[0]) / d, (on[1] - near[1]) / d], sides = [[-uy, ux], [uy, -ux]].map(([x, y]) => [Math.round(near[0] + x * 4), Math.round(near[1] + y * 4)]);
    const spot = ([col, row]) => ({ col, row });
    return { near: spot(near), on: spot(on), beside: spot(off(sides[0]) >= off(sides[1]) ? sides[0] : sides[1]) };
}
