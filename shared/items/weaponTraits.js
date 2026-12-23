// shared/items/weaponTraits.js: quirks a weapon found as loot can carry (one at most). Browser-free.
// Players know them as "tempers" (a character's traits are a different thing: abilities/traitDefinitions.js).
//
// A trait lives on the item (item.trait = id), beside its level and enchantment (items/dropVariants.js rolls it). Each one uses one of these:
//   attack      every attack number of the weapon is multiplied by this (ItemModel.attack)
//   combat      added to the weapon's secondary stats: speed, critChance, critMultiplier, accuracy, evasion (ItemModel.combat)
//   hitStatus   a chance to put a status on an enemy it damages (items/enchantments.js enchantmentStatuses)
//   leech       the wielder heals this share of the damage their hits deal (AbilitySystem)
//   execute     damage multiplier against a target under `below` of its health (AbilitySystem)
export const WEAPON_TRAITS = {
    serrated: { id: 'serrated', name: 'Serrated', description: 'Hits on an enemy have a 15% chance to make it bleed.', hitStatus: { status: 'bleed', chance: 0.15, duration: 3 } },
    heavy: { id: 'heavy', name: 'Heavy', description: '20% more attack, 2 less speed.', attack: 1.2, combat: { speed: -2 } },
    swift: { id: 'swift', name: 'Swift', description: '+2 speed.', combat: { speed: 2 } },
    keen: { id: 'keen', name: 'Keen', description: '+10% critical chance.', combat: { critChance: 0.1 } },
    brutal: { id: 'brutal', name: 'Brutal', description: 'Critical hits strike much harder (+0.4x).', combat: { critMultiplier: 0.4 } },
    balanced: { id: 'balanced', name: 'Balanced', description: '+10 accuracy.', combat: { accuracy: 10 } },
    parrying: { id: 'parrying', name: 'Parrying', description: '+10 evasion.', combat: { evasion: 10 } },
    vampiric: { id: 'vampiric', name: 'Vampiric', description: 'You heal 10% of the damage your hits deal.', leech: 0.1 },
    headsman: { id: 'headsman', name: "Headsman's", description: '25% more damage to enemies below 35% health.', execute: { below: 0.35, multiplier: 1.25 } }
};

/* By act: the chance a found weapon carries a trait. */
export const TRAIT_CHANCE = { 1: 0.25, 2: 0.35, 3: 0.45, 4: 0.55 };

export const TRAIT_VALUE_BONUS = 1.25;   // a weapon with a trait is worth this much more

export const traitOf = (item) => (item && item.trait && WEAPON_TRAITS[item.trait]) || null;

export function rollTrait(rand = Math.random) {
    const ids = Object.keys(WEAPON_TRAITS);
    return ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))];
}

/** The traits of every weapon an entity (or a combatant) has equipped. */
export function equippedTraits(entity) {
    const owner = entity && (entity.originalEntity || entity);
    const equipment = (owner && (owner.state?.equipment || owner.equipment)) || {};
    return Object.values(equipment).map(i => (i && typeof i === 'object' ? traitOf(i) : null)).filter(Boolean);
}
