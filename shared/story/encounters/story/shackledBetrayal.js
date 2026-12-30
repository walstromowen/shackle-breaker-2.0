/* The Shackling: what happens to a party that carries a shackled member (a character whose corruption reached 100, see characters/corruptionSystem.js).
   It is an ordinary encounter in every biome's pool, at any hour of the day (BiomeModel.getEncounter), and only while somebody is shackled and somebody else is still
   standing. Its weight is CORRUPTION.BETRAYAL_WEIGHT in core/constants.js. The shackled member is named in the encounter's context ({betrayer} in the text below).

   shackled_betrayal      the party sees something is wrong with the shackled member, and they turn. Every road leads to the fight: START_BATTLE with `betrayer: true` takes them out of the
                          party for good and puts them on the enemy side at full health, in whatever they still wear (strip a shackled friend before the night
                          comes, or leave them armed). Winning plays shackled_betrayal_end; losing is the usual game over.
   shackled_betrayal_end  the quiet after.

   Art is borrowed from the Mysterious Altar sheet until the betrayal has pictures of its own (cells (1,1) the dark, (0,0) the altar).
*/
import { toStage } from '../stageKit.js';

export const shackledBetrayal = {
    id: "shackled_betrayal",
    title: "Shackling",
    imageSheet: "encounter_mysterious_altar",
    initialStage: "awake",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { friend: { betrayer: true, at: [2, 0], facing: "DOWN" } },
    stages: {
        awake: {
            displayText: "Something Is Wrong with {betrayer}",
            tone: "crimson",
            image: { col: 1, row: 1 },
            text: "Your companion has not been right since the iron closed on their wrists.",
            scene: { hold: 2.2, auto: true },
            play: [[0, "friend", "look", "away"], [0.3, "friend", "sfx", "whispers", 0.8], [0.6, "friend", "shake", 1.2], [1, "hero", "mark", "?"]],
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "awake_2" } }] }]
                }
            ]
        },

        awake_2: {
            displayText: "Something Is Wrong",
            tone: "crimson",
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 3.4, auto: true },
            play: [[0, "friend", "kneel"], [0.6, "friend", "shake", 1.6], [2.4, "friend", "mark", "..."]],
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "awake_3" } }] }]
                }
            ]
        },

        awake_3: {
            displayText: "Something Is Wrong",
            tone: "crimson",
            image: { col: 1, row: 1 },
            text: "They are looking at you, and the chains have begun to hum.",
            scene: { hold: 1.4 },
            play: [[0, "friend", "rise"], [0.8, "friend", "look", "hero"], [0.9, "friend", "glow", "170, 40, 60", 0], [0.9, "friend", "sfx", "glowSwell", 0.7]],
            decisions: [
                {
                    text: "Kneel beside {betrayer}.",
                    outcomes: toStage("rises")
                },
                {
                    text: "Back away and reach for your weapon.",
                    outcomes: toStage("rises")
                }
            ]
        },

        rises: {
            displayText: "No Mending This",
            tone: "crimson",
            bgm: "plainsBattleBgm",   // the biome's battle music begins as they turn on you, and carries into the fight
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 2, auto: true },
            play: [[0, "friend", "shake", 1.4], [0, "friend", "sfx", "heartbeat", 1], [1, "camera", "jolt"], [1.2, "friend", "mark", "anger"]],
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "rises_2" } }] }]
                }
            ]
        },

        rises_2: {
            displayText: "No Mending This",
            tone: "crimson",
            image: { col: 1, row: 1 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 1.6, auto: true },
            play: [[0, "friend", "sfx", "unsheathSwordSfx", 0.7], [0.3, "hero", "mark", "!"], [0.5, "friend", "run", "hero"]],
            decisions: [
                {
                    text: "Fight.",
                    outcomes: [{
                        weight: 100,
                        results: [
                            { type: "START_BATTLE", payload: { betrayer: true, afterVictory: { encounterId: "shackled_betrayal_end" } } }
                        ]
                    }]
                }
            ]
        }
    }
};

export const shackledBetrayalEnd = {
    id: "shackled_betrayal_end",
    title: "The Quiet After",
    imageSheet: "encounter_mysterious_altar",
    initialStage: "after",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { friend: { betrayer: true, at: [2, 0], dead: true, facing: "LEFT" } },
    stages: {
        after: {
            displayText: "The Quiet After",
            image: { sheet: "encounter_prologue", col: 0, row: 1 },   // the broken chain
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0.4, "hero", "look", "friend"], [1, "friend", "sfx", "chainSnap", 0.5], [1.2, "party", "look", "friend"]],
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "after_2" } }] }]
                }
            ]
        },

        after_2: {
            displayText: "The Quiet After",
            image: { sheet: "encounter_prologue", col: 0, row: 1 },   // the broken chain
            text: "",
            scene: { hold: 4.6, auto: true },
            play: [[0, "hero", "walk", "friend"], [1, "hero", "kneel"], [1.4, "hero", "mark", "...", 2], [3.6, "hero", "rise"]],
            decisions: [
                {
                    text: "Bury what is left and move on.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        }
    }
};
