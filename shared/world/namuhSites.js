/* NAMUH: the places of act IV in the Namuh Wastes (story/encounters/story/namuh.js), found from the seed and never stored. Only the world map
   (worldMap.js) has a Namuh; an older world has none, and gets null.

   They are squares of the land plan (landPlan.js, kind WASTE), one after the other along its own ways, so the beaten path leads from each to the next:

     wreck    where the Maulwurf comes down, five squares in from the glacier
     village  a village of the Namuh, two squares on: cottages, a well, a school's wall, and shadows on the ground (`burnt`) with nobody to throw them
     hollow   where the last of them hide, the next one
     gate     the foot of the Glass Glacier, and the slab in it that opens (GLASS_HANDS); `outside` is the same slab on the forest's side of the wall

   namuhPlaces(terrain): { wreck, village, hollow, gate, outside }, each { x, y, ... } with what stands there (`objects`: "col,row" -> map object id,
   null for a cell kept empty) and `stand`, the cells its people stand on, in order; `land`, the cell a traveller is put down on. */
import { LAND } from './landPlan.js';
import { MAP_OBJECTS_DEFINITIONS as DEFS } from './mapObjectDefinitions.js';

const WASTES = 'NAMUH_WASTES', STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const GROUND = 2;   // (level 1 is the path itself)
export const NAMUH_LABEL = 'Namuh';   // its pin on the map (WorldManager.noticeNamuh)

const boxesOf = (id) => { const d = DEFS[id]; return d.hitboxes && d.hitboxes.length ? d.hitboxes : [d.hitbox || { xOffset: 0, yOffset: 0, w: 1, h: 1 }]; };

/* What is put down round a place: nothing on the path, nothing in the way of what is there already, everything on whole ground */
class Layout {
    constructor(terrain, x, y) { this.t = terrain; this.x = x; this.y = y; this.objects = new Map(); this.solid = new Set(); }
    free(c, r, pad = 0) {
        for (let y = r - pad; y <= r + pad; y++) for (let x = c - pad; x <= c + pad; x++) if (this.solid.has(`${x},${y}`) || this.t._getLevel(x, y) !== GROUND) return false;
        return true;
    }
    /* the object with its anchor at (c, r), if all it stands on is whole ground and a cell round it is free */
    fits(id, c, r) {
        const d = DEFS[id];
        for (let y = r - Math.min(d.height, 3); y <= r + 1; y++) for (let x = c - 1; x <= c + d.width; x++) if (!this.free(x, y)) return false;
        for (let y = r - d.height; y <= r + (d.height > 3 ? 4 : 0); y++) for (let x = c - 1; x <= c + d.width; x++) if (this.solid.has(`${x},${y}`)) return false;   // (nothing behind it, nor right before it)
        return true;
    }
    put(id, c, r) {
        const d = DEFS[id];
        this.bare(c - 1, r - d.height + 1, c + d.width, r + 1);   // (the wild trees give way)
        for (const b of boxesOf(id)) for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) this.solid.add(`${c + b.xOffset + i},${r + b.yOffset + j}`);
        this.objects.set(`${c},${r}`, id);
        return [c, r];
    }
    /* nothing of the wild on these cells, nor reaching over them from beside them (a boulder is drawn from its left end) */
    bare(x0, y0, x1, y1) { for (let y = y0; y <= y1 + 2; y++) for (let x = x0 - 3; x <= x1; x++) if (!this.objects.has(`${x},${y}`)) this.objects.set(`${x},${y}`, null); }
    /* ... or the nearest to it where it fits, within `reach` */
    near(id, dx, dy, reach = 9) {
        for (let d = 0; d <= reach; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue;
            const c = this.x + dx + i, r = this.y + dy + j;
            if (this.fits(id, c, r)) return this.put(id, c, r);
        }
        return null;
    }
    /* a free cell for someone to stand on, as near to (c, r) as there is; it is theirs from then on */
    person(c, r) {
        for (let d = 0; d <= 9; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) {
            if (Math.max(Math.abs(i), Math.abs(j)) !== d || !this.free(c + i, r + j)) continue;
            this.solid.add(`${c + i},${r + j}`); this.bare(c + i, r + j, c + i, r + j);
            return [c + i, r + j];
        }
        return null;
    }
    clear(rx, ry) { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if (i * i / (rx * rx) + j * j / (ry * ry) <= 1 && !this.objects.has(`${this.x + i},${this.y + j}`)) this.objects.set(`${this.x + i},${this.y + j}`, null); }
}

/* over the plan's own ways, from place to place in the Wastes: Map id -> { n, from, d } */
function reachIn(land, start, far) {
    const seen = new Map([[start.id, { n: start, from: null, d: 0 }]]), queue = [start];
    while (queue.length) {
        const n = queue.shift(), at = seen.get(n.id);
        if (at.d >= far) continue;
        for (const [dx, dy] of STEPS) {
            const m = land.node(n.gx + dx, n.gy + dy), e = dx ? land.edge(Math.min(n.gx, m.gx), n.gy, 0) : land.edge(n.gx, Math.min(n.gy, m.gy), 1);
            if (!e || seen.has(m.id) || m.kind !== 'WASTE') continue;
            seen.set(m.id, { n: m, from: n.id, d: at.d + 1 }); queue.push(m);
        }
    }
    return seen;
}
/* walking from (x, y) toward the glacier (dir: -1 north, 1 south), the first cell from which its wall is at most `near` rows away, with room for the slab */
function footOf(terrain, x, y, dir) {
    const seen = new Set([`${x},${y}`]), rows = Array.from({ length: 170 }, () => []);
    const row = (r) => rows[Math.max(0, Math.min(169, 60 + (r - y) * dir))];
    row(y).push([x, y]);
    const flat = (c, r) => { for (let j = -2; j <= 2; j++) for (let i = -4; i <= 4; i++) if (terrain._getLevel(c + i, r + j) !== GROUND) return false; return true; };
    for (let n = 0; n < 24000; n++) {
        let k = 169;
        while (k >= 0 && !rows[k].length) k--;   // (whoever is nearest to the wall goes first)
        if (k < 0) return null;
        const [c, r] = rows[k].pop();
        const wall = (d) => terrain._getLevel(c, r + dir * d) > GROUND + 1 && terrain.glass.has(c, r + dir * d);
        if ((wall(3) || wall(4)) && flat(c, r)) return [c, r];
        for (const [dx, dy] of STEPS) {
            const a = c + dx, b = r + dy, key = `${a},${b}`;
            if (Math.abs(a - x) > 60 || seen.has(key)) continue;
            seen.add(key);
            const l = terrain._getLevel(a, b);
            if (l === 1 || l === GROUND) row(b).push([a, b]);
        }
    }
    return null;
}

function find(terrain) {
    const land = terrain.land, map = terrain.map;
    if (!land || !map) return null;
    const S = LAND.CELL, gx0 = Math.floor((map.centre.x + 200) / S);
    for (let k = 0; k < 24; k++) {
        const gx = gx0 + (k & 1 ? -(k + 1) >> 1 : k >> 1);
        // down the column: the last place before the glass, and the first one in the Wastes after it
        let gy = Math.floor((map.centre.y + 1200) / S), last = null, iced = false, first = null;
        for (let i = 0; i < 40 && !first; i++, gy++) {
            const n = land.node(gx, gy);
            if (terrain.glass.has(n.x, n.y)) { iced = true; continue; }
            if (!iced) last = n; else if (n.kind === 'WASTE') first = n;
        }
        if (!last || !first || last.biome === 'OCEAN') continue;
        const reached = reachIn(land, first, 5), ends = [...reached.values()].filter((v) => v.d === 5).sort((a, b) => b.n.y - a.n.y || a.n.x - b.n.x);
        if (!ends.length) continue;
        const inside = footOf(terrain, first.x, first.y, -1), outside = inside && footOf(terrain, last.x, last.y, 1);
        if (!outside) continue;
        for (const end of ends) {
            const way = [];
            for (let v = end; v; v = v.from && reached.get(v.from)) way.push(v.n);
            const [wreck, , village, hollow] = way;
            const p = { wreck: wreckAt(terrain, wreck), village: villageAt(terrain, village), hollow: hollowAt(terrain, hollow), gate: slabAt(terrain, ...inside, 1), outside: slabAt(terrain, ...outside, -1) };
            if (Object.values(p).every(Boolean)) return p;
        }
    }
    return null;
}

function wreckAt(terrain, n) {
    const L = new Layout(terrain, n.x, n.y);
    L.clear(9, 6);
    const wreck = L.near('MAULWURF_WRECK', -7, -2), fire = wreck && L.near('CAMPFIRE', wreck[0] + 8 - n.x, wreck[1] + 2 - n.y);
    if (!fire) return null;
    const stand = [L.person(fire[0] + 2, fire[1]), L.person(wreck[0] + 6, wreck[1] - 1), L.person(fire[0] - 1, fire[1] + 2)], land = L.person(wreck[0] + 4, wreck[1] + 3);   // (she is in sight when they wake)
    return stand.every(Boolean) && land ? { x: n.x, y: n.y, objects: L.objects, stand, land, wreck, fire } : null;
}
function villageAt(terrain, n) {
    const L = new Layout(terrain, n.x, n.y);
    L.clear(12, 9);
    const well = L.near('NAMUH_WELL', 2, 1, 6), slate = well && L.near('NAMUH_SLATE', 5, -4), hearth = slate && L.near('NAMUH_HOUSE_HEARTH', -11, -3);
    if (!hearth) return null;
    const houses = [[-3, -8], [12, 1], [-12, 7], [7, 10], [-3, 12], [14, 9], [15, -7]].map(([x, y], i) => L.near(`NAMUH_HOUSE_${[2, 1, 3][i % 3]}`, x, y, 5)).filter(Boolean);
    const burnt = [[-5, 3], [5, 5], [-5, -3], [1, 9]].map(([x, y], i) => L.near(`NAMUH_SHADOW_${i % 3 + 1}`, x + 2, y + 1, 5)).filter(Boolean), stand = [L.person(well[0] - 2, well[1] + 1), L.person(well[0] + 3, well[1] + 1)];
    return houses.length >= 2 && burnt.length >= 2 && stand.every(Boolean) ? { x: n.x, y: n.y, objects: L.objects, stand, burnt, well, slate, hearth, houses, land: L.person(well[0], well[1] + 4) } : null;
}
function hollowAt(terrain, n) {
    const L = new Layout(terrain, n.x, n.y);
    L.clear(9, 7);
    const fire = L.near('CAMPFIRE', 2, 2), tents = [[-7, -2], [5, -3]].map(([x, y]) => L.near('FORT_TENT', x, y));
    if (!fire || !tents[0]) return null;
    const stand = [[-2, 0], [2, 1], [0, -2], [-1, 2], [3, -1]].map(([x, y]) => L.person(fire[0] + x, fire[1] + y));
    return stand.every(Boolean) ? { x: n.x, y: n.y, objects: L.objects, stand, fire, land: L.person(fire[0], fire[1] + 4) } : null;
}
/* the slab, at the foot of the wall; `side`: 1 on the south of it, -1 on the north. Its people stand off from it, away from the wall */
function slabAt(terrain, c, r, side) {
    const L = new Layout(terrain, c, r);
    L.clear(5, 3);
    const slab = L.put('NAMUH_GATE', c - 1, r);
    const warden = L.person(c, r + 1), land = L.person(c + 1, r + side * 2), stand = [[-4, 1], [4, 0], [-3, 2], [3, 2]].map(([x, y]) => L.person(c + x, r + side * y));
    return warden && land && stand.every(Boolean) ? { x: c, y: r, objects: L.objects, stand, warden, slab, land } : null;
}

let memo = null;   // (one world at a time)
export function namuhPlaces(terrain) {
    if (!terrain || !terrain.map || !terrain.land) return null;
    if (!memo || memo.seed !== terrain.seed) memo = { seed: terrain.seed, places: find(terrain) };
    return memo.places;
}
/** Is the cell in the land the Glass Glacier shuts in? (Fast travel neither goes in nor comes out until it opens: WorldMapController.) */
export function inNamuh(terrain, c, r) {
    if (!terrain || !terrain.map || !terrain._naturalBiomeAt || terrain._naturalBiomeAt(c, r).id !== WASTES) return false;
    if (!terrain.glass.has(c, r)) return true;
    // at the wall's own foot, or in one of its hollows: the side whose open land is nearest
    for (let d = 4; d <= 120; d += 4) for (let a = 0; a < 16; a++) {
        const x = Math.round(c + d * Math.cos(a * Math.PI / 8)), y = Math.round(r + d * Math.sin(a * Math.PI / 8));
        if (!terrain.glass.has(x, y)) return terrain._naturalBiomeAt(x, y).id === WASTES;
    }
    return false;
}
