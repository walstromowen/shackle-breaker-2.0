/* A house of Vicus Paludis that the player goes into (world/paludis.js): a house like any other (HouseGenerator), but its hearth is out and its candles burn cold, nobody has left anything
   worth taking, and the mad lie dead on the floor of the hall, two to four of them, where they fell (DEAD_FOLK_<n>).
     PALUDIS_HOUSE          one searched for survivors (HOUSES): on the long table in the middle of the hall lies a letter from the governor (PALUDIS_TABLE_LETTER:
                            story/encounters/story/paludisLetters.js).
     PALUDIS_CELLAR_HOUSE   any other, the mansion's cellar under one of them (config.rug): in the back room a rug, and under it bare boards, or the way down
                            (PALUDIS_RUG: story/encounters/story/paludisCellar.js). */
import { HouseGenerator, FURNITURE } from './houseGenerator.js';

FURNITURE.PALUDIS_TABLE_LETTER = FURNITURE.TABLE_LONG;
FURNITURE.PALUDIS_RUG = FURNITURE.PALUDIS_RUG_STILL = { w: 2, h: 2 };   // (kept clear all round, as if it were solid: it may turn out to be a hole)
const COLD = { CANDELABRA: 'CANDELABRA_COLD', FIREPLACE: 'FIREPLACE_DEAD', SMALL_TABLE: 'SMALL_TABLE_DARK' };

export class QuietHouseGenerator extends HouseGenerator {
    /* the hall is always big enough for the table, the dead and the way past them */
    _tryLayout(rand, simple) {
        const L = super._tryLayout(rand, simple), h = L && L.room1;
        return h && h.maxC >= 4 && h.maxR >= 4 ? L : null;
    }
    _generateLayout(seed) {
        for (let i = 0; i < 20; i++) { const L = super._generateLayout(seed + i * 7919); if (L) return L; }
        return new HouseGenerator(1, 'HOUSE_INTERIOR', { ...this.config }, 'quiet').layoutState;
    }
    _furnishHall(F, hall, rand) {
        const a = F.area(hall), table = this.config.rug ? 'TABLE_LONG' : 'PALUDIS_TABLE_LETTER';
        F.place('DOORMAT', 0, hall.maxR - 1);
        // the table, a step back from the middle, its chairs still pushed in
        const row = a.r0 + 2, at = [-1, 0, -2, 1, -3, 2].find((c) => F.place(table, c, row));
        this.letterAt = at === undefined || this.config.rug ? null : [at, row];
        if (at !== undefined) for (const c of [at, at + 1]) F.place('CHAIR', c, row - 1);
        F.placeOnNorthWall(hall, 'FIREPLACE', rand, rand.int(-3, 3));
        F.placeOnNorthWall(hall, 'BOOKSHELF', rand);
        for (const c of [a.c0, a.c1]) F.place('CANDELABRA', c, a.r0 + 2);
        F.placeOnRing(hall, 'POTTED_PLANT', rand);
        this._layDead(F, [hall], 2 + rand.int(0, 2), rand);
    }
    /* the rug first, as near the middle of the room behind the hall as it will go */
    _furnishRoom(F, room, rand) {
        if (this.config.rug && room === this.layoutState.rooms[1]) {
            const a = F.area(room), cx = (a.c0 + a.c1) / 2, cy = (a.r0 + a.r1) / 2, spots = [];
            for (let r = a.r0 + 1; r < a.r1; r++) for (let c = a.c0; c < a.c1; c++) spots.push([c, r, Math.hypot(c + 0.5 - cx, r - 0.5 - cy)]);
            const spot = spots.sort((p, q) => p[2] - q[2]).find(([c, r]) => F.place(this.config.rug, c, r));
            this.rugAt = spot ? [spot[0], spot[1]] : null;
            if (spot) for (let y = -2; y <= 1; y++) for (let x = -1; x <= 2; x++) { F.reserve(spot[0] + x, spot[1] + y); F.ground.add(`${spot[0] + x},${spot[1] + y}`); }
        }
        super._furnishRoom(F, room, rand);
    }
    _furnish(L, seed) {
        super._furnish(L, seed);
        for (const [at, id] of this.furniture.items) if (COLD[id]) this.furniture.items.set(at, COLD[id]);
    }
}
