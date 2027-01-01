/* A Dark Truth: the end of act I. It plays straight after Darius the Groveler is defeated (the START_BATTLE of the altar's last Darius stage carries
 * `afterVictory: { encounterId: "act_two" }`, see SceneManager), and its last choice grants the milestone 'darius_slain': act II begins. It hands
 * in Darius's step (shackled8) and gives the next at once: the hooded man, gone ahead to the sands (shackled_sands).
 *
 * A last light on the king's throne shows Darius's life, without a word of explanation: the king leaves his people with him; some of them laugh and cannot stop; he
 * goes to them, one after the other, and it is quiet; then he looks at the ones who were not laughing. When the light comes back they all lie still, and he is
 * pleased. He ends as the player found him. Beaten, he says his last words on his knees (truth), and falls after them (falls). Then the player's shackles are
 * warm. What that means is left to the player and to the screens (corruption, shown from act 2 on: characters/corruptionSystem.js), and all over the town the
 * mad laugh. (That magic counts what is given to it: on the last page of his ledger, dariusLedger.js.)
 * From then on the world is in act 2 (story/actDefinitions.js): the spawn tables hold their act 2 entries and enemies are stronger. No blood moon
 * (it waits for a later act: actDefinitions.js BLOOD_MOON).
 *
 * Voiced (shared/story/voiceLines.js): the narrator, and Darius's own words (long_dark in the vision, truth as he dies), the king.
 * The stage fields are explained at the top of story/encounters/story/prologue.js.
 */
import { toStage, next } from '../stageKit.js';

const FOLK = ["folk1", "folk2", "folk3", "folk4"];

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
        young: { sprite: "dariusYoungSprite", at: { before: "altar", by: 1 }, out: true, facing: "UP" },
        king: { sprite: "kingSprite", at: { before: "altar", by: 1, side: 1 }, out: true },
        old: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, find: ["DARIUS_KNEELING"], lies: "DARIUS_DEAD", at: { before: "altar", by: 1 }, facing: "UP" },   // as he was beaten, on his knees
        // his people: two who laugh, and two who do not
        folk1: { sprite: "madmanSprite", at: { before: "altar", by: 2, side: -2 }, out: true, facing: "UP" },
        folk2: { sprite: "madwomanSprite", at: { before: "altar", by: 2, side: 2 }, out: true, facing: "UP" },
        folk3: { sprite: "wagonerSprite", at: { before: "altar", by: 1, side: -3 }, out: true, facing: "UP" },
        folk4: { sprite: "crazedShopkeeperSprite", at: { before: "altar", by: 1, side: 3 }, out: true, facing: "UP" }
    },
    stages: {
        silence: {
            displayText: "Silence",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },   // beaten
            bgm: "none",
            ambience: "none",
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "camera", "on", "old"], [0, "old", "look", "hero"], [0, "hero", "look", "old"], [0.4, "old", "sfx", "heartbeat", 0.9], [0.5, "old", "shake", 1.4]],
            decisions: next("last_light")
        },
        last_light: {
            displayText: "The Last Light",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0, "altar", "glow", "150, 190, 255", 80], [0.1, "altar", "sfx", "glowSwell", 1], [0.3, "hero", "look", "altar"], [0.8, "screen", "dark", 1.6, 0.4], [1, "old", "gone"], [1, "altar", "sfx", "whispers", 0.5]],
            decisions: next("the_mage")
        },
        // ---- the vision: what the king asked of him, and what he made of it ----
        the_mage: {
            displayText: "The King's Word",
            image: { sheet: "encounter_king", col: 0, row: 0 },
            text: "\"Keep them safe until I return.\"",
            play: [...FOLK.map((who) => [0.5, who, "show"]), [0.6, "young", "show"], [0.6, "young", "glow", "150, 190, 255", 60], [0.9, "king", "show"], [0.9, "king", "glow", "150, 190, 255", 60], [1, "king", "look", "DOWN"], [1.9, "king", "look", "young"], ["+0.4", "king", "walk", "off"]],
            decisions: next("first_winter")
        },
        // two of them laugh and cannot stop. He goes to the one, and it is quiet; to the other, and it is quiet. Then he looks at those who never laughed.
        first_winter: {
            displayText: "The First Winter",
            image: { sheet: "encounter_darius_young", col: 0, row: 0 },
            text: "",
            scene: { hold: 12.6, auto: true },
            play: [[0, "king", "glow", null], [0, "king", "gone"], [0, "camera", "on", "young"], [0.2, "young", "look", "DOWN"],
                [0.4, "folk1", "look", "DOWN"], [0.4, "folk1", "shake", 2.6], [0.4, "folk1", "sfx", "madmanCry", 0.5], [0.9, "folk2", "look", "DOWN"], [0.9, "folk2", "shake", 6.4], [0.9, "folk2", "sfx", "madwomanCry", 0.35],
                [1.5, "young", "mark", "..."], [2, "young", "walk", "folk1"], [3.4, "young", "mark", "heart"], [3.6, "folk1", "fall"],
                [5.2, "young", "walk", "folk2"], [5.6, "folk2", "sfx", "madwomanCry", 0.35], [7.6, "folk2", "fall"],
                [9.4, "young", "mark", "!"], [10.2, "young", "look", "folk4"], [10.5, "folk4", "look", "young"], [10.6, "folk3", "look", "young"], [10.8, "folk4", "mark", "?"], [11.6, "screen", "dark", 0.9, 0.97]],
            decisions: next("long_dark")
        },
        long_dark: {
            displayText: "The Long Dark",
            image: { sheet: "encounter_darius_young", col: 0, row: 0 },
            sfx: "whispers",
            sfxVolume: 0.6,
            text: "\"See how quiet they are, my king. Heh... heh.\"",
            scene: { hold: 3.4 },
            play: [[0, "camera", "on", "young"], [0.1, "folk3", "fall"], [0.2, "folk4", "fall"], [0.2, "young", "walk", { before: "altar", by: 1 }], [1.8, "screen", "dark", 1.4, 0.4], [2.6, "young", "look", "UP"], ["+0.2", "young", "shake", 0.8]],
            decisions: next("groveler")
        },
        groveler: {
            displayText: "The Groveler",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },
            effect: "jolt",
            text: "",
            scene: { hold: 4.2, auto: true },
            play: [[0, "camera", "on", "old"], [0.4, "screen", "dark", 0.7, 0.92], [1.1, "young", "glow", null], [1.1, "young", "gone"], ...FOLK.map((who) => [1.1, who, "gone"]), [1.3, "old", "look", "UP"], [1.3, "old", "show"], [1.7, "screen", "dark", 0.8, 0.4], [1.7, "old", "glow", "150, 190, 255", 3], [2.4, "old", "shake", 1.2], [2.4, "old", "sfx", "whispers", 0.6]],
            decisions: next("truth")
        },
        // ---- his last words, on his knees, and only then his fall ----
        truth: {
            displayText: "A Dark Truth",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },
            bgm: "none",
            sfx: "heartbeat",
            text: "\"I kept them safe, my king.\" [pause] \"Didn't I?\"",
            play: [[0, "altar", "glow", null], [0, "camera", "on", "old"], [0.2, "screen", "light", 1.4], [1.2, "hero", "look", "old"], ["+1.4", "old", "look", "hero"]],
            decisions: next("falls")
        },
        falls: {
            displayText: "Silence",
            image: { sheet: "encounter_darius_defeated", col: 0, row: 0 },
            bgm: "none",
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0.2, "old", "fall"]],
            decisions: next("iron")
        },
        iron: {
            displayText: "Warm Iron",
            sfx: "whispers",
            text: "Your shackles are warm. They have never been warm before. Out in the town, behind every boarded window, many voices begin to laugh at once.",
            scene: { hold: 3.6 },
            play: [[0, "hero", "glow", "255, 110, 50", 30], [0.2, "hero", "mark", "!"], [0.4, "hero", "shake", 1.4]],
            decisions: [
                {
                    text: "Your shackles are warm. Walk toward the light.",
                    outcomes: [{
                        weight: 1,
                        results: [
                            { type: "REPLACE_OBJECT", payload: { objectId: "MYSTERIOUS_ALTAR" } },   // the throne: nothing to do at it any more (the way down to the catacombs is under the altar in the plains: catacombsAltar.js)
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
