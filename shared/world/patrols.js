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

/* One on his round is not always alone: in two of five he is, else one or two more come out of hiding as he falls on the player, and close in round the party (story/staging: the
   scene's `more1`, `more2`; mapScene.js). Who comes with whom; an Arc Knight and a bear always fight alone. */
const MAD = ['MAD_MAN', 'MAD_WOMAN', 'MAGIC_ADDICT', 'ROTTER'], GARRISON = ['FROZEN_TRAPPER', 'FROSTBITTEN_WARRIOR'];
const COMPANY = { MAD_MAN: MAD, MAD_WOMAN: MAD, LEGIONARY: ['LEGIONARY'], WATCHMAN: ['WATCHMAN'], FROZEN_TRAPPER: GARRISON, FROSTBITTEN_WARRIOR: GARRISON };
const CRIES = { MAD_MAN: 'madmanCry', MAD_WOMAN: 'madwomanCry', MAGIC_ADDICT: 'magicAddictCry', ROTTER: 'rotterCry' };
const roll = (...n) => { let h = 2166136261; for (const v of n) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
/** Who comes to the help of the patrol this encounter (`context`: { objectId, col, row }) began at, 0 to 2 entity ids: the same on every player's screen, and another lot each act. */
export function patrolCompany(context) {
    const id = context && context.objectId, pool = isPatrol(id) && COMPANY[MAP_OBJECTS_DEFINITIONS[id].character.entity];
    if (!pool || !Number.isFinite(context.col)) return [];
    const at = (salt) => roll(gameState.seed || 0, context.col, context.row, id.length, ActSystem.getAct(), salt), n = at(1) < 0.4 ? 0 : at(2) < 0.58 ? 1 : 2;
    return Array.from({ length: n }, (_, i) => pool[Math.floor(at(3 + i) * pool.length)]);
}
/** Do they come to this START_BATTLE? Not where the scene has its own (more than one enemy named), nor to one who is `alone`. */
export const companyComes = (payload) => !!payload && Array.isArray(payload.enemies) && payload.enemies.length === 1 && !payload.alone;
/** How they come, as cues (story/staging/staging.js) for the stage that ends in that fight: once its own words are said, out at either side and behind, to stand round the party. */
export const COMPANY_PLACES = [{ from: [1, -6], to: [-1, -2] }, { from: [-3, 6], to: [-1, 2] }];
export const companyCues = (company) => company.flatMap((who, i) => {
    const t = `+${(0.7 + i * 0.35).toFixed(2)}`, { from, to } = COMPANY_PLACES[i], name = `more${i + 1}`;
    return [[t, name, 'come', from, to], [t, name, 'look', 'hero'], [t, name, 'mark', '!'], [t, name, 'sfx', CRIES[who] || 'unsheathSwordSfx', 0.5]];
});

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
/* Nobody runs from an enemy who stands on the map either: a figure of its own there (a map object with a `character` on its feet), whose encounter comes to a fight. These have no
   such figure, and are enemies standing there all the same: the scarecrow, the Sand King on his throne, the soldiers of the skirmish, the thing in the hanging tree, the frozen
   patrol, the sentries at the outpost's gate. A fight out of a thing (a chest, a grave, a campfire's night), or with what comes out of the wild, can still be run from. */
const STANDING = ['peculiar_scarecrow', 'sand_king', 'skirmish', 'hanging_shroud', 'iced_patrol', 'outpost_storm', 'north_gate'];
let standing = null;
export function standingEncounterIds() {
    if (!standing) {
        standing = new Set(STANDING);
        for (const [id, { character, interaction }] of Object.entries(MAP_OBJECTS_DEFINITIONS)) if (character && character.entity && !character.lying && interaction && interaction.type === 'ENCOUNTER' && !isPatrol(id)) standing.add(interaction.id);
    }
    return standing;
}
/** A fight this encounter starts cannot be fled: a patrol's, or a standing enemy's (or the second round of one: `<id>_won`, `<id>_fallen`). */
export function nobodyFlees(encounterId) {
    const id = String(encounterId || ''), ids = standingEncounterIds();
    return patrolEncounterIds().has(id) || ids.has(id) || (/_(won|fallen)$/.test(id) && [...ids].some((s) => id.startsWith(`${s}_`)));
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
