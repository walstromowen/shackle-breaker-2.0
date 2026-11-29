/* Kagerou (object KAGEROU_NPC, entity KAGEROU): a swordsman from across the sea, in a wide straw hat and a cloth mask, sitting in the shade of a great
   beast's bones in the desert (GREAT_SKELETON). He sits by the first one the player comes near (WorldManager.noticeKagerouBones claims it for the
   world: world.kagerouBones is the cell he sits on), and stays there.

   He is chasing the Sand Castle (world/interiorDefinitions.js SAND_CASTLE): a castle of sand that rises out of the open desert in a sandstorm and
   lies down again when the storm passes (map object SAND_CASTLE, weather 'SANDSTORM'). He has seen it three times, and lost it each time, and he
   dreams of its gates and of someone waiting within (the Sand King, story/encounters/sandCastle.js). Everything he says is true; it only sounds mad.
   His name is the word for the shimmer over hot ground: the thing you see that is not there.

   How it goes (world flag kagerou_met; quests kagerou_stalkers, then kagerou_castle, both handed in to him):
     meet .. meet_5       who he is, and the castle. Ask about it (lore), or how to help (task).
     task .. task_2       the sand stalkers come from where the castle stood: kill three, and see what they leave behind. "I'll hunt them" starts
                          kagerou_stalkers; "Not now" leaves the offer open (again).
     waiting              stalkers still to kill.
     return .. reveal_5   the three are dead: the grit the last one bled is castle mortar. He was right. The first quest is handed in, and he tells
                          what he knows: the castle only rises in a sandstorm. "I'll find it" starts kagerou_castle (enter it: milestone
                          sand_castle_entered, granted by SandCastleGenerator.onEnter).
     waiting_castle       not inside yet.
     castle_back ..       the player has been inside: the second quest is handed in.
     after                both done.

   How he talks: a hunter at the end of a very long night (Bloodborne). Courteous, formal, soft; a faraway fervour; a quiet laugh at the wrong
   moments. He calls the player "friend" and the skeleton his "old friend". English is not his first tongue, and it shows only in how careful it is.

   The world's: like Osric, his story belongs to the world being played (story/worldStory.js): in a party everyone meets the same Kagerou. */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { toStage, next } from '../stageKit.js';

const TITLE = "Kagerou";
const IMG = { col: 0, row: 0 };
export const KAGEROU_STALKERS = "kagerou_stalkers";
export const KAGEROU_CASTLE = "kagerou_castle";

const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const has = (id) => ActSystem.hasMilestone(id);
const done = (id) => Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(id);
const active = (id) => !!gameState.quests?.active?.[id];

/** The stage he opens with, from the world's flag and this player's quests. */
function opening() {
    if (active(KAGEROU_CASTLE)) return QuestModel.checkCompletion(gameState, KAGEROU_CASTLE) ? 'castle_back' : 'waiting_castle';
    if (done(KAGEROU_CASTLE)) return 'after';
    if (active(KAGEROU_STALKERS)) return QuestModel.checkCompletion(gameState, KAGEROU_STALKERS) ? 'return' : 'waiting';
    if (done(KAGEROU_STALKERS)) return 'reveal';   // the hunt handed in, the castle's quest not yet taken
    if (!has('kagerou_met')) return 'meet';
    return 'again';
}

const takeHunt = {
    text: "\"I'll hunt them.\"",
    outcomes: [{ weight: 100, results: [
        { type: "GRANT_MILESTONE", payload: { id: "kagerou_met" } },
        { type: "START_QUEST", payload: { questId: KAGEROU_STALKERS } },
        { type: "ADVANCE_STAGE", payload: { stageId: "sent" } }
    ] }]
};
const notNow = {
    text: "\"Not now.\"",
    outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "kagerou_met" } }, { type: "ADVANCE_STAGE", payload: { stageId: "later" } }] }]
};
const takeCastle = {
    text: "\"I'll find it.\"",
    outcomes: [{ weight: 100, results: [
        { type: "START_QUEST", payload: { questId: KAGEROU_CASTLE } },
        { type: "ADVANCE_STAGE", payload: { stageId: "sent_castle" } }
    ] }]
};
const leave = (text = "Leave.") => ({ text, outcomes: end() });

const STAGES = {
    // ---- the first meeting ----
    meet: stage("In the shadow of a great ribcage, where the bones arch over the sand like the timbers of a sunken ship, a man sits cross-legged with a sword across his knees. A wide straw hat hides his eyes; a cloth mask hides the rest. He does not look up.",
        next("meet_2")),
    meet_2: stage("\"Ah. A visitor. Forgive me if I do not stand. I have been sitting with this old one for some days now.\"",
        next("meet_2b")),
    meet_2b: stage("He pats the bone beside him. \"He does not mind the company. Nor do I. I am Kagerou. I came a long way across the water, and then a long way across the sand, chasing a castle.\"",
        next("meet_4")),
    meet_4: stage("\"Yes. A castle. Made of sand. Towers, and gates, and a throne, all of sand, standing in the open desert.\"",
        next("meet_4b")),
    meet_4b: stage("A soft laugh. \"You need not look at me so. I have seen it with my own eyes. Three times now.\"",
        next("meet_5")),
    meet_5: stage("\"Each time I walk toward it, it is gone. The dunes close over it like water over a stone. And each night I dream of its gates... and of someone within, waiting for me.\"",
        [
            { text: "\"A castle made of sand?\"", outcomes: toStage("lore") },
            { text: "\"Can I help?\"", outcomes: toStage("task") }
        ]),
    lore: stage("\"In my country there is a word: kagerou. The shimmer above hot ground. The thing you see that is not there.\"",
        next("lore_1")),
    lore_1: stage("He tilts his hat back a little. \"My master named me for it, as a joke. Now I chase one. Heaven has a cruel wit.\"",
        next("lore_2")),
    lore_2: stage("\"But hear me, friend. A mirage leaves no tracks. The castle does. The sand stalkers come from where it stood, and they carry its sand in their wounds.\"",
        [{ text: "\"Can I help?\"", outcomes: toStage("task") }]),
    task: stage("\"There is a thing you could do, if you have the stomach for it. The sand stalkers. They prowl these dunes, and they come to me, I think, because I am drawn to it.\"",
        next("task_2")),
    task_2: stage("\"Kill three of them. Look at what comes out of them when they fall. Then come back, and tell me I am mad.\" You can hear him smile behind the mask. \"Or tell me I am not.\"",
        [takeHunt, notNow]),
    sent: stage("\"Good. Good hunting, then. Mind the dunes that move when there is no wind. That is them, breathing under the sand.\"",
        [leave("Leave him to his bones.")]),
    later: stage("\"Of course. The castle has waited this long. It can wait for you as well. I shall be here, with my old friend.\"",
        [leave()]),
    again: stage("Kagerou lifts the brim of his hat a finger's width. \"You return. Will you hunt the stalkers for me now?\"",
        [takeHunt, leave("\"Not now.\"")]),
    waiting: stage("\"Still they walk? Then the hunt is not over. Three, friend. Count them as they fall.\"",
        [leave()]),

    // ---- the hunt is done: the proof, and the storm ----
    return: stage("\"You smell of them. Dry, and old, like a tomb opened to the air.\" He holds out his hand. \"Show me.\"",
        next("return_2")),
    return_2: stage("You open your hand. The grit you shook from the last of them is not desert sand: it is square-grained and pale, like crumbled brick. Kagerou closes his fingers over it, very gently, and laughs: a short, broken, delighted sound.",
        next("return_3")),
    return_3: stage("\"Mortar. Castle mortar. Do you see? Do you see now?\"",
        next("return_4")),
    return_4: stage("He presses the grains back into your palm. \"I am not mad. I was never mad. Only alone in it.\"",
        [{ text: "\"Where is it, then?\"", outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId: KAGEROU_STALKERS } }, { type: "ADVANCE_STAGE", payload: { stageId: "reveal" } }] }] }]),
    reveal: stage("\"Listen closely, for this is the whole of what I know. The castle does not stand in the desert. It stands in the storm.\"",
        next("reveal_2")),
    reveal_2: stage("\"When the sky turns brown and the wind takes the horizon, it rises. Wall by wall, out of the sand, as if it had only been holding its breath. When the storm passes, it lies down again.\"",
        next("reveal_3")),
    reveal_3: stage("\"I walked toward it in the storm, each time. And each time the storm broke before I reached the gate.\" He looks down at his sword. \"I am too slow, now. You are not.\"",
        next("reveal_4")),
    reveal_4: stage("\"Wait for a sandstorm. Walk into the heart of it. Find the gate, and go inside. And then...\"",
        next("reveal_5")),
    reveal_5: stage("His voice drops. \"Then come back, and tell me it is real. I have dreamt it so many times. I would like, once, to know.\"",
        [takeCastle, leave("\"Not yet.\"")]),
    sent_castle: stage("\"Then go with the wind at your back. And if the castle speaks to you, friend... do not answer it.\"",
        [leave()]),
    waiting_castle: stage("\"Not yet? The storm will come. It always comes. When the sky turns brown, go to the heart of it.\"",
        [leave()]),

    // ---- the castle entered ----
    castle_back: stage("Kagerou is on his feet before you reach him, his hat in his hand. His face is lean and sun-dark, his eyes very bright. \"You went in. I can see it on you: sand in the creases of your eyes that no wind put there.\"",
        next("castle_back_2")),
    castle_back_2: stage("\"Tell me. No... wait.\" He holds up a hand, and breathes. \"It is real. That is enough, for today. That is more than I have had in a long time.\"",
        [{ text: "\"It's real.\"", outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId: KAGEROU_CASTLE } }, { type: "ADVANCE_STAGE", payload: { stageId: "thanks" } }] }] }]),
    thanks: stage("He bows, low and long. \"Then I am only a man who was right too soon. Thank you, friend. Take these. They were heavy in my pack, and my heart is lighter now.\"",
        [leave()]),
    after: stage("Kagerou sits again in the shade of the ribs, polishing his blade. \"When next the sky turns brown, I will walk with it a little way. Perhaps it will wait for me, now that it has been seen.\"",
        [leave()]),
};

export const kagerou = {
    id: "kagerou",
    title: TITLE,
    imageSheet: "kagerouPortrait",
    personal: false,   // the world's story: in a party, the players near you are pulled in
    tone: "cold",
    initialStage: opening,
    stages: STAGES
};
