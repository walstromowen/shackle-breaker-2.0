/* Act 3: where the stories of Mentoras (the Hooded Stranger), Nikolai and Jaeger come together (story/heroes.js says which outcome a player has, and who
   stands where). Here are the scenes that are not Nikolai's or the Stranger's own (those are in nikoli.js and hoodedStranger.js):

     codey            Codey back in the desert tent before the reunion: arms crossed, facing Mentoras across it (standoff); then in Mentoras's camp
                      by the Panzerian outpost: a nod; or, Mentoras taken ("pursuer"), the wrecked tent, Codey wounded, his signs, the quest
                      the_pursuer ("Jaeger").
     stranger_mark    the desert workshop once they have gone north: Codey's mark scratched into the anvil, and mountains under snow.
     pursuer          "pursuer": in the hoard of the catacombs, Jaeger and his prisoner; the fight (a boss, no escape), then pursuer_won.
     pursuer_won      Jaeger flees into the dark; the chains broken; Mentoras's thanks. He never blames the player: he does not know.

   Act III, "The Way Below" (the second half of the act: story/actDefinitions.js 3 `later`, quests heroes_council, storm_outpost, halls_below):
     COUNCIL_STAGES   "Around the Fire", in the Hooded Stranger's own conversation (hoodedStranger.js): the three of them at last (in "pursuer", Nikolai has just come in out of the snow on his brother's trail).
                      The artifact must go back where it was found: a rift in the ruins under the capital. Nikolai lets slip who went down there
                      with Mentoras (the king, Darius, and his son Jacob), and Mentoras goes quiet: nothing more of it is said. The capital is
                      shut, so they go under it: through the Panzerian halls under the mountains, where the Maulwurf, the Panzerians' digging
                      construct, was left. The way down is under the outpost by the camp. Ends with council_held: the world a step harder.
     outpost_storm    before the outpost's gate (story/storyAmbush.js, WorldManager.noticeCampOutpost): the gate's sentries; the three heroes
                      hold the walls and never join the player's fights. Won: outpost_breach.
     outpost_breach   through the gate (outpost_breached): the siege is on. The garrison inside the walls, its patrols, must be cut down to the
                      last; their fights cannot be fled, and a patrol leaves the map only beaten (encounters/outpostGarrison.js).
     outpost_yard     the last of the garrison down (story/storyAmbush.js outpostYardDue, on the next step inside the walls): the outpost's war
                      beast, a Panzerkamfer, is loosed on the player (no escape). Won: outpost_taken.
     outpost_taken    the outpost is theirs (outpost_stormed); Codey finds the iron hatch before the command tent (HALLS_HATCH).
     halls_hatch      the hatch: Nikolai at its lock (hatch_found); come back and it is open (hatch_open): the three hold the outpost above,
                      and send the player down alone. From then on the hatch is the way down (HALLS_HATCH_OPEN, into PANZERIAN_HALLS).
     (what waits in the halls, and the Maulwurf: maulwurf.js)

   Nobody ever vanishes in front of the player: whoever leaves does it as the scene tells it (REMOVE_STORY_NPC takes them off this player's map only).
   Voiced (shared/story/voiceLines.js): the narrator, the Stranger, Nikolai and Jaeger (a stage id ending _m1 is Mentoras, _n1 Nikolai). The world's: their story belongs to the world being played (story/worldStory.js);
   in a party the players near you are pulled in and vote. */
import { mentorasTaken, movedNorth, newRoad, has, heroesOutcome } from '../../heroes.js';
import { toStage, next } from '../stageKit.js';
import { poseImage } from '../../encounterPoses.js';

const end = (text = "Leave.", results = []) => [{ text, outcomes: [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }] }];
const CODEY_IMG = poseImage('codey', 'sign'), CODEY_SITS = poseImage('codey', 'watch');
// his side work, whenever there is nothing pressing: rerolling a weapon's temper for a fee (items/tempering.js)
const reforge = { text: "\"Can you rework a temper?\" (for a fee)", outcomes: [{ weight: 100, results: [{ type: "OPEN_TEMPERING", payload: { party: "all" } }, { type: "END_ENCOUNTER", payload: null }] }] };
const atEase = () => [reforge, ...end()];
const JAEGER_IMG = poseImage('jaeger', 'stand');
const STRANGER_IMG = poseImage('stranger', 'stand');
const NIKOLI_IMG = poseImage('nikoli', 'stand');   // (his own picture, as in nikoli.js)

export const codey = {
    id: "codey",
    title: "Codey",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    // the wrecked house is found once, for the world (mentoras_taken); after that Codey only points the way again
    initialStage: () => (has('dig_done') ? 'below_after' : has('maulwurf_awake') ? 'below' : !movedNorth() ? 'standoff' : mentorasTaken() ? (has('mentoras_taken') ? 'taken_waiting' : 'taken') : 'idle'),
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        codey: { met: true, find: ["CODEY_NPC", "CODEY_NPC_RIGHT", "CODEY_NPC_WOUNDED"], sprite: "nightbladeHeroSprite", at: [2, 0] },
        mentoras: { find: ["HOODED_STRANGER_NPC", "HOODED_STRANGER_NPC_LEFT"] }
    },
    stages: {
        // back from the kraken, in the desert tent, until the player hands in codey3 to the hooded man (hoodedStranger.js turnin_codey3)
        standoff: { displayText: "Codey", image: CODEY_IMG, text: "Codey stands across the tent from the hooded man, arms crossed. He does not take his eyes off him, not even for you.",
        scene: { hold: 1.4 },
        play: [[0.3, "camera", "on", "all"], [0.6, "codey", "look", "mentoras"], [1, "codey", "mark", "..."]], decisions: atEase() },
        idle: { displayText: "Codey", image: CODEY_IMG, text: "Codey sits with his back to the wall, facing the door. He gives you a short nod, and goes back to watching it.",
        scene: { hold: 1.4 },
        play: [[0.2, "codey", "look", "hero"], [0.6, "codey", "hop"], [1.4, "codey", "look", "DOWN"]], decisions: atEase() },
        // in the halls, by the Maulwurf (maulwurf.js); after the dig, camped at the mouth of its tunnel
        below: { displayText: "Codey", image: CODEY_SITS, text: "Codey has found the one place in the hangar with a wall behind it and a view of the gateway. He looks at the drill, and makes a face.",
        scene: { hold: 1.2 },
        play: [[0.2, "codey", "look", "hero"], [0.8, "codey", "mark", "..."]], decisions: atEase() },
        below_after: { displayText: "Codey", image: CODEY_SITS, text: "Codey sits at the mouth of the tunnel, facing down it, his knife across his knees. He makes room for you without turning round.",
        scene: { hold: 1.4 },
        play: [[0.4, "codey", "hop"], [0.8, "hero", "walk", "codey"]], decisions: atEase() },
        taken: { displayText: "The Tent", image: CODEY_IMG, ambience: "none", sfx: "whispers", sfxVolume: 0.4,
            text: "The tent flap hangs torn. Inside, frost has crept over everything: the anvil, the tools, the canvas walls. Someone fought here, and lost.",
            scene: { hold: 2.2, auto: true },
            play: [[0, "screen", "dark", 0.1, 0.45], [0.3, "hero", "mark", "!"], [0.8, "hero", "sfx", "ambushColdBreath", 0.5]],
            decisions: next("taken_2") },
        taken_2: { displayText: "Codey", image: CODEY_IMG,
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "camera", "on", "codey"], [0.8, "codey", "shake", 0.8], [1, "hero", "walk", "codey"], [2, "codey", "look", "hero"]],
            decisions: next("taken_3") },
        taken_3: { displayText: "Codey", image: CODEY_IMG,
            text: "A big man. A greatsword. A hood, drawn low. Hands bound at the wrist. Then a skull, and steps going down into the dark.",
            play: [[0, "codey", "hop"], ["+2", "codey", "mark", "..."]],
            decisions: end("\"I'll bring him back.\"", [
                { type: "GRANT_MILESTONE", payload: { id: "camp_heard" } },
                { type: "COMPLETE_QUEST", payload: { questId: "mentoras_camp", force: true } },
                { type: "START_QUEST", payload: { questId: "the_pursuer" } },
                { type: "GRANT_MILESTONE", payload: { id: "mentoras_taken" } }]) },
        taken_waiting: { displayText: "Codey", image: CODEY_IMG,
            text: "A skull. Steps, going down.",
            play: [[0, "codey", "look", "hero"], [0.3, "codey", "hop"]],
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { anvil: { met: true } },
    stages: {
        mark: { displayText: "The Anvil", image: STRANGER_IMG, ambience: "none",
            text: "A hand, fingers spread, then closed into a fist. Beneath it, mountains under snow.",
            scene: { hold: 1 },
            play: [[0.3, "hero", "walk", "anvil"], [0.8, "hero", "mark", "?"]],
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        jaeger: { find: ["JAEGER_CAPTOR"] },
        mentoras: { find: ["MENTORAS_CHAINED"] }
    },
    stages: {
        captive: { displayText: "Jaeger", image: JAEGER_IMG, bgm: "apexPredatorBgm",
            text: "Among the hoard, a broad man in dark Panzerian armour stands waiting, a greatsword in his hands. At his feet, chained and silent, kneels the hooded man.",
            scene: { hold: 2.6, auto: true },
            play: [[0, "mentoras", "look", "DOWN"], [0.3, "camera", "on", "jaeger"], [0.6, "jaeger", "look", "hero"], [1, "jaeger", "glow", "150, 205, 255"], [1.2, "hero", "mark", "!"]],
            decisions: next("captive_2") },
        captive_2: { displayText: "Nikolai", image: JAEGER_IMG, text: "\"You come. Good. Nikolai hate to wait.\"", decisions: next("captive_3") },
        captive_3: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"That is not Nikolai. ...Nikolai has fewer teeth.\"",
        play: [[0, "mentoras", "look", "hero"]], decisions: next("captive_4") },
        captive_4: { displayText: "Nikolai", image: JAEGER_IMG, text: "\"Quiet, Commander.\"",
        play: [[0, "jaeger", "look", "mentoras"], ["+0.8", "jaeger", "look", "hero"], ["+0.9", "jaeger", "sfx", "unsheathSwordSfx", 0.7]], decisions: [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: ["JAEGER_BOSS"], bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "pursuer_won" } } }] }]
        }] },
        // talked to again after he is freed, before the player has gone
        freed_again: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"Go on. I know the way back. I usually do.\"",
        play: [[0, "mentoras", "look", "hero"]], decisions: end() }
    }
};

export const pursuerWon = {
    id: "pursuer_won",
    title: "Jaeger",
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: "fled",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        jaeger: { find: ["JAEGER_CAPTOR"], sprite: "warlordHeroSprite", at: [2, 0] },
        mentoras: { find: ["MENTORAS_CHAINED"], sprite: "hoodedStrangerSprite", at: [3, 1] }
    },
    stages: {
        fled: { displayText: "Jaeger", image: JAEGER_IMG, bgm: "none",
            text: "",
            scene: { hold: 3.6, auto: true },
            play: [[0, "mentoras", "look", "DOWN"], [0, "jaeger", "shake", 0.8], [1.4, "jaeger", "back", ["jaeger", 2, 0]], [2, "jaeger", "run", "off"]],
            decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_CAPTOR" } }, { type: "ADVANCE_STAGE", payload: { stageId: "chains" } }] }] }] },
        chains: { displayText: "Mentoras", image: STRANGER_IMG,
            text: "\"You came. ...I did not expect anyone to.\" [pause] \"Thank you.\"",
            scene: { hold: 2.4 },
            play: [[0, "hero", "walk", "mentoras"], [1, "mentoras", "sfx", "chainSnap", 0.9], [1.1, "camera", "jolt"], [2.2, "mentoras", "look", "hero"]],
            decisions: end("Leave.", [
                { type: "COMPLETE_QUEST", payload: { questId: "the_pursuer", force: true } },   // (its rewards give "Around the Fire")
                { type: "START_QUEST", payload: { questId: "heroes_council" } },
                { type: "GRANT_MILESTONE", payload: { id: "pursuer_done" } }
            ]) }
    }
};

/* ==== Act III: "The Way Below" ==== */

// a stage spoken by one of them, or told: _m stages are Mentoras's words, _n Nikolai's (voiceLines.js SPEAKERS), the rest the narrator's
const say = (img, name) => (text, decisions, extra = {}) => ({ displayText: name, image: img, text, decisions, ...extra });
const told = say(STRANGER_IMG, "Around the Fire");
const mentoras = say(STRANGER_IMG, "Mentoras");
const nikoliSays = say(NIKOLI_IMG, "Nikolai");
const codeySigns = say(CODEY_IMG, "Codey");
const either = (id, yes, no) => [
    { text: "Continue.", conditions: [{ type: "has_milestone", id }], outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: yes } }] }] },
    { text: "Continue.", conditions: [{ type: "lacks_milestone", id }], outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: no } }] }] }
];

/* "Around the Fire": part of the Hooded Stranger's own conversation (hoodedStranger.js opens on it once what waited in the camp is over:
   story/heroes.js campSettled), so a party goes through it as one. Its stages are council_*; voiceLines.js reads a stage id ending _n1 as Nikolai's.
   Only what is needed is said: the expedition is named, and who was on it, and Mentoras goes quiet at his son's name; what became of Jacob, and what
   the voices are, are not said (docs/story.md). */
/** The council's first stage ("pursuer": Nikolai has just come in out of the snow, on his brother's trail: told once, for the world). */
export const councilOpening = () => (heroesOutcome() === 'pursuer' && !has('nikoli_arrived') ? (has('nikoli_met') ? 'council_arrived' : 'council_arrived_u') : 'council_sit_m1');
export const COUNCIL_STAGES = {
    // ---- "pursuer": Nikolai arrives ----
    council_arrived: told("There is a third man in the tent tonight. Nikolai came in out of the snow an hour ago, following his brother's tracks. They ended at this door. He has not stopped talking since.",
        next("council_arrived_n1"), { bgm: "none", scene: { hold: 2.6, auto: true }, play: [[0, "nikoli", "show"], [0, "codey", "show"], [0.2, "nikoli", "look", "stranger"], [0.4, "nikoli", "hop"], [0.9, "nikoli", "mark", "note"], [1.6, "stranger", "mark", "..."]] }),
    council_arrived_u: told("There is a third man in the tent tonight: a broad Panzerian with a gap-toothed grin, a greatsword across his knees. He came in out of the snow an hour ago, following tracks that ended at this door.",
        next("council_arrived_u_n1"), { bgm: "none", scene: { hold: 2.2, auto: true }, play: [[0, "nikoli", "show"], [0, "codey", "show"], [0.3, "camera", "on", "nikoli"], [0.8, "nikoli", "look", "hero"], [1, "nikoli", "mark", "!"]] }),
    council_arrived_u_n1: nikoliSays("\"Ah! You are one who free Commander from Nikolai's brother. Nikolai is Nikolai. Is pleasure.\"", next("council_arrived_n1")),
    council_arrived_n1: nikoliSays("\"Nikolai follow Jaeger's trail three days. Trail end here, at Commander's fire. Is not where Nikolai expect to find old friend.\"", next("council_arrived_m1")),
    council_arrived_m1: mentoras("\"It is not where I expected to be found. ...By either of you.\"", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
        { type: "GRANT_MILESTONE", payload: { id: "nikoli_arrived" } }, { type: "GRANT_MILESTONE", payload: { id: "nikoli_met" } },
        { type: "ADVANCE_STAGE", payload: { stageId: "council_sit_m1" } }] }] }]),

    // ---- the artifact ----
    council_sit_m1: mentoras("\"Sit. All of you.\" [pause] \"Nikolai, that means you.\"", [{ text: "Sit.", outcomes: [{ weight: 100, results: [
        { type: "ADVANCE_STAGE", payload: { stageId: "council_fire" } }] }] }], { ambience: "fireCrackle", scene: { hold: 0.6 }, play: [[0, "nikoli", "show"], [0, "codey", "show"], [0.2, "stranger", "look", "hero"], ["+0.8", "stranger", "look", "nikoli"]] }),
    council_fire: told("",
        next("council_fire_m1"), { bgm: "none", scene: { hold: 2.8, auto: true }, play: [[0, "nikoli", "show"], [0, "codey", "show"], [0, "camera", "on", "all"], [0.2, "hero", "walk", "stranger"], [1, "screen", "dark", 1, 0.3], [1, "stranger", "glow", "255, 170, 90"]] }),
    council_fire_m1: mentoras("\"The voices are louder every night. They come from somewhere. We all know where.\"", next("council_fire_n1")),
    council_fire_n1: nikoliSays("\"King's stone. In palace, in shrine king build for it.\"", next("council_fire_m2")),
    council_fire_m2: mentoras("\"I tried to break it once.\" [pause] \"It did not break. I did.\"", next("council_codey")),
    council_codey: codeySigns("",
        next("council_codey_m1"), { scene: { hold: 3, auto: true }, play: [[0, "camera", "on", "codey"], [0.3, "codey", "look", "stranger"], [0.6, "codey", "hop"], [1.2, "codey", "glow", "175, 120, 255", 1.6], [2, "codey", "hop"]] }),
    council_codey_m1: mentoras("\"He says it does not belong here. His people know who pays for it. He says put it back where it came from.\"", next("council_codey_n1"), { play: [[0, "camera", "on", "stranger"]] }),
    council_codey_n1: nikoliSays("\"Where it come from? Sky. Is falling star, da? Everybody know.\"", next("council_codey_m2")),
    council_codey_m2: mentoras("\"It fell.\" [pause] \"Not in our time. It was here long before there was an Altus for it to fall on.\"", next("council_lore")),

    // ---- the expedition: who went down, and the name he will not talk about ----
    council_lore: told("", next("council_lore_m1"), { scene: { hold: 2.4, auto: true }, play: [[0, "stranger", "look", "DOWN"], [0.4, "stranger", "mark", "..."]] }),
    council_lore_m1: mentoras("\"There are ruins under the capital. Older than the keep. Older than Altus. The old maps call them Infernus. Ten years ago the king went down to see what was left of it, and I went with him.\"", next("council_dead_m1")),
    council_dead_m1: mentoras("\"The world was simpler then. The dead stayed where you put them.\" [pause] \"Down there they got up off the floor. None of us had a word for it. We fought them because they were in front of us.\"", next("council_lore_m2")),
    council_lore_m2: mentoras("\"Deep under, there was a tear in the air. A rift. It hummed, the way the stone hums now. And the stone was lying before it, as if something had set it down.\"", next("council_lore_n1")),
    council_lore_n1: nikoliSays("\"Nikolai remember. King's expedition. Commander, king himself, Governor Darius. And the boy. Jacob.\"", next("council_quiet")),
    council_quiet: told("", next("council_quiet_n1"), { ambience: "fireCrackle", scene: { hold: 3, auto: true }, play: [[0, "stranger", "look", "away"], [0.8, "codey", "look", "stranger"], [2, "codey", "look", "DOWN"]] }),
    council_quiet_n1: nikoliSays("\"Nikolai was not there. Nikolai only hear.\" [pause] \"Nikolai is sorry, Commander. Nikolai talk too much.\"", next("council_quiet_m1")),
    council_quiet_m1: mentoras("[quietly] \"...You do.\"", next("council_quiet_2")),
    council_quiet_2: told("", next("council_plan_m1"), { scene: { hold: 3, auto: true }, play: [[0.4, "stranger", "mark", "..."], [1.4, "nikoli", "look", "DOWN"]] }),

    // ---- the plan: not through the capital, under it ----
    council_plan_m1: mentoras("\"The rift. If it is still there, the stone goes back through it. And the voices with it, I hope. That is the plan.\"", next("council_gwen_m1"), { play: [[0, "stranger", "look", "hero"]] }),
    // (the King's letter: gwenLetter.js)
    council_gwen_m1: mentoras("\"My wife is in there beside it.\" [pause] \"She comes out first.\"", next("council_plan_n1")),
    council_plan_n1: nikoliSays("\"Is good plan. Only one problem: capital. Walls shut, Arc Knights on every gate, and stair under keep, how you say... locked.\"", next("council_plan_m2")),
    council_plan_m2: mentoras("\"The king had the stair sealed when we came back up. Whatever is left of him would not let us near it.\"", next("council_plan_m3")),
    council_plan_m3: mentoras("\"So we do not go through the capital. We go under it.\"", next("council_plan_n2")),
    council_plan_n2: nikoliSays("\"Ha! Now Commander talk like Panzerian.\"", next("council_halls_n1"), { play: [[0.5, "nikoli", "hop"]] }),

    // ---- the Panzerian halls, and the Maulwurf ----
    council_halls_n1: nikoliSays("\"Under these mountains are halls of Panzeria. Pillars tall like mountain upside down. Rivers of fire. City of steam and iron. Nikolai's grandmother was born there.\"", next("council_halls_n2")),
    council_halls_n2: nikoliSays("\"In war, Panzerian engineers build machine to dig under walls of Altus. Big construct. They call it Maulwurf. Is mole, in Alterian.\"", next("council_halls_m1")),
    council_halls_m1: mentoras("\"A mole.\"", next("council_halls_n3"), { play: [[0, "stranger", "look", "nikoli"]] }),
    council_halls_n3: nikoliSays("\"Very big mole.\"", next("council_halls_n4")),
    council_halls_n4: nikoliSays("\"War end before Maulwurf finish digging. Is still down there, somewhere. And way down to halls is under that outpost.\"", next("council_halls_m2")),
    council_halls_m2: mentoras("\"Full of what is left of its garrison. Shackled, every one of them.\"", next("council_codey_2")),
    council_codey_2: codeySigns("", next("council_end_m1"), { scene: { hold: 2.8, auto: true }, play: [[0, "codey", "hop"], [0.3, "codey", "sfx", "rockThud", 0.3], [0.6, "codey", "hop"], [0.9, "codey", "sfx", "rockThud", 0.3], [1.4, "codey", "mark", "!"], [1.6, "codey", "walk", "hero"]] }),
    council_end_m1: mentoras("\"Then we take it. Meet us before its gate when you are ready, and we go in together. If it goes badly, keep going.\" [pause] \"...Good enough.\"", [{
        text: "\"Before the gate.\"",
        outcomes: [{ weight: 100, results: [
            { type: "COMPLETE_QUEST", payload: { questId: "heroes_council", force: true } },
            { type: "GRANT_MILESTONE", payload: { id: "nikoli_arrived" } },
            { type: "GRANT_MILESTONE", payload: { id: "council_held" } },   // the act's second half (story/actDefinitions.js 3 `later`)
            { type: "START_QUEST", payload: { questId: "storm_outpost" } },
            { type: "END_ENCOUNTER", payload: null }
        ] }]
    }])
};

/* The storming of the outpost by the camp (story/storyAmbush.js: before its gate, with storm_outpost under way). The three heroes are busy with the
   rest of the garrison: the player's fights are their own. A fight lost or not started: it plays again the next time the gate is reached. */
const stormTold = say(CODEY_IMG, "The Outpost"), hatchFound = say({ sheet: "objHallsHatch", col: 0, row: 0, size: 64 }, "Codey");
export const outpostStorm = {
    id: "outpost_storm",
    title: "The Outpost",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,
    tone: "cold",
    initialStage: "gate",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        mentoras: { find: ["HOODED_STRANGER_NPC", "HOODED_STRANGER_NPC_LEFT"], sprite: "hoodedStrangerSprite", at: [2, -1] },
        nikoli: { find: ["NIKOLI_NPC", "NIKOLI_NPC_WATCHING", "NIKOLI_NPC_REUNION"], sprite: "warlordHeroSprite", at: [2, 1] },
        codey: { find: ["CODEY_NPC", "CODEY_NPC_RIGHT"], sprite: "nightbladeHeroSprite", at: [3, 0] },
        foe1: { sprite: "frostbittenWarriorSprite", at: [8, -1], out: true },
        foe2: { sprite: "frostbittenWarriorSprite", at: [8, 1], out: true },
        foe3: { sprite: "frozenTrapperSprite", at: [9, 0], out: true }
    },
    stages: {
        gate: stormTold("Mentoras, Nikolai and Codey are waiting below the outpost's gate, as agreed. Up on the wall, nothing moves. Nikolai is grinning anyway.", next("gate_n1"), { bgm: "none", scene: { hold: 2.2, auto: true }, play: [[0.2, "camera", "on", "all"], [0.8, "mentoras", "look", "hero"], [1, "nikoli", "look", "hero"], [1.2, "nikoli", "hop"]] }),
        gate_n1: nikoliSays("\"Is good morning for it, da? Cold. Quiet. Nikolai go left, Commander go right, Codey go... wherever Codey go.\"", next("gate_m1"), { play: [["+1.2", "nikoli", "look", "codey"], ["+2", "nikoli", "look", "hero"]] }),
        gate_m1: mentoras("\"You take the gate. We keep the rest of them off you. If it goes badly, keep going.\"", next("gate_horn")),
        gate_horn: stormTold("A horn sounds on the wall. The gate's sentries come down to meet you, frost in their beards and nothing in their eyes, and the three of them are already gone into the smoke.", [
            { text: "Charge.", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
                enemies: ["FROSTBITTEN_WARRIOR", "FROSTBITTEN_WARRIOR", "FROZEN_TRAPPER"], afterVictory: { encounterId: "outpost_breach" }, bgm: "snowyMountainsBattleBgm" } }] }] },
            { text: "Not yet.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }
        ], { effect: "shake", scene: { hold: 2.6 }, play: [[0, "hero", "sfx", "frostbittenWarriorCry", 0.6], [0.2, "mentoras", "run", "off"], [0.3, "nikoli", "run", "off"], [0.3, "codey", "run", "off"], [0.9, "foe1", "come", [9, -1], [4, -1]], [1, "foe2", "come", [9, 1], [4, 1]], [1.1, "foe3", "come", [10, 0], [5, 0]], [1.2, "hero", "mark", "!"]] })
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        mentoras: { sprite: "hoodedStrangerSprite", at: [1, -1], out: true },
        foe1: { sprite: "frostbittenWarriorSprite", at: [2, 1] }
    },
    stages: {
        breach: stormTold("", next("breach_m1"), { bgm: "none", scene: { hold: 2.8, auto: true }, play: [[0, "foe1", "fall"], [0.2, "camera", "on", "all"], [0.8, "mentoras", "come", [-5, -1], [1, -1]], [1, "hero", "sfx", "frostbittenWarriorCry", 0.4], [1.4, "hero", "mark", "!"]] }),
        breach_m1: mentoras("\"Every one of them inside these walls, or they will be at our backs when we go below. Clear the yard. We hold the walls.\"", [{
            text: "Into the yard.",
            outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "outpost_breached" } }, { type: "END_ENCOUNTER", payload: null }] }]
        }], { play: [[0, "mentoras", "look", "hero"]] })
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        mentoras: { sprite: "hoodedStrangerSprite", at: [-1, -3] },
        tiger: { picture: { sheet: "sceneTiger", col: 0, row: 0, size: 96 }, at: [9, 0], out: true }
    },
    stages: {
        yard: stormTold("", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "outpost_garrison_cut" } }, { type: "ADVANCE_STAGE", payload: { stageId: "yard_beast" } }] }]
        }], { bgm: "none", scene: { hold: 2.4, auto: true }, play: [[0.3, "hero", "look", "mentoras"], [0.8, "mentoras", "look", "DOWN"], [1.4, "hero", "mark", "..."]] }),
        yard_beast: stormTold("", [{
            text: "Stand your ground.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: ["PANZERKAMFER"], bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "outpost_taken" } } }] }]
        }], { effect: "shake", image: { sheet: "panzerkamferPortrait", col: 0, row: 0, size: 192 }, scene: { hold: 3, auto: true }, play: [[0, "hero", "sfx", "chainSnap", 1], [0.4, "hero", "mark", "!"], [0.6, "tiger", "come", [9, 0], [3, 0]], [0.8, "camera", "on", "all"], [1, "tiger", "sfx", "panzerkamferCry", 1], [1.4, "camera", "jolt"]] })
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        hatch: { find: ["HALLS_HATCH"], prop: "HALLS_HATCH", at: [4, 2] },
        tiger: { picture: { sheet: "sceneTiger", col: 0, row: 0, size: 96 }, at: [3, 0] },
        nikoli: { sprite: "warlordHeroSprite", at: [-1, 1] },
        mentoras: { sprite: "hoodedStrangerSprite", at: [-1, -1] },
        codey: { sprite: "nightbladeHeroSprite", at: ["hatch", 2, 0], out: true }
    },
    stages: {
        taken: stormTold("", next("taken_n1"), { bgm: "none", scene: { hold: 3.6, auto: true }, play: [[0, "tiger", "shake", 0.8], [0.8, "tiger", "sink", 60, 0.8], [0.9, "tiger", "sfx", "bodyDrop", 1], [1, "camera", "jolt"], [1.4, "tiger", "gone"], [2, "nikoli", "look", "hero"], [2.2, "hero", "look", "nikoli"]] }),
        taken_n1: nikoliSays("\"Is ours! Nikolai always want outpost.\"", next("taken_m1"), { play: [[0, "nikoli", "hop"]] }),
        taken_m1: mentoras("[out of breath] \"...Good enough.\"", next("taken_2")),
        taken_2: hatchFound("", next("taken_n2"), { scene: { hold: 2.8, auto: true }, play: [[0, "codey", "show"], [0, "camera", "on", "codey"], [0.3, "codey", "hop"], [0.6, "hatch", "glow", "255, 170, 90", 2], [0.8, "codey", "mark", "!"], [1.2, "hero", "walk", "codey"]] }),
        taken_n2: nikoliSays("\"Da. Is there. Way down to halls.\"", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
            { type: "GRANT_MILESTONE", payload: { id: "outpost_stormed" } },
            { type: "COMPLETE_QUEST", payload: { questId: "storm_outpost", force: true } },   // (its rewards give "The Halls Below")
            { type: "END_ENCOUNTER", payload: null }
        ] }] }])
    }
};

/* The iron hatch in the outpost's yard (HALLS_HATCH, walked onto). Before the outpost is taken it is only iron; after, Nikolai at its lock. */
const HATCH_IMG = { sheet: "objHallsHatch", col: 0, row: 0, size: 64 };
const hatchTold = say(HATCH_IMG, "The Iron Hatch");
export const hallsHatch = {
    id: "halls_hatch",
    title: "The Iron Hatch",
    imageSheet: "objHallsHatch",
    personal: false,
    tone: "cold",
    initialStage: () => (!has('outpost_stormed') ? 'shut' : newRoad() && !has('hatch_open') ? 'north_key' : !has('hatch_found') ? 'hatch' : !has('hatch_open') ? 'opened' : 'waiting'),
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        hatch: { met: true },
        nikoli: { sprite: "warlordHeroSprite", at: ["hatch", 0, 2], out: true },
        mentoras: { sprite: "hoodedStrangerSprite", at: [-1, -1], out: true, walks: true }
    },
    stages: {
        // on the new road (roadNorth.js): the key was on the war beast's collar, and Mentoras goes down with the player
        north_key: hatchTold("The key turns as if somebody had oiled the lock this morning. The hatch swings up, and warm air breathes out of the dark, smelling of smoke and hot stone.", next("north_key_m1"), { scene: { hold: 2.6 }, play: [[0, "hero", "walk", "hatch"], [0.2, "hatch", "sfx", "lockClick", 0.8], [0.9, "hatch", "sfx", "chestCreak", 0.9], [1, "hatch", "become", "HALLS_HATCH_OPEN"], [1.2, "hatch", "glow", "255, 150, 70"], [1.4, "mentoras", "show"], [1.5, "mentoras", "walk", "hero"]] }),
        north_key_m1: mentoras("\"Once I stayed at the top of a hole like this one, and let somebody go down it without me.\" [pause] \"Not again. After you, or before you, but not behind.\"", end("\"Together, then.\"", [{ type: "GRANT_MILESTONE", payload: { id: "hatch_found" } }, { type: "GRANT_MILESTONE", payload: { id: "hatch_open" } }]), { play: [[0, "mentoras", "look", "DOWN"], [1, "mentoras", "look", "hero"]] }),
        shut: hatchTold("An iron hatch is set into the cobbles, the Panzerian tiger cast in it. It is shut fast.", end(), { scene: { hold: 1.6, auto: true }, play: [[0.2, "hero", "sfx", "stoneGrind", 0.4], [0.6, "hero", "mark", "..."]] }),
        hatch: hatchTold("Nikolai kneels at the hatch, working at its lock with a knife, a bit of wire and a great deal of muttering. Mentoras and Codey keep watch on the walls.", next("hatch_n1"), { scene: { hold: 2.4, auto: true }, play: [[0, "nikoli", "show"], [0.2, "nikoli", "look", "hatch"], [0.6, "nikoli", "sfx", "lockClick", 0.5], [1.4, "nikoli", "sfx", "lockClick", 0.5], [1.6, "nikoli", "mark", "anger"]] }),
        hatch_n1: nikoliSays("\"Panzerian lock. Very stubborn. Like Panzerian.\"", next("hatch_m1")),
        hatch_m1: mentoras("\"How long?\"", next("hatch_n2"), { play: [[0, "mentoras", "come", [-3, -2], [-1, -1]]] }),
        hatch_n2: nikoliSays("\"Nikolai need time. Go, rest, come back. When you come back, Nikolai open it.\" [pause] \"Probably.\"", end("Leave him to it.", [{ type: "GRANT_MILESTONE", payload: { id: "hatch_found" } }])),
        // back again: it is open, and the three stay above to hold the outpost
        opened: hatchTold("Iron clanks under the cobbles. Nikolai sits back on his heels as the hatch swings up, and warm air breathes out of the dark below, smelling of smoke and hot stone.", next("opened_n1"), { scene: { hold: 2.8, auto: true }, play: [[0, "nikoli", "show"], [0, "mentoras", "show"], [0.2, "nikoli", "look", "hatch"], [0.8, "hatch", "become", "HALLS_HATCH_OPEN"], [0.8, "nikoli", "sfx", "chestCreak", 0.9], [1, "hatch", "glow", "255, 150, 70"], [2, "nikoli", "hop"]] }),
        opened_n1: nikoliSays("\"Open! Nikolai tell you. Probably, Nikolai say. Probably is yes.\"", next("opened_m1")),
        opened_m1: mentoras("\"The garrison's stragglers are still in the hills. We hold the outpost, or there is nothing to come back up to.\"", next("opened_n2")),
        opened_n2: nikoliSays("\"You go down first. Find the Maulwurf. Big machine, like mole, nose of drill. You find it, Nikolai come and make it wake.\"", end("\"I'll find it.\"", [{ type: "GRANT_MILESTONE", payload: { id: "hatch_open" } }])),
        waiting: hatchTold("The hatch stands open. A ladder goes down into the warm dark.", end(), { scene: { hold: 0.6 }, play: [[0.2, "hatch", "glow", "255, 150, 70"]] })
    }
};
