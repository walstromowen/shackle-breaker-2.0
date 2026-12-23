/* Rerolling a weapon's temper (items/weaponTraits.js): Codey does it, at his whetstone (the workshop screen's 'tempering' station,
   opened from his conversation). The fee is a share of what the weapon is worth now, so a plain blade is cheap to rework and a fine one
   is not. The new temper is never the one it had. */
import { gameState } from '../core/gameState.js';
import { WEAPON_TRAITS, traitOf } from './weaponTraits.js';

export const TEMPERING_STATION = 'tempering';
export const TEMPER_FEE_SHARE = 0.4;
export const TEMPER_FEE_MIN = 20;

export const canReroll = (item) => !!traitOf(item);

/** Codey's fee for this weapon: 40% of its value, to the nearest 5, and never under 20. */
export function rerollFee(item) {
    return Math.max(TEMPER_FEE_MIN, Math.round(((item && item.value) || 0) * TEMPER_FEE_SHARE / 5) * 5);
}

/** Pays the fee and gives the weapon another temper. { fee, before, after } (trait definitions), or null when it cannot be done. */
export function rerollTemper(item, rand = Math.random) {
    if (!canReroll(item)) return null;
    const fee = rerollFee(item);
    if ((gameState.party.currency || 0) < fee) return null;
    const before = traitOf(item);
    const others = Object.values(WEAPON_TRAITS).filter(t => t.id !== before.id);
    const after = others[Math.min(others.length - 1, Math.floor(rand() * others.length))];
    gameState.party.currency -= fee;
    item.trait = after.id;
    return { fee, before, after };
}
