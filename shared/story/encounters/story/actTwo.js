/* A Dark Truth: the end of act I. It plays straight after Darius the Groveler is defeated (the START_BATTLE of the altar's last Darius stage carries
 * `afterVictory: { encounterId: "act_two" }`, see SceneManager), and its last choice grants the milestone 'darius_slain': act II begins. It hands
 * in Darius's step (shackled8) and gives the next at once: the hooded man, gone ahead to the sands (shackled_sands).
 *
 * Where the curse is hinted at, never explained. The altar's last light shows Darius's life: the king's young adviser kneeling at the fallen stone
 * night after night, losing small things he does not notice, until only the kneeling was left. His last words (truth) are all the telling there is:
 * it was never the stone, it was what he gave it, and it counts. Then the player's shackles are warm. What that means is left to the player and to the
 * screens (corruption, shown from act 2 on: characters/corruptionSystem.js); far above, the voices laugh.
 * From then on the world is in act 2 (story/actDefinitions.js): the spawn tables hold their act 2 entries and enemies are stronger. No blood moon
 * (it waits for a later act: actDefinitions.js BLOOD_MOON).
 *
 * Voiced (shared/story/voiceLines.js): the narrator, and Darius's own words (long_dark in the vision, truth as he dies).
 * Pictures are borrowed from the altar's sheet; the stage fields are explained at the top of story/encounters/story/prologue.js.
 */
import { toStage, next } from '../stageKit.js';

export const actTwo = {
    id: "act_two",
    title: "A Dark Truth",
    // the party that beat Darius sees it together, led by the fight's leader (SceneManager BATTLE_ENDED, multiplayerSocial.awaitAfterFight); every
    // player in it is granted their act 2 and next step. One who missed it (an old save) sees it alone later, on the map (ActSystem.owesDarkTruth).
    personal: false,
    initialStage: "silence",
    tone: "blood",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        altar: { find: ["MYSTERIOUS_ALTAR_AWAKENED", "MYSTERIOUS_ALTAR_QUEST", "MYSTERIOUS_ALTAR"], prop: "MYSTERIOUS_ALTAR", wide: 3, at: [4, -1] },
        body: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, at: { before: "altar", by: 1 }, dead: true },
        young: { sprite: "dariusYoungSprite", at: { before: "altar", by: 1 }, out: true, facing: "UP" },
        king: { sprite: "kingSprite", at: { before: "altar", by: 1, side: 1 }, out: true },
        old: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, at: { before: "altar", by: 1 }, out: true, facing: "UP" }
    },
    stages: {
        silence: {
            displayText: "Silence",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },   // Darius slumped over the altar
            bgm: "none",
            ambience: "none",
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "camera", "on", "body"], [0, "hero", "look", "body"], [0.4, "body", "sfx", "heartbeat", 0.9]],
            decisions: next("last_light")
        },
        last_light: {
            displayText: "The Last Light",
            image: { sheet: "encounter_mysterious_altar", col: 0, row: 1 },
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0, "altar", "glow", "150, 190, 255", 80], [0.1, "altar", "sfx", "glowSwell", 1], [0.3, "hero", "look", "altar"], [0.8, "screen", "dark", 1.6, 0.5], [1, "body", "gone"], [1, "altar", "sfx", "whispers", 0.5]],
            decisions: next("the_mage")
        },
        // ---- the vision: Darius's life, one spell at a time ----
        the_mage: {
            displayText: "The King's Mage",
            image: { sheet: "encounter_mysterious_altar", col: 0, row: 1 },
            text: "\"Keep it safe until I return.\"",
            play: [[0, "young", "kneel"], [0.6, "young", "show"], [0.6, "young", "glow", "150, 190, 255", 60], [0.9, "king", "show"], [0.9, "king", "glow", "150, 190, 255", 60], [1.2, "king", "look", "young"], ["+0.4", "king", "walk", "off"]],
            decisions: next("first_winter")
        },
        first_winter: {
            displayText: "The First Winter",
            image: { sheet: "encounter_mysterious_altar", col: 1, row: 1 },   // the altar's green glow
            text: "",
            scene: { hold: 6.8, auto: true },
            play: [[0, "camera", "on", "young"], [0.2, "altar", "glow", "150, 190, 255", 1.6], [0.2, "altar", "sfx", "gemChime", 0.6], [1.8, "screen", "dark", 0.6, 0.85], [2.5, "screen", "dark", 0.6, 0.5], [2.6, "altar", "glow", "150, 190, 255", 1.6], [2.6, "altar", "sfx", "gemChime", 0.5], [3, "young", "mark", "heart"], [4.2, "screen", "dark", 0.6, 0.85], [4.9, "screen", "dark", 0.6, 0.5], [5, "altar", "glow", "150, 190, 255", 1.6], [5, "altar", "sfx", "gemChime", 0.4], [5.4, "young", "mark", "?"]],
            decisions: next("long_dark")
        },
        long_dark: {
            displayText: "The Long Dark",
            image: { sheet: "encounter_mysterious_altar", col: 2, row: 1 },   // the altar's red glow
            sfx: "whispers",
            sfxVolume: 0.6,
            text: "\"Not yet, my king, not yet. I am still here. Heh... heh.\"",
            play: [[0, "camera", "on", "young"], [0, "screen", "dark", 0.8, 0.9], [0.9, "altar", "glow", null], [0.9, "altar", "shake", 0.6], [1.1, "screen", "dark", 0.8, 0.6], [1.6, "young", "shake", 0.8]],
            decisions: next("groveler")
        },
        groveler: {
            displayText: "The Groveler",
            image: { sheet: "encounter_mysterious_altar", col: 3, row: 1 },   // Darius risen at the altar
            effect: "jolt",
            text: "",
            scene: { hold: 4.2, auto: true },
            play: [[0, "camera", "on", "old"], [0.4, "screen", "dark", 0.7, 0.92], [1.1, "young", "gone"], [1.3, "old", "show"], [1.7, "screen", "dark", 0.8, 0.5], [1.7, "old", "glow", "150, 190, 255", 3], [2.4, "old", "shake", 1.2], [2.4, "old", "sfx", "whispers", 0.6]],
            decisions: next("truth")
        },
        // ---- what it means: only what Darius says, and the iron ----
        truth: {
            displayText: "A Dark Truth",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },
            bgm: "none",
            sfx: "heartbeat",
            text: "\"It was never the stone. It was what I gave it, a little every night. Mind what you give, chained one. It always counts.\"",
            play: [[0, "old", "gone"], [0, "altar", "glow", null], [0, "body", "show"], [0, "camera", "on", "body"], [0.4, "screen", "light", 1.4], [1.4, "hero", "look", "body"]],
            decisions: next("iron")
        },
        iron: {
            displayText: "Warm Iron",
            sfx: "whispers",
            text: "Your shackles are warm. They have never been warm before. Far above, through a mile of stone, many voices begin to laugh at once.",
            scene: { hold: 3.6 },
            play: [[0, "hero", "glow", "255, 110, 50", 30], [0.2, "hero", "mark", "!"], [0.4, "hero", "shake", 1.4], [2.2, "altar", "sfx", "stoneGrind", 0.9], [2.2, "altar", "shake", 1], [3.2, "altar", "become", "CATACOMBS_STAIRS"]],
            decisions: [
                {
                    text: "Your shackles are warm. Climb toward the light.",
                    outcomes: [{
                        weight: 1,
                        results: [
                            { type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } },   // the altar gives way to the hidden staircase into the catacombs
                            { type: "GRANT_MILESTONE", payload: { id: "darius_slain" } },   // act II (story/actDefinitions.js)
                            { type: "START_QUEST", payload: { questId: "shackled_sands" } },   // the next step, at once: find him in the sands
                            { type: "COMPLETE_QUEST", payload: { questId: "shackled8", force: true } },   // Darius, handed in (its rewards)
                            { type: "END_ENCOUNTER", payload: null }
                        ]
                    }]
                }
            ]
        }
    }
};
