/* THE WORLD MAP - which land lies where, the same in every world, and each without end in its own direction: the capital in the middle of the plains, the
   snowy mountains to the north and the north-east, the ocean to the east and the south-east, the Sea of Glass between the ocean and the desert, the desert
   to the south and the south-west, and the plains on to the west, where every game begins, and the north-west, with a lesser ocean in them.

   The seed still draws the rest: it shifts every border by up to its JITTER and bends and frays it (WARP, and the biomes' own edges), so no two worlds have the
   same coastlines, mountains, paths or towns.

   All of it is in cells from the capital, x to the east and y to the south. A LINE is [x, y, degrees]: the border through that point running on in that
   direction (0 east, 90 south).

   With ON false the climate decides, as before there was a map (TerrainGenerator._climateAt, ocean.js, castleSites.js, glassSites.js). */
export const WORLD_MAP = {
    ON: true,
    START: [-430, 0],            // where a game begins (the middle of the world's own count of cells, 0,0), from the capital
    SNOW: -385,                  // the mountains lie north of this..
    SNOW_WEST: [-230, -385, 250],   // ..and east of this line
    DESERT: 400,                 // the desert lies south of this..
    DESERT_WEST: [-420, 400, 166],  // ..and of this line, further west
    GLASS: 415,                  // the Sea of Glass lies south of this..
    GLASS_WEST: [205, 415, 68],     // ..east of this line, and as far as the ocean
    COAST: [[690, 0, 90], [690, -270, -25], [650, 560, 57]],   // the ocean lies beyond all three: east of the first, south of the second, north-east of the last
    ROUND: 190,                  // how far its corners are rounded off
    SEA: { key: 'nw', x: -860, y: -800, r: 400, j: 60 },   // the lesser ocean
    MOUTHS: [[960, -110], [960, 330]],   // where in the ocean the northern and the southern river are bound for
    FRINGE: [28, 22],            // cells of sand between the Sea of Glass and the lands round it, and the ocean, about
    JITTER: 45, TURN: 4,         // (of a border's place, and of its direction in degrees)
    WARP: [190, 0.0032], FAR_WARP: [420, 0.0011],   // how far the borders bend, and how much more far out
    CAPITAL_CLEAR: 270,          // no river within so many cells of its middle
    START_CLEAR: 170,            // nor of the start
};

export class WorldMap {
    constructor(gen, Noise) {
        const W = WORLD_MAP, h = (i, s) => gen._hash(i, 77, 9100 + s) * 2 - 1, rad = Math.PI / 180;
        this.gen = gen;
        this.bendX = new Noise(gen.seed + 91001);
        this.bendY = new Noise(gen.seed + 91002);
        const turn = h(0, 9) * 0.16, [sx, sy] = W.START;   // (the start is not always due west)
        this.centre = { x: Math.round(-(sx * Math.cos(turn) - sy * Math.sin(turn))), y: Math.round(-(sx * Math.sin(turn) + sy * Math.cos(turn))) };
        // a border's own shift, and a line as a side: cells to the right of its direction, looking along it (y runs south)
        const at = (v, i) => v + h(i, 1) * W.JITTER, line = ([x, y, a], i) => { const t = (a + h(i, 2) * W.TURN) * rad; return { x, y, c: Math.cos(t), s: Math.sin(t) }; };
        this.snow = at(W.SNOW, 1); this.desert = at(W.DESERT, 2); this.glass = this.desert + (W.GLASS - W.DESERT);
        this.snowWest = line(W.SNOW_WEST, 3); this.desertWest = line([W.DESERT_WEST[0], this.desert, W.DESERT_WEST[2]], 4); this.glassWest = line(W.GLASS_WEST, 5);
        this.coast = W.COAST.map((l, i) => line(l, 6 + i));
        this.coastShift = h(9, 1) * W.JITTER;
        const q = W.SEA, t = h(50, 3) * Math.PI;
        this.seas = [{ ...q, x: Math.round(this.centre.x + q.x + h(50, 1) * q.j), y: Math.round(this.centre.y + q.y + h(50, 2) * q.j), long: 1.1 + 0.12 * h(50, 4), cos: Math.cos(t), sin: Math.sin(t) }];
        // the two rivers: each from the one ocean to the other, one round either side of the capital
        const [a] = this.seas, c = this.centre, keep = [{ ...c, r: W.CAPITAL_CLEAR }, { x: 0, y: 0, r: W.START_CLEAR }], M = 320;
        this.rivers = W.MOUTHS.map(([mx, my], i) => {
            const b = { x: c.x + mx, y: c.y + my }, side = i ? 1 : -1;
            return {
                key: 'map' + i, a, b, keep,
                // (the wrong side of the capital: of the line from the lesser ocean to it, and on to the east)
                off: (x, y) => side * (x < c.x ? (c.x - a.x) * (y - c.y) - (c.y - a.y) * (x - c.x) : y - c.y) < 0,
                box: [Math.min(a.x, b.x) - M, Math.min(a.y, b.y) - M, Math.max(a.x, b.x) + M, Math.max(a.y, b.y) + M],
            };
        });
    }
    /* cells from the capital, bent: the borders are straight in these */
    _bent(px, py) {
        const [A, f] = WORLD_MAP.WARP, [B, e] = WORLD_MAP.FAR_WARP, g = this.gen, x = px - this.centre.x, y = py - this.centre.y;
        const far = B * Math.max(0, Math.min(1, (Math.hypot(x, y) - 500) / 1200));
        const bend = (n) => A * n.get(px * f + g.offsetX, py * f + g.offsetY) + (far ? far * n.get(px * e + g.offsetX + 700, py * e + g.offsetY + 700) : 0);
        return [x + bend(this.bendX), y + bend(this.bendY)];
    }
    /* the land of a cell; (px, py): the cell as the ragged edges of the biomes have moved it. What the Sea of Glass lies on is desert */
    landAt(px, py) {
        const [x, y] = this._bent(px, py);
        if (y < this.snow && right(this.snowWest, x, y) > 0) return 'SNOWY_MOUNTAINS';
        if (y > this.desert && (x > WORLD_MAP.DESERT_WEST[0] || right(this.desertWest, x, y) < 0)) return 'DESERT';
        return 'PLAINS';
    }
    /* cells into the Sea of Glass from the lands round it, below 0 outside (the ocean apart) */
    glassAt(px, py) {
        const [x, y] = this._bent(px, py);
        return Math.min(y - this.glass, -right(this.glassWest, x, y)) - WORLD_MAP.FRINGE[0];
    }
    /* cells out into the endless ocean, about, below 0 on land; without its gulfs and capes, which Ocean.open makes */
    oceanAt(c, r) {
        const [n, s] = [c - this.centre.x, r - this.centre.y], R = WORLD_MAP.ROUND, [a, b, d] = this.coast;
        const e = [-right(a, n, s), right(b, n, s), -right(d, n, s)].map((v) => v - R), inner = Math.hypot(...e.map((v) => Math.min(0, v)));
        return (inner ? R - inner : R + Math.min(...e)) + this.coastShift;   // (within R of a corner the shore is an arc)
    }
}
const right = (l, x, y) => (y - l.y) * l.c - (x - l.x) * l.s;
