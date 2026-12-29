export const tracksInTheSnow = {
    id: "tracks_in_the_snow",
    title: "Tracks In The Snow",
    imageSheet: "encounter_tracks_in_the_snow",
    initialStage: "discovery",
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    tone: "frost",
    ambience: "snowWind",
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
                    customActionText: "You move on.",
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
            text: "Something approaches your position!",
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
                    customActionText: "You move on.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        tracks_lost_again: {
            displayText: "Lost The Trail",
            image: { col: 0, row: 0 },
            text: "You wander in the snow looking for more tracks.",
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
                    customActionText: "You let the deer graze and return to the road.",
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
            text: "You close the distance unseen and bring the deer down in a single, clean strike.",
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
            text: "A branch cracks under your foot. The deer's head snaps up and it bounds off through the snow, gone in a heartbeat.",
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
                    customActionText: "You move on.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        nothing_noteworthy: {
            displayText: "Nothing Found",
            image: { col: 1, row: 0 },
            text: "You don't see anything noteworthy.",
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
                    customActionText: "You move on.",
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
            decisions: [
                {
                    text: "Signal the Snow Leopard to follow.",
                    customActionText: "You give the Snow Leopard a gentle pat, signaling it to follow.",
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
            text: "You end the Snow Leopard's suffering quickly. Its pelt is still in good condition.",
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
            effect: "blood",
            sfx: "arrowHit",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 0 },
            bgm: "plainsBattleBgm",
            text: "An arrow flies out of nowhere and hits the Snow Leopard. The Snow Leopard breathes its last breath, leaving your party alone with a pack of frozen trappers!",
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
            effect: "jolt",
            sfx: "snowLeopardCry",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 1 },
            bgm: "plainsBattleBgm",
            text: "The Snow Leopard stands to its feet and growls at you!",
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
            effect: "shake",
            sfx: "snowLeopardCry",
            ambience: "none",
            ambienceFade: 0.4,
            image: { col: 3, row: 2 },
            bgm: "plainsBattleBgm",
            text: "An ambush of Snow Leopards surrounds you!",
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
            decisions: [
                {
                    text: "Attack!",
                    customActionText: "You attack!",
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
            text: "You escape the predator!",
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
            effect: "shake",
            sfx: "poachersNightmareCry",
            ambience: "none",
            ambienceFade: 0.4,
            image: { sheet: "panzerkamferPortrait", col: 0, row: 0, size: 192 },
            bgm: "apexPredatorBgm",
            text: "The predator cuts off your escape!",
            decisions: [
                {
                    text: "Fight for your life!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["PANZERKAMFER"], bgm: "apexPredatorBgm" } }] }]
                }
            ]
        }
    }
};
