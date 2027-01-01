// shared/world/generators/cellarGenerator.js
/* The old cellar of Vicus Paludis (interiorDefinitions PALUDIS_CELLAR_TUNNEL), from under the floor of one of its houses, beneath the square, and up inside the governor's mansion
   (world/paludis.js; the way down: story/encounters/story/paludisCellar.js). Short and dark, in the castle's stone; nobody is alive in it. Fixed by the interior id.

        . . . . . . . . . . . . . landing        the steps up into the mansion (PALUDIS_CELLAR_STAIRS) in its north wall, the mansion's stores before them
        . . . . . . . . . . . . . . | |
        . . . . . . . . . . . . . . | |          the tunnel: three cells to walk in side by side, with a jog in it, fallen stone and bones
        . . . . . . . . . . . . . . ===
        . . . steps up . . . . . . . . | |
        . . . CELLAR ================= | |= hideout      where the people of the town hid from their governor: bedrolls, the last of their food, and themselves
                                                 the cellar: casks and crates along its walls, the steps up into the house (PALUDIS_CELLAR_EXIT) in its north wall
   The whole of it is mirrored in half of the worlds. Both flights of steps are mouths in a north wall, as in a cave (isDoorway). */
import { CastleInteriorBase } from './castleInteriorGenerator.js';
import { Furnisher, DEAD_FOLK, makeRng } from './houseGenerator.js';

const k = (c, r) => c + ',' + r;
const RUBBLE = ['MANSION_RUBBLE_1', 'MANSION_RUBBLE_2', 'MANSION_RUBBLE_3'], CASKS = ['BARREL', 'BARREL', 'ANCIENT_BARREL', 'RUINED_BARREL'];
// a stretch of floor, by its cells, as a room with its walls about it (the first row of floor lies under the north wall's face: nobody walks there)
const room = (kind, c0, c1, r0, r1) => ({ kind, minC: Math.min(c0, c1) - 1, maxC: Math.max(c0, c1) + 1, minR: r0 - 1, maxR: r1 + 1 });
const floorOf = (m) => [m.minC + 1, m.maxC - 1, m.minR + 1, m.maxR - 1];

export class CellarGenerator extends CastleInteriorBase {
    _tryLayout(rand) {
        const d = rand() < 0.5 ? 1 : -1, hw = rand.int(3, 4), hh = rand.int(5, 6);
        const cellar = room('cellar', -hw, hw, 0, hh);
        // along from the cellar's side wall, up, across, and up again
        const y = hh - 3 - rand.int(0, 1), x1 = hw + rand.int(9, 11), up1 = y - rand.int(8, 9), x2 = x1 + rand.int(4, 6) * (rand() < 0.35 ? -1 : 1), up2 = up1 - rand.int(5, 7);
        const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
        const ways = [room('tunnel', d * (hw + 1), d * (x1 + 1), y, y + 3), room('tunnel', d * (x1 - 1), d * (x1 + 1), up1, y + 3), room('tunnel', d * (lo - 1), d * (hi + 1), up1, up1 + 3), room('tunnel', d * (x2 - 1), d * (x2 + 1), up2, up1 + 3)];
        // a low door in the far side of the first bend
        const iw = rand.int(5, 6), hideout = room('hideout', d * (x1 + 3), d * (x1 + 2 + iw), y - 1, y + 4), door = { col: d * (x1 + 2), row: y + 2, dir: 'v' };
        const lw = 3, off = rand.int(-1, 1), landing = room('landing', d * (x2 + off) - lw, d * (x2 + off) + lw, up2 - 6, up2 - 1);
        const rooms = [cellar, ...ways, hideout, landing], floor = new Set([k(door.col, door.row), k(door.col, door.row - 1)]);
        for (const m of rooms) { const [a, b, t, u] = floorOf(m); for (let r = t; r <= u; r++) for (let c = a; c <= b; c++) floor.add(k(c, r)); }
        // (the jog doubling back over the hideout or the cellar leaves them a wall, and the mouth of the tunnel is not before the steps)
        const clear = (p, q) => p.maxC < q.minC || q.maxC < p.minC || p.maxR < q.minR || q.maxR < p.minR;
        if (![ways[2], ways[3], landing].every((m) => clear(m, cellar) && clear(m, hideout))) return null;
        const cols = [-2, 0, 2].map((i) => d * (x2 + off) + i).filter((c) => Math.abs(c - d * x2) >= 1), top = { col: cols[rand.int(0, cols.length - 1)], row: up2 - 5 };
        return { rooms, room1: cellar, internalDoors: [door], bounds: this._bounds(rooms), floor, ways, hideout, landing, exit: { col: 0, row: 1 }, stairs: top, dir: d };
    }
    _kind(col, row) {
        const f = this.layoutState.floor;
        if (f.has(k(col, row))) return 'F';
        for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) if (f.has(k(c, r))) return 'W';
        return 'O';
    }
    _furnish(L, seed) {
        const rand = makeRng(seed ^ 0x63656c6c), F = new Furnisher((c, r) => this._kind(c, r), L.bounds, this.getEntrySpawnPoint());
        F.reserveDoor(L.internalDoors[0]);
        for (const at of [L.exit, L.stairs]) for (let r = 0; r <= 2; r++) for (let c = -1; c <= 1; c++) F.reserve(at.col + c, at.row + r);
        const many = (lo, hi, put) => { for (let i = rand.int(lo, hi); i > 0; i--) put(); }, beside = (at, id) => { for (const c of rand.shuffle([-2, 2])) if (F.place(id, at.col + c, at.row)) return; };
        // the cellar: casks along the back wall, and what a house keeps in the cool
        beside(L.exit, 'CANDELABRA_COLD');
        many(4, 6, () => F.placeOnNorthWall(L.room1, rand.pick(CASKS), rand));
        many(3, 5, () => F.placeOnRing(L.room1, rand.pick(['CRATE', 'CRATE_SACK', 'SACKS', ...CASKS]), rand));
        F.placeLitter(L.room1, 'BONE_PILE', rand);
        // the hideout: whose last night this was
        const h = F.area(L.hideout);
        for (let i = 0, c = h.c0, n = rand.int(3, 4); i < n && c <= h.c1; c++) if (F.place('TENT_BEDROLL', c, h.r0 + 1)) i++;
        F.placeOnRing(L.hideout, 'CANDELABRA_COLD', rand); F.placeOnRing(L.hideout, this.config.lootObject, rand); F.placeOnRing(L.hideout, 'SACKS', rand);
        // the landing: the mansion's own stores
        beside(L.stairs, 'CANDELABRA_COLD');
        many(3, 5, () => F.placeOnRing(L.landing, rand.pick(['CRATE', 'CRATE', 'SACKS', ...CASKS]), rand));
        // the tunnel: stone come down along its walls, never so much that two cannot pass
        const side = (m, id) => { const a = F.area(m), at = (m.maxC - m.minC) > (m.maxR - m.minR) ? [rand.int(a.c0 + 2, a.c1 - 3), a.r0] : [rand() < 0.5 ? a.c0 : a.c1, rand.int(a.r0 + 2, a.r1 - 3)]; F.place(id, ...at); };
        for (const m of L.ways) side(m, rand.pick(['CRATE', 'RUINED_BARREL']));
        for (const m of [L.ways[0], L.ways[2], L.landing]) { const a = F.area(m); for (let i = 0; i < 8; i++) if (F.place(rand.pick(RUBBLE), rand.int(a.c0 + 1, a.c1 - 2), a.r0)) break; }
        for (const m of L.ways) F.placeLitter(m, 'BONE_PILE', rand);
        // and the dead: those who hid, and those who nearly got away
        const who = rand.shuffle(DEAD_FOLK.flat());
        for (const m of [L.hideout, L.hideout, L.hideout, L.ways[0], L.ways[3], L.landing]) F.lay(m, who[F.dead.length % who.length], rand);
        this.furniture = F;
    }
    /* the two flights of steps, three cells wide, by their middle cells */
    isDoorway(col, row) { const { exit, stairs } = this.layoutState; return (col === exit.col && row === exit.row) || (col === stairs.col && row === stairs.row); }
    getObjectIdAt(col, row) {
        const { exit, stairs, bounds: b } = this.layoutState;
        if (row === exit.row && col === exit.col - 1) return 'PALUDIS_CELLAR_EXIT';
        if (row === stairs.row && col === stairs.col - 1) return 'PALUDIS_CELLAR_STAIRS';
        return col < b.minC || col > b.maxC || row < b.minR || row > b.maxR ? null : this.furniture.objectAt(col, row);
    }
    getEntrySpawnPoint() { const { exit } = this.layoutState; return { col: exit.col, row: exit.row + 1 }; }
}
