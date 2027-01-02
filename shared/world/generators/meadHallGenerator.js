// shared/world/generators/meadHallGenerator.js
import { makeRng, Furnisher, FURNITURE } from './houseGenerator.js';
import { TentGenerator } from './tentGenerator.js';

FURNITURE.MEAD_TABLE = FURNITURE.MEAD_BENCH_1 = FURNITURE.MEAD_BENCH_2 = { w: 3, h: 1 };
FURNITURE.HIGH_SEAT = { w: 3, h: 1, wall: true }; FURNITURE.MEAD_HEARTH = { w: 3, h: 2 };

/* The mead hall of a Panzerian village (MEAD_HALL_INTERIOR; the building: structures.js MEAD_HALL_SPEC): one long room, the same on both sides of the hearth in its middle, as such a hall is.
   Everything is ready: the tables are laid, the fire is laid, the stores are in. Nobody came in, so there is nobody in it, and no light but what falls through the smoke hole.

        . b . . H H H . . k .      H  the chief's high seat (b, k: stores, a chest)
        - - - . . . . . - - -      -  a bench, and under it a table
        T T T . . . . . T T T
        . . . . h h h . . . .      h  the hearth
        - - - . h h h . - - -
        T T T . . . . . T T T
        . . . . . D . . . . .      D  the door */
export class MeadHallGenerator extends TentGenerator {
    constructor(seed, type, config, interiorId) { super(seed, type, { biome: 'HOUSE_INTERIOR', room: { minC: -7, maxC: 7, minR: -12, maxR: 0 }, ...config }, interiorId); }

    _furnish() {
        const rand = makeRng(this.seed ^ 0x27d4eb2f), room = this.room;
        const F = new Furnisher((c, r) => this._kind(c, r), this.bounds, this.getEntrySpawnPoint());
        F.reserveDoor({ col: 0, row: room.maxR, dir: 'h' });
        const a = F.area(room);
        F.place('HIGH_SEAT', -1, a.r0);
        F.place('MEAD_HEARTH', -1, a.r0 + 5);
        const chest = rand() < 0.5 ? a.c0 : a.c1;
        F.place(this.config.lootObject, chest, a.r0);
        for (const left of [-5, 3]) for (const row of [a.r0 + 3, a.r0 + 7]) { F.place('MEAD_TABLE', left, row); F.place(`MEAD_BENCH_${rand.int(1, 2)}`, left, row - 1); }
        for (const id of ['BARREL', 'BARREL', 'SACKS', 'CRATE']) for (const c of rand.shuffle([a.c0, a.c0 + 1, a.c0 + 2, a.c1 - 2, a.c1 - 1, a.c1])) if (F.place(id, c, a.r0)) break;
        for (const c of [a.c0, a.c1]) F.place(rand.pick(['BARREL', 'CRATE', 'SACKS']), c, a.r1);
        this.furniture = F;
    }
}
