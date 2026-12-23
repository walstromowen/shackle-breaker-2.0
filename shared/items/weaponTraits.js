// shared/items/weaponTraits.js: quirks a weapon found as loot can carry (one at most). Browser-free.
// Players know them as "tempers" (a character's traits are a different thing: abilities/traitDefinitions.js).
//
// A trait lives on the item (item.trait = id), beside its level and enchantment (items/dropVariants.js rolls it). Each one uses one of these:
//   attack      every attack number of the weapon is multiplied by this (ItemModel.attack)
//   combat      added to the weapon's secondary stats: speed, critChance, critMultiplier, accuracy, evasion (ItemModel.combat)
//   hitStatus   a chance to put a status on an enemy it damages (items/enchantments.js enchantmentStatuses)
//   leech       the wielder heals this share of the damage their hits deal (AbilitySystem)
//   execute     damage multiplier against a target under `below` of its health, or over `above` of it (AbilitySystem)
export const WEAPON_TRAITS = {
    serrated: { id: 'serrated', name: 'Serrated', description: 'Hits on an enemy have a 15% chance to make it bleed.', hitStatus: { status: 'bleed', chance: 0.15, duration: 3 } },
    heavy: { id: 'heavy', name: 'Heavy', description: '20% more attack, 2 less speed.', attack: 1.2, combat: { speed: -2 } },
    swift: { id: 'swift', name: 'Swift', description: '+2 speed.', combat: { speed: 2 } },
    keen: { id: 'keen', name: 'Keen', description: '+10% critical chance.', combat: { critChance: 0.1 } },
    brutal: { id: 'brutal', name: 'Brutal', description: 'Critical hits strike much harder (+0.4x).', combat: { critMultiplier: 0.4 } },
    balanced: { id: 'balanced', name: 'Balanced', description: '+10 accuracy.', combat: { accuracy: 10 } },
    parrying: { id: 'parrying', name: 'Parrying', description: '+10 evasion.', combat: { evasion: 10 } },
    vampiric: { id: 'vampiric', name: 'Vampiric', description: 'You heal 10% of the damage your hits deal.', leech: 0.1 },
    headsman: { id: 'headsman', name: "Headsman's", description: '25% more damage to enemies below 35% health.', execute: { below: 0.35, multiplier: 1.25 } },
    hunter: { id: 'hunter', name: "Hunter's", description: '20% more damage to enemies above 80% health.', execute: { above: 0.8, multiplier: 1.2 } },
    hobbling: { id: 'hobbling', name: 'Hobbling', description: 'Hits on an enemy have a 15% chance to slow it.', hitStatus: { status: 'slowed', chance: 0.15, duration: 3 } },
    dulling: { id: 'dulling', name: 'Dulling', description: 'Hits on an enemy have a 15% chance to weaken its attacks.', hitStatus: { status: 'weakened', chance: 0.15, duration: 3 } },
    sundering: { id: 'sundering', name: 'Sundering', description: 'Hits on an enemy have a 15% chance to lower its defense.', hitStatus: { status: 'vulnerable', chance: 0.15, duration: 2 } },
    feinting: { id: 'feinting', name: 'Feinting', description: 'Hits on an enemy have a 20% chance to make it easier to hit.', hitStatus: { status: 'exposed', chance: 0.2, duration: 3 } },
    concussive: { id: 'concussive', name: 'Concussive', description: 'Hits on an enemy have a 6% chance to knock it down.', hitStatus: { status: 'knocked_down', chance: 0.06, duration: 1 } },
    reckless: { id: 'reckless', name: 'Reckless', description: '15% more attack, 10 less evasion.', attack: 1.15, combat: { evasion: -10 } },
    weighted: { id: 'weighted', name: 'Weighted', description: 'Critical hits strike far harder (+0.6x), 10 less accuracy.', combat: { critMultiplier: 0.6, accuracy: -10 } },
    duelist: { id: 'duelist', name: "Duelist's", description: '+1 speed, +5 accuracy, +5 evasion.', combat: { speed: 1, accuracy: 5, evasion: 5 } },
    thirsting: { id: 'thirsting', name: 'Thirsting', description: 'You heal 20% of the damage your hits deal, but attack is 10% lower.', attack: 0.9, leech: 0.2 }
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
