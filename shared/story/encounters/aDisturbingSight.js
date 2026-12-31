export const aDisturbingSight = {
    id: "a_disturbing_sight",
    title: "A Disturbing Sight",
    imageSheet: "encounter_a_disturbing_sight",
    initialStage: "discovery",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        man: { met: true },
        pack1: { sprite: "madmanSprite", at: [6, -3], out: true },
        pack2: { sprite: "madmanSprite", at: [6, 3], out: true },
        wolf1: { sprite: "wolfSprite", at: [7, -3], out: true },
        wolf2: { sprite: "wolfSprite", at: [7, -2], out: true },
        sack: { prop: "SACKS", at: ["man", 0, 1], out: true }
    },
    stages: {
        discovery: {
            displayText: "A Disturbing Sight",
            image: { col: 2, row: 1 },
            bgm: "aDisturbingSightBgm",
            text: "A hunched figure is clawing at the ground ahead, muttering to himself. Drawing nearer, you see what he is digging at, and your stomach turns.",
            scene: { hold: 1.6 },
            play: [[0, "man", "look", "away"], [0.3, "man", "sfx", "rotterCry", 0.5], [0.4, "man", "shake", 1], [1.7, "man", "shake", 0.7]],
            decisions: [
                {
                    text: "Charge the stranger.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    image: { col: 1, row: 0 }, 
                    bgm: "plainsBattleBgm",    
                    outcomes: [
                        { weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }
                    ]
                },
                {
                    text: "[DEX] Take the stranger out quietly.",
                    corruption: 2,   // magic used or a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_disturbing_dex" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "a_quiet_end" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_dex" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "startled_prey" } }
                        ] },
                        { weight: 1, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_dex" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "a_howl_in_the_dark" } }
                        ] }
                    ]
                },
                {
                    text: "[STR] Overpower him.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 12,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_disturbing_str" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "a_lucky_strike" } }] },
                        { weight: 3, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "enraged_lunatic" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 2, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_str" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "spotted" } }
                        ] },
                        { weight: 2, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_str" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "unnoticed_blunder" } }
                        ] },
                        { weight: 1, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_str" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "unintended_targets" } }
                        ] }
                    ]
                },
                {
                    text: "[ALT] Call out calmly to the stranger.",
                    type: "skill_check",
                    attribute: "alterian",   // (no attribute of that name: a plain roll. The choice is an Alterian's alone: the origin's tag below)
                    threshold: 12,
                    conditions: [
                        { type: "has_tag", tag: "LANG_ALTERIAN" },   // the Alterian origin (characterCreator ORIGINS)
                        { type: "context_flag_not_set", flagId: "failed_disturbing_alt" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "a_moment_of_clarity" } }] },
                        { weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "speaking_to_the_voices" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 100, results: [
                            { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_alt" } },
                            { type: "ADVANCE_STAGE", payload: { stageId: "descent_into_madness" } }
                        ] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Quietly back away.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        a_quiet_end: {
            displayText: "A Quiet End",
            tone: "blood",
            image: { col: 2, row: 2 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "man"], [0.5, "hero", "hop"], [0.6, "hero", "sfx", "quickStabSfx", 0.9], [0.7, "man", "fall"], [2, "hero", "look", "man"]],
            decisions: [
                {
                    text: "Search the body for valuables.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // ADDED: Report the out-of-combat kill to the quest system!
                                { type: "RECORD_KILL", payload: { enemyId: "MAD_MAN", amount: 1 } },
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "plains", rolls: 1 } },
                                { type: "DESTROY_OBJECT" },   // the madman is gone from the map
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        startled_prey: {
            displayText: "Ambushed!",
            tone: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "The stranger is startled by your clumsy approach. He shrieks and draws his weapon! \"Hee hee! Found you! Magic say open you up!\"",
            scene: { hold: 1.8, auto: true },
            play: [[0, "hero", "sfx", "twigSnap", 0.7], [0.4, "man", "look", "hero"], [0.4, "man", "mark", "!"], [0.6, "man", "sfx", "madmanCry", 0.6], ["+0", "man", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        a_howl_in_the_dark: {
            displayText: "Ambushed!",
            tone: "blood",
            effect: "blood",
            image: { col: 2, row: 0 },
            bgm: "plainsBattleBgm",
            text: "You plunge a dagger into the side of the stranger, leaving him bleeding profusely! He survives the blow and sends a howl into the air, alerting others nearby! \"Alone? Hahaha! Never alone! Magic always listening!\"",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", "man"], [0.4, "hero", "hop"], [0.5, "hero", "sfx", "quickStabSfx", 0.9], [0.6, "man", "shake", 1.2], [0.8, "man", "look", "hero"], [1, "man", "mark", "anger"], [1, "man", "sfx", "madmanCry", 0.7], ["+0", "pack1", "come", [8, -3], "hero"], ["+0.3", "pack2", "come", [8, 3], "hero"], ["+0.4", "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Brace for the ambush!",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "DESTROY_OBJECT" },
                                {
                                    type: "START_BATTLE", payload: {
                                        tableId: "madman_pack", enemies: [
                                            { id: "MAD_MAN", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] },
                                            "MAD_MAN"
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ]
        },
        a_lucky_strike: {
            displayText: "The Aftermath",
            image: { col: 1, row: 2 },
            text: "",
            scene: { hold: 3.6, auto: true },
            play: [[0, "hero", "walk", "man"], [0.7, "hero", "sfx", "punchSfx", 0.7], [0.7, "man", "look", "hero"], [0.7, "man", "shake", 1.4], [0.7, "hero", "shake", 1.4], [1.4, "hero", "sfx", "punchSfx", 0.6], [2.1, "man", "sfx", "bodyDrop", 1], [2.1, "man", "fall"], [2.1, "camera", "jolt"], [3, "hero", "look", "man"]],
            decisions: [
                {
                    text: "Check his pockets.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // ADDED: Report the out-of-combat kill to the quest system!
                                { type: "RECORD_KILL", payload: { enemyId: "MAD_MAN", amount: 1 } },
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "plains", rolls: 1 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        enraged_lunatic: {
            displayText: "Combat",
            tone: "blood",
            image: { col: 2, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"No hear magic!\" \"Me hurt you now!\"",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", "man"], [0.7, "hero", "sfx", "punchSfx", 0.7], [0.7, "man", "look", "hero"], [0.7, "man", "shake", 1.4], [0.7, "hero", "shake", 1.4], [1.4, "hero", "sfx", "punchSfx", 0.6], [2.2, "man", "mark", "anger"], ["+0", "man", "sfx", "madmanCry", 1], ["+0", "man", "hop"], ["+0.2", "camera", "jolt"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: [{ id: "MAD_MAN", startingHpPercent: 0.5 }] } }] }]
                }
            ]
        },
        spotted: {
            displayText: "Combat",
            tone: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"Hahaha! Magic no like you!\" \"So me no like neither!\"",
            scene: { hold: 3.6, auto: true },
            play: [[0, "hero", "walk", "man"], [0.7, "hero", "sfx", "punchSfx", 0.7], [0.7, "man", "look", "hero"], [0.7, "man", "shake", 1.4], [0.7, "hero", "shake", 1.4], [1.4, "hero", "sfx", "punchSfx", 0.6], [2.2, "man", "hop"], [2.2, "hero", "mark", "!"], ["+0", "man", "sfx", "madmanCry", 1], ["+0", "man", "hop"], ["+0.2", "camera", "jolt"]],
            decisions: [
                {
                    text: "Fight for your life!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        unnoticed_blunder: {
            displayText: "A Disturbing Sight",
            image: { col: 0, row: 1 },
            text: "\"Eyes down, eyes down! Hee hee!\" \"No help. Magic see you anyway.\"",
            scene: { hold: 3.6, auto: true },
            play: [[0, "hero", "walk", "man"], [0.7, "hero", "sfx", "punchSfx", 0.7], [0.7, "man", "look", "hero"], [0.7, "man", "shake", 1.4], [0.7, "hero", "shake", 1.4], [1.4, "hero", "sfx", "punchSfx", 0.6], [2.2, "hero", "mark", "..."], [2.6, "man", "look", "away"], [3, "man", "shake", 1], ["+0", "man", "shake", 0.7]],
            decisions: [
                {
                    text: "Reassess the situation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "discovery" } }] }]
                }
            ]
        },
        unintended_targets: {
            displayText: "Combat",
            tone: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"Shhh! Magic tell me where we go!\"",
            scene: { hold: 4, auto: true },
            play: [[0, "hero", "walk", "man"], [0.7, "hero", "sfx", "punchSfx", 0.7], [0.7, "man", "look", "hero"], [0.7, "man", "shake", 1.4], [0.7, "hero", "shake", 1.4], [1.4, "hero", "sfx", "punchSfx", 0.6], [2.1, "wolf1", "sfx", "twigSnap", 0.8], [2.2, "man", "look", "away"], [2.2, "man", "mark", "!"], ["+0", "wolf1", "sfx", "wolfCry", 1], ["+0", "wolf1", "come", [8, -3], "hero"], ["+0.2", "wolf2", "come", [8, -2], "hero"], ["+0.2", "man", "run", "off"], ["+0.4", "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Prepare for a fierce fight!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "plains_battles_day", difficulty: "hard" } }] }]
                }
            ]
        },
        a_moment_of_clarity: {
            displayText: "A Fleeting Peace",
            tone: "gold",
            image: { col: 3, row: 0 },
            text: "\"It's really you...\"",
            scene: { hold: 1, auto: true },
            play: [[0, "man", "look", "hero"], [0.2, "man", "mark", "?"], [0.8, "man", "walk", "hero"], [1.2, "man", "sfx", "purifySfx", 0.5], ["+0.1", "sack", "show", "man"], ["+0.1", "man", "mark", "heart"], ["+0.8", "man", "run", "off"], ["+1.8", "hero", "walk", "sack"]],
            decisions: [
                {
                    text: "Accept the knapsack.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "GIVE_ITEM", payload: { items: [{ id: "wooden_club", qty: 1 }, { id: "dagger", qty: 1 }] } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        descent_into_madness: {
            displayText: "Combat",
            tone: "blood",
            image: { col: 1, row: 1 },
            bgm: "plainsBattleBgm",
            text: "The stranger stops, looks you dead in the eyes, and bursts into laughter that is far too loud. He draws a rusted blade! \"New one! Hee hee! New one hears it too, yes? The whispers?\"",
            scene: { hold: 3.2, auto: true },
            play: [[0.2, "man", "look", "hero"], [0.8, "man", "shake", 1.6], [0.8, "man", "sfx", "madmanCry", 0.6], [0.8, "man", "mark", "note"], [2.4, "man", "sfx", "unsheathSwordSfx", 0.6], ["+0", "man", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        speaking_to_the_voices: {
            displayText: "An Odd Reply",
            tone: "arcane",
            image: { col: 0, row: 0 },
            text: "\"Magic tell me things! Hee Hee!\" \"Tell me what magic say!\"",
            scene: { hold: 0.5 },
            play: [[0, "man", "look", "hero"], [0.2, "man", "mark", "?"], [0.4, "man", "sfx", "whispers", 0.6], [1.2, "man", "hop"]],
            decisions: [
                {
                    text: "[STR] Shout at the stranger to run away.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 5,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_disturbing_shout" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "fleeing_shadows" } }] }],
                    failureOutcomes: [
                        {
                            weight: 100, results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_shout" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "a_new_friend" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[ATN] Manipulate him into giving items.",
                    corruption: 3,   // magic used or a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 10,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_disturbing_manip" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "pleased_the_magic" } }] }],
                    failureOutcomes: [
                        {
                            weight: 100, results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_manip" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "rejected_by_the_magic" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[STR] Command him to bow.",
                    corruption: 2,   // magic used or a cruel act: corruption goes up
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 15,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_disturbing_bow" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "a_new_servant" } }] }],
                    failureOutcomes: [
                        {
                            weight: 100, results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_disturbing_bow" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "shattered_illusions" } }
                            ]
                        }
                    ]
                }
            ]
        },
        fleeing_shadows: {
            displayText: "The Aftermath",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "hop"], [0, "hero", "mark", "anger"], [0.3, "man", "hop"], [0.3, "man", "mark", "!"], [0.4, "man", "sfx", "madmanCry", 0.5], [0.8, "sack", "show", "man"], [0.9, "man", "run", "off"], [2, "hero", "walk", "sack"]],
            decisions: [
                {
                    text: "Take the abandoned knapsack.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "GIVE_ITEM", payload: { items: [{ id: "wooden_club", qty: 1 }, { id: "dagger", qty: 1 }] } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        a_new_friend: {
            displayText: "Combat",
            tone: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"Freak? .. Friend!\" \"Magic know many freak friend! You be freak friend too!\"",
            scene: { hold: 1, auto: true },
            play: [[0, "man", "mark", "?"], [1.4, "man", "mark", "heart"], [1.6, "man", "shake", 1], ["+0", "man", "sfx", "madmanCry", 1], ["+0.1", "man", "run", "hero"], ["+0.5", "man", "hop"], ["+0.6", "camera", "jolt"]],
            decisions: [
                {
                    text: "Draw your weapons!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        pleased_the_magic: {
            displayText: "The Aftermath",
            tone: "arcane",
            image: { col: 1, row: 1 },
            text: "\"Magic like you! So me like you!\" \"Hahahaha! Me give these now!\"",
            scene: { hold: 1, auto: true },
            play: [[0.2, "man", "hop"], [0.7, "man", "hop"], [0.8, "man", "mark", "heart"], ["+0.1", "sack", "show", "man"], ["+0.5", "man", "run", "off"], ["+1.4", "hero", "walk", "sack"]],
            decisions: [
                {
                    text: "Accept the bizarre offerings.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "plains", rolls: 1 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        rejected_by_the_magic: {
            displayText: "Combat",
            tone: "blood",
            effect: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"Hahaha! Magic no like you!\" \"So me no like neither!\"",
            scene: { hold: 1, auto: true },
            play: [[0.2, "man", "shake", 1], [1.4, "man", "mark", "anger"], ["+0", "man", "sfx", "madmanCry", 1], ["+0.1", "man", "run", "hero"]],
            decisions: [
                {
                    text: "Prepare for battle!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        a_new_servant: {
            displayText: "The Aftermath",
            tone: "gold",
            image: { col: 0, row: 2 },
            text: "\"No no!\" \"No hurt! Me help magic!\" \"Me help!\"",
            scene: { hold: 1, auto: true },
            play: [[0, "hero", "mark", "anger"], [0.3, "man", "kneel"], [0.5, "man", "shake", 2], ["+0.3", "man", "rise"], ["+0.7", "man", "walk", "hero"]],
            decisions: [
                {
                    text: "Command the weeping man to follow.",
                    corruption: 2,   // magic used or a cruel act: corruption goes up
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_VITALS", payload: { insight: 5 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "RECRUIT_CHARACTER", payload: { entityId: "MAD_MAN" } },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        shattered_illusions: {
            displayText: "Combat",
            tone: "blood",
            effect: "blood",
            image: { col: 0, row: 2 },
            bgm: "plainsBattleBgm",
            text: "\"No hear magic!\" \"Me hurt you now!\"",
            scene: { hold: 1, auto: true },
            play: [[0, "man", "mark", "..."], [1.6, "man", "mark", "anger"], ["+0", "man", "sfx", "madmanCry", 1], ["+0.1", "man", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_VITALS", payload: { insight: 5 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }
                            ]
                        }
                    ]
                }
            ]
        },
    }
};

/* A madman who sees you coming (MADMAN_NPC approached from the front or the sides: overworldController.seesPlayer). Come at one from behind for
   A Disturbing Sight and the chances a sneak gives; this one has seen you, and there is nothing left but the fight, its music already playing. */
export const madmanSpotsYou = {
    id: "madman_spots_you",
    title: "A Disturbing Sight",
    imageSheet: "encounter_a_disturbing_sight",
    initialStage: "spotted",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true } },
    stages: {
        spotted: {
            displayText: "Seen",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "\"Hee hee! Found you! Magic say open you up!\"",
            scene: { hold: 0.8, auto: true },
            play: [[0, "man", "look", "hero"], [0, "man", "mark", "!"], [0.2, "man", "sfx", "madmanCry", 0.7], [0.5, "hero", "look", "man"], [0.6, "man", "hop"], ["+0", "man", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon.",
                    outcomes: [{ weight: 100, results: [
                        { type: "DESTROY_OBJECT" },
                        { type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"], bgm: "plainsBattleBgm" } }
                    ] }]
                }
            ]
        }
    }
};
