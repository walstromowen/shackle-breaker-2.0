// shared/items/weaponTraits.js: quirks a weapon found as loot can carry (one at most). Browser-free.
// Players know them as "tempers" (a character's traits are a different thing: abilities/traitDefinitions.js).
//
// A trait lives on the item (item.trait = id), beside its level and enchantment (items/dropVariants.js rolls it). Each one uses one of these:
//   attack      every attack number of the weapon is multiplied by this (ItemModel.attack)
//   combat      added to the weapon's secondary stats: speed, critChance, critMultiplier, accuracy, evasion (ItemModel.combat)
//   hitStatus   a chance to put a status on an enemy it damages (items/enchantments.js enchantmentStatuses)
//   leech       the wielder heals this share of the damage their hits deal (AbilitySystem); leechStamina / leechInsight give it back as those
//   bane        damage multiplier against a target carrying one of `tags`
//   against     damage multiplier against a target suffering one of `statuses`
//   wounded     damage multiplier while the wielder is under `below` of their health; fresh: while at or over `above` of it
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
    thirsting: { id: 'thirsting', name: 'Thirsting', description: 'You heal 20% of the damage your hits deal, but attack is 10% lower.', attack: 0.9, leech: 0.2 },
    honed: { id: 'honed', name: 'Honed', description: '8% more attack.', attack: 1.08 },
    masterwork: { id: 'masterwork', name: 'Masterwork', description: '15% more attack.', attack: 1.15 },
    featherlight: { id: 'featherlight', name: 'Featherlight', description: '8% less attack, +3 speed.', combat: { speed: 3 }, attack: 0.92 },
    ponderous: { id: 'ponderous', name: 'Ponderous', description: '30% more attack, -4 speed.', attack: 1.3, combat: { speed: -4 } },
    needlepoint: { id: 'needlepoint', name: 'Needlepoint', description: '8% less attack, +15% critical chance.', combat: { critChance: 0.15 }, attack: 0.92 },
    savage: { id: 'savage', name: 'Savage', description: '+5% critical chance, +0.2x critical damage.', combat: { critChance: 0.05, critMultiplier: 0.2 } },
    ruinous: { id: 'ruinous', name: 'Ruinous', description: '+0.8x critical damage, -5% critical chance.', combat: { critMultiplier: 0.8, critChance: -0.05 } },
    trueflight: { id: 'trueflight', name: 'Trueflight', description: '5% less attack, +20 accuracy.', combat: { accuracy: 20 }, attack: 0.95 },
    wardbound: { id: 'wardbound', name: 'Wardbound', description: '8% less attack, +15 evasion.', combat: { evasion: 15 }, attack: 0.92 },
    veteran: { id: 'veteran', name: 'Veteran\'s', description: '5% more attack, +5 accuracy.', attack: 1.05, combat: { accuracy: 5 } },
    raider: { id: 'raider', name: 'Raider\'s', description: '5% more attack, +1 speed.', attack: 1.05, combat: { speed: 1 } },
    assassin: { id: 'assassin', name: 'Assassin\'s', description: '+2 speed, +5% critical chance.', combat: { speed: 2, critChance: 0.05 } },
    sentry: { id: 'sentry', name: 'Sentry\'s', description: '+10 accuracy, +5 evasion.', combat: { accuracy: 10, evasion: 5 } },
    dancer: { id: 'dancer', name: 'Dancer\'s', description: '5% less attack, +2 speed, +8 evasion.', combat: { speed: 2, evasion: 8 }, attack: 0.95 },
    gambler: { id: 'gambler', name: 'Gambler\'s', description: '+20% critical chance, -15 accuracy.', combat: { critChance: 0.2, accuracy: -15 } },
    unwieldy: { id: 'unwieldy', name: 'Unwieldy', description: '25% more attack, -12 accuracy.', attack: 1.25, combat: { accuracy: -12 } },
    marksman: { id: 'marksman', name: 'Marksman\'s', description: '+8 accuracy, +7% critical chance.', combat: { accuracy: 8, critChance: 0.07 } },
    scout: { id: 'scout', name: 'Scout\'s', description: '+1 speed, +7 evasion.', combat: { speed: 1, evasion: 7 } },
    butcher: { id: 'butcher', name: 'Butcher\'s', description: '10% more attack, +0.2x critical damage.', attack: 1.1, combat: { critMultiplier: 0.2 } },
    squire: { id: 'squire', name: 'Squire\'s', description: '4% more attack, +5 evasion.', attack: 1.04, combat: { evasion: 5 } },
    tempered: { id: 'tempered', name: 'Tempered', description: '6% more attack, +4% critical chance.', attack: 1.06, combat: { critChance: 0.04 } },
    eager: { id: 'eager', name: 'Eager', description: '+4 speed, -8 accuracy.', combat: { speed: 4, accuracy: -8 } },
    patient: { id: 'patient', name: 'Patient', description: '5% more attack, +15 accuracy, -2 speed.', combat: { accuracy: 15, speed: -2 }, attack: 1.05 },
    barbed: { id: 'barbed', name: 'Barbed', description: '8% less attack. Hits on an enemy have a 25% chance to make it bleed.', hitStatus: { status: 'bleed', chance: 0.25, duration: 3 }, attack: 0.92 },
    smouldering: { id: 'smouldering', name: 'Smouldering', description: 'Hits on an enemy have a 12% chance to set it burning.', hitStatus: { status: 'burn', chance: 0.12, duration: 3 } },
    blistering: { id: 'blistering', name: 'Blistering', description: '8% less attack. Hits on an enemy have a 22% chance to set it burning.', hitStatus: { status: 'burn', chance: 0.22, duration: 3 }, attack: 0.92 },
    tainted: { id: 'tainted', name: 'Tainted', description: 'Hits on an enemy have a 10% chance to poison it.', hitStatus: { status: 'poison', chance: 0.1, duration: 3 } },
    festering: { id: 'festering', name: 'Festering', description: '10% less attack. Hits on an enemy have a 20% chance to poison it.', hitStatus: { status: 'poison', chance: 0.2, duration: 3 }, attack: 0.9 },
    dripping: { id: 'dripping', name: 'Dripping', description: 'Hits on an enemy have a 30% chance to soak it.', hitStatus: { status: 'wet', chance: 0.3, duration: 3 } },
    snaring: { id: 'snaring', name: 'Snaring', description: 'Hits on an enemy have a 7% chance to bind it.', hitStatus: { status: 'bound', chance: 0.07, duration: 1 } },
    numbing: { id: 'numbing', name: 'Numbing', description: 'Hits on an enemy have a 6% chance to paralyze it.', hitStatus: { status: 'paralyzed', chance: 0.06, duration: 1 } },
    rimed: { id: 'rimed', name: 'Rimed', description: 'Hits on an enemy have a 6% chance to freeze it.', hitStatus: { status: 'frozen', chance: 0.06, duration: 1 } },
    gloaming: { id: 'gloaming', name: 'Gloaming', description: 'Hits on an enemy have a 18% chance to dim its dark, light and arcane attacks.', hitStatus: { status: 'dimmed', chance: 0.18, duration: 3 } },
    muffling: { id: 'muffling', name: 'Muffling', description: 'Hits on an enemy have a 18% chance to suppress its elemental attacks.', hitStatus: { status: 'suppressed', chance: 0.18, duration: 3 } },
    crippling: { id: 'crippling', name: 'Crippling', description: '7% less attack. Hits on an enemy have a 25% chance to slow it.', hitStatus: { status: 'slowed', chance: 0.25, duration: 3 }, attack: 0.93 },
    cowing: { id: 'cowing', name: 'Cowing', description: '7% less attack. Hits on an enemy have a 25% chance to weaken its attacks.', hitStatus: { status: 'weakened', chance: 0.25, duration: 3 }, attack: 0.93 },
    splitting: { id: 'splitting', name: 'Splitting', description: '7% less attack. Hits on an enemy have a 25% chance to lower its defense.', hitStatus: { status: 'vulnerable', chance: 0.25, duration: 2 }, attack: 0.93 },
    wolfsbane: { id: 'wolfsbane', name: 'Wolfsbane', description: '25% more damage to beasts.', bane: { tags: ['BEAST'], label: 'beasts', multiplier: 1.25 } },
    manslayer: { id: 'manslayer', name: 'Manslayer\'s', description: '18% more damage to humanoids.', bane: { tags: ['HUMANOID'], label: 'humanoids', multiplier: 1.18 } },
    gravewarden: { id: 'gravewarden', name: 'Gravewarden\'s', description: '35% more damage to the undead.', bane: { tags: ['UNDEAD'], label: 'the undead', multiplier: 1.35 } },
    witchfinder: { id: 'witchfinder', name: 'Witchfinder\'s', description: '30% more damage to magical creatures.', bane: { tags: ['MAGICAL'], label: 'magical creatures', multiplier: 1.3 } },
    champion: { id: 'champion', name: 'Champion\'s', description: '25% more damage to elite enemies.', bane: { tags: ['ELITE'], label: 'elite enemies', multiplier: 1.25 } },
    giantfeller: { id: 'giantfeller', name: 'Giantfeller\'s', description: '15% more damage to bosses.', bane: { tags: ['BOSS'], label: 'bosses', multiplier: 1.15 } },
    sunderer: { id: 'sunderer', name: 'Sunderer\'s', description: '35% more damage to constructs and the armored.', bane: { tags: ['CONSTRUCT', 'ARMORED'], label: 'constructs and the armored', multiplier: 1.35 } },
    absolver: { id: 'absolver', name: 'Absolver\'s', description: '35% more damage to the cursed and cultists.', bane: { tags: ['CURSED', 'CULTIST'], label: 'the cursed and cultists', multiplier: 1.35 } },
    deserter: { id: 'deserter', name: 'Deserter\'s', description: '30% more damage to soldiers.', bane: { tags: ['SOLDIER'], label: 'soldiers', multiplier: 1.3 } },
    exorcist: { id: 'exorcist', name: 'Exorcist\'s', description: '40% more damage to spirits and shadows.', bane: { tags: ['SPIRIT', 'GHOST', 'SHADOW'], label: 'spirits and shadows', multiplier: 1.4 } },
    dunewalker: { id: 'dunewalker', name: 'Dunewalker\'s', description: '30% more damage to desert creatures.', bane: { tags: ['DESERT'], label: 'desert creatures', multiplier: 1.3 } },
    frostwalker: { id: 'frostwalker', name: 'Frostwalker\'s', description: '35% more damage to creatures of the snows.', bane: { tags: ['SNOW', 'FROSTBOUND', 'SNOWY_MOUNTAINS'], label: 'creatures of the snows', multiplier: 1.35 } },
    fisher: { id: 'fisher', name: 'Fisher\'s', description: '40% more damage to water creatures.', bane: { tags: ['AQUATIC'], label: 'water creatures', multiplier: 1.4 } },
    exterminator: { id: 'exterminator', name: 'Exterminator\'s', description: '40% more damage to insects, spiders and swarms.', bane: { tags: ['INSECT', 'ARACHNID', 'SWARM'], label: 'insects, spiders and swarms', multiplier: 1.4 } },
    houndmaster: { id: 'houndmaster', name: 'Houndmaster\'s', description: '35% more damage to wolves, cats and bears.', bane: { tags: ['CANINE', 'FELINE', 'URSINE'], label: 'wolves, cats and bears', multiplier: 1.35 } },
    liberator: { id: 'liberator', name: 'Liberator\'s', description: '30% more damage to Panzerians.', bane: { tags: ['PANZERIAN'], label: 'Panzerians', multiplier: 1.3 } },
    bloodhound: { id: 'bloodhound', name: 'Bloodhound\'s', description: '25% more damage to bleeding enemies.', against: { statuses: ['bleed'], label: 'bleeding', multiplier: 1.25 } },
    kindling: { id: 'kindling', name: 'Kindling', description: '30% more damage to burning enemies.', against: { statuses: ['burn'], label: 'burning', multiplier: 1.3 } },
    plaguebearer: { id: 'plaguebearer', name: 'Plaguebearer\'s', description: '30% more damage to poisoned enemies.', against: { statuses: ['poison'], label: 'poisoned', multiplier: 1.3 } },
    pursuer: { id: 'pursuer', name: 'Pursuer\'s', description: '30% more damage to slowed enemies.', against: { statuses: ['slowed'], label: 'slowed', multiplier: 1.3 } },
    bully: { id: 'bully', name: 'Bully\'s', description: '25% more damage to weakened enemies.', against: { statuses: ['weakened'], label: 'weakened', multiplier: 1.25 } },
    breaching: { id: 'breaching', name: 'Breaching', description: '20% more damage to vulnerable enemies.', against: { statuses: ['vulnerable'], label: 'vulnerable', multiplier: 1.2 } },
    ambusher: { id: 'ambusher', name: 'Ambusher\'s', description: '25% more damage to exposed enemies.', against: { statuses: ['exposed'], label: 'exposed', multiplier: 1.25 } },
    shattering: { id: 'shattering', name: 'Shattering', description: '50% more damage to frozen enemies.', against: { statuses: ['frozen'], label: 'frozen', multiplier: 1.5 } },
    stomping: { id: 'stomping', name: 'Stomping', description: '40% more damage to knocked down enemies.', against: { statuses: ['knocked_down'], label: 'knocked down', multiplier: 1.4 } },
    jailer: { id: 'jailer', name: 'Jailer\'s', description: '40% more damage to bound enemies.', against: { statuses: ['bound'], label: 'bound', multiplier: 1.4 } },
    opportune: { id: 'opportune', name: 'Opportune', description: '40% more damage to paralyzed enemies.', against: { statuses: ['paralyzed'], label: 'paralyzed', multiplier: 1.4 } },
    eel_fisher: { id: 'eel_fisher', name: 'Eel-fisher\'s', description: '30% more damage to soaked enemies.', against: { statuses: ['wet'], label: 'soaked', multiplier: 1.3 } },
    fowler: { id: 'fowler', name: 'Fowler\'s', description: '35% more damage to flying enemies.', against: { statuses: ['flying'], label: 'flying', multiplier: 1.35 } },
    desperate: { id: 'desperate', name: 'Desperate', description: '20% more damage while you are below 50% health.', wounded: { below: 0.5, multiplier: 1.2 } },
    last_stand: { id: 'last_stand', name: 'Last-stand', description: '45% more damage while you are below 25% health.', wounded: { below: 0.25, multiplier: 1.45 } },
    proud: { id: 'proud', name: 'Proud', description: '15% more damage while you are above 90% health.', fresh: { above: 0.9, multiplier: 1.15 } },
    pristine: { id: 'pristine', name: 'Pristine', description: '25% more damage while you are at full health.', fresh: { above: 0.999, multiplier: 1.25 } },
    reaper: { id: 'reaper', name: 'Reaper\'s', description: '50% more damage to enemies below 20% health.', execute: { below: 0.2, multiplier: 1.5 } },
    merciless: { id: 'merciless', name: 'Merciless', description: '15% more damage to enemies below 50% health.', execute: { below: 0.5, multiplier: 1.15 } },
    opener: { id: 'opener', name: 'Opener\'s', description: '35% more damage to enemies at full health.', execute: { above: 0.99, multiplier: 1.35 } },
    invigorating: { id: 'invigorating', name: 'Invigorating', description: 'You regain 15% of the damage your hits deal as stamina.', leechStamina: 0.15 },
    unflagging: { id: 'unflagging', name: 'Unflagging', description: '8% less attack. You regain 25% of the damage your hits deal as stamina.', leechStamina: 0.25, attack: 0.92 },
    lucid: { id: 'lucid', name: 'Lucid', description: 'You regain 10% of the damage your hits deal as insight.', leechInsight: 0.1 },
    mindthirst: { id: 'mindthirst', name: 'Mindthirst', description: '10% less attack. You regain 20% of the damage your hits deal as insight.', leechInsight: 0.2, attack: 0.9 },
    sanguine: { id: 'sanguine', name: 'Sanguine', description: '5% more attack. You regain 5% of the damage your hits deal as health.', leech: 0.05, attack: 1.05 },
    stalwart: { id: 'stalwart', name: 'Stalwart', description: '+5 accuracy, +12 evasion, -1 speed.', combat: { accuracy: 5, evasion: 12, speed: -1 } },
    cruel: { id: 'cruel', name: 'Cruel', description: '+6% critical chance, +0.3x critical damage, -5 evasion.', combat: { critChance: 0.06, critMultiplier: 0.3, evasion: -5 } },
    quickdraw: { id: 'quickdraw', name: 'Quickdraw', description: '+3 speed, +5 accuracy, -5 evasion.', combat: { speed: 3, accuracy: 5, evasion: -5 } }
};

/* By act: the chance a found weapon carries a trait. */
export const TRAIT_CHANCE = { 1: 0.25, 2: 0.35, 3: 0.45, 4: 0.55 };

export const TRAIT_VALUE_BONUS = 1.25;   // a weapon with a trait is worth this much more

/** How much a wielder's tempers multiply one blow: who is struck, what they suffer, and how hurt each side is. */
export function temperDamage(traits, source, target) {
    const share = (c) => (c && c.maxHp ? c.hp / c.maxHp : 1);
    const theirs = share(target), mine = share(source);
    const tags = target?.originalEntity?.tags || target?.tags || [];
    const statuses = (target?.statusEffects || []).map(s => s.id);
    return traits.reduce((m, t) => {
        const hit = (t.execute && (theirs < (t.execute.below ?? 0) || theirs > (t.execute.above ?? Infinity)) && t.execute)
            || (t.bane && t.bane.tags.some(tag => tags.includes(tag)) && t.bane)
            || (t.against && t.against.statuses.some(id => statuses.includes(id)) && t.against)
            || (t.wounded && mine < t.wounded.below && t.wounded)
            || (t.fresh && mine >= t.fresh.above && t.fresh);
        return hit ? m * hit.multiplier : m;
    }, 1);
}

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
