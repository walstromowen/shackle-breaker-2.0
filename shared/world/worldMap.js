/* THE WORLD MAP - which land lies where, the same in every world: the capital in the middle, the snowy mountains in the north and the north-east, the desert
   in the south and the south-west, the Sea of Glass in the south-east, an ocean in the north-west and one in the far south-east, and plains in the west,
   where every game begins, in the east and all round the capital.

   The seed still draws the rest: it shifts every place by up to its JITTER, and bends and frays every border and shore (WARP, and the biomes' own edges), so
   no two worlds have the same coastlines, mountains, paths or towns.

   PLACES are where the lands have their hearts, in cells from the capital (x to the east, y to the south): a cell is of the land whose heart is nearest, each
   heart's pull (w) taken off. Past the last of them each land simply goes on: the world has no edge.

   With ON false the climate decides, as before there was a map (TerrainGenerator._climateAt, ocean.js, castleSites.js, glassSites.js). */
export const WORLD_MAP = {
    ON: true,
    START: [-430, 0],       // where a game begins (the middle of the world's own count of cells, 0,0), from the capital
    PLACES: [
        { land: 'PLAINS', x: 0, y: 0, w: 80, j: 0 },
        { land: 'SNOWY_MOUNTAINS', x: 0, y: -800, w: 0, j: 70 },
        { land: 'SNOWY_MOUNTAINS', x: 700, y: -620, w: 0, j: 80 },
        { land: 'DESERT', x: 0, y: 800, w: 0, j: 70 },
        { land: 'DESERT', x: -700, y: 680, w: 0, j: 80 },
        { land: 'PLAINS', x: -780, y: -20, w: 0, j: 60 },
        { land: 'PLAINS', x: 820, y: 0, w: 0, j: 80 },
        { land: 'PLAINS', x: -860, y: -800, w: 0, j: 0 },   // the shores of the two oceans
        { land: 'PLAINS', x: 1040, y: 1000, w: 0, j: 0 },
    ],
    SEAS: [{ key: 'nw', x: -860, y: -800, r: 400, j: 60 }, { key: 'se', x: 1040, y: 1000, r: 400, j: 60 }],
    GLASS: { x: 480, y: 510, r: 150, j: 40 },
    WARP: [200, 0.0032],
    CAPITAL_CLEAR: 270,     // no river within so many cells of its middle
    START_CLEAR: 170,       // nor of the start
};

export class WorldMap {
    constructor(gen, Noise) {
        const W = WORLD_MAP, h = (i, s) => gen._hash(i, 77, 9100 + s) * 2 - 1;
        this.gen = gen;
        this.bendX = new Noise(gen.seed + 91001);
        this.bendY = new Noise(gen.seed + 91002);
        const turn = h(0, 9) * 0.22, [sx, sy] = W.START;   // (the start is not always due west)
        this.centre = { x: Math.round(-(sx * Math.cos(turn) - sy * Math.sin(turn))), y: Math.round(-(sx * Math.sin(turn) + sy * Math.cos(turn))) };
        const put = (p, i) => ({ ...p, x: Math.round(this.centre.x + p.x + h(i, 1) * p.j), y: Math.round(this.centre.y + p.y + h(i, 2) * p.j) });
        this.places = W.PLACES.map(put);
        this.glass = put(W.GLASS, 40);
        this.seas = W.SEAS.map((p, i) => { const t = h(50 + i, 3) * Math.PI; return { ...put(p, 50 + i), long: 1.1 + 0.12 * h(50 + i, 4), cos: Math.cos(t), sin: Math.sin(t) }; });
        // the two rivers: each from the one ocean to the other, one round either side of the capital
        const [a, b] = this.seas, keep = [{ ...this.centre, r: W.CAPITAL_CLEAR }, { x: 0, y: 0, r: W.START_CLEAR }, { x: this.glass.x, y: this.glass.y, r: this.glass.r + 70 }];
        this.rivers = [1, -1].map((side) => ({ key: 'map' + side, a, b, side, keep, box: [Math.min(a.x, b.x) - 200, Math.min(a.y, b.y) - 200, Math.max(a.x, b.x) + 200, Math.max(a.y, b.y) + 200] }));
    }
    /* the land of a cell; (px, py): the cell as the ragged edges of the biomes have moved it */
    landAt(px, py) {
        const [A, f] = WORLD_MAP.WARP, g = this.gen, x = px + A * this.bendX.get(px * f + g.offsetX, py * f + g.offsetY), y = py + A * this.bendY.get(px * f + g.offsetX, py * f + g.offsetY);
        if (Math.hypot(px - this.glass.x, py - this.glass.y) < this.glass.r + 60) return 'DESERT';   // (what the Sea of Glass lies on)
        let best = Infinity, land = 'PLAINS';
        for (const p of this.places) { const d = Math.hypot(x - p.x, y - p.y) - p.w; if (d < best) { best = d; land = p.land; } }
        return land;
    }
}
