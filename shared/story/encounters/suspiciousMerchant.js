export const suspiciousMerchant = {
    id: "suspicious_merchant",
    title: "The Suspicious Merchant",
    imageSheet: "encounter_suspicious_merchant",
    initialStage: "discovery",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        man: { met: true, sprite: "shadyMerchantSprite", at: [2, 0] },
        sack: { prop: "SACKS", at: ["man", 0, 1], out: true },
        mad1: { sprite: "madmanSprite", at: [6, -2], out: true },
        mad2: { sprite: "madmanSprite", at: [6, 3], out: true }
    },
    stages: {
        // one screen: his pitch, and every choice (trading first: no more than a click to his wares)
        discovery: {
            displayText: "A Twitching Figure",
            image: { col: 0, row: 0 },
            text: "\"Psst! You, with the eyes! The shiny things whisper to me! They want you to have them! Hee hee!\"",
            scene: { hold: 0.8 },
            play: [[0, "man", "look", "away"], [0.1, "man", "shake", 0.8], [1, "man", "look", "hero"], [1, "man", "mark", "!"], [1.1, "man", "sfx", "shadyMerchantCry", 0.8], [1.6, "man", "hop"]],
            decisions: [
                {
                    text: "Trade with him.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    type: "open_shop",
                    shopId: "black_market_shop",
                    shopName: "Suspicious Merchant",
                    // what is on his cloak grows with the acts: 6 things in act 1, 8, 10, then 12 in act 4, and better each time (items/actStock.js)
                    actStock: "suspicious_merchant",
                    wares: []
                },
                {
                    text: "[INT] Inspect his goods for fakes.",
                    type: "skill_check",
                    attribute: "intelligence",
                    threshold: 13,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_merchant_int" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "call_out_fakes" } }] }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_merchant_int" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "distracted_buyer" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[STR] Intimidate him into handing over his stash.",
                    corruption: 3,   // magic used or a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 15,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_merchant_str" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "merchant_flees" } }] }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_merchant_str" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "merchant_attacks" } }
                            ]
                        }
                    ]
                },
                // the Amputators (story/covenants.js): a sworn surgeon has only to show the saw. Easier than the plain threat, and it empties the
                // whole stash, but it is still a roll (the mad see things that are not there, and sometimes they see nothing at all)
                {
                    text: "[AMP] Let him see the saw-mark of the Amputators.",
                    corruption: 3,   // a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 11,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_merchant_amp" },
                        { type: "in_covenant", covenant: "amputators" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "fears_the_saw" } }] }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_merchant_amp" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "merchant_attacks" } }
                            ]
                        }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Walk away.",
                    outcomes: [
                        { weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }
                    ]
                }
            ]
        },

        call_out_fakes: {
            displayText: "Caught Red-Handed",
            tone: "gold",
            image: { col: 0, row: 1 },
            text: "\"Lies! The stones are just sleeping! Hush! Take the loud coins and leave us be!\"",
            scene: { hold: 0.6 },
            play: [[0, "man", "mark", "anger"], [0, "man", "shake", 1.4], [0.6, "man", "sfx", "coinsJingle", 0.6]],
            decisions: [
                {
                    text: "Take the bribe.",
                    corruption: 3,   // magic used or a cruel act: corruption goes up
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_CURRENCY", payload: { amount: 50 } },
                                { type: "DESTROY_OBJECT" },   // he takes the quiet and is gone: the bribe cannot be collected twice
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                },
                {
                    // --- NEW: Refusing the bribe triggers the ambush! ---
                    text: "Refuse the bribe.",
                    corruption: -2,   // a kind act: corruption goes down
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // We can route them right to the merchant_attacks stage 
                                // so they get the cool flavor text of him calling his friends!
                                { type: "ADVANCE_STAGE", payload: { stageId: "merchant_attacks" } }
                            ]
                        }
                    ]
                }
            ]
        },

        distracted_buyer: {
            displayText: "Sleight of Hand",
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "walk", "man"], [0.6, "man", "shake", 1], [0.8, "man", "mark", "note"], [1.8, "man", "hop"], [1.9, "man", "sfx", "coinsJingle", 0.4], [2.4, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "Check your pockets!",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_CURRENCY", payload: { amount: -25, stealItemOnShortfall: true } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "merchant_escaped" } }
                            ]
                        }
                    ]
                }
            ]
        },

        merchant_escaped: {
            displayText: "He's Gone!",
            image: { col: 3, row: 1 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "man", "sfx", "smokeSfx", 0.9], [0, "man", "glow", "160, 160, 170", 1], [0.1, "man", "gone"], [0.8, "man", "sfx", "shadyMerchantCry", 0.4], [1, "hero", "look", "LEFT"], [1.4, "hero", "look", "RIGHT"], [1.6, "hero", "mark", "anger"]],
            decisions: [
                {
                    text: "Curse your luck.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "DESTROY_OBJECT" },   // the thief has vanished: so has the figure standing in the world
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        merchant_flees: {
            displayText: "Cowardly Retreat",
            image: { col: 2, row: 0 },
            text: "\"The big ones! The scary ones! They eat the magic!\"",
            scene: { hold: 1, auto: true },
            play: [[0, "hero", "hop"], [0.2, "man", "mark", "!"], [0.3, "man", "hop"], [0.4, "man", "sfx", "shadyMerchantCry", 1], ["+0", "sack", "show", "man"], ["+0.1", "man", "run", "off"], ["+1.2", "hero", "walk", "sack"]],
            decisions: [
                {
                    text: "Loot the abandoned sack.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 2 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        // the Amputators' threat, made good: he knows the saw-men, and gives up everything
        fears_the_saw: {
            displayText: "The Saw-Men",
            image: { col: 2, row: 0 },
            text: "\"The cutters! The saw-men! No cutting, no cutting! Take it, take it all!\"",
            scene: { hold: 1, auto: true },
            play: [[0.2, "man", "mark", "!"], [0.3, "man", "shake", 1.5], [0.4, "man", "sfx", "shadyMerchantCry", 1], ["+0", "sack", "show", "man"], ["+0.1", "man", "run", "off"], ["+1.2", "hero", "walk", "sack"]],
            decisions: [
                {
                    text: "Take the sack.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 3 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        merchant_attacks: {
            displayText: "A Deadly Mistake",
            tone: "blood",
            image: { col: 3, row: 0 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0, "man", "mark", "..."], [1.2, "man", "sfx", "unsheathSwordSfx", 0.8], [1.3, "man", "mark", "anger"], [1.6, "mad1", "sfx", "madmanCry", 0.8], [1.6, "mad1", "come", [7, -2], "hero"], [1.9, "mad2", "come", [7, 3], "hero"], [2.1, "hero", "mark", "!"], [2.4, "man", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "DESTROY_OBJECT" },   // the fight is the end of him on the map
                                { 
                                    type: "START_BATTLE", 
                                    payload: { 
                                        // The spawn table handles the random reinforcements
                                        tableId: "madman_pack", 
                                        // The hardcoded array guarantees the merchant is leading them
                                        enemies: ["SHADY_MERCHANT"] 
                                    } 
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    }
};