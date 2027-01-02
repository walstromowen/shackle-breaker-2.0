/* A Dark Truth: the end of act I. It plays straight after Darius the Groveler is defeated (the START_BATTLE of the altar's last Darius stage carries
 * `afterVictory: { encounterId: "act_two" }`, see SceneManager), and its last choice grants the milestone 'darius_slain': act II begins. It hands
 * in Darius's step (shackled8) and gives the next at once: Nikolai's camp in the snow (nikolai_camp).
 *
 * A last light on the king's throne shows Darius's life, without a word of explanation: the king leaves his people with him; some of them laugh and cannot stop; he
 * goes to them, one after the other, and it is quiet; then he looks at the ones who were not laughing. When the light comes back they all lie still, and he is
 * pleased. He ends as the player found him. Beaten, he says his last words on his knees (truth), and falls after them (falls). Then the player's shackles are
 * warm (iron). The hooded man comes in after the noise, and there is a letter from the King in the dead man's sleeve. He has it out of the player's hand before they can read
 * it: whoever he has been looking for is alive, in the capital. Who she is he does not say, only that she is important to him (she is Gwen, his wife: gwenLetter.js). He gives his
 * name, Mentoras, and thanks the player; the two of them want to get to the same place, and he knows one man who could get them in: Nikolai Ironson of Panzeria (quest nikolai_camp).
 * He goes ahead, and they are to meet there (nikolaiCamp.js): with that act II begins. What the vision means is left to the player and to the screens (corruption, shown from act 2 on:
 * characters/corruptionSystem.js), and all over the town the mad laugh. (That magic counts what is given to it: on the last page of his ledger, dariusLedger.js.)
 * From then on the world is in act 2 (story/actDefinitions.js): the spawn tables hold their act 2 entries and enemies are stronger. No blood moon
 * (it waits for a later act: actDefinitions.js BLOOD_MOON).
 *
 * Voiced (shared/story/voiceLines.js): the narrator, and Darius's own words (long_dark in the vision, truth as he dies), the king, and the hooded man (the _m stages).
 * The stage fields are explained at the top of story/encounters/story/prologue.js.
 */
import { toStage, next } from '../stageKit.js';
import { poseImage } from '../../encounterPoses.js';
import { LETTER_SHEET } from './gwenLetter.js';

const hooded = (text, decisions, play = [], extra = {}) => ({ displayText: "The Hooded Stranger", image: poseImage("stranger", "stand"), text, decisions, play, ...extra });
// ... from the moment he has given his name
const mentoras = (text, decisions, play = [], extra = {}) => hooded(text, decisions, play, { displayText: "Mentoras", ...extra });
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
        altar: { find: ["MYSTERIOUS_ALTAR_AWAKENED", "MYSTERIOUS_ALTAR"], prop: "MYSTERIOUS_ALTAR", wide: 3, at: [4, -1] },
        young: { sprite: "dariusYoungSprite", at: { before: "altar", by: 1 }, out: true, facing: "UP" },
        king: { sprite: "kingSprite", at: { before: "altar", by: 1, side: 1 }, out: true },
        old: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, find: ["DARIUS_KNEELING"], lies: "DARIUS_DEAD", at: { before: "altar", by: 1 }, facing: "UP" },   // as he was beaten, on his knees
        // his people: two who laugh, and two who do not
        folk1: { sprite: "madmanSprite", at: { before: "altar", by: 2, side: -2 }, out: true, facing: "UP" },
        folk2: { sprite: "madwomanSprite", at: { before: "altar", by: 2, side: 2 }, out: true, facing: "UP" },
        folk3: { sprite: "wagonerSprite", at: { before: "altar", by: 1, side: -3 }, out: true, facing: "UP" },
        folk4: { sprite: "crazedShopkeeperSprite", at: { before: "altar", by: 1, side: 3 }, out: true, facing: "UP" },
        stranger: { sprite: "hoodedStrangerSprite", at: [-9, 0], out: true }   // he comes up the hall behind the player, once it is over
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
            decisions: next("come_m1")
        },
        // ---- the hooded man, and the King's letter (gwenLetter.js) ----
        come_m1: hooded("\"So the Groveler is dead, then?\"", next("why_m1"), [[0, "camera", "on", "all"], [0.2, "stranger", "come", [-9, 0], "hero"]], { bgm: "none" }),
        why_m1: hooded("\"Did he say why?\"", [{ text: "\"He thought he was saving them.\"", outcomes: toStage("why_m2") }], [[0, "hero", "look", "stranger"], [0.3, "stranger", "look", "old"]]),
        why_m2: hooded("[quietly, after a while] \"So did we all.\"", next("sleeve"), [[0.4, "stranger", "mark", "..."]]),
        sleeve: {
            displayText: "The King's Letter",
            image: LETTER_SHEET,
            text: "Something pale shows in the dead man's sleeve. It is a letter, folded small, and read so often that it has worn through at the creases. The seal on it is the King's.",
            play: [[0, "camera", "on", "old"], [0.3, "hero", "look", "old"], [0.4, "hero", "mark", "!"]],
            decisions: [{ text: "Take the letter.", outcomes: toStage("reads") }]
        },
        // (what it says is his own: the player never reads it)
        reads: hooded("He has it out of your hand before you can open it. He reads it once. Then his eyes go back to one line of it, and stay there, and he forgets to breathe.", next("alive_m1"),
            [[0, "camera", "on", "all"], [0, "stranger", "walk", "hero"], [0.7, "hero", "look", "stranger"], [0.9, "stranger", "look", "DOWN"], [2.2, "stranger", "mark", "..."]], { scene: { hold: 2.8 }, sfx: "pageTurn", sfxVolume: 0.7 }),
        alive_m1: hooded("[barely a whisper] \"She is alive.\"", [{ text: "\"The one you have been looking for?\"", outcomes: toStage("important_m1") }, { text: "Say nothing.", outcomes: toStage("capital_m1") }], [["+0.3", "stranger", "look", "away"]]),
        important_m1: hooded("\"Yes.\" [pause] \"I told you she was important to me. Leave it at that.\"", next("capital_m1"), [[0.3, "stranger", "mark", "..."]]),
        capital_m1: hooded("\"The King has her in the capital, beside that cursed plate.\" [pause] \"All this time, I was looking in the wrong place.\"", next("name_m1"), [[0.1, "stranger", "shake", 0.8]]),
        name_m1: hooded("\"You have come all this way on my word, and never once asked what I am called.\" [pause] \"My name is Mentoras.\"", next("thanks_m1"), [[0, "stranger", "look", "hero"]], { sfx: "heartbeat" }),
        thanks_m1: mentoras("[uncomfortably] \"I would never have found this without you. So... thank you.\" [pause] \"I do not say that often. I expect it shows.\"",
            [{ text: "\"I'm going to destroy that artifact.\"", outcomes: toStage("mean_it_m1") }]),
        mean_it_m1: mentoras("\"I said that once, in better company than this.\" [pause] \"You mean it, though. I can see that you do. Then we are going to the same place, you and I.\"", next("shut_m1"), [[0.2, "stranger", "mark", "..."]]),
        shut_m1: mentoras("\"The King shut the capital behind him, and nobody has walked in since. I know of one man who could get us inside, if he is still alive.\"", next("nikolai_m1")),
        nikolai_m1: mentoras("\"His name is Nikolai Ironson. He was a general of Panzeria. He talks about himself as if he were standing somewhere else, and he laughs at everything.\"", [
            { text: "\"A friend of yours?\"", conditions: [{ type: "lacks_milestone", id: "nikoli_met" }], outcomes: toStage("friend_m1") },
            { text: "\"I know his fire. He is looking for you.\"", conditions: [{ type: "has_milestone", id: "nikoli_met" }], outcomes: toStage("known_m1") },
            { text: "\"A man by that name asked me about you, in the catacombs.\"", conditions: [{ type: "has_milestone", id: "jaeger_met" }], outcomes: toStage("catacombs_m1") }]),
        // (the player has met him by his fire: nikoli.js)
        known_m1: mentoras("\"He would be.\" [pause] \"What did he call me?\"", [{ text: "\"An old friend.\"", outcomes: toStage("friend_m1") }], [[0.2, "stranger", "mark", "..."]]),
        // (or has met Jaeger, who gave his brother's name: jaeger.js. Nobody has told them so until now)
        catacombs_m1: mentoras("\"In the catacombs.\" [pause] \"Did he laugh?\"", [{ text: "\"Not once.\"", outcomes: toStage("not_him_m1") }], [[0.1, "stranger", "mark", "!"]]),
        not_him_m1: mentoras("\"Then that was not Nikolai. He has a brother, Jaeger. You could not tell them apart until one of them smiled.\"", [
            { text: "\"I told him where to find you.\"", conditions: [{ type: "has_milestone", id: "jaeger_told" }], outcomes: toStage("told_him_m1") },
            { text: "\"I told him nothing.\"", conditions: [{ type: "lacks_milestone", id: "jaeger_told" }], outcomes: toStage("told_none_m1") }]),
        told_him_m1: mentoras("\"So that is who went through my workshop.\" [pause] \"He has fooled better than you. If he is this close, Nikolai has less time than I thought.\"", [{ text: "\"And Nikolai is a friend?\"", outcomes: toStage("friend_m1") }], [[0.2, "stranger", "look", "away"], ["+0.6", "stranger", "look", "hero"]]),
        told_none_m1: mentoras("\"Good. He would have thanked you for it, and then he would have come for me.\" [pause] \"If he is this close, Nikolai has less time than I thought.\"", [{ text: "\"And Nikolai is a friend?\"", outcomes: toStage("friend_m1") }]),
        friend_m1: mentoras("\"An old friend.\" [pause] \"An acquaintance, by the end.\"", next("differ_m1"), [["+0.8", "stranger", "look", "away"]]),
        differ_m1: mentoras("\"When the artifact was found, he wanted to take it apart and see how it worked. I wanted it back in the ground. We argued about it for a year. Then Altus went to war with Panzeria, and nobody asked either of us again.\"", [
            { text: "Continue.", conditions: [{ type: "lacks_milestone", id: "nikoli_met" }], outcomes: toStage("north_m1") },
            { text: "Continue.", conditions: [{ type: "has_milestone", id: "nikoli_met" }], outcomes: toStage("meet_m1") }]),
        north_m1: mentoras("\"He used to camp by himself in the north, where the snow begins. I will mark it on your map, but only roughly. He never did like to be found.\"", next("meet_m1"), [[0, "stranger", "look", "hero"]]),
        meet_m1: mentoras("\"I will go ahead, and see who still watches the road. Meet me in Panzeria. Whoever finds his camp first waits for the other.\"", next("yourself_m1")),
        yourself_m1: mentoras("\"And stay yourself.\" [pause] \"It is harder than it sounds.\"", [{ text: "\"I'll meet you there.\"", outcomes: toStage("parted") }]),
        // he goes ahead, and the player is on their own until the camp
        parted: mentoras("", [{
            text: "Continue.",
            outcomes: [{
                weight: 1,
                results: [
                    { type: "REPLACE_OBJECT", payload: { objectId: "DARIUS_DEAD" } },   // he lies where he knelt (the way down to the catacombs is under the altar in the plains: catacombsAltar.js)
                    { type: "GRANT_MILESTONE", payload: { id: "gwen_letter" } },      // the one he was looking for is alive, in the capital
                    { type: "GRANT_MILESTONE", payload: { id: "mentoras_parted" } },  // he has given his name and gone north: the old road through the desert is not taken (heroes.js oldRoad)
                    { type: "GRANT_MILESTONE", payload: { id: "mentoras_north" } },   // and he will be at Nikolai's camp (nikolaiCamp.js)
                    { type: "GRANT_MILESTONE", payload: { id: "darius_slain" } },     // act II (story/actDefinitions.js)
                    { type: "START_QUEST", payload: { questId: "nikolai_camp" } },    // the next step, at once: Nikolai's camp, somewhere at the edge of the snow (world/nikolaiCamp.js)
                    { type: "COMPLETE_QUEST", payload: { questId: "shackled8", force: true } },   // Darius, handed in (its rewards)
                    { type: "END_ENCOUNTER", payload: null }
                ]
            }]
        }], [[0.2, "stranger", "walk", "off"], [1.6, "hero", "look", "stranger"]], { scene: { hold: 3, auto: true, shows: "He goes, quickly, and does not look back" } })
    }
};
