/* The end of act III, in the Panzerian halls: Jaeger on the Great Bridge, the waking of the Maulwurf, and the dig (docs/story.md; quests the_maulwurf,
   waking_the_maulwurf and the_dig). Who stands where in the halls: generators/hallsGenerator.js storyObjects.

     jaeger_bridge       on the Great Bridge between the great gate and the hangar (story/storyAmbush.js jaegerBridgeDue): Jaeger, going shackled,
                         and two Arc Knights at his side, the king's own, who broke Panzeria's armies in the war. Why they stand with him is asked
                         and half answered: one voice, in all of them. The boss fight (JAEGER_SHACKLED and two ARC_KNIGHT_ESCORT, no escape).
     jaeger_bridge_won   the knights go out with him (`fallsWith`), and he is himself for a while. He has the Maulwurf's heart. He goes to sit by the
                         machine and asks for his brother (jaeger_halls_won).
     outpost_return      back up in the outpost's yard with the Maulwurf found (storyAmbush.js outpostReturnDue): Nikoli goes down (nikoli_down).
     nikoli_halls        Nikoli in the hangar: the brothers face to face, and the player decides (maulwurf_heart, and jaeger_spared or jaeger_dead);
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
   to everyone. Of Jacob, Mentoras says one true sentence. Stage ids ending _m1 are Mentoras's, _n1 Nikoli's, _j1 Jaeger's (voiceLines.js). */
import { has } from '../../heroes.js';
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { poseImage } from '../../encounterPoses.js';
import { worldHasNamuh } from '../../../world/worldMap.js';
import { next, END, say, act, go, grant, on, off, end, story } from '../stageKit.js';

const CODEY_IMG = poseImage('codey', 'sign'), JAEGER_IMG = poseImage('jaeger', 'stand'), JAEGER_SITS = poseImage('jaeger', 'sit');
const NIKOLI_IMG = poseImage('nikoli', 'stand'), STRANGER_IMG = poseImage('stranger', 'stand');
const TAKEN_IMG = { sheet: "jaegerShackledBattle", col: 0, row: 0 };   // Jaeger with the voice in him
const MAULWURF_IMG = { sheet: "objMaulwurf", col: 0, row: 0, size: 192 };
const jaegerSays = say(JAEGER_IMG, "Jaeger"), nikoliSays = say(NIKOLI_IMG, "Nikoli"), mentoras = say(STRANGER_IMG, "Mentoras"), codeySigns = say(CODEY_IMG, "Codey");
const BEAST_QUEST = "panzerian_war_beast";   // (Nikoli's old errand, nikoli.js: it can still be handed in to him here)
const beastDone = () => { const q = gameState.quests || {}; return !!(q.active && q.active[BEAST_QUEST]) && QuestModel.checkCompletion(gameState, BEAST_QUEST); };
const fight = (text, payload) => [act(text, [{ type: "START_BATTLE", payload: { noEscape: true, bgm: "caveBattleBgm", ...payload } }])];

/* ---- Jaeger on the Great Bridge ---- */
const KNIGHT_IMG = poseImage('arc_knight', 'gate');
const takenTold = say(TAKEN_IMG, "The Great Bridge"), takenSays = say(TAKEN_IMG, "Jaeger"), bridgeTold = say(JAEGER_IMG, "The Great Bridge"), knightsTold = say(KNIGHT_IMG, "The Great Bridge");
export const jaegerBridge = story("jaeger_bridge", "The Great Bridge", "warlordHeroPortrait", "three", {
    three: knightsTold("Three figures stand across the bridge, black against the fire below. The two on the outside wear plate that burns along its edges. Arc Knights. The king's own, who broke Panzeria's armies in the war.",
        next("between"), { bgm: "none", ambience: "none" }),
    between: takenTold("The man between them is Panzerian.", [
        act("Continue.", [go("known")], [on("brothers_done")]),
        act("Continue.", [go("known")], [on("pursuer_done")]),
        act("Continue.", [go("unknown")], [off("brothers_done"), off("pursuer_done")])
    ]),
    known: takenTold("You know him: the greatsword, the frost in his beard, Nikoli's own face. His eyes were not like that before. They are white from edge to edge.", next("known_j1")),
    known_j1: takenSays("\"You. Always you.\" [pause] \"Good. I am tired of looking.\"", next("ask")),
    unknown: takenTold("You know the face. It is Nikoli's, to the last scar. But there is frost in this one's beard, and his eyes are white from edge to edge.", next("unknown_j1")),
    unknown_j1: takenSays("\"Not Nikoli. Look again.\" [pause] \"Jaeger. I am his brother. I was.\"", next("ask")),
    ask: takenTold("The knights do not look at you. They do not look at anything.", [
        act("\"Those things killed your people.\"", [go("war_j1")]),
        act("\"Since when does the king lend you his knights?\"", [go("king_j1")])
    ]),
    war_j1: takenSays("\"Da. Nine hundred, in one morning. I counted them.\" [pause] \"Now they stand where I stand, and stop when I stop. I also found it strange. At first.\"", next("whose")),
    king_j1: takenSays("\"They do not answer to king.\" [pause] \"King does not answer to king.\"", next("whose")),
    whose: takenTold("Something about that is wrong, and he seems to know it. His brow creases, like a man who has walked into a room and forgotten why.", [act("\"Then who do they answer to?\"", [go("tilt")])]),
    tilt: say(poseImage('arc_knight', 'turn'), "The Great Bridge")("His lips move, and no sound comes out. Behind him both knights tilt their helms, at the same moment, the same way, as if they were listening too.", next("voice_j1"), { sfx: "whispers", sfxVolume: 0.5 }),
    voice_j1: takenSays("\"One voice. The madman in his ditch. The soldiers in the sand. My garrison, over our heads. These two.\" [pause] \"In all of them, one voice, and I thought it was mine.\"", next("voice_j2")),
    voice_j2: takenSays("\"It says the machine stays asleep. It says you stay here.\" [pause] \"I told it no, once. I do not remember what came after.\"", next("draw")),
    draw: takenTold("Violet light crawls up through the cracks in his armour. The two knights draw, together, with a single sound.",
        fight("Draw your weapon.", { enemies: ["JAEGER_SHACKLED", { id: "ARC_KNIGHT_ESCORT", levelOffset: -3 }, { id: "ARC_KNIGHT_ESCORT", levelOffset: -3 }], bgm: "apexPredatorBgm", afterVictory: { encounterId: "jaeger_bridge_won" } }),
        { effect: "shake", sfx: "whispers", sfxVolume: 0.7 })
});

export const jaegerBridgeWon = story("jaeger_bridge_won", "The Great Bridge", "warlordHeroPortrait", "out", {
    out: say(poseImage('arc_knight', 'knee'), "The Great Bridge")("Jaeger goes down on one knee. Behind him the fire on both knights goes out, in the same instant, like a breath let go. There is nothing in the black plate but ash.", next("eyes"), { bgm: "none", ambience: "none" }),
    eyes: bridgeTold("The white drains out of his eyes. What is under it is dark, and very tired.", next("eyes_j1")),
    eyes_j1: say(JAEGER_SITS, "Jaeger")("\"It is quiet.\" [pause] \"You do not know what that is. Quiet.\"", next("eyes_j2")),
    eyes_j2: jaegerSays("\"My brother. He lives?\"", [
        act("\"He's above, holding your outpost.\"", [go("lives_j1")]),
        act("\"Why should I tell you?\"", [go("refuse_j1")])
    ]),
    lives_j1: jaegerSays("\"Holding it. Nikoli.\" [weary chuckle] \"Then we are losing it.\"", next("heart_j1")),
    refuse_j1: jaegerSays("\"...Good. That is right answer. Keep giving it.\"", next("heart_j1")),
    heart_j1: jaegerSays("\"I took the heart out of the Maulwurf. It told me to. Then it told me to throw it in the fire, and I put it in my coat.\" [pause] \"I think that was me. I would like that to have been me.\"", next("heart_j2")),
    heart_j2: jaegerSays("\"I will sit with the machine. Bring Nikoli. It will wake for him, it is stupid also.\" [pause] \"Bring him soon. Before it finds me again.\"", next("walks")),
    walks: bridgeTold("He gets up by leaning on the greatsword, and goes ahead of you over the bridge, toward the hangar, one hand on the wall like an old man.", end("Let him go.", [grant("jaeger_halls_won")]))
});

/* ---- back up for Nikoli: the outpost's yard ---- */
const yard = say(CODEY_IMG, "The Outpost");
export const outpostReturn = story("outpost_return", "The Outpost", "nightbladeHeroPortrait", "yard", {
    yard: yard("You climb out of the hatch into the cold. The three of them are in the yard. Nikoli sees your face, and stops in the middle of a joke.", [act("\"I found the Maulwurf.\"", [go("yard_n1")])], { bgm: "none" }),
    yard_n1: nikoliSays("\"Ha! Is big? Nikoli's grandmother say it is big like...\"", next("tell")),
    tell: yard("You tell him who else you found.", next("tell_n1")),
    tell_n1: nikoliSays("\"...Jaeger.\"", [act("\"He had two Arc Knights with him.\"", [go("tell_m1")])]),
    tell_m1: mentoras("\"With him.\" [pause] \"Those knights broke his army. He hated them more than he hated me, and he worked at that.\"", next("tell_m2")),
    tell_m2: mentoras("\"He would have cut off his own hand before he stood beside one. Nobody ordered that. Not the king. Jaeger never took an order in his life.\"", next("hand")),
    hand: codeySigns("Codey holds up one hand, fingers spread, and touches them one by one: a madman, a soldier, a knight, a crown, the big man with the greatsword. Then he turns the hand over, and taps the palm.", next("hand_m1")),
    hand_m1: mentoras("\"One hand.\" [pause] \"...I had wondered.\"", next("hand_n1")),
    hand_n1: nikoliSays("\"Nikoli goes down. Machine need Nikoli.\" [pause] \"Brother also.\"", next("hand_m2")),
    hand_m2: mentoras("\"We hold the yard until it wakes. How will we know?\"", next("hand_n2")),
    hand_n2: nikoliSays("\"It will scream, Commander. Is Panzerian.\"", next("down")),
    down: yard("He is on the ladder before anyone can answer him. For once he is not grinning.", end("Go down after him.", [grant("nikoli_down")]))
});

/* ---- the brothers, and what the boiler wants ---- */
const hangar = say(NIKOLI_IMG, "The Hangar");
const GOOD = { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } };
export const nikoliHalls = story("nikoli_halls", "Nikoli", "warlordHeroPortrait",
    () => (has("maulwurf_heart") && beastDone() ? "beast_n1" : has("dig_done") ? "camp_n1" : has("maulwurf_awake") ? "awake_n1" : !has("maulwurf_heart") ? "face"
        : has("maulwurf_fire") && has("maulwurf_water") ? "ready_n1" : has("maulwurf_fire") ? "water_n1" : has("maulwurf_water") ? "fire_n1" : "both_n1"), {
    face: hangar("Nikoli stands in front of his brother. Neither of them has said anything yet. You have never seen Nikoli be quiet for so long.", next("face_n1"), { bgm: "none" }),
    face_n1: nikoliSays("\"You look terrible.\"", next("face_j1")),
    face_j1: jaegerSays("\"You look fat.\"", next("laugh")),
    laugh: hangar("Something that is almost a laugh goes round the hangar, and dies there.", next("laugh_n1")),
    laugh_n1: nikoliSays("\"Why, brother? The hunting. The Commander. All of it. Why?\"", next("laugh_j1")),
    laugh_j1: jaegerSays("\"It never told me anything I was not already thinking. Only a little more of it. Every day, a little more.\" [pause] \"You do not hear it come in.\"", next("gives")),
    gives: hangar("He reaches into his coat and holds out a lump of black iron, ribbed like a heart and still faintly warm. Nikoli takes it in both hands.", next("gives_j1")),
    gives_j1: jaegerSays("\"It is on the stair already. I hear it. When it has me again I will kill you, and I will smile when I do it.\" [pause] \"So finish it, brother. While it is me who asks.\"", next("grip")),
    grip: hangar("He turns the greatsword round and holds out the grip. Nikoli looks at it. Then Nikoli looks at you.", [
        act("\"No. He lives.\"", [go("spare_n1")]),
        act("\"Give him what he asks, Nikoli.\"", [go("mercy")]),
        act("\"He's your brother. You choose.\"", [go("choose")])
    ]),
    // Nikoli's to decide: he cannot
    choose: hangar("Nikoli takes the sword. He holds it a long moment, and the point shakes. Then he lets it down.", next("choose_n1")),
    choose_n1: nikoliSays("\"Nikoli cannot. Nikoli is sorry, brother. You will have to live.\"", next("spare_j1")),
    // spared
    spare_n1: nikoliSays("\"You hear? You live. Is decided.\"", next("spare_j1")),
    spare_j1: say(JAEGER_SITS, "Jaeger")("\"It will come back.\"", next("spare_n2")),
    spare_n2: nikoliSays("\"Then stand on bridge, and when it comes, tell it no. You are most stubborn man in Panzeria. Nikoli has been second for whole life.\"", next("stands")),
    stands: hangar("Jaeger looks at the sword for a while. Then he turns it the right way round, and walks to the hangar's gateway, and plants himself in it with his back to you both.",
        [act("Continue.", [GOOD, grant("maulwurf_heart"), grant("jaeger_spared"), go("need_n1")])]),
    // what he asked for
    mercy: hangar("Nikoli takes the sword. He puts his forehead against his brother's, as they must have done when they were boys, and says something in Panzerian too low for you to hear.", next("mercy_j1")),
    mercy_j1: jaegerSays("\"Da.\" [softly] \"I remember.\"", next("mercy_2")),
    mercy_2: hangar("It is quick. Afterwards Nikoli carries him to the edge himself, and gives him to the fire under the city, the way Panzerians do. Then there is only the greatsword, and he is gone.", next("mercy_n1")),
    mercy_n1: nikoliSays("\"Take sword. Nikoli has one already.\" [pause] \"Nikoli has one just the same.\"",
        [act("Take it.", [{ type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_HALLS" } }, { type: "GIVE_ITEM", payload: { itemId: "panzerian_greatsword", qty: 1 } }, grant("maulwurf_heart"), grant("jaeger_dead"), go("need_n1")])]),
    // the war beast, dead
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikoli promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    // the errands
    need_n1: nikoliSays("\"So. Heart we have. Now boiler want fire, and boiler want water. Not little fire from tinderbox. Living fire, from great forge in foundry. It burn since grandmother was small.\"", next("need_n2")),
    need_n2: nikoliSays("\"Water is in old cistern, in clan halls. Everything else down here is lava or beer, and beer is gone.\" [pause] \"Nikoli look.\"", end("\"Fire and water.\"")),
    both_n1: nikoliSays("\"Living fire, from great forge in foundry, west side. Water, from cistern in clan halls, east side. Nikoli stay and say nice things to machine.\"", end()),
    fire_n1: nikoliSays("\"Water, good! Now fire. Great forge, in foundry, west side. Do not touch with hand. Nikoli's uncle touch with hand.\"", end()),
    water_n1: nikoliSays("\"Good fire. Angry. Now water, or it eat its own boiler. Old cistern, in clan halls, east side.\"", end()),
    ready_n1: nikoliSays("\"Fire. Water. Heart. Come, to machine! Nikoli want witness.\"", end()),
    awake_n1: nikoliSays("\"She is awake and she is bored, and that is very bad in a drill. We go when you say. Climb in.\"", end()),
    camp_n1: nikoliSays("\"One bent drill, one tired Nikoli. Give him time, he fix one of them.\"", end())
});

export const jaegerHalls = story("jaeger_halls", "Jaeger", "warlordHeroPortrait",
    () => (has("dig_done") ? "after_j1" : has("jaeger_spared") ? "guard_j1" : has("nikoli_down") ? "both" : "sits_j1"), {
    sits_j1: say(JAEGER_SITS, "Jaeger")("Jaeger sits against the Maulwurf's treads. His sword lies on the floor, well out of his own reach. \"Still quiet. Go, while it is.\"", end()),
    both: say(NIKOLI_IMG, "Jaeger")("He does not look at you. He is looking at his brother.", end()),
    guard_j1: jaegerSays("Jaeger stands in the gateway with his back to you, facing the bridge. The greatsword is in his hands again, and his hands are steady. \"Nothing comes over. Go and dig.\"", end()),
    after_j1: jaegerSays("There is ash on the bridge, in drifts, and black plate in it. Jaeger has not moved from the gateway. \"It talks at night. I talk back.\" [pause] \"I am very boring. It is losing interest.\"", end())
});

/* ---- the fire and the water ---- */
const FORGE_IMG = { sheet: "objHallsForge", col: 0, row: 0 }, CISTERN_IMG = { sheet: "objHallsCistern", col: 0, row: 0 };
const SLAG_IMG = { sheet: "slagFiendPortrait", col: 0, row: 0, size: 192 }, ENGINE_IMG = { sheet: "warConstructPortrait", col: 0, row: 0 };
const forge = say(FORGE_IMG, "The Great Forge"), cistern = say(CISTERN_IMG, "The Old Cistern");
const wanted = (id) => has("maulwurf_heart") && !has(id);
export const greatForge = story("great_forge", "The Great Forge", "objHallsForge", () => (wanted("maulwurf_fire") ? "reach" : "burning"), {
    burning: forge("The great forge of the halls. Nobody has fed it in years, and it has never gone out. Somewhere in the back of it, something breathes.", end()),
    reach: forge("You reach in for a living coal, and the forge moves. What you took for slag heaped at its mouth has shoulders, and a hammer, and a beard.", next("master"), { bgm: "none", effect: "shake" }),
    master: forge("He was the master here. The curse took him at his work and he would not leave it, so it kept him. The slag has cooled over him and the forge has closed round his back, until there is no saying where the man stops.",
        [...fight("Take the fire from him.", { enemies: [{ id: "SLAG_FIEND", levelOffset: 3 }], afterVictory: { encounterId: "great_forge_won" } }), act("Back away.", [END])], { image: SLAG_IMG })
});
export const greatForgeWon = story("great_forge_won", "The Great Forge", "objHallsForge", "still", {
    still: forge("The hammer stops. In the quiet, all through the foundry, others stop with it: a long way off, one after another, until the last of them has put his hammer down.", next("coal"), { bgm: "none" }),
    coal: forge("You lift out one coal with the master's own tongs. It is the colour of a sunset, and it does not dim.", end("Take the living fire.", [grant("maulwurf_fire")]))
});
export const hallsCistern = story("halls_cistern", "The Old Cistern", "objHallsCistern", () => (wanted("maulwurf_water") ? "kneels" : "cold"), {
    cold: cistern("A cistern of black stone, full to the lip. It is snowmelt, come down through a mile of mountain, and it is the only cold thing in the city.", end()),
    kneels: cistern("A suit of Panzerian armour kneels at the cistern with one gauntlet in the water to the elbow, a boiler ticking in its chest. It has been cooling itself here since the war. You uncork the cask, and two eyes light in the horned helm. There is nobody inside it.", next("order"), { bgm: "none" }),
    order: cistern("Its orders were never taken back. The last of them must have been simple. Nobody drinks.",
        [...fight("Fight it.", { enemies: [{ id: "WAR_CONSTRUCT", levelOffset: 2 }], afterVictory: { encounterId: "halls_cistern_won" } }), act("Back away.", [END])], { image: ENGINE_IMG, effect: "shake" })
});
export const hallsCisternWon = story("halls_cistern_won", "The Old Cistern", "objHallsCistern", "folds", {
    folds: cistern("It folds down over the cistern's edge and the water closes on its boiler, and there is one great sigh of steam. You wait until it has finished. Then you fill the cask.", end("Take the water.", [grant("maulwurf_water")]), { bgm: "none" })
});

/* ---- the Maulwurf ---- */
const machine = say(MAULWURF_IMG, "The Maulwurf");
export const maulwurf = story("maulwurf", "The Maulwurf", "objMaulwurf",
    () => (!has("maulwurf_found") ? "found" : has("maulwurf_awake") ? "board" : !has("nikoli_down") ? "again"
        : has("maulwurf_heart") && has("maulwurf_fire") && has("maulwurf_water") ? "wake" : "plates"), {
    found: machine("In the middle of the hangar, under a skin of soot, it waits: a great iron mole on its treads, its nose one long spiral drill, brass stacks rising from its back. The Maulwurf.", next("found_2")),
    found_2: machine("Its boiler is cold and its gauges are dead. On its flank the Panzerian tiger is cast in the iron, and under it, scratched deep by some hand long gone, one word: Altus.",
        end("Go back up for Nikoli.", [grant("maulwurf_found")])),
    again: machine("The Maulwurf sleeps on its treads, cold. It will take Nikoli's hands to wake it.", end()),
    plates: machine("Nikoli has half the plates off already, and has laid them out on the floor in an order that only makes sense to Nikoli.", end()),
    // woken
    wake: machine("Nikoli is inside the machine to the waist. He pours the water in, sets the coal beneath it, and holds out a hand behind him for the heart.", next("wake_n1"), { bgm: "none" }),
    wake_n1: nikoliSays("\"Now somebody say nice thing to it. Quick. Before gauge go in red.\"", [act("\"Good mole.\"", [go("beat")]), act("Kick it.", [go("beat")])]),
    beat: machine("For a moment there is nothing. Then, deep in the iron, one beat. Then another. The gauges jump, the stacks shriek from one end of the hangar to the other, and every lamp on the Maulwurf comes alight.", next("beat_n1"), { effect: "shake", sfx: "cinematicBoom", sfxVolume: 0.6 }),
    beat_n1: nikoliSays("\"HA! Is alive! Grandmother, you see?\"", next("come")),
    come: machine("They heard it in the yard. The echo has hardly died before Mentoras and Codey come running over the bridge, their packs on their backs, and Mentoras does not stop to look at the machine.", next("come_m1")),
    come_m1: mentoras("\"The outpost is gone. They came down out of the hills at first light. More than I could count.\" [pause] \"All of them in step.\"", [
        act("Continue.", [go("spared_m1")], [on("jaeger_spared")]), act("Continue.", [go("dead_m1")], [off("jaeger_spared")])
    ]),
    spared_m1: mentoras("\"Jaeger let us by. He said, Commander. He did not say anything else.\" [pause] \"He is still standing there.\"", next("shut")),
    dead_m1: mentoras("\"Jaeger?\" [pause] \"...I see.\" [quietly] \"I am sorry, Nikoli. He was the only one who ever made me check my maps twice.\"", next("shut")),
    shut: codeySigns("Codey points at the hatch far above, and closes his hand. Then he points at the drill, and opens it.", next("shut_n1")),
    shut_n1: nikoliSays("\"Da. No more outpost. Only down.\"", end("\"Only down.\"", [grant("maulwurf_awake")])),
    // aboard: the dig, the first of its three fights
    board: machine("The Maulwurf stands shaking on its treads, its drill turning slowly. Once it goes in there will be no stopping, and no rest, until it comes out.", [act("Climb aboard.", [go("dig")]), act("Not yet.", [END])]),
    dig: machine("The drill bites, and the hangar goes away behind you in the noise. Nikoli drives with both feet against the wall. An hour in, the rock on the left begins to sound hollow.", next("dig_n1"), { bgm: "none", effect: "shake" }),
    dig_n1: nikoliSays("\"Old kennels! Nikoli forget about old kennels!\"", next("claws")),
    claws: machine("The plates buckle inward. The claws come through first. Then a hook, on a long pole.",
        fight("Hold the breach.", { enemies: [{ id: "BEAST_HANDLER", levelOffset: -3 }, { id: "TIGER", levelOffset: -3 }], allies: [{ id: "HOODED_STRANGER_ALLY" }], afterVictory: { encounterId: "dig_kennels" } }), { effect: "shake", image: { sheet: "tigerPortrait", col: 0, row: 0, size: 192 } })
});

/* ---- the dig: no rest between the fights ---- */
const travel = (to) => ({ type: "TRAVEL", payload: { to } });
const TO_NAMUH = [grant("namuh_reached"), travel("NAMUH")];
const NAMUH = { type: "world_has_namuh" }, NO_NAMUH = { type: "world_lacks_namuh" };
export const digKennels = story("dig_kennels", "The Dig", "objMaulwurf", "wedge", {
    wedge: machine("Codey kicks the last of them out through the hole, and Mentoras wedges a plate across it with his shoulder. The Maulwurf has not slowed at all.", next("slows"), { bgm: "none" }),
    slows: machine("Then it does. There is another sound in the rock ahead, under the drill's: iron on stone, patient, coming the other way.", next("slows_n1"), { effect: "shake" }),
    slows_n1: nikoliSays("\"Is ours! Warlord armour! With nobody inside! They dig here since the war, and nobody tell them stop!\"", next("lever_n1")),
    lever_n1: nikoliSays("\"Commander, hold this! No, other this!\"",
        fight("Get in front of it.", { enemies: [{ id: "WAR_CONSTRUCT", levelOffset: -4 }], allies: [{ id: "NIKOLI" }], afterVictory: { encounterId: "dig_engines" } }), { effect: "shake", image: ENGINE_IMG })
});
export const digEngines = story("dig_engines", "The Dig", "objMaulwurf", "drive", {
    drive: machine("The Maulwurf goes over what is left of it with a lurch. Nobody sits down. The lamps have started to flicker, and the rock outside has changed.", next("blocks"), { bgm: "none" }),
    blocks: machine("It is not rock. It is dressed stone, block on block, blacker than anything Panzerian and a great deal older. The drill goes through a wall with figures cut in it: a crowd, kneeling, every one of them with his hands pressed over his ears.", next("blocks_m1")),
    blocks_m1: mentoras("\"Do not stop here.\"", next("walled")),
    walled: machine("What comes in through the gap is not a beast, and it is not a machine. They were walled up in here a very long time ago, and they have not finished praying. Nikoli lets go of the levers.",
        fight("Drive them out.", { enemies: [{ id: "ANCIENT_CULTIST", levelOffset: -1 }, { id: "SKELETAL_WARRIOR", levelOffset: -1 }, { id: "SKELETAL_WARRIOR", levelOffset: -1 }],
            allies: [{ id: "HOODED_STRANGER_ALLY" }, { id: "NIKOLI" }], afterVictory: { encounterId: "dig_deep" } }), { effect: "shake", sfx: "whispers", sfxVolume: 0.6, image: { sheet: "ancientCultistPortrait", col: 0, row: 0 } })
});
export const digDeep = story("dig_deep", "The Dig", "objMaulwurf", "tick", {
    // the quiet stop: Nikoli asks, once
    tick: machine("The boiler has to cool, Nikoli says, and for once nobody argues. The four of you sit on the iron floor in the red light of the gauges, and listen to the rock tick.", next("tick_n1"), { bgm: "none" }),
    tick_n1: nikoliSays("[gently] \"Commander. The boy. Jacob.\" [pause] \"Nikoli ask once. Then never again.\"", next("knife")),
    knife: codeySigns("Codey stops sharpening his knife.", next("knife_m1")),
    knife_m1: mentoras("[barely above a whisper] \"The last thing I ever said to him was that he was not good enough.\"", next("coat")),
    coat: machine("Nobody asks him anything else. After a while Nikoli gets up, puts his own coat round the Commander's shoulders, and goes back to the levers.", next("through")),
    // out
    through: machine("Near morning, if there is a morning down here, the drill stops screaming. There is nothing in front of it. It is turning in open air.", next("steps"), { effect: "shake" }),
    steps: machine("The lamps reach out into a dark with no far wall. There are steps, each as tall as a man, going down. A long way below them something hums, on one low note, and the shackles on your wrists grow warm.", next("steps_m1"), { sfx: "whispers", sfxVolume: 0.4 }),
    steps_m1: mentoras("\"This is the place. Under the capital. Under everything.\"", [act("Continue.", [go("slip")], [NAMUH]), act("Continue.", [go("steps_n1")], [NO_NAMUH])]),
    // the rift: they never get to the steps
    slip: machine("Then the note under you changes. The lamps swing, all of them, the same way, and it is not down. The ledge the Maulwurf stands on is black dressed stone, and it is no longer there.", next("slip_n1"), { effect: "shake", sfx: "whispers", sfxVolume: 0.6 }),
    slip_n1: nikoliSays("\"Commander! Levers do nothing! Nikoli pulls, and she goes sideways!\"", next("slip_m1"), { effect: "shake" }),
    slip_m1: mentoras("\"It is the rift! Hold on to something! Codey, hold on to...\"", next("fall")),
    fall: machine("You fall for a long time in a direction that has no name. There is violet on every side, thin as smoke, and all of it is streaming the other way, past you, up toward Altus. Somebody has hold of your hand. Then there is ground.",
        next("land"), { effect: "shake", sfx: "cinematicBoom", sfxVolume: 0.6 }),
    land: machine("The Maulwurf comes down on its treads, rocks twice, and stands. The drill winds down. When the hatch drops open there is no stair outside, and no capital: only grey ground, a grey sky, and no sun in it.",
        [act("Climb out.", [grant("dig_done"), ...TO_NAMUH])]),
    // (a world from before there was a map, which has no Namuh in it)
    steps_n1: nikoliSays("\"Drill is finished, Commander. Nikoli also.\"", next("steps_m2")),
    steps_m2: mentoras("\"It took a night to dig, and it is an hour to walk. We go back to the hangar, and we rest, and we come down ready.\" [pause] \"Nobody goes down those steps alone. That includes me.\"", end("Walk back up the tunnel.", [grant("dig_done")]))
});
const TUNNEL_IMG = { sheet: "encounter_maulwurf_tunnel", col: 0, row: 0, size: 192 };
export const maulwurfTunnel = story("maulwurf_tunnel", "The Maulwurf's Tunnel", "encounter_maulwurf_tunnel", () => (!worldHasNamuh() ? "mouth" : "follow"), {
    mouth: say(TUNNEL_IMG, "The Maulwurf's Tunnel")("The tunnel runs down into the north, straight as a rule, and warm air moves in it like breath. At the far end are the steps, and the hum. Not yet. Not until all of you are ready.", end()),
    // (whoever was not aboard, whoever has ridden back up, and a save from before the dig broke through)
    follow: say(TUNNEL_IMG, "The Maulwurf's Tunnel")("The tunnel runs down into the north, straight as a rule. It is an hour to walk. At the end of it there are no steps any more, and no ledge: only an edge, and violet light going by it like smoke. The tracks of the Maulwurf go over.", [
        act("Step off the edge.", TO_NAMUH), act("Not yet.", [END])])
});
/* the Maulwurf where it came out: nothing more of the story yet, only the way back up (and Nikoli's old errand, handed in to him here as in the hangar) */
export const maulwurfLanded = story("maulwurf_landed", "The Maulwurf", "objMaulwurf", () => (has("maulwurf_heart") && beastDone() ? "beast_n1" : "stands"), {
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikoli promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    stands: machine("The Maulwurf stands where the rift let go of it, ticking as it cools. The others are aboard, bent over the gauges and the map, trying to agree on where this is. She still has enough steam in her to go back the way she came.", [
        act("Ride back up to the outpost.", [travel("OUTPOST")]), act("Stay.", [END])])
});
