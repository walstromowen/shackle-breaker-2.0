import { toStage, backAway } from './stageKit.js';

export const aftermath = {
    id: "aftermath",
    consumesObject: true,   // the remains at the heart of the battlefield are gone once this is over, however it ends
    title: "Aftermath",
    imageSheet: "encounter_aftermath",
    initialStage: "aftermath",
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    ambience: "battlefieldWind",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        field: { met: true },
        // everyone who lies here is a legionary or a madman
        dead1: { sprite: "legionaryPatrolSprite", at: [3, -3], dead: true, facing: "LEFT" },
        dead2: { sprite: "legionaryPatrolSprite", at: [5, 1], dead: true, facing: "DOWN" },
        dead3: { sprite: "madmanSprite", at: [2, 3], dead: true, facing: "RIGHT" },
        dead4: { sprite: "madmanSprite", at: [5, -1], dead: true, facing: "LEFT" },
        dead5: { sprite: "madmanSprite", at: [7, 2], dead: true, facing: "DOWN" },
        dead6: { sprite: "madmanSprite", at: [1, -3], dead: true, facing: "RIGHT" },
        officer: { sprite: "legionaryPatrolSprite", at: [6, -3], dead: true, facing: "RIGHT" },
        survivor: { sprite: "legionaryPatrolSprite", at: [4, 4], dead: true, facing: "LEFT" },
        mad1: { sprite: "madmanSprite", at: [8, -2], out: true },
        mad2: { sprite: "madmanSprite", at: [8, 0], out: true },
        mad3: { sprite: "madmanSprite", at: [8, 2], out: true }
    },
    stages: {
        // ==========================================
        // 1. AFTERMATH STAGE
        // ==========================================
        aftermath: {
            displayText: "The Aftermath",
            image: { col: 0, row: 0 },
            text: "Your party stumbles upon an old battlefield. The battle looks to have occurred some time ago.",
            scene: { hold: 1.2 },
            play: [[0, "camera", "on", "all"], [0.3, "party", "look", "field"]],
            decisions: [
                {
                    text: "[ATN] Loot the battlefield.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 8,    // (was 12)
                    conditions: [
                        { type: "context_flag_not_set", flagId: "looted_battlefield" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                // The find message (loot_success) comes first; the loot itself is handed out when the player takes it there
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "looted_battlefield" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "loot_success" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "looted_battlefield" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "loot_fail" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "madman_ambush" } }
                            ]
                        },
                        {
                            weight: 2,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "alterian_ambush" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[INT] Search for survivors.",
                    type: "skill_check",
                    attribute: "intelligence",
                    threshold: 9,    // (was 14)
                    conditions: [
                        { type: "context_flag_not_set", flagId: "searched_survivors" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            // Most likely result: a wounded warrior
                            weight: 2,
                            results: [
                                // FIX: success now sets the flag too, so the XP can't be farmed by repeating the search
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "searched_survivors" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "wounded_warrior" } }
                            ]
                        },
                        {
                            // Rarer result: a fallen officer. No flag and no XP here (the officer stage pays out), so the player can
                            // leave the body and search again for the wounded warrior.
                            weight: 1,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "fallen_officer" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "searched_survivors" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "search_fail" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "madman_ambush" } }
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
                    text: "Back away from the battlefield.",
                    outcomes: toStage("back_away")
                }
            ]
        },

        // --- Intermediate Feedback Stages for Aftermath ---
        back_away: backAway({ col: 0, row: 0 }, "The Aftermath"),

        loot_success: {
            displayText: "A Lucky Find",
            tone: "gold",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "dead2"], [1.6, "hero", "look", "dead2"], [2, "hero", "sfx", "pickupSound", 0.8], [2, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take what you found.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "battlefield_loot", rolls: 1 } },
                                // Removes the map object so re-entering can't farm the same loot
                                { type: "DESTROY_OBJECT" },
                                { type: "ADVANCE_STAGE", payload: { stageId: "aftermath" } }
                            ]
                        }
                    ]
                }
            ]
        },
        loot_fail: {
            displayText: "Nothing of Value",
            image: { col: 0, row: 0 },   // the battlefield (cell 2,0 of the sheet is empty)
            text: "",
            scene: { hold: 4.8, auto: true },
            play: [[0, "hero", "walk", "dead1"], [2, "hero", "walk", "dead2"], [3.8, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "Reassess the area.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "aftermath" } }] }]
                }
            ]
        },
        search_fail: {
            displayText: "No Life Signs",
            image: { col: 0, row: 0 },   // the battlefield (cell 2,0 of the sheet is empty)
            text: "",
            scene: { hold: 4.8, auto: true },
            play: [[0, "hero", "walk", "dead2"], [2, "hero", "walk", "dead3"], [3.8, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "Reassess the area.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "aftermath" } }] }]
                }
            ]
        },

        // ==========================================
        // FALLEN OFFICER STAGE
        // ==========================================
        // NOTE: the quest ID below ("alterian_sealed_orders") is a placeholder.
        // Swap it for a real quest ID once the quest is defined.
        fallen_officer: {
            displayText: "A Fallen Officer",
            image: { col: 3, row: 0 },
            text: "You spot a figure in finer armor lying apart from the rest, a Royal Guard insignia still pinned to the chest. A leather satchel is strapped across the body.",
            scene: { hold: 2 },
            play: [[0, "hero", "walk", "officer"], [0.6, "officer", "glow", "255, 214, 130", 2.2], [1.8, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "Search the officer's satchel.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [
                        {
                            // Outcome A: sealed orders -> find message first, the quest is received on the next stage
                            weight: 1,
                            results: [{ type: "ADVANCE_STAGE", payload: { stageId: "officer_orders_found" } }]
                        },
                        {
                            // Outcome B: the officer's personal gear -> find message first, the item is received on the next stage
                            weight: 1,
                            results: [{ type: "ADVANCE_STAGE", payload: { stageId: "officer_gear_found" } }]
                        }
                    ]
                },
                {
                    text: "Leave the body.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "aftermath" } }] }]
                }
            ]
        },

        // The find messages for the officer's satchel. The reward is only handed out when the player takes it here.
        officer_orders_found: {
            displayText: "Sealed Orders",
            tone: "gold",
            image: { col: 3, row: 1 },
            text: "Tucked beneath the officer's rations, you find a wax-sealed letter still bearing the Royal Guard crest.",
            scene: { hold: 1.4, auto: true },
            play: [[0, "hero", "look", "officer"], [0.4, "hero", "sfx", "pickupSound", 0.8], [0.4, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take the orders.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "START_QUEST", payload: { questId: "alterian_sealed_orders", questName: "Sealed Orders" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        officer_gear_found: {
            displayText: "The Officer's Gear",
            tone: "gold",
            image: { col: 3, row: 0 },
            text: "Wrapped in the officer's cloak, you find personal gear that survived the battle.",
            scene: { hold: 1.4, auto: true },
            play: [[0, "hero", "look", "officer"], [0.4, "hero", "sfx", "pickupSound", 0.8], [0.4, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take the gear.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "alterian_officer_loot", rolls: 1 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        // ==========================================
        // 2. WOUNDED WARRIOR STAGE
        // ==========================================
        wounded_warrior: {
            displayText: "Wounded Warrior",
            image: { col: 0, row: 1 },
            text: "You approach a wounded warrior, still breathing but bleeding badly.",
            scene: { hold: 2 },
            play: [[0, "hero", "walk", "survivor"], [0.4, "survivor", "shake", 1], [0.5, "survivor", "mark", "...", 2], [2, "survivor", "shake", 1]],
            decisions: [
                {
                    text: "[Healing Herb] Treat the warrior.",
                    corruption: -2,   // a kind act: corruption goes down (whatever he does with it)
                    type: "skill_check",
                    attribute: "none",
                    threshold: 8,
                    conditions: [
                        { type: "has_item", itemId: "healing_herb", qty: 1 },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "warrior_betrayal_ambush" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[Mending Tide] [ATN] Close his wounds.",
                    corruption: -2,   // a kind act: corruption goes down (whatever he does with it)
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 8,
                    conditions: [
                        { type: "has_ability", abilityId: "mending_tide" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "warrior_betrayal_ambush" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[STR] Rob the warrior.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 5,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "tried_robbing" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "tried_robbing" } },
                                { type: "MODIFY_CORRUPTION", payload: { amount: 5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "robbed_warrior" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_CORRUPTION", payload: { amount: 5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "alterian_ambush" } }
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
                    text: "Leave the warrior to his fate.",
                    outcomes: toStage("back_away")
                }
            ]
        },

        // FIX: the warrior dies here, so this no longer loops back to wounded_warrior
        // (which let the player treat a corpse). It returns to the battlefield hub instead;
        // searched_survivors is already set, so no second survivor can be found.
        robbed_warrior: {
            displayText: "Cold-Hearted",
            tone: "blood",
            image: { col: 2, row: 1 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "look", "survivor"], [0.3, "hero", "sfx", "pickupSound", 0.8], [0.9, "survivor", "shake", 0.8], [1, "survivor", "mark", "..."]],
            decisions: [
                {
                    text: "Take what he carried.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "battlefield_loot", rolls: 1 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "ADVANCE_STAGE", payload: { stageId: "aftermath" } }
                            ]
                        }
                    ]
                }
            ]
        },

        // ==========================================
        // 3. BATTLE SURVIVOR STAGE
        // ==========================================
        battle_survivor: {
            displayText: "Battle Survivor",
            image: { col: 1, row: 1 },
            text: "\"What do you want?\"",
            scene: { hold: 1.7 },
            play: [[0.2, "survivor", "sfx", "legionaryCry", 0.7], [0.3, "survivor", "rise"], [1.6, "survivor", "look", "hero"], [1.6, "hero", "look", "survivor"]],
            decisions: [
                {
                    text: "\"What happened?\"",
                    conditions: [{ type: "context_flag_not_set", flagId: "asked_what_happened" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "asked_what_happened" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_story" } }
                            ]
                        }
                    ]
                },
                {
                    text: "\"Who are you?\"",
                    conditions: [{ type: "context_flag_not_set", flagId: "asked_identity" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "asked_identity" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_identity" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[ALT] \"You should come with me, we are safer together.\"",
                    type: "skill_check",
                    attribute: "alterian",   // (no attribute of that name: a plain roll. The choice is an Alterian's alone: the origin's tag below)
                    threshold: 10,
                    conditions: [
                        { type: "has_tag", tag: "LANG_ALTERIAN" },   // the Alterian origin (characterCreator ORIGINS)
                        { type: "context_flag_not_set", flagId: "failed_recruit" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                // FIX: RECRUIT_ENTITY -> RECRUIT_CHARACTER (the event the other encounters use)
                                { type: "RECRUIT_CHARACTER", payload: { entityId: "LEGIONARY_COMPANION" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 2,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_recruit" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_refusal" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_recruit" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_bribe_demand" } }
                            ]
                        }
                    ]
                },
                {
                    text: "Part ways.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        // --- Dialogue Branching Stages ---
        survivor_story: {
            displayText: "A Narrow Escape",
            image: { col: 1, row: 1 },
            text: "\"A group of madmen chased me straight into this mess. It's a miracle you showed up, but don't expect any more thanks than that.\"",
            decisions: [
                {
                    text: "\"Why were they chasing you?\"",
                    conditions: [{ type: "context_flag_not_set", flagId: "asked_chased" }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "asked_chased" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_chased_reply" } }
                            ]
                        }
                    ]
                },
                {
                    text: "Return to conversation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }] }]
                }
            ]
        },

        survivor_chased_reply: {
            displayText: "No Answers",
            image: { col: 1, row: 1 },
            text: "\"How should I know? Those madmen will chase anything that moves.\" \"Speaking of which, you should get a move on if you know what is good for you.\"",
            decisions: [
                {
                    text: "Return to conversation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }] }]
                }
            ]
        },

        survivor_identity: {
            displayText: "Standard Issue",
            image: { col: 1, row: 1 },
            text: "\"Legionary, thirty first cohort. Or I was, before all this.\"",
            decisions: [
                {
                    text: "Return to conversation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }] }]
                }
            ]
        },

        survivor_refusal: {
            displayText: "Safe? Hah!",
            image: { col: 1, row: 1 },
            text: "\"Safe! Heh.\" \"You won't last long out here. I can't remember the last time I felt safe, much less so traveling with others.\"",
            scene: { hold: 0.2 },
            play: [[0, "survivor", "mark", "..."]],
            decisions: [
                {
                    text: "Return to conversation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }] }]
                }
            ]
        },

        survivor_bribe_demand: {
            displayText: "Incentive",
            image: { col: 1, row: 1 },
            text: "\"Hmm... I am not convinced...\"",
            scene: { hold: 0.2 },
            play: [[0, "survivor", "mark", "?"]],
            decisions: [
                {
                    // Needs the has_currency condition added to EncounterLogic.checkConditions
                    text: "[50 currency] \"Perhaps some incentive?\"",
                    conditions: [{ type: "has_currency", amount: 50 }],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // The payment is announced here ("Lost 50 currency!"), then the conversation moves on to survivor_bribed
                                { type: "MODIFY_CURRENCY", payload: { amount: -50 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "survivor_bribed" } }
                            ]
                        }
                    ]
                },
                {
                    text: "Return to conversation.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "battle_survivor" } }] }]
                }
            ]
        },

        // A bribe always works. The recruit is the last thing that happens, with no payment or XP message riding on the same result
        // (the same shape the other recruit stages use), so nothing can cut the recruit short.
        survivor_bribed: {
            displayText: "Coin Talks",
            tone: "gold",
            image: { col: 1, row: 1 },
            text: "\"Fine.\" \"Put like that, I suppose I can find the time. Lead on.\"",
            scene: { hold: 0.8, auto: true },
            play: [[0, "survivor", "sfx", "coinsJingle", 0.7], [0.2, "survivor", "mark", "..."], ["+0", "survivor", "walk", "hero"]],
            decisions: [
                {
                    text: "Welcome him to the party.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "RECRUIT_CHARACTER", payload: { entityId: "LEGIONARY_COMPANION" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        // ==========================================
        // COMBAT ENCOUNTERS
        // (forced-fight stages have no has_tag gate: with a gate, a non-humanoid
        //  active character would see zero buttons and be soft-locked)
        // ==========================================
        madman_ambush: {
            displayText: "Madmen Approach!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 2 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "camera", "on", "mad2"], [0.1, "mad1", "sfx", "madmanCry", 1], [0.1, "mad1", "show"], [0.1, "mad2", "show"], [0.1, "mad3", "show"], [0.9, "mad2", "hop"], [1.3, "camera", "on", "all"], [1.4, "hero", "mark", "!"], [1.5, "mad1", "run", "hero"], [1.6, "mad2", "run", "hero"], [1.7, "mad3", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "madman_pack" } }] }]
                }
            ]
        },

        alterian_ambush: {
            displayText: "The Dead Stir!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 0, row: 3 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 3.6, auto: true },
            play: [[0, "dead2", "shake", 0.8], [0.1, "dead2", "sfx", "ambushColdBreath", 1], [0.8, "dead2", "rise"], [1.2, "dead1", "rise"], [1.4, "hero", "mark", "!"], [2.4, "dead2", "look", "hero"], [2.4, "dead1", "look", "hero"], [2.6, "dead2", "run", "hero"], [2.7, "dead1", "run", "hero"]],
            decisions: [
                {
                    text: "Prepare for battle!",
                    outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "alterian_warriors" } }] }]
                }
            ]
        },

        warrior_betrayal_ambush: {
            displayText: "Betrayal!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 3 },   // the fallen rising to fight (cell 1,3 is a placeholder square)
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 4.2, auto: true },
            play: [[0, "survivor", "shake", 0.6], [0.4, "survivor", "rise"], [0.5, "hero", "shake", 0.8], [0.5, "camera", "jolt"], [1.6, "survivor", "sfx", "unsheathSwordSfx", 0.8], [1.6, "survivor", "mark", "anger"], [1.8, "hero", "back", ["hero", -1, 0]], [1.9, "dead1", "rise"], [2.1, "dead2", "rise"], [3.2, "dead1", "run", "hero"], [3.4, "dead2", "run", "hero"]],
            decisions: [
                {
                    text: "Defend yourself!",
                    outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "alterian_warriors" } }] }]
                }
            ]
        }
    }
};
