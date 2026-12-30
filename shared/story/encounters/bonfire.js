export const bonfire = {
    id: "bonfire",
    title: "Bonfire",
    imageSheet: "encounter_bonfire",
    initialStage: "discovery",
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    ambience: "fireCrackle",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        fire: { met: true },
        mad1: { sprite: "madmanSprite", at: [5, -2], out: true },
        mad2: { sprite: "madmanSprite", at: [4, 3], out: true },
        mad3: { sprite: "madmanSprite", at: [-3, 2], out: true },
        wolf1: { sprite: "wolfSprite", at: [5, -2], out: true },
        wolf2: { sprite: "wolfSprite", at: [4, 3], out: true },
        wolf3: { sprite: "wolfSprite", at: [-3, 2], out: true },
        found: { prop: "SACKS", at: ["fire", 0, 1], out: true }
    },
    stages: {
        discovery: {
            displayText: "Bonfire",
            image: { col: 0, row: 0 },
            text: "Your party comes upon a bonfire. Its embers appear to still be burning.",
            scene: { hold: 0.6 },
            play: [[0, "party", "look", "fire"]],
            decisions: [
                {
                    text: "Set up camp and rest.",
                    type: "skill_check",
                    attribute: null,
                    threshold: 5,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_bonfire_rest" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "MODIFY_VITALS", payload: { hp: 50, target: "entire_party", isPercentageOfMax: true } },   // half of everyone's max HP
                                { type: "MODIFY_VITALS", payload: { stamina: 50, insight: 50, target: "entire_party", isPercentageOfCurrent: true } },
                                { type: "ADVANCE_TIME", payload: { hours: 12 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "rest_success_loot" } }
                            ]
                        },
                        {
                            weight: 2,
                            results: [
                                { type: "MODIFY_VITALS", payload: { hp: 50, target: "entire_party", isPercentageOfMax: true } },   // half of everyone's max HP
                                { type: "MODIFY_VITALS", payload: { stamina: 50, insight: 50, target: "entire_party", isPercentageOfCurrent: true } },
                                { type: "ADVANCE_TIME", payload: { hours: 12 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "rest_success_normal" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_bonfire_rest" } }, { type: "ADVANCE_STAGE", payload: { stageId: "ambush_madman" } }] },
                        { weight: 1, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_bonfire_rest" } }, { type: "MODIFY_VITALS", payload: { hp: -40, isPercentage: true } }, { type: "ADVANCE_STAGE", payload: { stageId: "ambush_unseen" } }] },
                        { weight: 1, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_bonfire_rest" } }, { type: "ADVANCE_STAGE", payload: { stageId: "ambush_wolves" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Keep moving.",
                    outcomes: [{ weight: 1, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        rest_success_loot: {
            displayText: "Rest",
            tone: "gold",
            image: { col: 0, row: 2 },
            text: "",
            scene: { hold: 5.6, auto: true },
            play: [[0, "hero", "walk", "fire"], [0.2, "party", "walk", "fire"], [0.8, "hero", "sfx", "restSfx", 0.7], [1, "screen", "dark", 1.2], [2.4, "fire", "become", "CAMPFIRE_OUT"], [2.4, "found", "show"], [2.8, "screen", "light", 1.2], [4, "hero", "look", "found"], [4.1, "hero", "mark", "?"], [4.6, "hero", "walk", "found"]],
            decisions: [
                {
                    text: "Dig up the half-buried object.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [


                        {
                            weight: 1,
                            results: [
                                { type: "DESTROY_OBJECT" },
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "plains", rolls: 1 } },
                                // Added custom text for the dynamically generated rewards screen
                                { type: "END_ENCOUNTER", payload: { 
                                    titleText: "Unearthed Loot", 
                                    buttonText: "Leave the camp behind." 
                                } }
                            ]
                        }
                    ]
                }
            ]
        },
        rest_success_normal: {
            displayText: "Rest",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 4.4, auto: true },
            play: [[0, "hero", "walk", "fire"], [0.2, "party", "walk", "fire"], [0.8, "hero", "sfx", "restSfx", 0.7], [1, "screen", "dark", 1.2], [2.4, "fire", "become", "CAMPFIRE_OUT"], [2.8, "screen", "light", 1.2]],
            decisions: [
                {
                    text: "Pack up camp and continue.",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        ambush_madman: {
            displayText: "Ambush!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 4.6, auto: true },
            play: [[0, "hero", "walk", "fire"], [0.2, "party", "walk", "fire"], [0.8, "hero", "sfx", "restSfx", 0.7], [1, "screen", "dark", 1.2], [2.6, "mad1", "sfx", "madmanCry", 1], [2.7, "hero", "mark", "!"], [2.8, "screen", "light", 0.5], [2.9, "mad1", "come", [6, -3], "hero"], [3.1, "mad2", "come", [5, 4], "hero"], [3.3, "mad3", "come", [-5, 3], "hero"]],
            bgm: "plainsBattleBgm",
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 1, results: [{ type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        ambush_unseen: {
            displayText: "Ambush!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 4.6, auto: true },
            play: [[0, "hero", "walk", "fire"], [0.2, "party", "walk", "fire"], [0.8, "hero", "sfx", "restSfx", 0.7], [1, "screen", "dark", 1.2], [2.6, "hero", "sfx", "rockThud", 1], [2.6, "camera", "jolt"], [2.6, "hero", "shake", 0.8], [2.7, "screen", "light", 0.5], [2.9, "mad1", "sfx", "madmanCry", 0.8], [2.9, "mad1", "come", [6, -3], "hero"], [3.1, "mad2", "come", [5, 4], "hero"], [3.3, "mad3", "come", [-5, 3], "hero"]],
            bgm: "plainsBattleBgm",
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 1, results: [{ type: "START_BATTLE", payload: { tableId: "madman_pack", enemies: ["MAD_MAN"] } }] }]
                }
            ]
        },
        ambush_wolves: {
            displayText: "Ambush!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 4.6, auto: true },
            play: [[0, "hero", "walk", "fire"], [0.2, "party", "walk", "fire"], [0.8, "hero", "sfx", "restSfx", 0.7], [1, "screen", "dark", 1.2], [2.6, "wolf1", "sfx", "wolfCry", 1], [2.7, "hero", "mark", "!"], [2.8, "screen", "light", 0.5], [2.9, "wolf1", "come", [6, -3], "hero"], [3.1, "wolf2", "come", [5, 4], "hero"], [3.3, "wolf3", "come", [-5, 3], "hero"]],
            bgm: "plainsBattleBgm",
            decisions: [
                {
                    text: "Draw your weapon!",
                    conditions: [{ type: "has_tag", tag: "HUMANOID" }],
                    outcomes: [{ weight: 1, results: [{ type: "START_BATTLE", payload: { tableId: "wolf_pack", enemies: ["WOLF"] } }] }]
                }
            ]
        }
    }
};