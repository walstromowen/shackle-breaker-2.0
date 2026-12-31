// src/world/generators/CraftingHouseGenerator.js
import { CONFIG } from '../../core/constants.js';
import { biomeFactory } from '../biomeFactory.js';
import { hashString, makeRng, Furnisher, FURNITURE } from './houseGenerator.js';

/* A workshop: a single room (9 x 8 cells), or with config.shop two, the shop the door opens on and, through a doorway in its north wall, a larger workshop
   behind it, with room on its floor for three parties of three and what is played out before them. The crafting stations stand against the workshop's north wall. config.craftingStations lists several (the village workshop
   has them all, in a row in the middle of the wall); config.craftingStation names a single one, and then the room is dressed for that trade: a hearth
   and barrels for the smith, crates and shelves for the carpenter, and so on (read from the interior type or from the station's id). The layout and
   the dressing are fixed by the interior id. */
export class CraftingHouseGenerator {
    constructor(seed, type, config, interiorId) {
        this.type = type;
        this.config = config;
        this.TILES = CONFIG.TILE_TYPES;
        this.seed = (seed | 0) ^ hashString(interiorId || type || 'workshop');
        this.shop = config.shop ? { minC: -7, maxC: 7, minR: -7, maxR: 0 } : null;                                // the front room
        this.room = this.shop ? { minC: -7, maxC: 7, minR: -19, maxR: -7 } : { minC: -4, maxC: 4, minR: -7, maxR: 0 };   // the workshop (they share the wall between)
        this.bounds = this.shop ? { ...this.room, maxR: this.shop.maxR } : { ...this.room };
        if (this.shop) this.sceneRow = this.room.maxR - 3;   // what waits in the workshop begins this far in (OverworldController.sameRoom): the rest of a party has the floor behind
        this._furnish();
    }

    _trade() {
        const key = String(this.type || '') + ' ' + String(this.config.craftingStation || '');
        if (/WORKSHOP/i.test(this.type || '') || (this.config.craftingStations || []).length > 1) return 'workshop';
        if (/BLACKSMITH|ANVIL|FORGE/i.test(key)) return 'smith';
        if (/CARPENTER/i.test(key)) return 'carpenter';
        if (/MASON|STONE/i.test(key)) return 'mason';
        if (/TAILOR/i.test(key)) return 'tailor';
        return 'generic';
    }

    /* 'F' floor, 'D' doorway, 'W' wall, 'O' outside */
    _kind(col, row) {
        const b = this.bounds;
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return 'O';
        if (col === 0 && (row === b.maxR || row === this.room.maxR)) return 'D';
        if (col > b.minC && col < b.maxC && row > b.minR && row < b.maxR && row !== this.room.maxR) return 'F';
        return 'W';
    }

    _furnish() {
        const rand = makeRng(this.seed ^ 0x85ebca6b), room = this.room, trade = this._trade();
        const spawn = this.getEntrySpawnPoint();
        const F = new Furnisher((c, r) => this._kind(c, r), this.bounds, spawn);
        F.reserveDoor({ col: 0, row: room.maxR, dir: 'h' });
        if (this.shop) F.reserveDoor({ col: 0, row: this.shop.maxR, dir: 'h' });
        const a = F.area(room), cx = (a.c0 + a.c1) / 2, cy = (a.r0 + a.r1) / 2;
        this.stationPos = null;

        // (config.rugs: the rugs it may have, [] for none; config.doormat: false for none; config.lamp: what lights it, in two corners; config.litter:
        //  what lies on the floor besides. The crafting tent of a desert fort is bare and grim inside.)
        if (this.config.doormat !== false) F.place('DOORMAT', 0, this.bounds.maxR - 1);
        const rugs = this.config.rugs || ['RUG_SMALL', 'RUG_GREEN', 'RUG_LONG'];
        const rug = rugs.length ? rand.pick(rugs) : null;
        if (rug) F.placeRugNear(room, rug, cx, cy + 1);
        // a work table in the middle of the floor with a stool at each end
        const spots = [];
        for (let r = a.r0 + 2; r <= a.r1 - 1; r++) for (let c = a.c0 + 1; c + 1 <= a.c1 - 1; c++) spots.push([c, r, Math.abs(c + 0.5 - cx) + Math.abs(r - cy - 0.5)]);
        spots.sort((p, q) => p[2] - q[2]);
        // (with a shop in front, who works here stands before the table, face to face with whoever comes in at the doorway, and the floor between them stays
        //  clear, so that he can walk down it to them and back again: story/encounters/story/hoodedStranger.js, the first meeting)
        const front = this.shop ? [0, a.r0 + 3] : null;
        if (front) { spots.unshift(...(rand() < 0.5 ? [-1, 0] : [0, -1]).map((c) => [c, front[1] - 1, 0])); for (let r = front[1]; r < room.maxR; r++) for (let c = -4; c <= 4; c++) F.reserve(c, r); }
        for (const [c, r] of spots) if (F.place('TABLE_LONG', c, r)) { if (rand() < 0.7) F.place('STOOL', c - 1, r); if (rand() < 0.7) F.place('STOOL', c + 2, r); break; }

        // the stations: against the north wall, in the middle, with room to stand in front of each
        const row = a.r0;
        const stations = this.config.craftingStations || (this.config.craftingStation ? [this.config.craftingStation] : []);
        this.stationPositions = [];
        if (stations.length === 1) {
            for (const c of [0, 1, -1, 2, -2]) if (F.place(stations[0], c, row)) { this.stationPos = [c, row]; this.stationPositions.push([c, row]); break; }
        } else if (stations.length > 1) {
            /* a centred row, one cell each; a station whose cell is taken goes to the nearest free cell of the wall row */
            const first = -Math.floor((stations.length - 1) / 2);
            stations.forEach((id, i) => {
                const slots = [first + i];
                for (let d = 1; d <= a.c1 - a.c0; d++) slots.push(first + i - d, first + i + d);
                for (const c of slots) {
                    if (c < a.c0 || c > a.c1) continue;
                    if (F.place(id, c, row)) { this.stationPositions.push([c, row]); break; }
                }
            });
            if (this.stationPositions.length) this.stationPos = this.stationPositions[Math.floor(this.stationPositions.length / 2)];
        }
        // the floor in front of each station is kept clear: nothing set down later (a barrel, a crate, the quest giver) stands where the player
        // works it (the enchanter's table, in the corner, has no other side to be reached from)
        for (const [c, r] of this.stationPositions) F.reserve(c, r + 1);
        const sc = this.stationPos ? this.stationPos[0] : 0;
        // the quest giver (config.questGiver: the one workshop he lives in, or a list of those who are there: Mentoras's camp of act 3, story/heroes.js),
        // standing beside the work table, facing the door; each in the next free place
        // Two facing each other (ids ..._LEFT, then ..._RIGHT: the desert tent once Codey is back): on one row, a few steps apart, the first on the right
        const ids = [].concat(this.config.questGiver || []);
        if (ids.length === 2 && /_LEFT$/.test(ids[0]) && /_RIGHT$/.test(ids[1])) {
            const pairs = [];
            for (let r = a.r0 + 2; r <= a.r1 - 1; r++) for (let cl = a.c0; cl <= a.c1; cl++) for (let cr = cl + 2; cr <= Math.min(a.c1, cl + 5); cr++)
                pairs.push([cl, cr, r, Math.abs((cl + cr) / 2 - cx) + Math.abs(cr - cl - 3) + 0.5 * Math.abs(r - cy)]);
            pairs.sort((p, q) => p[3] - q[3] || p[2] - q[2] || p[0] - q[0]);
            const clear = (cl, cr, r) => { for (let c = cl + 1; c < cr; c++) if (!F.free(c, r)) return false; return true; };   // (nothing between them)
            for (const [cl, cr, r] of pairs) {
                if (!clear(cl, cr, r) || !F.place(ids[0], cr, r)) continue;
                if (F.place(ids[1], cl, r)) { this.questGiverPos = [cr, r]; break; }
                F.unplace(ids[0], cr, r);
            }
        }
        if (this.config.questGiver && !this.questGiverPos) {
            const spots = [[a.c1 - 1, a.r0 + 2], [a.c0 + 1, a.r0 + 2], [a.c1 - 1, a.r0 + 3], [a.c0 + 1, a.r0 + 3], [a.c1, a.r0 + 2], [a.c0, a.r0 + 2], [a.c1 - 2, a.r0 + 3], [a.c0 + 2, a.r0 + 3]];
            if (front) { F.reserved.delete(`${front[0]},${front[1]}`); spots.unshift(front); }   // (the rest of the middle of the room is kept bare)
            for (const id of ids) {
                for (const [c, r] of spots) {
                    if (F.place(id, c, r)) { if (!this.questGiverPos) this.questGiverPos = [c, r]; break; }
                }
            }
        }
        // each of them keeps the floor round him clear: the barrels, crates and lamps set down after must not box anyone in where he cannot be
        // spoken to (Mentoras's camp, act 3: he was walled in now and then, and the main quest stopped there)
        this.residentPositions = [];
        for (const [key, id] of F.items) if (ids.includes(id)) this.residentPositions.push(key.split(',').map(Number));
        for (const [c, r] of this.residentPositions) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (F.walk(c + dc, r + dr)) F.reserve(c + dc, r + dr);
        // what the trade has around it
        const wallProps = this.config.wallProps || {
            smith: ['FIREPLACE', 'BARREL'], carpenter: ['BOOKSHELF', 'WARDROBE'], mason: ['BOOKSHELF'], tailor: ['WARDROBE', 'BOOKSHELF'], generic: ['BOOKSHELF'],
            workshop: ['BOOKSHELF', 'WARDROBE'],
        }[trade];
        for (const id of wallProps) F.placeOnNorthWall(room, id, rand, id === 'FIREPLACE' ? sc + (rand() < 0.5 ? -4 : 3) : sc + rand.pick([-3, 3]));
        const ringProps = this.config.ringProps || {
            smith: ['BARREL', 'BARREL', 'CRATE', 'SACKS'], carpenter: ['CRATE', 'CRATE', 'CRATE_SACK', 'BARREL'], mason: ['CRATE', 'CRATE', 'BARREL', 'SACKS', 'SACKS'],
            tailor: ['SACKS', 'SACKS', 'CRATE_SACK', 'POTTED_PLANT'], generic: ['CRATE', 'BARREL'],
            workshop: ['BARREL', 'CRATE', 'CRATE', 'SACKS', 'CRATE_SACK'],
        }[trade];
        for (const id of ringProps) F.placeOnRing(room, id, rand);
        if (trade === 'tailor' || trade === 'generic') F.placeAnywhere(room, 'SMALL_TABLE', rand);
        if (rand() < 0.5) F.placeAnywhere(room, rand.pick(['CRATE', 'BARREL']), rand);
        const lamp = this.config.lamp || 'CANDELABRA', lw = (FURNITURE[lamp] || { w: 1 }).w;
        for (const c of [a.c0, a.c1 - lw + 1]) if (rand() < 0.9) F.place(lamp, c, a.r1);   // in the two front corners
        for (const id of this.config.litter || []) if (rand() < 0.7) F.placeLitter(room, id, rand);
        if (this.config.lootObject) F.placeOnRing(room, this.config.lootObject, rand);
        if (this.shop) this._furnishShop(F, this.shop, rand);
        this._placeIntruders(F, a, this.shop ? { col: 0, row: room.maxR - 1 } : spawn);
        this.furniture = F;
    }

    /* The room the door opens on: a counter to one side, shelves and goods along the walls, and the way through to the workshop clear down its middle. */
    _furnishShop(F, shop, rand) {
        const a = F.area(shop), side = rand() < 0.5 ? -1 : 1;
        for (let r = a.r0; r <= a.r1; r++) for (const c of [-1, 0, 1]) F.reserve(c, r);        // (room for a party to stand in)
        F.placeRugNear(shop, rand.pick(['RUG_LONG', 'RUG_GREEN', 'RUG_SMALL']), 0, (a.r0 + a.r1) / 2);
        if (F.place('TABLE_LONG', side < 0 ? a.c0 + 1 : a.c1 - 2, a.r0 + 2)) F.place('STOOL', side < 0 ? a.c0 + 1 : a.c1 - 1, a.r0 + 1);   // the counter, and who stood behind it
        for (const id of ['BOOKSHELF', 'WARDROBE', 'BOOKSHELF']) F.placeOnNorthWall(shop, id, rand);
        for (const id of ['CRATE', 'BARREL', 'SACKS', 'CRATE_SACK', 'POTTED_PLANT']) if (rand() < 0.8) F.placeOnRing(shop, id, rand);
        for (const c of [a.c0, a.c1]) F.place('CANDELABRA', c, a.r1);
    }

    /** the room a cell is in: 'workshop', 'shop', or null in a wall or a doorway. Whoever waits in one is not met from the other (interaction.sameRoom) */
    roomAt(col, row) {
        if (this._kind(col, row) !== 'F') return null;
        return this.shop && row > this.room.maxR ? 'shop' : 'workshop';
    }

    /* config.intruders: who has come for the quest giver (the two madmen of the first meeting). Set down last, so the room is furnished the same with
       them and without. He was there first and they came in after him: they stand before him, side by side with a tile between them, and a tile between them and him,
       looking up at him. Where that is not to be had, a step or two from him on the side the way in is, apart from each other, and not on top of whoever comes in
       (`spawn`: the door, or the doorway from the shop). */
    _placeIntruders(F, a, spawn) {
        this.intruderPositions = [];
        const at = this.questGiverPos, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (!this.config.intruders || !at) return;
        F.reserved = new Set();   // (they are only passing through: the floor before a station will do)
        for (const id of this.config.intruders) {
            const cells = [];
            for (let r = at[1]; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) {
                if (this.shop && c === at[0]) continue;
                const p = [c, r], door = far(p, [spawn.col, spawn.row]), near = this.intruderPositions.map((q) => far(p, q));
                if (door >= 1.4 && far(p, at) >= 1.4) cells.push([p, Math.abs(far(p, at) - 2) + 2 * Math.max(0, 2.2 - Math.min(9, ...near)) + Math.max(0, 2 - door) + (r === at[1] ? 5 : 0)]);
            }
            cells.sort((x, y) => x[1] - y[1]);
            cells.unshift([[at[0] - 1, at[1] + 2]], [[at[0] + 1, at[1] + 2]]);
            // (never in the way: the scene starts as the player comes in, and they are gone when it is over. So a corner that F.place would keep open will do)
            const spot = cells.map((x) => x[0]).find(([c, r]) => F.free(c, r) && !F.items.has(`${c},${r}`) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => F.free(c + dc, r + dr)));
            if (spot) { F.items.set(`${spot[0]},${spot[1]}`, id); F.solid.add(`${spot[0]},${spot[1]}`); this.intruderPositions.push(spot); }
        }
        // (the first of them is the one on the left, the other on the right)
        const [p, q] = this.intruderPositions, [left, right] = this.config.intruders;
        if (p && q && p[0] > q[0]) { this.intruderPositions = [q, p]; F.items.set(q.join(), left); F.items.set(p.join(), right); }
    }

    getBiomeAt(col, row) {
        // (config.biome: the crafting tent of a desert fort is a tent inside, TENT_INTERIOR)
        return biomeFactory.getBiome(this.config.biome || 'HOUSE_INTERIOR') || biomeFactory.getBiome('HOUSE_INTERIOR') || biomeFactory.getBiome('PLAINS');
    }

    getTileAt(col, row) {
        const t = this._kind(col, row);
        if (t === 'F' && this.shop && this.roomAt(col, row) === 'workshop' && this.TILES.LAYER_1) return this.TILES.LAYER_1;   // (flagstones under the forge, planks in the shop)
        if (t === 'F' || t === 'D') return this.TILES[this.config.floorTile];
        if (t === 'W') return this.TILES[this.config.wallTile];
        return this.TILES.LAYER_0;
    }

    getObjectIdAt(col, row) {
        const b = this.bounds;
        /* the exit door is 2 tiles tall: it is anchored on the row BELOW the doorway cell (the lower wall-face row) and draws upward over both wall rows; its hitbox sits on the doorway cell. config.doorObject is the outside version of the door and would warp into another building */
        if (col === (this.config.exitDx || 0) && row === b.maxR + 1) return this.config.exitObject || 'HOUSE_EXIT_DOOR';   // (exitDx: a way out wider than the doorway, anchored to its left)
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return null;
        return this.furniture.objectAt(col, row);
    }

    getEntrySpawnPoint() {
        return { col: 0, row: this.bounds.maxR - 1 };
    }

    invalidateTile(key) {
        // Not used for fixed layouts
    }
}