/* Act IV: Namuh (docs/story.md; quests the_wrong_side, no_one_raises_a_voice, the_ones_who_stayed and hands_on_the_glass). The dig broke into the rift under the
   capital (maulwurf.js dig_deep), and threw the four of them out in the one land nobody can walk into, or out of. Where everything stands:
   world/namuhSites.js; who stands where: story/heroes.js namuhPeople; the scenes that spring on a step: story/storyAmbush.js.

     namuh_arrival      by the wreck: where they are. Codey is home (namuh_woken)
     maulwurf_wreck, mentoras_namuh, nikoli_namuh, codey_namuh   between scenes
     namuh_village      coming into the village: nobody, and then their shadows, burnt on the walls and the ground (namuh_village_seen)
     namuh_shadow, namuh_cottage, namuh_hearth, namuh_slate      what is left there; the first house and the school's wall are asked for
     namuh_well         both seen: Codey casts his shadow, and others come off the walls (the fight; namuh_well_after: namuh_mourned). Later, with
                        the lamp: what sits in the dark down there (the fight; namuh_well_light: namuh_well_lit)
     namuh_hollow       the ones who stayed (namuh_found): the elder, and the shadows she keeps a fire for; the morning it burned; the lamp
     namuh_elder        the well lit: Mentoras and Nikoli tell of the meeting and the war, and she tells how the glass is passed (namuh_told)
     namuh_warden       at the wall: its warden, Codey's teacher (the boss; namuh_warden_won: warden_spared or warden_dead, glacier_open)
     namuh_gate         the slab, open from then on, both ways (TRAVEL)
     namuh_out          outside, on the forest's side: the end of the act (namuh_left)
     glass_hands        the same hands in the glacier's hollows, for whoever finds them from outside long before

   The tragedy (docs/story.md), told in pieces: in another age the artifact came to two lands. Namuh would not have it. Infernus embraced it, and what
   Infernus asked of it had to be paid for by somebody: one morning it was Namuh. One breath of light, the sand at the land's edge fused into the Glass
   Glacier, and of the people nothing left but their shadows, burnt where they had stood. Infernus came to its own end after. A few of the Namuh, Codey
   among them, found the way back out of their shadows: it is called casting your shadow. When Altus dug the artifact up, those few, the nightblades,
   were sent to stop it before it happened again. Panzeria came the same day to ask for its share. Nobody at that meeting wanted a war; the king gave an
   order that was not his, and there was one.
   The sign that runs through it, a hand held up, open: enough. It is what the Namuh told the artifact, and what they came to tell Altus, who took it
   for surrender.
   Hinted at, and no more: that there is somebody in the artifact ("it was never empty"), and that he spoke through the king. He is not named. Not told
   either: that the people of Infernus were the Alterians' own ancestors.
   The Namuh sign; what they sign is written without quotes, as the narrator reads it. */
import { has } from '../../heroes.js';
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { poseImage } from '../../encounterPoses.js';
import { next, END, say, act, go, grant, on, off, end, story } from '../stageKit.js';

const CODEY_IMG = poseImage('codey', 'sign'), NIKOLI_IMG = poseImage('nikoli', 'stand'), STRANGER_IMG = poseImage('stranger', 'stand');
const ELDER_IMG = { sheet: "namuhElderSprite", col: 0, row: 0, size: 64 }, CHILD_IMG = { sheet: "namuhChildSprite", col: 0, row: 0, size: 64 };
const WARDEN_IMG = { sheet: "namuhWardenBattle", col: 0, row: 0 };
const WARDEN_STANDS = { sheet: "namuhWardenSprite", col: 0, row: 0, size: 64 };
const WRECK_IMG = { sheet: "objMaulwurfWreck", col: 0, row: 0, size: 192 }, HOUSE_IMG = { sheet: "objNamuhHouse1", col: 0, row: 0, size: 160 };
const SLATE_IMG = { sheet: "namuhScenes", col: 0, row: 0 }, WELL_IMG = { sheet: "namuhScenes", col: 1, row: 0 }, LIT_IMG = { sheet: "namuhScenes", col: 2, row: 0 };
const HANDS_IMG = { sheet: "namuhScenes", col: 3, row: 0 }, OPEN_IMG = { sheet: "namuhScenes", col: 4, row: 0 };
const BURNT_IMG = { sheet: "namuhScenes", col: 5, row: 0 }, CAST_IMG = { sheet: "namuhScenes", col: 6, row: 0 }, GLASS_IMG = { sheet: "namuhScenes", col: 7, row: 0 };
const nikoliSays = say(NIKOLI_IMG, "Nikoli"), mentoras = say(STRANGER_IMG, "Mentoras");
const codeySigns = say(CODEY_IMG, "Codey"), elderSigns = say(ELDER_IMG, "The Elder"), childSigns = say(CHILD_IMG, "The Child");
const GOOD = { type: "MODIFY_CORRUPTION", payload: { amount: -5, target: "active_character" } };
export const travel = (to) => ({ type: "TRAVEL", payload: { to } });
const fight = (text, payload) => [act(text, [{ type: "START_BATTLE", payload: { noEscape: true, bgm: "capitalBattleBgm", ...payload } }])];
const WITH = [{ id: "HOODED_STRANGER_ALLY" }, { id: "CODEY_ALLY" }];   // (Mentoras and Codey)
const BEAST_QUEST = "panzerian_war_beast";   // (Nikoli's old errand can still be handed in to him here)
const beastDone = () => { const q = gameState.quests || {}; return !!(q.active && q.active[BEAST_QUEST]) && QuestModel.checkCompletion(gameState, BEAST_QUEST); };

/* ---- the wreck ---- */
const wreck = say(WRECK_IMG, "The Wreck");
export const namuhArrival = story("namuh_arrival", "The Wrong Side", "objMaulwurfWreck", "wake", {
    wake: wreck("The first thing you notice is that nothing is ticking. The Maulwurf lies with its nose in the ground, and its boiler is cold, as if it had been out for years.", next("sky"), { bgm: "none", ambience: "none" }),
    sky: wreck("There is no tunnel behind it. There is no roof over you either. There is grey earth in every direction, and dead trees standing in it, and a sky the colour of a bruise.", next("sky_n1")),
    sky_n1: nikoliSays("\"Commander. Nikoli steered down.\" [pause] \"Nikoli is almost certain he steered down.\"", next("sky_m1")),
    sky_m1: mentoras("\"We hit the rift. We were meant to stand in front of it, and we went in through its side.\" [pause] \"So this is one of the places it goes.\"", next("knees")),
    knees: codeySigns("Codey is on his knees. He has one glove off and his hand flat on the ground, the way you would lay it on an animal to find out if it is alive.", next("knees_m1")),
    knees_m1: mentoras("[quietly] \"Codey?\"", next("home")),
    home: codeySigns("He does not look up. He makes one sign, a roof with two hands, and presses it to his chest.", next("home_m1")),
    home_m1: mentoras("\"...Home.\" [pause] \"He says this is home.\"", next("home_n1")),
    home_n1: nikoliSays("\"This?\" [pause] \"Nikoli is sorry, little brother. It must have been beautiful.\"", next("wall")),
    wall: codeySigns("Codey stands and points north. Far off, along the whole edge of the land, something catches the light: a wall of glass, higher than any mountain you have crossed. Then he turns and points all the way round. It has no end.", next("wall_m1")),
    wall_m1: mentoras("\"I have seen that wall from the other side. Nobody has ever got through it.\" [pause] \"I never asked myself what had made it.\"", next("path")),
    path: codeySigns("There is a path. Codey is on it already, walking fast, like a man who knows exactly what is at the end of it.", end("Follow the path.", [grant("namuh_woken")]))
});

export const maulwurfWreck = story("maulwurf_wreck", "The Maulwurf", "objMaulwurfWreck", () => (has("glacier_open") ? "left" : "cold"), {
    cold: wreck("The great iron mole, on its side in the grey dirt. Its heart is still in it. Now and then, if you wait, it beats once.", end()),
    left: wreck("Somebody has scratched a word into the plate under the tiger, where it used to say Altus. The hand is Nikoli's. It says: good.", end())
});

export const mentorasNamuh = story("mentoras_namuh", "Mentoras", "hoodedStrangerBattle",
    () => (!has("namuh_woken") ? "dazed" : has("glacier_open") ? "out_m1" : has("namuh_told") ? "wall_m1" : has("namuh_well_lit") ? "hollow_m2" : has("namuh_found") ? "hollow_m1" : has("namuh_mourned") ? "mourned_m1" : "wreck_m1"), {
    dazed: mentoras("He is sitting up, and counting the three of you, and then counting again.", end()),
    wreck_m1: mentoras("\"Go on with him. I will help Nikoli get the packs out, and catch you up.\" [pause] \"He should not walk in there alone.\"", end()),
    mourned_m1: mentoras("\"They had a school.\" [pause] \"Go on. Codey says there is somewhere further. Somewhere there was still a fire, when he left.\"", end()),
    hollow_m1: mentoras("\"She has not taken her eyes off my hands since I sat down. I think she knows what they dug up.\"", end()),
    hollow_m2: mentoras("\"Go and tell her. I will come with you.\" [pause] \"I have to come with you.\"", end()),
    wall_m1: mentoras("\"I have asked soldiers to hold a gate. I never asked one to hold it all these years, with nobody to tell him he could stop.\"", end()),
    out_m1: mentoras("\"The stair under the capital is gone, and so is the tunnel. We will have to find another way in to him.\" [pause] \"But we have seen what it does, now, when it is finished with people. I think that was worth a machine.\"", end())
});
export const nikoliNamuh = story("nikoli_namuh", "Nikoli", "nikoliBattle",
    () => (beastDone() ? "beast_n1" : !has("namuh_woken") ? "dazed" : has("glacier_open") ? "out_n1" : has("namuh_told") ? "wall_n1" : "wreck_n1"), {
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikoli promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    dazed: nikoliSays("\"Nikoli has all his fingers. Give him a moment. He counts toes.\"", end()),
    wreck_n1: nikoliSays("\"She is not dead. She is sulking. Nikoli will sit with her.\" [pause] \"You have seen how quiet it is? Nikoli sang, before. It did not come back from anywhere.\"", end()),
    wall_n1: nikoliSays("\"Nikoli knocked on it. Best glass he ever saw. No bubble, no seam.\" [pause] \"Then something knocked back, and Nikoli stopped knocking.\"", end()),
    out_n1: nikoliSays("\"Trees! Nikoli can smell them! With leaves! He will never say bad word about tree again.\" [pause] \"He left good machine in there. She has good company.\"", end())
});
export const codeyNamuh = story("codey_namuh", "Codey", "nightbladeHeroPortrait",
    () => (!has("namuh_woken") ? "ground" : has("glacier_open") ? "out" : has("namuh_told") ? "wall" : has("namuh_found") ? "hollow" : "village"), {
    ground: say(poseImage('codey', 'sand'), "Codey")("His hand is flat on the grey ground. He does not seem to hear you.", end()),
    village: codeySigns("He signs a word you do not know, and then, slower, so that you can follow: this way.", end()),
    hollow: say(poseImage('codey', 'rise'), "Codey")("The child is up on the canvas, telling him something with her hands, very fast. He answers. It is the first time you have seen him talk without waiting for anybody to understand.", end()),
    wall: say(poseImage('codey', 'watch'), "Codey")("He is looking at the hands in the glass. He knows whose some of them are. You can tell by the ones he does not look at.", end()),
    out: codeySigns("He signs: I will go back. Then, after a moment: when it is safe to have a morning there.", end())
});

/* ---- the village ---- */
const village = say(HOUSE_IMG, "The Village"), burnt = say(BURNT_IMG, "The Village");
export const namuhVillage = story("namuh_village", "No One Raises a Voice", "objNamuhHouse1", "in", {
    in: village("A village. Cottages, a well, a wall with something cut into it. Nothing has fallen down and nothing has been broken into. A table stands outside with cups on it, set out for people who are only a moment away.", next("in_2"), { bgm: "none" }),
    in_2: burnt("Then you see her. On the wall of the first house is the shadow of a woman with her arm up, as if to keep the sun out of her eyes. There is no sun. There is no woman, either.", next("in_3")),
    in_3: burnt("They are everywhere, once you know. A man with a broom. A mother with somebody small by the hand. Somebody running. All of them fall the same way. You put your thumb to one, and it does not come off.", next("codey")),
    codey: codeySigns("Codey stands in front of the woman with her arm up. He signs a greeting. He waits, as you wait for someone who is slow to answer. He signs it again.", next("codey_m1")),
    codey_m1: mentoras("[quietly] \"He told me. In the cells, the second winter. I told him I understood.\" [pause] \"I did not. Go and look at the houses, and at that wall. Somebody should know what happened here, and it had better be us.\"", end("Look around.", [grant("namuh_village_seen")]))
});
export const namuhShadow = story("namuh_shadow", "A Shadow", "objNamuhShadow1", () => (has("namuh_well_lit") ? "back" : "lies"), {
    lies: burnt("Somebody's shadow, thrown long across the ground, from feet that are not there. All round it the ground has been bleached white. You could step over it. You find that you would sooner walk round.", end("Walk round.")),
    back: burnt("It is back where it was, and its edges are sharp again. When yours falls beside it, it moves over, to make room.", end())
});
export const namuhCottage = story("namuh_cottage", "A Cottage", "objNamuhHouse2", () => (has("namuh_well_lit") ? "lit" : "table"), {
    table: village("The table is laid for five. There are five of them on the wall behind it, sitting down. One is holding a cup. One is leaning over to tell another something.", end()),
    lit: village("The well's light comes in through the shutters. The five on the wall have all turned round to look at it. The cup has been put down.", end())
});
export const namuhHearth = story("namuh_hearth", "The First House", "objNamuhHouse1", () => (has("namuh_hearth_seen") ? "again" : "in"), {
    in: village("Inside is a long room with a row of pegs, and under every peg a name, cut in signs. These were the nightblades' cloaks. All the pegs are empty. Somebody dusted them, for a while.", next("board")),
    board: codeySigns("Codey takes a painted board down from over the hearth. There is a crown on it, and a bright stone held up under the crown, and a line of people in black walking toward it. Their hands are raised, and open, and empty.", next("board_c")),
    board_c: codeySigns("Your kingdom dug it up, he signs. We felt it from here. So everyone who could still walk was sent to tell you: put it down. He touches the last and smallest of the people on the board, and then himself.", next("gate_m1")),
    gate_m1: mentoras("\"I remember them. At the outer gate, in black, holding up their hands. Nobody in Altus had ever heard of a people called the Namuh.\" [barely above a whisper] \"We thought they were surrendering. We could not think to what.\"", [
        act("\"What did you do?\"", [go("done_m1")]),
        act("Say nothing.", [go("done_m1")])
    ]),
    done_m1: mentoras("\"We asked them in. Panzeria had come down the mountain that same morning, about the same stone. One table, three peoples, and nobody at it who could read their hands.\" [pause] \"I will tell you the rest. Not in this house.\"", end("Hang the board back up.", [grant("namuh_hearth_seen")])),
    again: village("Empty pegs, and a painted board over a cold hearth. The hands on it are open.", end())
});
export const namuhSlate = story("namuh_slate", "The School's Wall", "objNamuhSlate", () => (has("namuh_slate_seen") ? "again" : "rows"), {
    rows: say(SLATE_IMG, "The School's Wall")("Hands, cut into the stone in rows, each in another shape. In front of them is the shadow of a teacher with one arm up, and before her three small ones, with theirs up too.", next("reads")),
    reads: codeySigns("Codey puts his finger on the first and makes it. He goes along the row: water, bread, mother, stay close. You find that you know some of them. You had thought they were his.", next("last")),
    last: codeySigns("The last row stops short. The sign that should come next was never cut. She is making it, with her hand up, and the children are making it after her: one hand, held up high, and open.", next("last_m1")),
    last_m1: mentoras("\"Enough. That is the sign for enough.\" [pause] \"The stone came here, too. It would have given them anything they liked. They were teaching the children how to answer it.\"", [
        act("\"They said no?\"", [go("said_no")])
    ]),
    said_no: codeySigns("Codey nods. He holds up his own hand, open, as she does. Then he turns, and points with it, over the school and the wall of glass and a long way off. Somebody else, he signs, said yes.", next("said_no_m1")),
    said_no_m1: mentoras("[quietly] \"So that is what you were all holding up, at our gate.\"", end("Leave the wall.", [grant("namuh_slate_seen")])),
    again: say(SLATE_IMG, "The School's Wall")("Water. Bread. Mother. Stay close. And four hands in the air: enough.", end())
});

/* ---- the well ---- */
const well = say(WELL_IMG, "The Well"), wellLit = say(LIT_IMG, "The Well");
const bothSeen = () => has("namuh_hearth_seen") && has("namuh_slate_seen");
export const namuhWell = story("namuh_well", "The Well", "objNamuhWell",
    () => (has("namuh_well_lit") ? "lit" : has("namuh_found") ? "lamp" : has("namuh_mourned") ? "dark" : bothSeen() ? "rope" : "not_yet"), {
    not_yet: well("There is a well in the middle of the village. The bucket is dry, and so is the rope. Codey shakes his head and draws you away from it. He wants you to see the rest first.", end()),
    dark: well("Nothing in it but dark. You drop a stone, and you do not hear it land.", end()),
    rope: codeySigns("Codey sits down on the rim. He signs slowly, to be sure that you have it. They are not dead. The light took everything there was of us but this. He points at the ground, at the shadow of his own hand.", next("rope_m1"), { bgm: "none" }),
    rope_m1: mentoras("\"Show them, Codey. If you can stand to, here.\"", next("cast")),
    cast: say(CAST_IMG, "Codey")("He gets up. He breathes out, and there is nobody there. There is a shadow on the stones, the shape of him, and it goes over the well and down the far side as water would. Then it stands up, and it is Codey, with his hood crooked.", next("cast_m1"), { effect: "shake" }),
    cast_m1: mentoras("\"They call it casting your shadow. A few of them found the way back out of theirs. Most never did.\" [pause] \"The first time he did that in our cell, I swore off drink. There was nothing to drink. I swore off it anyway.\"", next("turn")),
    turn: burnt("Codey is smiling. Then he is not. His is not the only shadow moving. All over the village they are coming down off the walls, and across the ground, at the same moment, the same way.", next("turn_m1"), { sfx: "whispers", sfxVolume: 0.5 }),
    turn_m1: mentoras("\"Something has seen us.\" [pause] \"Codey. Codey, look at me. They do not know who you are. They do not know who they are.\"", next("knife")),
    knife: codeySigns("Codey draws his knife. He signs one word to them first. You know that one: it was on the wall. Mother.",
        fight("Stand with him.", { enemies: ["NAMUH_SHADOW", "NAMUH_SHADOW_THIRST", "NAMUH_SHADOW"], allies: WITH, afterVictory: { encounterId: "namuh_well_after" } }), { effect: "shake" }),
    // the elder's lamp
    lamp: well("The elder's lamp burns violet, and hardly flickers. You hold it over the well, and your own shadow jumps up behind you, as sharp as if it had been cut out. Down in the dark, something moves back from the light.", [
        act("Lower the lamp.", [go("lower")]), act("Not yet.", [END])
    ]),
    lower: well("The light goes down, and down, and the stones of the shaft go by it. Then it stops, though there is still rope in your hands. Something is holding the other end.", next("comes"), { bgm: "none" }),
    comes: well("It comes up the rope toward you. It has been down there in the dark since that morning, with nothing to show it what shape it was, and it has forgotten that it ever had one.",
        fight("Hold on to the rope.", { enemies: ["SHACKLED_SPIRIT", "NAMUH_SHADOW_THIRST", "SHACKLED_SPIRIT"], allies: WITH, afterVictory: { encounterId: "namuh_well_light" } }), { effect: "shake", sfx: "whispers", sfxVolume: 0.6 }),
    lit: wellLit("The light stands level with the rim, soft and violet, and gives off no heat. By it you can see them on every wall, going about: somebody with a bucket, somebody small running after somebody smaller.", end())
});
export const namuhWellAfter = story("namuh_well_after", "The Village", "nightbladeHeroPortrait", "lays", {
    lays: codeySigns("There is nothing to bury. Where each of them fell there is a dark place on the ground, and it is already fading. Codey goes from one to the next and keeps his hand flat on it until it is gone. Nobody hurries him.", next("lays_m1"), { bgm: "none", ambience: "none" }),
    lays_m1: mentoras("\"How many?\" [pause] \"In all of it. How many people lived here, Codey?\"", next("many")),
    many: say(poseImage('codey', 'watch'), "Codey")("Codey thinks. Then he makes the sign for stars.", next("smoke")),
    smoke: say(poseImage('codey', 'rise'), "Codey")("He gets up. He is looking past the last house, at the path that goes on. There, he signs. Not everyone could be sent: some were too old, and some too small. His hands are not quite steady. If anyone.", end("Go on together.", [GOOD, grant("namuh_mourned")]))
});
export const namuhWellLight = story("namuh_well_light", "The Well", "objNamuhWell", "falls", {
    falls: well("It lets go of the rope. The lamp drops the last of the way, and goes out, and for one breath you think that was all there was.", next("rises"), { bgm: "none" }),
    rises: wellLit("Then the bottom of the well is violet. It climbs the stones slowly, as water would, and stops at the rim. Out across the village, one after another, the walls come up out of the dark.", next("rises_2")),
    rises_2: burnt("And they are on them, with their edges back. The man goes on with his sweeping. On the wall of the first house, the woman takes her arm down from her eyes, and looks about her.", next("rises_3")),
    rises_3: codeySigns("She sees Codey. She signs something to him, a long way off, across the front of a house. He signs it back. You see that he is laughing. There is no sound in it at all.", end("Tell the elder.", [GOOD, grant("namuh_well_lit")]))
});

/* ---- the ones who stayed ---- */
export const namuhHollow = story("namuh_hollow", "The Ones Who Stayed", "namuhElderSprite", "tents", {
    tents: elderSigns("Two tents, and between them a fire, built high. On the canvas behind it are shadows, ten of them, sitting in a row with their hands to the warmth. There is nobody sitting in front of it.", next("raise"), { bgm: "none" }),
    raise: childSigns("The smallest one gets up. It comes down off the canvas and over the ground to your feet, and stands up as far as it can: a little girl, dark all through. She puts up her hands, open, and waits to see what you will do.", [
        act("Hold up your own hands, open.", [GOOD, go("same")]),
        act("Lay your weapon on the ground.", [GOOD, go("same")]),
        act("Stand still, and let Codey go first.", [go("same")])
    ]),
    same: childSigns("She looks at you for as long as it takes. Then she turns and runs, and her hands are going the whole way up the canvas: they saw, they saw, they answered.", next("elder")),
    elder: elderSigns("An old woman comes out of the tent, and she has a face, and it is wet. She takes Codey's in both hands and turns it to the fire. She signs a name. It is a long one, and it is not Codey.", next("elder_m1")),
    elder_m1: mentoras("\"Elsali.\" [pause] \"All these years. I never asked him if he had one.\"", next("few")),
    few: elderSigns("Everyone who could still cast was sent to you, she signs. I was too old to go, and these are too young to have learned. So I keep the fire up. We cannot do without a light, to be thrown by. She thinks that is quite funny.", next("tells")),
    tells: elderSigns("The star came to us, she signs, in another age. It was the brightest thing anybody had ever seen, and we could have whatever we asked of it. We asked it to go away. She holds up one hand, open. We had enough.", next("tells_2")),
    tells_2: elderSigns("So it was Infernus that had it. That was another land, and they were glad of it, and built it a house. They asked, and it gave. All of it had to be paid for by somebody. They did not like to ask who.", next("tells_3")),
    tells_3: elderSigns("One morning they asked for more than there was, and it reached through the air and took ours. It was one breath long, and it made no sound. The sand at the edge of the land stood up and was glass. Everybody was where they had been standing, and there was nobody standing there.", next("tells_4")),
    tells_4: elderSigns("It had Infernus too, in the end. There was nobody left to pay but them. A few of us found the way back to our hands, and a shadow does not grow old. We waited. We hoped that nobody would ever pick it up again.", [
        act("\"We picked it up.\"", [go("felt")]),
        act("\"Why did they not stop?\"", [go("ears")])
    ]),
    felt: elderSigns("I know, she signs. We felt it, the day you lifted it. So we sent you all the hands we had left. She looks at Codey, and past him, down the path, in case there should be any more of them coming. There are not.", next("lamp")),
    ears: elderSigns("She looks round at the dark before she answers, and makes the signs small, against her chest, where only you can see them. It is not empty, she signs. The star. It was never empty, and it does not like to be put down. She will not say any more about it.", next("lamp")),
    lamp: elderSigns("She lights a lamp at the fire, and it burns violet. In the village they have had none since the oil ran out, she signs. In the dark a shadow forgets its shape, and then it forgets whose it was. Hang this in the well, and it shows on every wall.", next("lamp_2")),
    lamp_2: elderSigns("But there is something down there that likes the dark. She pats Codey's cheek. Nightblades are for that.", next("lamp_c")),
    lamp_c: childSigns("The child leans in to the lamp. She gets darker, and sharper, until you can see that she has plaits, and that one has come undone. She looks down at herself, all over, delighted.", end("Take the lamp.", [grant("namuh_found")]))
});
export const namuhChild = story("namuh_child", "The Child", "namuhChildSprite", () => (has("namuh_well_lit") ? "sees" : "shy"), {
    shy: childSigns("She teaches you a sign. You make it back to her. She laughs so hard that she has to sit down. You will never find out what you said.", end()),
    sees: childSigns("She is out on the ground, sharp as cut paper, chasing your shadow. She catches it. You feel it: a small cold hand in yours.", end())
});
export const namuhElder = story("namuh_elder", "The Elder", "namuhElderSprite",
    () => (has("namuh_told") ? (has("warden_spared") ? "after_spared" : has("glacier_open") ? "after" : "go") : has("namuh_well_lit") ? "back" : "waits"), {
    waits: elderSigns("In the village, she signs. The well.", end()),
    back: elderSigns("You do not have to tell her. From the camp you can see it, violet, low down over the path. The shadows have all come round to that side of the tent to look. The elder wipes her face with the back of her wrist.", next("back_m1"), { bgm: "none" }),
    back_m1: mentoras("\"Codey. Put this in your hands for me. All of it.\" [pause] \"Do not make it kinder.\"", next("say_m1")),
    say_m1: mentoras("\"Ten years ago four of us went down into what is left of Infernus. The king, a governor, my son and I. Magic was a thing in songs. Then the dead got up off the floor and came at us.\"", next("say_son_m1")),
    say_son_m1: mentoras("\"We beat them. My boy was shaking. I told him he was not good enough.\" [pause] \"Then we found the stone, and it took him. I do not mean that it killed him. It drank him in, like water into sand. There was nothing left to bury.\"", next("say_home_m1")),
    say_home_m1: mentoras("\"And we carried it home. The king called it a gift. I heard him say it, and I stood there.\" [pause] \"Then your people came to stop us, with their hands open. And I was in the room for that, too.\"", next("say_n1")),
    say_n1: nikoliSays("\"Nikoli was in room also. Panzeria came to say, friend, you have big magic stone, we want equal share. We came to shout. We love to shout.\" [pause] \"But nobody packed for war. Altus is oldest friend we have.\"", next("say_m2")),
    say_m2: mentoras("\"Three peoples, and not one of them wanted it. Then the king gave the order. I was standing beside him. It was his voice, and they were not his words.\" [barely above a whisper] \"He looked as surprised as I was.\"", next("say_m3")),
    say_m3: mentoras("\"After that there were swords out, and it did not matter who had been right. By dark we were burying Panzerians, and they were burying us. And we had known your people for one morning.\"", next("say")),
    say: elderSigns("Codey signs it all. It takes him a while, and he does not make it kinder. At the order his hands stop. I was there, he signs, for himself. I drew too. I did not know why.", next("say_2")),
    say_2: elderSigns("It did that in Infernus, the elder signs. It never shouts. It finds one man, and tells him what he is already afraid of. She looks at the fire for some time. You all thought that it was you.", next("hands")),
    hands: elderSigns("She goes up to Mentoras. She takes hold of his wrists, and turns his hands over, and looks at the palms for a long time. Then she lifts them up, and opens the fingers, and holds them there. Empty.", next("hands_n1")),
    hands_n1: nikoliSays("[gently] \"Commander. Nikoli thinks she says, this is the one from the school.\"", next("hands_m1")),
    hands_m1: mentoras("[barely above a whisper] \"I know what it says.\"", next("wall")),
    wall: elderSigns("You want to get out, she signs. The glass is where the light stopped. Nothing with a body goes through it, but a shadow does, and that is how our nightblades came to you. She looks at you, and at Nikoli for rather longer. You are very solid.", next("wall_2")),
    wall_2: elderSigns("But there are others in it. When the light came, some ran for the edge, and that is as far as they got. They have stood there ever since with their hands against it. If they all push, it opens.", next("teacher")),
    teacher: elderSigns("My brother keeps them. He taught Elsali to cast. When the last nightblade had gone through he put his hands on the glass and held it shut behind them, so that nobody should ever reach in here again and take what was left.", next("teacher_2")),
    teacher_2: elderSigns("I do not think he can hear us any longer, she signs. Her hands stop in the air for a moment. I think he can hear something.", end("\"We'll go to him.\"", [grant("namuh_told")])),
    go: elderSigns("Follow the path north, she signs, to the foot of it. He will be standing where he always stands. Be kind if you can. Be quick if you cannot.", end()),
    after: elderSigns("He is resting, she signs, and points. There is a new one on the wall of the school, a tall one, with its hands down. We took his place at the glass, all of us, an hour each. It is not so heavy. He never told anybody that you could take turns.", end()),
    after_spared: elderSigns("My brother slept for two days, she signs. Then he asked who was minding the glass. I said, all of us, an hour each. He was very angry. She is smiling. He never thought of taking turns.", end())
});

/* ---- the wall ---- */
const warden = say(WARDEN_STANDS, "The Warden"), wardenTaken = say(WARDEN_IMG, "The Warden");
export const namuhWarden = story("namuh_warden", "Hands on the Glass", "namuhWardenBattle", "foot", {
    foot: say(GLASS_IMG, "The Glass Glacier")("The foot of the wall. It goes up until your neck hurts. There are people in the glass, or their shadows, thousands of them, with their hands up against the inside. In front of them stands one man, with both of his on the outside.", next("foot_n1"), { bgm: "none" }),
    foot_n1: nikoliSays("[barely above a whisper] \"All this time. On his feet.\"", next("calls")),
    calls: codeySigns("Codey goes up beside him, where a pupil would stand. He signs his name, the long one. He signs what was on the wall of the school, all of it, in order, like a boy who has been asked to.", next("calls_2")),
    calls_2: warden("At water, the man's fingers move on the glass. At bread they move again. He is making the signs with him. At enough he stops.", next("tilt")),
    tilt: warden("His head tilts, as if somebody had spoken behind him. Up the whole height of the glacier the glass goes white, and the shadows in it all turn their faces away.", next("tilt_m1"), { sfx: "whispers", sfxVolume: 0.6 }),
    tilt_m1: mentoras("\"Codey! Get back from him!\"", next("turns")),
    turns: wardenTaken("He turns round. There are no eyes in the hood, only the glass, going back and back. Whatever is looking out of it at you, it is not an old man.",
        fight("Draw your weapon.", { enemies: ["NAMUH_WARDEN", { id: "GLASS_GOLEM", levelOffset: -3 }], allies: WITH, bgm: "apexPredatorBgm", afterVictory: { encounterId: "namuh_warden_won" } }), { effect: "shake" })
});
export const namuhWardenWon = story("namuh_warden_won", "Hands on the Glass", "namuhWardenSprite", "down", {
    down: warden("He goes down on his knees. The white runs out of the wall. What is under the hood is only an old man after all, thin as a rake, and he is trying to get back up. He is trying to get his hands on the glass.", next("down_c"), { bgm: "none", ambience: "none" }),
    down_c: codeySigns("Codey has him by the wrists. The old man signs with his fingertips, because it is all he can move. Let me. If I let go, somebody will come for the rest of them. Codey looks round at you.", [
        act("\"Somebody did come in. Show him our hands.\"", [go("holds")]),
        act("\"He has asked for enough. Let him rest.\"", [go("rest")])
    ]),
    holds: codeySigns("Codey puts one hand up on the glass, open. On the inside another comes up to meet it. Nikoli puts his there, and then you do. Mentoras is last. It is cold, and somebody takes hold of your fingers, the way a child does in a crowd.", next("holds_2")),
    holds_2: warden("The old man looks at the four hands, and at what is in them, which is nothing. You see him count them. Then he lets out a breath he has been holding since the last of them left, and leans his head on Codey's shoulder, and is asleep before it gets there.",
        [act("Continue.", [GOOD, grant("warden_spared"), grant("glacier_open"), go("opens")])]),
    rest: codeySigns("Codey nods. He sits down on the ground with him, as you sit with someone at bedtime, and goes through the wall of the school again, all the way, slowly. Water. Bread. Mother. Stay close.", next("rest_2")),
    rest_2: codeySigns("At the last one the old man holds up his hand, open. Then there is only his shadow, lying across Codey's knees. Codey sits very still, so as not to spill it.", [act("Continue.", [grant("warden_dead"), grant("glacier_open"), go("opens")])]),
    opens: say(OPEN_IMG, "The Glass Glacier")("In the glass the shadows put their shoulders to it. Then they step aside, one, and then all of them, as people do at a door. Where they stood it has gone clear. There is something green on the other side.", next("opens_m1"), { sfx: "glassGolemCry", sfxVolume: 0.35 }),
    opens_m1: mentoras("\"They all ran this way, and not one of them got out.\" [pause] \"And they hold the door for us.\"", end("Go up to the glass."))
});
export const namuhWardenAfter = story("namuh_warden_after", "The Warden", "namuhWardenSprite", () => (has("warden_spared") ? "sits" : "holds"), {
    holds: warden("A man in a hood, with both hands on the glass. The glass has grown over the knuckles. Codey has stopped some way off, and will not come nearer. Not yet, he signs. She will know. Ask her first.", end()),
    sits: warden("He is sitting with his back against the wall and his hands in his lap, turning them over, as though somebody had lent them to him. He looks up. Water, he signs, very politely. Codey is already pouring it.", end())
});
export const namuhGate = story("namuh_gate", "The Hands in the Glass", "objGlassHands", () => (has("glacier_open") ? "open" : "shut"), {
    shut: say(HANDS_IMG, "The Hands in the Glass")("The shadows of hands, burnt into the glass from the inside. You put yours over one. It is so cold that it takes you a moment to feel that something is pressing back.", end()),
    open: say(OPEN_IMG, "The Hands in the Glass")("The glass is clear here, from one side of the wall to the other. The shadows stand to the left and the right of it, waiting for you to make up your mind.", [
        act("Hold up your hand, open.", [travel("NAMUH_GATE")]), act("Leave.", [END])
    ])
});
export const namuhOut = story("namuh_out", "The Other Side", "objGlassHandsOpen", "air", {
    air: say(OPEN_IMG, "The Other Side")("It is like walking through a held breath. Then there is wind, and it smells of leaves, and everyone stops where they are.", next("air_n1"), { bgm: "none" }),
    air_n1: nikoliSays("\"Ha! Thunder! You hear? Something here makes a noise!\" [pause] \"Nikoli forgives it everything.\"", next("looks")),
    looks: codeySigns("Codey has turned back. From here it is only a wall again, green and enormous, and nobody walking under it would ever think there was somebody on the other side. He puts his palm on it, and he takes it away.", next("looks_m1")),
    looks_m1: mentoras("\"They are the only people I ever heard of who said no to it. And they paid for the ones who said yes.\" [pause] \"I kept thinking, in there, that we could be next. We are not the Namuh in this. We are Infernus.\"", next("looks_m2")),
    looks_m2: mentoras("\"So it goes back. Not in there. They said no. All the way back, through the front of that rift, to wherever it was before anybody was asked.\"", next("road_n1")),
    road_n1: nikoliSays("\"With what, Commander? Drill is in there. Stair is gone. Hole is gone.\"", next("road_m1")),
    road_m1: mentoras("\"Then we find another way under that city. There is one more man in it who went down those stairs with me.\"", next("road")),
    road: codeySigns("Codey holds up his hand, open. He looks at each of you until you have done the same. Then he starts north.", end("Go with him.", [grant("namuh_left")]))
});

/* ---- the glacier's hollows, from outside or in: long before any of this ---- */
export const glassHands = story("glass_hands", "The Hands in the Glass", "objGlassHands", () => (has("glacier_open") ? "known" : has("codey_back") ? "codey" : "prints"), {
    prints: say(HANDS_IMG, "The Hands in the Glass")("A slab of glass, and in it the shadows of hands. You look behind you. Nobody is there to throw them. All of them are open, and all of them are on the far side. Some are very small.", [act("Hold your own hand up against one.", [go("cold")]), act("Leave.", [END])]),
    cold: say(HANDS_IMG, "The Hands in the Glass")("It is a good fit. The glass is so cold that it takes a moment before you feel it, and pull away: something had begun to press back.", end("Step away.")),
    codey: say(CODEY_IMG, "The Hands in the Glass")("A slab of glass, and in it the shadows of open hands. You have seen Codey hold his like that, when he is asking for something and does not expect to get it.", end()),
    known: say(OPEN_IMG, "The Hands in the Glass")("The shadows of open hands. You know now whose they are, and which way they were running. You hold up yours. One of the small ones waves.", end())
});
