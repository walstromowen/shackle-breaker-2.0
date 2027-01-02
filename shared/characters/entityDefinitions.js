// =========================================================================
// 1. TEMPLATES
// =========================================================================

const BASE_ENTITY = {
    name: "Unknown Entity",
    level: 1,
    xp: 0,
    maxXp: 100,
    skillPoints: 0,   // a new character starts with none: one is earned with each level

    // --- VISUALS ---
    spriteOverworld: "spritesheet",
    spritePortrait: "spritesheet",
    battlePortraitFramesFront: 32,
    battlePortraitFramesBack: 32,
    crySound: "unsheathSwordSfx",
    deathSound: "unsheathSwordSfx",

    traits: [],
    statusEffects: [],

    // --- STAT MULTIPLIERS (Growth Rates) ---
    statMultipliers: { hpPerVigor: 3, staminaPerDex: 2, insightPerAtt: 2 },

    // --- ATTRIBUTES ---
    attributes: { vigor: 1, strength: 1, dexterity: 1, intelligence: 1, attunement: 1 },

    // --- BASE STATS ---
    baseStats: { 
        maxHp: 1, maxStamina: 1, maxInsight: 0, hpRecovery: 0, staminaRecovery: 0, insightRecovery: 0, 
        speed: 1, critical: 0, corruption: 0, 
        baseDefense: { blunt: 0, slash: 0, pierce: 0, fire: 0, ice: 0, lightning: 0, earth: 0, wind: 0, water: 0, light: 0, dark: 0, arcane: 0 }, 
        baseResistance: {}, 
        baseAttack: { blunt: 1, slash: 0, pierce: 0 } 
    },
    equipment: {},

    // --- LOOT & CURRENCY ---
    currencyReward: { min: 0, max: 0 },
    lootTableId: null,
    abilities: ["rest"],
    tags: ["ENTITY"]
};

const HUMANOID_TEMPLATE = {
    ...BASE_ENTITY,
    name: "Humanoid",
    spriteOverworld: "spritesheet",
    spritePortrait: "spritesheet",
    attributes: { vigor: 10, strength: 10, dexterity: 10, intelligence: 10, attunement: 10 },
    baseStats: {
        ...BASE_ENTITY.baseStats,
        maxHp: 20, maxStamina: 10, maxInsight: 10, staminaRecovery: 1, speed: 5, critical: 0.05,
        baseAttack: { blunt: 1, slash: 0, pierce: 0 }
    },
    // two accessories, and the ammo the bow's Loose Arrow shoots (items/ammo.js)
    equipment: { mainHand: null, offHand: null, head: null, torso: null, arms: null, legs: null, feet: null, accessory: null, accessory2: null, ammo: null },
    currencyReward: { min: 1, max: 10 },
    abilities: [...BASE_ENTITY.abilities, "punch"],
    tags: ["BIOLOGICAL", "HUMANOID"]
};

/* Everything that is not the player gets the humanoid abilities WITHOUT Punch (the player is built from HUMANOID_TEMPLATE itself, so keeps it).
   An enemy fights with what its weapon grants and what is listed on it; it never falls back to punching. */
const REGULAR_HUMANOID_ABILITIES = HUMANOID_TEMPLATE.abilities.filter(id => id !== "punch");

const BEAST_TEMPLATE = {
    ...BASE_ENTITY,
    name: "Beast",
    spriteOverworld: "spritesheet",
    spritePortrait: "spritesheet",
    crySound: "dogCry",
    deathSound: "dogDeath",
    // no scholars, but every animal has some feeling for the world it lives in (attunement), and insight to go with it: enough to take to an element, taught one
    statMultipliers: { hpPerVigor: 5, staminaPerDex: 3, insightPerAtt: 1.5 },
    attributes: { vigor: 8, strength: 8, dexterity: 14, intelligence: 3, attunement: 8 },
    traits: [],
    baseStats: {
        ...BASE_ENTITY.baseStats,
        maxHp: 15, maxStamina: 8, maxInsight: 0, staminaRecovery: 10, speed: 7, critical: 0.1,
        baseDefense: { blunt: 4, slash: 2, pierce: 1, water: 2 },
        baseResistance: { fire: -0.2 },
        baseAttack: { blunt: 6, slash: 8, pierce: 4 }
    },
    equipment: { accessory: null, accessory2: null, ammo: null },
    currencyReward: { min: 0, max: 0 },
    abilities: [...BASE_ENTITY.abilities, "bite"],
    tags: ["BIOLOGICAL", "BEAST"]
};

// =========================================================================
// 2. EXPORTED DEFINITIONS
// =========================================================================

export const ENTITY_DEFINITIONS = {

    // -------------------------------------------------------------------------
    // HUMANOID LINEAGE
    // -------------------------------------------------------------------------
    "HUMANOID": HUMANOID_TEMPLATE,

    "MAD_MAN": {
        ...HUMANOID_TEMPLATE,
        name: "Madman",
        level: 1,
        spriteOverworld: "madmanSprite",
        spritePortrait: "madmanPortrait",
        crySound: "madmanCry",
        deathSound: "madmanCry",
        // starved and frenzied: little to them, but they swing hard. Unarmed they hit for 1 against any armour, so each grabs what lay to hand
        // (armedWith, battle/enemyArms.js): its weapon decides how it fights, and grows with its level. An ambush of them is short and bloody.
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 6, strength: 12, dexterity: 12 },   // the player's 50 points, little of it in vigor
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 12, speed: 5   // as quick as the player (HUMANOID): the acts may make them quicker later (actDefinitions.js)
        },
        armedWith: ["wooden_club", "dagger", "handaxe", "scythe"],
        currencyReward: { min: 2, max: 8 },
        lootTableId: "madman_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags],
        traitRewards: []
    },

    // The madwoman (story/encounters/weepingWoman.js): a madman's match, quicker with her knife and with less behind it. One is met near where a
    // new game begins, alone; others run with the madmen (spawnTableDefinitions.js).
    "MAD_WOMAN": {
        ...HUMANOID_TEMPLATE,
        name: "Madwoman",
        level: 1,
        spriteOverworld: "madwomanSprite",
        spritePortrait: "madwomanPortrait",
        crySound: "madwomanCry",
        deathSound: "madwomanCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 6, strength: 10, dexterity: 14 },
        baseStats: { ...HUMANOID_TEMPLATE.baseStats, maxHp: 20, maxStamina: 12, speed: 5 },
        armedWith: ["dagger"],
        currencyReward: { min: 2, max: 8 },
        lootTableId: "madman_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "throw_dagger"],   // what the knife in her hand grants, and the ones she throws
        tags: [...HUMANOID_TEMPLATE.tags],
        traitRewards: []
    },

    // The frozen townsfolk of Panzeria (world/frozenTowns.js): gone mad at their work as Altus did, and never come in out of the cold. Most of them stand where it took them; these still
    // move. Stiff, slow and very hard to kill; the cold does nothing to them any more, and fire does.
    "FROZEN_TOWNSMAN": {
        ...HUMANOID_TEMPLATE,
        name: "Frozen Townsman",
        level: 1,
        spriteOverworld: "frozenTownsmanSprite",
        spritePortrait: "frozenTownsmanPortrait",
        crySound: "madmanCry",
        deathSound: "madmanCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 11, strength: 11, dexterity: 8 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats, maxHp: 20, maxStamina: 12, speed: 3,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 1, pierce: 1, ice: 3, fire: -2 },
            baseResistance: { ice: 0.5, fire: -0.3 }
        },
        armedWith: ["handaxe"],
        currencyReward: { min: 3, max: 10 },
        lootTableId: "madman_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "SNOW"],
        traitRewards: []
    },
    "FROZEN_TOWNSWOMAN": {
        ...HUMANOID_TEMPLATE,
        name: "Frozen Townswoman",
        level: 1,
        spriteOverworld: "frozenTownswomanSprite",
        spritePortrait: "frozenTownswomanPortrait",
        crySound: "madwomanCry",
        deathSound: "madwomanCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 10, strength: 10, dexterity: 10 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats, maxHp: 20, maxStamina: 12, speed: 4,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 1, blunt: 1, ice: 3, fire: -2 },
            baseResistance: { ice: 0.5, fire: -0.3 }
        },
        armedWith: ["spear"],
        currencyReward: { min: 3, max: 10 },
        lootTableId: "madman_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "SNOW"],
        traitRewards: []
    },

    // Frozen trapper: a snowbound hunter, half-lost to the cold and the madness. He fights with his spear and nothing else: its moves (thrust and the
    // rest) come from the item; the cold is in his bones (he shrugs it off), not in his hands. The trio's magic is the Rime Hermit's.
    "FROZEN_TRAPPER": {
        ...HUMANOID_TEMPLATE,
        name: "Frozen Trapper",
        level: 1,
        spriteOverworld: "frozenTrapperSprite",
        spritePortrait: "frozenTrapperPortrait",
        crySound: "frozenTrapperCry",
        deathSound: "frozenTrapperCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 10, strength: 10, dexterity: 11, intelligence: 8, attunement: 11
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 14, maxInsight: 28, speed: 5, critical: 0.08,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 1, pierce: 1, ice: 3, water: 1, fire: -2 },
            baseResistance: { ice: 0.3, fire: -0.2 },
            baseAttack: { blunt: 1, slash: 0, pierce: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "spear", head: "tattered_hood" },
        currencyReward: { min: 4, max: 12 },
        lootTableId: "frozen_trapper_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],   // and the spear's
        tags: [...HUMANOID_TEMPLATE.tags, "TRAPPER", "SNOW"]
    },

    /* The snow trio: the Frozen Trapper above, and two more of the shackled of the peaks, as the desert has its Sand Stalker, Calcified Crusader and
       Miragewright and the plains their Madman, Magic Addict and Rotter. Battle only (no map sprite), like the Sand Stalker, but for the Frostbitten
       Warriors who hold the Panzerian outposts (FROSTBITTEN_WARRIOR_PATROL). */

    // Frostbitten Warrior: a big armoured warrior who went shackled in the snow and froze inside his plate, a crust of ice over it and a closed, horned great
    // helm rimed white, like the Panzerian warlord's. The snow's heavy, as the Calcified Crusader is the desert's: slow and hard to cut or pierce, but the
    // ice shatters under a blunt blow and runs before fire.
    "FROSTBITTEN_WARRIOR": {
        ...HUMANOID_TEMPLATE,
        name: "Frostbitten Warrior",
        level: 1,
        spriteOverworld: "frostbittenWarriorSprite",   // the Panzerian outposts' garrison on the map (FROSTBITTEN_WARRIOR_PATROL)
        spritePortrait: "frostbittenWarriorPortrait",
        crySound: "frostbittenWarriorCry",
        deathSound: "frostbittenWarriorCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 18, strength: 16, dexterity: 4, intelligence: 4, attunement: 10
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 10, maxStamina: 16, maxInsight: 16, speed: 5, critical: 0.05,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 4, pierce: 4, blunt: -3, ice: 5, water: 2, fire: -4 },
            baseResistance: { slash: 0.2, pierce: 0.3, ice: 0.5, blunt: -0.3, fire: -0.5 },
            baseAttack: { blunt: 6, ice: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "warhammer" },
        currencyReward: { min: 10, max: 22 },
        lootTableId: "frostbitten_warrior_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "frost_ward"],   // he sheathes himself (or a trapper beside him) in another skin of ice
        tags: ["HUMANOID", "SNOW", "FROSTBOUND", "ELITE"]
    },

    // Rime Hermit: an old hermit who went shackled alone in the mountains, all furs, frost and white hair, two cold eyes. The snow's caster, as the
    // Miragewright is the desert's: frail, but the cold answers him: shards, gales and spikes of ice, and a ward of ice for those who fight beside him.
    "RIME_HERMIT": {
        ...HUMANOID_TEMPLATE,
        name: "Rime Hermit",
        level: 1,
        spritePortrait: "rimeHermitPortrait",
        crySound: "rimeHermitCry",
        deathSound: "rimeHermitCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 10, strength: 6, dexterity: 10, intelligence: 18, attunement: 16
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 14, maxStamina: 15, maxInsight: 35, speed: 5,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, ice: 4, water: 2, wind: 3, dark: 2, fire: -3 },
            baseResistance: { ice: 0.4, wind: 0.2, fire: -0.3 },
            baseAttack: { blunt: 1, ice: 4, wind: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        insights: { ice: 1 },           // Insight ranks (abilities/insights.js), deeper each act (actDefinitions enemyInsightRanks)
        insightAttack: false,           // its baseAttack already counts its magic
        currencyReward: { min: 10, max: 25 },
        lootTableId: "rime_hermit_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "water_blast", "ice_shard", "frigid_gale", "glacial_spike", "frost_ward"],   // the basic water attack too
        tags: ["HUMANOID", "MAGICAL", "SNOW", "ELITE"]
    },

    "MAGIC_ADDICT": {
        ...HUMANOID_TEMPLATE,
        name: "Magic Addict",
        level: 1,
        spriteOverworld: "magicAddictSprite",
        spritePortrait: "magicAddictPortrait",
        crySound: "magicAddictCry",
        deathSound: "magicAddictCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 6, intelligence: 13, attunement: 11
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 20, maxInsight: 20,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 2, pierce: 2, blunt: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        insights: { arcane: 1 },        // Insight ranks (abilities/insights.js), deeper each act (actDefinitions enemyInsightRanks)
        insightAttack: false,           // its baseAttack already counts its magic
        currencyReward: { min: 5, max: 15 },
        lootTableId: "magic_addict_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags]
    },

    "ROTTER": {
        ...HUMANOID_TEMPLATE,
        name: "Rotter",
        level: 1,
        spritePortrait: "rotterPortrait",
        spriteOverworld: "rotterSprite",   // (on all fours: in the corners of houses, story/encounters/houseLurkers.js)
        crySound: "rotterCry",
        deathSound: "rotterCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 11, strength: 11, dexterity: 8
        },
        // No traits: a rotter's remains turn acidic only once the blood moon is up (a later act, story/actDefinitions.js `enemies.ROTTER`)
        // No weapon, but nails and teeth gone hard as horn: without them its claw and bite did 1 against any armour. They grow with it like a weapon
        // would, and it learns a move every 5 levels (characters/naturalPackages.js: the one humanoid with a package; the shackled dead are never recruited)
        naturalPackage: 'rotter',
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 10, speed: 5,
            baseAttack: { blunt: 1, slash: 9, pierce: 8 }
        },
        currencyReward: { min: 2, max: 8 },
        lootTableId: "rotter_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "claw", "bite"],
        tags: [...HUMANOID_TEMPLATE.tags]
    },

    /* The Hooded Stranger: the quest giver of the Shackled questline. Never fought; he stands in one village workshop (world.strangerHome, see
       InteriorFactory) and talks (story/encounters/story/hoodedStranger.js). */
    "HOODED_STRANGER": {
        ...HUMANOID_TEMPLATE,
        name: "Hooded Stranger",
        level: 1,
        spriteOverworld: "hoodedStrangerSprite",
        spritePortrait: "encounter_hooded_stranger",
        tags: [...HUMANOID_TEMPLATE.tags]
    },

    /* The Hooded Stranger at the player's side: he fights beside the party against the Arc Knight at his gate (an ally: battleState context.allies,
       story/encounters/story/arcKnight.js). Still only "the Hooded Stranger": who he was is not given away. Mentoras of the old guard, who used no
       magic: a soldier's blade (the legion's shortsword, his own saying in its description), quick and plain, no spells. Art: his "stand" pose
       (front) and, from behind, a low guard with his cloak blowing (tools/art/strangerBattleSheet.py). */
    "HOODED_STRANGER_ALLY": {
        ...HUMANOID_TEMPLATE,
        name: "Hooded Stranger",
        level: 1,
        spriteOverworld: "hoodedStrangerSprite",
        spritePortrait: "hoodedStrangerBattle",
        // a swordsman's build (the player rules: 50 points): no attunement to speak of
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 12, strength: 12, dexterity: 15, intelligence: 8, attunement: 3
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 14,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 1, slash: 2, pierce: 2 },
            baseAttack: { blunt: 1, slash: 3, pierce: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword", torso: "leather_armor" },
        abilities: [...REGULAR_HUMANOID_ABILITIES, "intimidate", "bolster"],
        tags: [...HUMANOID_TEMPLATE.tags, "SOLDIER"]
    },

    /* Nikolai: a general of the Panzerians, the good brother (his brother Jaeger is the corrupted one: docs/story.md). Never fought: he camps beside the first
       campfire of the snowy mountains the player comes upon (world.nikoliCampfire, WorldManager), fights beside the party against the frozen
       trappers when they first meet (an ally: battleState context.allies), and hunts for Commander Mentoras (story/encounters/story/nikoli.js).
       Art: his own battle sheet (tools/art/brothersBattleSheets.py; his twin Jaeger, JAEGER below, has the same picture and the same back: they look alike
       on purpose); on the map, the Panzerian warlord's sprite. */
    "NIKOLI": {
        ...HUMANOID_TEMPLATE,
        name: "Nikolai",
        properName: true,   // "Return to Nikolai", not "the Nikolai" (a quest handed in to him)
        level: 1,
        spriteOverworld: "warlordHeroSprite",
        spritePortrait: "nikoliBattle",
        crySound: "legionaryCry",
        deathSound: "legionaryCry",
        // a strength and ice build: the greatsword's weight, and the cold of the north in its edge and in his blood (the player rules: 50 points)
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 12, strength: 15, dexterity: 7, intelligence: 6, attunement: 10
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 14,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 2, slash: 2, pierce: 1, ice: 4 },
            baseResistance: { ice: 0.4, fire: -0.1 },          // a man of the snows: the cold bites him less, the fire more
            baseAttack: { blunt: 2, slash: 3, pierce: 1, ice: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "panzerian_greatsword", head: "iron_helmet", torso: "iron_armor" },
        abilities: [...REGULAR_HUMANOID_ABILITIES, "frigid_gale", "intimidate", "bolster"],
        tags: [...HUMANOID_TEMPLATE.tags, "SOLDIER", "PANZERIAN", "LANG_PANZERIAN"]
    },

    // the Crazed Shopkeeper (story/encounters/crazedShopkeeper.js): stands behind his counter in one house of each village. Never fought.
    "CRAZED_SHOPKEEPER": {
        ...HUMANOID_TEMPLATE,
        name: "Crazed Shopkeeper",
        level: 1,
        spriteOverworld: "crazedShopkeeperSprite",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
    },

    "SHADY_MERCHANT": {
        ...HUMANOID_TEMPLATE,
        name: "Shady Merchant",
        level: 1,
        spriteOverworld: "shadyMerchantSprite",
        spritePortrait: "shadyMerchantPortrait",
        crySound: "shadyMerchantCry",
        deathSound: "shadyMerchantCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 11, strength: 8, dexterity: 13, intelligence: 9, attunement: 9
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20,
            maxStamina: 15,
            speed: 5,
            critical: 0.10,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 2, pierce: 2 }
        },
        equipment: {
            ...HUMANOID_TEMPLATE.equipment,
            mainHand: "dagger",
            offHand: "dagger"
        },
        currencyReward: { min: 15, max: 40 },
        lootTableId: "merchant_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "eviscerate"],
        tags: [...HUMANOID_TEMPLATE.tags, "MERCHANT", "ROGUE"]
    },

    "LEGIONARY": {
        ...HUMANOID_TEMPLATE,
        name: "Legionary",
        level: 1,
        spriteOverworld: "legionaryPatrolSprite",   // the patrol walking a village's streets or a castle's lanes (LEGIONARY_PATROL)
        spritePortrait: "legionaryPortrait",
        crySound: "legionaryCry",
        deathSound: "legionaryCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 13, strength: 13, dexterity: 9, intelligence: 6, attunement: 9
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: -2 },
            baseResistance: { slash: 0.25 },
            baseAttack: { blunt: 3, slash: 3, pierce: 3 }   // trained soldiers hit harder than the template's bare-handed 1
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 5, max: 15 },
        lootTableId: "legionary_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "SOLDIER"]
    },

    // Recruitable companion: a free, uncursed soldier of the Altus legion (recruited in the aftermath encounter).
    // Deliberately NOT the hostile "LEGIONARY": no resistances or negative defense tricks, normal HUMANOID HP, player-like growth.
    "LEGIONARY_COMPANION": {
        ...HUMANOID_TEMPLATE,
        name: "Legionary Companion",
        level: 1,
        spriteOverworld: "legionaryCompanionSprite",
        spritePortrait: "legionaryCompanionPortrait",
         crySound: "unsheathSwordSfx",
        deathSound: "unsheathSwordSfx",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 14, strength: 13, dexterity: 9, intelligence: 6, attunement: 8
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxStamina: 12, speed: 5, critical: 0.05,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 1, slash: 1, pierce: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 0, max: 0 },
        lootTableId: null,
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: ["BIOLOGICAL", "HUMANOID", "SOLDIER", "ALTUS"]
    },

    // Cursed Alterian soldier armed with a crossbow.
    "WATCHMAN": {
        ...HUMANOID_TEMPLATE,
        name: "Watchman",
        level: 1,
        spriteOverworld: "watchmanSprite",   // on his round in Vicus Paludis (WATCHMAN_PATROL; tools/art/watchman.py)
        spritePortrait: "watchmanPortrait",
        crySound: "watchmanCry",
        deathSound: "watchmanCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 10, strength: 9, dexterity: 14, intelligence: 8, attunement: 9
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 16, speed: 5, critical: 0.12, corruption: 10,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 1, pierce: 1, dark: 2, light: -2 },
            baseResistance: { dark: 0.15, light: -0.15 },
            baseAttack: { blunt: 1, pierce: 8, dark: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "crossbow" },
        currencyReward: { min: 5, max: 15 },
        lootTableId: "watchman_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "SOLDIER", "CURSED", "ALTERIAN"]
    },

    // The castle grounds' headsman: a cursed executioner of the Alterian garrison, hooded, still at his block. Slow and heavy: a two-handed axe,
    // and Execute for whoever he has worn down. Spawns only in the castles (spawnTableDefinitions castle_grounds_battles_*).
    "EXECUTIONER": {
        ...HUMANOID_TEMPLATE,
        name: "Executioner",
        level: 1,
        spritePortrait: "executionerPortrait",
        crySound: "executionerCry",
        deathSound: "executionerCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 15, strength: 15, dexterity: 6, intelligence: 5, attunement: 9
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 14, speed: 5, critical: 0.1, corruption: 15,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 2, slash: 2, pierce: 1, dark: 3, light: -3 },
            baseResistance: { dark: 0.2, light: -0.2 },
            baseAttack: { blunt: 3, slash: 5, pierce: 1, dark: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "executioners_axe", head: "tattered_hood" },
        currencyReward: { min: 8, max: 20 },
        lootTableId: "executioner_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "execute", "intimidate"],
        tags: [...HUMANOID_TEMPLATE.tags, "CURSED", "ALTERIAN"]
    },

    // The castle grounds' abductor: a gaunt, stooped kidnapper with a sack, who takes the living away. Snatch throws the sack over a head (bound,
    // weakened); a club for the rest. Mostly by night (spawnTableDefinitions castle_grounds_battles_*).
    "ABDUCTOR": {
        ...HUMANOID_TEMPLATE,
        name: "Abductor",
        level: 1,
        spritePortrait: "abductorPortrait",
        crySound: "abductorCry",
        deathSound: "abductorCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 13, strength: 13, dexterity: 11, intelligence: 6, attunement: 7
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 16, speed: 5, critical: 0.06, corruption: 12,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 2, slash: 1, pierce: 1, dark: 2, light: -2 },
            baseResistance: { dark: 0.15, light: -0.15 },
            baseAttack: { blunt: 4, slash: 1, pierce: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "wooden_club" },
        currencyReward: { min: 6, max: 16 },
        lootTableId: "abductor_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "sack_snatch", "low_sweep"],
        tags: [...HUMANOID_TEMPLATE.tags, "CURSED"]
    },

    /* Kagerou (story/encounters/story/kagerou.js): a swordsman from across the sea in a wide straw hat and a cloth mask, sitting by a great beast's bones in
       the desert (GREAT_SKELETON), chasing the Sand Castle. Never fought. */
    "KAGEROU": {
        ...HUMANOID_TEMPLATE,
        name: "Kagerou",
        level: 1,
        spriteOverworld: "kagerouSprite",
        spritePortrait: "kagerouPortrait",
        crySound: "watchmanCry",
        deathSound: "watchmanCry",
        abilities: [...REGULAR_HUMANOID_ABILITIES]
    },

    /* Ignacio Cuervo of the Headhunters (story/encounters/story/headhunter.js): a bounty hunter in a long crimson coat, camped in the Marionette Forest beside a rack of heads. Never fought. */
    "HEADHUNTER_IGNACIO": {
        ...HUMANOID_TEMPLATE,
        name: "Ignacio Cuervo", properName: true,
        level: 1,
        spriteOverworld: "headhunterSprite",
        spritePortrait: "headhunterPortrait",
        crySound: "watchmanCry",
        deathSound: "watchmanCry",
        abilities: [...REGULAR_HUMANOID_ABILITIES]
    },
    /* THE AMPUTATORS (story/covenants.js, story/encounters/story/amputators.js): a covenant of the not-yet-shackled who would stop the curse by cutting
       the shackles off the afflicted, and the limb with them when the iron will not give. Most of them wear the proof: a stump, a hook, a wooden leg.
       Slightly mad, all of them; none shackled. Art: borrowed for now (Osric the watchman's hunter look, Garrick the madman's). */
    // Senior Surgeon Osric ("Osric of the Saw"): the covenant's first face, met in act 1 among the stones of the first small graveyard the player comes upon. Never fought.
    "AMPUTATOR_OSRIC": {
        ...HUMANOID_TEMPLATE,
        name: "Senior Surgeon Osric",
        level: 1,
        spriteOverworld: "osricSprite",
        spritePortrait: "osricPortrait",
        crySound: "watchmanCry",
        deathSound: "watchmanCry",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "AMPUTATOR"]
    },
    // Surgeon Garrick: an Amputator going the way of the ones he cut. Fought once, for Osric (quest amputators_trial): a little stronger than his kind.
    "AMPUTATOR_GARRICK": {
        ...HUMANOID_TEMPLATE,
        name: "Surgeon Garrick",
        level: 1,
        spriteOverworld: "garrickSprite",
        spritePortrait: "garrickPortrait",
        crySound: "madmanCry",
        deathSound: "madmanCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 14, strength: 13, dexterity: 12, intelligence: 4, attunement: 7
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 18, speed: 5, critical: 0.12, corruption: 40,
            maxHpMultiplier: 2.2,   // one man against the party, and the quest's whole fight: he has to last
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 2, slash: 1, pierce: 1, dark: 2, light: -2 },
            baseResistance: { dark: 0.15, light: -0.15 },
            baseAttack: { blunt: 1, slash: 4, pierce: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "amputators_saw" },
        currencyReward: { min: 30, max: 60 },
        lootTableId: "garrick_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "eviscerate", "low_sweep", "intimidate"],
        tags: [...HUMANOID_TEMPLATE.tags, "AMPUTATOR", "ELITE"]
    },

    // An Arc Knight: the corrupted king's new royal guard (docs/story.md). In the year before Altus fell the king came to rely on them over the old guard
    // (Mentoras's, who used no magic): they took the artifact's fire into their blades and plate, and his voice came with it. Now they enforce his will
    // in the dark lands; the fire burns in this one's blade still, and it is hungry. Act 1's mini boss: he paces outside the Hooded Stranger's workshop once the magic addicts are
    // put down (story/encounters/story/arcKnight.js). Armoured, fire in all he does; ice and water get through.
    "ARC_KNIGHT": {
        ...HUMANOID_TEMPLATE,
        name: "Arc Knight",
        level: 1,
        spriteOverworld: "arcKnightSprite",
        spritePortrait: "arcKnightPortrait",
        crySound: "calcifiedCrusaderCry",
        deathSound: "calcifiedCrusaderCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 16, strength: 16, dexterity: 11, intelligence: 12, attunement: 14
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 50, maxStamina: 30, maxInsight: 30, speed: 5, critical: 0.1, corruption: 60,
            maxHpMultiplier: 4,   // tuned with tools/krakenSim.mjs (BOSS=ARC_KNIGHT, level 11): won about 70% alone, 80-95% in a party, the party left with a third of its health or so
            baseDefense: {
                ...HUMANOID_TEMPLATE.baseStats.baseDefense,
                blunt: 3, slash: 5, pierce: 4, fire: 6, arcane: 3, ice: -1, water: -1
            },
            baseResistance: {
                blunt: 0.1, slash: 0.25, pierce: 0.2,
                fire: 0.6, arcane: 0.2, ice: -0.2, water: -0.2
            },
            baseAttack: { slash: 5, fire: 6 }
        },
        // no gear: the burning blade is part of him
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        currencyReward: { min: 120, max: 260 },
        lootTableId: "arc_knight_drops",
        // a swordsman whose blade is fire ("rest" is only the AI's fallback when he can afford nothing); Inferno is the firestorm on the whole party
        // every boss has (it burns him too)
        abilities: ["rest", "slash", "cleave", "fireball", "flamethrower", "inferno", "bolster"],
        tags: [...HUMANOID_TEMPLATE.tags, "CURSED", "ALTERIAN", "MAGICAL", "ARMORED", "BOSS", "ELITE"]
    },

    "HOLLOW_HARVESTER": {
        ...HUMANOID_TEMPLATE,
        name: "Hollow Harvester",
        level: 1,
        spriteOverworld: "hollowHarvesterSprite",
        spritePortrait: "hollowHarvesterPortrait",
        crySound: "hollowHarvesterCry",
        deathSound: "hollowHarvesterCry",
        attributes: { vigor: 10, strength: 7, dexterity: 12, intelligence: 12, attunement: 9 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 15, maxInsight: 15, speed: 5,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 3, dark: 4, arcane: 3, light: -2 },
            baseAttack: { blunt: 0, slash: 9, arcane: 6 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "scythe" },
        currencyReward: { min: 6, max: 14 },
        lootTableId: "hollow_harvester_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "spirit_reap"],
        tags: ["HUMANOID", "MAGICAL", "UNDEAD"]
    },

    "SCORCHED_VAGRANT": {
        ...HUMANOID_TEMPLATE,
        name: "Scorched Vagrant",
        level: 1,
        spriteOverworld: "scorchedVagrantSprite",
        spritePortrait: "scorchedVagrantPortrait",
        crySound: "scorchedVagrantCry",
        deathSound: "scorchedVagrantCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 8, strength: 6, dexterity: 9, intelligence: 14, attunement: 13
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 12, maxInsight: 25, speed: 5,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, fire: 4, light: 3, arcane: 3, water: -3, ice: -2 },
            baseResistance: { fire: 0.4, light: 0.2, earth: 0.5, lightning: 0.5 },
            baseAttack: { blunt: 1, fire: 4, arcane: 2, light: 1 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        insights: { fire: 1 },
        insightAttack: false,
        currencyReward: { min: 6, max: 16 },
        lootTableId: "scorched_vagrant_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "flamethrower"],
        tags: [...HUMANOID_TEMPLATE.tags, "MAGICAL", "DESERT"]
    },

    "SAND_STALKER": {
        ...HUMANOID_TEMPLATE,
        name: "Sand Stalker",
        level: 1,
        spritePortrait: "sandStalkerPortrait",
        crySound: "sandStalkerCry",
        deathSound: "sandStalkerCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 8, strength: 10, dexterity: 15, intelligence: 8, attunement: 9
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 20, speed: 10, critical: 0.15,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, earth: 2, wind: 3, slash: 2 },
            baseResistance: { wind: 0.25, earth: 0.5, lightning: 0.5 },
            baseAttack: { slash: 4, earth: 1, wind: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 4, max: 12 },
        lootTableId: "sand_stalker_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: [...HUMANOID_TEMPLATE.tags, "DESERT", "ASSASSIN"]
    },

    "MIRAGEWRIGHT": {
        ...HUMANOID_TEMPLATE,
        name: "Miragewright",
        level: 1,
        spriteOverworld: "miragewrightSprite",
        spritePortrait: "miragewrightPortrait",
        crySound: "miragewrightCry",
        deathSound: "miragewrightCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 10, strength: 6, dexterity: 12, intelligence: 18, attunement: 16
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 14, maxStamina: 15, maxInsight: 35, speed: 5,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, ice: 3, water: 2, earth: 2, dark: 4, wind: 3 },
            baseResistance: { ice: 0.2, water: 0.2, dark: 0.3, wind: 0.2, earth: 0.5, lightning: 0.5 },
            baseAttack: { blunt: 1, ice: 3, dark: 4, wind: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        insights: { dark: 1 },
        insightAttack: false,
        currencyReward: { min: 10, max: 25 },
        lootTableId: "miragewright_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "flamethrower", "fireball"],
        tags: ["HUMANOID", "MAGICAL", "DESERT", "ELITE"]
    },

    "CALCIFIED_CRUSADER": {
        ...HUMANOID_TEMPLATE,
        name: "Calcified Crusader",
        level: 1,
        spriteOverworld: "calcifiedCrusaderSprite",
        spritePortrait: "calcifiedCrusaderPortrait",
        crySound: "calcifiedCrusaderCry",
        deathSound: "calcifiedCrusaderCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 18, strength: 16, dexterity: 4, intelligence: 4, attunement: 10
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 10, maxStamina: 16, speed: 5, critical: 0.05,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: -2, pierce: 5, blunt: 2, earth: 5, wind: -3, water: -4 },
            baseResistance: { pierce: 0.4, earth: 0.5, lightning: 0.5, water: -0.6 },
            baseAttack: { slash: 7, earth: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "glaive" },
        currencyReward: { min: 10, max: 22 },
        lootTableId: "calcified_crusader_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES],
        tags: ["HUMANOID", "CONSTRUCT", "DESERT", "SHIFTING_SANDS", "ELITE"]
    },

    // -------------------------------------------------------------------------
    // UNDEAD LINEAGE (no BIOLOGICAL tag: they are not alive)
    // -------------------------------------------------------------------------

    // Risen bones of a fallen soldier, still gripping a blade. Bone turns away stabs and cuts but shatters under blunt force;
    // holy light burns it, the dark and the cold feed it. Slow, sturdy, hits steadily.
    "SKELETAL_WARRIOR": {
        ...HUMANOID_TEMPLATE,
        name: "Skeletal Warrior",
        level: 1,
        spriteOverworld: "skeletalWarriorSprite",
        spritePortrait: "skeletalWarriorPortrait",
        crySound: "skeletalWarriorCry",
        deathSound: "skeletalWarriorCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 14, strength: 16, dexterity: 11, intelligence: 4, attunement: 5
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 12, maxInsight: 4, speed: 5, critical: 0.05,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: -3, slash: 2, pierce: 4, ice: 2, dark: 3, light: -3, fire: -1 },
            baseResistance: { pierce: 0.3, ice: 0.2, dark: 0.4, light: -0.4, fire: -0.15 },
            baseAttack: { blunt: 1, slash: 8, dark: 2 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 3, max: 10 },
        lootTableId: "skeletal_warrior_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "strike"],
        tags: ["HUMANOID", "UNDEAD", "SKELETON", "SOLDIER"]
    },

    // A skull that drifts on its own, trailing cold fire. Fragile and quick; it bites and throws bolts of raw magic.
    // Nothing on the ground can reach it (earth), but light shatters it and a solid blow breaks it.
    "FLOATING_SKULL": {
        ...BASE_ENTITY,
        name: "Floating Skull",
        level: 1,
        spriteOverworld: "floatingSkullSprite",
        spritePortrait: "floatingSkullPortrait",
        crySound: "floatingSkullCry",
        deathSound: "floatingSkullCry",
        statMultipliers: { hpPerVigor: 2, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 4, strength: 3, dexterity: 12, intelligence: 10, attunement: 12 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 7, maxStamina: 12, maxInsight: 22, staminaRecovery: 2, insightRecovery: 1, speed: 11, critical: 0.1,
            baseDefense: { blunt: -2, slash: 1, pierce: 3, earth: 4, wind: 2, dark: 4, arcane: 2, light: -4 },
            baseResistance: { earth: 0.5, dark: 0.5, arcane: 0.2, light: -0.5, wind: 0.1 },
            baseAttack: { pierce: 2, dark: 3, arcane: 2 }
        },
        currencyReward: { min: 2, max: 9 },
        lootTableId: "floating_skull_drops",
        abilities: [...BASE_ENTITY.abilities, "arcane_dart"],
        tags: ["UNDEAD", "MAGICAL", "SKULL", "FLOATING"]
    },

    // A shadowy ghost bound in broken shackles, still dragging the chains it died in. Formless: blades and blows pass
    // through it (strong physical resistance), and the dark is its element. Light burns it and raw arcane unravels it.
    // Fragile and quick, it hits with dark magic rather than a weapon.
    "SHACKLED_SPIRIT": {
        ...BASE_ENTITY,
        name: "Shackled Spirit",
        level: 1,
        spriteOverworld: "shackledSpiritSprite",
        spritePortrait: "shackledSpiritPortrait",
        crySound: "floatingSkullCry",   // placeholder: reuses the Floating Skull cry until a spirit cry exists
        deathSound: "floatingSkullCry",
        statMultipliers: { hpPerVigor: 2, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 5, strength: 3, dexterity: 11, intelligence: 12, attunement: 14 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 10, maxStamina: 10, maxInsight: 24, staminaRecovery: 2, insightRecovery: 1, speed: 8, critical: 0.08,
            baseDefense: { blunt: 1, slash: 1, pierce: 1, ice: 2, earth: 3, dark: 5, arcane: -1, light: -4 },
            baseResistance: { blunt: 0.4, slash: 0.4, pierce: 0.4, ice: 0.2, earth: 0.5, dark: 0.6, arcane: -0.2, light: -0.5 },
            baseAttack: { dark: 4, arcane: 1 }
        },
        currencyReward: { min: 3, max: 10 },
        lootTableId: "floating_skull_drops",   // placeholder: reuses the Floating Skull drops until "shackled_spirit_drops" exists
        abilities: [...BASE_ENTITY.abilities, "arcane_dart", "spirit_reap"],
        tags: ["UNDEAD", "MAGICAL", "SPIRIT", "GHOST", "SHADOW", "FLOATING"]
    },

    // Fulgurite: what lightning leaves when it goes into sand, a crooked tube of glass. Here it has gone in so often, and so much of it, that some of it
    // got up. Nobody made it and nothing drives it but the spark still caught in its chest, so nothing it does can be counted on. It has lightning
    // and nothing else: the Insight's own spells, and Wild Discharge, which finds anyone, its own side as well; and it bursts when it dies.
    // Lightning is home to it and blades skid off; it is glass, though, and a hammer goes through it.
    "FULGURITE_CONSTRUCT": {
        ...BASE_ENTITY,
        name: "Fulgurite Construct",
        level: 1,
        frameSize: 192,                  // tools/art/battleFoes.py: 64 frames, facing the party; it never settles into a pose
        battlePortraitFramesFront: 64,
        spritePortrait: "fulguriteConstructPortrait",
        crySound: "fulguriteConstructCry",   // glass on glass, and an arc (tools/voice/makeFulguriteCry.sh)
        deathSound: "fulguriteConstructCry",
        traits: ["unstable"],
        statMultipliers: { hpPerVigor: 3, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 9, strength: 10, dexterity: 10, intelligence: 8, attunement: 13 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 12, maxStamina: 12, maxInsight: 20, staminaRecovery: 2, insightRecovery: 3, speed: 9, critical: 0.15,
            baseDefense: { blunt: -4, slash: 3, pierce: 2, fire: 2, lightning: 8, earth: 2, wind: -1 },
            baseResistance: { blunt: -0.4, slash: 0.3, pierce: 0.2, fire: 0.25, lightning: 0.85, earth: 0.25, wind: -0.2 },
            baseAttack: { pierce: 4, lightning: 2 }
        },
        currencyReward: { min: 2, max: 14 },
        lootTableId: "fulgurite_construct_drops",
        insights: { lightning: 3 },     // Shock, Overload, Chain Lightning; the acts teach it Lightning Strike and Thunderstorm (actDefinitions enemyInsightRanks)
        insightAttack: false,           // its baseAttack already counts its magic
        abilities: [...BASE_ENTITY.abilities, "wild_discharge"],
        tags: ["CONSTRUCT", "MAGICAL", "GLASS", "DESERT"]
    },

    // The same glass, and all the construct is not: slabs of it as thick as a wall, piled into the shape of a man, slow, patient and very heavy. It fights
    // with its fists and the ground, and now and then lets out the light it has been holding. Blades and points find nothing to bite on and lightning
    // runs off it; a hammer cracks it, and so does the cold, which glass that thick cannot take.
    "GLASS_GOLEM": {
        ...BASE_ENTITY,
        name: "Glass Golem",
        level: 1,
        battlePortraitFramesFront: 32,   // tools/art/battleFoes.py: 32 frames, facing the party
        spritePortrait: "glassGolemPortrait",
        crySound: "glassGolemCry",           // slabs of glass grinding (tools/voice/makeGlassGolemCry.sh)
        deathSound: "glassShatterSfx",       // and all of it coming down (tools/voice/makeGlassSfx.py)
        statMultipliers: { hpPerVigor: 3, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 14, strength: 14, dexterity: 6, intelligence: 4, attunement: 10 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 18, maxStamina: 26, maxInsight: 14, staminaRecovery: 5, insightRecovery: 2, speed: 3, critical: 0.05,
            baseDefense: { blunt: -2, slash: 6, pierce: 6, fire: 2, ice: -3, lightning: 4, earth: 3, light: 5 },
            baseResistance: { blunt: -0.25, slash: 0.4, pierce: 0.4, fire: 0.2, ice: -0.35, lightning: 0.5, earth: 0.25, light: 0.6 },
            baseAttack: { blunt: 6, earth: 4, light: 8 }
        },
        currencyReward: { min: 6, max: 20 },
        lootTableId: "glass_golem_drops",
        abilities: [...BASE_ENTITY.abilities, "wild_swing", "guard_break", "radiance"],
        tags: ["CONSTRUCT", "MAGICAL", "GLASS", "DESERT", "ELITE"]
    },

    // Skeleton mage of a forgotten order: wields both halves of the old rites. Dark: Spirit Reap (from the staff) and Raise Dead.
    // Light: Spite and Solar Beam (a two-turn charge). Brittle and slow on its feet, so it wants to be killed before the second cast;
    // light and blunt hurt it, the dark barely scratches it.
    "ANCIENT_CULTIST": {
        ...HUMANOID_TEMPLATE,
        name: "Ancient Cultist",
        level: 1,
        spriteOverworld: "ancientCultistSprite",
        spritePortrait: "ancientCultistPortrait",
        crySound: "ancientCultistCry",    // its own: a dry, bony chant (tools/voice/makeCultistCry.sh)
        deathSound: "ancientCultistCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 8, strength: 4, dexterity: 8, intelligence: 15, attunement: 15
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 10, maxInsight: 30, insightRecovery: 2, speed: 5, critical: 0.06,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: -2, slash: 1, pierce: 3, ice: 2, dark: 5, arcane: 3, light: -3, fire: -1 },
            baseResistance: { pierce: 0.2, ice: 0.15, dark: 0.5, arcane: 0.15, light: -0.3, fire: -0.15 },
            baseAttack: { blunt: 1, dark: 4, light: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, head: "tattered_hood" },
        insights: { dark: 1 },
        insightAttack: false,
        currencyReward: { min: 8, max: 20 },
        lootTableId: "ancient_cultist_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "spite", "healing_rain"],
        tags: ["HUMANOID", "UNDEAD", "SKELETON", "MAGICAL", "CULTIST"]
    },

    // -------------------------------------------------------------------------
    // BEAST LINEAGE
    // -------------------------------------------------------------------------
    "BEAST": BEAST_TEMPLATE,

    "DOG": {
        ...BEAST_TEMPLATE,
        name: "Dog",
        naturalPackage: 'canine',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "germanSheepherdSprite",
        spritePortrait: "germanSheepherdPortrait",
        crySound: "dogCry",
        deathSound: "dogDeath",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 8, dexterity: 12, strength: 8
        },
        // a dog recruited from the wild (woundedMutt.js) has to keep up: a bite that hurts (pierce 3 -> 7) and the weight to Pounce (blunt 2 -> 6)
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 10, maxStamina: 12, speed: 8, critical: 0.08,
            baseAttack: { blunt: 6, slash: 5, pierce: 7 }
        },
        lootTableId: "canine_drops",
        abilities: [...BEAST_TEMPLATE.abilities, 'howl', 'pounce'],
        tags: [...BEAST_TEMPLATE.tags, "CANINE"]
    },

    "WOLF": {
        ...BEAST_TEMPLATE,
        name: "Wolf",
        naturalPackage: 'canine',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "legionarySprite",
        spritePortrait: "wolfPortrait",
        crySound: "wolfCry",
        deathSound: "wolfCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            dexterity: 16, strength: 10
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 13, maxStamina: 18, speed: 9, critical: 0.15,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, ice: 2 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, fire: -0.25, ice: 0.25 },
            baseAttack: { blunt: 0, slash: 5, pierce: 7 }
        },
        lootTableId: "canine_drops",
        abilities: [...BEAST_TEMPLATE.abilities, 'howl'],
        tags: [...BEAST_TEMPLATE.tags, "CANINE"]
    },

    /* The Bear: slow, heavy and hard to put down. Its art is waiting to be painted (tools/art/templates/README.md: bear_portrait.png, bear_sprite.png);
       Bear Form turns a caster into one (battle/summons.js FORMS.bear, which draws this sheet once it has art). Not met in the world yet. */
    "BEAR": {
        ...BEAST_TEMPLATE,
        name: "Bear",
        naturalPackage: 'ursine',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "bearSprite",
        spritePortrait: "bearPortrait",
        crySound: "bearCry",      // a deep, ferocious roar (not the beasts' dog bark), for its death too
        deathSound: "bearCry",
        attributes: { ...BEAST_TEMPLATE.attributes, vigor: 13, strength: 11, dexterity: 8 },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 16, speed: 4, critical: 0.08,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 6, slash: 4, pierce: 3, ice: 2 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, ice: 0.2 },
            baseAttack: { blunt: 6, slash: 6, pierce: 5 }
        },
        abilities: [...BEAST_TEMPLATE.abilities, 'claw', 'pounce'],
        lootTableId: "bear_drops",
        tags: [...BEAST_TEMPLATE.tags, "URSINE"]
    },

    "SNOW_LEOPARD": {
        ...BEAST_TEMPLATE,
        name: "Snow Leopard",
        naturalPackage: 'feline',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "snowLeopardSprite",
        spritePortrait: "snowLeopardPortrait",
        crySound: "snowLeopardCry",
        deathSound: "snowLeopardCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 10,
            strength: 9,
            dexterity: 14,
            intelligence: 3,
            attunement: 8
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 12,
            maxStamina: 20,
            speed: 9,
            critical: 0.10,
            baseDefense: {
                ...BEAST_TEMPLATE.baseStats.baseDefense,
                ice: 5,
                water: 3,
                slash: 3,
                fire: -3
            },
            baseResistance: {
                ...BEAST_TEMPLATE.baseStats.baseResistance,
                ice: 0.40,
                fire: -0.30,
                wind: 0.20
            },
            baseAttack: {
                blunt: 2,
                slash: 6,
                pierce: 4,
                ice: 2
            }
        },
        currencyReward: { min: 4, max: 14 },
        lootTableId: "snow_leopard_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "claw","eviscerate"],
        tags: [...BEAST_TEMPLATE.tags, "FELINE"]
    },

    "CAVE_SPIDER": {
        ...BEAST_TEMPLATE,
        name: "Cave Spider",
        naturalPackage: 'arachnid',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "legionarySprite",
        spritePortrait: "caveSpiderPortrait",
        crySound: "caveSpiderCry",
        deathSound: "caveSpiderDeath",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 7,
            strength: 7,
            dexterity: 15,
            intelligence: 2,
            attunement: 7
        },
        actTraits: [{ id: 'acidic', minAct: 2 }],   // its acid pool on death comes with Act II (after Darius), not in the first act (EntityFactory)
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 10,
            maxStamina: 14,
            speed: 11,
            critical: 0.12,
            baseDefense: {
                ...BEAST_TEMPLATE.baseStats.baseDefense,
                pierce: 3,
                blunt: -2,
                dark: 3,
                fire: -3
            },
            baseResistance: {
                ...BEAST_TEMPLATE.baseStats.baseResistance,
                dark: 0.25,
                fire: -0.25
            },
            baseAttack: {
                blunt: 0,
                slash: 4,
                pierce: 5
            }
        },
        currencyReward: { min: 2, max: 8 },
        lootTableId: "arachnid_drops",
        abilities: [...BEAST_TEMPLATE.abilities],
        tags: [...BEAST_TEMPLATE.tags, "ARACHNID", "INSECT", "UNDERGROUND"]
    },

    "SHACKLED_STEED": {
        ...BEAST_TEMPLATE,
        name: "Shackled Steed",
        naturalPackage: 'hoofed',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "shackledSteedSprite",
        spritePortrait: "shackledSteedPortrait",
        crySound: "shackledSteedCry",
        deathSound: "shackledSteedCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 10, dexterity: 10, strength: 7, attunement: 7
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 16, maxStamina: 18, speed: 9, critical: 0.15,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, ice: 2 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, fire: -0.25, ice: 0.25 },
            baseAttack: { blunt: 6, slash: 2, pierce: 2 }
        },
        lootTableId: "steed_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "strike", "reckless_charge"],
        tags: [...BEAST_TEMPLATE.tags]
    },

    // A hunting hawk: a starting companion (character creator). The fastest and hardest to hit of the companions, and the most fragile: talons and a
    // beak (slash and pierce), a sharp eye for the weak spot (critical hits), and the Airborne trait: it starts every fight in the air. A beast (beast rules,
    // StatCalculator.usesEnemyScaling). Wind carries it, lightning and ice ground it.
    "HAWK": {
        ...BEAST_TEMPLATE,
        name: "Hawk",
        naturalPackage: 'avian',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "hawkSprite",
        spritePortrait: "hawkPortrait",
        crySound: "hawkCry",
        deathSound: "hawkCry",
        statMultipliers: { hpPerVigor: 3, staminaPerDex: 3, insightPerAtt: 1.5 },
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 7, strength: 7, dexterity: 16, intelligence: 4, attunement: 7
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 10, maxStamina: 14, speed: 14, critical: 0.2, evasion: 115,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 1, slash: 1, pierce: 1, wind: 3 },
            baseResistance: { wind: 0.4, earth: 0.2, lightning: -0.25, ice: -0.15 },
            baseAttack: { blunt: 0, slash: 6, pierce: 7 }   // talons and beak: it hit for 1 against any armour before (slash only, little attack)
        },
        lootTableId: "hawk_drops",
        // a talon slash, Take Flight (it starts every fight in the air for 2 turns: the Airborne trait), and Talon Strike (pierce, can make bleed)
        abilities: [...BASE_ENTITY.abilities, "claw", "take_flight", "talon_strike"],   // talons, not a blade's Slash
        traits: ["airborne"],
        tags: ["BIOLOGICAL", "BEAST", "AVIAN"]
    },

    "GRIM_STAG": {
        ...BEAST_TEMPLATE,
        name: "Grim Stag",
        naturalPackage: 'hoofed',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "grimStagSprite",
        spritePortrait: "grimStagPortrait",
        crySound: "grimStagCry",
        deathSound: "grimStagCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 10, strength: 10, dexterity: 11, intelligence: 5, attunement: 10
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 25, maxInsight: 0, speed: 11, critical: 0.08,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 4, slash: 3, pierce: 2, earth: 4, dark: 2 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, earth: 0.25, dark: 0.1, wind: -0.15 },
            baseAttack: { blunt: 4, slash: 2, pierce: 5, earth: 0 }
        },
        currencyReward: { min: 24, max: 48 },
        lootTableId: "grim_stag_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "claw", "reckless_charge", "guard_break"],   // antlers crash: no Eviscerate for an animal but the leopard and the hawk
        tags: [...BEAST_TEMPLATE.tags]
    },

    "DUNE_MAW": {
        ...BEAST_TEMPLATE,
        name: "Dune Maw",
        naturalPackage: 'burrower',   // characters/naturalPackages.js
        frameSize: 192,
        level: 1,
        spriteOverworld: "duneMawSprite",
        spritePortrait: "duneMawPortrait",
        crySound: "duneMawCry",
        deathSound: "duneMawCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 9, strength: 10, dexterity: 6, intelligence: 2, attunement: 6
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 19, maxStamina: 12, speed: 5,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 5, pierce: 4, earth: 4, water: 3, lightning: -3 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, earth: 0.5, lightning: 0.5, water: 0.15 },
            baseAttack: { blunt: 6, pierce: 4, slash: 0 }
        },
        currencyReward: { min: 8, max: 18 },
        lootTableId: "dune_maw_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "bite", "reckless_charge"],
        tags: [...BEAST_TEMPLATE.tags, "DESERT"]
    },

    /* ICECOIL: the snowy mountains' serpent, coiled in the drifts: what the Dune Maw is to the desert (as common there), but cold-blooded and
       magical: it bites, and spits ice. Some are bold enough to cow a party before the fight (spawnTableDefinitions: Intimidating, 1 in 4). */
    "ICECOIL": {
        ...BEAST_TEMPLATE,
        name: "Icecoil",
        naturalPackage: 'burrower',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "iceCoilPortrait",
        spritePortrait: "iceCoilPortrait",
        battlePortraitFramesFront: 32,
        crySound: "duneMawCry",
        deathSound: "duneMawCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 11, strength: 8, dexterity: 7, intelligence: 9, attunement: 7   // tools/playthroughSim.mjs MATCHUP: players win ~41% at level 4, ~83% at 10 (a tougher, rarer foe)
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 16, maxStamina: 12, maxInsight: 13, speed: 6,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, slash: 3, pierce: 3, ice: 6, water: 3, fire: -3 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, ice: 0.5, water: 0.2 },
            baseAttack: { pierce: 4, ice: 4 }
        },
        currencyReward: { min: 8, max: 18 },
        lootTableId: "icecoil_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "bite", "ice_shard", "frigid_gale"],
        tags: [...BEAST_TEMPLATE.tags, "SNOWY_MOUNTAINS", "REPTILE"]
    },

    "THUNDER_LOCUST": {
        ...BEAST_TEMPLATE,
        name: "Thunder Locust Swarm",
        naturalPackage: 'swarm',   // characters/naturalPackages.js
        level: 1,
        spriteOverworld: "thunderLocustSprite",
        spritePortrait: "thunderLocustPortrait",
        crySound: "thunderLocustCry",
        deathSound: "thunderLocustCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 5, strength: 4, dexterity: 18, intelligence: 4, attunement: 16
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 11, maxInsight: 9, speed: 20, critical: 0.15,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, lightning: 6, wind: 4, blunt: 1, earth: -3, water: -3 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, lightning: 1.0, earth: 0.5, wind: 0.25, water: -0.5 },
            baseAttack: { pierce: 2, lightning: 5, wind: 2 }
        },
        currencyReward: { min: 3, max: 12 },
        lootTableId: "thunder_locust_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "shock", "overload"],
        tags: ["BIOLOGICAL", "INSECT", "SWARM", "DESERT", "MAGICAL"]
    },

    // -------------------------------------------------------------------------
    // BOSS LINEAGE
    // -------------------------------------------------------------------------
    "POACHERS_NIGHTMARE": {
        ...BEAST_TEMPLATE,
        name: "Poacher's Nightmare",
        level: 1,
        frameSize: 256,
        spriteOverworld: "poachersNightmareSprite",
        spritePortrait: "poachersNightmarePortrait",
        crySound: "poachersNightmareCry",
        deathSound: "poachersNightmareCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 22, strength: 38, dexterity: 14, intelligence: 6, attunement: 8
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 35, maxStamina: 30, maxInsight: 2, speed: 10, critical: 0.20,
            maxHpMultiplier: 4.5,   // tuned with tools/krakenSim.mjs (BOSS=POACHERS_NIGHTMARE, level 10)
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 1, slash: -1, pierce: -1, earth: 6, dark: 5 },
            baseResistance: { ...BEAST_TEMPLATE.baseStats.baseResistance, earth: 0.5, dark: 0.4, fire: -0.3 },
            baseAttack: { blunt: 6, slash: 7, pierce: 5, dark: 4 }
        },
        currencyReward: { min: 350, max: 800 },
        lootTableId: "boss_poachers_nightmare_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "eviscerate", "earthquake", "claw", "vine_lash", "rampage", "mass_fear"],
        tags: [...BEAST_TEMPLATE.tags, "BOSS", "ELITE"]
    },

    // War beast of the Panzerians: a huge snow tiger driven mad, bound in plate.
    // Plate makes it very hard to cut or pierce, but it is weak to blunt force and
    // lightning (metal), and it is slow for its size.
    // THE PANZERIAN HALLS: what the sealed city kept (biome PANZERIAN_HALLS_INTERIOR, spawn table halls_battles). Sheets: tools/art/battleFoes.py, 192 px
    // frames, facing the party; cries: tools/voice/makeHallsCries.sh.

    // Tiger: no war beast, no plate: the stock the Panzerkamfers were bred from, left behind in the kennels and gone wild in the dark.
    "TIGER": {
        ...BEAST_TEMPLATE,
        name: "Tiger",
        naturalPackage: 'feline',   // characters/naturalPackages.js
        level: 1,
        frameSize: 192,
        spritePortrait: "tigerPortrait",
        crySound: "tigerCry",
        deathSound: "tigerCry",
        attributes: { ...BEAST_TEMPLATE.attributes, vigor: 11, strength: 12, dexterity: 13, intelligence: 3, attunement: 8 },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 14, maxStamina: 18, speed: 8, critical: 0.12,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, slash: 3, fire: 3, water: 0, ice: -1 },
            baseResistance: { fire: 0.15, ice: -0.15 },   // it has lived beside the lava all its life
            baseAttack: { blunt: 5, slash: 6.5, pierce: 4.5 }
        },
        lootTableId: "tiger_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "claw", "pounce"],
        tags: [...BEAST_TEMPLATE.tags, "FELINE", "PANZERIAN"]
    },

    // Beast Handler: he kept the kennels until the day he put the muzzle on himself. Alone he is one man with a goad; beside a tiger he is a good
    // deal more, for he knows how to make it angry (Howl on one, Rally on all) and what his chain is for.
    "BEAST_HANDLER": {
        ...HUMANOID_TEMPLATE,
        name: "Beast Handler",
        level: 1,
        frameSize: 192,
        spritePortrait: "beastHandlerPortrait",
        crySound: "beastHandlerCry",
        deathSound: "beastHandlerCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 12, strength: 12, dexterity: 12, intelligence: 7, attunement: 7 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 22, maxInsight: 4, staminaRecovery: 2, speed: 6, critical: 0.08,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 4, pierce: 3, blunt: 1, fire: 2 },   // bite sleeves and a coat of hide
            baseResistance: { slash: 0.15, pierce: 0.1 },
            baseAttack: { blunt: 1, slash: 1, pierce: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "spear" },   // the goad
        currencyReward: { min: 12, max: 30 },
        lootTableId: "beast_handler_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "howl", "rally", "intimidate"],
        tags: [...HUMANOID_TEMPLATE.tags, "PANZERIAN", "TRAPPER"]
    },

    // Cursed Panzerian Armor (WAR_CONSTRUCT in the code and in saves): a warlord's harness with a boiler in its chest, built to walk up to the walls of
    // Altus and through them with nobody inside. Its orders are a long time old and nobody has given it new ones. Blades
    // ring off it and fire is what it runs on; lightning goes straight through the works, and cold water on a hot boiler is the end of any engine.
    "WAR_CONSTRUCT": {
        ...BASE_ENTITY,
        name: "Cursed Panzerian Armor",
        level: 1,
        frameSize: 128,
        spritePortrait: "warConstructPortrait",
        crySound: "warConstructCry",
        deathSound: "warConstructCry",
        statMultipliers: { hpPerVigor: 2.2, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 12, strength: 11, dexterity: 5, intelligence: 4, attunement: 5 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 18, maxStamina: 30, maxInsight: 14, staminaRecovery: 5, insightRecovery: 3, speed: 3, critical: 0.05,
            baseDefense: { blunt: 2, slash: 7, pierce: 5, fire: 5, ice: -1, water: -3, lightning: -4, earth: 2 },
            baseResistance: { blunt: 0, slash: 0.35, pierce: 0.25, fire: 0.5, ice: -0.1, water: -0.3, lightning: -0.4 },
            baseAttack: { slash: 3.5, blunt: 1, fire: 1.5 }
        },
        currencyReward: { min: 10, max: 24 },
        lootTableId: "war_construct_drops",
        abilities: [...BASE_ENTITY.abilities, "cleave", "guard_break", "flamethrower", "bolster"],
        tags: ["CONSTRUCT", "ARMORED", "PANZERIAN", "ELITE"]
    },

    // Hanging Shroud (the Marionette Forest): one of the shackled whom Altus hanged in its last years, sewn into a sack, and it did not take. It has torn its arms and legs
    // out of the sack and itself off the rope: slow on them, and strong in the hands. The sacking takes the weight out of a club; an edge goes through it, and it burns.
    // Sheet: tools/art/heroPortraits.py; cry: tools/voice/makeHallsCries.sh.
    "HANGING_SHROUD": {
        ...BASE_ENTITY,
        name: "Hanging Shroud",
        level: 1,
        frameSize: 128,
        spritePortrait: "hangingShroudPortrait",
        crySound: "hangingShroudCry",
        deathSound: "hangingShroudCry",
        statMultipliers: { hpPerVigor: 2.4, staminaPerDex: 2, insightPerAtt: 2 },
        attributes: { vigor: 12, strength: 12, dexterity: 7, intelligence: 3, attunement: 8 },
        baseStats: {
            ...BASE_ENTITY.baseStats,
            maxHp: 16, maxStamina: 22, maxInsight: 4, staminaRecovery: 3, insightRecovery: 1, speed: 4, critical: 0.06, corruption: 60, naturalCorruption: true,
            baseDefense: { blunt: 5, slash: -2, pierce: 2, fire: -3, water: 2, dark: 4, light: -4 },
            baseResistance: { blunt: 0.25, slash: -0.2, pierce: 0.1, fire: -0.3, dark: 0.35, light: -0.4 },
            baseAttack: { blunt: 3, slash: 3.5, dark: 1 }
        },
        currencyReward: { min: 2, max: 10 },
        lootTableId: "hanging_shroud_drops",
        abilities: [...BASE_ENTITY.abilities, "claw", "wrap"],
        tags: ["UNDEAD", "CURSED", "ALTERIAN"]
    },

    // Slag Fiend: a Panzerian blacksmith who went shackled at his work and would not leave it. The slag cooled on him, the forge closed round his back,
    // and the curse made one thing of all three. He still hammers. Fire is his own; water and the cold crack him open.
    "SLAG_FIEND": {
        ...HUMANOID_TEMPLATE,
        name: "Slag Fiend",
        level: 1,
        frameSize: 192,
        spritePortrait: "slagFiendPortrait",
        crySound: "slagFiendCry",
        deathSound: "slagFiendCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 14, strength: 13, dexterity: 4, intelligence: 6, attunement: 8 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 18, maxStamina: 22, maxInsight: 20, staminaRecovery: 3, insightRecovery: 2, speed: 4, critical: 0.06,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 1, slash: 4, pierce: 4, fire: 8, earth: 3, ice: -4, water: -5 },
            baseResistance: { slash: 0.2, pierce: 0.2, fire: 0.75, earth: 0.2, ice: -0.35, water: -0.45 },
            baseAttack: { blunt: 4, fire: 2.5 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },   // the anvil and the hammer are part of him
        currencyReward: { min: 10, max: 26 },
        lootTableId: "slag_fiend_drops",
        abilities: [...REGULAR_HUMANOID_ABILITIES, "fire_punch", "wild_swing", "immolate"],
        tags: ["HUMANOID", "MAGICAL", "CURSED", "PANZERIAN", "ELITE"]
    },

    "PANZERKAMFER": {
        ...BEAST_TEMPLATE,
        name: "Panzerkamfer",
        level: 1,
        frameSize: 192,
        spriteOverworld: "panzerkamferSprite",
        spritePortrait: "panzerkamferPortrait",
        crySound: "panzerkamferCry",
        deathSound: "panzerkamferCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 20, strength: 20, dexterity: 10, intelligence: 3, attunement: 8
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 40, maxStamina: 28, maxInsight: 0, speed: 8, critical: 0.12,
            maxHpMultiplier: 4.5,   // tuned with tools/krakenSim.mjs (BOSS=PANZERKAMFER, level 14): a real chance of a wipe alone or in a party
            baseDefense: {
                ...BEAST_TEMPLATE.baseStats.baseDefense,
                blunt: 2, slash: 7, pierce: 6, ice: 6, water: 3, lightning: -3, fire: -2
            },
            baseResistance: {
                ...BEAST_TEMPLATE.baseStats.baseResistance,
                ice: 0.5, slash: 0.15, lightning: -0.3, fire: -0.25
            },
            baseAttack: { blunt: 8.7, slash: 13, pierce: 5.8, ice: 4.4 }
        },
        currencyReward: { min: 250, max: 600 },
        lootTableId: "boss_panzerkamfer_drops",
        abilities: [...BEAST_TEMPLATE.abilities, "claw", "eviscerate", "reckless_charge", "rampage", "mass_fear"],
        tags: [...BEAST_TEMPLATE.tags, "FELINE", "BOSS", "ELITE", "ARMORED", "PANZERIAN"]
    },

    "DARIUS_THE_GROVELER": {
        ...HUMANOID_TEMPLATE,
        name: "Darius the Groveler",
        level: 1,
        frameSize: 192,
        spriteOverworld: "dariusSprite",
        spritePortrait: "dariusTheGrovelerPortrait",
        crySound: "dariusCry",      // his own cry (assets/audio/sfx/cries/darius_cry.wav)
        deathSound: "dariusCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 18, strength: 10, dexterity: 11,
            intelligence: 22,
            attunement: 18
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 84, maxStamina: 40, maxInsight: 60, speed: 5,   // stamina enough for an Earthquake (30), which Spirit Reap refills from the party
            critical: 0.1,
            maxHpMultiplier: 1.1,   // with his second phase's 0.85 (`phases`), about twice the health his level and vigor give: tuned for three players (fewer get less: PARTY_SCALING.BOSS_HP_BY_PLAYERS)
            // A boss: blows glance off him. Every kind of attack loses a good share against him (resistance comes off before armour), so no single
            // hit takes a big bite. Light is still his weakness, and less so than it was.
            baseDefense: {
                ...HUMANOID_TEMPLATE.baseStats.baseDefense,
                blunt: 4, slash: 4, pierce: 4, arcane: 8,
                fire: 2, ice: 2, lightning: 2, earth: 2, wind: 2, water: 2, dark: 4,
                light: -2
            },
            baseResistance: {
                blunt: 0.35, slash: 0.35, pierce: 0.35,
                fire: 0.3, ice: 0.3, lightning: 0.3, earth: 0.3, wind: 0.3, water: 0.3,
                arcane: 0.6, dark: 0.5, light: -0.2
            },
            baseAttack: { blunt: 3, arcane: 6 }
        },
        // no gear: nothing he holds grants abilities beyond his own moveset below
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        currencyReward: { min: 200, max: 500 },
        lootTableId: "boss_darius_drops",
        // his moveset, exactly: Spirit Reap tears at a hero's stamina and feeds his own, Cleanse throws off whatever the party puts on him, Bless mends him
        // over five turns, Arcane Blast, and Earthquake shakes the whole party. ("rest" is only the AI's fallback when he can afford nothing.)
        abilities: ["rest", "spirit_reap", "cleanse", "bless", "arcane_blast", "earthquake"],
        // Cut down on his knees, he gets off them (battle/bossPhases.js). No more mending and no more cleansing: he is past caring what is done to him.
        // He swings the scepter on its broken chain at whoever is nearest, and takes back with Soul Harvest and Drain Life what is cut out of him.
        phases: [{
            name: "Darius the Unbowed",
            spritePortrait: "dariusRagePortrait", frameSize: 288, shadowFrame: 192, battlePortraitFramesFront: 8,
            transition: { sprite: "dariusRageRise", frames: 9, frameSize: 288 },
            falls: "Darius sags over his own hands, and does not move.",
            says: { speaker: "DARIUS", text: "\"On my knees... All these years, on my knees for him. And you would cut me down on them?! No! NO!\"" },
            rises: "{was} gets off his knees!",
            sound: { id: "dariusCry", volume: 1.3, pitch: 0.72 },
            baseStats: { maxHpMultiplier: 0.85, speed: 11, critical: 0.1, baseAttack: { blunt: 7, arcane: 6, dark: 2 } },
            abilities: { remove: ["cleanse", "bless"], add: ["wild_swing", "soul_harvest", "drain_life"] },
            statusEffects: [{ id: "enraged", duration: 99 }]
        }],
        tags: [...HUMANOID_TEMPLATE.tags, "BOSS", "ELITE", "MAGICAL"]
    },

    // The boss of the catacombs: the Infernus Sentinel, a living statue of a cosmic knight carved in black stone, its cracks open onto a night sky. It guards
    // the doorway down to the Infernus kingdom (the ancient kingdom under Altus, see docs/story.md) from the dark round hall before the main chamber, in
    // front of the lever that raises the last gate (world/catacombPuzzle.js, story/encounters/catacombDepths.js).
    // Tuned like Darius for three players (BOSS: PARTY_SCALING.BOSS_HP_BY_PLAYERS gives fewer players less of its health). A fighter where Darius was a
    // caster, with the sky's own weight behind it: heavy blade work and a shield, Gravity and a rain of meteors. Stone: hammers and the earth break it,
    // blades and arrows glance off; the cosmic light in it shrugs off the arcane and the dark.
    "INFERNUS_SENTINEL": {
        ...HUMANOID_TEMPLATE,
        name: "Infernus Sentinel",   // no "The": there is one in every catacomb
        level: 1,
        frameSize: 192,   // its battle sheet has 192 px frames (16 to a row, front-facing rows 0 and 1), like Darius's
        spritePortrait: "infernusSentinelPortrait",
        // its overworld sheet (128 px frames, a still statue facing you, the front frame of tools/art/sources/infernus_sentinel_rotations.png:
        // tools/art/overworldSheetFromFrame.py ... 128 --still --feet) is what its map object INFERNUS_SENTINEL draws, like the hooded stranger's
        spriteOverworld: "infernusSentinelSprite",
        crySound: "calcifiedCrusaderCry",
        deathSound: "calcifiedCrusaderCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 22, strength: 18, dexterity: 6, intelligence: 10, attunement: 16
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 90, maxStamina: 40, maxInsight: 30, speed: 5, critical: 0.06,
            maxHpMultiplier: 4,   // tuned with tools/krakenSim.mjs (BOSS=INFERNUS_SENTINEL ACT2=1, level 18)
            // living stone: very hard to hurt with anything. Hammers (blunt) and the earth still crack it; blades, arrows and the elements barely mark it.
            baseDefense: {
                ...HUMANOID_TEMPLATE.baseStats.baseDefense,
                blunt: 4, slash: 5, pierce: 5, arcane: 8,
                fire: 6, ice: 6, lightning: 6, earth: 3, wind: 6, water: 4, dark: 6,
                light: 4
            },
            baseResistance: {
                blunt: 0.15, slash: 0.35, pierce: 0.4,
                fire: 0.4, ice: 0.35, lightning: 0.35, earth: 0.15, wind: 0.4, water: 0.25,
                arcane: 0.5, dark: 0.45, light: 0.25
            },
            baseAttack: { blunt: 5.6, earth: 8.4 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },
        currencyReward: { min: 220, max: 520 },
        lootTableId: "boss_sentinel_drops",
        // Its moveset, exactly: Sapping Slam (blunt and earth, drains the target's insight into its own), Mass Fear (Intimidate on every enemy),
        // Bolster (its stone hardens further), Reckless Charge, Wild Swing. ("rest" is only the AI's fallback when it can afford nothing.)
        abilities: ["rest", "sapping_slam", "mass_fear", "bolster", "reckless_charge", "wild_swing", "earthquake"],
        tags: ["HUMANOID", "CONSTRUCT", "MAGICAL", "BOSS", "ELITE"]
    },

    /* Jaeger Ironson: Nikolai's brother, a Panzerian general corrupted by the artifact (docs/story.md), hunting Commander Mentoras to kill
       him. He passes himself off as Nikolai (story/encounters/story/jaeger.js). Not fought yet: only met, in the hoard of the first catacombs.
       Art: his battle sheet is Nikolai's picture, his twin's, more serious and flecked with frost, with the same back (tools/art/brothersBattleSheets.py);
       on the map, the Panzerian warlord's sprite, as Nikolai's. */
    "JAEGER": {
        ...HUMANOID_TEMPLATE,
        name: "Jaeger",
        properName: true,
        level: 1,
        spriteOverworld: "warlordHeroSprite",
        spritePortrait: "jaegerBattle",
        crySound: "legionaryCry",
        deathSound: "legionaryCry",
        tags: [...HUMANOID_TEMPLATE.tags, "PANZERIAN"]
    },

    /* Jaeger as he fights (act 3, story/heroes.js: "Jaeger" in the catacombs, "Brothers" in the snowy house, where Nikolai fights beside the player).
       A boss: Nikolai's own strength-and-ice build, crueller. He is never killed: beaten, he flees, and comes back later in the story. */
    "JAEGER_BOSS": {
        ...HUMANOID_TEMPLATE,
        name: "Jaeger",
        properName: true,
        level: 1,
        spriteOverworld: "warlordHeroSprite",
        spritePortrait: "jaegerBattle",
        crySound: "legionaryCry",
        deathSound: "legionaryCry",
        attributes: {
            ...HUMANOID_TEMPLATE.attributes,
            vigor: 20, strength: 20, dexterity: 9, intelligence: 10, attunement: 14
        },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 80, maxStamina: 40, maxInsight: 30, speed: 5, critical: 0.1,
            maxHpMultiplier: 5.5,   // tuned with tools/krakenSim.mjs (BOSS=JAEGER_BOSS ACT2=1, level 27): a real chance of a wipe alone or in a party
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 4, pierce: 4, blunt: 3, ice: 8, fire: -1 },
            baseResistance: { ice: 0.6, slash: 0.15, pierce: 0.15, fire: -0.2 },
            baseAttack: { slash: 12.8, blunt: 3.2, ice: 9.6 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "panzerian_greatsword" },
        currencyReward: { min: 250, max: 600 },
        lootTableId: "boss_jaeger_drops",
        abilities: ["rest", "cleave", "guard_break", "leaping_slash", "ice_shard", "frigid_gale", "intimidate", "whirlwind_slash"],
        tags: [...HUMANOID_TEMPLATE.tags, "PANZERIAN", "BOSS", "ELITE"]
    },

    /* Jaeger going shackled, on the Great Bridge of the Panzerian halls (act III, story/encounters/story/maulwurf.js): the voice has hold of him, and two Arc
       Knights stand with him, who once broke his army. A mini boss: less of him than in act 3, but he does not come alone, and the frost has a darkness
       in it now. When he falls the knights go out with him. Sheet: tools/art/jaegerShackled.py. */
    "JAEGER_SHACKLED": {
        ...HUMANOID_TEMPLATE,
        name: "Jaeger",
        properName: true,
        level: 1,
        spriteOverworld: "warlordHeroSprite",
        spritePortrait: "jaegerShackledBattle",
        crySound: "legionaryCry",
        deathSound: "legionaryCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 17, strength: 13, dexterity: 9, intelligence: 9, attunement: 12 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 60, maxStamina: 36, maxInsight: 30, speed: 5, critical: 0.08, corruption: 100, naturalCorruption: true,
            maxHpMultiplier: 2.1,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 4, pierce: 4, blunt: 2, ice: 7, dark: 4, fire: -1, light: -3 },
            baseResistance: { ice: 0.55, dark: 0.4, slash: 0.15, pierce: 0.15, fire: -0.2, light: -0.25 },
            baseAttack: { slash: 4, blunt: 1, ice: 3, dark: 2.5 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "panzerian_greatsword" },
        currencyReward: { min: 250, max: 500 },
        lootTableId: "boss_jaeger_drops",
        abilities: ["rest", "whirlwind_slash", "guard_break", "ice_shard", "intimidate", "drain_life", "frigid_gale"],
        tags: [...HUMANOID_TEMPLATE.tags, "PANZERIAN", "CURSED", "BOSS", "ELITE"]
    },
    // The two Arc Knights at his side: the same burning plate as ARC_KNIGHT, with only as much of the fire as they are lent, and it goes out with him
    "ARC_KNIGHT_ESCORT": {
        ...HUMANOID_TEMPLATE,
        name: "Arc Knight",
        level: 1,
        spriteOverworld: "arcKnightSprite",
        spritePortrait: "arcKnightPortrait",
        crySound: "calcifiedCrusaderCry",
        deathSound: "calcifiedCrusaderCry",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 10, strength: 9, dexterity: 8, intelligence: 7, attunement: 9 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 22, maxStamina: 26, maxInsight: 20, speed: 4, critical: 0.06, corruption: 60,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, blunt: 2, slash: 4, pierce: 3, fire: 6, arcane: 3, ice: -1, water: -1 },
            baseResistance: { blunt: 0.05, slash: 0.2, pierce: 0.15, fire: 0.6, arcane: 0.2, ice: -0.2, water: -0.2 },
            baseAttack: { slash: 2, fire: 2.5 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment },   // no gear: the burning blade is part of it
        currencyReward: { min: 30, max: 70 },
        lootTableId: "arc_knight_escort_drops",
        fallsWith: "JAEGER_SHACKLED",   // one breath holds them all up (battleQueue.queueDeath)
        abilities: ["rest", "slash", "cleave", "fireball"],
        tags: [...HUMANOID_TEMPLATE.tags, "CURSED", "ALTERIAN", "MAGICAL", "ARMORED", "ELITE"]
    },

    // Codey (Elsali), the Namuh nightblade (docs/story.md): with Mentoras in the snowy house in act 3 (story/heroes.js). Only ever met, never fought (beside the party: CODEY_ALLY).
    // Art: the male Namuh nightblade's sheets.
    "CODEY": {
        ...HUMANOID_TEMPLATE,
        name: "Codey",
        properName: true,
        level: 1,
        spriteOverworld: "nightbladeHeroSprite",
        spritePortrait: "nightbladeHeroPortrait",
        crySound: "unsheathSwordSfx",
        deathSound: "unsheathSwordSfx",
        tags: [...HUMANOID_TEMPLATE.tags, "NAMUH"]
    },

    /* ---- the Namuh Wastes (art, from the nightblades' sheets: tools/art/lostShadows.py) ----
       The Lost Shadows: what the light left of the Namuh, off the walls it burnt them on. In the dark they have forgotten whose they were, and what moves
       them now is what moves everyone who has gone shackled. Nobody meets them for now (the Wastes hold shackled spirits alone). A nightblade's hands remember the blade: quick, and brittle. The light hurts them. */
    "NAMUH_SHADOW": {
        ...HUMANOID_TEMPLATE,
        name: "Lost Shadow",
        level: 1,
        spriteOverworld: "namuhShadowSprite",
        spritePortrait: "namuhShadowBattle",
        crySound: "unsheathSwordSfx",       // (the Namuh have no cry)
        deathSound: "unsheathSwordSfx",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 8, strength: 10, dexterity: 17, intelligence: 6, attunement: 9 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 24, maxInsight: 12, speed: 7, critical: 0.1, corruption: 80, naturalCorruption: true,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 2, pierce: 2, dark: 5, light: -4 },
            baseResistance: { dark: 0.5, light: -0.4 },
            baseAttack: { slash: 3, dark: 1.5 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 4, max: 14 },
        lootTableId: "namuh_shadow_drops",
        abilities: ["rest", "slash", "quick_stab", "hit_and_run", "hide"],
        tags: [...HUMANOID_TEMPLATE.tags, "NAMUH", "CURSED", "SHADOW"]
    },
    "NAMUH_SHADOW_THIRST": {   // the other half of a pair: no shape left of its own, so it takes some of yours
        ...HUMANOID_TEMPLATE,
        name: "Thirsting Shadow",
        level: 1,
        spriteOverworld: "namuhShadowSprite",
        spritePortrait: "namuhShadowThirstBattle",
        crySound: "unsheathSwordSfx",
        deathSound: "unsheathSwordSfx",
        attributes: { ...HUMANOID_TEMPLATE.attributes, vigor: 8, strength: 8, dexterity: 13, intelligence: 9, attunement: 12 },
        baseStats: {
            ...HUMANOID_TEMPLATE.baseStats,
            maxHp: 20, maxStamina: 20, maxInsight: 20, speed: 7, critical: 0.1, corruption: 80, naturalCorruption: true,
            baseDefense: { ...HUMANOID_TEMPLATE.baseStats.baseDefense, slash: 1, pierce: 2, dark: 5, light: -4 },
            baseResistance: { dark: 0.5, light: -0.4 },
            baseAttack: { pierce: 2, dark: 3 }
        },
        equipment: { ...HUMANOID_TEMPLATE.equipment, mainHand: "shortsword" },
        currencyReward: { min: 4, max: 14 },
        lootTableId: "namuh_shadow_drops",
        abilities: ["rest", "slash", "spirit_reap", "drain_life"],
        tags: [...HUMANOID_TEMPLATE.tags, "NAMUH", "CURSED", "SHADOW", "MAGICAL"]
    },
    // The Dry Kraken: a world boss of the desert. A kraken that the sea left behind, gone to ground under the dunes, where it waits for whatever walks
    // over it. It fights as a head (DRY_KRAKEN, 192 px frames) and eight tentacles (DRY_KRAKEN_TENTACLE) that come up out of the sand two at a time,
    // a new one rising whenever one is cut down: START_BATTLE { enemies: ["DRY_KRAKEN", ...8 x "DRY_KRAKEN_TENTACLE"] }. Kill the head and the
    // fight is won: every tentacle goes limp with it (`fallsWith`, battleQueue.queueDeath). Two ways to win: go straight for the head through
    // its heavy resistances, or cut the tentacles down one by one, each of which tears the head open a little more (`weakens`: status severed). Placeholder art: simple shapes (tools/art/dryKrakenPlaceholder.py).
    // Tuned like the other bosses for three players (BOSS: PARTY_SCALING.BOSS_HP_BY_PLAYERS). A beast of sand and salt water: the earth and the
    // water cannot hurt it much, blades bite deep into its soft hide, and fire dries it out.
    "DRY_KRAKEN": {
        ...BEAST_TEMPLATE,
        name: "Dry Kraken",   // no "The": the desert may hold more than one
        level: 1,
        frameSize: 192,
        spritePortrait: "dryKrakenPortrait",
        crySound: "panzerkamferCry",   // placeholder sounds: a deep roar
        deathSound: "panzerkamferCry",
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 22, strength: 20, dexterity: 6, intelligence: 8, attunement: 12
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 80, maxStamina: 40, maxInsight: 8, speed: 5, critical: 0.08,
            maxHpMultiplier: 1.9,   // tuned with tools/krakenSim.mjs: a world boss well above Darius (wins by sim parties fell from 40-90% to 15-40%)
            baseDefense: {
                ...BEAST_TEMPLATE.baseStats.baseDefense,
                blunt: 6, slash: 1, pierce: 2, earth: 8, water: 8, fire: -2, lightning: 0
            },
            // hard to hurt while its tentacles guard it: every one cut down takes 8% off each of these (status `severed`, battleQueue.queueDeath),
            // so after all eight it is softer than most beasts. Fire, which dries it out, was always its weakest point.
            baseResistance: {
                ...BEAST_TEMPLATE.baseStats.baseResistance,
                blunt: 0.375, slash: 0.3, pierce: 0.375, fire: 0.15, ice: 0.375, lightning: 0.3, earth: 0.525, water: 0.525,
                wind: 0.375, arcane: 0.375, dark: 0.375, light: 0.3
            },
            baseAttack: { blunt: 4.8, pierce: 6.4, earth: 4.8, water: 3.2 }
        },
        currencyReward: { min: 300, max: 700 },
        lootTableId: "boss_dry_kraken_drops",
        // its hooked beak (Bite), the dune heaving under the party (Earthquake), the acid of its gut (Acid Pool), and the sight of it (Mass Fear)
        abilities: [...BEAST_TEMPLATE.abilities, "earthquake", "acid_pool", "mass_fear"],
        tags: [...BEAST_TEMPLATE.tags, "BOSS", "ELITE", "DESERT", "AQUATIC"]
    },

    // One of the Dry Kraken's eight tentacles (see DRY_KRAKEN). Weaker alone, but they keep coming, they shrug off most blows, and one that wraps round
    // you (Wrap) may hold you fast.
    "DRY_KRAKEN_TENTACLE": {
        ...BEAST_TEMPLATE,
        name: "Kraken Tentacle",
        level: 1,
        spritePortrait: "dryKrakenTentaclePortrait",
        crySound: "sandStalkerCry",
        deathSound: "sandStalkerCry",
        fallsWith: "DRY_KRAKEN",   // the head dies, the tentacle dies (battleQueue.queueDeath)
        weakens: "severed",        // and when the tentacle dies first, the head it belongs to takes a stack of this (battleQueue.queueDeath)
        attributes: {
            ...BEAST_TEMPLATE.attributes,
            vigor: 10, strength: 14, dexterity: 10, intelligence: 2, attunement: 7
        },
        baseStats: {
            ...BEAST_TEMPLATE.baseStats,
            maxHp: 18, maxStamina: 24, maxInsight: 0, speed: 8, critical: 0.05,
            // a limb worth the cutting: about 40 health at the fight's level (it was 17, gone in a blow), so the eight of them are a second wall
            // of health behind the head's resistances (tuned with tools/krakenSim.mjs); scaled with the players as the head is (sceneManager START_BATTLE)
            maxHpMultiplier: 0.3,
            baseDefense: { ...BEAST_TEMPLATE.baseStats.baseDefense, blunt: 5, slash: 0, pierce: 2, earth: 6, water: 6 },
            // heavily resistant to everything: cutting them down is the slow, safe way to open the head up
            baseResistance: {
                ...BEAST_TEMPLATE.baseStats.baseResistance,
                blunt: 0.375, slash: 0.3, pierce: 0.375, fire: 0.225, ice: 0.375, lightning: 0.375, earth: 0.45, water: 0.45,
                wind: 0.375, arcane: 0.375, dark: 0.375, light: 0.375
            },
            baseAttack: { blunt: 3.1, earth: 0.9 }   // a little lighter than they were, now that they last: they are many, and they keep coming
        },
        currencyReward: { min: 0, max: 0 },
        lootTableId: null,
        abilities: ["rest", "wrap", "wild_swing"],
        tags: ["BIOLOGICAL", "BEAST", "DESERT", "AQUATIC"]
    }
};
