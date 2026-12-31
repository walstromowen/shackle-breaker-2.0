export const tracksInTheSnow = {
    id: "tracks_in_the_snow",
    title: "Tracks In The Snow",
    imageSheet: "encounter_tracks_in_the_snow",
    initialStage: "discovery",
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    tone: "frost",
    ambience: "snowWind",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        tracks: { prop: "ANIMAL_TRACKS", at: [1, 0] },
        tracks2: { prop: "ANIMAL_TRACKS", at: [3, 0], out: true },
        tracks3: { prop: "ANIMAL_TRACKS", at: [5, 1], out: true },
        blood: { picture: { sheet: "sceneBlood", col: 0, row: 0, size: 64, flat: true }, at: [6, 0], out: true },
        deer: { sprite: "deerSprite", grazes: true, at: [6, -1], out: true, frame: { w: 64, h: 64, feetPad: 1 } },
        cat: { sprite: "snowLeopardSprite", at: [6, 0], out: true, dead: true },
        cat2: { sprite: "snowLeopardSprite", at: [8, 3], out: true },
        cat3: { sprite: "snowLeopardSprite", at: [8, -3], out: true },
        trapper1: { sprite: "frozenTrapperSprite", at: [9, -2], out: true },
        trapper2: { sprite: "frozenTrapperSprite", at: [9, 0], out: true },
        trapper3: { sprite: "frozenTrapperSprite", at: [9, 2], out: true },
        tiger: { picture: { sheet: "sceneTiger", col: 0, row: 0, size: 96 }, at: [7, 0], out: true }
    },
    stages: {
        // ==========================================
        // 1. TRACKS IN THE SNOW (first set of tracks)
        // ==========================================
        discovery: {
            displayText: "Tracks In The Snow",
            sfx: "snowSteps",
            sfxVolume: 0.6,
            image: { col: 0, row: 0 },
            text: "You notice tracks in the snow.",
            scene: { hold: 1 },
            play: [[0.2, "hero", "mark", "?"], [0.6, "hero", "look", "tracks"]],
            decisions: [
                {
                    text: "[ATN] Follow the tracks.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 12,
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "tracks_continue" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "crimson_snow" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "deer_on_the_road" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "something_approaches" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "tracks_lost" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        // Retry stage: the old "retry" result. No flag is set, so the player may keep searching
        // (each failure still risks the ambush above).
        tracks_lost: {
            displayText: "Lost The Trail",
            image: { col: 0, row: 0 },
            text: "You wander in the snow looking for more tracks.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", [2, 2]], [1.4, "hero", "look", "LEFT"], [2, "hero", "look", "RIGHT"], [2.4, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "Look again.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "discovery" } }] }]
                }
            ]
        },

        // Shared by all three tracking stages. NOTE: START_BATTLE has no "stage after the battle"
        // option, so the fight ends the encounter. Every battle in this file removes the tracks object first,
        // so the trail is gone once a fight starts.
        something_approaches: {
            displayText: "Ambush!",
            tone: "blood",
            effect: "jolt",
            sfx: "heartbeat",
            image: { col: 3, row: 0 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "hero", "mark", "!"], [0.3, "trapper2", "come", [10, 0], "hero"], [0.5, "trapper1", "come", [10, -3], "hero"], [0.8, "hero", "look", "trapper2"], [0.9, "trapper2", "sfx", "frozenTrapperCry", 0.7], [1, "party", "walk", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    // Always frozen trappers (1-4, equally weighted). The tracks vanish as the fight starts.
                    outcomes: [
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] }
                    ]
                }
            ]
        },

        // ==========================================
        // 2. MORE TRACKS
        // ==========================================
        tracks_continue: {
            displayText: "Tracks In The Snow",
            sfx: "snowSteps",
            sfxVolume: 0.6,
            image: { col: 0, row: 0 },
            text: "You see more tracks ahead.",
            scene: { hold: 1.8 },
            play: [[0, "tracks2", "show"], [0.2, "hero", "walk", "tracks2"], [1, "tracks3", "show"], [1.4, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "[ATN] Follow the tracks.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 12,
                    successOutcomes: [
                        { weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "crimson_snow" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "deer_on_the_road" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "something_approaches" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "tracks_lost_again" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        tracks_lost_again: {
            displayText: "Lost The Trail",
            image: { col: 0, row: 0 },
            text: "You wander in the snow looking for more tracks.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", [4, 3]], [1.4, "hero", "look", "LEFT"], [2, "hero", "look", "RIGHT"], [2.4, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "Look again.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "tracks_continue" } }] }]
                }
            ]
        },

        // ==========================================
        // 2b. DEER ALONG THE ROAD (alternate result of following the tracks)
        // ==========================================
        deer_on_the_road: {
            displayText: "A Deer Along The Road",
            image: { col: 1, row: 1 },
            text: "The tracks lead you off the road to a lone deer grazing in the snow. It hasn't noticed you yet.",
            scene: { hold: 2 },
            play: [[0, "tracks2", "show"], [0, "deer", "show"], [0.1, "deer", "look", "away"], [0.3, "hero", "walk", [2, 0]], [1.2, "camera", "on", "all"], [1.6, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "[DEX] Stalk and hunt the deer.",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "failed_deer_hunt" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "deer_hunted" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_deer_hunt" } }, { type: "ADVANCE_STAGE", payload: { stageId: "deer_escapes" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave the deer in peace.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        deer_hunted: {
            displayText: "A Clean Kill",
            tone: "gold",
            effect: "jolt",
            sfx: "quickStabSfx",
            image: { col: 2, row: 1 },
            text: "",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", "deer"], [1.6, "hero", "hop"], [1.7, "hero", "sfx", "quickStabSfx", 0.9], [1.8, "deer", "fall"]],
            decisions: [
                {
                    text: "Take the hide.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // No raw meat / venison item exists yet; swap in one here when it does. Never the common materials (fur, bone): a cured hide
                                { type: "GIVE_ITEM", payload: { items: [{ id: "leather", qty: 2 }] } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        deer_escapes: {
            displayText: "It Bolts!",
            effect: "jolt",
            sfx: "hoofbeats",
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", [3, 0]], [0.6, "hero", "sfx", "twigSnap", 0.8], [0.8, "deer", "mark", "!"], [0.8, "deer", "look", "hero"], [1.1, "deer", "run", "off"]],
            decisions: [
                {
                    text: "Return to the road.",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        // ==========================================
        // 3. CRIMSON SNOW
        // ==========================================
        crimson_snow: {
            displayText: "Crimson Snow",
            tone: "blood",
            sfx: "heartbeat",
            sfxVolume: 0.6,
            image: { col: 1, row: 0 },
            text: "You see crimson red snow ahead.",
            scene: { hold: 2 },
            play: [[0, "blood", "show"], [0.2, "hero", "walk", [3, 0]], [0.4, "camera", "on", "blood"], [1.4, "hero", "mark", "!"]],
            decisions: [
                {
                    // The old check listed ["attunement", "panzerian"]; the new system takes a single attribute.
                    text: "[ATN] Investigate.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 12,
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "wounded_leopard" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "apex_predator" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "something_approaches" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "nothing_noteworthy" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        nothing_noteworthy: {
            displayText: "Nothing Found",
            image: { col: 1, row: 0 },
            text: "You don't see anything noteworthy.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", "blood"], [1.6, "hero", "look", "UP"], [2.1, "hero", "look", "DOWN"], [2.5, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "Look again.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "crimson_snow" } }] }]
                }
            ]
        },

        // ==========================================
        // 4. WOUNDED SNOW LEOPARD
        // ==========================================
        wounded_leopard: {
            displayText: "Wounded Snow Leopard",
            sfx: "snowLeopardCry",
            sfxVolume: 0.5,
            image: { col: 2, row: 0 },
            text: "You see a snow leopard lying in the snow ahead. It appears to be injured.",
            scene: { hold: 2.2 },
            play: [[0, "cat", "show"], [0.1, "blood", "show"], [0.3, "hero", "walk", [4, 0]], [0.6, "cat", "sfx", "snowLeopardCry", 0.5], [0.8, "camera", "on", "cat"], [1.6, "cat", "shake", 0.8]],
            decisions: [
                {
                    text: "[Healing Herb] Tend the Snow Leopard's wounds.",
                    corruption: -3,   // a kind act: corruption goes down
                    type: "skill_check",
                    attribute: "none",
                    threshold: 5,
                    conditions: [
                        { type: "has_item", itemId: "healing_herb", qty: 1 },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_nuzzle" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_trappers" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "MODIFY_CORRUPTION", payload: { amount: -2, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_wild" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_pack_ambush" } }
                            ]
                        }
                    ]
                },
                {
                    text: "[Mending Tide] [ATN] Let the water find the wound, from where you stand.",
                    corruption: -3,   // a kind act: corruption goes down
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 5,
                    conditions: [
                        { type: "has_ability", abilityId: "mending_tide" },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    successOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_nuzzle" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        {
                            weight: 1,
                            results: [
                                { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_trappers" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "MODIFY_CORRUPTION", payload: { amount: -2, target: "active_character" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_wild" } }
                            ]
                        },
                        {
                            weight: 1,
                            results: [
                                { type: "ADVANCE_STAGE", payload: { stageId: "leopard_pack_ambush" } }
                            ]
                        }
                    ]
                },
                {
                    text: "Put the wounded animal to rest.",
                    type: "skill_check",
                    attribute: "none",
                    threshold: 12,
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "leopard_put_to_rest" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "leopard_trappers" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "leopard_wild" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "leopard_pack_ambush" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        leopard_nuzzle: {
            displayText: "A New Friend",
            tone: "gold",
            sfx: "snowLeopardCry",
            sfxVolume: 0.5,
            image: { col: 2, row: 0 },
            text: "The Snow Leopard nuzzles you.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", "cat"], [0.6, "cat", "glow", "150, 230, 170", 1.6], [1.4, "cat", "rise"], [2.2, "cat", "look", "hero"], [2.3, "cat", "walk", "hero"], [2.6, "cat", "mark", "heart"]],
            decisions: [
                {
                    text: "Signal the Snow Leopard to follow.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "RECRUIT_CHARACTER", payload: { entityId: "SNOW_LEOPARD" } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        leopard_put_to_rest: {
            displayText: "A Merciful End",
            effect: "jolt",
            sfx: "quickStabSfx",
            image: { col: 2, row: 1 },
            text: "",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", "cat"], [1.2, "hero", "sfx", "quickStabSfx", 0.7], [1.4, "cat", "shake", 0.5], [2.4, "hero", "look", "DOWN"]],
            decisions: [
                {
                    text: "Take the pelts.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                // The old reward was 3 Pelts; an encounter never hands out the common materials (fur), so good leather instead.
                                { type: "GIVE_ITEM", payload: { items: [{ id: "leather", qty: 2 }] } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        // --- Shared failure stages for the healing herb and put-to-rest checks ---
        // (forced fights: no has_tag gate, so a non-humanoid active character can never be soft-locked)
        leopard_trappers: {
            displayText: "Trappers Attack!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 0 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0, "hero", "walk", "cat"], [0.8, "trapper2", "come", [9, 0], [8, 0]], [0.9, "trapper2", "shoot", "cat"], [1.3, "cat", "sfx", "arrowHit", 0.9], [1.3, "cat", "shake", 0.5], [1.5, "hero", "mark", "!"], [1.6, "trapper1", "come", [9, -3], "hero"], [1.8, "trapper3", "come", [9, 3], "hero"], [1.8, "trapper2", "sfx", "frozenTrapperCry", 0.7], [2, "trapper2", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapon!",
                    // The old ambush rolled 1-4 hostiles; kept as four equally weighted outcomes.
                    outcomes: [
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER", "FROZEN_TRAPPER"] } }] }
                    ]
                }
            ]
        },

        leopard_wild: {
            displayText: "The Snow Leopard Rises",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 1 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "walk", "cat"], [0.8, "cat", "rise"], [1.4, "cat", "look", "hero"], [1.5, "cat", "mark", "anger"], [1.6, "cat", "sfx", "snowLeopardCry", 0.9], [1.8, "hero", "back", [2, 0]]],
            decisions: [
                {
                    text: "Defend yourself!",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "DESTROY_OBJECT" },
                                { type: "START_BATTLE", payload: { enemies: [{ id: "SNOW_LEOPARD", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] }] } }
                            ]
                        }
                    ]
                }
            ]
        },

        // The old ambush rolled 1-4 extra Snow Leopards; that is kept as four equally weighted outcomes.
        leopard_pack_ambush: {
            displayText: "Ambush!",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 2 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "walk", "cat"], [0.8, "cat", "rise"], [1, "cat2", "sfx", "snowLeopardCry", 0.9], [1.1, "cat2", "come", [9, 3], "hero"], [1.4, "cat3", "come", [9, -3], "hero"], [1.6, "hero", "mark", "!"], [1.8, "hero", "look", "cat2"]],
            decisions: [
                {
                    text: "Fight for your life!",
                    outcomes: [
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: [{ id: "SNOW_LEOPARD", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] }, "SNOW_LEOPARD"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: [{ id: "SNOW_LEOPARD", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] }, "SNOW_LEOPARD", "SNOW_LEOPARD"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: [{ id: "SNOW_LEOPARD", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] }, "SNOW_LEOPARD", "SNOW_LEOPARD", "SNOW_LEOPARD"] } }] },
                        { weight: 1, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: [{ id: "SNOW_LEOPARD", startingHpPercent: 0.5, statusEffects: [{ id: "bleed", duration: 3, power: 5 }] }, "SNOW_LEOPARD", "SNOW_LEOPARD", "SNOW_LEOPARD", "SNOW_LEOPARD"] } }] }
                    ]
                }
            ]
        },

        // ==========================================
        // 5. APEX PREDATOR
        // ==========================================
        apex_predator: {
            displayText: "Apex Predator",
            tone: "blood",
            effect: "shake",
            sfx: "poachersNightmareCry",
            ambience: "none",
            ambienceFade: 0.4,
            image: { sheet: "panzerkamferPortrait", col: 0, row: 0, size: 192 },
            bgm: "apexPredatorBgm", // old track: "Escape Route"; register this key in main.js
            text: "(An unnatural beast growls...)",
            scene: { hold: 2 },
            play: [[0, "blood", "show"], [0.2, "camera", "on", "blood"], [0.8, "tiger", "show"], [1, "camera", "jolt"], [1, "tiger", "mark", "anger"], [1.2, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Attack!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["PANZERKAMFER"], bgm: "apexPredatorBgm" } }] }]
                },
                {
                    // The old check listed ["strength", "dexterity"]; the new system takes a single attribute.
                    text: "[DEX] Run!",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 15,
                    successOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "predator_escape" } }] }
                    ],
                    failureOutcomes: [
                        { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "predator_cut_off" } }] }
                    ]
                }
            ]
        },

        predator_escape: {
            displayText: "A Narrow Escape",
            sfx: "snowSteps",
            image: { sheet: "panzerkamferPortrait", col: 0, row: 0, size: 192 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "camera", "on", "hero"], [0, "hero", "run", [-8, 2]], [0.1, "party", "run", [-8, 2]], [0.5, "tiger", "walk", [3, 0]], [2.2, "tiger", "gone"]],
            decisions: [
                {
                    text: "Keep moving.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        predator_cut_off: {
            displayText: "Cut Off!",
            tone: "blood",
            sfx: "poachersNightmareCry",
            ambience: "none",
            ambienceFade: 0.4,
            image: { sheet: "panzerkamferPortrait", col: 0, row: 0, size: 192 },
            bgm: "apexPredatorBgm",
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "run", [-3, 2]], [0.4, "tiger", "gone"], [1.1, "tiger", "come", [-6, 3], [-5, 2]], [1.4, "camera", "jolt"], [1.4, "hero", "look", "tiger"], [1.5, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Fight for your life!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["PANZERKAMFER"], bgm: "apexPredatorBgm" } }] }]
                }
            ]
        }
    }
};
