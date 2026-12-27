/* THE WORLD MAP - which land lies where, the same in every world, and each without end in its own direction: the capital in the middle of the plains, the
   snowy mountains close to the north of it and on to the north-east, the ocean close to the east and on to the south-east, the desert a long way to the south
   and the south-west, the Namuh Wastes between the desert and the ocean with the Seas of Glass lying in them, the plains on to the west, the Marionette Forest in the
   plains south of the capital, right up against the Blighted March, and the Craters, where the stones fell, on to the
   north-west, all along the mountains. A game begins in the plains south-west of the capital. One river loops round all that from the ocean to the ocean, mostly along the borders, and
   lesser ones branch off it, each to a pool of its own.

   The seed still draws the rest: it shifts every border by up to its JITTER and bends and frays it (WARP, and the biomes' own edges), so no two worlds have the
   same coastlines, mountains, paths or towns.

   All of it is in cells from the capital, x to the east and y to the south. A LINE is [x, y, degrees]: the border through that point running on in that
   direction (0 east, 90 south).

   With ON false the climate decides, as before there was a map (TerrainGenerator._climateAt, ocean.js, castleSites.js, glassSites.js). */
export const WORLD_MAP = {
    ON: true,
    START: [-640, 390],          // where a game begins (the middle of the world's own count of cells, 0,0), from the capital
    SNOW: -590,                  // the mountains lie north of this..
    SNOW_WEST: [-860, -590, 262],   // ..and east of this line
    DESERT: 970,                 // the desert lies south of this..
    DESERT_WEST: [-1080, 970, 166],  // ..and of this line, further west
    WASTES_WEST: [130, 970, 76],     // ..and the Namuh Wastes east of this one, as far as the ocean
    // the Seas of Glass in the Wastes: the first, about where it lies and how far it reaches; the others by a noise of this scale, above so much; none nearer the Wastes' edge than so many cells
    GLASS: [600, 1500, 215], GLASSES: [0.0021, 0.2, 420], GLASS_EDGE: 45,
    COAST: [[700, 0, 90], [700, -490, -25], [670, 1050, 57]],   // the ocean lies beyond all three: east of the first, south of the second, north-east of the last
    ROUND: 190,                  // how far its corners are rounded off
    LOOP: [-1270, 210],          // the river: from the ocean along the mountains, round by here, and back along the desert..
    MOUTHS: [[1030, -400], [1030, 830]],   // ..to the ocean, where it is bound for these
    // the rivers that branch off: [which river (0 and 1 the two halves of the loop, 2.. these, in order), about where it leaves it, where its pool is]
    BRANCHES: [
        [0, [-300, -620], [-480, -1250]], [0, [330, -600], [600, -1160]],          // up into the mountains
        [0, [-1230, 80], [-2080, 60]], [4, [-1600, 100], [-1880, 560]],            // out over the western plains, and one off that
        [1, [-930, 900], [-1420, 1480]], [1, [-250, 930], [-400, 1560]],           // down into the desert
        [0, [-1020, -240], [-860, -40]], [1, [-560, 870], [-240, 660]],            // and in, towards the capital
    ].map(([of, near, to]) => ({ of, near, to })),
    CRATERS: [-1080, -330, 195],      // the Craters lie north of this line..
    CRATERS_EAST: [-1080, -330, 308], // ..and of this one, up to the mountains
    GREATEST: [-1580, -800],     // the greatest crater, where the brightest stone came down
    // the Marionette Forest: the middle of it and how far it reaches either way; and how near the capital's middle it comes (it takes the March's southern edge)
    FOREST: [30, 630, 500, 260], FOREST_NEAR: 440,
    FRINGE: 22,                  // cells between a Sea of Glass and the ocean, about
    JITTER: 45, TURN: 4,         // (of a border's place, and of its direction in degrees)
    WARP: [190, 0.0032], FAR_WARP: [420, 0.0011],   // how far the borders bend, and how much more far out
    CAPITAL_BOX: 404,            // the square the capital and its plateau take (castleLayout.js CAPITAL)
    MARCH: [440, 60],            // the Blighted March: how far it reaches from the capital's middle, and how ragged its edge (elsewhere TerrainGenerator.BLIGHT)
    CAPITAL_CLEAR: 525,          // nothing but plains, no river and no sea within so many cells of its middle
    START_CLEAR: 170,            // nor of the start
};

export class WorldMap {
    constructor(gen, Noise) {
        const W = WORLD_MAP, h = (i, s) => gen._hash(i, 77, 9100 + s) * 2 - 1, rad = Math.PI / 180;
        this.gen = gen;
        this.bendX = new Noise(gen.seed + 91001);
        this.bendY = new Noise(gen.seed + 91002);
        const turn = h(0, 9) * 0.1, [sx, sy] = W.START;   // (the start is not always in quite the same direction)
        this.centre = { x: Math.round(-(sx * Math.cos(turn) - sy * Math.sin(turn))), y: Math.round(-(sx * Math.sin(turn) + sy * Math.cos(turn))) };
        // a border's own shift, and a line as a side: cells to the right of its direction, looking along it (y runs south)
        const at = (v, i) => v + h(i, 1) * W.JITTER, line = ([x, y, a], i) => { const t = (a + h(i, 2) * W.TURN) * rad; return { x, y, c: Math.cos(t), s: Math.sin(t) }; };
        this.snow = at(W.SNOW, 1); this.desert = at(W.DESERT, 2);
        this.snowWest = line(W.SNOW_WEST, 3); this.desertWest = line([W.DESERT_WEST[0], this.desert, W.DESERT_WEST[2]], 4); this.wastesWest = line([W.WASTES_WEST[0], this.desert, W.WASTES_WEST[2]], 5);
        this.coast = W.COAST.map((l, i) => line(l, 6 + i));
        this.coastShift = h(9, 1) * W.JITTER;
        // the Craters, from their near corner; and the square of the land plan (LandPlan) that has the greatest of them
        const cx = at(W.CRATERS[0], 60), cy = at(W.CRATERS[1], 61);
        this.cratersSouth = line([cx, cy, W.CRATERS[2]], 60); this.cratersEast = line([cx, cy, W.CRATERS_EAST[2]], 61);
        this.great = W.GREATEST.map((v, i) => Math.floor((v + 60 * h(62, 1 + i) + (i ? this.centre.y : this.centre.x)) / 80));
        // the river, in two halves: each from its turn in the west to the ocean, one round either side of the capital
        const c = this.centre, keep = [{ ...c, r: W.CAPITAL_CLEAR + 15 }, { x: 0, y: 0, r: W.START_CLEAR }], M = 320, G = 12;
        const a = { x: Math.round((c.x + W.LOOP[0] + 70 * h(50, 1)) / G) * G, y: Math.round((c.y + W.LOOP[1] + 90 * h(50, 2)) / G) * G };
        this.rivers = W.MOUTHS.map(([mx, my], i) => {
            const b = { x: c.x + mx, y: c.y + my }, side = i ? 1 : -1;
            return {
                key: 'map' + i, a, b, keep,
                off: (x, y) => side * (y - (x < c.x ? a.y + (c.y - a.y) * (x - a.x) / (c.x - a.x) : c.y)) < 0,   // (the wrong side of the capital)
                box: [Math.min(a.x, b.x) - M, Math.min(a.y, b.y) - M, Math.max(a.x, b.x) + M, Math.max(a.y, b.y) + M],
            };
        });
        const near = ([x, y], i, d) => ({ x: Math.round(c.x + x + d * h(i, 1)), y: Math.round(c.y + y + d * h(i, 2)) });
        this.branches = W.BRANCHES.map((q, i) => ({ of: q.of, near: near(q.near, 70 + i, 90), to: near(q.to, 90 + i, 80), keep }));
    }
    /* cells from the capital, bent: the borders are straight in these */
    _bent(px, py) {
        const [A, f] = WORLD_MAP.WARP, [B, e] = WORLD_MAP.FAR_WARP, g = this.gen, x = px - this.centre.x, y = py - this.centre.y;
        const far = B * Math.max(0, Math.min(1, (Math.hypot(x, y) - 800) / 1200));
        const bend = (n) => A * n.get(px * f + g.offsetX, py * f + g.offsetY) + (far ? far * n.get(px * e + g.offsetX + 700, py * e + g.offsetY + 700) : 0);
        return [x + bend(this.bendX), y + bend(this.bendY)];
    }
    /* the land of a cell; (px, py): the cell as the ragged edges of the biomes have moved it. What a Sea of Glass lies on is the Wastes */
    landAt(px, py) {
        if (this.forestAt(px, py) > 0) return 'MARIONETTE_FOREST';
        if (Math.hypot(px - this.centre.x, py - this.centre.y) < WORLD_MAP.CAPITAL_CLEAR) return 'PLAINS';
        const [x, y] = this._bent(px, py);
        if (y < this.snow && right(this.snowWest, x, y) > 0) return 'SNOWY_MOUNTAINS';
        if (right(this.cratersSouth, x, y) > 0 && right(this.cratersEast, x, y) < 0) return 'CRATERS';
        if (y > this.desert && right(this.wastesWest, x, y) < 0) return 'NAMUH_WASTES';
        if (y > this.desert && (x > WORLD_MAP.DESERT_WEST[0] || right(this.desertWest, x, y) < 0)) return 'DESERT';
        return 'PLAINS';
    }
    /* how far into the Marionette Forest a cell is, below 0 outside: 1 in its middle */
    forestAt(px, py) {
        const { FOREST: [fx, fy, a, b], FOREST_NEAR, START_CLEAR } = WORLD_MAP, dx = px - this.centre.x, dy = py - this.centre.y;
        if (dy < 200 || Math.abs(dx - fx) > a * 1.5 || Math.abs(dy - fy) > b * 1.5) return -1;
        if (Math.hypot(dx, dy) < FOREST_NEAR || Math.hypot(px, py) < START_CLEAR) return -1;
        const N = this.bendX, w = 0.42 * N.get(px * 0.0042 + 40, py * 0.0042 + 40) + 0.12 * N.get(px * 0.015 + 80, py * 0.015 + 80);
        return 1 + w - Math.hypot((dx - fx) / a, (dy - fy) / b);
    }
    /* plains between the March and the forest: the March's, so that the one begins where the other ends */
    marchAt(c, r) {
        const dx = c - this.centre.x, dy = r - this.centre.y, d = Math.hypot(dx, dy), out = WORLD_MAP.FOREST_NEAR + 30;
        return dy > 200 && d < out && this.forestAt(this.centre.x + dx * out / d, this.centre.y + dy * out / d) > 0;
    }
    /* could any of the Craters lie in a box? (quick, and may say so where there are none) */
    cratersIn(c0, r0) { return c0 < this.centre.x + WORLD_MAP.CRATERS[0] + 1000 && r0 < this.centre.y + WORLD_MAP.CRATERS[1] + 800; }
    /* cells into a Sea of Glass, about, below 0 outside (the ocean apart) */
    glassAt(px, py) {
        const [x, y] = this._bent(px, py), { GLASS: [gx, gy, r], GLASSES: [f, least, cells], GLASS_EDGE } = WORLD_MAP;
        const inside = Math.min(y - this.desert, -right(this.wastesWest, x, y)) - GLASS_EDGE;
        return inside < 0 ? inside : Math.min(inside, Math.max(r - Math.hypot(x - gx, y - gy), cells * (this.bendX.get(px * f + 300, py * f + 300) - least)));
    }
    /* the sea keeps off the capital: cells from where it may begin */
    shore(c, r) { return Math.hypot(c - this.centre.x, r - this.centre.y) - WORLD_MAP.CAPITAL_CLEAR - 25; }
    /* cells out into the endless ocean, about, below 0 on land; without its gulfs and capes, which Ocean.open makes */
    oceanAt(c, r) {
        const [n, s] = [c - this.centre.x, r - this.centre.y], R = WORLD_MAP.ROUND, [a, b, d] = this.coast;
        const e = [-right(a, n, s), right(b, n, s), -right(d, n, s)].map((v) => v - R), inner = Math.hypot(...e.map((v) => Math.min(0, v)));
        return (inner ? R - inner : R + Math.min(...e)) + this.coastShift;   // (within R of a corner the shore is an arc)
    }
}
const right = (l, x, y) => (y - l.y) * l.c - (x - l.x) * l.s;
