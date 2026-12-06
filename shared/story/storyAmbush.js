// shared/story/storyAmbush.js: story scenes that spring on the player out in the open, as an ambush does, when their quests say it is time
// (BiomeModel.getEncounter asks before its own roll).
//
//   dry_kraken_ambush   "Behind the Mirage" (codey3): the miragewright killed, its body bursts into a vortex of sand that gathers in the distance
//                       (mirage_vortex, after the fight: SceneManager), and that spot, an open stretch of sand, is pinned on the player's map
//                       (WorldManager.noticeKrakenSand, kept on the quest as `krakenAt`). Once the rest of the quest is done (the level) and the
//                       Dry Kraken is not, stepping onto that sand wakes it (story/encounters/story/codey.js). It holds Codey. A lost fight leaves
//                       it waiting there for the next visit.
import { gameState } from '../core/gameState.js';
import { QuestDefinitions } from './questDefinitions.js';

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

/** The story scene that springs on this step, if any: { id } (BiomeModel.getEncounter). */
export function storyAmbush(biomeId) {
    if (krakenAmbushDue(biomeId)) return { id: 'dry_kraken_ambush' };
    return null;
}
