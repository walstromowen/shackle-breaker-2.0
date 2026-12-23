// shared/world/patrols.js: patrols come back with each new act.
//
// A patrol is a map character that walks a round and watches for you: a `wander` and eyes (`interaction.sight`): the madmen, the legionaries on
// patrol, the Arc Knights on patrol, the bears. Killing one or sending it off takes it off the map (DESTROY_OBJECT writes null into the world's
// changes, and nothing is ever made there again). So the world does not empty for good, each one taken off is written down here (with the act
// it fell in), and when the world reaches a later act it is put back where it lived: the act's harder world fills its streets and roads again.
import { gameState } from '../core/gameState.js';
import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { ActSystem } from '../story/actSystem.js';

/** Does this map object id come back with a new act: a wanderer with eyes? */
export function isPatrol(id) {
    const def = id && MAP_OBJECTS_DEFINITIONS[id];
    return !!(def && def.wander && def.interaction && def.interaction.sight);
}

/* A patrol's fight never brings more than MAX_PATROL_ENEMIES enemies, whatever its encounter names and Dolos adds (story/dolos.js
   adjustEncounterGroup): EncounterLogic START_BATTLE caps the group of a patrol's encounters (patrolEncounterIds). */
export const MAX_PATROL_ENEMIES = 3;
let patrolEncounters = null;
/** The encounters a patrol starts: met from behind (interaction.id) and seen first (interaction.seenId). */
export function patrolEncounterIds() {
    if (!patrolEncounters) {
        patrolEncounters = new Set();
        for (const [id, def] of Object.entries(MAP_OBJECTS_DEFINITIONS)) if (isPatrol(id)) for (const e of [def.interaction.id, def.interaction.seenId]) if (e) patrolEncounters.add(e);
    }
    return patrolEncounters;
}
/** A patrol that fights is gone from the map, won or fled: a patrol encounter's START_BATTLE with no DESTROY_OBJECT gets one. Left alone: a
 *  fight with its own `afterVictory` (the outpost's garrison, a hunted patrol), which takes the patrol only once it is beaten. */
export function patrolResults(encounterId, results) {
    if (!Array.isArray(results) || !patrolEncounterIds().has(encounterId) || results.some((r) => r && r.type === 'DESTROY_OBJECT')) return results;
    const fight = results.find((r) => r && r.type === 'START_BATTLE');
    if (!fight || (fight.payload && fight.payload.afterVictory)) return results;
    return [{ type: 'DESTROY_OBJECT' }, ...results];
}

const STEPS = [[0, 1, 'DOWN'], [0, -1, 'UP'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
/** The way a patrol that has seen the player walks up to them: the shortest run of cells [[col, row, facing], ...] from `from` to a cell beside
 *  `to`, or [] when it stands beside them already, or null when there is no way within `max` steps. `canStep(c, r, nc, nr, dir)`. */
export function approachPath(from, to, canStep, max = 12) {
    const beside = (c, r) => Math.abs(c - to[0]) + Math.abs(r - to[1]) === 1;
    const seen = new Set([`${from[0]},${from[1]}`]);
    let edge = [{ c: from[0], r: from[1], path: [] }];
    for (let n = 0; n <= max && edge.length; n++) {
        const next = [];
        for (const at of edge) {
            if (beside(at.c, at.r)) return at.path;
            for (const [dx, dy, dir] of STEPS) {
                const c = at.c + dx, r = at.r + dy, key = `${c},${r}`;
                if (seen.has(key) || (c === to[0] && r === to[1]) || !canStep(at.c, at.r, c, r, dir)) continue;
                seen.add(key);
                next.push({ c, r, path: [...at.path, [c, r, dir]] });
            }
        }
        edge = next;
    }
    return null;
}

/** A fight's enemies, cut to MAX_PATROL_ENEMIES when it is a patrol's encounter. */
export function capPatrolFight(encounterId, enemies) {
    return patrolEncounterIds().has(encounterId) ? enemies.slice(0, MAX_PATROL_ENEMIES) : enemies;
}

const fallen = (world = gameState.world) => (world.fallenPatrols ||= {});

/** A patrol (`id`) whose home is (col, row) on map `mapId` (null: the overworld) was taken off the map now. */
export function notePatrolFallen(id, col, row, mapId = null, world = gameState.world) {
    if (!isPatrol(id) || !Number.isFinite(col) || !Number.isFinite(row)) return;
    fallen(world)[`${mapId || 'world'}|${col},${row}`] = { id, col, row, mapId: mapId || null, act: ActSystem.getAct() };
}

/** Puts back every patrol that fell in an act before this one, through the world manager (so it is saved, sent to the other players of a shared
 *  world, and stands on the map at once when it is the map in view). Returns how many came back. */
export function respawnPatrols(worldManager, world = gameState.world) {
    const list = world.fallenPatrols;
    if (!list || !worldManager) return 0;
    const act = ActSystem.getAct();
    const here = world.isInterior ? (world.interiorId || null) : null;
    let n = 0;
    for (const [key, f] of Object.entries(list)) {
        if (!f || !(f.act < act) || !MAP_OBJECTS_DEFINITIONS[f.id]) continue;
        // only on the map in view: the overworld's patrols wait for the overworld (its cells are keyed without a map id)
        if ((f.mapId || null) !== here) continue;
        delete list[key];
        const cellKey = worldManager._s ? worldManager._s(f.col, f.row) : null;
        if (cellKey && world.changes && world.changes[cellKey] && world.changes[cellKey] !== f.id) continue;   // something else stands there now
        worldManager.modifyWorld(f.col, f.row, f.id);
        if (worldManager._wanderedFrom && cellKey) worldManager._wanderedFrom.delete(cellKey);   // (it had walked off its home when it fell)
        if (worldManager.getObject) worldManager.getObject(f.col, f.row);   // made at once if its chunk is loaded
        n++;
    }
    return n;
}
