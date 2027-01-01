/* A house of Vicus Paludis that the player searches for survivors (PALUDIS_HOUSE, world/paludis.js HOUSES): a house like any other (HouseGenerator), but its hearth is out and its candles
   burn cold, nobody has left anything worth taking, and the people who lived in it are laid out on the floor of the hall, two to four of them side by side (LAID_OUT_<n>). On the long
   table in the middle of the hall lies a letter from the governor (PALUDIS_TABLE_LETTER: story/encounters/story/paludisLetters.js). */
import { HouseGenerator, FURNITURE } from './houseGenerator.js';

const PEOPLE = 6;
FURNITURE.PALUDIS_TABLE_LETTER = FURNITURE.TABLE_LONG;
const COLD = { CANDELABRA: 'CANDELABRA_COLD', FIREPLACE: 'FIREPLACE_DEAD', SMALL_TABLE: 'SMALL_TABLE_DARK' };
const k = (c, r) => c + ',' + r;

export class QuietHouseGenerator extends HouseGenerator {
    /* the hall is always big enough for the table, the people laid out and the way past them */
    _tryLayout(rand, simple) {
        const L = super._tryLayout(rand, simple), h = L && L.room1;
        return h && h.maxC >= 4 && h.maxR >= 4 ? L : null;
    }
    _generateLayout(seed) {
        for (let i = 0; i < 20; i++) { const L = super._generateLayout(seed + i * 7919); if (L) return L; }
        return new HouseGenerator(1, 'HOUSE_INTERIOR', { ...this.config }, 'quiet').layoutState;
    }
    _furnishHall(F, hall, rand) {
        const a = F.area(hall), n = 2 + rand.int(0, 2), people = rand.shuffle([...Array(PEOPLE).keys()]), side = rand() < 0.5 ? -1 : 1;
        F.place('DOORMAT', 0, hall.maxR - 1);
        // the table, a step back from the middle, its chairs still pushed in
        const row = a.r0 + 2, at = [-1, 0, -2, 1, -3, 2].find((c) => F.place('PALUDIS_TABLE_LETTER', c, row));
        this.letterAt = at === undefined ? null : [at, row];
        if (this.letterAt) for (const c of [at, at + 1]) F.place('CHAIR', c, row - 1);
        // them: in a row below it, to one side of the way in from the door; nothing else is put down on them
        this.laidOut = [];
        const lying = (c, r) => c >= a.c0 && c <= a.c1 && r - 1 > row && F.free(c, r) && F.kind(c, r - 1) === 'F' && !F.solid.has(k(c, r - 1));
        const rows = []; for (const r of [a.r1, a.r1 - 1]) for (const s of [side, -side]) for (const from of [2, 1]) { const cells = []; for (let i = 0; i < n && lying(s * (from + i), r); i++) cells.push([s * (from + i), r]); rows.push(cells); }
        rows.sort((p, q) => q.length - p.length)[0].forEach(([c, r], i) => { F.items.set(k(c, r), `LAID_OUT_${people[i] + 1}`); this.laidOut.push([c, r]); F.reserve(c, r); F.reserve(c, r - 1); });
        F.placeOnNorthWall(hall, 'FIREPLACE', rand, rand.int(-3, 3));
        F.placeOnNorthWall(hall, 'BOOKSHELF', rand);
        for (const c of [a.c0, a.c1]) F.place('CANDELABRA', c, a.r0 + 2);
        F.placeOnRing(hall, 'POTTED_PLANT', rand);
    }
    _furnish(L, seed) {
        super._furnish(L, seed);
        for (const [at, id] of this.furniture.items) if (COLD[id]) this.furniture.items.set(at, COLD[id]);
    }
}
