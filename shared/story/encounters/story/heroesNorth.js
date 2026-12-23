/* Act 3: where the stories of Mentoras (the Hooded Stranger), Nikoli and Jaeger come together (story/heroes.js says which outcome a player has, and who
   stands where). Here are the scenes that are not Nikoli's or the Stranger's own (those are in nikoli.js and hoodedStranger.js):

     codey            Codey back in the desert tent before the reunion: arms crossed, facing Mentoras across it (standoff); then in Mentoras's camp
                      by the Panzerian outpost: a nod; or, Mentoras taken ("pursuer"), the wrecked tent, Codey wounded, his signs, the quest
                      the_pursuer ("Jaeger").
     stranger_mark    the desert workshop once they have gone north: Codey's mark scratched into the anvil, and mountains under snow.
     pursuer          "pursuer": in the hoard of the catacombs, Jaeger and his prisoner; the fight (a boss, no escape), then pursuer_won.
     pursuer_won      Jaeger flees into the dark; the chains broken; Mentoras's thanks. He never blames the player: he does not know.

   Act IV, "The Way Below" (story/actDefinitions.js 4, quests heroes_council, storm_outpost, halls_below):
     COUNCIL_STAGES   "Around the Fire", in the Hooded Stranger's own conversation (hoodedStranger.js): the three of them at last (in "pursuer", Nikoli has just come in out of the snow on his brother's trail).
                      The artifact must go back where it was found: a rift in the ruins under the capital. Nikoli lets slip who went down there
                      with Mentoras (the king, Darius, and his son Jacob), and Mentoras goes quiet: nothing more of it is said. The capital is
                      shut, so they go under it: through the Panzerian halls under the mountains, where the Maulwurf, the Panzerians' digging
                      construct, was left. The way down is under the outpost by the camp. Ends with council_held: act IV.
     outpost_storm    before the outpost's gate (story/storyAmbush.js, WorldManager.noticeCampOutpost): the gate's sentries; the three heroes
                      hold the walls and never join the player's fights. Won: outpost_breach.
     outpost_breach   through the gate (outpost_breached): the siege is on. The garrison inside the walls, its patrols, must be cut down to the
                      last; their fights cannot be fled, and a patrol leaves the map only beaten (encounters/outpostGarrison.js).
     outpost_yard     the last of the garrison down (story/storyAmbush.js outpostYardDue, on the next step inside the walls): the outpost's war
                      beast, a Panzerkamfer, is loosed on the player (no escape). Won: outpost_taken.
     outpost_taken    the outpost is theirs (outpost_stormed); Codey finds the iron hatch before the command tent (HALLS_HATCH).
     halls_hatch      the hatch: Nikoli at its lock (hatch_found); come back and it is open (hatch_open): the three hold the outpost above,
                      and send the player down alone. From then on the hatch is the way down (HALLS_HATCH_OPEN, into PANZERIAN_HALLS).
     maulwurf         in the hangar of the halls, behind the great gate (generators/hallsGenerator.js): the Maulwurf, cold (maulwurf_found).

   Nobody ever vanishes in front of the player: whoever leaves does it as the scene tells it (REMOVE_STORY_NPC takes them off this player's map only).
   Voiced (shared/story/voiceLines.js): the narrator, the Stranger, Nikoli and Jaeger (a stage id ending _m1 is Mentoras, _n1 Nikoli). The world's: their story belongs to the world being played (story/worldStory.js);
   in a party the players near you are pulled in and vote. */
import { mentorasTaken, movedNorth, has, heroesOutcome } from '../../heroes.js';
import { toStage, next } from '../stageKit.js';

const end = (text = "Leave.", results = []) => [{ text, outcomes: [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }] }];
const CODEY_IMG = { sheet: "nightbladeHeroPortrait", col: 0, row: 0 };
// his side work, whenever there is nothing pressing: rerolling a weapon's temper for a fee (items/tempering.js)
const reforge = { text: "\"Can you rework a temper?\" (for a fee)", outcomes: [{ weight: 100, results: [{ type: "OPEN_TEMPERING", payload: { party: "all" } }, { type: "END_ENCOUNTER", payload: null }] }] };
const atEase = () => [reforge, ...end()];
const JAEGER_IMG = { sheet: "warlordHeroPortrait", col: 0, row: 0 };
const STRANGER_IMG = { sheet: "encounter_hooded_stranger", col: 0, row: 0 };
const NIKOLI_IMG = { sheet: "warlordHeroPortrait", col: 0, row: 0 };   // (his own picture, as in nikoli.js)

export const codey = {
    id: "codey",
    title: "Codey",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    // the wrecked house is found once, for the world (mentoras_taken); after that Codey only points the way again
    initialStage: () => (!movedNorth() ? 'standoff' : mentorasTaken() ? (has('mentoras_taken') ? 'taken_waiting' : 'taken') : 'idle'),
    stages: {
        // back from the kraken, in the desert tent, until the player hands in codey3 to the hooded man (hoodedStranger.js turnin_codey3)
        standoff: { displayText: "Codey", image: CODEY_IMG, text: "Codey stands across the tent from the hooded man, arms crossed. He does not take his eyes off him, not even for you.", decisions: atEase() },
        idle: { displayText: "Codey", image: CODEY_IMG, text: "Codey sits with his back to the wall, facing the door. He gives you a short nod, and goes back to watching it.", decisions: atEase() },
        taken: { displayText: "The Tent", image: CODEY_IMG, ambience: "none", sfx: "whispers", sfxVolume: 0.4,
            text: "The tent flap hangs torn. Inside, frost has crept over everything: the anvil, the tools, the canvas walls. Someone fought here, and lost.",
            decisions: next("taken_2") },
        taken_2: { displayText: "Codey", image: CODEY_IMG,
            text: "Codey sits against the far wall, one arm held tight to his side. He is bleeding, and does not seem to care. He raises his hands as you come in.",
            decisions: next("taken_3") },
        taken_3: { displayText: "Codey", image: CODEY_IMG,
            text: "He signs slowly. A big man. A greatsword. A hood, drawn low. Hands bound at the wrist. Then a skull, and steps going down into the dark.",
            decisions: end("\"I'll bring him back.\"", [
                { type: "GRANT_MILESTONE", payload: { id: "camp_heard" } },
                { type: "COMPLETE_QUEST", payload: { questId: "mentoras_camp", force: true } },
                { type: "START_QUEST", payload: { questId: "the_pursuer" } },
                { type: "GRANT_MILESTONE", payload: { id: "mentoras_taken" } }]) },
        taken_waiting: { displayText: "Codey", image: CODEY_IMG,
            text: "Codey has not moved from the wall. When he sees you, he signs the skull and the steps again, slower.",
            decisions: atEase() }
    }
};

export const strangerMark = {
    id: "stranger_mark",
    title: "The Anvil",
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: "mark",
    stages: {
        mark: { displayText: "The Anvil", image: STRANGER_IMG, ambience: "none",
            text: "The forge is cold. Scratched into the anvil is a mark you have seen before: a hand, fingers spread, then closed into a fist. Beneath it, a crude drawing of mountains under snow.",
            decisions: end() }
    }
};

export const pursuer = {
    id: "pursuer",
    title: "Jaeger",
    imageSheet: "warlordHeroPortrait",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: () => (has('pursuer_done') ? 'freed_again' : 'captive'),
    stages: {
        captive: { displayText: "Jaeger", image: JAEGER_IMG, bgm: "apexPredatorBgm",
            text: "Among the hoard, a broad man in dark Panzerian armour stands waiting, a greatsword in his hands. At his feet, chained and silent, kneels the hooded man.",
            decisions: next("captive_2") },
        captive_2: { displayText: "Nikoli", image: JAEGER_IMG, text: "\"You come. Good. Nikoli hate to wait.\"", decisions: next("captive_3") },
        captive_3: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"That is not Nikoli. ...Nikoli has fewer teeth.\"", decisions: next("captive_4") },
        captive_4: { displayText: "Nikoli", image: JAEGER_IMG, text: "\"Quiet, Commander.\"", decisions: [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: ["JAEGER_BOSS"], bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "pursuer_won" } } }] }]
        }] },
        // talked to again after he is freed, before the player has gone
        freed_again: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"Go on. I know the way back. I usually do.\"", decisions: end() }
    }
};

export const pursuerWon = {
    id: "pursuer_won",
    title: "Jaeger",
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: "fled",
    stages: {
        fled: { displayText: "Jaeger", image: JAEGER_IMG, bgm: "none",
            text: "He staggers back between the graves, frost bleeding from his wounds, and is gone into the dark.",
            decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_CAPTOR" } }, { type: "ADVANCE_STAGE", payload: { stageId: "chains" } }] }] }] },
        chains: { displayText: "Mentoras", image: STRANGER_IMG,
            text: "You break the chains. The hooded man rises slowly, rubbing his wrists. \"You came. ...I did not expect anyone to.\" [pause] \"Thank you.\"",
            decisions: end("Leave.", [
                { type: "COMPLETE_QUEST", payload: { questId: "the_pursuer", force: true } },   // (its rewards give "Around the Fire")
                { type: "START_QUEST", payload: { questId: "heroes_council" } },
                { type: "GRANT_MILESTONE", payload: { id: "pursuer_done" } }
            ]) }
    }
};

/* ==== Act IV: "The Way Below" ==== */

// a stage spoken by one of them, or told: _m stages are Mentoras's words, _n Nikoli's (voiceLines.js SPEAKERS), the rest the narrator's
const say = (img, name) => (text, decisions, extra = {}) => ({ displayText: name, image: img, text, decisions, ...extra });
const told = say(STRANGER_IMG, "Around the Fire");
const mentoras = say(STRANGER_IMG, "Mentoras");
const nikoliSays = say(NIKOLI_IMG, "Nikoli");
const codeySigns = say(CODEY_IMG, "Codey");
const either = (id, yes, no) => [
    { text: "Continue.", conditions: [{ type: "has_milestone", id }], outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: yes } }] }] },
    { text: "Continue.", conditions: [{ type: "lacks_milestone", id }], outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: no } }] }] }
];

/* "Around the Fire": part of the Hooded Stranger's own conversation (hoodedStranger.js opens on it once what waited in the camp is over:
   story/heroes.js campSettled), so a party goes through it as one. Its stages are council_*; voiceLines.js reads a stage id ending _n1 as Nikoli's.
   Only what is needed is said: the expedition is named, and who was on it, and Mentoras goes quiet at his son's name; how Jacob died, and what
   the voices are, are not said (docs/story.md). */
/** The council's first stage ("pursuer": Nikoli has just come in out of the snow, on his brother's trail: told once, for the world). */
export const councilOpening = () => (heroesOutcome() === 'pursuer' && !has('nikoli_arrived') ? (has('nikoli_met') ? 'council_arrived' : 'council_arrived_u') : 'council_sit_m1');
export const COUNCIL_STAGES = {
    // ---- "pursuer": Nikoli arrives ----
    council_arrived: told("There is a third man in the tent tonight. Nikoli came in out of the snow an hour ago, following his brother's tracks. They ended at this door. He has not stopped talking since.",
        next("council_arrived_n1"), { bgm: "none" }),
    council_arrived_u: told("There is a third man in the tent tonight: a broad Panzerian with a gap-toothed grin, a greatsword across his knees. He came in out of the snow an hour ago, following tracks that ended at this door.",
        next("council_arrived_u_n1"), { bgm: "none" }),
    council_arrived_u_n1: nikoliSays("\"Ah! You are one who free Commander from Nikoli's brother. Nikoli is Nikoli. Is pleasure.\"", next("council_arrived_n1")),
    council_arrived_n1: nikoliSays("\"Nikoli follow Jaeger's trail three days. Trail end here, at Commander's fire. Is not where Nikoli expect to find old friend.\"", next("council_arrived_m1")),
    council_arrived_m1: mentoras("\"It is not where I expected to be found. ...By either of you.\"", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
        { type: "GRANT_MILESTONE", payload: { id: "nikoli_arrived" } }, { type: "GRANT_MILESTONE", payload: { id: "nikoli_met" } },
        { type: "ADVANCE_STAGE", payload: { stageId: "council_sit_m1" } }] }] }]),

    // ---- the artifact ----
    council_sit_m1: mentoras("\"Sit. All of you.\" [pause] \"Nikoli, that means you.\"", [{ text: "Sit.", outcomes: [{ weight: 100, results: [
        { type: "ADVANCE_STAGE", payload: { stageId: "council_fire" } }] }] }], { ambience: "fireCrackle" }),
    council_fire: told("The fire has burned low. Mentoras sits closest to it, Nikoli across from him with his greatsword over his knees, and Codey with his back to the wall, facing the door, as always.",
        next("council_fire_m1"), { bgm: "none" }),
    council_fire_m1: mentoras("\"The voices are louder every night. They come from somewhere. We all know where.\"", next("council_fire_n1")),
    council_fire_n1: nikoliSays("\"King's stone. In palace, in shrine king build for it.\"", next("council_fire_m2")),
    council_fire_m2: mentoras("\"I tried to break it once.\" [pause] \"It did not break. I did.\"", next("council_codey")),
    council_codey: codeySigns("Codey has been listening. He raises his hands, presses them together, then draws them slowly apart, like tearing cloth. One hand pushes something small through the gap. The gap closes.",
        next("council_codey_m1")),
    council_codey_m1: mentoras("\"He says it does not belong here. Every day it stays, his people pay for it. He says put it back where it came from.\"", next("council_codey_n1")),
    council_codey_n1: nikoliSays("\"Where it come from? Sky. Is falling star, da? Everybody know.\"", next("council_codey_m2")),
    council_codey_m2: mentoras("\"It fell.\" [pause] \"It did not land where you think.\"", next("council_lore")),

    // ---- the expedition: who went down, and the name he will not talk about ----
    council_lore: told("Mentoras is quiet for a while. When he speaks again it is to the fire, not to any of you.", next("council_lore_m1")),
    council_lore_m1: mentoras("\"There are ruins under the capital. Older than the keep. Older than Altus. The night the stars fell, the light went down into them, and the king sent us down after it.\"", next("council_lore_m2")),
    council_lore_m2: mentoras("\"Deep under, there was a tear in the air. A rift. It hummed, the way the stone hums now. And the stone was lying before it, as if something had set it down.\"", next("council_lore_n1")),
    council_lore_n1: nikoliSays("\"Nikoli remember. King's expedition. Commander, king himself, Governor Darius. And the boy. Jacob.\"", next("council_quiet")),
    council_quiet: told("Mentoras says nothing. The fire pops. Codey looks at him, and then away.", next("council_quiet_n1"), { ambience: "fireCrackle" }),
    council_quiet_n1: nikoliSays("\"Nikoli was not there. Nikoli only hear.\" [pause] \"Nikoli is sorry, Commander. Nikoli talk too much.\"", next("council_quiet_m1")),
    council_quiet_m1: mentoras("[quietly] \"...You do.\"", next("council_quiet_2")),
    council_quiet_2: told("For a long while, nobody says anything at all.", next("council_plan_m1")),

    // ---- the plan: not through the capital, under it ----
    council_plan_m1: mentoras("\"The rift. If it is still there, the stone goes back through it. And the voices with it, I hope. That is the plan.\"", next("council_plan_n1")),
    council_plan_n1: nikoliSays("\"Is good plan. Only one problem: capital. Walls shut, Arc Knights on every gate, and stair under keep, how you say... locked.\"", next("council_plan_m2")),
    council_plan_m2: mentoras("\"The king had the stair sealed when we came back up. Whatever is left of him would not let us near it.\"", next("council_plan_m3")),
    council_plan_m3: mentoras("\"So we do not go through the capital. We go under it.\"", next("council_plan_n2")),
    council_plan_n2: nikoliSays("\"Ha! Now Commander talk like Panzerian.\"", next("council_halls_n1")),

    // ---- the Panzerian halls, and the Maulwurf ----
    council_halls_n1: nikoliSays("\"Under these mountains are halls of Panzeria. Pillars tall like mountain upside down. Rivers of fire. City of steam and iron. Nikoli's grandmother was born there.\"", next("council_halls_n2")),
    council_halls_n2: nikoliSays("\"In war, Panzerian engineers build machine to dig under walls of Altus. Big construct. They call it Maulwurf. Is mole, in Alterian.\"", next("council_halls_m1")),
    council_halls_m1: mentoras("\"A mole.\"", next("council_halls_n3")),
    council_halls_n3: nikoliSays("\"Very big mole.\"", next("council_halls_n4")),
    council_halls_n4: nikoliSays("\"War end before Maulwurf finish digging. Is still down there, somewhere. And way down to halls is under that outpost.\"", next("council_halls_m2")),
    council_halls_m2: mentoras("\"Full of what is left of its garrison. Shackled, every one of them.\"", next("council_codey_2")),
    council_codey_2: codeySigns("Codey taps the floor twice, then points through the canvas toward the outpost's walls. He is already on his feet.", next("council_end_m1")),
    council_end_m1: mentoras("\"Then we take it. Meet us before its gate when you are ready, and we go in together. If it goes badly, keep going.\" [pause] \"...Good enough.\"", [{
        text: "\"Before the gate.\"",
        outcomes: [{ weight: 100, results: [
            { type: "COMPLETE_QUEST", payload: { questId: "heroes_council", force: true } },
            { type: "GRANT_MILESTONE", payload: { id: "nikoli_arrived" } },
            { type: "GRANT_MILESTONE", payload: { id: "council_held" } },   // act IV (story/actDefinitions.js)
            { type: "START_QUEST", payload: { questId: "storm_outpost" } },
            { type: "END_ENCOUNTER", payload: null }
        ] }]
    }])
};

/* The storming of the outpost by the camp (story/storyAmbush.js: before its gate, with storm_outpost under way). The three heroes are busy with the
   rest of the garrison: the player's fights are their own. A fight lost or not started: it plays again the next time the gate is reached. */
const stormTold = say(CODEY_IMG, "The Outpost");
export const outpostStorm = {
    id: "outpost_storm",
    title: "The Outpost",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,
    tone: "cold",
    initialStage: "gate",
    stages: {
        gate: stormTold("Mentoras, Nikoli and Codey are waiting below the outpost's gate, as agreed. Up on the wall, nothing moves. Nikoli is grinning anyway.", next("gate_n1"), { bgm: "none" }),
        gate_n1: nikoliSays("\"Is good morning for it, da? Cold. Quiet. Nikoli go left, Commander go right, Codey go... wherever Codey go.\"", next("gate_m1")),
        gate_m1: mentoras("\"You take the gate. We keep the rest of them off you. If it goes badly, keep going.\"", next("gate_horn")),
        gate_horn: stormTold("A horn sounds on the wall. The gate's sentries come down to meet you, frost in their beards and nothing in their eyes, and the three of them are already gone into the smoke.", [
            { text: "Charge.", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
                enemies: ["FROSTBITTEN_WARRIOR", "FROSTBITTEN_WARRIOR", "FROZEN_TRAPPER"], afterVictory: { encounterId: "outpost_breach" }, bgm: "snowyMountainsBattleBgm" } }] }] },
            { text: "Not yet.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }
        ], { effect: "shake" })
    }
};

/* Through the gate: the siege is on. Every one of the garrison inside the walls is to be cut down (encounters/outpostGarrison.js), and only then does
   the war beast come (outpost_yard). */
export const outpostBreach = {
    id: "outpost_breach",
    title: "The Outpost",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,
    tone: "cold",
    initialStage: "breach",
    stages: {
        breach: stormTold("The last of the gate's sentries goes down in the gateway, and the gate is yours. Beyond it the yard is all smoke and horns. The garrison is waking.", next("breach_m1"), { bgm: "none" }),
        breach_m1: mentoras("\"Every one of them inside these walls, or they will be at our backs when we go below. Clear the yard. We hold the walls.\"", [{
            text: "Into the yard.",
            outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "outpost_breached" } }, { type: "END_ENCOUNTER", payload: null }] }]
        }])
    }
};

/* The garrison cut down: the war beast. No escape: it is between the player and the way back out. */
export const outpostYard = {
    id: "outpost_yard",
    title: "The Outpost",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,
    tone: "cold",
    initialStage: "yard",
    stages: {
        yard: stormTold("The last of the garrison lies in the snow, and for a moment the yard is quiet. Mentoras leans on the foot of the north stair, breathing hard. Somewhere in the smoke Nikoli is laughing.", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "outpost_garrison_cut" } }, { type: "ADVANCE_STAGE", payload: { stageId: "yard_beast" } }] }]
        }], { bgm: "none" }),
        yard_beast: stormTold("Then a chain snaps. Out from behind the tents comes something huge and striped, in plate rimed with frost: the outpost's war beast, a Panzerkamfer. It has seen you.", [{
            text: "Stand your ground.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: ["PANZERKAMFER"], bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "outpost_taken" } } }] }]
        }], { effect: "shake" })
    }
};

/* The outpost is theirs: the hatch to the halls. */
export const outpostTaken = {
    id: "outpost_taken",
    title: "The Outpost",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,
    tone: "cold",
    initialStage: "taken",
    stages: {
        taken: stormTold("The beast goes down hard, and the yard goes quiet. What is left of the garrison has fled over the walls, or lies where it fell.", next("taken_n1"), { bgm: "none" }),
        taken_n1: nikoliSays("\"Is ours! Nikoli always want outpost.\"", next("taken_m1")),
        taken_m1: mentoras("[out of breath] \"...Good enough.\"", next("taken_2")),
        taken_2: codeySigns("Codey crouches on the cobbles before the command tent and brushes the snow away. Under it is iron: a great round hatch, the Panzerian tiger cast in it, pouncing.", next("taken_n2")),
        taken_n2: nikoliSays("\"Da. Is there. Way down to halls.\"", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
            { type: "GRANT_MILESTONE", payload: { id: "outpost_stormed" } },
            { type: "COMPLETE_QUEST", payload: { questId: "storm_outpost", force: true } },   // (its rewards give "The Halls Below")
            { type: "END_ENCOUNTER", payload: null }
        ] }] }])
    }
};

/* The iron hatch in the outpost's yard (HALLS_HATCH, walked onto). Before the outpost is taken it is only iron; after, Nikoli at its lock. */
const HATCH_IMG = { sheet: "objHallsHatch", col: 0, row: 0 };
const hatchTold = say(HATCH_IMG, "The Iron Hatch");
export const hallsHatch = {
    id: "halls_hatch",
    title: "The Iron Hatch",
    imageSheet: "objHallsHatch",
    personal: false,
    tone: "cold",
    initialStage: () => (!has('outpost_stormed') ? 'shut' : !has('hatch_found') ? 'hatch' : !has('hatch_open') ? 'opened' : 'waiting'),
    stages: {
        shut: hatchTold("An iron hatch is set into the cobbles, the Panzerian tiger cast in it. It is shut fast.", end()),
        hatch: hatchTold("Nikoli kneels at the hatch, working at its lock with a knife, a bit of wire and a great deal of muttering. Mentoras and Codey keep watch on the walls.", next("hatch_n1")),
        hatch_n1: nikoliSays("\"Panzerian lock. Very stubborn. Like Panzerian.\"", next("hatch_m1")),
        hatch_m1: mentoras("\"How long?\"", next("hatch_n2")),
        hatch_n2: nikoliSays("\"Nikoli need time. Go, rest, come back. When you come back, Nikoli open it.\" [pause] \"Probably.\"", end("Leave him to it.", [{ type: "GRANT_MILESTONE", payload: { id: "hatch_found" } }])),
        // back again: it is open, and the three stay above to hold the outpost
        opened: hatchTold("Iron clanks under the cobbles. Nikoli sits back on his heels as the hatch swings up, and warm air breathes out of the dark below, smelling of smoke and hot stone.", next("opened_n1")),
        opened_n1: nikoliSays("\"Open! Nikoli tell you. Probably, Nikoli say. Probably is yes.\"", next("opened_m1")),
        opened_m1: mentoras("\"The garrison's stragglers are still in the hills. We hold the outpost, or there is nothing to come back up to.\"", next("opened_n2")),
        opened_n2: nikoliSays("\"You go down first. Find the Maulwurf. Big machine, like mole, nose of drill. You find it, Nikoli come and make it wake.\"", end("\"I'll find it.\"", [{ type: "GRANT_MILESTONE", payload: { id: "hatch_open" } }])),
        waiting: hatchTold("The hatch stands open. A ladder goes down into the warm dark.", end())
    }
};

/* The Maulwurf (MAULWURF, in the hangar of the Panzerian halls, behind the great gate). Found, it is cold: it will take Nikoli to wake it. */
const MAULWURF_IMG = { sheet: "objMaulwurf", col: 0, row: 0 };
const maulwurfTold = say(MAULWURF_IMG, "The Maulwurf");
export const maulwurf = {
    id: "maulwurf",
    title: "The Maulwurf",
    imageSheet: "objMaulwurf",
    personal: false,
    tone: "cold",
    initialStage: () => (has('maulwurf_found') ? 'again' : 'found'),
    stages: {
        found: maulwurfTold("In the middle of the hangar, under a skin of soot, it waits: a great iron mole on its treads, its nose one long spiral drill, brass stacks rising from its back. The Maulwurf.", next("found_2")),
        found_2: maulwurfTold("Its boiler is cold and its gauges are dead. On its flank the Panzerian tiger is cast in the iron, and under it, scratched deep by some hand long gone, one word: Altus.",
            end("Go back up for Nikoli.", [{ type: "GRANT_MILESTONE", payload: { id: "maulwurf_found" } }])),
        again: maulwurfTold("The Maulwurf sleeps on its treads, cold. It will take Nikoli's hands to wake it.", end())
    }
};
