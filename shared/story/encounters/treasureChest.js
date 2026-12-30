/* A locked chest. The key always works; each other way in is open at only some chests (offerChance: 20% each, rolled once for each chest and
   remembered, so a chest you leave and come back to offers the same choices). A failed attempt never sends the party back to a shorter list:
   it ends the visit (or springs a trap), and the next visit offers every choice again. A key found nearby opens the chest there and then. */
export const treasureChest = {
    id: "treasure_chest",
    title: "Treasure Chest",
    imageSheet: "encounter_treasure_chest",
    initialStage: "discovery",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        chest: { met: true },
        key: { prop: "SMALL_ROCKS_1", at: [1, 2], out: true },
        mad1: { sprite: "madmanSprite", at: [6, -2], out: true },
        mad2: { sprite: "madmanSprite", at: [6, 3], out: true },
        spirit: { sprite: "shackledSpiritSprite", at: ["chest", 1, 0], out: true }
    },
    stages: {
        discovery: {
            displayText: "A Locked Chest",
            image: { col: 0, row: 0 },
            text: "Your party spots a locked chest ahead. It looks sturdy, but might contain valuable loot inside.",
            scene: { hold: 0.6 },
            play: [[0, "party", "look", "chest"]],
            decisions: [
                {
                    text: "[Small Iron Key] Unlock the chest with the small iron key.",
                    conditions: [
                        { type: "has_item", itemId: "small_iron_key", qty: 1 },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "small_iron_key", qty: 1 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "opened_chest" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[STR] Pry the chest open by force.",
                    offerChance: 0.2,   // not every chest can be opened this way (rolled once per chest, see EncounterController._isOffered)
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 12,
                    conditions: [
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { 
                            weight: 100, 
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "opened_chest" } }
                            ] 
                        }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "ambush" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "wont_budge" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "chest_explosion" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "poison_mist" } }] }
                    ]
                },
                {
                    text: "[DEX] Pick the lock.",
                    offerChance: 0.2,   // not every chest can be opened this way (rolled once per chest, see EncounterController._isOffered)
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    conditions: [
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { 
                            weight: 100, 
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "opened_chest" } }
                            ] 
                        }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "ambush" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "jammed_lock" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "chest_explosion" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "poison_mist" } }] }
                    ]
                },
                {
                    text: "[INT] Unlock with a spell.",
                    offerChance: 0.2,   // not every chest can be opened this way (rolled once per chest, see EncounterController._isOffered)
                    corruption: 2,   // magic used or a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "intelligence",
                    threshold: 12,
                    conditions: [
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { 
                            weight: 100, 
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "opened_chest" } }
                            ] 
                        }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "ambush" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "spell_fail" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "summon_evil" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "chest_explosion" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "poison_mist" } }] }
                    ]
                },
                {
                    text: "[ATN] Search the area for a hidden key.",
                    offerChance: 0.2,   // not every chest can be opened this way (rolled once per chest, see EncounterController._isOffered)
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 12,
                    conditions: [
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "found_key" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "ambush" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "no_key" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "chest_explosion" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "poison_mist" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave the chest behind.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        found_key: {
            displayText: "A Lucky Find",
            tone: "gold",
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "walk", [0, 2]], [0.9, "hero", "look", "DOWN"], [1.2, "hero", "sfx", "pickupSound", 0.8], [1.2, "hero", "glow", "255, 214, 130", 1.2], [1.2, "hero", "mark", "!"], [2, "hero", "walk", "chest"]],
            decisions: [
                {
                    text: "Unlock the chest with it.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "opened_chest" } }
                            ]
                        }
                    ]
                }
            ]
        },
        opened_chest: {
            displayText: "Treasure Secured",
            tone: "gold",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "hero", "walk", "chest"], [0.4, "chest", "sfx", "lockClick", 0.8], [0.8, "chest", "sfx", "chestOpen", 1], [0.9, "chest", "become", "WOODEN_CHEST_OPEN"], [0.9, "chest", "glow", "255, 214, 130", 1.6]],
            decisions: [
                {
                    text: "Gather the loot and depart.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 2, exclude: "low_tier" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        wont_budge: {
            displayText: "A Stubborn Chest",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "chest"], [0.4, "chest", "sfx", "chestCreak", 1], [0.4, "hero", "shake", 1.2], [1.8, "hero", "mark", "..."]],
            decisions: [{ text: "Leave it for now.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        },
        jammed_lock: {
            displayText: "Jammed Mechanism",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "walk", "chest"], [0.4, "hero", "shake", 0.6], [1, "chest", "sfx", "lockClick", 1], [1, "camera", "jolt"], [1.4, "hero", "mark", "..."]],
            decisions: [{ text: "Leave it for now.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        },
        spell_fail: {
            displayText: "Fizzled Magic",
            tone: "arcane",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 2.4, auto: true },
            play: [[0, "hero", "look", "chest"], [0.3, "chest", "glow", "120, 170, 255", 0.8], [0.4, "chest", "sfx", "shockSfx", 0.8], [1.4, "hero", "mark", "..."]],
            decisions: [{ text: "Leave it for now.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        },
        no_key: {
            displayText: "Fruitless Search",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 4, auto: true },
            play: [[0, "hero", "walk", [0, 2]], [1.4, "hero", "walk", [0, -2]], [3.2, "hero", "mark", "..."]],
            decisions: [{ text: "Give up for now.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        },
        chest_explosion: {
            displayText: "A Trap Triggered!",
            tone: "blood",
            image: { col: 3, row: 0 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "walk", "chest"], [0.4, "chest", "sfx", "lockClick", 1], [0.8, "hero", "mark", "!"], [1.1, "chest", "sfx", "chestBlast", 1], [1.1, "chest", "glow", "255, 150, 60", 1], [1.1, "chest", "gone"], [1.1, "camera", "jolt"], [1.2, "hero", "shake", 0.8], [1.2, "hero", "back", [-2, 0]]],
            decisions: [
                {
                    text: "Brace for impact!",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // party: 'all' -- in a party of players the blast catches everyone standing round the chest
                                { type: "MODIFY_VITALS", payload: { hp: -25, damageType: "fire", target: "active_character", party: "all" } },
                                { type: "APPLY_STATUS_EFFECT", payload: { effectId: "burn", charges: 3, target: "active_character", party: "all" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        poison_mist: {
            displayText: "A Toxic Trap",
            tone: "cold",
            image: { col: 2, row: 0 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "walk", "chest"], [0.4, "chest", "sfx", "chestCreak", 0.8], [0.8, "chest", "become", "WOODEN_CHEST_OPEN"], [0.9, "chest", "sfx", "poisonSfx", 1], [0.9, "chest", "glow", "110, 220, 90", 3], [1.1, "hero", "glow", "110, 220, 90", 3], [1.1, "hero", "shake", 1.6]],
            decisions: [
                {
                    text: "Cough and grab the loot anyway.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "APPLY_STATUS_EFFECT", payload: { effectId: "poison", charges: 3, target: "active_character", party: "all" } },   // the cloud reaches everyone
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 2, exclude: "low_tier" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        ambush: {
            displayText: "Ambush!",
            tone: "blood",
            image: { sheet: "encounter_bonfire", col: 0, row: 1 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "hero", "mark", "!"], [0.1, "mad1", "sfx", "ambushColdBreath", 1], [0.6, "mad1", "come", [7, -2], "hero"], [0.8, "mad2", "come", [7, 3], "hero"], [1.2, "mad1", "sfx", "madmanCry", 0.8]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "madman_pack" } }] }]
                }
            ]
        },
        summon_evil: {
            displayText: "A Dark Presence",
            tone: "blood",
            image: { col: 2, row: 1 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0.2, "chest", "glow", "170, 40, 60", 2.4], [0.3, "chest", "sfx", "spiteCastSfx", 1], [0.4, "camera", "jolt"], [0.8, "spirit", "show"], [0.8, "spirit", "glow", "150, 30, 60", 2], [1.2, "hero", "mark", "!"], [1.8, "spirit", "run", "hero"]],
            decisions: [
                {
                    text: "Prepare for combat!",
                    outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "shackled_spirit" } },{ type: "DESTROY_OBJECT" }, // And added here for the other 50% roll
                ] }]
                }
            ]
        }
    }
};