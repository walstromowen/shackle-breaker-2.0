/* NAMUH: the place in the Namuh Wastes where the dig comes out (story/encounters/story/maulwurf.js dig_deep), found from the seed and never stored.
   Only the world map (worldMap.js) has a Namuh; an older world has none, and gets null.

   It is a square of the land plan (landPlan.js, kind WASTE), five squares in from the glacier along the Wastes' own ways.

   namuhLanding(terrain): { x, y, objects, maulwurf, fire, land }: what stands there (`objects`: "col,row" -> map object id, null for a cell kept empty),
   and the cell the party is put down on (`land`). */
import { LAND } from './landPlan.js';
import { MAP_OBJECTS_DEFINITIONS as DEFS } from './mapObjectDefinitions.js';

const WASTES = 'NAMUH_WASTES', STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const GROUND = 2;   // (level 1 is the path itself)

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
    /* a free cell to stand on, as near to (c, r) as there is */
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

/* over the plan's own ways, from place to place in the Wastes: Map id -> { n, d } */
function reachIn(land, start, far) {
    const seen = new Map([[start.id, { n: start, d: 0 }]]), queue = [start];
    while (queue.length) {
        const n = queue.shift(), at = seen.get(n.id);
        if (at.d >= far) continue;
        for (const [dx, dy] of STEPS) {
            const m = land.node(n.gx + dx, n.gy + dy), e = dx ? land.edge(Math.min(n.gx, m.gx), n.gy, 0) : land.edge(n.gx, Math.min(n.gy, m.gy), 1);
            if (!e || seen.has(m.id) || m.kind !== 'WASTE') continue;
            seen.set(m.id, { n: m, d: at.d + 1 }); queue.push(m);
        }
    }
    return seen;
}
function find(terrain) {
    const land = terrain.land, map = terrain.map;
    if (!land || !map) return null;
    const S = LAND.CELL, gx0 = Math.floor((map.centre.x + 200) / S);
    for (let k = 0; k < 24; k++) {
        const gx = gx0 + (k & 1 ? -(k + 1) >> 1 : k >> 1);
        // down the column: the first place in the Wastes on the far side of the glass
        let gy = Math.floor((map.centre.y + 1200) / S), iced = false, first = null;
        for (let i = 0; i < 40 && !first; i++, gy++) {
            const n = land.node(gx, gy);
            if (terrain.glass.has(n.x, n.y)) iced = true;
            else if (iced && n.kind === 'WASTE') first = n;
        }
        if (!first) continue;
        const ends = [...reachIn(land, first, 5).values()].filter((v) => v.d === 5).sort((a, b) => b.n.y - a.n.y || a.n.x - b.n.x);
        for (const end of ends) { const p = landingAt(terrain, end.n); if (p) return p; }
    }
    return null;
}

function landingAt(terrain, n) {
    const L = new Layout(terrain, n.x, n.y);
    L.clear(9, 6);
    const maulwurf = L.near('MAULWURF_LANDED', -7, -2), fire = maulwurf && L.near('CAMPFIRE', maulwurf[0] + 8 - n.x, maulwurf[1] + 2 - n.y);
    const land = fire && L.person(maulwurf[0] + 4, maulwurf[1] + 3);
    return land ? { x: n.x, y: n.y, objects: L.objects, maulwurf, fire, land } : null;
}

let memo = null;   // (one world at a time)
export function namuhLanding(terrain) {
    if (!terrain || !terrain.map || !terrain.land) return null;
    if (!memo || memo.seed !== terrain.seed) memo = { seed: terrain.seed, at: find(terrain) };
    return memo.at;
}
/** Is the cell in the land the Glass Glacier shuts in? (Fast travel neither goes in nor comes out until something opens it: WorldMapController.) */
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
