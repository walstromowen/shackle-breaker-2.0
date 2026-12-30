/* Kagerou (object KAGEROU_NPC, entity KAGEROU): a swordsman from across the sea, in a wide straw hat and a cloth mask, sitting in the shade of a great
   beast's bones in the desert (GREAT_SKELETON). He sits by the first one the player comes near (WorldManager.noticeKagerouBones claims it for the
   world: world.kagerouBones is the cell he sits on), and stays there.

   He is chasing the Sand Castle (world/interiorDefinitions.js SAND_CASTLE): a castle of sand that rises out of the open desert in a sandstorm and
   lies down again when the storm passes (map object SAND_CASTLE, weather 'SANDSTORM'). He has seen it three times, and lost it each time, and he
   dreams of its gates and of someone waiting within (the Sand King, story/encounters/sandCastle.js). Everything he says is true; it only sounds mad.
   His name is the word for the shimmer over hot ground: the thing you see that is not there.

   How it goes (world flag kagerou_met; quests kagerou_stalkers, then kagerou_castle, both handed in to him):
     meet .. meet_5       who he is, and the castle. Ask about it (lore), or how to help (task).
     task .. task_2       the miragewrights (the sand stalkers who weave illusions) come from where the castle stood: kill three, and see what
                          they leave behind. "I'll hunt them" starts kagerou_stalkers; "Not now" leaves the offer open (again).
     waiting              miragewrights still to kill.
     return .. reveal_5   the three are dead: the grit the last one bled is castle mortar. He was right. The first quest is handed in, and he tells
                          what he knows: the castle only rises in a sandstorm. "I'll find it" starts kagerou_castle (enter it: milestone
                          sand_castle_entered, granted by SandCastleGenerator.onEnter).
     waiting_castle       not inside yet.
     castle_back ..       the player has been inside: the second quest is handed in.
     offer .. offer_2     and he offers the oath of THE DREAMERS (story/covenants.js), his covenant: take it (joined) or not yet (not_yet).
     after                both done, the one the conversation is about not sworn: the oath is still offered (or sworn again, rejoined).
     member               the lead is sworn: his shop (the insights of light, earth and wind, as many as the asker's rank allows, and the
                          Dreamer's armour, his own attire), the oath for whoever is not sworn yet, or giving it back (renounce_ask, renounced).
                          Each character swears for themselves, and to one covenant at a time: swearing to the Dreamers breaks any other oath.

   He never takes off his hat: his face stays under its brim and behind the mask from the first meeting to the last.

   How he talks: a hunter at the end of a very long night (Bloodborne). Courteous, formal, soft; a faraway fervour; a quiet laugh at the wrong
   moments. He calls the player "friend" and the skeleton his "old friend". English is not his first tongue, and it shows only in how careful it is.

   The world's: like Osric, his story belongs to the world being played (story/worldStory.js): in a party everyone meets the same Kagerou. */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { toStage, next } from '../stageKit.js';
import { Covenants, COVENANTS } from '../../covenants.js';

const TITLE = "Kagerou";
const IMG = { col: 0, row: 0 };
export const KAGEROU_STALKERS = "kagerou_stalkers";
export const KAGEROU_CASTLE = "kagerou_castle";

const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const has = (id) => ActSystem.hasMilestone(id);
const done = (id) => Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(id);
const active = (id) => !!gameState.quests?.active?.[id];
const COVENANT = COVENANTS.dreamers;

/** The stage he opens with, from the world's flag and this player's quests. */
function opening() {
    if (active(KAGEROU_CASTLE)) return QuestModel.checkCompletion(gameState, KAGEROU_CASTLE) ? 'castle_back' : 'waiting_castle';
    if (done(KAGEROU_CASTLE)) return Covenants.isMember(COVENANT.id, (gameState.party?.members || [])[0]) ? 'member' : 'after';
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

/* The Dreamers' oath: the character the conversation is about swears (switch party member to choose who), one not sworn to the Dreamers. It
   breaks any other oath of theirs (one covenant at a time). There is no gift; swearing again after renouncing starts from the bottom. */
const takeOath = {
    text: `[Take the oath] "${COVENANT.creed}"`,
    conditions: [{ type: "not_in_covenant", covenant: COVENANT.id }, { type: "covenant_never_sworn", covenant: COVENANT.id }],
    outcomes: [{ weight: 100, results: [{ type: "JOIN_COVENANT", payload: { covenantId: COVENANT.id } }, { type: "ADVANCE_STAGE", payload: { stageId: "joined" } }] }]
};
const retakeOath = {
    text: `[Swear again] "${COVENANT.creed}"`,
    conditions: [{ type: "not_in_covenant", covenant: COVENANT.id }, { type: "covenant_sworn_before", covenant: COVENANT.id }],
    outcomes: [{ weight: 100, results: [{ type: "JOIN_COVENANT", payload: { covenantId: COVENANT.id } }, { type: "ADVANCE_STAGE", payload: { stageId: "rejoined" } }] }]
};
const renounce = { text: "[Renounce your oath]", conditions: [{ type: "in_covenant", covenant: COVENANT.id }], outcomes: toStage("renounce_ask") };
const switchMember = { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] };
/* His shop: for sworn Dreamers only. The insights of light, earth and wind (more of each the higher the asker's rank) and the Dreamer's armour
   (COVENANTS.dreamers). Each player shops for himself. */
const shop = {
    text: "\"What do you carry?\"",
    conditions: [{ type: "in_covenant", covenant: COVENANT.id }],
    type: "open_shop",
    shopId: "dreamers_shop",
    shopName: TITLE,
    covenant: COVENANT.id,   // the shop asks the covenant what to sell the character who asks (their rank: EncounterController._openShop)
    get wares() { return Covenants.waresFor(COVENANT.id, ActSystem.getAct(), (gameState.party?.members || [])[0]); }
};

const STAGES = {
    // ---- the first meeting ----
    meet: stage("In the shadow of a great ribcage, where the bones arch over the sand like the timbers of a sunken ship, a man sits cross-legged with a sword across his knees. A wide straw hat hides his eyes; a cloth mask hides the rest. He does not look up.",
        next("meet_2"), { scene: { hold: 3, auto: true }, play: [[0.2, "kagerou", "kneel"], [0.4, "camera", "on", "kagerou"], [1.2, "hero", "walk", "kagerou"], [2.2, "kagerou", "mark", "..."]] }),
    meet_2: stage("\"Ah. A visitor. Forgive me if I do not stand. I have been sitting with this old one for some days now.\"",
        next("meet_2b")),
    meet_2b: stage("\"He does not mind the company. Nor do I. I am Kagerou. I came a long way across the water, and then a long way across the sand, chasing a castle.\"",
        next("meet_4")),
    meet_4: stage("\"Yes. A castle. Made of sand. Towers, and gates, and a throne, all of sand, standing in the open desert.\"",
        next("meet_4b")),
    meet_4b: stage("\"You need not look at me so. I have seen it with my own eyes. Three times now.\"",
        next("meet_5"), { play: [[0.2, "kagerou", "hop"]] }),
    meet_5: stage("\"Each time I walk toward it, it is gone. The dunes close over it like water over a stone. And each night I dream of its gates... and of someone within, waiting for me.\"",
        [
            { text: "\"A castle made of sand?\"", outcomes: toStage("lore") },
            { text: "\"Can I help?\"", outcomes: toStage("task") }
        ]),
    lore: stage("\"In my country there is a word: kagerou. The shimmer above hot ground. The thing you see that is not there.\"",
        next("lore_1")),
    lore_1: stage("\"My master named me for it, as a joke. Now I chase one. Heaven has a cruel wit.\"",
        next("lore_2"), { play: [[0, "kagerou", "look", "hero"]] }),
    lore_2: stage("\"But hear me, friend. A mirage leaves no tracks. The castle does. The miragewrights come from where it stood, and they carry its sand in their wounds.\"",
        [{ text: "\"Can I help?\"", outcomes: toStage("task") }]),
    task: stage("\"There is a thing you could do, if you have the stomach for it. The miragewrights: sand stalkers who wear shapes that are not theirs. They walk these dunes, and they come near me, I think, because I am drawn to it.\"",
        next("task_2")),
    task_2: stage("\"Kill three of them. Look at what comes out of them when they fall. Then come back, and tell me I am mad.\" [pause] \"Or tell me I am not.\"",
        [takeHunt, notNow]),
    sent: stage("\"Good. Good hunting, then. Trust nothing out there that shimmers. That is them, wearing the air.\"",
        [leave("Leave him to his bones.")]),
    later: stage("\"Of course. The castle has waited this long. It can wait for you as well. I shall be here, with my old friend.\"",
        [leave()]),
    again: stage("\"You return. Will you hunt the miragewrights for me now?\"",
        [takeHunt, leave("\"Not now.\"")], { play: [[0, "kagerou", "look", "hero"]] }),
    waiting: stage("\"Still they walk? Then the hunt is not over. Three, friend. Count them as they fall, and be sure the ones you count were real.\"",
        [leave()]),

    // ---- the hunt is done: the proof, and the storm ----
    return: stage("\"You smell of them. Dry, and old, like a tomb opened to the air.\" [pause] \"Show me.\"",
        next("return_2"), { scene: { hold: 1 }, play: [[0, "hero", "walk", "kagerou"], [0.8, "kagerou", "look", "hero"]] }),
    return_2: stage("",
        next("return_3"), { scene: { hold: 3, auto: true }, play: [[0.2, "hero", "hop"], [0.4, "hero", "sfx", "pickupSound", 0.5], [0.5, "kagerou", "glow", "235, 214, 170", 1.4], [1, "kagerou", "mark", "!"], [1.6, "kagerou", "hop"], [2, "kagerou", "hop"]] }),
    return_3: stage("\"Mortar. Castle mortar. Do you see? Do you see now?\"",
        next("return_4")),
    return_4: stage("\"I am not mad. I was never mad. Only alone in it.\"",
        [{ text: "\"Where is it, then?\"", outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId: KAGEROU_STALKERS } }, { type: "ADVANCE_STAGE", payload: { stageId: "reveal" } }] }] }], { play: [[0.2, "kagerou", "mark", "..."]] }),
    reveal: stage("\"Listen closely, for this is the whole of what I know. The castle does not stand in the desert. It stands in the storm.\"",
        next("reveal_2")),
    reveal_2: stage("\"When the sky turns brown and the wind takes the horizon, it rises. Wall by wall, out of the sand, as if it had only been holding its breath. When the storm passes, it lies down again.\"",
        next("reveal_3")),
    reveal_3: stage("\"I walked toward it in the storm, each time. And each time the storm broke before I reached the gate.\" [pause] \"I am too slow, now. You are not.\"",
        next("reveal_4"), { play: [["+0.4", "kagerou", "look", "DOWN"]] }),
    reveal_4: stage("\"Wait for a sandstorm. Walk into the heart of it. Find the gate, and go inside. And then...\"",
        next("reveal_5")),
    reveal_5: stage("\"Then come back, and tell me it is real. I have dreamt it so many times. I would like, once, to know.\"",
        [takeCastle, leave("\"Not yet.\"")], { play: [[0, "kagerou", "look", "hero"]] }),
    sent_castle: stage("\"Then go with the wind at your back. And if the castle speaks to you, friend... do not answer it.\"",
        [leave()]),
    waiting_castle: stage("\"Not yet? The storm will come. It always comes. When the sky turns brown, go to the heart of it.\"",
        [leave()]),

    // ---- the castle entered ----
    castle_back: stage("\"You went in. I can see it on you: sand in the creases of your eyes that no wind put there.\"",
        next("castle_back_2"), { scene: { hold: 1.4 }, play: [[0, "kagerou", "mark", "!"], [0.2, "kagerou", "run", "hero"]] }),
    castle_back_2: stage("\"Tell me. No... wait.\" [pause] \"It is real. That is enough, for today. That is more than I have had in a long time.\"",
        [{ text: "\"It's real.\"", outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId: KAGEROU_CASTLE } }, { type: "ADVANCE_STAGE", payload: { stageId: "thanks" } }] }] }], { play: [["+0.2", "kagerou", "back", ["hero", 1, 0]]] }),
    thanks: stage("\"Then I am only a man who was right too soon. Thank you, friend. Take these. They were heavy in my pack, and my heart is lighter now.\"",
        next("offer"), { play: [[0.2, "kagerou", "kneel"], [1.6, "kagerou", "rise"]] }),

    // ---- the Dreamers ----
    offer: stage("\"There are others, you know. Not many. Wanderers who have seen what is not there, and would not stop looking. We call ourselves the Dreamers.\"",
        next("offer_2")),
    offer_2: stage("\"We swear to nothing but the looking. If you would walk with us, I would be glad of it. I can teach you the light, the earth and the wind, and dress you for the road.\"",
        [takeOath, retakeOath, switchMember, { text: "\"Not yet.\"", outcomes: toStage("not_yet") }]),
    not_yet: stage("\"Of course. A dream cannot be hurried. The offer will keep, as I do.\"",
        [leave()]),
    joined: stage("\"Then welcome, Sleeper. We all begin asleep.\"",
        next("joined_2"), { play: [[0.2, "kagerou", "kneel"], [1, "kagerou", "rise"]] }),
    joined_2: stage("\"Come to me when you need the road's things. And when you dream of the gates, friend... tell me what you saw.\"",
        [shop, leave()]),
    member: stage("\"Ah. A fellow dreamer. Sit, if you like. The shade is wide enough for two.\"",
        [shop, takeOath, retakeOath, renounce, switchMember, leave()], { play: [[0, "kagerou", "look", "hero"]] }),
    renounce_ask: stage("\"You would wake?\" [pause] \"No one is held here, friend. But one who wakes does not keep the dream. If you come back, you come back a Sleeper.\"",
        [
            { text: "[Renounce] \"I'm done dreaming.\"", outcomes: [{ weight: 100, results: [{ type: "RENOUNCE_COVENANT", payload: { covenantId: COVENANT.id } }, { type: "ADVANCE_STAGE", payload: { stageId: "renounced" } }] }] },
            { text: "\"No. I'll stay.\"", outcomes: toStage("member") }
        ]),
    renounced: stage("\"Then walk well, awake. The castle will still be there. It is very patient.\"",
        [leave()], { play: [["+0.2", "kagerou", "look", "away"]] }),
    rejoined: stage("\"Back again? Good. Then sleep, and begin again. Welcome back, Sleeper.\"",
        [shop, leave()]),
    after: stage("\"When next the sky turns brown, I will walk with it a little way. Perhaps it will wait for me, now that it has been seen.\"",
        [takeOath, retakeOath, renounce, shop, switchMember, leave()]),
};

export const kagerou = {
    id: "kagerou",
    title: TITLE,
    imageSheet: "kagerouPortrait",
    personal: false,   // the world's story: in a party, the players near you are pulled in
    tone: "cold",
    initialStage: opening,
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { kagerou: { met: true } },
    stages: STAGES
};
