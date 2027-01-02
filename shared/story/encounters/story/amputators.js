/* The Amputators (story/covenants.js), the game's first covenant.

   Senior Surgeon Osric, "Osric of the Saw" (object OSRIC_NPC, entity AMPUTATOR_OSRIC): an old one-armed Amputator, his hat pulled low over his eyes, a cane in his one hand, sitting among the stones of the
   first small graveyard the player comes upon in act 1 (WorldManager.noticeAmputatorGraveyard claims it for the world: world.amputatorGraveyard is the
   cell he sits on). He stays there once claimed.
   Surgeon Garrick (object GARRICK_NPC, entity AMPUTATOR_GARRICK): an Amputator going mad, where Osric sends you (world.amputatorQuarry, picked when the
   quest starts: a spot out of sight of the graveyard that can be walked to, marked on the player's map). Coming near him starts his scene and the fight.

   How it goes (world flags osric_met, garrick_slain; quest amputators_trial; the oath, each character's own: story/covenants.js):
     meet .. meet_5        he sees the iron on your wrists ("Looking for a key, are we?": the one sure way to free a wrist is the saw), says what
                           the Amputators are. Ask about them (lore), or what he wants (task).
     task .. task_2        Surgeon Garrick is going shackled (mad: docs/story.md, the shackled), and has begun to hear the chain sing. He cannot do it himself. "I'll find him" starts the quest and marks
                           Garrick's spot on your map (AMPUTATOR_QUARRY); "Not now" leaves the offer open (again).
     waiting               Garrick still lives.
     return .. offer       Garrick is dead: the quest is handed in (its reward is the Amputator's Saw, once per player: questDefinitions.js
                           amputators_trial, so a big party cannot farm saws by swearing each member), and Osric offers the oath. Take it (joined)
                           or not yet (not_yet: the offer stands, offer_again on any later visit).
     member                the lead is sworn. Whoever the conversation is about can take the oath (one not sworn) or give it back (renounce_ask,
                           renounced), and swear again after (rejoined: back to Orderly): each character swears for themselves;
                           switch party member to choose (story/covenants.js).
   His shop ("What have you to trade?", for the sworn only: joined_2, member, rejoined; a stranger is told he does not trade with strangers,
   offer_again): the Amputators' wares for the act
   (COVENANTS.amputators.wares: act 1 a plain club and mace, act 2 on the Amputators' own armor set, sold nowhere else), and the Insight of
   Arcane, as many as the asker's rank allows (story/covenants.js INSIGHT_ALLOWANCE).
   Garrick: crouched in the grass with his back to you, g_meet .. g_2b; in g_3 he gets up and comes over, then the fight (afterVictory
   amputator_garrick_fallen: his last clear moment on his feet, then he falls: garrick_slain).

   How Osric talks: a Bloodborne hunter at the end of a long night. Courteous, weary, dry, a little unhinged at the edges; archaic now and then
   ("friend", "I'd wager", "mind the graves"); a hollow chuckle now and then ("Heh heh..."), at the wrong moments. Garrick: sing-song, wet-eyed, patient, wrong.

   The ranks (COVENANTS.amputators.ranks): the Amputators call each other by the old surgical ranks, Orderly, Dresser, Surgeon, Senior
   Surgeon, Chief Surgeon ("Doctor" for a surgeon). Osric is a Senior Surgeon, Garrick a Surgeon; whoever takes the oath starts an Orderly,
   and climbs with the reputation they earn in battle (story/covenants.js REPUTATION_RANKS).

   The world's: like Nikolai, his story belongs to the world being played (story/worldStory.js): in a party everyone meets the same Osric, and the players
   near the one who talks to him are pulled in. The oath is each player's own. */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { Covenants, COVENANTS } from '../../covenants.js';
import { toStage, next, backAway } from '../stageKit.js';

const TITLE = "Senior Surgeon Osric";
const IMG = { col: 0, row: 0 };
/* Garrick's pictures: his own portrait, each stage then showing him as the dialogue has him (his back as he saws, over his shoulder, listening to
   his arm, turned to face you, fallen): story/encounterPoses.js */
const GARRICK_IMG = { sheet: "garrickPortrait", col: 0, row: 0 };
const FIGHT_BGM = "plainsBattleBgm";   // (the generic battle track: played as the battle music of wherever he is, EncounterLogic.resolveBattleBgm)
export const AMPUTATOR_QUEST = "amputators_trial";
const COVENANT = COVENANTS.amputators;

const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const has = (id) => ActSystem.hasMilestone(id);

/** The stage Osric opens with, from the world's flags and this player's quest and oath. */
function opening() {
    if (!has('osric_met')) return 'meet';
    const q = gameState.quests || {};
    if (q.active && q.active[AMPUTATOR_QUEST]) return QuestModel.checkCompletion(gameState, AMPUTATOR_QUEST) ? 'return' : 'waiting';
    if (Covenants.isMember(COVENANT.id, (gameState.party?.members || [])[0])) return 'member';   // the lead is sworn
    if (Array.isArray(q.completed) && q.completed.includes(AMPUTATOR_QUEST)) return 'offer_again';
    if (has('garrick_slain')) return 'offer_again';   // a party member finished it: the oath is still his to offer
    return 'again';
}

/* Taking the quest: the quest, Garrick's spot picked and marked, Osric met */
const takeTask = {
    text: "\"I'll find him.\"",
    outcomes: [{ weight: 100, results: [
        { type: "GRANT_MILESTONE", payload: { id: "osric_met" } },
        { type: "START_QUEST", payload: { questId: AMPUTATOR_QUEST } },
        { type: "AMPUTATOR_QUARRY", payload: {} },
        { type: "ADVANCE_STAGE", payload: { stageId: "sent" } }
    ] }]
};
const notNow = {
    text: "\"Not now.\"",
    outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "osric_met" } }, { type: "ADVANCE_STAGE", payload: { stageId: "later" } }] }]
};
/* The oath */
/* The oath: the character the conversation is about swears (switch party member to choose who), one not already sworn to the Amputators.
   It breaks any other oath of theirs (one covenant at a time). Each party member can be in a different covenant. It gives nothing: the saw was
   the quest's reward. */
const takeOath = {
    text: `[Take the oath] "${COVENANT.creed}"`,
    conditions: [{ type: "not_in_covenant", covenant: COVENANT.id }, { type: "covenant_never_sworn", covenant: COVENANT.id }],
    outcomes: [{ weight: 100, results: [
        { type: "JOIN_COVENANT", payload: { covenantId: COVENANT.id } },
        { type: "ADVANCE_STAGE", payload: { stageId: "joined" } }
    ] }]
};
/* Sworn again, after renouncing: back to the first rank */
const retakeOath = {
    text: `[Swear again] "${COVENANT.creed}"`,
    conditions: [{ type: "not_in_covenant", covenant: COVENANT.id }, { type: "covenant_sworn_before", covenant: COVENANT.id }],
    outcomes: [{ weight: 100, results: [
        { type: "JOIN_COVENANT", payload: { covenantId: COVENANT.id } },
        { type: "ADVANCE_STAGE", payload: { stageId: "rejoined" } }
    ] }]
};
const notYet = { text: "\"Not yet.\"", outcomes: toStage("not_yet") };
/* Leaving the covenant: a sworn character can give the oath back (renounce_ask, renounced) */
const renounce = { text: "[Renounce your oath]", conditions: [{ type: "in_covenant", covenant: COVENANT.id }], outcomes: toStage("renounce_ask") };
const switchMember = { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] };
/* His shop: for sworn Amputators only (a stranger gets the oath offered, and nothing more). What the Amputators make, changing with the act
   (COVENANTS.amputators.wares), and the Insight of Arcane, more of them the higher the asker's rank (COVENANTS.amputators.insights).
   Each player shops for himself. */
const shop = {
    text: "\"What have you to trade?\"",
    conditions: [{ type: "in_covenant", covenant: COVENANT.id }],
    type: "open_shop",
    shopId: "amputators_shop",
    shopName: TITLE,
    covenant: COVENANT.id,   // the shop asks the covenant what to sell the character who asks (their rank: EncounterController._openShop)
    get wares() { return Covenants.waresFor(COVENANT.id, ActSystem.getAct(), (gameState.party?.members || [])[0]); }
};

const STAGES = {
    // ---- the first meeting ----
    meet: stage("\"Ah. Another soul on the old road. Mind the graves, friend. The dead here have suffered enough of us.\"",
        next("meet_3"), { play: [[0, "osric", "sfx", "stoneGrind", 0.3], [0.2, "hero", "walk", "osric"], [0.8, "osric", "look", "hero"]] }),
    meet_3: stage("\"And there it is: the iron, still shut tight. No madness in your eyes yet. Lucky, or only early.\"",
        next("meet_key"), { play: [[0, "osric", "look", "hero"], [0.3, "hero", "look", "DOWN"], [0.9, "hero", "look", "osric"]] }),
    meet_key: stage("\"Looking for a key, are we? Heh heh... You'll not find one. But there's one sure way to free a wrist of any shackle, friend.\"",
        next("meet_4"), { play: [["+0.4", "osric", "glow", "220, 225, 235", 0.6]] }),
    meet_4: stage("\"Don't fret. I'm not one to cut first and ask after. Not anymore.\" [pause] \"We are the Amputators.\"",
        next("meet_5"), { play: [[0.2, "osric", "hop"]] }),
    meet_5: stage("\"Where the chain takes hold, we take it off. The shackle, and if the shackle won't come... well. Better a hand than a mind, I'd wager.\"",
        [
            { text: "\"Who are the Amputators?\"", outcomes: toStage("lore") },
            { text: "\"What do you want from me?\"", outcomes: toStage("task") }
        ]),
    lore: stage("\"A college of surgeons, of sorts. Those who saw the laughing ones in the grass and decided not to join them.\"",
        next("lore_1")),
    lore_1: stage("\"Most of us gave something to the saw. A hand. A foot. A little sense, now and again.\"",
        next("lore_ranks"), { play: [["+0.3", "osric", "shake", 0.6]] }),
    lore_ranks: stage("\"We keep the old ranks. Orderlies fetch the buckets. Dressers hold the limb still. Surgeons cut.\" [pause] \"Senior Surgeon, these days.\"",
        next("lore_2"), { play: [["+0.2", "osric", "sfx", "rockThud", 0.4]] }),
    lore_2: stage("\"We're not the cure, mind. There is no cure. We're only the knife.\"",
        [{ text: "\"What do you want from me?\"", outcomes: toStage("task") }]),
    task: stage("\"There's a matter. One of ours, Surgeon Garrick.\"",
        next("task_1"), { play: [[0.2, "osric", "mark", "..."]] }),
    task_1: stage("\"Steady hands, once. Best of us. Lately he talks to his scars, and saws at nothing in the night. And he laughs.\"",
        next("task_2")),
    task_2: stage("\"He was never chained, mind you. Never wore the iron. But since Altus fell, a man needn't be chained to go shackled.\"",
        next("task_3")),
    task_3: stage("\"I can't do it. Old friends, you understand. Put him to rest, before he puts that saw to someone who never asked for it.\"",
        [takeTask, notNow]),
    sent: stage("\"Last I saw him he was off past the stones, muttering at the crows.\" [pause] \"You'll know him by the laughing. Be quick about it. And be kind, if you can.\"",
        [{ text: "Leave him to his saw.", outcomes: end() }], { play: [[0.4, "osric", "walk", "hero"]] }),
    later: stage("\"No hurry. The dead keep, and so do I. Garrick, I fear, does not.\"",
        [{ text: "Leave.", outcomes: end() }]),
    again: stage("\"Back again. Garrick's still out there, laughing. Will you see to him?\"",
        [takeTask, { text: "\"Not now.\"", outcomes: end() }]),
    waiting: stage("\"Garrick still breathing? ...Then the night's not over. Past the stones, friend. Follow the laughing.\"",
        [{ text: "Leave.", outcomes: end() }]),

    // ---- Garrick is dead: the oath ----
    return: stage("\"Done, then.\" [pause] \"Poor Garrick. He'd have thanked you, once. Perhaps he did, at the end, in his way.\"",
        [{ text: "\"He said the song was a lie.\"", outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId: AMPUTATOR_QUEST } }, { type: "ADVANCE_STAGE", payload: { stageId: "gift" } }] }] }], { scene: { hold: 1.4 }, play: [[0, "hero", "walk", "osric"], [0.6, "osric", "look", "hero"], [0.8, "osric", "mark", "..."]] }),
    // the saw is the quest's reward (COMPLETE_QUEST just before): he hands it over here, sworn or not
    gift: stage("\"It always is.\" [pause] \"It's yours now. Mind the teeth. They've no loyalty to anyone.\"",
        next("offer"), { play: [[0.3, "osric", "walk", "hero"], [1, "hero", "sfx", "pickupSound", 0.6]] }),
    offer: stage("\"You've a steady hand, and you came back sane. That's two more than most. We could use you, iron and all: an orderly to start, a surgeon in time. Will you take the oath?\"",
        [takeOath, switchMember, notYet]),
    // a stranger (never sworn, or sworn once and gone): cool, and nothing to trade, but the oath is still offered
    offer_again: stage("\"You again.\" [pause] \"I don't trade with strangers, friend. Take the oath, and we'll talk.\"",
        [takeOath, retakeOath, renounce, shop, switchMember, { text: "\"Not yet.\"", outcomes: end() }]),
    not_yet: stage("\"Wise, perhaps. An oath's a heavier thing than a saw. I'll be here, among the stones.\"",
        [{ text: "Leave.", outcomes: end() }]),
    joined: stage("\"Ha! Welcome, Orderly.\"",
        next("joined_2"), { play: [[0.2, "osric", "hop"], [0.3, "hero", "mark", "!"]] }),
    joined_2: stage("\"Remember: we're not the cure, only the knife. And when your own iron starts to sing...\" [pause] \"Come find me. I'll make it quick.\"",
        [shop, { text: "Leave.", outcomes: end() }]),
    member: stage("\"Orderly. Still whole? Good. Keep it that way, as long as you can.\"",
        [shop, takeOath, retakeOath, renounce, switchMember, { text: "Leave.", outcomes: end() }]),
    // giving the oath back
    renounce_ask: stage("\"Give it back, would you?\" [pause] \"An oath's no shackle, friend. Walk away if you must. But you'll walk away no surgeon of ours.\"",
        [
            { text: "[Renounce] \"I'm done with the saw.\"", outcomes: [{ weight: 100, results: [{ type: "RENOUNCE_COVENANT", payload: { covenantId: COVENANT.id } }, { type: "ADVANCE_STAGE", payload: { stageId: "renounced" } }] }] },
            { text: "\"No. I'll keep it.\"", outcomes: toStage("member") }
        ]),
    renounced: stage("\"So be it. Keep the saw; I'll not take back a gift. Mind the graves on your way out.\"",
        [{ text: "Leave.", outcomes: end() }], { play: [[0, "osric", "mark", "..."]] }),
    rejoined: stage("\"Back to the saw, then. Welcome back, Orderly. From the bottom, mind. Rank's earned twice here.\"",
        [shop, { text: "Leave.", outcomes: end() }]),
};

export const amputatorOsric = {
    id: "amputator_osric",
    title: TITLE,
    imageSheet: "osricPortrait",
    personal: false,   // the world's story: in a party, the players near you are pulled in and vote on what is said (the oath is each player's own)
    tone: "cold",
    initialStage: opening,
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { osric: { met: true } },
    stages: STAGES
};

/* ---- Surgeon Garrick ---- */
const gStage = (text, decisions, extra = {}) => ({ displayText: "Surgeon Garrick", image: GARRICK_IMG, text, decisions, ...extra });
const GARRICK_STAGES = {
    g_meet: gStage("A thin man crouches in the grass with his back to you, sawing. Not at wood. At his own forearm, slow and patient, just above a ring of old scars. He is humming. The humming turns into a laugh.",
        next("g_2"), { sfx: "whispers", sfxVolume: 0.35, scene: { hold: 2.8, auto: true }, play: [[0, "garrick", "look", "away"], [0.3, "garrick", "shake", 0.7], [0.4, "garrick", "sfx", "stoneGrind", 0.4], [1.2, "garrick", "shake", 0.7], [1.3, "garrick", "sfx", "stoneGrind", 0.4], [2, "hero", "mark", "?"]] }),
    g_2: gStage("\"Osric sent you. Hah! Doctor Osric, Doctor Osric. Thinks I'm going shackled.\"",
        next("g_2b"), { play: [[0.2, "garrick", "mark", "!"]] }),
    g_2b: gStage("\"But listen. Listen! Can you hear it? The chain sings when you cut it. Every link, a little song.\"",
        next("g_3"), { play: [[0.4, "garrick", "mark", "note"]] }),
    // only now he gets up, turns round and comes over to you, and the battle music starts with it (and plays on into the fight)
    g_3: gStage("\"You've iron on you. Let me take it off, friend, I'm a surgeon. Only the hand. Hold still...\"",
        [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
                enemies: [{ id: "AMPUTATOR_GARRICK", levelOffset: 1 }],
                bgm: FIGHT_BGM,   // an ordinary fight: the battle music of wherever he is
                afterVictory: { encounterId: "amputator_garrick_fallen" }
            } }] }]
        }, { text: "Back away.", outcomes: toStage("back_away") }], { bgm: FIGHT_BGM, scene: { hold: 1.4 }, play: [[0, "garrick", "become", "garrickSprite"], [0.6, "garrick", "look", "hero"], [0.7, "garrick", "mark", "!"], [0.9, "garrick", "walk", "hero"]] }),
    back_away: backAway(GARRICK_IMG, "Surgeon Garrick"),
    // after the fight: he says it on his feet, and only then falls
    fallen: gStage("\"Tell Doctor Osric... the song was a lie.\"", next("fallen_2"),
        { bgm: "none", scene: { hold: 1, auto: true }, play: [[0, "garrick", "become", "garrickSprite"], [0, "garrick", "look", "hero"], [0, "hero", "look", "garrick"]] }),
    fallen_2: gStage("He sags into the grass, and the saw slips from his fingers. Then he is still.",
        [{ text: "Leave him to the grass.", outcomes: end([
            { type: "GRANT_MILESTONE", payload: { id: "garrick_slain" } },
            { type: "REMOVE_STORY_NPC", payload: { objectId: "GARRICK_NPC" } }
        ]) }], { scene: { hold: 1.4 }, play: [[0, "garrick", "fall"]] })
};

export const amputatorGarrick = {
    id: "amputator_garrick",
    title: "Surgeon Garrick",
    imageSheet: "garrickPortrait",
    personal: false,
    tone: "cold",
    initialStage: () => (has('garrick_slain') ? 'fallen' : 'g_meet'),
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { garrick: { met: true, find: ["GARRICK_NPC"], sprite: "garrickKneelSprite", at: [2, 0] } },   // (on his knees until he gets up: `become`)
    stages: GARRICK_STAGES
};

/* Played when the fight is won (START_BATTLE afterVictory) */
export const amputatorGarrickFallen = { ...amputatorGarrick, id: "amputator_garrick_fallen", initialStage: "fallen", cast: { garrick: { ...amputatorGarrick.cast.garrick, sprite: "garrickSprite" } } };
