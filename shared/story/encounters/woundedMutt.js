export const woundedMutt = {
    id: "wounded_mutt",
    title: "The Wounded Mutt",
    imageSheet: "encounter_wounded_mutt",
    initialStage: "discovery",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { dog: { met: true, dead: true, facing: "LEFT" } },
    stages: {
        "discovery": {
            displayText: "A Whimper in the Brush",
            image: { col: 0, row: 0 },
            text: "You hear a faint whimper and find a scruffy dog with a nasty gash on its hind leg. It growls softly, baring its teeth.",
            scene: { hold: 1.6 },
            play: [[0.3, "dog", "sfx", "dogCry", 0.4], [0.4, "dog", "shake", 0.7], [0.5, "dog", "mark", "..."], [1.2, "party", "look", "dog"]],
            decisions: [
                {
                    text: "Approach calmly to offer help.",
                    corruption: -1,   // a kind act: corruption goes down (stopping to help)
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "offer_help" } }] }]
                },
                {
                    text: "Leave the creature to its fate.",
                    corruption: 1,   // magic used or a cruel act: corruption goes up
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "walk_away" } }] }]
                }
            ]
        },
        "offer_help": {
            displayText: "Offering Help",
            image: { col: 1, row: 0 },
            text: "Hearing your gentle tone, the dog stands up.",
            scene: { hold: 1.8 },
            play: [[0, "hero", "walk", "dog"], [0.7, "dog", "rise"], [0.8, "dog", "look", "hero"], [0.8, "dog", "sfx", "dogCry", 0.6], [0.9, "dog", "shake", 0.5], [0.9, "dog", "mark", "?"]],
            decisions: [
                {
                    text: "[Healing Herb] [ATT] Treat the wound.",
                    corruption: -3,   // a kind act: corruption goes down
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 5,
                    conditions: [{ type: "has_item", itemId: "healing_herb", qty: 1 }, { type: "context_flag_not_set", flagId: "failed_mutt_herb" }],
                    successOutcomes: [{ weight: 100, results: [{ type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "success_tame" } }] }],
                    failureOutcomes: [{ weight: 100, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_mutt_herb" } }, { type: "REMOVE_ITEM", payload: { itemId: "healing_herb", qty: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_mutt" } }] }]
                },
                {
                    text: "[Mending Tide] [ATT] Wash the wound closed.",
                    corruption: -3,   // a kind act: corruption goes down
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 5,
                    conditions: [{ type: "has_ability", abilityId: "mending_tide" }, { type: "context_flag_not_set", flagId: "failed_mutt_tide" }],
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "success_tame" } }] }],
                    failureOutcomes: [{ weight: 100, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_mutt_tide" } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_mutt" } }] }]
                },
                {
                    text: "[DEX] Clean the wound barehanded.",
                    corruption: -3,   // a kind act: corruption goes down
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 15,
                    conditions: [{ type: "context_flag_not_set", flagId: "failed_mutt_dex" }],
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "success_tame" } }] }],
                    failureOutcomes: [{ weight: 100, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_mutt_dex" } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_mutt" } }] }]
                },
                {
                    text: "Back away slowly.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "walk_away" } }] }]
                }
            ]
        },
        "startled_mutt": {
            displayText: "Combat",
            tone: "blood",
            effect: "blood",
            image: { col: 3, row: 0 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0.1, "dog", "mark", "anger"], [0.2, "dog", "sfx", "dogCry", 0.9], [0.4, "dog", "run", "hero"], [0.8, "dog", "hop"], [1, "hero", "shake", 0.6], [1, "camera", "jolt"], [1.1, "hero", "back", [-2, 0]]],
            decisions: [
                {
                    text: "Defend against the rabid mutt!",
                    outcomes: [{
                        weight: 100, results: [
                            { type: "MODIFY_VITALS", payload: { hp: -35, stamina: -15, insight: 0, damageType: "pierce", isPercentage: false, bypassDefense: false } },
                            { type: "APPLY_STATUS_EFFECT", payload: { effectId: "bleed", charges: 3, target: "active_character" } },
                            { type: "DESTROY_OBJECT" },   // the dog has gone for you: it is no longer lying by the road
                            { type: "START_BATTLE", payload: { tableId: "rabid_dog" } }
                        ]
                    }]
                }
            ]
        },
        "success_tame": {
            displayText: "A New Friend",
            tone: "gold",
            image: { col: 2, row: 0 },
            bgm: "happy_theme",
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0.2, "dog", "glow", "150, 230, 160", 1.8], [1.2, "dog", "hop"], [1.3, "dog", "mark", "heart", 2], [1.8, "dog", "hop"], [2.4, "dog", "walk", "hero"]],
            decisions: [
                {
                    text: "Signal the dog to follow.",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "RECRUIT_CHARACTER", payload: { entityId: "DOG" } }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },
        "walk_away": {
            displayText: "Left to the Wilds",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "walk", [-5, 0]], [0, "party", "walk", [-6, 1]], [0.8, "dog", "mark", "..."], [1, "dog", "sfx", "dogCry", 0.25], [1.6, "dog", "fall"]],
            decisions: [
                {
                    text: "Continue your journey.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        }
    }
};