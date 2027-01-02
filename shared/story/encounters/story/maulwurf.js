/* The end of act III, in the Panzerian halls: Jaeger on the Great Bridge, the waking of the Maulwurf, and the dig (docs/story.md; quests the_maulwurf,
   waking_the_maulwurf and the_dig). Who stands where in the halls: generators/hallsGenerator.js storyObjects.

     jaeger_bridge       on the Great Bridge between the great gate and the hangar (story/storyAmbush.js jaegerBridgeDue): Jaeger, going shackled,
                         and two Arc Knights at his side, the king's own, who broke Panzeria's armies in the war. Why they stand with him is asked
                         and half answered: one voice, in all of them. The boss fight (JAEGER_SHACKLED and two ARC_KNIGHT_ESCORT, no escape).
     jaeger_bridge_won   the knights go out with him (`fallsWith`), and he is himself for a while. He has the Maulwurf's heart. He goes to sit by the
                         machine and asks for his brother (jaeger_halls_won).
     outpost_return      back up in the outpost's yard with the Maulwurf found (storyAmbush.js outpostReturnDue): Nikolai goes down (nikoli_down).
     nikoli_halls        Nikolai in the hangar: the brothers face to face, and the player decides (maulwurf_heart, and jaeger_spared or jaeger_dead);
                         then what the boiler wants, and the wait for it.
     jaeger_halls        Jaeger: by the machine, waiting; or, spared, in the hangar's gateway, holding the bridge.
     great_forge         the great forge in the foundry, and the smith grown into it (great_forge_won: maulwurf_fire).
     halls_cistern       the cistern in the clan halls, and the engine that guards it (halls_cistern_won: maulwurf_water).
     maulwurf            the machine: found (maulwurf_found), waited on, woken (maulwurf_awake: Mentoras and Codey come down, the outpost is given up),
                         boarded: the dig begins.
     dig_kennels, dig_engines, dig_deep   after each of the dig's three fights, the next: no rest between them (afterVictory). A fight lost: the
                         dig begins again from the Maulwurf.
                         dig_deep ends in the rift: the Maulwurf comes out of it in Namuh, and puts the party down there (dig_done, namuh_reached).
                         The main quest ends there for now; what comes after is to be written (docs/story.md). A world begun before the world map
                         has no Namuh, and there they stop at the steps.
     maulwurf_landed     the Maulwurf where it came out (world/namuhSites.js), the others aboard: the way back up to the outpost, so that nobody is
                         shut in behind the Glass Glacier.
     maulwurf_tunnel     afterwards, in the Maulwurf's place in the hangar: its tunnel, the way (back) to Namuh.

   Kept back, on purpose: whose voice it is, what the king has become, what is at the bottom of the steps, and what it was in the magic that did this
   to everyone. Of Jacob, Mentoras says one true sentence. Stage ids ending _m1 are Mentoras's, _n1 Nikolai's, _j1 Jaeger's (voiceLines.js). */
import { has, newRoad } from '../../heroes.js';
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { poseImage } from '../../encounterPoses.js';
import { worldHasNamuh } from '../../../world/worldMap.js';
import { next, END, say, act, go, grant, on, off, end, story } from '../stageKit.js';

const CODEY_IMG = poseImage('codey', 'sign'), JAEGER_IMG = poseImage('jaeger', 'stand'), JAEGER_SITS = poseImage('jaeger', 'sit');
const NIKOLI_IMG = poseImage('nikoli', 'stand'), STRANGER_IMG = poseImage('stranger', 'stand');
const TAKEN_IMG = { sheet: "jaegerShackledBattle", col: 0, row: 0 };   // Jaeger with the voice in him
const MAULWURF_IMG = { sheet: "objMaulwurf", col: 0, row: 0, size: 192 };
const jaegerSays = say(JAEGER_IMG, "Jaeger"), nikoliSays = say(NIKOLI_IMG, "Nikolai"), mentoras = say(STRANGER_IMG, "Mentoras"), codeySigns = say(CODEY_IMG, "Codey");
const BEAST_QUEST = "panzerian_war_beast";   // (Nikolai's old errand, nikoli.js: it can still be handed in to him here)
const beastDone = () => { const q = gameState.quests || {}; return !!(q.active && q.active[BEAST_QUEST]) && QuestModel.checkCompletion(gameState, BEAST_QUEST); };
const fight = (text, payload) => [act(text, [{ type: "START_BATTLE", payload: { noEscape: true, bgm: "caveBattleBgm", ...payload } }])];

/* ---- Jaeger on the Great Bridge ---- */
const KNIGHT_IMG = poseImage('arc_knight', 'gate');
const takenTold = say(TAKEN_IMG, "The Great Bridge"), takenSays = say(TAKEN_IMG, "Jaeger"), bridgeTold = say(JAEGER_IMG, "The Great Bridge"), knightsTold = say(KNIGHT_IMG, "The Great Bridge");
export const jaegerBridge = story("jaeger_bridge", "The Great Bridge", "warlordHeroPortrait", "three", {
    three: knightsTold("Three figures stand across the bridge, black against the fire below. The two on the outside wear plate that burns along its edges. Arc Knights. The king's own, who broke Panzeria's armies in the war.",
        next("between"), { bgm: "none", ambience: "none", scene: { hold: 2.6, auto: true }, play: [[0.2, "camera", "on", "jaeger"], [0.4, "knight1", "glow", "255, 130, 50"], [0.4, "knight2", "glow", "255, 130, 50"], [1.2, "hero", "mark", "!"]] }),
    between: takenTold("", [
        act("Continue.", [go("known")], [on("brothers_done")]),
        act("Continue.", [go("known")], [on("pursuer_done")]),
        act("Continue.", [go("unknown")], [off("brothers_done"), off("pursuer_done")])
    ], { scene: { hold: 1.4, auto: true }, play: [[0.2, "jaeger", "look", "hero"], [0.4, "jaeger", "sfx", "whispers", 0.4]] }),
    known: takenTold("", next("known_j1"), { scene: { hold: 1.6, auto: true }, play: [[0, "jaeger", "glow", "175, 120, 255"], [0.4, "hero", "mark", "!"]] }),
    known_j1: takenSays("\"You. Always you.\" [pause] \"Good. I am tired of looking.\"", next("ask")),
    unknown: takenTold("", next("unknown_j1"), { scene: { hold: 1.6, auto: true }, play: [[0, "jaeger", "glow", "175, 120, 255"], [0.4, "hero", "mark", "?"]] }),
    unknown_j1: takenSays("\"Not Nikolai. Look again.\" [pause] \"Jaeger. I am his brother. I was.\"", next("ask")),
    ask: takenTold("The knights do not look at you. They do not look at anything.", [
        act("\"Those things killed your people.\"", [go("war_j1")]),
        act("\"Since when does the king lend you his knights?\"", [go("king_j1")])
    ], { scene: { hold: 1.6 }, play: [[0, "hero", "look", "knight1"], [0.7, "hero", "look", "knight2"], [1.4, "hero", "look", "jaeger"]] }),
    war_j1: takenSays("\"Da. Nine hundred, in one morning. I counted them.\" [pause] \"Now they stand where I stand, and stop when I stop. I also found it strange. At first.\"", next("whose")),
    king_j1: takenSays("\"They do not answer to king.\" [pause] \"King does not answer to king.\"", next("whose")),
    whose: takenTold("", [act("\"Then who do they answer to?\"", [go("tilt")])], { scene: { hold: 1.4 }, play: [[0.2, "jaeger", "mark", "?"], [0.8, "jaeger", "look", "DOWN"]] }),
    tilt: say(poseImage('arc_knight', 'turn'), "The Great Bridge")("", next("voice_j1"), { sfx: "whispers", sfxVolume: 0.5, scene: { hold: 2.4, auto: true }, play: [[0.2, "jaeger", "shake", 0.8], [0.8, "knight1", "look", "jaeger"], [0.8, "knight2", "look", "jaeger"], [0.9, "knight1", "mark", "..."], [0.9, "knight2", "mark", "..."]] }),
    voice_j1: takenSays("\"One voice. The madman in his ditch. The soldiers in the sand. My garrison, over our heads. These two.\" [pause] \"In all of them, one voice, and I thought it was mine.\"", next("voice_j2"), { play: [[0, "jaeger", "look", "hero"], [0, "knight1", "look", "hero"], [0, "knight2", "look", "hero"]] }),
    voice_j2: takenSays("\"It says the machine stays asleep. It says you stay here.\" [pause] \"I told it no, once. I do not remember what came after.\"", next("draw")),
    draw: takenTold("",
        fight("Draw your weapon.", { enemies: ["JAEGER_SHACKLED", { id: "ARC_KNIGHT_ESCORT", levelOffset: -3 }, { id: "ARC_KNIGHT_ESCORT", levelOffset: -3 }], bgm: "apexPredatorBgm", afterVictory: { encounterId: "jaeger_bridge_won" } }),
        { effect: "shake", sfx: "whispers", sfxVolume: 0.7, scene: { hold: 2.2, auto: true }, play: [[0, "jaeger", "glow", "190, 90, 255"], [0.3, "jaeger", "shake", 1], [1.1, "knight1", "sfx", "unsheathSwordSfx", 0.9], [1.2, "knight1", "walk", "hero"], [1.2, "knight2", "walk", "hero"], [1.4, "jaeger", "walk", "hero"]] })
}, {
        jaeger: { sprite: "warlordHeroSprite", at: [5, 0] },
        knight1: { sprite: "arcKnightSprite", at: [6, -1] },
        knight2: { sprite: "arcKnightSprite", at: [6, 1] }
    });

export const jaegerBridgeWon = story("jaeger_bridge_won", "The Great Bridge", "warlordHeroPortrait", "out", {
    out: say(poseImage('arc_knight', 'beaten'), "The Great Bridge")("", next("eyes"), { bgm: "none", ambience: "none", scene: { hold: 2.8, auto: true }, play: [[0, "jaeger", "shake", 0.8], [0.8, "knight1", "fall"], [0.8, "knight2", "fall"], [1, "knight1", "sfx", "bodyDrop", 0.8], [1.1, "camera", "jolt"]] }),
    eyes: bridgeTold("", next("eyes_j1"), { scene: { hold: 2.2, auto: true }, play: [[0, "jaeger", "glow", "190, 90, 255", 1], [1.2, "jaeger", "look", "hero"], [1.4, "jaeger", "mark", "..."]] }),
    eyes_j1: jaegerSays("\"It is quiet.\" [pause] \"You do not know what that is. Quiet.\"", next("eyes_j2")),
    eyes_j2: jaegerSays("\"My brother. He lives?\"", [
        act("\"He's above, holding your outpost.\"", [go("lives_j1")]),
        act("\"Why should I tell you?\"", [go("refuse_j1")])
    ]),
    lives_j1: jaegerSays("\"Holding it. Nikolai.\" [weary chuckle] \"Then we are losing it.\"", next("heart_j1")),
    refuse_j1: jaegerSays("\"...Good. That is right answer. Keep giving it.\"", next("heart_j1")),
    heart_j1: jaegerSays("\"I took the heart out of the Maulwurf. It told me to. Then it told me to throw it in the fire, and I put it in my coat.\" [pause] \"I think that was me. I would like that to have been me.\"", next("heart_j2")),
    heart_j2: jaegerSays("\"I will sit with the machine. Bring Nikolai. It will wake for him, it is stupid also.\" [pause] \"Bring him soon. Before it finds me again.\"", next("walks")),
    walks: bridgeTold("", end("Let him go.", [grant("jaeger_halls_won")]), { scene: { hold: 3, auto: true }, play: [[0.6, "jaeger", "walk", "off"], [1, "hero", "look", "jaeger"]] })
}, {
        jaeger: { sprite: "warlordHeroSprite", at: [3, 0] },
        knight1: { sprite: "arcKnightSprite", at: [4, -1] },
        knight2: { sprite: "arcKnightSprite", at: [4, 1] }
    });

/* ---- back up for Nikolai: the outpost's yard ---- */
const yard = say(CODEY_IMG, "The Outpost");
export const outpostReturn = story("outpost_return", "The Outpost", "nightbladeHeroPortrait", "yard", {
    yard: yard("You climb out of the hatch into the cold. The three of them are in the yard. Nikolai sees your face, and stops in the middle of a joke.", [act("\"I found the Maulwurf.\"", [go("yard_n1")])], { bgm: "none", scene: { hold: 2 }, play: [[0.3, "nikoli", "look", "mentoras"], [0.6, "nikoli", "hop"], [1.2, "nikoli", "look", "hero"], [1.3, "nikoli", "mark", "!"]] }),
    yard_n1: nikoliSays("\"Ha! Is big? Nikolai's grandmother say it is big like...\"", next("tell")),
    tell: yard("", next("tell_n1"), { scene: { hold: 1.8, auto: true }, play: [[0.2, "hero", "walk", "nikoli"], [0.8, "hero", "mark", "..."]] }),
    tell_n1: nikoliSays("\"...Jaeger.\"", [act("\"He had two Arc Knights with him.\"", [go("tell_m1")])]),
    tell_m1: mentoras("\"With him.\" [pause] \"Those knights broke his army. He hated them more than he hated me, and he worked at that.\"", next("tell_m2")),
    tell_m2: mentoras("\"He would have cut off his own hand before he stood beside one. Nobody ordered that. Not the king. Jaeger never took an order in his life.\"", next("hand")),
    hand: codeySigns("", next("hand_m1"), { scene: { hold: 3.2, auto: true }, play: [[0, "camera", "on", "codey"], [0.2, "codey", "hop"], [0.8, "codey", "hop"], [1.4, "codey", "hop"], [2, "codey", "mark", "..."], [2.6, "mentoras", "look", "codey"]] }),
    hand_m1: mentoras("\"One hand.\" [pause] \"...I had wondered.\"", next("hand_n1")),
    hand_n1: nikoliSays("\"Nikolai goes down. Machine need Nikolai.\" [pause] \"Brother also.\"", next("hand_m2")),
    hand_m2: mentoras("\"We hold the yard until it wakes. How will we know?\"", next("hand_n2")),
    hand_n2: nikoliSays("\"It will scream, Commander. Is Panzerian.\"", next("down")),
    down: yard("", end("Go down after him.", [grant("nikoli_down")]), { scene: { hold: 2.6, auto: true }, play: [[0, "nikoli", "run", [-1, 0]], [1, "nikoli", "sink", 60, 0.8], [1.7, "nikoli", "gone"], [1.8, "mentoras", "look", "hero"]] })
}, {
        mentoras: { find: ["HOODED_STRANGER_NPC", "HOODED_STRANGER_NPC_LEFT"], sprite: "hoodedStrangerSprite", at: [2, -1] },
        nikoli: { find: ["NIKOLI_NPC", "NIKOLI_NPC_WATCHING", "NIKOLI_NPC_REUNION"], sprite: "warlordHeroSprite", at: [2, 1] },
        codey: { find: ["CODEY_NPC", "CODEY_NPC_RIGHT"], sprite: "nightbladeHeroSprite", at: [3, 0] }
    });

/* ---- the brothers, and what the boiler wants ---- */
const hangar = say(NIKOLI_IMG, "The Hangar");
const GOOD = { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } };
export const nikoliHalls = story("nikoli_halls", "Nikolai", "warlordHeroPortrait",
    () => (has("maulwurf_heart") && beastDone() ? "beast_n1" : has("dig_done") ? "camp_n1" : has("maulwurf_awake") ? (newRoad() ? "north_n1" : "awake_n1") : !has("maulwurf_heart") ? "face"
        : has("maulwurf_fire") && has("maulwurf_water") ? "ready_n1" : has("maulwurf_fire") ? "water_n1" : has("maulwurf_water") ? "fire_n1" : "both_n1"), {
    face: hangar("Nikolai stands in front of his brother. Neither of them has said anything yet. You have never seen Nikolai be quiet for so long.", next("face_n1"), { bgm: "none", scene: { hold: 3, auto: true }, play: [[0.2, "camera", "on", "all"], [0.4, "nikoli", "look", "jaeger"], [0.6, "jaeger", "look", "nikoli"], [1.4, "nikoli", "mark", "..."]] }),
    face_n1: nikoliSays("\"You look terrible.\"", next("face_j1")),
    face_j1: jaegerSays("\"You look fat.\"", next("laugh")),
    laugh: hangar("", next("laugh_n1"), { scene: { hold: 2.4, auto: true }, play: [[0.2, "nikoli", "hop"], [0.6, "jaeger", "hop"], [1.4, "nikoli", "mark", "..."]] }),
    laugh_n1: nikoliSays("\"Why, brother? The hunting. The Commander. All of it. Why?\"", next("laugh_j1")),
    laugh_j1: jaegerSays("\"It never told me anything I was not already thinking. Only a little more of it. Every day, a little more.\" [pause] \"You do not hear it come in.\"", next("gives")),
    gives: hangar("", next("gives_j1"), { scene: { hold: 2.6, auto: true }, play: [[0, "jaeger", "walk", "nikoli"], [0.8, "jaeger", "glow", "255, 110, 60", 2], [0.9, "jaeger", "sfx", "heartbeat", 0.8], [1.4, "nikoli", "mark", "!"]] }),
    gives_j1: jaegerSays("\"It is on the stair already. I hear it. When it has me again I will kill you, and I will smile when I do it.\" [pause] \"So finish it, brother. While it is me who asks.\"", next("grip")),
    grip: hangar("He turns the greatsword round and holds out the grip. Nikolai looks at it. Then Nikolai looks at you.", [
        act("\"No. He lives.\"", [go("spare_n1")]),
        act("\"Give him what he asks, Nikolai.\"", [go("mercy")]),
        act("\"He's your brother. You choose.\"", [go("choose")])
    ], { image: JAEGER_SITS, scene: { hold: 2.2 }, play: [[0, "jaeger", "look", "DOWN"], [0.8, "nikoli", "look", "DOWN"], [1.4, "nikoli", "look", "hero"], [1.6, "nikoli", "mark", "?"]] }),
    // Nikolai's to decide: he cannot
    choose: hangar("", next("choose_n1"), { scene: { hold: 3.2, auto: true }, play: [[0, "nikoli", "look", "jaeger"], [0.4, "nikoli", "sfx", "unsheathSwordSfx", 0.5], [0.8, "nikoli", "shake", 1.4], [2.4, "nikoli", "mark", "..."]] }),
    choose_n1: nikoliSays("\"Nikolai cannot. Nikolai is sorry, brother. You will have to live.\"", next("spare_j1")),
    // spared
    spare_n1: nikoliSays("\"You hear? You live. Is decided.\"", next("spare_j1")),
    spare_j1: jaegerSays("\"It will come back.\"", next("spare_n2"), { scene: { hold: 0.8 }, play: [[0.7, "jaeger", "look", "nikoli"]] }),
    spare_n2: nikoliSays("\"Then stand on bridge, and when it comes, tell it no. You are most stubborn man in Panzeria. Nikolai has been second for whole life.\"", next("stands")),
    stands: hangar("",
        [act("Continue.", [GOOD, grant("maulwurf_heart"), grant("jaeger_spared"), go("need_n1")])], { scene: { hold: 3.6, auto: true }, play: [[0.4, "jaeger", "walk", ["jaeger", -3, 2]], [2.6, "jaeger", "look", "away"], [2.7, "nikoli", "look", "jaeger"]] }),
    // what he asked for
    mercy: hangar("", next("mercy_j1"), { scene: { hold: 3, auto: true }, play: [[0, "nikoli", "walk", "jaeger"], [1.5, "jaeger", "look", "nikoli"], [1.6, "nikoli", "mark", "..."]] }),
    mercy_j1: jaegerSays("\"Da.\" [softly] \"I remember.\"", next("mercy_2")),
    mercy_2: hangar("", next("mercy_n1"), { scene: { hold: 4.6, auto: true }, play: [[0, "screen", "dark", 0.8, 1], [1.2, "nikoli", "sfx", "quickStabSfx", 0.5], [1.4, "jaeger", "gone"], [2.8, "screen", "light", 1.2], [3.6, "nikoli", "look", "DOWN"]] }),
    mercy_n1: nikoliSays("\"Take sword. Nikolai has one already.\" [pause] \"Nikolai has one just the same.\"",
        [act("Take it.", [{ type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_HALLS" } }, { type: "GIVE_ITEM", payload: { itemId: "panzerian_greatsword", qty: 1 } }, grant("maulwurf_heart"), grant("jaeger_dead"), go("need_n1")])]),
    // the war beast, dead
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikolai promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    // the errands
    need_n1: nikoliSays("\"So. Heart we have. Now boiler want fire, and boiler want water. Not little fire from tinderbox. Living fire, from great forge in foundry. It burn since grandmother was small.\"", next("need_n2")),
    need_n2: nikoliSays("\"Water is in old cistern, in clan halls. Everything else down here is lava or beer, and beer is gone.\" [pause] \"Nikolai look.\"", end("\"Fire and water.\"")),
    both_n1: nikoliSays("\"Living fire, from great forge in foundry, west side. Water, from cistern in clan halls, east side. Nikolai stay and say nice things to machine.\"", end()),
    fire_n1: nikoliSays("\"Water, good! Now fire. Great forge, in foundry, west side. Do not touch with hand. Nikolai's uncle touch with hand.\"", end()),
    water_n1: nikoliSays("\"Good fire. Angry. Now water, or it eat its own boiler. Old cistern, in clan halls, east side.\"", end()),
    ready_n1: nikoliSays("\"Fire. Water. Heart. Come, to machine! Nikolai want witness.\"", end(), { play: [[0, "nikoli", "hop"]] }),
    awake_n1: nikoliSays("\"She is awake and she is bored, and that is very bad in a drill. We go when you say. Climb in.\"", end()),
    north_n1: nikoliSays("\"She eat like Nikolai after cage. Give her few days. Then we go and knock on capital, from underneath.\"", end(), { play: [[0, "nikoli", "hop"]] }),
    camp_n1: nikoliSays("\"One bent drill, one tired Nikolai. Give him time, he fix one of them.\"", end())
}, {
        nikoli: { met: true, find: ["NIKOLI_HALLS"], sprite: "warlordHeroSprite", at: [2, 0] },
        jaeger: { find: ["JAEGER_HALLS"] }
    });

export const jaegerHalls = story("jaeger_halls", "Jaeger", "warlordHeroPortrait",
    () => (has("dig_done") ? "after_j1" : has("jaeger_spared") ? "guard_j1" : has("nikoli_down") ? "both" : "sits_j1"), {
    sits_j1: say(JAEGER_SITS, "Jaeger")("\"Still quiet. Go, while it is.\"", end(), { play: [[0, "jaeger", "look", "DOWN"], [0.8, "jaeger", "look", "hero"]] }),
    both: say(NIKOLI_IMG, "Jaeger")("", end(), { scene: { hold: 1.8, auto: true }, play: [[0.2, "jaeger", "look", "nikoli"], [0.6, "jaeger", "mark", "..."]] }),
    guard_j1: jaegerSays("\"Nothing comes over. Go and dig.\"", end(), { play: [[0, "jaeger", "look", "away"]] }),
    after_j1: jaegerSays("\"It talks at night. I talk back.\" [pause] \"I am very boring. It is losing interest.\"", end(), { play: [[0, "jaeger", "look", "away"], ["+0.6", "jaeger", "look", "hero"]] })
}, {
        jaeger: { met: true, find: ["JAEGER_HALLS"], sprite: "warlordHeroSprite", at: [2, 0] },
        nikoli: { find: ["NIKOLI_HALLS"] }
    });

/* ---- the fire and the water ---- */
const FORGE_IMG = { sheet: "objHallsForge", col: 0, row: 0 }, CISTERN_IMG = { sheet: "objHallsCistern", col: 0, row: 0 };
const SLAG_IMG = { sheet: "slagFiendPortrait", col: 0, row: 0, size: 192 }, ENGINE_IMG = { sheet: "warConstructPortrait", col: 0, row: 0 };
const forge = say(FORGE_IMG, "The Great Forge"), cistern = say(CISTERN_IMG, "The Old Cistern");
const wanted = (id) => (has("maulwurf_heart") || has("nikolai_freed")) && !has(id);   // (on the new road Nikolai says what the machine wants before its heart is found: roadNorth.js)
export const greatForge = story("great_forge", "The Great Forge", "objHallsForge", () => (wanted("maulwurf_fire") ? "reach" : "burning"), {
    burning: forge("The great forge of the halls. Nobody has fed it in years, and it has never gone out. Somewhere in the back of it, something breathes.", end(), { scene: { hold: 1.8, auto: true }, play: [[0.2, "forge", "glow", "255, 130, 50"], [0.6, "forge", "sfx", "fireCrackle", 0.7]] }),
    reach: forge("You reach in for a living coal, and the forge moves. What you took for slag heaped at its mouth has shoulders, and a hammer, and a beard.", next("master"), { bgm: "none", effect: "shake", scene: { hold: 2.6, auto: true }, play: [[0, "hero", "walk", "forge"], [0.8, "forge", "glow", "255, 130, 50"], [1, "slag", "show"], [1.1, "slag", "shake", 1], [1.1, "camera", "jolt"], [1.3, "hero", "mark", "!"], [1.5, "hero", "back", [0, 0]]] }),
    master: forge("He was the master here. The curse took him at his work and he would not leave it, so it kept him. The slag has cooled over him and the forge has closed round his back, until there is no saying where the man stops.",
        [...fight("Take the fire from him.", { enemies: [{ id: "SLAG_FIEND", levelOffset: 3 }], afterVictory: { encounterId: "great_forge_won" } }), act("Back away.", [END])], { image: SLAG_IMG, scene: { hold: 1.6 }, play: [[0, "camera", "on", "slag"], [0.3, "slag", "sfx", "slagFiendCry", 0.9], [0.5, "slag", "glow", "255, 110, 40"], [0.8, "slag", "hop"]] })
}, {
        forge: { met: true },
        slag: { picture: { sheet: "sceneSlag", col: 0, row: 0, size: 64 }, at: ["forge", -2, 0], out: true }
    });
export const greatForgeWon = story("great_forge_won", "The Great Forge", "objHallsForge", "still", {
    still: forge("", next("coal"), { bgm: "none", scene: { hold: 3.6, auto: true }, play: [[0, "slag", "shake", 1], [1, "slag", "sink", 50, 1], [1.2, "slag", "sfx", "rockThud", 0.7], [2, "slag", "sfx", "rockThud", 0.4], [2.1, "slag", "gone"], [2.8, "hero", "sfx", "rockThud", 0.2]] }),
    coal: forge("", end("Take the living fire.", [grant("maulwurf_fire")]), { scene: { hold: 3, auto: true }, play: [[0, "hero", "walk", "forge"], [1, "forge", "glow", "255, 130, 50"], [1.6, "hero", "glow", "255, 150, 60", 2], [1.6, "hero", "sfx", "burnSfx", 0.6]] })
}, {
        forge: { find: ["HALLS_FORGE"], prop: "HALLS_FORGE", at: [4, 0] },
        slag: { picture: { sheet: "sceneSlag", col: 0, row: 0, size: 64 }, at: [2, 0] }
    });
export const hallsCistern = story("halls_cistern", "The Old Cistern", "objHallsCistern", () => (wanted("maulwurf_water") ? "kneels" : "cold"), {
    cold: cistern("A cistern of black stone, full to the lip. It is snowmelt, come down through a mile of mountain, and it is the only cold thing in the city.", end(), { scene: { hold: 1.8, auto: true }, play: [[0.3, "hero", "walk", "cistern"], [0.8, "hero", "mark", "..."]] }),
    kneels: cistern("A suit of Panzerian armour kneels at the cistern with one gauntlet in the water to the elbow, a boiler ticking in its chest. It has been cooling itself here since the war. You uncork the cask, and two eyes light in the horned helm. There is nobody inside it.", next("order"), { bgm: "none", scene: { hold: 2.8, auto: true }, play: [[0.2, "camera", "on", "armour"], [0.8, "hero", "walk", ["armour", -2, 0]], [1.6, "armour", "glow", "120, 255, 160"], [1.7, "armour", "shake", 0.8], [1.8, "hero", "mark", "!"]] }),
    order: cistern("Its orders were never taken back. The last of them must have been simple. Nobody drinks.",
        [...fight("Fight it.", { enemies: [{ id: "WAR_CONSTRUCT", levelOffset: 2 }], afterVictory: { encounterId: "halls_cistern_won" } }), act("Back away.", [END])], { image: ENGINE_IMG, effect: "shake", scene: { hold: 1.6 }, play: [[0, "armour", "sfx", "warConstructCry", 0.9], [0.4, "armour", "hop"], [0.6, "camera", "jolt"], [0.8, "armour", "walk", "hero"]] })
}, {
        cistern: { met: true },
        armour: { picture: { sheet: "sceneConstruct", col: 0, row: 0, size: 64 }, at: ["cistern", -2, 1] }
    });
export const hallsCisternWon = story("halls_cistern_won", "The Old Cistern", "objHallsCistern", "folds", {
    folds: cistern("", end("Take the water.", [grant("maulwurf_water")]), { bgm: "none", scene: { hold: 4.4, auto: true }, play: [[0, "armour", "shake", 1], [1, "armour", "sink", 56, 1], [1.4, "armour", "sfx", "smokeSfx", 0.9], [2.1, "armour", "gone"], [2.6, "hero", "walk", "cistern"], [3.6, "hero", "sfx", "pickupSound", 0.6]] })
}, {
        cistern: { find: ["HALLS_CISTERN"], prop: "HALLS_CISTERN", at: [4, 0] },
        armour: { picture: { sheet: "sceneConstruct", col: 0, row: 0, size: 64 }, at: [2, 0] }
    });

/* ---- the Maulwurf ---- */
const machine = say(MAULWURF_IMG, "The Maulwurf");
export const maulwurf = story("maulwurf", "The Maulwurf", "objMaulwurf",
    () => { if (newRoad()) return !has("maulwurf_found") ? "north_found" : has("maulwurf_awake") ? "north_eats" : has("maulwurf_fire") && has("maulwurf_water") ? "wake" : "north_short_n1";
        return (!has("maulwurf_found") ? "found" : has("maulwurf_awake") ? "board" : !has("nikoli_down") ? "again"
        : has("maulwurf_heart") && has("maulwurf_fire") && has("maulwurf_water") ? "wake" : "plates"); }, {
    found: machine("In the middle of the hangar, under a skin of soot, it waits: a great iron mole on its treads, its nose one long spiral drill, brass stacks rising from its back. The Maulwurf.", next("found_2"), { scene: { hold: 2.8, auto: true }, play: [[0.2, "camera", "on", "machine"], [1.2, "hero", "mark", "!"]] }),
    found_2: machine("Its boiler is cold and its gauges are dead. On its flank the Panzerian tiger is cast in the iron, and under it, scratched deep by some hand long gone, one word: Altus.",
        end("Go back up for Nikolai.", [grant("maulwurf_found")]), { scene: { hold: 1.4 }, play: [[0, "hero", "walk", "machine"], [1.2, "hero", "sfx", "stoneGrind", 0.3]] }),
    // on the new road (roadNorth.js) Nikolai and Mentoras walk in beside the player: found, and woken, in one visit
    north_found: machine("In the middle of the hangar, under a skin of soot, it waits: a great iron mole on its treads, its nose one long spiral drill, brass stacks rising from its back. The Maulwurf.", next("north_found_m1"), { scene: { hold: 2.8, auto: true }, play: [[0.2, "camera", "on", "machine"], [1.2, "hero", "mark", "!"], [1.6, "mentoras", "mark", "!"]] }),
    north_found_m1: mentoras("\"It is real.\"", next("north_found_n1"), { play: [[0, "camera", "on", "all"], [0, "mentoras", "walk", "machine"]] }),
    north_found_n1: nikoliSays("\"Of course is real! Grandmother build half of her. Other half she hit with hammer until it work.\" [pause] \"Look. Somebody scratch word on her side. Altus. That is where she was to go.\"", [
        act("\"Then wake her.\"", [grant("maulwurf_found"), go("wake")], [on("maulwurf_fire"), on("maulwurf_water")]),
        act("Continue.", [grant("maulwurf_found"), go("north_short_n1")], [off("maulwurf_fire")]),
        act("Continue.", [grant("maulwurf_found"), go("north_short_n1")], [on("maulwurf_fire"), off("maulwurf_water")])
    ], { play: [[0, "nikoli", "hop"], ["+0.2", "nikoli", "walk", "machine"]] }),
    north_short_n1: nikoliSays("\"Heart we have. But she want living fire, from great forge in foundry, west, and water, from old cistern in clan halls, south-east.\" [pause] \"Both. One without other, and she go up, not down.\"", end("\"Fire and water.\""), { play: [[0, "nikoli", "look", "hero"]] }),
    north_awake_m1: mentoras("\"Can it reach the capital?\"", next("north_awake_n1"), { play: [[0, "mentoras", "walk", "nikoli"], [0.4, "nikoli", "look", "mentoras"]] }),
    north_awake_n1: nikoliSays("\"She can reach other side of world, if somebody feed her. But she sleep since war. First she must eat coal, three days, maybe four, or she stop halfway, with us in her.\"", next("north_awake_m2")),
    north_awake_m2: mentoras("\"Someone has been waiting a good deal longer than four days.\" [pause] \"Where do they keep the shovels?\"", end("\"I'll find another one.\"", [grant("maulwurf_awake")]), { play: [[0, "mentoras", "look", "away"], ["+0.3", "mentoras", "look", "nikoli"]] }),
    north_eats: machine("The Maulwurf stands shuddering on its treads, its firebox open. Nikolai feeds it one shovel of coal after another, and talks to it the whole time. It will be days before it can dig.", end(), { scene: { hold: 1.6, auto: true }, play: [[0, "machine", "shake", 2], [0, "machine", "glow", "255, 190, 110"], [0.4, "machine", "sfx", "smokeSfx", 0.4]] }),
    again: machine("The Maulwurf sleeps on its treads, cold. It will take Nikolai's hands to wake it.", end(), { scene: { hold: 1.6, auto: true }, play: [[0.2, "hero", "sfx", "rockThud", 0.4], [0.6, "hero", "mark", "..."]] }),
    plates: machine("Nikolai has half the plates off already, and has laid them out on the floor in an order that only makes sense to Nikolai.", end(), { scene: { hold: 2.4, auto: true }, play: [[0.2, "nikoli", "look", "machine"], [0.6, "nikoli", "hop"], [0.8, "nikoli", "sfx", "lockClick", 0.6], [1.4, "nikoli", "mark", "note"]] }),
    // woken
    wake: machine("Nikolai is inside the machine to the waist. He pours the water in, sets the coal beneath it, and holds out a hand behind him for the heart.", next("wake_n1"), { bgm: "none", scene: { hold: 3, auto: true }, play: [[0, "nikoli", "walk", "machine"], [1, "nikoli", "sfx", "smokeSfx", 0.5], [1.6, "machine", "glow", "255, 130, 50", 2], [1.6, "nikoli", "sfx", "burnSfx", 0.5], [2.4, "nikoli", "look", "hero"], [2.4, "nikoli", "mark", "!"]] }),
    wake_n1: nikoliSays("\"Now somebody say nice thing to it. Quick. Before gauge go in red.\"", [act("\"Good mole.\"", [go("beat")]), act("Kick it.", [go("beat")])]),
    beat: machine("", next("beat_n1"), { effect: "shake", sfx: "cinematicBoom", sfxVolume: 0.6, scene: { hold: 3.4, auto: true }, play: [[0.6, "machine", "sfx", "heartbeat", 1], [1.4, "machine", "sfx", "heartbeat", 1], [2, "machine", "glow", "255, 190, 110"], [2, "machine", "shake", 2], [2, "camera", "jolt"], [2.4, "nikoli", "hop"]] }),
    beat_n1: nikoliSays("\"HA! Is alive! Grandmother, you see?\"", [act("Continue.", [go("north_awake_m1")], [on("mentoras_parted")]), act("Continue.", [go("come")], [off("mentoras_parted")])]),
    come: machine("", next("come_m1"), { scene: { hold: 2.8, auto: true }, play: [[0, "camera", "on", "hero"], [0.2, "mentoras", "come", [-7, -1], "hero"], [0.4, "codey", "come", [-8, 1], [-1, 1]], [1, "hero", "look", "mentoras"], [1.8, "mentoras", "mark", "!"]] }),
    come_m1: mentoras("\"The outpost is gone. They came down out of the hills at first light. More than I could count.\" [pause] \"All of them in step.\"", [
        act("Continue.", [go("spared_m1")], [on("jaeger_spared")]), act("Continue.", [go("dead_m1")], [off("jaeger_spared")])
    ]),
    spared_m1: mentoras("\"Jaeger let us by. He said, Commander. He did not say anything else.\" [pause] \"He is still standing there.\"", next("shut")),
    dead_m1: mentoras("\"Jaeger?\" [pause] \"...I see.\" [quietly] \"I am sorry, Nikolai. He was the only one who ever made me check my maps twice.\"", next("shut")),
    shut: codeySigns("", next("shut_n1"), { scene: { hold: 2.4, auto: true }, play: [[0, "camera", "on", "codey"], [0.2, "codey", "look", "away"], [0.5, "codey", "hop"], [1.2, "codey", "look", "machine"], [1.5, "codey", "hop"]] }),
    shut_n1: nikoliSays("\"Da. No more outpost. Only down.\"", end("\"Only down.\"", [grant("maulwurf_awake")])),
    // aboard: the dig, the first of its three fights
    board: machine("The Maulwurf stands shaking on its treads, its drill turning slowly. Once it goes in there will be no stopping, and no rest, until it comes out.", [act("Climb aboard.", [go("dig")]), act("Not yet.", [END])], { scene: { hold: 1.2 }, play: [[0, "machine", "shake", 3], [0, "machine", "glow", "255, 190, 110"], [0.8, "hero", "mark", "..."]] }),
    dig: machine("", next("dig_n1"), { bgm: "none", effect: "shake", scene: { hold: 3.4, auto: true }, play: [[0, "screen", "dark", 0.8, 0.5], [0, "hero", "glow", "255, 120, 60"], [0.3, "mentoras", "show"], [0.3, "codey", "show"], [0.8, "camera", "jolt"], [1.6, "camera", "jolt"], [2.4, "camera", "jolt"], [2.8, "codey", "mark", "!"]] }),
    dig_n1: nikoliSays("\"Old kennels! Nikolai forget about old kennels!\"", next("claws")),
    claws: machine("",
        fight("Hold the breach.", { enemies: [{ id: "BEAST_HANDLER", levelOffset: -3 }, { id: "TIGER", levelOffset: -3 }], allies: [{ id: "HOODED_STRANGER_ALLY" }], afterVictory: { encounterId: "dig_kennels" } }), { effect: "shake", image: { sheet: "tigerPortrait", col: 0, row: 0, size: 192 }, scene: { hold: 2.4, auto: true }, play: [[0, "camera", "jolt"], [0.2, "hero", "sfx", "clawSfx", 0.9], [0.4, "tiger", "show"], [0.5, "handler", "show"], [0.6, "tiger", "sfx", "tigerCry", 0.9], [0.9, "handler", "sfx", "beastHandlerCry", 0.8], [1, "hero", "mark", "!"], [1.4, "tiger", "run", "hero"]] })
}, {
        machine: { met: true },
        nikoli: { find: ["NIKOLI_HALLS"], walks: true },   // (`walks`: on the new road he is with the party: story/companions.js)
        mentoras: { sprite: "hoodedStrangerSprite", at: [-1, -1], out: true, walks: true },
        codey: { sprite: "nightbladeHeroSprite", at: [-1, 1], out: true },
        tiger: { picture: { sheet: "sceneTiger", col: 0, row: 0, size: 96 }, at: [3, 1], out: true },
        handler: { picture: { sheet: "sceneHandler", col: 0, row: 0, size: 64 }, at: [3, -1], out: true }
    });

/* ---- the dig: no rest between the fights ---- */
const travel = (to) => ({ type: "TRAVEL", payload: { to } });
const TO_NAMUH = [grant("namuh_reached"), travel("NAMUH")];
const NAMUH = { type: "world_has_namuh" }, NO_NAMUH = { type: "world_lacks_namuh" };
export const digKennels = story("dig_kennels", "The Dig", "objMaulwurf", "wedge", {
    wedge: machine("", next("slows"), { bgm: "none", scene: { hold: 2.6, auto: true }, play: [[0, "screen", "dark", 0.1, 0.5], [0, "hero", "glow", "255, 120, 60"], [0.2, "codey", "hop"], [0.3, "codey", "sfx", "punchSfx", 0.8], [0.8, "mentoras", "walk", "codey"], [1.4, "mentoras", "sfx", "rockThud", 0.9], [1.5, "camera", "jolt"]] }),
    slows: machine("", next("slows_n1"), { effect: "shake", scene: { hold: 2.8, auto: true }, play: [[0, "camera", "jolt"], [0.8, "hero", "sfx", "stoneGrind", 0.6], [1.6, "hero", "sfx", "stoneGrind", 0.9], [1.8, "codey", "mark", "?"]] }),
    slows_n1: nikoliSays("\"Is ours! Warlord armour! With nobody inside! They dig here since the war, and nobody tell them stop!\"", next("lever_n1")),
    lever_n1: nikoliSays("\"Commander, hold this! No, other this!\"",
        fight("Get in front of it.", { enemies: [{ id: "WAR_CONSTRUCT", levelOffset: -4 }], allies: [{ id: "NIKOLI" }], afterVictory: { encounterId: "dig_engines" } }), { effect: "shake", image: ENGINE_IMG, scene: { hold: 0.6 }, play: [[0, "camera", "jolt"], [0.2, "armour", "show"], [0.3, "armour", "glow", "120, 255, 160"], [0.4, "nikoli", "look", "mentoras"], ["+1", "armour", "walk", "hero"]] })
}, {
        nikoli: { sprite: "warlordHeroSprite", at: [2, 0] },
        mentoras: { sprite: "hoodedStrangerSprite", at: [1, -1] },
        codey: { sprite: "nightbladeHeroSprite", at: [1, 1] },
        armour: { picture: { sheet: "sceneConstruct", col: 0, row: 0, size: 64 }, at: [4, 0], out: true }
    });
export const digEngines = story("dig_engines", "The Dig", "objMaulwurf", "drive", {
    drive: machine("", next("blocks"), { bgm: "none", scene: { hold: 2.8, auto: true }, play: [[0, "screen", "dark", 0.1, 0.5], [0, "hero", "glow", "255, 120, 60"], [0.4, "camera", "jolt"], [1, "hero", "glow", "255, 170, 110"], [1.3, "hero", "glow", "150, 60, 40"], [1.6, "hero", "glow", "255, 120, 60"], [1.8, "camera", "jolt"]] }),
    blocks: machine("Dressed stone, blacker than anything Panzerian, and a great deal older. Figures are cut in it: a crowd, kneeling, every one of them with his hands pressed over his ears.", next("blocks_m1"), { scene: { hold: 1 }, play: [[0, "camera", "jolt"], [0.4, "hero", "mark", "!"]] }),
    blocks_m1: mentoras("\"Do not stop here.\"", next("walled"), { play: [[0, "mentoras", "look", "nikoli"]] }),
    walled: machine("",
        fight("Drive them out.", { enemies: [{ id: "ANCIENT_CULTIST", levelOffset: -1 }, { id: "SKELETAL_WARRIOR", levelOffset: -1 }, { id: "SKELETAL_WARRIOR", levelOffset: -1 }],
            allies: [{ id: "HOODED_STRANGER_ALLY" }, { id: "NIKOLI" }], afterVictory: { encounterId: "dig_deep" } }), { effect: "shake", sfx: "whispers", sfxVolume: 0.6, image: { sheet: "ancientCultistPortrait", col: 0, row: 0 }, scene: { hold: 2.6, auto: true }, play: [[0, "camera", "jolt"], [0.3, "dead1", "show"], [0.5, "dead2", "show"], [0.7, "dead3", "show"], [0.8, "dead1", "sfx", "bonesRattle", 0.9], [1, "nikoli", "back", "hero"], [1.1, "nikoli", "mark", "!"], [1.4, "dead1", "walk", "hero"]] })
}, {
        nikoli: { sprite: "warlordHeroSprite", at: [2, 0] },
        mentoras: { sprite: "hoodedStrangerSprite", at: [1, -1] },
        codey: { sprite: "nightbladeHeroSprite", at: [1, 1] },
        dead1: { sprite: "skeletonSprite", at: [4, 0], out: true },
        dead2: { sprite: "skeletonSprite", at: [4, -2], out: true },
        dead3: { sprite: "skeletonSprite", at: [4, 2], out: true }
    });
export const digDeep = story("dig_deep", "The Dig", "objMaulwurf", "tick", {
    // the quiet stop: Nikolai asks, once
    tick: machine("", next("tick_n1"), { bgm: "none", scene: { hold: 4, auto: true }, play: [[0, "screen", "dark", 0.1, 0.5], [0, "hero", "glow", "255, 120, 60"], [0.4, "nikoli", "look", "DOWN"], [0.8, "mentoras", "look", "DOWN"], [1.2, "codey", "look", "DOWN"], [1.6, "hero", "look", "DOWN"], [2.4, "hero", "sfx", "lockClick", 0.2]] }),
    tick_n1: nikoliSays("[gently] \"Commander. The boy. Jacob.\" [pause] \"Nikolai ask once. Then never again.\"", next("knife"), { play: [[0, "nikoli", "look", "mentoras"]] }),
    knife: codeySigns("", next("knife_m1"), { scene: { hold: 2, auto: true }, play: [[0.2, "codey", "mark", "..."], [0.6, "codey", "look", "mentoras"]] }),
    knife_m1: mentoras("[barely above a whisper] \"The last thing I ever said to him was that he was not good enough.\"", next("coat"), { scene: { hold: 0.8 }, play: [[0, "mentoras", "look", "DOWN"]] }),
    coat: machine("", next("through"), { scene: { hold: 6, auto: true }, play: [[2, "nikoli", "walk", "mentoras"], [3, "mentoras", "glow", "255, 170, 90", 2], [4.2, "nikoli", "walk", [3, 0]]] }),
    // out
    through: machine("", next("steps"), { effect: "shake", scene: { hold: 2.8, auto: true }, play: [[0.6, "camera", "jolt"], [1.2, "nikoli", "look", "hero"], [1.3, "nikoli", "mark", "!"]] }),
    steps: machine("", next("steps_m1"), { sfx: "whispers", sfxVolume: 0.4, scene: { hold: 3, auto: true }, play: [[0, "hero", "glow", "175, 120, 255"], [0.2, "camera", "on", "hero"], [0.6, "hero", "sfx", "altarDrone", 0.5], [1, "hero", "look", "DOWN"], [1.2, "hero", "mark", "!"]] }),
    steps_m1: mentoras("\"This is the place. Under the capital. Under everything.\"", [act("Continue.", [go("slip")], [NAMUH]), act("Continue.", [go("steps_n1")], [NO_NAMUH])]),
    // the rift: they never get to the steps
    slip: machine("", next("slip_n1"), { effect: "shake", sfx: "whispers", sfxVolume: 0.6, scene: { hold: 2.6, auto: true }, play: [[0, "camera", "jolt"], [0.4, "hero", "glow", "190, 90, 255"], [0.6, "nikoli", "shake", 2], [0.6, "mentoras", "shake", 2], [0.6, "codey", "shake", 2], [1.4, "camera", "jolt"]] }),
    slip_n1: nikoliSays("\"Commander! Levers do nothing! Nikolai pulls, and she goes sideways!\"", next("slip_m1"), { effect: "shake" }),
    slip_m1: mentoras("\"It is the rift! Hold on to something! Codey, hold on to...\"", next("fall")),
    fall: machine("",
        next("land"), { effect: "shake", sfx: "cinematicBoom", sfxVolume: 0.6, scene: { hold: 4, auto: true }, play: [[0, "hero", "shake", 3], [0, "hero", "glow", "190, 90, 255"], [0.2, "nikoli", "gone"], [0.5, "mentoras", "gone"], [0.9, "codey", "walk", "hero"], [2, "screen", "dark", 0.8, 1], [3.4, "camera", "jolt"]] }),
    land: machine("The Maulwurf comes down on its treads, rocks twice, and stands. The drill winds down. When the hatch drops open there is no stair outside, and no capital: only grey ground, a grey sky, and no sun in it.",
        [act("Climb out.", [grant("dig_done"), ...TO_NAMUH])], { scene: { hold: 2.4 }, play: [[0, "camera", "jolt"], [0.8, "screen", "dark", 1, 0.6], [1.2, "mentoras", "show"], [1.3, "nikoli", "show"], [1.8, "hero", "mark", "?"]] }),
    // (a world from before there was a map, which has no Namuh in it)
    steps_n1: nikoliSays("\"Drill is finished, Commander. Nikolai also.\"", next("steps_m2")),
    steps_m2: mentoras("\"It took a night to dig, and it is an hour to walk. We go back to the hangar, and we rest, and we come down ready.\" [pause] \"Nobody goes down those steps alone. That includes me.\"", end("Walk back up the tunnel.", [grant("dig_done")]))
}, {
        nikoli: { sprite: "warlordHeroSprite", at: [2, 0] },
        mentoras: { sprite: "hoodedStrangerSprite", at: [1, -1] },
        codey: { sprite: "nightbladeHeroSprite", at: [1, 1] }
    });
const TUNNEL_IMG = { sheet: "encounter_maulwurf_tunnel", col: 0, row: 0, size: 192 };
export const maulwurfTunnel = story("maulwurf_tunnel", "The Maulwurf's Tunnel", "encounter_maulwurf_tunnel", () => (!worldHasNamuh() ? "mouth" : "follow"), {
    mouth: say(TUNNEL_IMG, "The Maulwurf's Tunnel")("Not until all of you are ready.", end(), { scene: { hold: 1 }, play: [[0.2, "camera", "on", "tunnel"], [0.6, "tunnel", "glow", "175, 120, 255"], [0.6, "hero", "sfx", "altarDrone", 0.4]] }),
    // (whoever was not aboard, whoever has ridden back up, and a save from before the dig broke through)
    follow: say(TUNNEL_IMG, "The Maulwurf's Tunnel")("There are no steps any more: only an edge, and violet light going by it like smoke.", [
        act("Step off the edge.", TO_NAMUH), act("Not yet.", [END])], { scene: { hold: 1 }, play: [[0.2, "camera", "on", "tunnel"], [0.6, "tunnel", "glow", "175, 120, 255"], [0.6, "hero", "sfx", "altarDrone", 0.4]] })
}, {
        tunnel: { met: true }
    });
/* the Maulwurf where it came out: nothing more of the story yet, only the way back up (and Nikolai's old errand, handed in to him here as in the hangar) */
export const maulwurfLanded = story("maulwurf_landed", "The Maulwurf", "objMaulwurf", () => (has("maulwurf_heart") && beastDone() ? "beast_n1" : "stands"), {
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikolai promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    stands: machine("The Maulwurf stands where the rift let go of it, ticking as it cools. The others are aboard, bent over the gauges and the map, trying to agree on where this is. She still has enough steam in her to go back the way she came.", [
        act("Ride back up to the outpost.", [travel("OUTPOST")]), act("Stay.", [END])], { scene: { hold: 1.2 }, play: [[0.2, "machine", "sfx", "smokeSfx", 0.4], [0.4, "machine", "glow", "255, 190, 110"], [1, "hero", "mark", "..."]] })
}, {
        machine: { met: true }
    });
