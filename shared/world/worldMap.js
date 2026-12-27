/* THE WORLD MAP - which land lies where, the same in every world, and each without end in its own direction: the capital in the middle of the plains, the
   snowy mountains close to the north of it and on to the north-east, the ocean close to the east and on to the south-east, the plains on to the west and all round to the south of where a game begins, and the Craters,
   where the stones fell, on to the north-west, all along the mountains. Three lands share the south, and meet at a point below the capital: the Marionette Forest
   long and broad across the top of it, from the western plains to the ocean and right up against the Blighted March; the desert to the south-west; and the Namuh
   Wastes to the south and the south-east as far as the ocean, walled in on every side, against the other two and against the ocean, by the Glass Glacier (the sand at the land's edge, fused when Infernus's use of the artifact burned Namuh: docs/story.md), one sheer wall of glass with no way through it (LandPlan GLACIER). The
   Blighted March lies all round the capital, north to the mountains and east to the ocean. A game begins in the plains south-west of the capital. One river loops round all that from the ocean to the ocean, mostly along the borders, and
   lesser ones branch off it, each to a pool of its own.

   The seed still draws the rest: it shifts every border by up to its JITTER and bends and frays it (WARP, and the biomes' own edges), so no two worlds have the
   same coastlines, mountains, paths or towns.

   All of it is in cells from the capital, x to the east and y to the south. A LINE is [x, y, degrees]: the border through that point running on in that
   direction (0 east, 90 south).

   With ON false the climate decides, as before there was a map (TerrainGenerator._climateAt, ocean.js, castleSites.js, glassSites.js). */
import { gameState } from '../core/gameState.js';

export const WORLD_MAP = {
    ON: true,
    START: [-640, 390],          // where a game begins (the middle of the world's own count of cells, 0,0), from the capital
    SNOW: -590,                  // the mountains lie north of this..
    SNOW_WEST: [-860, -590, 262],   // ..and east of this line
    DESERT: 1650,                // the desert lies south of this (where the forest does not reach over it)..
    DESERT_WEST: [-1080, 1650, 163],  // ..and of this line, further west
    WASTES_WEST: [20, 1650, 121],     // ..and the Namuh Wastes south-east of this one, as far as the ocean
    GLASS: [230, 60, 0.0038],    // the Glass Glacier, all along the Wastes' border with the forest and the desert and all along their coast, without end: how broad, how much more or less, and that noise's scale
    COAST: [[700, 0, 90], [700, -490, -25], [670, 1050, 57]],   // the ocean lies beyond all three: east of the first, south of the second, north-east of the last
    ROUND: 190,                  // how far its corners are rounded off
    LOOP: [-1270, 210],          // the river: from the ocean along the mountains, round by here, and back along the desert..
    MOUTHS: [[1030, -400], [1030, 830]],   // ..to the ocean, where it is bound for these
    // the rivers that branch off: [which river (0 and 1 the two halves of the loop, 2.. these, in order), about where it leaves it, where its pool is]
    BRANCHES: [
        [0, [-300, -620], [-480, -1250]], [0, [330, -600], [600, -1160]],          // up into the mountains
        [0, [-1230, 80], [-2080, 60]], [4, [-1600, 100], [-1880, 560]],            // out over the western plains, and one off that
        [1, [-1080, 720], [-1540, 2100]], [1, [-420, 860], [-760, 2320]],          // down into the desert
        [0, [-1020, -240], [-860, -40]], [1, [240, 760], [330, 1700]],             // in, towards the capital; and deep into the forest
    ].map(([of, near, to]) => ({ of, near, to })),
    CRATERS: [-1080, -330, 195],      // the Craters lie north of this line..
    CRATERS_EAST: [-1080, -330, 308], // ..and of this one, up to the mountains
    GREATEST: [-1580, -800],     // the greatest crater, where the brightest stone came down
    // the Marionette Forest: its corners, the last four the point it comes down to, where the desert and the Wastes meet; how far its edge wanders from them, at two
    // scales; and how near the capital's middle it comes (it takes the March's southern edge)
    FOREST: [[-1560, 1240], [-1120, 1040], [-700, 860], [-420, 640], [-230, 480], [330, 480], [560, 530], [1600, 560], [1600, 1930], [900, 1950], [60, 2300], [-640, 1950], [-1240, 1740]],
    FOREST_EDGE: [[85, 0.0042], [24, 0.015]], FOREST_NEAR: 560,
    JITTER: 45, TURN: 4,         // (of a border's place, and of its direction in degrees)
    WARP: [190, 0.0032], FAR_WARP: [420, 0.0011],   // how far the borders bend, and how much more far out
    CAPITAL_BOX: 404,            // the square the capital and its plateau take (castleLayout.js CAPITAL)
    MARCH: [560, 60],            // the Blighted March: how far it reaches from the capital's middle, and how ragged its edge (elsewhere TerrainGenerator.BLIGHT)..
    MARCH_NORTH: 1050,           // ..but to the north and the east all the plains there are, as far as the mountains, the ocean, and so far up the coast between them
    CAPITAL_CLEAR: 525,          // nothing but plains, no river and no sea within so many cells of its middle
    START_CLEAR: 170,            // nor of the start
};

/** Is there a Namuh in the world being played? (none in one begun before its land was planned: no Glass Glacier, no act IV) */
export const worldHasNamuh = () => WORLD_MAP.ON && !(gameState.world && gameState.world.guided === false);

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
    /* cells into the Wastes from the desert's side, below 0 in the desert: a border that bends less than the others, so that it never folds back on itself, and
       what lies along it (glassAt) is one unbroken band */
    _wastes(px, py, x, y) { const u = px - this.centre.x, v = py - this.centre.y; return -right(this.wastesWest, u + 0.45 * (x - u), v + 0.45 * (y - v)); }
    /* the land of a cell; (px, py): the cell as the ragged edges of the biomes have moved it. What the Glass Glacier lies on is the Wastes */
    landAt(px, py) {
        if (this.forestAt(px, py) > 0) return 'MARIONETTE_FOREST';
        if (Math.hypot(px - this.centre.x, py - this.centre.y) < WORLD_MAP.CAPITAL_CLEAR) return 'PLAINS';
        const [x, y] = this._bent(px, py);
        if (y < this.snow && right(this.snowWest, x, y) > 0) return 'SNOWY_MOUNTAINS';
        if (right(this.cratersSouth, x, y) > 0 && right(this.cratersEast, x, y) < 0) return 'CRATERS';
        if (y > this.desert && this._wastes(px, py, x, y) > 0) return 'NAMUH_WASTES';
        if (y > this.desert && (x > WORLD_MAP.DESERT_WEST[0] || right(this.desertWest, x, y) < 0)) return 'DESERT';
        return 'PLAINS';
    }
    /* cells into the Marionette Forest, about, below 0 outside */
    forestAt(px, py) {
        const { FOREST: P, FOREST_EDGE: [[A, f], [B, e]], FOREST_NEAR, START_CLEAR } = WORLD_MAP, x = px - this.centre.x, y = py - this.centre.y, OUT = 330;
        if (y < P[4][1] - OUT || y > P[10][1] + OUT || x < P[0][0] - OUT || x > P[7][0] + OUT) return -OUT;
        if (Math.hypot(x, y) < FOREST_NEAR || Math.hypot(px, py) < START_CLEAR) return -1;
        let d = Infinity, inside = false;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
            const [ax, ay] = P[i], [bx, by] = P[j], ex = bx - ax, ey = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
            d = Math.min(d, Math.hypot(x - ax - u * ex, y - ay - u * ey));
            if (ay > y !== by > y && x < ax + ex * (y - ay) / ey) inside = !inside;
        }
        if (d > A + B) return inside ? d : -d;
        const N = this.bendX;
        return (inside ? d : -d) + A * N.get(px * f + 40, py * f + 40) + B * N.get(px * e + 80, py * e + 80);
    }
    /* plains that are the March's, beyond the round of it: up to the mountains and the ocean (not its islands), and those between it and the forest, so that the
       one begins where the other ends */
    marchAt(c, r) {
        const dx = c - this.centre.x, dy = r - this.centre.y, d = Math.hypot(dx, dy), out = WORLD_MAP.FOREST_NEAR + 30, { MARCH: [R], MARCH_NORTH } = WORLD_MAP;
        if (dx > -R - 130 && dy > -MARCH_NORTH - 130 && dy < 1300 && (dy < 0 || dx > 0)) {
            const N = this.bendY, rag = 90 * N.get(c * 0.0065 + 160, r * 0.0065 + 160) + 26 * N.get(c * 0.03 + 200, r * 0.03 + 200);
            if (dx > -R + rag * Math.min(1, -dy / 200) && dy > -MARCH_NORTH + rag && this.gen.ocean.open(c, r) <= 12) return true;   // (its islands lie further out)
        }
        return dy > 200 && d < out && this.forestAt(this.centre.x + dx * out / d, this.centre.y + dy * out / d) > 0;
    }
    /* could any of the Craters lie in a box? (quick, and may say so where there are none) */
    cratersIn(c0, r0) { return c0 < this.centre.x + WORLD_MAP.CRATERS[0] + 1000 && r0 < this.centre.y + WORLD_MAP.CRATERS[1] + 800; }
    /* cells into the Glass Glacier, about, below 0 outside: the outer edge of the Wastes, all the way round, along the ocean too */
    glassAt(px, py) {
        const [x, y] = this._bent(px, py), [wide, more, f] = WORLD_MAP.GLASS, land = Math.min(y - this.desert, this._wastes(px, py, x, y), -this.forestAt(px, py));
        const sea = land <= 0 ? 0 : Math.max(1, -this.gen.ocean.open(px, py)), inside = Math.min(land, sea, Math.max(1, -this.oceanAt(px, py) - 110));   // (no thinner behind a gulf than elsewhere)
        return inside <= 0 || inside > wide + more ? -1 : Math.min(inside, wide + more * this.bendX.get(px * f + 300, py * f + 300) - inside);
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
