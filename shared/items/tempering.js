/* Choosing the temper of a weapon as it is made, and rerolling one (items/weaponTraits.js). The reroll: Codey does it, at his whetstone (the workshop screen's 'tempering' station,
   opened from his conversation). The fee is a share of what the weapon is worth now, so a plain blade is cheap to rework and a fine one
   is not. The new temper is never the one it had. */
import { gameState } from '../core/gameState.js';
import { WEAPON_TRAITS, traitOf } from './weaponTraits.js';
import { rollsVariant } from './dropVariants.js';

export const TEMPERING_STATION = 'tempering';
export const TEMPER_FEE_SHARE = 0.4;
export const TEMPER_FEE_MIN = 20;

/* A weapon made at a workshop always has a temper, and the player says which: one of TEMPER_CHOICES offered (the crafting screen). What is offered for a recipe
   stands until that weapon is made (party.temperOffers, saved): looking away does not bring others. */
export const TEMPER_CHOICES = 3;
export const canTemper = (defId) => rollsVariant(defId);

/** The tempers offered for a recipe (their definitions), the same ones until clearTemperOffer. */
export function temperOffer(recipeId, rand = Math.random) {
    const offers = gameState.party.temperOffers || (gameState.party.temperOffers = {});
    const known = (offers[recipeId] || []).filter(id => WEAPON_TRAITS[id]);
    if (known.length !== TEMPER_CHOICES) {
        const pool = Object.keys(WEAPON_TRAITS);
        offers[recipeId] = Array.from({ length: TEMPER_CHOICES }, () => pool.splice(Math.min(pool.length - 1, Math.floor(rand() * pool.length)), 1)[0]);
    }
    return offers[recipeId].map(id => WEAPON_TRAITS[id]);
}
export function clearTemperOffer(recipeId) { if (gameState.party.temperOffers) delete gameState.party.temperOffers[recipeId]; }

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
