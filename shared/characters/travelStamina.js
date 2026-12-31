// shared/characters/travelStamina.js: what getting about the map does to the party's stamina. Running and wading spend it, a share of each member's max
// stamina a second. What gives it back is their stamina recovery (the stat a round of combat gives back: StatCalculator), so whatever raises it, an
// attribute, a ring, a trait, is felt on the road too: walking on dry ground and standing still give back part of it every second, and even a runner
// keeps a little of it, so one who recovers well runs for longer, and is up and running again sooner. Everyone who is up pays and recovers for
// themselves (a fallen or shackled member does neither). With nothing left the party walks until its leader has their breath back.
// The overworld calls tickTravel every step of its clock, outside fights, menus and work (screens/overworld/overworldController.js).
import { gameState } from '../core/gameState.js';

// (An ordinary character's stamina recovery is about an eighth of their max stamina, at any level: the times below are theirs, with no gear or trait to help.)
export const TRAVEL_STAMINA = {
    RUN: 0.032,           // spent: a share of max stamina a second. 50 seconds of running from full to nothing, with what is kept below
    WADE: 0.03,           // through the shallows, on top of running if the party does both
    WADE_ALONE: 0.042,
    KEPT: 0.1,            // given back: a share of the stamina recovery a second, while running or wading,
    WALK: 1 / 3,          // walking (25 seconds from nothing to full)
    STAND: 1 / 2,         // and standing still
    LEAST: 0.25,          // running and wading always spend at least this much of their price, however well one recovers
    SECOND_WIND: 0.15     // out of breath, the party runs again once the leader is back to this share
};

/** The points of stamina a second `member` gains (or, below 0, spends): `how` = { moving, running, wading, sliding }. */
export function travelRate({ moving = false, running = false, wading = false, sliding = false } = {}, member) {
    if (!member) return 0;
    const T = TRAVEL_STAMINA, recovery = roadRecovery(member.staminaRecovery);
    if (!moving) return recovery * T.STAND;
    if (sliding) return 0;                       // (across ice: nobody is doing anything)
    const price = member.maxStamina * (running ? T.RUN + (wading ? T.WADE : 0) : wading ? T.WADE_ALONE : 0);
    return price ? -Math.max(price * T.LEAST, price - recovery * T.KEPT) : recovery * T.WALK;
}

/** A recovery as the road counts it: never below 1, so that nobody is left spent for good. */
export function roadRecovery(value) { return Math.max(1, value || 0); }

const parts = new WeakMap();   // member -> the part of a point not spent or regained yet (stamina is whole numbers)

export function tickTravel(dt, how, state = gameState) {
    if (!(dt > 0)) return;
    for (const m of (state.party && state.party.members) || []) {
        if (!m || typeof m.modifyResource !== 'function' || m.shackled || (m.isDead && m.isDead()) || !(m.maxStamina > 0)) continue;
        const rate = travelRate(how, m);
        if (!rate) continue;
        const sum = (parts.get(m) || 0) + rate * dt;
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
