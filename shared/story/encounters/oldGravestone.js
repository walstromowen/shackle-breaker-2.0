/* The Old Gravestone (object OLD_GRAVESTONE, interaction { type: 'ENCOUNTER', id: 'old_gravestone' }).

   OLD_GRAVESTONE is the rare twin of TOMBSTONE: the two share one sprite (mapObjectDefinitions.js), so the player can not tell them apart by looking.
   The plain tombstone is scenery; this one can be dug up.

   Art: assets/icons/encounters/old_gravestone.png registered as `encounter_old_gravestone`, a 4 x 4 grid of 128 px cells (the cells are placeholder sketches to be painted over):
     (0,0) approach       (1,0) dig            (2,0) buried_things   (3,0) bones_rise
     (0,1) spirit_rises

   Nothing in the ground is certain, and nothing comes out of it without a roll (every roll is d20 + (attribute - 10) / 3, like every skill check).
   Only leaving is free.
   Flow:  approach      -> [STR 12] dig it up: a success mostly finds the grave goods before anything wakes, but the grave can be empty, and
                           what sleeps in it can still stir (DIG_SUCCESS); a failure makes noise and mostly wakes the dead (DIG_FAILURE).
                           [ATT 13] feel for what lies beneath and dig only where it is quiet: a success never wakes the dead, though it can still
                           find nothing (CAREFUL_DIG); a failure fills your head with noise (a quarter of your insight) and you learn nothing, or
                           the thing below notices you first (the spirit).
                           Or leave the dead in peace.
          buried_things -> take the bundle (two rolls of old_grave_loot)
          sealed_coffin -> [STR 11] pry the lid: success three rolls of loot; failure 60% skeletons, 40% a spirit. Or leave it sealed.
          bones_rise    -> fight the skeletons (spawn table grave_skeletons), or [DEX 13] scramble out: a success escapes with nothing,
                           a failure and they drag you back into the fight
          spirit_rises  -> [ATT 14] speak to it: a success lets it rest (one roll of the grave goods, less corruption); a failure, the fight.
                           Or fight it at once.
   The three graves marked on the map by his quest shackled7 (STRANGER_GRAVE, STRANGER_GRAVE_DECOY) are Old Gravestones too, with one choice in place
   of the two digs above, the same at all three: under one, his stone (his_stone: the Fallen Meteorite; the quest then sends the player back to him);
   under the others, grave goods or a skeleton.
   Whatever comes out of the ground, the grave is open: the object is destroyed on the button that hands out the loot or starts the fight. Leaving it be,
   leaving the coffin sealed, or a careful dig that only filled your head with noise keeps the stone standing for another try. */
import { toStage } from './stageKit.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
// the grave the Hooded Stranger buried his stone under (world.strangerGrave): only there, and only while his quest asks for it
const HIS_GRAVE = { type: "at_story_place", key: "strangerGrave", questActive: "shackled7", lacksMilestone: "stranger_stone_dug" };
const NOT_HIS_GRAVE = { type: "not_at_story_place", key: "strangerGrave" };
// the two other old graves marked with it (world.strangerGraveDecoys): they look and read the same, and hold grave goods or a skeleton
const A_MARKED_GRAVE = { type: "at_story_place", key: "strangerGraveDecoys", questActive: "shackled7", lacksMilestone: "stranger_stone_dug" };
const NOT_A_MARKED_GRAVE = { type: "not_at_story_place", key: "strangerGraveDecoys" };
const MARKED = "[A Marked Grave] Dig.";
const fight = (tableId) => [{
    weight: 100,
    results: [
        { type: "START_BATTLE", payload: { tableId } },
        { type: "DESTROY_OBJECT" }
    ]
}];

/* What lies under the stone. A dig that succeeds finds the goods before it wakes anything (mostly); one that fails makes noise. A careful dig
   (attunement) never wakes the dead, but the grave can still be empty. */
export const DIG_SUCCESS = { buried_things: 50, sealed_coffin: 20, empty_grave: 15, bones_rise: 10, spirit_rises: 5 };
export const DIG_FAILURE = { buried_things: 10, empty_grave: 20, bones_rise: 40, spirit_rises: 30 };
export const CAREFUL_DIG = { buried_things: 55, sealed_coffin: 25, empty_grave: 20 };
const digOutcomes = (table) => Object.entries(table).map(([stageId, weight]) => ({ weight, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }));
const END_IT = [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }];

export const oldGravestone = {
    id: "old_gravestone",
    title: "Old Gravestone",
    imageSheet: "encounter_old_gravestone",
    initialStage: "approach",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        grave: { met: true },
        bones1: { sprite: "skeletonSprite", at: ["grave", -1, 1], out: true, dead: true },
        bones2: { sprite: "skeletonSprite", at: ["grave", 0, -1], out: true, dead: true },
        bones3: { sprite: "skeletonSprite", at: ["grave", 0, 1], out: true, dead: true },
        spirit: { sprite: "shackledSpiritSprite", at: ["grave", -1, 0], out: true }
    },
    stages: {
        approach: {
            displayText: "An Old Gravestone",
            image: { col: 0, row: 0 },
            text: "A gravestone leans in the long grass, its name worn smooth by the weather. Few graves are tended any more. The earth in front of it has sunk, as though something beneath had settled, or shifted.",
            scene: { hold: 0.5 },
            play: [[0, "party", "look", "grave"]],
            decisions: [
                // the three graves marked on the map (his quest shackled7): the same choice at each, so the player can not tell them apart. Under one
                // (world.strangerGrave) his stone; the others (world.strangerGraveDecoys) hold grave goods or a skeleton, and are struck off the map
                {
                    text: MARKED,
                    conditions: [HIS_GRAVE],
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "his_stone" } }] }]
                },
                {
                    text: MARKED,
                    corruption: 2,   // a grave robbed
                    conditions: [A_MARKED_GRAVE],
                    outcomes: [
                        { weight: 60, results: [{ type: "CLEAR_STORY_PLACE", payload: { key: "strangerGraveDecoys", here: true } }, { type: "ADVANCE_STAGE", payload: { stageId: "buried_things" } }] },
                        { weight: 40, results: [{ type: "CLEAR_STORY_PLACE", payload: { key: "strangerGraveDecoys", here: true } }, { type: "ADVANCE_STAGE", payload: { stageId: "bones_rise" } }] }
                    ]
                },
                {
                    text: "[STR] Dig it up.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 12,
                    corruption: 2,   // a grave robbed: corruption goes up
                    conditions: [HUMANOID, NOT_HIS_GRAVE, NOT_A_MARKED_GRAVE],
                    successOutcomes: digOutcomes(DIG_SUCCESS),
                    failureOutcomes: digOutcomes(DIG_FAILURE)
                },
                {
                    text: "[ATT] Feel for what lies beneath, and dig only where it is quiet.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 13,
                    corruption: 2,
                    conditions: [HUMANOID, NOT_HIS_GRAVE, NOT_A_MARKED_GRAVE],
                    successOutcomes: digOutcomes(CAREFUL_DIG),
                    failureOutcomes: [
                        { weight: 50, results: [{ type: "MODIFY_VITALS", payload: { insight: -25, isPercentageOfCurrent: true, damageType: "true" } }, { type: "ADVANCE_STAGE", payload: { stageId: "listen_failed" } }] },
                        { weight: 50, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "spirit_rises" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave the dead in peace.",
                    outcomes: END_IT
                }
            ]
        },

        his_stone: {
            displayText: "The Marked Grave",
            image: { col: 1, row: 0 },
            text: "The earth gives easily, as if it had been waiting. A forearm down, your hands find a bundle wrapped in an old soldier's cloak. Inside lies a stone the size of a fist, faintly aglow, and warm as a living hand.",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [1.7, "grave", "sfx", "heartbeat", 0.7], [1.7, "grave", "glow", "255, 170, 90", 4], [2.2, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take the stone.",
                    outcomes: [{ weight: 100, results: [
                        { type: "GIVE_ITEM", payload: { itemId: "grave_meteorite", qty: 1 } },   // the quest's own stone (not a Fallen Meteorite)
                        { type: "GRANT_MILESTONE", payload: { id: "stranger_stone_dug" } },
                        { type: "CLEAR_STORY_PLACE", payload: { key: "strangerGrave" } },
                        { type: "CLEAR_STORY_PLACE", payload: { key: "strangerGraveDecoys" } },   // the other two come off the map with it
                        { type: "END_ENCOUNTER", payload: null }
                    ] }]
                }
            ]
        },

        listen_failed: {
            displayText: "Only Noise",
            image: { col: 0, row: 0 },
            text: "",
            scene: { hold: 3.8, auto: true },
            play: [[0, "hero", "kneel"], [0.4, "hero", "sfx", "whispers", 0.8], [1.4, "hero", "shake", 0.8], [2.4, "hero", "rise"], [3, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "Walk on.",
                    outcomes: END_IT
                }
            ]
        },

        buried_things: {
            displayText: "Buried With The Dead",
            image: { col: 2, row: 0 },
            text: "Beneath the stone lies a bundle wrapped in rotted oilcloth, left with the dead for reasons no one remembers. Whatever bound it here has loosened its grip.",
            scene: { hold: 2.6, auto: true },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [1.8, "hero", "sfx", "pickupSound", 0.8], [1.8, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take what was buried.",
                    corruption: 2,   // magic used or a cruel act: corruption goes up
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "old_grave_loot", rolls: 2 } },
                                { type: "DESTROY_OBJECT" },
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },

        empty_grave: {
            displayText: "Empty Earth",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [2, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "Fill it in and move on.",
                    outcomes: [{
                        weight: 100,
                        results: [
                            { type: "DESTROY_OBJECT" },
                            { type: "END_ENCOUNTER", payload: null }
                        ]
                    }]
                }
            ]
        },

        sealed_coffin: {
            displayText: "A Sealed Coffin",
            image: { col: 1, row: 0 },
            text: "Your hands strike wood: a coffin lid, nailed shut. It creaks as you press on it.",
            scene: { hold: 2.4 },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [1.8, "grave", "sfx", "chestCreak", 0.8], [2, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "[STR] Pry the lid open.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 11,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("coffin_opened"),
                    failureOutcomes: [
                        { weight: 60, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "bones_rise" } }] },
                        { weight: 40, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "spirit_rises" } }] }
                    ]
                },
                {
                    text: "Leave it sealed.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        coffin_opened: {
            displayText: "The Lid Gives",
            image: { col: 2, row: 0 },
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "hero", "shake", 0.8], [0.1, "grave", "sfx", "chestCreak", 1], [1, "grave", "sfx", "chestOpen", 0.8], [1.1, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take what lies inside.",
                    corruption: 2,
                    outcomes: [{
                        weight: 100,
                        results: [
                            { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "old_grave_loot", rolls: 3 } },
                            { type: "DESTROY_OBJECT" },
                            { type: "END_ENCOUNTER", payload: null }
                        ]
                    }]
                }
            ]
        },

        bones_rise: {
            displayText: "The Dead Rise",
            tone: "blood",
            bgm: "plainsBattleBgm",   // danger: the biome's battle music starts as the dead rise and carries into the fight
            image: { col: 3, row: 0 },
            text: "The soil heaves. Fingers of bone claw out of the grave, and what was buried here pulls itself free, and it is not alone.",
            scene: { hold: 3.2 },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [1.6, "bones1", "show"], [1.7, "bones2", "show"], [1.8, "bones3", "show"], [1.8, "bones1", "sfx", "bonesRattle", 1], [1.8, "camera", "jolt"], [2, "bones1", "rise"], [2.2, "bones2", "rise"], [2.4, "bones3", "rise"], [2.4, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Draw your weapons!",
                    conditions: [HUMANOID],
                    outcomes: fight("grave_skeletons")
                },
                {
                    text: "[DEX] Scramble out of the grave.",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 13,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("escaped_the_grave"),
                    failureOutcomes: toStage("dragged_back")
                }
            ]
        },

        escaped_the_grave: {
            displayText: "Out Of The Hole",
            image: { col: 3, row: 0 },
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "hero", "run", [-5, 0]], [0.1, "party", "run", [-6, 0]], [1, "bones1", "sfx", "bonesRattle", 0.5], [1.1, "bones1", "fall"], [1.2, "bones2", "fall"], [1.3, "bones3", "fall"], [2.4, "bones1", "gone"], [2.4, "bones2", "gone"], [2.4, "bones3", "gone"]],
            decisions: [
                {
                    text: "Keep running.",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        dragged_back: {
            displayText: "The Dead Rise",
            tone: "blood",
            bgm: "plainsBattleBgm",
            image: { col: 3, row: 0 },
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "hero", "run", ["hero", -1, 0]], [0.4, "hero", "shake", 0.8], [0.4, "camera", "jolt"], [0.4, "bones1", "sfx", "bonesRattle", 1], [0.6, "hero", "back", "grave"], [0.9, "bones1", "run", "hero"], [0.9, "bones2", "run", "hero"], [0.9, "bones3", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapons!",
                    conditions: [HUMANOID],
                    outcomes: fight("grave_skeletons")
                }
            ]
        },

        spirit_rises: {
            displayText: "A Cold Breath",
            tone: "cold",
            bgm: "plainsBattleBgm",
            image: { col: 0, row: 1 },
            text: "A cold breath rolls out of the hole, and something pale rises with it, still dragging the broken chains it died in. It turns toward you, and it has noticed you.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", "grave"], [0.3, "hero", "sfx", "stoneGrind", 0.6], [0.3, "hero", "shake", 1.2], [1.5, "grave", "become", "GRAVE_DUG"], [1.7, "spirit", "sfx", "whispers", 1], [1.8, "spirit", "show"], [1.8, "spirit", "glow", "120, 160, 210", 0], [2.6, "spirit", "look", "hero"], [2.7, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "[ATT] Speak to the spirit.",
                    type: "skill_check",
                    attribute: "attunement",
                    threshold: 14,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("spirit_at_rest"),
                    failureOutcomes: toStage("spirit_unmoved")
                },
                {
                    text: "Stand your ground!",
                    conditions: [HUMANOID],
                    outcomes: fight("shackled_spirit")
                }
            ]
        },

        spirit_at_rest: {
            displayText: "Laid To Rest",
            tone: "cold",
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0.2, "spirit", "mark", "..."], [1.4, "spirit", "sfx", "purifySfx", 0.6], [1.4, "spirit", "glow", "190, 220, 255", 2], [2.2, "spirit", "gone"]],
            decisions: [
                {
                    text: "Take the grave goods and fill it in.",
                    corruption: -2,   // a kind act: corruption goes down
                    outcomes: [{
                        weight: 100,
                        results: [
                            { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "old_grave_loot", rolls: 1 } },
                            { type: "DESTROY_OBJECT" },
                            { type: "END_ENCOUNTER", payload: null }
                        ]
                    }]
                }
            ]
        },

        spirit_unmoved: {
            displayText: "A Cold Breath",
            tone: "cold",
            bgm: "plainsBattleBgm",
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 1.8, auto: true },
            play: [[0, "spirit", "sfx", "whispers", 1], [0.3, "spirit", "shake", 0.8], [0.9, "spirit", "run", "hero"]],
            decisions: [
                {
                    text: "Stand your ground!",
                    conditions: [HUMANOID],
                    outcomes: fight("shackled_spirit")
                }
            ]
        }
    }
};
