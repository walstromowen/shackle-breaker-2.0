// shared/characters/walkRecovery.js: a walk clears the head. Every WALK_RECOVERY.EVERY steps on the map (outside a fight) each party member who
// is up gets back WALK_RECOVERY.SHARE of their insight recovery (the stat a round of combat gives back: StatCalculator), so whatever raises it is felt
// on the road too. What is less than a point is kept for the next time. Stamina goes by the clock instead: travelStamina.js.
// A fainted or shackled member gets nothing (resting at a campfire, or an item, is for them). Called by the overworld at the end of each step.
import { gameState } from '../core/gameState.js';
import { roadRecovery } from './travelStamina.js';

export const WALK_RECOVERY = { EVERY: 4, SHARE: 0.2 };   // (an ordinary character's insight recovery is about a tenth of their max insight: 2% of it every 4 steps)

const parts = new WeakMap();   // member -> the part of a point not given back yet (insight is whole numbers)

export function walkStep(state = gameState) {
    const party = state.party;
    if (!party || !Array.isArray(party.members)) return false;
    party.walkSteps = ((party.walkSteps || 0) + 1) % WALK_RECOVERY.EVERY;
    if (party.walkSteps !== 0) return false;
    let any = false;
    for (const m of party.members) {
        if (!m || typeof m.modifyResource !== 'function' || m.shackled || (m.isDead && m.isDead())) continue;
        const max = m.maxInsight;
        if (!(max > 0) || m.insight >= max) continue;
        const sum = (parts.get(m) || 0) + roadRecovery(m.insightRecovery) * WALK_RECOVERY.SHARE, whole = Math.floor(sum + 1e-9);
        parts.set(m, Math.max(0, sum - whole));
        if (!whole) continue;
        m.modifyResource('insight', whole);
        any = true;
    }
    return any;
}
