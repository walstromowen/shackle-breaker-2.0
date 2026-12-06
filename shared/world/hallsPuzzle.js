// shared/world/hallsPuzzle.js: the puzzles of the Panzerian halls (generators/hallsGenerator.js `halls`). Browser-free.
//
//   LEVER (SWITCH)       the barracks' lever: pulled down, the gate of the ward rises.
//   PRESSURE PLATE       a block of slag (HALLS_SLAG) pushed onto it (HALLS_PLATE_SLAG) raises its gate: the works' plate the gate to valve 2,
//                        the clan halls' plate the gate of their slag yard.
//   SLAG YARD            a block pushed into the lava of the channel sinks and cools: the lava there is a crust (SLAG_CRUST), floor to walk on.
//                        Two in the one column where the far bank is open, the second pushed over the first, make the way over to the valve.
//   VALVE (SWITCH)       turned, its steam runs to its gauge by the great gate, which lights (HALLS_GAUGE_LIT); with all three lit the great gate
//                        rises, and the way to the hangar is open.
//   RESET (SWITCH)       at the door of every puzzle room: sets the room back as it was built, crusts and all.
// Walking into a block pushes it one cell, if the cell beyond is open floor of the same room with nothing on it but a plate, or the lava of a
// channel. Everything is written into the world's changes, so it is kept, and shared in a party. A room not yet solved when the halls are
// entered again is set back as it was built (resetHalls), so a block pushed into a corner is never lost for good.
import { gameState } from '../core/gameState.js';
import { worldSync } from '../core/worldSync.js';
import { ActSystem } from '../story/actSystem.js';
import { QuestModel } from '../story/questModel.js';

export const HP = {
    BLOCK: 'HALLS_SLAG', PLATE: 'HALLS_PLATE', PLATED: 'HALLS_PLATE_SLAG', CRUST: 'SLAG_CRUST', ANVIL: 'HALLS_ANVIL',
    VALVE: 'HALLS_VALVE', VALVE_OPEN: 'HALLS_VALVE_OPEN', GAUGE: 'HALLS_GAUGE', GAUGE_LIT: 'HALLS_GAUGE_LIT', RESET: 'HALLS_RESET',
    GATE: 'CATACOMB_GATE', GATE_OPEN: 'CATACOMB_GATE_OPEN', LEVER: 'LEVER', LEVER_DOWN: 'LEVER_ON',
};

/* the halls the player is in (their layout), or null */
export function hallsOf(wm) { return (wm && wm.terrain && wm.terrain.halls) || null; }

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
/* a crust in a channel: written beside the cell's own change (as a search is, 'searched:'), so a block can stand on it */
export const crustKey = (cellKey) => 'crust:' + cellKey;
function setCrust(wm, c, r, on) {
    const k = crustKey(wm._s(c, r));
    if (on) gameState.world.changes[k] = true; else delete gameState.world.changes[k];
    if (worldSync.onLocalChange) worldSync.onLocalChange(k, on ? true : '__deleted__');
}
const gateOpen = (wm, halls, key) => { const g = halls.gates[key]; return !!g && objectAt(wm, g.c, g.r) === HP.GATE_OPEN; };
const openGate = (wm, halls, key) => { const g = halls.gates[key]; if (g && !gateOpen(wm, halls, key)) replace(wm, g.c, g.r, HP.GATE_OPEN); };

/* the puzzle room a cell is in, by its key, or null */
function roomOf(halls, c, r) {
    for (const [k, R] of Object.entries(halls.rooms)) if (c >= R.x0 && c <= R.x1 && r >= R.y0 && r <= R.y1) return k;
    return null;
}

/** Whether a puzzle room is solved: a plate room's gate is up; a slag yard is bridged (both cells of its column crusted). */
export function roomSolved(wm, key) {
    const halls = hallsOf(wm);
    if (!halls) return false;
    const plate = halls.plates.find((p) => p.room === key);
    if (plate) return gateOpen(wm, halls, plate.gate);
    const fill = halls.fills.find((f) => f.room === key);
    return !!fill && fill.cells.every(([c, r]) => wm.terrain.isCrust(c, r));
}

/** { valves: how many are open, total, open: the great gate is up } */
export function hallsState(wm) {
    const halls = hallsOf(wm);
    if (!halls) return null;
    const valves = halls.valves.filter((v) => objectAt(wm, v.c, v.r) === HP.VALVE_OPEN).length;
    return { valves, total: halls.valves.length, open: gateOpen(wm, halls, 'great') };
}

/** Pull the lever, turn the valve or throw the reset on (col, row). { ok, message, opened } */
export function pullHallsSwitch(wm, col, row) {
    const halls = hallsOf(wm);
    if (!halls) return { ok: false, message: 'It will not move.' };
    const lever = halls.levers.find((l) => l.c === col && l.r === row);
    if (lever) {
        if (objectAt(wm, col, row) === HP.LEVER_DOWN) return { ok: false, message: 'The lever is already down.' };
        replace(wm, col, row, HP.LEVER_DOWN);
        openGate(wm, halls, lever.gate);
        return { ok: true, opened: true, message: 'The lever grinds down. Far off, chains rattle and a gate rises.' };
    }
    const valve = halls.valves.find((v) => v.c === col && v.r === row);
    if (valve) {
        if (objectAt(wm, col, row) === HP.VALVE_OPEN) return { ok: false, message: 'The valve is open already. Steam hisses in the pipes.' };
        replace(wm, col, row, HP.VALVE_OPEN);
        if (valve.gauge) replace(wm, valve.gauge.c, valve.gauge.r, HP.GAUGE_LIT);
        const st = hallsState(wm);
        if (st.valves >= st.total) {
            openGate(wm, halls, 'great');
            // (the quest The Maulwurf: the way to the hangar is open)
            if (!ActSystem.hasMilestone('halls_gate_open')) ActSystem.grantMilestone('halls_gate_open');
            QuestModel.noteMilestone(gameState, 'halls_gate_open');
            return { ok: true, opened: true, message: 'The last valve turns. Steam roars through the city, and far off the great gate grinds open.' };
        }
        return { ok: true, message: `The valve turns with a shriek of iron, and steam rushes into the pipes. (${st.valves} of ${st.total})` };
    }
    const reset = halls.resets.find((s) => s.c === col && s.r === row);
    if (reset) {
        if (roomSolved(wm, reset.room)) return { ok: false, message: 'The lever is rusted fast. There is nothing left here to set right.' };
        resetRoom(wm, reset.room, true);
        return { ok: true, message: 'Chains rattle behind the walls, and the room is set back as it was.' };
    }
    return { ok: false, message: 'It will not move.' };
}

/** Push the block on (col, row) one cell (dx, dy). { ok, message?, opened?, sunk? } */
export function pushHallsBlock(wm, col, row, dx, dy) {
    const halls = hallsOf(wm);
    const here = halls && objectAt(wm, col, row);
    if (here !== HP.BLOCK && here !== HP.PLATED) return { ok: false };
    const tc = col + dx, tr = row + dy;
    const room = roomOf(halls, col, row);
    if (!room || roomOf(halls, tc, tr) !== room) return { ok: false };   // never out of its room
    const T = wm.terrain;
    // into the lava of a channel: it sinks, and the lava there cools to a crust
    if (T.channel.has(`${tc},${tr}`) && !T.isCrust(tc, tr)) {
        replace(wm, col, row, here === HP.PLATED ? HP.PLATE : null);
        setCrust(wm, tc, tr, true);
        replace(wm, tc, tr, HP.CRUST);
        const fill = halls.fills.find((f) => f.room === room);
        const bridged = fill && fill.cells.every(([c, r]) => T.isCrust(c, r));
        return { ok: true, sunk: true, opened: bridged, message: bridged ? 'The slag sinks hissing into the lava, and a way over lies cooling to the far bank.' : 'The slag sinks hissing into the lava and cools to a black crust.' };
    }
    if (!T._walkable(tc, tr)) return { ok: false };
    const there = objectAt(wm, tc, tr);
    if (there && there !== HP.PLATE && there !== HP.CRUST) return { ok: false };
    replace(wm, col, row, here === HP.PLATED ? HP.PLATE : (T.isCrust(col, row) ? HP.CRUST : null));   // (a crust stays where a block stood on it)
    replace(wm, tc, tr, there === HP.PLATE ? HP.PLATED : HP.BLOCK);
    const plate = there === HP.PLATE && halls.plates.find((p) => p.c === tc && p.r === tr);
    if (plate && !gateOpen(wm, halls, plate.gate)) {
        openGate(wm, halls, plate.gate);
        return { ok: true, opened: true, message: 'The plate sinks under the slag with a clank, and somewhere a gate grinds open.' };
    }
    return { ok: true };
}

/* Set a room back as it was built: every change in it undone, the crusts of its channel lava again. `live`: the player is in the halls now, so
   the objects are put back on the map at once (on entering, the map is built afterwards from the changes). */
function resetRoom(wm, key, live) {
    const halls = hallsOf(wm);
    const R = halls.rooms[key];
    const changes = gameState.world.changes || {};
    for (let r = R.y0; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) {
        const k = wm._s(c, r);
        if (changes[crustKey(k)]) setCrust(wm, c, r, false);
        if (!(k in changes) || changes[k] === undefined) continue;
        wm.modifyWorld(c, r, undefined);
        if (live) { const id = wm.terrain.getObjectIdAt(c, r); if (id) wm._placeObject(c, r, id); }
    }
}

/** On entering: every puzzle room not yet solved is set back as it was built. */
export function resetHalls(wm) {
    const halls = hallsOf(wm);
    if (!halls) return;
    for (const key of Object.keys(halls.rooms)) if (!roomSolved(wm, key)) resetRoom(wm, key, false);
}
