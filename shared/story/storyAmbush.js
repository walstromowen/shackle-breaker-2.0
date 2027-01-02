// shared/story/storyAmbush.js: story scenes that spring on the player out in the open, as an ambush does, when their quests say it is time
// (BiomeModel.getEncounter asks before its own roll).
//
//   dry_kraken_ambush   "Behind the Mirage" (codey3): the miragewright killed, its body bursts into a vortex of sand that gathers in the distance
//                       (mirage_vortex, after the fight: SceneManager), and that spot, an open stretch of sand, is pinned on the player's map
//                       (WorldManager.noticeKrakenSand, kept on the quest as `krakenAt`). Once the rest of the quest is done (the level) and the
//                       Dry Kraken is not, stepping onto that sand wakes it (story/encounters/story/codey.js). It holds Codey. A lost fight leaves
//                       it waiting there for the next visit.
//   outpost_storm       "Storm the Outpost" (act III): walking up to the gate of the Panzerian outpost by Mentoras's camp (WorldManager.noticeCampOutpost
//                       notes where it is: noteOutpostGate) while the quest is under way and the outpost not yet taken. It springs as the player
//                       comes within OUTPOST_REACH of the gate, once each time they come: turned away ("Not yet."), it waits until they come again.
//                       Won at the gate (outpost_breach: outpost_breached), the siege is on: the outpost's garrison, its patrols, must be cut down
//                       to the last (siegeGarrisonAt: their fights cannot be fled, and a patrol leaves the map only once it is beaten).
//   outpost_yard        the last of the garrison down (WorldManager.noticeCampOutpost counts them: noteOutpostGarrison), the next step inside the
//                       outpost's walls looses its war beast.
//   jaeger_bridge       the Great Bridge of the Panzerian halls (generators/hallsGenerator.js), between the great gate and the hangar: Jaeger and two Arc
//                       Knights stand across it, whichever way it is crossed, until they are beaten (jaeger_halls_won).
//   paludis_barred, paludis_front, paludis_square, paludis_steps   Vicus Paludis (encounters/story/paludis.js): the guards in the square before the governor's mansion,
//                       who bar the way to it while the houses are searched, and are fought once it is stormed.
//   north_gate, north_beast, north_landing, north_cage, north_bridge   the same places on the new road (heroes.js newRoad; quests road_outpost, road_halls, road_maulwurf), where Mentoras goes
//                       with the player: the gate, the yard once its garrison is down, the foot of the ladder, Nikolai's cage in the barracks (noteCage), and the Great Bridge
//                       (story/encounters/story/roadNorth.js).
//   outpost_return      "The Mole Wakes": back up in the outpost's yard with the Maulwurf found and Jaeger met: Nikolai goes down (nikoli_down).
import { gameState } from '../core/gameState.js';
import { QuestDefinitions } from './questDefinitions.js';
import { hasWorldFlag } from './worldStory.js';
import { PALUDIS, paludisPlan, paludisMode } from '../world/paludis.js';

// how near the pinned spot a step must be to wake it (cells, either way): the open sand round the pin
export const KRAKEN_REACH = 2;

const activeQuest = (questId) => (gameState.quests && gameState.quests.active && gameState.quests.active[questId]) || null;
const progressOf = (questId, objectiveId) => {
    const q = activeQuest(questId);
    return q ? ((q.progress && q.progress[objectiveId]) || 0) : null;
};
const amountOf = (questId, objectiveId) => (QuestDefinitions[questId].objectives.find(o => o.id === objectiveId) || {}).amount || 1;
const krakenDead = () => progressOf('codey3', 'obj_codey_found') >= amountOf('codey3', 'obj_codey_found');

/** True once this player has killed the miragewright of "Behind the Mirage" and the Dry Kraken still lives: the miragewright's death is to be
 *  seen (mirage_vortex), and then its sand gathers somewhere (krakenSpot). */
export function miragewrightDead() {
    if (progressOf('codey3', 'obj_codey_found') === null || krakenDead()) return false;
    return progressOf('codey3', 'obj_codey_miragewrights') >= amountOf('codey3', 'obj_codey_miragewrights');
}

/** The scene of the miragewright's end is due after this won fight: dead, and not seen yet (milestone mirage_vortex). */
export function mirageVortexDue() {
    return miragewrightDead() && !(Array.isArray(gameState.milestones) && gameState.milestones.includes('mirage_vortex'));
}

/** Where the sand gathered: [col, row] on the overworld, or null (not yet seen, not yet picked, or the kraken dead). */
export function krakenSpot() {
    if (!miragewrightDead()) return null;
    const [c, r] = String(activeQuest('codey3').krakenAt || '').split(',').map(Number);
    return Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null;
}

/** True while the Dry Kraken lies in wait for this player on this step: codey3 taken, everything else it asks done (the miragewright, the level),
 *  the kraken not yet dead, and the player out on the sand where the miragewright's sand gathered. */
export function krakenAmbushDue(biomeId, col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    if (biomeId !== 'DESERT' || (gameState.world && gameState.world.isInterior)) return false;
    for (const o of QuestDefinitions.codey3.objectives) {
        if (o.id === 'obj_codey_found') continue;
        if (!(progressOf('codey3', o.id) >= (o.amount || 1))) return false;
    }
    const at = krakenSpot();
    return !!at && Math.abs(col - at[0]) <= KRAKEN_REACH && Math.abs(row - at[1]) <= KRAKEN_REACH;
}

/* the quest to take the outpost under way, on either road, and the outpost not yet taken */
const storming = () => !!(activeQuest('storm_outpost') || activeQuest('road_outpost')) && !hasWorldFlag('outpost_stormed');
const newRoad = () => hasWorldFlag('mentoras_parted');   // (heroes.js)
const inHalls = (biomeId) => biomeId === 'PANZERIAN_HALLS_INTERIOR';

// how near the outpost's gate a step must be to start the storming (cells, either way)
export const OUTPOST_REACH = 2;
let outpostGate = null, atGate = false;
/** Where the gate of the outpost by Mentoras's camp is: [col, row] of the forecourt cell before its gateway's left cell, or null
 *  (WorldManager.noticeCampOutpost, on every return to the overworld). */
export function noteOutpostGate(at) { outpostGate = Array.isArray(at) ? [at[0], at[1]] : null; }
export const outpostGateAt = () => outpostGate;

/** True on the step that brings this player to the outpost's gate (within OUTPOST_REACH of its two cells) while "Storm the Outpost" is under
 *  way and the outpost stands: only on coming there, not on each step spent there. */
export function outpostStormDue(col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    const g = outpostGate;
    const near = !!g && !(gameState.world && gameState.world.isInterior) && col >= g[0] - OUTPOST_REACH && col <= g[0] + 1 + OUTPOST_REACH
        && Math.abs(row - g[1]) <= OUTPOST_REACH;
    const came = near && !atGate;
    atGate = near;
    return came && storming();
}

/* ---- the siege of the outpost ("Storm the Outpost"): its walls and what is left of its garrison, noted by WorldManager.noticeCampOutpost ---- */
let outpostRect = null, garrisonLeft = null;
/** The outpost by Mentoras's camp, inside its walls: [x0, y0, x1, y1] (cells), or null. */
export function noteOutpostRect(rect) { outpostRect = Array.isArray(rect) ? [...rect] : null; }
/** How many of its garrison (its patrols) still stand, counted while the siege is on; null when not counted. */
export function noteOutpostGarrison(n) { garrisonLeft = Number.isFinite(n) ? n : null; }
export const outpostGarrisonLeft = () => garrisonLeft;
export const inOutpost = (col, row) => !!outpostRect && col >= outpostRect[0] && col <= outpostRect[2] && row >= outpostRect[1] && row <= outpostRect[3];
/** The siege is on: "Storm the Outpost" (on the new road, "Where the Road Ends") under way, and the outpost not yet taken. */
export const siegeOn = () => storming();
/** Is the patrol met at `ctx` ({ col, row }: an encounter's context) one of the garrison of the outpost under siege? Then there is no slipping past
 *  it any more: it is fought, the fight cannot be fled, and it leaves the map only beaten (encounters/outpostGarrison.js). */
export function siegeGarrisonAt(ctx) {
    if (!ctx || !siegeOn() || (gameState.world && gameState.world.isInterior)) return false;
    return inOutpost(ctx.col, ctx.row);
}
/** True on a step inside the outpost's walls once the gate is broken and the last of its garrison is down: the war beast is loosed (outpost_yard). */
export function outpostYardDue(col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    return siegeOn() && hasWorldFlag('outpost_breached') && garrisonLeft === 0 && !(gameState.world && gameState.world.isInterior) && inOutpost(col, row);
}

// the rows of the Great Bridge they hold: well out over the lava, either end clear of them
export const JAEGER_BRIDGE = { c0: -3, c1: 3, r0: -58, r1: -46 };
/** True on a step onto the middle of the Great Bridge of the halls while Jaeger still stands across it. */
export function jaegerBridgeDue(biomeId, col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    const B = JAEGER_BRIDGE;
    return biomeId === 'PANZERIAN_HALLS_INTERIOR' && col >= B.c0 && col <= B.c1 && row >= B.r0 && row <= B.r1 && !hasWorldFlag('jaeger_halls_won');
}
/* ---- Nikolai's cage, in the halls' barracks beside the lever of the ward's gate (new road) ---- */
let cage = null;
// how near the cage, or the lever beside it, a step must be (steps walked): there is no reaching the lever past it
export const CAGE_REACH = 6, LEVER_REACH = 2;
/** The ground it is met on: a Set of "col,row" (generators/hallsGenerator.js cageGround), or null. */
export function noteCage(at) { cage = at || null; }
/** True on a step that brings the player to the cage, until Nikolai is out of it. */
export const cageDue = (biomeId, col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) =>
    inHalls(biomeId) && newRoad() && !!cage && !hasWorldFlag('nikolai_freed') && cage.has(`${col},${row}`);
/** True on the first step in the halls with Mentoras. */
export const landingDue = (biomeId) => inHalls(biomeId) && newRoad() && hasWorldFlag('outpost_stormed') && !hasWorldFlag('halls_first_look');
/** True on a step inside the outpost's walls once the player has come back up from the Maulwurf for Nikolai. */
export function outpostReturnDue(col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    return !newRoad() && hasWorldFlag('maulwurf_found') && hasWorldFlag('jaeger_halls_won') && !hasWorldFlag('nikoli_down')
        && !(gameState.world && gameState.world.isInterior) && inOutpost(col, row);
}

/* ---- Vicus Paludis (encounters/story/paludis.js) ---- */
let nearPaludis = null;   // what the player last came near there (a scene one may turn away from springs on coming, not on every step)
/* the ground the guards hold before the doors, all the way across it, down to row `last` of the square; and how far a cell is from the doors */
const held = (x, y, last) => Math.abs(x + 0.5) <= 7 && y >= 1 && y <= last, toDoors = (x, y) => Math.abs(x + 0.5) + Math.abs(y - 1);
/** The scene that springs on this step in Vicus Paludis, or null: the square before the mansion, from whichever street:
 *  the guards barring the way (while the houses are searched, or sneaking in), or fought, group by group (the town being stormed). Every step onto the ground they hold,
 *  or nearer the doors on it, is met: there is no way round them. `from`: { col, row }, the tile the step was taken from (a step away from the doors is let go). */
export function paludisWave(col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row, from = null) {
    const town = gameState.world && !gameState.world.isInterior && paludisPlan(), mode = town && paludisMode();
    if (!town || mode === 'shut' || mode === 'fallen') { nearPaludis = null; return null; }
    const x = col - town.c, y = row - town.r, last = hasWorldFlag('paludis_square_taken') ? 5 : 10, fx = from && from.col - town.c, fy = from && from.row - town.r,
          close = held(x, y, last) && !(from && held(fx, fy, last) && toDoors(x, y) > toDoors(fx, fy)),
          come = (what) => { const came = what && (nearPaludis !== what || close); nearPaludis = what; return came ? what : null; },   // (turned away from, it springs again right before the guards)
          Q = PALUDIS.SQUARE, inSquare = x > Q.x0 && x < Q.x1 && y >= Q.y0 && y < Q.y1;
    if (mode !== 'storm') return come(close ? (mode === 'sneak' ? 'paludis_front' : 'paludis_barred') : null);
    if (!hasWorldFlag('paludis_square_taken')) return close ? come('paludis_square') : come(inSquare && y <= Q.y1 - 2 ? 'paludis_square' : null);   // (out in the open: no house stands in the way of them)
    if (!hasWorldFlag('paludis_steps_taken')) return come(close || (inSquare && held(x, y, 6)) ? 'paludis_steps' : null);
    return come(null);
}

/** The story scene that springs on this step, if any: { id, quiet: it starts without a sound of its own } (BiomeModel.getEncounter). `from`: as in paludisWave. */
export function storyAmbush(biomeId, from = null) {
    if (krakenAmbushDue(biomeId)) return { id: 'dry_kraken_ambush' };
    const road = newRoad();
    if (outpostStormDue()) { if (!road) return { id: 'outpost_storm' }; if (!hasWorldFlag('outpost_breached')) return { id: 'north_gate', quiet: true }; }
    if (outpostYardDue()) return { id: road ? 'north_beast' : 'outpost_yard' };
    if (landingDue(biomeId)) return { id: 'north_landing', quiet: true };
    if (cageDue(biomeId)) return { id: 'north_cage', quiet: true };
    if (jaegerBridgeDue(biomeId)) return { id: road ? 'north_bridge' : 'jaeger_bridge' };
    if (outpostReturnDue()) return { id: 'outpost_return' };
    const wave = paludisWave(undefined, undefined, from);
    if (wave) return wave === 'paludis_barred' ? { id: wave, quiet: true } : { id: wave };
    return null;
}
