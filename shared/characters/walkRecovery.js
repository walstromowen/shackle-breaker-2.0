// shared/characters/walkRecovery.js: walking gets your breath and your focus back, slowly. Every WALK_RECOVERY.EVERY steps on the map (outside a
// fight) each party member who is up gets back WALK_RECOVERY.SHARE of their max stamina and of their max insight (at least 1 point of each).
// A fainted or shackled member gets nothing (resting at a campfire, or an item, is for them). Called by the overworld at the end of each step.
import { gameState } from '../core/gameState.js';

export const WALK_RECOVERY = { EVERY: 4, SHARE: 0.02 };

export function walkStep(state = gameState) {
    const party = state.party;
    if (!party || !Array.isArray(party.members)) return false;
    party.walkSteps = ((party.walkSteps || 0) + 1) % WALK_RECOVERY.EVERY;
    if (party.walkSteps !== 0) return false;
    let any = false;
    for (const m of party.members) {
        if (!m || typeof m.modifyResource !== 'function' || m.shackled || (m.isDead && m.isDead())) continue;
        for (const [res, max] of [['stamina', m.maxStamina], ['insight', m.maxInsight]]) {
            if (!(max > 0) || m[res] >= max) continue;
            m.modifyResource(res, Math.max(1, Math.round(max * WALK_RECOVERY.SHARE)));
            any = true;
        }
    }
    return any;
}
