import { ItemDefinitions } from './itemDefinitions.js';

// Weapon attribute requirements, in the spirit of Souls games: any weapon can be equipped, but a wielder who does not meet ALL of its
// requirements hits much softer with it. Requirements stay the same at every upgrade level: a weapon you can wield, you can keep upgrading.
//
// A weapon definition carries:
//   requirements: { strength: 8, dexterity: 8 }   what it asks for, at any level
// StatCalculator applies the penalty; the tooltip, the character summary and the workshop show the numbers.

// BALANCE KNOB: share of the attack a wielder keeps, in the weapon's damage types, while any requirement is unmet. 0.6 = 40% less damage.
export const UNMET_REQUIREMENT_DAMAGE_SCALE = 0.6;

const REQUIREMENT_ORDER = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];

const defOf = (itemOrDef) => {
    if (!itemOrDef) return null;
    if (typeof itemOrDef === 'string') return ItemDefinitions[itemOrDef] || null;
    // an item instance (ItemModel), a { defId } stub, or a definition itself
    return itemOrDef.definition || ItemDefinitions[itemOrDef.defId] || (itemOrDef.type ? itemOrDef : ItemDefinitions[itemOrDef.id]) || null;
};

/** The requirements of a weapon definition (the same at every item level: `level` is kept for callers that pass one). {} when it has none. */
export function requirementsAt(itemOrDef, level = 1) {   // eslint-disable-line no-unused-vars
    const def = defOf(itemOrDef);
    if (!def || !def.requirements) return {};
    const out = {};
    for (const attr of REQUIREMENT_ORDER) {
        const need = def.requirements[attr] || 0;
        if (need > 0) out[attr] = need;
    }
    return out;
}

/** The requirements of an item instance at its current level. */
export function requirementsOf(item) {
    return requirementsAt(item, (item && item.level) || 1);
}

/** The requirements a set of attributes falls short of: [{ attr, need, have }] (empty when all are met). */
export function unmetRequirements(requirements, attributes = {}) {
    const unmet = [];
    for (const [attr, need] of Object.entries(requirements || {})) {
        const have = attributes[attr] || 0;
        if (have < need) unmet.push({ attr, need, have });
    }
    return unmet;
}

/**
 * Rows for showing requirements: [{ attr, need, have, met }] in attribute order. `attributes` is the character's final attributes
 * (StatCalculator.calculate); without one every row counts as met (have is null).
 */
export function requirementRows(requirements, attributes = null) {
    return Object.entries(requirements || {}).map(([attr, need]) => {
        const have = attributes ? (attributes[attr] || 0) : null;
        return { attr, need, have, met: have === null || have >= need };
    });
}
