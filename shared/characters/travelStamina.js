// shared/characters/travelStamina.js: what getting about the map does to the party's stamina. Running and wading spend it, walking on dry ground and
// standing still give it back, a share of each member's max stamina a second, so it means the same at level 1 and at level 40. Everyone who is up
// pays and recovers alike (a fallen or shackled member does neither). With nothing left the party walks until it has its breath back.
// The overworld calls tickTravel every step of its clock, outside fights, menus and work (screens/overworld/overworldController.js).
import { gameState } from '../core/gameState.js';

export const TRAVEL_STAMINA = {
    RUN: -0.02,           // 50 seconds of running from full to nothing
    WADE: -0.03,          // through the shallows, on top of running if the party does both
    WALK: 0.04,           // 25 seconds of walking from nothing to full
    STAND: 0.06,
    SECOND_WIND: 0.15     // out of breath, the party runs again once the leader is back to this share
};

/** The share of max stamina a second: `how` = { moving, running, wading, sliding }. */
export function travelRate({ moving = false, running = false, wading = false, sliding = false } = {}) {
    if (!moving) return TRAVEL_STAMINA.STAND;
    if (sliding) return 0;                       // (across ice: nobody is doing anything)
    const effort = (running ? TRAVEL_STAMINA.RUN : 0) + (wading ? TRAVEL_STAMINA.WADE : 0);
    return effort || TRAVEL_STAMINA.WALK;
}

const parts = new WeakMap();   // member -> the part of a point not spent or regained yet (stamina is whole numbers)

export function tickTravel(dt, how, state = gameState) {
    const rate = travelRate(how);
    if (!rate || !(dt > 0)) return;
    for (const m of (state.party && state.party.members) || []) {
        if (!m || typeof m.modifyResource !== 'function' || m.shackled || (m.isDead && m.isDead()) || !(m.maxStamina > 0)) continue;
        const sum = (parts.get(m) || 0) + m.maxStamina * rate * dt;
        const whole = Math.trunc(sum);
        parts.set(m, sum - whole);
        if (whole) m.modifyResource('stamina', whole);
        if ((rate > 0 && m.stamina >= m.maxStamina) || (rate < 0 && m.stamina <= 0)) parts.set(m, 0);
    }
}

/** How full the leader is, 0..1 (1 with nobody there). */
export function staminaShare(state = gameState) {
    const lead = state.party && state.party.members && state.party.members[0];
    return lead && lead.maxStamina > 0 ? Math.max(0, Math.min(1, lead.stamina / lead.maxStamina)) : 1;
}
