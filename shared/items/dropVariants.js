// shared/items/dropVariants.js: weapons found as loot are not all the same. Browser-free.
//
// A weapon that comes out of a loot table (a fallen enemy, a chest, a search: InventorySystem.addLoot) rolls
//   - its level: never above the act (act 1 only level 1, act 2 up to level 2...: LEVEL_ODDS), nor past the weapon's own maxLevel;
//   - an enchantment, now and then (ENCHANT_CHANCE, more likely as the acts go on): one of an element's, as the Enchanter's Table would give it
//     (rollEnchantment), on a weapon that can carry one (canEnchant: not a shield, not a tool without a physical attack);
//   - a trait, more often (items/weaponTraits.js TRAIT_CHANCE).
// A weapon bought or handed over in the story is a plain level-1 one (InventorySystem.addItem); one that is crafted has a temper the player chooses (items/tempering.js).
import { ItemDefinitions } from './itemDefinitions.js';
import { ENCHANTMENTS, rollEnchantment, canEnchant, enchantmentOf } from './enchantments.js';
import { TRAIT_CHANCE, rollTrait, traitOf } from './weaponTraits.js';

/* By act: the chance of each level, [L1, L2, ...]. The highest level that can drop is the act's number. */
export const LEVEL_ODDS = {
    1: [1],
    2: [0.65, 0.35],
    3: [0.35, 0.40, 0.25],
    4: [0.15, 0.30, 0.35, 0.20]
};
/* By act: the chance a found weapon carries an enchantment. */
export const ENCHANT_CHANCE = { 1: 0.10, 2: 0.18, 3: 0.26, 4: 0.34 };

const ELEMENTS = [...new Set(Object.values(ENCHANTMENTS).map(e => e.element))];

/** Does a dropped `defId` roll a variant? Weapons only (not shields, ammo, tools that are not weapons). */
export function rollsVariant(defId) {
    const def = ItemDefinitions[defId];
    return !!(def && def.type === 'weapon');
}

/**
 * The variant of a dropped weapon: { level, enchantment, trait } (the last two null for none), or null for anything that does not roll one.
 * @param act the act being played (1..4; later acts use act 4's odds)   @param rand numbers in [0, 1)
 */
export function rollWeaponVariant(defId, act = 1, rand = Math.random) {
    if (!rollsVariant(defId)) return null;
    const def = ItemDefinitions[defId];
    const a = Math.max(1, Math.min(4, act | 0 || 1));
    const odds = LEVEL_ODDS[a];
    let r = rand(), level = 1;
    for (let i = 0; i < odds.length; i++) { r -= odds[i]; if (r < 0) { level = i + 1; break; } }
    level = Math.min(level, def.maxLevel || 1);
    let enchantment = null;
    if (canEnchant({ defId, definition: def }) && rand() < ENCHANT_CHANCE[a]) {
        enchantment = rollEnchantment(ELEMENTS[Math.floor(rand() * ELEMENTS.length)], rand);
    }
    const trait = rand() < TRAIT_CHANCE[a] ? rollTrait(rand) : null;
    return { level, enchantment, trait };
}

/** "Lv 3 Flame-Wrought Shortsword" (the level only past 1, the enchantment's name when it has one). */
export function variantName(defId, variant) {
    const def = ItemDefinitions[defId];
    const ench = variant && variant.enchantment ? enchantmentOf({ enchantment: variant.enchantment }) : null;
    const parts = [];
    if (variant && variant.level > 1) parts.push(`Lv ${variant.level}`);
    const trait = traitOf(variant);
    if (trait) parts.push(trait.name);
    if (ench) parts.push(ench.name);
    parts.push((def && def.name) || defId);
    return parts.join(' ');
}
