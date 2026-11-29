// shared/world/sandCastlePuzzle.js: the Sand Castle's gates (generators/sandCastleGenerator.js `castle`). Browser-free.
//
// Its gates (CATACOMB_GATE, 3 wide across a passage) rise for good, each by one thing:
//   a LEVER (SWITCH): pulled down, its gate rises (the entrance gate, by the guard room's lever; the throne gate, by the lever room's).
//   a PRESSURE PLATE (SAND_PLATE): a sand block (SAND_BLOCK) pushed onto it presses it (SAND_PLATE_BLOCK), and its gate rises (the gates of the
//     wings, by the plates of the west and east puzzle rooms).
// Walking into a block pushes it one cell, if the cell beyond is open floor of the same room (a block never leaves its room) with nothing on it
// but a plate. Everything is written into the world's changes, so it is kept, and shared in a party. A puzzle whose gate is still down when the
// castle is entered again is set back as it was built (resetUnsolved), so a block pushed into a corner is never lost for good.
import { gameState } from '../core/gameState.js';

export const SC = {
    BLOCK: 'SAND_BLOCK', PLATE: 'SAND_PLATE', PLATED: 'SAND_PLATE_BLOCK',
    GATE: 'CATACOMB_GATE', GATE_OPEN: 'CATACOMB_GATE_OPEN', LEVER: 'LEVER', LEVER_DOWN: 'LEVER_ON',
};

/* the sand castle the player is in (its layout), or null */
export function castleOf(wm) { return (wm && wm.terrain && wm.terrain.castle) || null; }

/* what stands on a cell now: a change made to it, else what the generator put there */
function objectAt(wm, c, r) {
    const changes = gameState.world.changes || {};
    const key = wm._s(c, r);
    return changes[key] !== undefined ? changes[key] : wm.terrain.getObjectIdAt(c, r);
}
function replace(wm, c, r, id) {
    if (wm.ensureChunkLoaded) wm.ensureChunkLoaded(c, r);
    wm.modifyWorld(c, r, id);
    if (id) wm._placeObject(c, r, id);
}
const gateOpen = (wm, g) => objectAt(wm, g.c, g.r) === SC.GATE_OPEN;

/** Pull the lever on (col, row). { ok, message, opened } */
export function pullSwitch(wm, col, row) {
    const castle = castleOf(wm);
    const lever = castle && castle.levers.find((l) => l.c === col && l.r === row);
    if (!lever) return { ok: false, message: 'It will not move.' };
    if (objectAt(wm, col, row) === SC.LEVER_DOWN) return { ok: false, message: 'The lever is already down.' };
    replace(wm, col, row, SC.LEVER_DOWN);
    const g = castle.gates[lever.gate];
    if (!gateOpen(wm, g)) replace(wm, g.c, g.r, SC.GATE_OPEN);
    return { ok: true, opened: true, message: lever.gate === 'throne' ? 'The lever grinds down. Far off, a great gate rises.' : 'The lever grinds down, and somewhere a gate rises with a groan of iron.' };
}

/* the puzzle room a cell is in, by its key ('PW', 'PE'), or null */
function roomOf(castle, c, r) {
    for (const [k, R] of Object.entries(castle.rooms)) if (c >= R.x0 && c <= R.x1 && r >= R.y0 && r <= R.y1) return k;
    return null;
}

/** Push the block on (col, row) one cell (dx, dy). { ok, message?, opened? } */
export function pushBlock(wm, col, row, dx, dy) {
    const castle = castleOf(wm);
    const here = castle && objectAt(wm, col, row);
    if (here !== SC.BLOCK && here !== SC.PLATED) return { ok: false };
    const tc = col + dx, tr = row + dy;
    const room = roomOf(castle, col, row);
    if (!room || roomOf(castle, tc, tr) !== room) return { ok: false };   // never out of its room
    if (!wm.terrain._walkable(tc, tr)) return { ok: false };
    const there = objectAt(wm, tc, tr);
    if (there && there !== SC.PLATE) return { ok: false };
    replace(wm, col, row, here === SC.PLATED ? SC.PLATE : null);
    replace(wm, tc, tr, there === SC.PLATE ? SC.PLATED : SC.BLOCK);
    // a plate pressed: its gate rises (and stays up)
    const plate = there === SC.PLATE && castle.plates.find((p) => p.c === tc && p.r === tr);
    if (plate) {
        const g = castle.gates[plate.gate];
        if (!gateOpen(wm, g)) { replace(wm, g.c, g.r, SC.GATE_OPEN); return { ok: true, opened: true, message: 'The plate sinks under the block with a click, and somewhere a gate grinds open.' }; }
    }
    return { ok: true };
}

/** On entering: every puzzle room whose gate is still down is set back as it was built (its block home, its plate bare). */
export function resetUnsolved(wm) {
    const castle = castleOf(wm);
    if (!castle) return;
    const changes = gameState.world.changes || {};
    for (const plate of castle.plates) {
        if (gateOpen(wm, castle.gates[plate.gate])) continue;
        const R = castle.rooms[plate.room];
        for (let r = R.y0; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) {
            const key = wm._s(c, r);
            if (key in changes && changes[key] !== undefined) wm.modifyWorld(c, r, undefined);
        }
    }
}
