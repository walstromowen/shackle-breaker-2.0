import { gameState } from '../core/gameState.js';

/* THE WORLD OUTSIDE, seen from inside a house or a cave (the world map opened indoors: screens/worldMap).
 *
 * Indoors gameState is the room's: its seed, its coordinates, isInterior. What is out there (the quests' places, the continents, the way to a waypoint) is worked out
 * from the overworld's. asOutside(fn) runs `fn` with the overworld's put back, the party standing at the door they came in by, and then puts the room's back. `fn` has
 * to be done when it returns (nothing awaited). Outdoors it simply runs it. */
export function asOutside(fn) {
    const w = gameState.world, door = outsideSpot();
    if (!door) return fn();
    const p = gameState.player, seed = gameState.seed, col = p.col, row = p.row;
    gameState.seed = w.savedOverworld.seed; w.isInterior = false; p.col = door.col; p.row = door.row;
    try { return fn(); } finally { gameState.seed = seed; w.isInterior = true; p.col = col; p.row = row; }
}

/** Where on the overworld the party is, while it is inside: the spot they come out at, { col, row }. Outdoors null. */
export function outsideSpot() {
    const w = gameState.world, s = w && w.isInterior ? w.savedOverworld : null;
    return s ? { col: s.returnCol, row: s.returnRow } : null;
}
