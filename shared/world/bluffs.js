/* BLUFFS - knobs of rock one level higher than the plateau they stand on, right at its south edge, so that the cliff below them is two tall. The plateau's
   last row is then the one-row step the top level's face runs on down over (a pack's cliffExtStep: one taller wall).

   A cave mouth is only ever cut into such a wall (WorldManager._isCaveMouth), so the whole of it fits in the rock. An anchor (a, r) is a mouth's: the left
   one of its three cells of ground, with r - 1 the foot of the face, r - 2 the step and r - 3 the bluff's last row. Every 4th column can be one.

   Which straight stretches of cliff have a bluff comes from the seed (the biome's CAVE_ENTRANCE rule, `chance`; a few more have no cave). Not in a world
   begun before there were any (gameState.world.tallTerrain). */
import { BIOME_DEFINITIONS } from './biomeDefinitions.js';
import { CONFIG } from '../core/constants.js';

export const BLUFFS = {
    ON: true,
    CAVE: { default: 2.6, SNOWY_MOUNTAINS: 1.6 },   // a stretch of cliff has a bluff with a cave this many times its biome's `chance` (not every stretch has the room for one)
    BARE: 1.0,       // and one without a cave this many times
    SIDE: 4, MIN_SIDE: 1,   // cells it reaches past the mouth's three on either side, at the most and at the least
    DEEP: 6, MIN_DEEP: 2,   // rows of it
};
const TOP = 7;       // the highest level there is

export class Bluffs {
    constructor(terrain) {
        this.terrain = terrain;
        this._bluffs = new Map();
        this._chance = new Map();
    }
    /* the share of cliffs with a cave in a biome (its CAVE_ENTRANCE rule), 0 where its cliffs have no two-tall face to draw */
    _chanceOf(id) {
        let v = this._chance.get(id);
        if (v === undefined) {
            const b = BIOME_DEFINITIONS[id], rule = b && b.mapObjects && (b.mapObjects[CONFIG.TILE_TYPES.LAYER_2] || []).find((r) => r.id === 'CAVE_ENTRANCE');
            this._chance.set(id, (v = rule && b.blobTileset && b.blobTileset.cliffExtStep ? rule.chance : 0));
        }
        return v;
    }
    /* the bluff over an anchor: { x0, x1, y0, y1, cx, cy (the corner that is cut off it, a cell or two), cave } or null */
    at(a, r) {
        if ((a & 3) !== 0) return null;
        const k = a * 4194304 + r;
        let b = this._bluffs.get(k);
        if (b === undefined) { this._bluffs.set(k, null); this._bluffs.set(k, (b = this._make(a, r))); }
        return b;
    }
    _make(a, r) {
        const t = this.terrain, roll = t._hash(a, r, 611), most = 0.1 * (BLUFFS.CAVE.default + BLUFFS.BARE);   // (no biome's rule has a higher chance than that)
        if (roll >= most) return null;
        const g = t._smoothLevel(a + 1, r, 4);
        if (g < 2 || g + 2 > TOP) return null;
        const L = (c, y) => t._smoothLevel(c, y, 4);
        // a straight stretch, five cells of it at least
        for (const c of [a + 1, a, a + 2, a - 1, a + 3]) if (L(c, r - 1) !== g || L(c, r) !== g || L(c, r - 2) !== g + 1 || L(c, r - 3) !== g + 1 || L(c, r - 4) !== g + 1) return null;
        const id = t.getBiomeAt(a + 1, r).id, chance = this._chanceOf(id), caves = chance * (BLUFFS.CAVE[id] || BLUFFS.CAVE.default);
        if (roll >= caves + chance * BLUFFS.BARE) return null;
        // as wide and as deep as there is room for, up to what it wants: its rows and the step below it on the plateau, and a cell round it no lower than that
        const ok = (c, y) => L(c, y) >= g + 1 && t.castles.levelAt(c, y) < 0;
        const column = (c, deep) => { for (let y = r - 2; y >= r - 3 - deep; y--) if (!ok(c, y)) return false; return true; };
        const want = (salt, lo, hi) => lo + Math.floor(t._hash(a, r, salt) * (hi - lo + 1));
        let deep = 0;
        const wantDeep = want(612, 3, BLUFFS.DEEP);
        for (let d = 1; d <= wantDeep; d++) { let row = true; for (let c = a - 1; c <= a + 3 && row; c++) row = ok(c, r - 3 - d); if (!row) break; deep = d; }   // (d: the row behind it)
        if (deep < BLUFFS.MIN_DEEP) return null;
        let x0 = a - BLUFFS.MIN_SIDE, x1 = a + 2 + BLUFFS.MIN_SIDE;
        const w0 = a - want(613, 2, BLUFFS.SIDE), w1 = a + 2 + want(614, 2, BLUFFS.SIDE);
        while (x0 > w0 && column(x0 - 1, deep)) x0--;
        while (x1 < w1 && column(x1 + 1, deep)) x1++;
        const y1 = r - 3, y0 = y1 - deep + 1;
        for (const [c, y] of [[x0, y0], [x1, y0], [x0, r], [x1, r]]) if (t.getBiomeAt(c, y).id !== id) return null;
        const cut = deep > 2 && x1 - x0 >= 6 ? want(615, 0, 3) : 0;   // 1: its west corner at the back, 2: its east one
        return { x0, x1, y0, y1, cut, cave: roll < caves, biome: id };
    }
    /* has the cell been raised by a bluff? (level: what the land has there without it) */
    raised(c, r, level) {
        if (level < 3 || level >= TOP) return false;
        for (let a = (c - 2 - BLUFFS.SIDE + 3) & ~3; a <= c + BLUFFS.SIDE; a += 4) for (let y = r + 3; y <= r + 2 + BLUFFS.DEEP; y++) {
            const b = this.at(a, y);
            if (!b || c < b.x0 || c > b.x1 || r < b.y0 || r > b.y1) continue;
            if (r === b.y0 && ((b.cut === 1 && c < b.x0 + 2) || (b.cut === 2 && c > b.x1 - 2))) continue;
            return true;
        }
        return false;
    }
    /* is there a bluff over the anchor that wants a cave in its wall? */
    caveAt(a, r) { const b = this.at(a, r); return !!b && b.cave; }
}
