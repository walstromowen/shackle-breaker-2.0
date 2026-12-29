export const SpawnTableDefinitions = {

    // ==========================================
    // PLAINS BATTLES - DAY
    // ==========================================
    "plains_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 23,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 3 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            },
            {
                // bears keep to themselves: a fight with one is that bear alone, or bears together, never mixed with other beasts
                factionId: "wildlife",
                weight: 7,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'BEAR', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 70,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 5 }
                },
                members: [
                    { id: 'ROTTER', weight: 30 },
                    { id: 'MAD_MAN', weight: 50, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'SHACKLED_STEED', weight: 20 },
                    { id: 'LEGIONARY', weight: 20, modifiers: { levelOffset: { chance: 0.3, min: -1, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.5 }], traits: [{ id: 'iron_willed', chance: 0.15 }] } },
                    { id: 'MAGIC_ADDICT', weight: 30 },
                    // a watchman of the old colors, now and then even by day (5 in 155 of the shackled: about 2% of the day's foes)
                    { id: 'WATCHMAN', weight: 5 },
                    // act 2: the old soldiers walk the plains in daylight (the dead walk only in the catacombs)
                    { id: 'WATCHMAN', weight: 20, minAct: 2 },
                    { id: 'HOLLOW_HARVESTER', weight: 20, minAct: 2, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // PLAINS BATTLES - NIGHT
    // ==========================================
    "plains_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "cursedwildlife",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 3 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 4 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.1, min: 2, max: 3 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 60,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 5 }
                },
                members: [
                    { id: 'ROTTER', weight: 40 },
                    { id: 'MAD_MAN', weight: 30, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'SHACKLED_STEED', weight: 20 },
                    { id: 'HOLLOW_HARVESTER', weight: 80, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 } } },
                    { id: 'LEGIONARY', weight: 70, modifiers: { levelOffset: { chance: 0.3, min: -1, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.5 }], traits: [{ id: 'iron_willed', chance: 0.15 }] } },
                    { id: 'MAGIC_ADDICT', weight: 30 },
                    // the night watch still walks its rounds: a middling share (40 in 310 of the shackled: about 8% of the night's foes)
                    { id: 'WATCHMAN', weight: 40 }
                ]
            }
        ]
    },

    // ==========================================
    // THE CRATERS: the mad who came for the stones and the ones the pools have rotted, spirits (more by night), slag that got up, and spiders out of the arches
    // ==========================================
    "craters_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'MAGIC_ADDICT', weight: 55, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'ROTTER', weight: 45, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 20,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "construct",
                weight: 20,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'SLAG_FIEND', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "craters_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'MAGIC_ADDICT', weight: 45, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'ROTTER', weight: 55, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "construct",
                weight: 20,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'SLAG_FIEND', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // THE MARIONETTE FOREST: men who came down out of the trees, or were let down; spiders, wolves, and by night the spirits that were left hanging;
    // and the grim stags, whose wood it is (they are not met on the plains)
    "marionette_forest_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 55,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'MAD_MAN', weight: 45, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'ROTTER', weight: 35, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'MAGIC_ADDICT', weight: 20, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 60, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'WOLF', weight: 40, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 15,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "stag",
                weight: 20,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 3 }
                },
                members: [
                    { id: 'GRIM_STAG', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "marionette_forest_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'ROTTER', weight: 45, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'MAD_MAN', weight: 30, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'HOLLOW_HARVESTER', weight: 45, minAct: 2, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 15,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "stag",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 1, maxSize: 3 }
                },
                members: [
                    { id: 'GRIM_STAG', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // THE NAMUH WASTES: spirits, the shackled who have wandered in, wolves by day and the harvesters by night, and the grim stag among its dead trees
    // ==========================================
    "namuh_wastes_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'ROTTER', weight: 60, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'MAGIC_ADDICT', weight: 40, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "stag",
                weight: 15,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'GRIM_STAG', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "namuh_wastes_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "supernatural",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 55, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'NAMUH_SHADOW', weight: 25 },
                    { id: 'NAMUH_SHADOW_THIRST', weight: 20 }
                ]
            },
            {
                factionId: "shackled",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'ROTTER', weight: 50, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'HOLLOW_HARVESTER', weight: 60, minAct: 2, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "stag",
                weight: 15,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'GRIM_STAG', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // DESERT BATTLES - DAY
    // ==========================================
    "desert_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'DUNE_MAW', weight: 60 },
                    { id: 'THUNDER_LOCUST', weight: 40, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 5 }
                },
                members: [
                    { id: 'SAND_STALKER', weight: 70, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'CALCIFIED_CRUSADER', weight: 30, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    // act 2
                    { id: 'MIRAGEWRIGHT', weight: 25, minAct: 2, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 6 }
                },
                members: [
                    { id: 'SCORCHED_VAGRANT', weight: 100 }
                ]
            }
        ]
    },

    // ==========================================
    // DESERT BATTLES - NIGHT
    // ==========================================
    "desert_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "cursedwildlife",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'DUNE_MAW', weight: 60 },
                    { id: 'THUNDER_LOCUST', weight: 40, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'SAND_STALKER', weight: 50, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'MIRAGEWRIGHT', weight: 25, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 } } },
                    { id: 'CALCIFIED_CRUSADER', weight: 25, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 6 }
                },
                members: [
                    { id: 'SCORCHED_VAGRANT', weight: 100 }
                ]
            }
        ]
    },

    // ==========================================
    // SEA OF GLASS BATTLES: wolves in packs, shackled spirits (more by night), fulgurite constructs and glass golems, each kind by itself
    // ==========================================
    "sea_of_glass_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 55,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "construct",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 2, maxSize: 3 }
                },
                members: [
                    { id: 'FULGURITE_CONSTRUCT', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "golem",
                weight: 28,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'GLASS_GOLEM', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "sea_of_glass_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 65,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "construct",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 2, maxSize: 3 }
                },
                members: [
                    { id: 'FULGURITE_CONSTRUCT', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "golem",
                weight: 28,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'GLASS_GOLEM', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "sea_of_glass_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "supernatural",
                weight: 70,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "construct",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'FULGURITE_CONSTRUCT', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "golem",
                weight: 32,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'GLASS_GOLEM', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // OCEAN BATTLES: the drowned rotters of the coast, soldiers the salt has set hard, maws in the beach by day and spirits over the water by night
    // ==========================================
    "ocean_battles_day": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 5 }
                },
                members: [
                    { id: 'ROTTER', weight: 60 },
                    { id: 'MAD_MAN', weight: 30, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'LEGIONARY', weight: 25, modifiers: { levelOffset: { chance: 0.3, min: -1, max: 2 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CALCIFIED_CRUSADER', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'DUNE_MAW', weight: 100 }
                ]
            }
        ]
    },

    "ocean_battles_night": {
        type: "faction_pool",
        pools: [
            {
                factionId: "supernatural",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 4 },
                    nightmare: { minSize: 1, maxSize: 5 }
                },
                members: [
                    { id: 'ROTTER', weight: 60 },
                    { id: 'MAD_MAN', weight: 30, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'LEGIONARY', weight: 25, modifiers: { levelOffset: { chance: 0.3, min: -1, max: 2 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CALCIFIED_CRUSADER', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    "ocean_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            {
                factionId: "supernatural",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'ROTTER', weight: 60 },
                    { id: 'MAD_MAN', weight: 30, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'LEGIONARY', weight: 25, modifiers: { levelOffset: { chance: 0.3, min: -1, max: 2 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CALCIFIED_CRUSADER', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // CAVE BATTLES (same table at every hour)
    // ==========================================
    "cave_battles": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            },
            {
                // The cursed who crawl into the dark: rotters, madmen and the addicts who cannot stop conjuring. (The dead walk only in the catacombs.)
                factionId: "shackled",
                weight: 60,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'ROTTER', weight: 35, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'MAD_MAN', weight: 35, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 }, equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'MAGIC_ADDICT', weight: 30, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // ICE CAVES (under the snowy mountains; same table at every hour): the frozen shackled of the snow above, the cave's spiders, and the icecoils
    // that sleep in the ice
    // ==========================================
    "ice_cave_battles": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 60, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'ICECOIL', weight: 40, modifiers: { traits: [{ id: 'intimidating', chance: 0.25 }] } }
                ]
            },
            {
                factionId: "shackled",
                weight: 60,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'FROZEN_TRAPPER', weight: 40, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'FROSTBITTEN_WARRIOR', weight: 35, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'RIME_HERMIT', weight: 25, minAct: 2, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // SANDSTONE CAVES (under the desert; same table at every hour): the desert's shackled out of the sun, its locusts and the cave's spiders
    // ==========================================
    "desert_cave_battles": {
        type: "faction_pool",
        pools: [
            {
                factionId: "wildlife",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 60, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'THUNDER_LOCUST', weight: 40, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SAND_STALKER', weight: 50, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                    { id: 'CALCIFIED_CRUSADER', weight: 30, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                    { id: 'MIRAGEWRIGHT', weight: 25, minAct: 2, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SCORCHED_VAGRANT', weight: 100 }
                ]
            }
        ]
    },

    // ==========================================
    // THE SAND CASTLE'S HALLS: the castle's garrison, bound in sand (the calcified crusaders), the mirages that walk its halls, and the
    // scorched who crawled in out of the storm. A level or two above the desert outside.
    // ==========================================
    "sand_castle_battles": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shifting_sands",
                weight: 75,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CALCIFIED_CRUSADER', weight: 45, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 3 } } },
                    { id: 'SAND_STALKER', weight: 35, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } },
                    { id: 'MIRAGEWRIGHT', weight: 25, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [{ id: 'SCORCHED_VAGRANT', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }]
            }
        ]
    },
    /* the Sand King's fight (story/encounters/sandCastle.js): the King and the knights of his hall, calcified crusaders two or three levels up,
       and the mirages that served him */
    "sand_king_boss": {
        type: "faction_pool",
        fixedSize: true,
        pools: [{
            factionId: "shifting_sands",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 3, maxSize: 3 },
                normal: { minSize: 3, maxSize: 3 },
                hard: { minSize: 3, maxSize: 3 },
                nightmare: { minSize: 3, maxSize: 3 }
            },
            members: [
                { id: 'CALCIFIED_CRUSADER', weight: 60, modifiers: { levelOffset: { chance: 1, min: 2, max: 3 }, traits: [{ id: 'tough', chance: 0.5 }] } },
                { id: 'MIRAGEWRIGHT', weight: 40, modifiers: { levelOffset: { chance: 1, min: 1, max: 2 } } }
            ]
        }]
    },

    // ==========================================
    // CATACOMBS (under the mysterious altar): the shackled dead, in numbers, and the spiders that nest among them. A few levels deeper than a cave.
    // ==========================================
    "catacombs_battles": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 85,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SKELETAL_WARRIOR', weight: 50, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 3 }, equipment: [{ slot: 'mainHand', items: ['spear', 'warhammer', 'glaive'], chance: 0.6 }] } },
                    { id: 'FLOATING_SKULL', weight: 35, modifiers: { levelOffset: { chance: 0.35, min: 1, max: 3 } } },
                    { id: 'ANCIENT_CULTIST', weight: 25, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "wildlife",
                weight: 15,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // The Panzerian halls (PANZERIAN_HALLS_INTERIOR): what the sealed city kept, its kennels, its engines and its smiths, and what has come down into it since
    "halls_battles": {
        type: "faction_pool",
        pools: [
            // the kennels: tigers, and the men who kept them
            {
                factionId: "kennels",
                weight: 36,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'TIGER', weight: 62, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } },
                    { id: 'BEAST_HANDLER', weight: 38, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            // the forges: slow and heavy, never many
            {
                factionId: "forge",
                weight: 26,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 2, maxSize: 3 }
                },
                members: [
                    { id: 'SLAG_FIEND', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            // the engines
            {
                factionId: "engines",
                weight: 22,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 2, maxSize: 3 }
                },
                members: [
                    { id: 'WAR_CONSTRUCT', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            // the mad who have found their way down
            {
                factionId: "shackled",
                weight: 16,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'SCORCHED_VAGRANT', weight: 60, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 3 } } },
                    { id: 'EXECUTIONER', weight: 40, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            }
        ]
    },

    // ==========================================
    // SNOWY MOUNTAINS BATTLES - DAY
    // ==========================================
    "snowy_mountains_battles_day": {
        type: "faction_pool",
        pools: [{
            factionId: "wildlife",
            weight: 28,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 1, maxSize: 3 },
                nightmare: { minSize: 2, maxSize: 4 }
            },
            members: [
                { id: 'SNOW_LEOPARD', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } },
                { id: 'ICECOIL', weight: 106, modifiers: { traits: [{ id: 'intimidating', chance: 0.25 }] } }   // as common as the Dune Maw in the desert
            ]
        }, {
            // wolves hunt in packs of their own, not beside the leopards
            factionId: "wildlife",
            weight: 12,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 1, maxSize: 3 },
                nightmare: { minSize: 2, maxSize: 4 }
            },
            members: [
                { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }
            ]
        }, {
            // bears keep to themselves: a fight with one is that bear alone, or bears together, never mixed with other beasts
            factionId: "wildlife",
            weight: 10,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 2 },
                nightmare: { minSize: 1, maxSize: 2 }
            },
            members: [
                { id: 'BEAR', weight: 100, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } }
            ]
        }, {
            // the shackled of the peaks hunt the roads: about half of the mountain's ambushes. The trappers most of all; with them the Frostbitten
            // Warrior, and from act 2 the Rime Hermit (the snow's trio, as the desert's is the Sand Stalker, Calcified Crusader and Miragewright)
            factionId: "shackled",
            weight: 50,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 1, maxSize: 3 },
                nightmare: { minSize: 2, maxSize: 4 }
            },
            members: [
                { id: 'FROZEN_TRAPPER', weight: 70, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                { id: 'FROSTBITTEN_WARRIOR', weight: 30, modifiers: { levelOffset: { chance: 0.25, min: 1, max: 2 } } },
                { id: 'RIME_HERMIT', weight: 25, minAct: 2, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
            ]
        }]
    },

    // ==========================================
    // SNOWY MOUNTAINS BATTLES - NIGHT
    // ==========================================
    "snowy_mountains_battles_night": {
        type: "faction_pool",
        pools: [{
            factionId: "cursedwildlife",
            weight: 28,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 1, maxSize: 3 },
                nightmare: { minSize: 2, maxSize: 4 }
            },
            members: [
                { id: 'SNOW_LEOPARD', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } },
                { id: 'ICECOIL', weight: 106, modifiers: { traits: [{ id: 'intimidating', chance: 0.25 }] } }   // as common as the Dune Maw in the desert
            ]
        }, {
            // wolves hunt in packs of their own, not beside the leopards
            factionId: "wildlife",
            weight: 12,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 1, maxSize: 3 },
                hard: { minSize: 2, maxSize: 4 },
                nightmare: { minSize: 2, maxSize: 5 }
            },
            members: [
                { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
            ]
        }, {
            // bears keep to themselves: a fight with one is that bear alone, or bears together, never mixed with other beasts
            factionId: "wildlife",
            weight: 10,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 2 },
                nightmare: { minSize: 1, maxSize: 2 }
            },
            members: [
                { id: 'BEAR', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
            ]
        }, {
            // the trappers work by night too, half of the mountain's ambushes
            factionId: "shackled",
            weight: 50,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 1, maxSize: 3 },
                nightmare: { minSize: 2, maxSize: 4 }
            },
            members: [
                { id: 'FROZEN_TRAPPER', weight: 50, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } },
                { id: 'RIME_HERMIT', weight: 25, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 } } },
                { id: 'FROSTBITTEN_WARRIOR', weight: 25, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 3 } } }
            ]
        }]
    },

    // ==========================================
    // BLOOD MOON NIGHTS (an act with a blood moon: every night; none has one yet, actDefinitions.js BLOOD_MOON). BiomeModel.getBattle uses a biome's `battles.tables.bloodMoon` instead of its night table.
    // The dead rise, the cursed come in greater numbers, and nothing is left alone to wander off.
    // ==========================================
    "plains_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'ANCIENT_CULTIST', weight: 100, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "cursedwildlife",
                weight: 25,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 3 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'HOLLOW_HARVESTER', weight: 50, modifiers: { levelOffset: { chance: 0.6, min: 1, max: 2 } } },
                    { id: 'LEGIONARY', weight: 40, modifiers: { levelOffset: { chance: 0.4, min: 0, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.5 }], traits: [{ id: 'iron_willed', chance: 0.25 }] } },
                    { id: 'MAGIC_ADDICT', weight: 20 },
                    { id: 'MAD_MAN', weight: 20, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    // the night watch walks under the blood moon too (35 in 165 of this pool: about 8% of the blood moon's foes, as on any plains night)
                    { id: 'WATCHMAN', weight: 35 }
                ]
            }
        ]
    },

    "desert_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            {
                factionId: "cursedwildlife",
                weight: 30,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 3 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'DUNE_MAW', weight: 60, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } },
                    { id: 'THUNDER_LOCUST', weight: 40, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shifting_sands",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 3 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'SAND_STALKER', weight: 40, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } },
                    { id: 'MIRAGEWRIGHT', weight: 30, modifiers: { levelOffset: { chance: 0.6, min: 1, max: 2 } } },
                    { id: 'CALCIFIED_CRUSADER', weight: 30, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 3 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 35,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'ANCIENT_CULTIST', weight: 25, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 } } },
                    { id: 'SCORCHED_VAGRANT', weight: 30 }
                ]
            }
        ]
    },

    "snowy_mountains_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            {
                factionId: "cursedwildlife",
                weight: 28,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'SNOW_LEOPARD', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } },
                { id: 'ICECOIL', weight: 106, modifiers: { traits: [{ id: 'intimidating', chance: 0.25 }] } }   // as common as the Dune Maw in the desert
                ]
            },
            {
                // wolves hunt in packs of their own, not beside the leopards
                factionId: "wildlife",
                weight: 12,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                // bears keep to themselves: a fight with one is that bear alone, or bears together, never mixed with other beasts
                factionId: "wildlife",
                weight: 10,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 1 },
                    hard: { minSize: 1, maxSize: 2 },
                    nightmare: { minSize: 1, maxSize: 2 }
                },
                members: [
                    { id: 'BEAR', weight: 100, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            {
                factionId: "shackled",
                weight: 50,   // half the ambushes are the shackled, as in the day and night tables
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 2 },
                    hard: { minSize: 2, maxSize: 3 },
                    nightmare: { minSize: 2, maxSize: 4 }
                },
                members: [
                    { id: 'FROZEN_TRAPPER', weight: 40, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } },
                    { id: 'RIME_HERMIT', weight: 30, modifiers: { levelOffset: { chance: 0.6, min: 1, max: 2 } } },
                    { id: 'FROSTBITTEN_WARRIOR', weight: 30, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 3 } } }
                ]
            }
        ]
    },

    // ==========================================
    // ENCOUNTER BATTLES (Triggered via Events)
    // ==========================================
    "madman_pack": {
        type: "faction_pool",
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 2, maxSize: 2 },
                normal: { minSize: 3, maxSize: 3 },
                hard: { minSize: 4, maxSize: 4 },
                nightmare: { minSize: 5, maxSize: 6 }
            },
            members: [{ id: 'MAD_MAN', weight: 100 }, { id: 'MAGIC_ADDICT', weight: 100 }, { id: 'ROTTER', weight: 100 }]
        }]
    },

    // Used by peculiar_scarecrow: a failed sneak past the scarecrow wakes the harvesters in the grass around it (one or more).
    "scarecrow_harvesters": {
        type: "faction_pool",
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 1, maxSize: 3 },
                hard: { minSize: 2, maxSize: 3 },
                nightmare: { minSize: 3, maxSize: 4 }
            },
            members: [{ id: 'HOLLOW_HARVESTER', weight: 100, modifiers: { levelOffset: { chance: 0.3, min: 1, max: 2 } } }]
        }]
    },

    // Used by cave_in: a dig that breaks into a spider's nest. Only spiders, and more of them than a roaming pack (three to five on Normal).
    "spider_nest": {
        type: "faction_pool",
        pools: [{
            factionId: "wildlife",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 2, maxSize: 3 },
                normal: { minSize: 3, maxSize: 5 },
                hard: { minSize: 4, maxSize: 6 },
                nightmare: { minSize: 5, maxSize: 7 }
            },
            members: [{ id: 'CAVE_SPIDER', weight: 100, modifiers: { levelOffset: { chance: 0.2, min: 1, max: 2 } } }]
        }]
    },

    // Used by aftermath_encounter: the "fallen" Alterian soldiers rise and attack.
    "alterian_warriors": {
        type: "faction_pool",
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 2, maxSize: 3 },
                hard: { minSize: 3, maxSize: 4 },
                nightmare: { minSize: 4, maxSize: 5 }
            },
            members: [
                {
                    id: 'LEGIONARY',
                    weight: 50,
                    modifiers: {
                        levelOffset: { chance: 0.3, min: -1, max: 2 },
                        equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.5 }],
                        traits: [{ id: 'iron_willed', chance: 0.15 }]
                    }
                },
                {
                    id: 'WATCHMAN',
                    weight: 50,
                    modifiers: {
                        levelOffset: { chance: 0.25, min: 1, max: 2 }   // no weapon swap: a Watchman always carries its crossbow
                    }
                }
            ]
        }]
    },

    "wolf_pack": {
        type: "faction_pool",
        pools: [{
            factionId: "wildlife",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 2, maxSize: 3 },
                normal: { minSize: 3, maxSize: 3 },
                hard: { minSize: 4, maxSize: 5 },
                nightmare: { minSize: 5, maxSize: 7 }
            },
            members: [{ id: 'WOLF', weight: 100 }]
        }]
    },

    "rabid_dog": {
        type: "faction_pool",
        pools: [{
            factionId: "wildlife",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 2 },
                nightmare: { minSize: 2, maxSize: 3 }
            },
            members: [{ id: 'DOG', weight: 100, modifiers: { levelOffset: { chance: 1, min: 1, max: 2 } } }]
        }]
    },

    // Used by treasure_chest: a botched unlocking spell tears a shackled spirit out of the dark. Always a few levels above the area.
    "shackled_spirit": {
        type: "faction_pool",
        pools: [{
            factionId: "supernatural",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 2 },
                nightmare: { minSize: 2, maxSize: 2 }
            },
            members: [{ id: 'SHACKLED_SPIRIT', weight: 100, modifiers: { levelOffset: { chance: 1, min: 2, max: 4 } } }]
        }]
    },

    "biome_ambush": {
        type: "faction_pool",
        pools: [
            {
                factionId: "shackled",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 2, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 2 },
                    hard: { minSize: 3, maxSize: 3 },
                    nightmare: { minSize: 4, maxSize: 5 }
                },
                members: [
                    { id: 'MAD_MAN', weight: 60 },
                    { id: 'ROTTER', weight: 40 }
                ]
            },
            {
                factionId: "wildlife",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 2, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 2 },
                    hard: { minSize: 3, maxSize: 3 },
                    nightmare: { minSize: 4, maxSize: 5 }
                },
                members: [
                    { id: 'WOLF', weight: 100 }
                ]
            }
        ]
    },
    // Used by old_gravestone: what is dug out of a grave and does not want to be. A few skeletons, mostly warriors, an odd floating skull.
    "grave_skeletons": {
        type: "faction_pool",
        pools: [{
            factionId: "supernatural",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 2 },
                hard: { minSize: 2, maxSize: 3 },
                nightmare: { minSize: 3, maxSize: 4 }
            },
            members: [
                { id: 'SKELETAL_WARRIOR', weight: 70 },
                { id: 'FLOATING_SKULL', weight: 30 }
            ]
        }]
    },
    "altar_skeletons": {
        type: "faction_pool",
        pools: [{
            factionId: "supernatural",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 2 },
                normal: { minSize: 2, maxSize: 3 },
                hard: { minSize: 3, maxSize: 4 },
                nightmare: { minSize: 4, maxSize: 5 }
            },
            members: [
                { id: 'SKELETAL_WARRIOR', weight: 40 },
                { id: 'FLOATING_SKULL', weight: 20 },
                { id: 'ANCIENT_CULTIST', weight: 20 },
                { id: 'SKELETAL_WARRIOR', weight: 20, modifiers: { levelOffset: { chance: 1, min: 1, max: 2 } } }
            ]
        }]
    },

    // Used by mysterious_altar: the boss fight that starts when a fallen meteorite is set on the altar. Darius the Groveler alone.
    "darius_boss": {
        type: "faction_pool",
        fixedSize: true,   // one Darius, whatever the party (no party scaling)
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 1 },
                nightmare: { minSize: 1, maxSize: 1 }
            },
            members: [{ id: 'DARIUS_THE_GROVELER', weight: 100 }]
        }]
    },

    // Used by catacomb_vault_door: the two guards of a catacomb vault, who wake one time in three when its door is unlocked.
    "vault_guardians": {
        type: "faction_pool",
        fixedSize: true,
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 2, maxSize: 2 },
                normal: { minSize: 2, maxSize: 2 },
                hard: { minSize: 2, maxSize: 2 },
                nightmare: { minSize: 2, maxSize: 3 }
            },
            members: [{ id: 'SKELETAL_WARRIOR', weight: 100, modifiers: { levelOffset: { chance: 0.5, min: 1, max: 2 }, equipment: [{ slot: 'mainHand', items: ['spear', 'warhammer', 'glaive'], chance: 0.6 }] } }]
        }]
    },

    // Used by infernus_sentinel: the boss of the catacombs, the living statue that guards the doorway to Infernus, alone in its dark round hall.
    "infernus_sentinel_boss": {
        type: "faction_pool",
        fixedSize: true,   // one Sentinel, whatever the party
        pools: [{
            factionId: "shackled",
            weight: 100,
            difficultySettings: {
                easy: { minSize: 1, maxSize: 1 },
                normal: { minSize: 1, maxSize: 1 },
                hard: { minSize: 1, maxSize: 1 },
                nightmare: { minSize: 1, maxSize: 1 }
            },
            members: [{ id: 'INFERNUS_SENTINEL', weight: 100 }]
        }]
    },
    /* THE CASTLE GROUNDS: the wards and courtyards of the ruined castles (biome CASTLE_GROUNDS). Two kinds of foe haunt them: what is left of the
       garrison (legionaries, the watch, the executioner at his block) and the townsfolk the curse took (madmen, magic addicts, rotters, and the
       abductor who drags the living away). By night the garrison thins and the abductors come out; under the blood moon the executioners walk. */
    // ==========================================
    // CASTLE GROUNDS BATTLES - DAY
    // ==========================================
    "castle_grounds_battles_day": {
        type: "faction_pool",
        pools: [
            // the garrison, still at its posts
            {
                factionId: "shackled",
                weight: 55,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'LEGIONARY', weight: 40, modifiers: { levelOffset: { chance: 0.3, min: 0, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.4 }], traits: [{ id: 'iron_willed', chance: 0.2 }] } },
                    { id: 'WATCHMAN', weight: 35 },
                    { id: 'EXECUTIONER', weight: 12, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            // the cursed townsfolk
            {
                factionId: "shackled",
                weight: 45,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'MAD_MAN', weight: 35, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'MAGIC_ADDICT', weight: 30 },
                    { id: 'ROTTER', weight: 25 },
                    { id: 'ABDUCTOR', weight: 10 }
                ]
            }
        ]
    },

    // ==========================================
    // CASTLE GROUNDS BATTLES - NIGHT
    // ==========================================
    "castle_grounds_battles_night": {
        type: "faction_pool",
        pools: [
            // the night watch
            {
                factionId: "shackled",
                weight: 40,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'LEGIONARY', weight: 30, modifiers: { levelOffset: { chance: 0.3, min: 0, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.4 }], traits: [{ id: 'iron_willed', chance: 0.2 }] } },
                    { id: 'WATCHMAN', weight: 40 },
                    { id: 'EXECUTIONER', weight: 15, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            // the townsfolk, and the abductors at their work
            {
                factionId: "shackled",
                weight: 60,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 1 },
                    normal: { minSize: 1, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 2, maxSize: 5 }
                },
                members: [
                    { id: 'MAD_MAN', weight: 25, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'MAGIC_ADDICT', weight: 20 },
                    { id: 'ROTTER', weight: 35 },
                    { id: 'ABDUCTOR', weight: 30 }
                ]
            }
        ]
    },

    // ==========================================
    // CASTLE GROUNDS BATTLES - BLOOD MOON
    // ==========================================
    "castle_grounds_battles_blood_moon": {
        type: "faction_pool",
        pools: [
            // the executioners walk
            {
                factionId: "shackled",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'LEGIONARY', weight: 30, modifiers: { levelOffset: { chance: 0.3, min: 0, max: 2 }, equipment: [{ slot: 'mainHand', items: ['warhammer', 'spear'], chance: 0.4 }], traits: [{ id: 'iron_willed', chance: 0.2 }] } },
                    { id: 'WATCHMAN', weight: 30 },
                    { id: 'EXECUTIONER', weight: 30, modifiers: { levelOffset: { chance: 0.4, min: 1, max: 2 } } }
                ]
            },
            // the townsfolk, maddened
            {
                factionId: "shackled",
                weight: 50,
                difficultySettings: {
                    easy: { minSize: 1, maxSize: 2 },
                    normal: { minSize: 2, maxSize: 3 },
                    hard: { minSize: 2, maxSize: 4 },
                    nightmare: { minSize: 3, maxSize: 5 }
                },
                members: [
                    { id: 'MAD_MAN', weight: 20, modifiers: { equipment: [{ slot: 'mainHand', items: ['dagger'], chance: 0.7 }] } },
                    { id: 'MAGIC_ADDICT', weight: 20 },
                    { id: 'ROTTER', weight: 30 },
                    { id: 'ABDUCTOR', weight: 35 }
                ]
            }
        ]
    },
};
