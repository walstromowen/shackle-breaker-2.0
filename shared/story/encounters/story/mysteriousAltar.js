/* Darius the Groveler, on his knees before the king's empty throne at the head of the hall of the governor's mansion. It is he who is walked up to and spoken to (object DARIUS_KNEELING, interaction
   { type: 'ENCOUNTER', id: 'mysterious_altar' }: the id, and the throne's, MYSTERIOUS_ALTAR, are still those of the altar that once stood there); the throne is only ever a thing to look at.

   Pictures: encounter_darius_approach (his back to you), encounter_darius_kneeling (turned to you); the throne and the hall: tools/art/mansionProps.py.

   A step of the main quest and nothing else: he is there only while the quest for him is on (InteriorFactory.altarQuest).

   Flow:  approach -> darius_rises .. darius_turns -> the fight.
   Darius speaking to you: the king told him to keep the people safe until he came back. They went mad, and laughed and never stopped; he let the laughing
   ones rest, and in the quiet after it he understood that the dead do not laugh. So he saved everyone. Then he sees that your eyes are still clear.
   He kneels before the throne the king left, between it and you, as you first see him from the door; he is never off his knees
   (his sheet: tools/art/sceneFigures.py). No music at first, only the altar's drone kept low. His battle music starts as the talk turns
   dark (darius_quiet: "The dead do not laugh, friend"), and it carries on, as he turns round to look at your eyes (darius_clear), into the fight.
   (He once knelt over a stone the king had given him, and the player could carry one to him: that is gone from the story.)
   Lose the fight, and he waits for you. Once he is beaten he lies there (actTwo.js); the way down to the
   catacombs is under the altar in a cave of the plains (catacombsAltar.js). (awakened and hidden_stair are for old saves, whose altar he knelt at in a cave.) */
import { toStage } from '../stageKit.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
/* An altar a meteorite was offered at, in a save from when the player could carry one to him: it opens on Darius. */
const AWAKENED_ALTAR = "MYSTERIOUS_ALTAR_AWAKENED";
const fight = () => [{
    weight: 100,
    results: [
        // facing Darius before finding the hooded man in his camp: the search for him is over all the same (it starts shackled8, so the kill counts)
        { type: "COMPLETE_QUEST", payload: { questId: "shackled_altar", force: true } },
        { type: "COMPLETE_QUEST", payload: { questId: "paludis_survivors", force: true } },
        // Winning plays the encounter that starts act 2 (story/encounters/story/actTwo.js) before the party is back on the map
        { type: "START_BATTLE", payload: { tableId: "darius_boss", afterVictory: { encounterId: "act_two" }, bgm: "dariusEncounterBgm" } }
    ]
}];
/* One of his screens, said with his back to you */
const KNEELING = { sheet: "encounter_darius_approach", col: 0, row: 0 };
const said = (text, to, play = []) => ({ displayText: "Darius the Groveler", bgm: "none", image: KNEELING, text, play, decisions: [{ text: "Continue.", outcomes: toStage(to) }] });
const MUSIC = "dariusEncounterBgm";   // his battle track
const dark = (...words) => ({ ...said(...words), bgm: MUSIC, ambience: "none", ambienceFade: 1.2 });

export const mysteriousAltar = {
    id: "mysterious_altar",
    title: "Darius the Groveler",
    imageSheet: "encounter_mysterious_altar",
    initialStage: (context) => (context && context.objectId === AWAKENED_ALTAR ? "awakened" : "approach"),
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    tone: "arcane",
    ambience: "altarDrone",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        altar: { find: [AWAKENED_ALTAR, "MYSTERIOUS_ALTAR"], at: [2, 0] },
        darius: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, find: ["DARIUS_KNEELING"], at: { before: "altar", by: 1 }, facing: "UP" }
    },
    stages: {
        // (an old save's altar, AWAKENED_ALTAR)
        awakened: {
            displayText: "The Waiting Altar",
            image: { col: 0, row: 0 },
            text: "The altar of dark stone waits where you left it. Somewhere in the dark, Darius is kneeling.",
            scene: { hold: 0.8 },
            play: [[0, "party", "look", "altar"], [0.3, "hero", "mark", "..."]],
            decisions: [
                { text: "Face Darius.", conditions: [{ type: "lacks_milestone", id: "darius_slain" }, HUMANOID], outcomes: toStage("darius_rises") },
                {
                    // (a save from before the altar gave way by itself)
                    text: "[The Groveler is dead] Search behind the altar.",
                    conditions: [{ type: "has_milestone", id: "darius_slain" }, HUMANOID],
                    outcomes: toStage("hidden_stair")
                },
                { text: "Leave him to it.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }
            ]
        },
        approach: {
            displayText: "The Empty Throne",
            image: { col: 0, row: 0 },
            text: "An old wooden throne stands at the head of the ruined hall, empty. Cold candles burn all round it. An old man is on his knees before it, his back to you, his white hair hanging to the floor.",
            scene: { hold: 1 },
            play: [[0, "party", "look", "darius"], [0.4, "hero", "mark", "..."]],
            decisions: [
                { text: "Walk up to him.", conditions: [{ type: "lacks_milestone", id: "darius_slain" }, HUMANOID], outcomes: toStage("darius_rises") },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave him to it.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        hidden_stair: {
            displayText: "A Hidden Stair",
            tone: "cold",
            image: { col: 1, row: 0 },
            text: "Under the altar, worn steps lead down into the dark. Cold air rises from below, and it smells of old bones.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", "altar"], [0.8, "altar", "sfx", "stoneGrind", 1], [0.8, "altar", "shake", 1.2], [1.9, "altar", "become", "CATACOMBS_STAIRS"], [2, "hero", "mark", "!"], [2.4, "hero", "sfx", "whispers", 0.5]],
            decisions: [
                {
                    text: "Leave the way open.",
                    outcomes: [{ weight: 100, results: [{ type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        // ---- Darius the Groveler: a conversation, then the fight. Each line of his is a stage, and each reply of yours is the text of the button you press. ----
        // Written quietly: a man who was given a people to keep, and talks himself, screen by screen, into what he did to them. Nothing in it is shown, only said.
        // Darius the Groveler: he speaks to you, the way a boss speaks to the player in a dark fantasy game. He talks with his back to you, kneeling before the
        // throne, and only turns around at the end of it, right before the fight (where he stands: he never walks up to the player, whose party is in the way). No narration but that turn: every stage is his own words, and
        // the screen effects carry what he does. The player never answers ("Continue."). While he talks there is no music at all, only the altar's drone,
        // kept low; his track starts when he turns on you, and the fight plays the same track, so it carries on unbroken into the battle.
        darius_rises: {
            displayText: "A Voice in the Dark",
            tone: "arcane",
            bgm: "none",
            ambience: "altarDrone",
            ambienceVolume: 0.35,
            ambienceFade: 1.5,
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // Darius on his knees, as you find him
            text: "\"Footsteps... after so long. Is it you, my king? Have you come back so soon?! Heh.\"",
            play: [[0, "hero", "walk", { before: "darius", by: 1 }], [1.2, "hero", "look", "darius"], [1.2, "hero", "mark", "!"]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_rises_2") }]
        },
        darius_rises_2: {
            displayText: "A Voice in the Dark",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you
            text: "\"No. No, you are not him. Forgive an old man. Hm-hm.\"",
            play: [[0.2, "darius", "shake", 0.5]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_speaks") }]
        },
        darius_speaks: said("\"He told me, keep them safe, Darius, and I shall return. So I kept them, every winter, every long dark... or I did. Heh... heh... heh.\"", "darius_fault", [["+0.1", "darius", "shake", 0.7]]),
        darius_fault: said("\"It was no fault of my own, you see. They would laugh, and laugh, and never stop. Heh heh heh.\"", "darius_many", [["+0.1", "darius", "shake", 0.6]]),
        darius_many: said("\"So many would laugh. Heh heh... so many...\"", "darius_rest", [["+0.1", "darius", "shake", 0.5]]),
        darius_rest: said("\"So I let them rest, the laughing ones. Heh heh... heh. Until... heh... I realized...\"", "darius_quiet", [["+0.1", "darius", "mark", "..."]]),
        // here the talk turns dark, and his battle music begins: every stage from here on, and the fight, names the same track, so it never starts over
        darius_quiet: dark("\"The dead do not laugh, friend. They don't laugh! Heh heh... haha, heh heh!\"", "darius_saved", [["+0.1", "darius", "shake", 1.2]]),
        darius_saved: dark("\"So I saved them, all of them! Don't you see? Heh heh! That is how we save them!\"", "darius_clear", [["+0.1", "darius", "shake", 1.4], ["+0.1", "darius", "sfx", "heartbeat", 0.8]]),
        // he turns round, for the first time, and sees your eyes
        darius_clear: {
            displayText: "Darius the Groveler",
            tone: "blood",
            ambience: "none",
            bgm: MUSIC,
            image: { sheet: "encounter_darius_kneeling", col: 0, row: 0 },   // he turns: his face, his eyes
            text: "\"And you... you do not laugh. Your eyes are still clear?!\"",
            play: [[0.3, "darius", "look", "hero"], [0.3, "camera", "on", "darius"], [0.8, "darius", "mark", "?"]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_turns") }]
        },
        // ... and there is still someone to save
        darius_turns: {
            displayText: "Darius the Groveler",
            tone: "blood",
            effect: "shake",
            sfx: "cinematicBoom",
            ambience: "none",
            bgm: MUSIC,
            image: { sheet: "encounter_darius_kneeling", col: 0, row: 0 },
            text: "[excited] \"Then I can still save you! Heh heh, hahaha! Yes! Yes! My king will see! How I saved you, how I saved them all!\"",
            play: [[0, "darius", "look", "hero"], [0.2, "darius", "mark", "!"], ["+0", "darius", "shake", 1.6]],
            decisions: [
                {
                    text: "Draw your weapon.",
                    conditions: [HUMANOID],
                    // (lose, and he still waits for you)
                    outcomes: fight()
                }
            ]
        }
    }
};
