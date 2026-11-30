// shared/world/generators/tentGenerator.js
import { CONFIG } from '../../core/constants.js';
import { biomeFactory } from '../biomeFactory.js';
import { hashString, makeRng, Furnisher } from './houseGenerator.js';

/* The inside of one of a desert fort's tents (TENT_INTERIOR; the fort: world/fortPlanner.js): a very small room of canvas on a straw mat, the
   doorway in the middle of its south side, and grim: a bedroll or two against the back, one guttering lantern, a soldier's stores in the corners,
   bones in the dirt, and now and then a chest.
   Its layout is fixed by the interior id, so a tent is the same every time it is entered.

        W W W W W W W       the room: 7 x 6 cells with its walls (config.room overrides it), so 5 x 3 cells of floor to walk on
        W W W W W W W       (the row under the north wall's face is blocked, as in every interior)
        W . . . . . W
        W . . . . . W
        W . . . . . W
        W W W D W W W       D the doorway; the way out (config.exitObject) is anchored on the row below it */
export class TentGenerator {
    constructor(seed, type, config, interiorId) {
        this.type = type;
        this.config = config;
        this.TILES = CONFIG.TILE_TYPES;
        this.seed = (seed | 0) ^ hashString(interiorId || type || 'tent');
        this.room = { minC: -3, maxC: 3, minR: -5, maxR: 0, ...(config.room || {}) };
        this.bounds = { ...this.room };
        this._furnish();
    }

    /* 'F' floor, 'D' doorway, 'W' wall, 'O' outside */
    _kind(col, row) {
        const b = this.bounds;
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return 'O';
        if (col === 0 && row === b.maxR) return 'D';
        if (col > b.minC && col < b.maxC && row > b.minR && row < b.maxR) return 'F';
        return 'W';
    }

    _furnish() {
        const rand = makeRng(this.seed ^ 0x27d4eb2f), room = this.room;
        const F = new Furnisher((c, r) => this._kind(c, r), this.bounds, this.getEntrySpawnPoint());
        F.reserveDoor({ col: 0, row: room.maxR, dir: 'h' });
        const a = F.area(room);
        // the bedrolls against the back of the tent: one, or two side by side
        const beds = rand() < 0.45 ? 2 : 1;
        const bedCols = rand.shuffle([a.c0, a.c0 + 1, a.c1 - 1, a.c1]);
        let placed = 0;
        for (const c of bedCols) if (placed < beds && F.place(this.config.bed || 'TENT_BEDROLL', c, a.r0 + 1)) placed++;
        F.placeOnRing(room, this.config.lamp || 'TENT_LANTERN', rand);
        for (const id of rand.shuffle(['SACKS', 'CRATE', 'RUINED_BARREL', 'CRATE_SACK', 'BARREL']).slice(0, rand.int(1, 3))) F.placeOnRing(room, id, rand);
        // what the men who slept here left in the dirt
        if (rand() < 0.7) F.placeLitter(room, 'BONE_PILE', rand);
        if (rand() < 0.35 && this.config.skull !== false) F.placeLitter(room, 'DESERT_SKULL', rand);
        if (this.config.lootObject && rand() < (this.config.lootChance ?? 1)) F.placeOnRing(room, this.config.lootObject, rand);
        this.furniture = F;
    }

    getBiomeAt() {
        return biomeFactory.getBiome(this.config.biome || 'TENT_INTERIOR') || biomeFactory.getBiome('HOUSE_INTERIOR');
    }

    getTileAt(col, row) {
        const t = this._kind(col, row);
        if (t === 'F' || t === 'D') return this.TILES[this.config.floorTile];
        if (t === 'W') return this.TILES[this.config.wallTile];
        return this.TILES.LAYER_0;
    }

    getObjectIdAt(col, row) {
        const b = this.bounds;
        // the way out: anchored on the row below the doorway, drawn up over the south wall (as a house's exit door)
        if (col === (this.config.exitDx || 0) && row === b.maxR + 1) return this.config.exitObject || 'HOUSE_EXIT_DOOR';   // (exitDx: a way out wider than the doorway, anchored to its left)
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return null;
        return this.furniture.objectAt(col, row);
    }

    getEntrySpawnPoint() {
        return { col: 0, row: this.bounds.maxR - 1 };
    }

    invalidateTile() {}
}
