/* FROZEN LAKES - the snowy mountains' lakes, some of them frozen over: a sheet of clear ice with a few boulders on it, like the bottom of the ice caves.
   It is walked on as theirs is: a step onto it slides on until something solid or land stops it (TerrainGenerator.isIce, OverworldController.continueSlide).

   A lake is all the water that hangs together. It can freeze (FROZEN_LAKES.CHANCE of them do) when it is MIN to MAX cells, lies wholly in the snow and is no
   river's water. Everything is worked out from the land as the seed makes it, so nothing is saved and it is the same for everyone. A frozen lake's cells
   are LAYER_1, not water, and nothing but its boulders stands on them. The boulders are only kept if there is a way off the ice from wherever a slide can end. */
export const FROZEN_LAKES = {
    BIOME: 'SNOWY_MOUNTAINS',
    CHANCE: 0.55,
    MIN: 40, MAX: 900,          // cells
    ROCKS: ['ICE_BOULDER_1', 'ICE_BOULDER_2'],
    CELLS_PER_ROCK: 42, MAX_ROCKS: 14, TRIES: 6,
};
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const cellKey = (c, r) => c * 4194304 + r;

export class FrozenLakes {
    constructor(terrain) {
        this.terrain = terrain;
        this._cells = new Map();   // cell -> its lake, or null (open water)
    }
    /* the frozen lake whose ice covers the cell, or null */
    lakeAt(col, row) {
        const k = cellKey(col, row), have = this._cells.get(k);
        if (have !== undefined) return have;
        if (!this._water(col, row) || !this._snow(col, row)) return null;
        return this._find(col, row);
    }
    /* the boulder on a cell of the ice, or null */
    rockAt(col, row) {
        const lake = this.lakeAt(col, row);
        return (lake && lake.rocks.get(cellKey(col, row))) || null;
    }
    _water(c, r) { return this.terrain.naturalLevelAt(c, r) === 0; }
    _snow(c, r) { return this.terrain.getBiomeAt(c, r).id === FROZEN_LAKES.BIOME; }
    /* all the water joined to the cell, and whether it is frozen; what is found is noted for every cell of it that was seen */
    _find(col, row) {
        const F = FROZEN_LAKES, cells = [[col, row]], seen = new Set([cellKey(col, row)]);
        let open = false;
        for (let i = 0; i < cells.length && !open; i++) {
            const [c, r] = cells[i];
            if (!this._snow(c, r)) { open = true; break; }
            for (const [dx, dy] of DIRS) {
                const x = c + dx, y = r + dy, k = cellKey(x, y);
                if (seen.has(k) || !this._water(x, y)) continue;
                if (this._cells.get(k) === null) { open = true; break; }
                seen.add(k);
                cells.push([x, y]);
            }
            if (cells.length > F.MAX) open = true;
        }
        let lake = null;
        if (!open && cells.length >= F.MIN) {
            // (its first cell stands for it: the same one whichever cell the search began at)
            const [fc, fr] = cells.reduce((a, b) => (b[1] < a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a));
            if (this.terrain._hash(fc, fr, 811) < F.CHANCE) {
                cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
                lake = { id: fc + ',' + fr, cells, ice: seen, rocks: new Map() };
                if (!this._setRocks(lake, fc, fr)) lake = null;
            }
        }
        for (const k of seen) this._cells.set(k, lake);
        return lake;
    }
    /* its boulders: cells with ice all round, no two side by side. False where even the bare ice could hold a traveller. */
    _setRocks(lake, fc, fr) {
        const F = FROZEN_LAKES, h = (n, s) => this.terrain._hash(fc * 7 + n, fr * 13 + n * 3, 820 + s);
        const round = (c, r, set) => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => set.has(cellKey(c + dx, r + dy))));
        const inner = lake.cells.filter(([c, r]) => round(c, r, lake.ice));
        const want = Math.min(F.MAX_ROCKS, Math.round(lake.cells.length / F.CELLS_PER_ROCK));
        for (let t = 0; t < F.TRIES && inner.length; t++) {
            const rocks = new Map();
            for (let n = 0; n < want * 3 && rocks.size < want; n++) {
                const [c, r] = inner[Math.floor(h(n, t * 2) * inner.length)];
                if ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => rocks.has(cellKey(c + dx, r + dy))))) continue;
                rocks.set(cellKey(c, r), F.ROCKS[Math.floor(h(n, t * 2 + 1) * F.ROCKS.length)]);
            }
            if (this._wayOff(lake, rocks)) { lake.rocks = rocks; return true; }
        }
        return this._wayOff(lake, new Map());
    }
    /* open land: not under a cliff's hanging face, nor up on it */
    _land(c, r) {
        const at = (x, y) => this.terrain.naturalLevelAt(x, y);
        return at(c, r) <= 2 && at(c, r - 1) <= 2;
    }
    /* can the shore be reached from every spot on the ice where a slide from the shore can end? */
    _wayOff(lake, rocks) {
        const free = (c, r) => (lake.ice.has(cellKey(c, r)) ? !rocks.has(cellKey(c, r)) && this.terrain.naturalLevelAt(c, r - 1) <= 2 : this._land(c, r));
        // from (c, r) one way: where the slide ends; true when it ends on land
        const slide = (c, r, dx, dy) => {
            while (free(c + dx, r + dy)) {
                c += dx; r += dy;
                if (!lake.ice.has(cellKey(c, r))) return true;
            }
            return [c, r];
        };
        const from = new Map(), rests = [], out = [];   // rest -> the rests that lead to it
        const rest = (at, prev) => {
            const k = cellKey(at[0], at[1]);
            if (!from.has(k)) { from.set(k, []); rests.push(at); }
            if (prev !== null) from.get(k).push(prev);
        };
        for (const [c, r] of lake.cells) for (const [dx, dy] of DIRS) {
            if (lake.ice.has(cellKey(c - dx, r - dy)) || !this._land(c - dx, r - dy) || !free(c, r)) continue;
            const end = slide(c, r, dx, dy);   // a step onto the ice from the shore
            if (end !== true) rest(end, null);
        }
        for (let i = 0; i < rests.length; i++) {
            const [c, r] = rests[i], k = cellKey(c, r);
            for (const [dx, dy] of DIRS) {
                const end = slide(c, r, dx, dy);
                if (end === true) out.push(k); else rest(end, k);
            }
        }
        const ok = new Set(out);
        for (const k of ok) for (const p of from.get(k)) ok.add(p);
        return rests.every(([c, r]) => ok.has(cellKey(c, r)));
    }
}
