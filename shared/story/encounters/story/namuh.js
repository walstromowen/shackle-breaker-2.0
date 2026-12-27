/* Act IV: Namuh (docs/story.md; quests the_wrong_side, no_one_raises_a_voice, the_ones_who_stayed and hands_on_the_glass). The dig broke into the rift under the
   capital (maulwurf.js dig_deep), and threw the four of them out in the one land nobody can walk into, or out of. Where everything stands:
   world/namuhSites.js; who stands where: story/heroes.js namuhPeople; the scenes that spring on a step: story/storyAmbush.js.

     namuh_arrival      by the wreck: where they are. Codey is home (namuh_woken)
     maulwurf_wreck, mentoras_namuh, nikoli_namuh, codey_namuh   between scenes
     namuh_village      coming into the village: everyone in it stands where they stood (namuh_village_seen)
     namuh_dimmed, namuh_cottage, namuh_hearth, namuh_slate      what is left there; the hearth and the school's wall are asked for
     namuh_well         both seen: the well, and the Dimmed turn round (the fight; namuh_well_after: namuh_mourned). Later, with the lamp:
                        what sits in it (the fight; namuh_well_light: namuh_well_lit)
     namuh_hollow       the ones who stayed (namuh_found): the elder, what was taken, and by whom; the lamp
     namuh_elder        the well lit: Mentoras says it, and she tells whose hands made the wall (namuh_told)
     namuh_warden       at the wall: its warden, Codey's teacher (the boss; namuh_warden_won: warden_spared or warden_dead, glacier_open)
     namuh_gate         the slab, open from then on, both ways (TRAVEL)
     namuh_out          outside, on the forest's side: the end of the act (namuh_left)
     glass_hands        the same prints in the glacier's hollows, for whoever finds one from outside long before

   The tragedy, told only in pieces: every light Altus lit at its festivals was the Namuh's evening. They sent people with empty hands raised to ask
   for it back, and nobody could read them. Then they came with blades. When there was no more to take, those who were left raised the wall round it.
   Kept back, on purpose: what it is that speaks in everyone who goes shackled (the elder covers her ears), and that this has happened before
   (she points down). The Namuh sign; what they sign is written without quotes, as the narrator reads it. */
import { has } from '../../heroes.js';
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { poseImage } from '../../encounterPoses.js';
import { next, END, say, act, go, grant, on, off, end, story } from '../stageKit.js';

const CODEY_IMG = poseImage('codey', 'sign'), NIKOLI_IMG = poseImage('nikoli', 'stand'), STRANGER_IMG = poseImage('stranger', 'stand');
const ELDER_IMG = { sheet: "namuhElderSprite", col: 0, row: 0, size: 64 }, CHILD_IMG = { sheet: "namuhChildSprite", col: 0, row: 0, size: 64 };
const DIMMED_IMG = { sheet: "namuhDimmedSprite", col: 0, row: 0, size: 64 }, WARDEN_IMG = { sheet: "namuhWardenBattle", col: 0, row: 0 };
const WARDEN_STANDS = { sheet: "namuhWardenSprite", col: 0, row: 0, size: 64 };
const WRECK_IMG = { sheet: "objMaulwurfWreck", col: 0, row: 0, size: 192 }, HOUSE_IMG = { sheet: "objNamuhHouse1", col: 0, row: 0, size: 160 };
const SLATE_IMG = { sheet: "namuhScenes", col: 0, row: 0 }, WELL_IMG = { sheet: "namuhScenes", col: 1, row: 0 }, LIT_IMG = { sheet: "namuhScenes", col: 2, row: 0 };
const HANDS_IMG = { sheet: "namuhScenes", col: 3, row: 0 }, OPEN_IMG = { sheet: "namuhScenes", col: 4, row: 0 };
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
    sky_m1: mentoras("\"We hit the rift. We were meant to stand in front of it, and we went in through its side.\" [pause] \"So this is where it goes.\"", next("knees")),
    knees: codeySigns("Codey is on his knees. He has one glove off and his hand flat on the ground, the way you would lay it on an animal to find out if it is alive.", next("knees_m1")),
    knees_m1: mentoras("[quietly] \"Codey?\"", next("home")),
    home: codeySigns("He does not look up. He makes one sign, a roof with two hands, and presses it to his chest.", next("home_m1")),
    home_m1: mentoras("\"...Home.\" [pause] \"He says this is home.\"", next("home_n1")),
    home_n1: nikoliSays("\"This?\" [pause] \"Nikoli is sorry, little brother. It must have been beautiful.\"", next("wall")),
    wall: codeySigns("Codey stands and points north. Far off, along the whole edge of the land, something catches the light: a wall of glass, higher than any mountain you have crossed. Then he turns and points all the way round. It has no end.", next("wall_m1")),
    wall_m1: mentoras("\"I have seen that wall from the other side. Nobody has ever got through it.\" [pause] \"I never asked myself what it was for.\"", next("path")),
    path: codeySigns("There is a path. Codey is on it already, walking fast, like a man who knows what is at the end of it and wants to be wrong.", end("Follow the path.", [grant("namuh_woken")]))
});

export const maulwurfWreck = story("maulwurf_wreck", "The Maulwurf", "objMaulwurfWreck", () => (has("glacier_open") ? "left" : "cold"), {
    cold: wreck("The great iron mole, on its side in the grey dirt. Its heart is still in it. Now and then, if you wait, it beats once.", end()),
    left: wreck("Somebody has scratched a word into the plate under the tiger, where it used to say Altus. The hand is Nikoli's. It says: good.", end())
});

export const mentorasNamuh = story("mentoras_namuh", "Mentoras", "hoodedStrangerBattle",
    () => (!has("namuh_woken") ? "dazed" : has("glacier_open") ? "out_m1" : has("namuh_told") ? "wall_m1" : has("namuh_well_lit") ? "hollow_m2" : has("namuh_found") ? "hollow_m1" : has("namuh_mourned") ? "mourned_m1" : "wreck_m1"), {
    dazed: mentoras("He is sitting up, and counting the three of you, and then counting again.", end()),
    wreck_m1: mentoras("\"Go on with him. I will help Nikoli get the packs out, and catch you up.\" [pause] \"He should not walk in there alone.\"", end()),
    mourned_m1: mentoras("\"They had a school.\" [pause] \"Go on. Codey says there is somewhere further, where people went when it was bad.\"", end()),
    hollow_m1: mentoras("\"She has not taken her eyes off my hands since I sat down. I think she knows what they carried.\"", end()),
    hollow_m2: mentoras("\"Go and tell her. I will come with you.\" [pause] \"I have to come with you.\"", end()),
    wall_m1: mentoras("\"I have asked soldiers to hold a wall. I never asked one to hold it all these years, with nobody to tell him he could stop.\"", end()),
    out_m1: mentoras("\"The stair under the capital is gone, and so is the tunnel. We will have to find another way in to him.\" [pause] \"But we have seen what it is for now. I think that was worth a machine.\"", end())
});
export const nikoliNamuh = story("nikoli_namuh", "Nikoli", "nikoliBattle",
    () => (beastDone() ? "beast_n1" : !has("namuh_woken") ? "dazed" : has("glacier_open") ? "out_n1" : has("namuh_told") ? "wall_n1" : "wreck_n1"), {
    beast_n1: nikoliSays("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikoli promise.\"", [act("Take it.", [{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }, END])]),
    dazed: nikoliSays("\"Nikoli has all his fingers. Give him a moment. He counts toes.\"", end()),
    wreck_n1: nikoliSays("\"She is not dead. She is sulking. Nikoli will sit with her.\" [pause] \"You have seen how quiet it is? Nikoli sang, before. It did not come back from anywhere.\"", end()),
    wall_n1: nikoliSays("\"Nikoli knocked on it. Best glass he ever saw. No bubble, no seam.\" [pause] \"Then Nikoli saw the hands, and he stopped knocking.\"", end()),
    out_n1: nikoliSays("\"Trees! Nikoli can smell them! With leaves! He will never say bad word about tree again.\" [pause] \"He left good machine in there. She is in good company.\"", end())
});
export const codeyNamuh = story("codey_namuh", "Codey", "nightbladeHeroPortrait",
    () => (!has("namuh_woken") ? "ground" : has("glacier_open") ? "out" : has("namuh_told") ? "wall" : has("namuh_found") ? "hollow" : "village"), {
    ground: say(poseImage('codey', 'sand'), "Codey")("His hand is flat on the grey ground. He does not seem to hear you.", end()),
    village: codeySigns("He signs a word you do not know, and then, slower, so that you can follow: this way.", end()),
    hollow: say(poseImage('codey', 'rise'), "Codey")("The child is showing him something with her hands, very fast. He answers. It is the first time you have seen him talk without waiting for anybody to understand.", end()),
    wall: say(poseImage('codey', 'watch'), "Codey")("He is looking at the prints in the glass. He holds his own hand up beside one of them. It is a little larger. He lets it drop.", end()),
    out: codeySigns("He signs: I will go back. Then, after a moment: not to stay. To bring it with me.", end())
});

/* ---- the village ---- */
const village = say(HOUSE_IMG, "The Village"), still = say(DIMMED_IMG, "The Village");
export const namuhVillage = story("namuh_village", "No One Raises a Voice", "objNamuhHouse1", "in", {
    in: village("A village. Cottages, a well, a wall with something cut into it. None of it is burned, and none of it is broken. The paths are swept.", next("in_2"), { bgm: "none" }),
    in_2: still("There are people in it. One has a hand out toward a door. One is by the well. None of them turns round.", next("codey")),
    codey: codeySigns("Codey walks up to the nearest and stands where she would see him. He signs a greeting. He waits, as you wait for someone who is slow to answer. He signs it again.", next("codey_m1")),
    codey_m1: mentoras("[quietly] \"Leave him be a moment. Look at the houses. Look at that wall. Somebody should know what happened here, and it had better be us.\"", end("Look around.", [grant("namuh_village_seen")]))
});
export const namuhDimmed = story("namuh_dimmed", "The Dimmed", "namuhDimmedSprite", "stands", {
    stands: still("A Namuh, standing. The eyes are open. There is dust on them. You put your hand up in front of the face, and nothing in it changes, except that the head tilts a very little, as though somebody had spoken somewhere behind you.", end("Step back."))
});
export const namuhCottage = story("namuh_cottage", "A Cottage", "objNamuhHouse2", () => (has("namuh_told") ? "swept" : "table"), {
    table: village("The table is laid for five. The lamps on it have no wicks and no oil, and no place where either would go. Whatever they burned, they did not have to be filled.", end()),
    swept: village("Someone has opened the shutters.", end())
});
export const namuhHearth = story("namuh_hearth", "The First House", "objNamuhHouse1", () => (has("namuh_hearth_seen") ? "again" : "in"), {
    in: village("The house has a long room, and a row of cloaks on pegs, and under each cloak a pair of shoes. Travelling shoes. They were made and never worn.", next("letters")),
    letters: codeySigns("Codey takes down a board from over the hearth. There are seven hands painted on it, open, palms out, and a road under them. He looks at it a long time before he signs.", next("letters_m1")),
    letters_m1: mentoras("\"Seven of them went. To us. To the capital, when the light began to go, to ask us what we were doing.\" [pause] \"With their hands up and open, so we could see that they were empty.\"", next("gate_m1")),
    gate_m1: mentoras("\"I remember them. Seven people in grey, at the outer gate, holding up their hands.\" [barely above a whisper] \"We thought they were surrendering. We could not think to what.\"", [
        act("\"What did you do with them?\"", [go("done_m1")]),
        act("Say nothing.", [go("done_m1")])
    ]),
    done_m1: mentoras("\"We were very polite. We gave them bread, and we shut the gate.\"", end("Hang the board back up.", [grant("namuh_hearth_seen")])),
    again: village("Seven painted hands, palms out, over a cold hearth.", end())
});
export const namuhSlate = story("namuh_slate", "The School's Wall", "objNamuhSlate", () => (has("namuh_slate_seen") ? "again" : "rows"), {
    rows: say(SLATE_IMG, "The School's Wall")("Hands, cut into the stone in rows, each in another shape. Below them, lower down, the same shapes again, scratched by people with less patience and shorter arms.", next("reads")),
    reads: codeySigns("Codey puts his finger on the first and makes it. He goes along the row: water, bread, mother, stay close. You find that you know some of them. You had thought they were his.", next("last")),
    last: codeySigns("The last row stops halfway. The final sign is an arm across the brow, and then the fingers closing, one after another. He makes it for you twice.", next("last_m1")),
    last_m1: mentoras("\"Evening. That one he taught me the first winter. I thought he was asking what time it was.\" [pause] \"It is not a time. It is what they had instead of a sun. It never got dark here, and it never got bright. One long evening, and they lived in it.\"", [
        act("\"And then it closed.\"", [go("closed")])
    ]),
    closed: codeySigns("Codey nods. He closes his hand, one finger after another, and he looks up at that sky.", end("Leave the wall.", [grant("namuh_slate_seen")])),
    again: say(SLATE_IMG, "The School's Wall")("Water. Bread. Mother. Stay close. Evening.", end())
});

/* ---- the well ---- */
const well = say(WELL_IMG, "The Well"), wellLit = say(LIT_IMG, "The Well");
const bothSeen = () => has("namuh_hearth_seen") && has("namuh_slate_seen");
export const namuhWell = story("namuh_well", "The Well", "objNamuhWell",
    () => (has("namuh_well_lit") ? "lit" : has("namuh_found") ? "lamp" : has("namuh_mourned") ? "dark" : bothSeen() ? "rope" : "not_yet"), {
    not_yet: well("There is a well in the middle of the village. The bucket is dry, and so is the rope. Codey shakes his head and draws you away from it. He wants you to see the rest first.", end()),
    dark: well("Nothing in it but dark. You drop a stone, and you do not hear it land.", end()),
    rope: codeySigns("Codey leans on the rim. They did not draw water out of this, he signs. They drew light. Every house came down with a lamp, and there was always enough.", next("rope_m1"), { bgm: "none" }),
    rope_m1: mentoras("\"The king lit the whole capital for eleven nights, the year we found the stone. Fire that did not burn. Children ran through it. I kept thinking how Jacob would have...\"", next("rope_2")),
    rope_2: codeySigns("He stops. Codey is looking at him. Nobody says anything about where the light for eleven nights had come from.", next("turn")),
    turn: still("Then you hear feet. All over the village the people who have not moved in all these years are turning round, together, at the same moment, the same way.", next("turn_m1"), { sfx: "whispers", sfxVolume: 0.5 }),
    turn_m1: mentoras("\"It has seen us.\" [pause] \"Codey. Codey, look at me. They are not in there.\"", next("knife")),
    knife: codeySigns("Codey draws his knife. He signs one word to them first. You know that one: it was on the wall. Mother.",
        fight("Stand with him.", { enemies: ["NAMUH_DIMMED", "NAMUH_DIMMED_BLADE", "NAMUH_DIMMED"], allies: WITH, afterVictory: { encounterId: "namuh_well_after" } }), { effect: "shake" }),
    // the elder's lamp
    lamp: well("The lamp the elder gave you weighs nothing. There is a single thread of light in it, the violet of the last minute before dark. Something down in the well has noticed it.", [
        act("Lower the lamp.", [go("lower")]), act("Not yet.", [END])
    ]),
    lower: well("The light goes down, and down, and the stones of the shaft go by it. Then it stops, though there is still rope in your hands. Something is holding the other end.", next("comes"), { bgm: "none" }),
    comes: well("It comes up the rope toward you. It has been down there drinking since the evening went, and it is thirsty.",
        fight("Hold on to the rope.", { enemies: ["SHACKLED_SPIRIT", "NAMUH_DIMMED_BLADE", "SHACKLED_SPIRIT"], allies: WITH, afterVictory: { encounterId: "namuh_well_light" } }), { effect: "shake", sfx: "whispers", sfxVolume: 0.6 }),
    lit: wellLit("The light stands level with the rim, soft and violet, and gives off no heat. You can see every stone in the village by it, and none of them has a hard shadow.", end())
});
export const namuhWellAfter = story("namuh_well_after", "The Village", "nightbladeHeroPortrait", "lays", {
    lays: codeySigns("You help him lay them out along the wall of the school. He closes their eyes himself, and washes the dust off with the last of his water. It takes a long time. Nobody hurries him.", next("lays_m1"), { bgm: "none", ambience: "none" }),
    lays_m1: mentoras("\"How many?\" [pause] \"In all of it. How many people lived here, Codey?\"", next("many")),
    many: say(poseImage('codey', 'watch'), "Codey")("Codey thinks. Then he makes the sign for stars.", next("smoke")),
    smoke: say(poseImage('codey', 'rise'), "Codey")("He gets up. He is looking past the last house, at the path that goes on. There, he signs. When it was bad, they said, go there. His hands are not quite steady. If anyone.", end("Go on together.", [GOOD, grant("namuh_mourned")]))
});
export const namuhWellLight = story("namuh_well_light", "The Well", "objNamuhWell", "falls", {
    falls: well("It lets go of the rope. The lamp drops the last of the way, and goes out, and for one breath you think that was all there was.", next("rises"), { bgm: "none" }),
    rises: wellLit("Then the bottom of the well is violet. It climbs the stones slowly, as water would, and stops at the rim, and out across the grey ground the dead trees have an evening behind them again. A small one. It reaches about as far as the last house.", next("rises_2")),
    rises_2: codeySigns("Codey holds his hands out over it. You see that he is laughing. There is no sound in it at all.", end("Tell the elder.", [GOOD, grant("namuh_well_lit")]))
});

/* ---- the ones who stayed ---- */
export const namuhHollow = story("namuh_hollow", "The Ones Who Stayed", "namuhElderSprite", "tents", {
    tents: elderSigns("Tents, and a fire turned so low that you nearly walk past it. A child sees you first. She has her hands up and open before you have taken another step. Nobody has taught her that it does not work.", next("raise"), { bgm: "none" }),
    raise: childSigns("She holds them there. She is waiting to see what you will do.", [
        act("Hold up your own hands, open.", [GOOD, go("same")]),
        act("Lay your weapon on the ground.", [GOOD, go("same")]),
        act("Stand still, and let Codey go first.", [go("same")])
    ]),
    same: childSigns("She looks at you for as long as it takes. Then she turns and runs, and her hands are going the whole way: they saw, they saw, they answered.", next("elder")),
    elder: elderSigns("An old woman comes out to you. She takes Codey's face in both hands and turns it to the fire. She signs a name. It is a long one, and it is not Codey.", next("elder_m1")),
    elder_m1: mentoras("\"Elsali.\" [pause] \"All these years. I never asked him if he had one.\"", next("few")),
    few: elderSigns("There are eleven of them. She was the teacher's sister. She tells it with her back to the children, so that they will not read it.", next("tells")),
    tells: elderSigns("We had one evening, she signs. Yours were lit with it. First the far fields went dark, and then the near ones. We sent seven people to tell you. We sent them again, with a paper that had pictures on it. Then we sent our nightblades, and that, you could read.", next("tells_2")),
    tells_2: elderSigns("Some of us tried to give it back. They let their own light go, to put it in the ground, so that something would grow. You met them in the village. They were the kind ones.", [
        act("\"What speaks to them?\"", [go("ears")]),
        act("\"I am sorry.\"", [go("sorry")])
    ]),
    sorry: elderSigns("She looks at your mouth, and at Codey, who puts it into his hands for you. She thinks about it. Then she nods, once, the way you accept a coin that is not enough.", next("lamp")),
    ears: elderSigns("She does not answer that. She lays both hands over her ears, and shuts her eyes, and stands so. Then she points at the ground: a long way down. Before, she signs. It was before. And she will not say any more about it.", next("lamp")),
    lamp: elderSigns("She fetches something wrapped in a shawl. It is a lamp, with one thread of violet in it. There are children here, she signs, who have never seen the evening. Put it in the well. If there is anything down there, it will be hungry. Nightblades are for that.", next("lamp_c")),
    lamp_c: childSigns("The child is staring at the lamp. She makes a sign you know, from the wall, the last one, and she makes it wrong: she has only ever been told about it.", end("Take the lamp.", [grant("namuh_found")]))
});
export const namuhChild = story("namuh_child", "The Child", "namuhChildSprite", () => (has("namuh_well_lit") ? "sees" : "shy"), {
    shy: childSigns("She teaches you a sign. You make it back to her. She laughs so hard that she has to sit down. You will never find out what you said.", end()),
    sees: childSigns("She holds her hands up against the light, and looks at the shadows they do not make. Evening, she signs. This time she has it right.", end())
});
export const namuhElder = story("namuh_elder", "The Elder", "namuhElderSprite",
    () => (has("namuh_told") ? (has("warden_spared") ? "after_spared" : has("glacier_open") ? "after" : "go") : has("namuh_well_lit") ? "back" : "waits"), {
    waits: elderSigns("In the village, she signs. The well.", end()),
    back: elderSigns("You do not have to tell her. From the edge of the camp you can see it, low down over the path, a violet you had taken for weather. All eleven of them are standing there looking at it. The elder wipes her face with the back of her wrist.", next("back_m1"), { bgm: "none" }),
    back_m1: mentoras("\"Codey. Put this in your hands for me. All of it.\" [pause] \"Do not make it kinder.\"", next("say_m1")),
    say_m1: mentoras("\"I was one of four who found the stone. I carried it up the stairs myself. I was proud of it. It killed my son, and I thought that was the price of it, and that it was mine to pay.\" [pause] \"It never came into my head that somebody else was paying.\"", next("say")),
    say: elderSigns("Codey signs it. It takes him a while. He does not make it kinder. When he is done nobody moves, and the fire is very loud.", next("hands")),
    hands: elderSigns("She goes up to Mentoras. She takes hold of his wrists, and turns his hands over, and looks at the palms for a long time. Then she lifts them up, and opens the fingers, and holds them there. Empty.", next("hands_n1")),
    hands_n1: nikoliSays("[gently] \"Commander. Nikoli thinks she says, now you know how to ask.\"", next("wall")),
    wall: elderSigns("You want to go home, she signs. The wall is ours. When there was almost nothing left we stood along the edge, everyone who could stand, and put our hands to the sand and let it burn, so that what was left could not run out.", next("wall_2")),
    wall_2: elderSigns("And so that you could not come back. She looks at Codey. Some of us were still outside, she signs. We knew that. We closed it.", next("shawl")),
    shawl: codeySigns("Codey does not sign anything. After a while he reaches out, and straightens her shawl.", next("teacher")),
    teacher: elderSigns("It opens to a hand, held up and open, from either side. But someone has to let it. My brother keeps it. He taught Elsali his letters. He put his hands on the glass the first night, and he has not taken them down.", next("teacher_2")),
    teacher_2: elderSigns("I do not think he can hear us any longer, she signs. Her hands stop in the air for a moment. I think he can hear something.", end("\"We'll go to him.\"", [grant("namuh_told")])),
    go: elderSigns("Follow the path north, she signs, to the foot of it. He will be standing where he always stands. Be kind if you can. Be quick if you cannot.", end()),
    after: elderSigns("He is resting, she signs, and points to a new stone by the school. We took his place, all of us. An hour each. It is not so heavy. He never told anybody that you could take turns.", end()),
    after_spared: elderSigns("My brother slept for two days, she signs. Then he asked who was holding the wall. I said, all of us, an hour each. He was very angry. She is smiling. He never thought of taking turns.", end())
});

/* ---- the wall ---- */
const warden = say(WARDEN_STANDS, "The Warden"), wardenTaken = say(WARDEN_IMG, "The Warden");
export const namuhWarden = story("namuh_warden", "Hands on the Glass", "namuhWardenBattle", "foot", {
    foot: warden("The foot of the wall. It goes up until your neck hurts. There are hands in the glass, thousands, as high as a tall man can reach and as low as a child, and in front of them one man, with both of his still on it.", next("foot_n1"), { bgm: "none" }),
    foot_n1: nikoliSays("[barely above a whisper] \"All this time. On his feet.\"", next("calls")),
    calls: codeySigns("Codey goes up beside him, where a pupil would stand. He signs his name, the long one. He signs what was on the wall of the school, all of it, in order, like a boy who has been asked to.", next("calls_2")),
    calls_2: warden("At water, the man's fingers move on the glass. At bread they move again. He is making the signs with him. At evening he stops.", next("tilt")),
    tilt: warden("His head tilts, as if somebody had spoken behind him. Up the whole height of the glacier, the light in the glass goes white.", next("tilt_m1"), { sfx: "whispers", sfxVolume: 0.6 }),
    tilt_m1: mentoras("\"Codey! Get back from him!\"", next("turns")),
    turns: wardenTaken("He turns round. There are no eyes in the hood, only the glass, going back and back. He takes one hand off the wall to do it, and the ground under all of you groans.",
        fight("Draw your weapon.", { enemies: ["NAMUH_WARDEN", { id: "GLASS_GOLEM", levelOffset: -3 }], allies: WITH, bgm: "apexPredatorBgm", afterVictory: { encounterId: "namuh_warden_won" } }), { effect: "shake" })
});
export const namuhWardenWon = story("namuh_warden_won", "Hands on the Glass", "namuhWardenSprite", "down", {
    down: warden("He goes down on his knees. The white runs out of the wall. What is under the hood is only an old man, thin as a rake, and he is trying to get back up. He is trying to get his hands on the glass.", next("down_c"), { bgm: "none", ambience: "none" }),
    down_c: codeySigns("Codey has him by the wrists. The old man signs with his fingertips, because it is all he can move. Let me. If I let go it falls. If I let go it will come back in, and I will not be here to hear it. Codey looks round at you.", [
        act("\"Put your hand where his was. Show him it holds.\"", [go("holds")]),
        act("\"He has asked for enough. Let him rest.\"", [go("rest")])
    ]),
    holds: codeySigns("Codey puts one hand up on the glass, over the oldest of the prints. Nikoli puts his beside it. Then you do. Mentoras is last. It is cold, and it pulls, a little, like a child's hand. The wall does not fall.", next("holds_2")),
    holds_2: warden("The old man looks at the four hands. You see him count them. Then he lets out a breath he has been holding since the first night, and leans his head on Codey's shoulder, and he is asleep before it gets there.",
        [act("Continue.", [GOOD, grant("warden_spared"), grant("glacier_open"), go("opens")])]),
    rest: codeySigns("Codey nods. He sits down on the ground with him, as you sit with someone at bedtime, and goes through the wall of the school again, all the way, slowly. Water. Bread. Mother. Stay close.", next("rest_2")),
    rest_2: codeySigns("At evening the old man closes his fingers, one after another. Codey holds on to the hand for some time after that.", [act("Continue.", [grant("warden_dead"), grant("glacier_open"), go("opens")])]),
    opens: say(OPEN_IMG, "The Glass Glacier")("Where his hands were, the glass has gone clear. It gets clearer as you look. There is something green on the other side of it.", next("opens_m1"), { sfx: "glassGolemCry", sfxVolume: 0.35 }),
    opens_m1: mentoras("\"A hand held up, and open.\" [pause] \"That was all it ever wanted. From anybody.\"", end("Go up to the glass."))
});
export const namuhWardenAfter = story("namuh_warden_after", "The Warden", "namuhWardenSprite", () => (has("warden_spared") ? "sits" : "holds"), {
    holds: warden("A man in a hood, with both hands on the glass. Frost has grown over the knuckles. Codey has stopped some way off, and will not come nearer. Not yet, he signs. She will know. Ask her first.", end()),
    sits: warden("He is sitting with his back against the wall and his hands in his lap, turning them over, as though somebody had lent them to him. He looks up. Water, he signs, very politely. Codey is already pouring it.", end())
});
export const namuhGate = story("namuh_gate", "The Hands in the Glass", "objGlassHands", () => (has("glacier_open") ? "open" : "shut"), {
    shut: say(HANDS_IMG, "The Hands in the Glass")("Prints of hands, pressed into the glass while it was still soft. You put yours over one. It is so cold that it takes you a moment to feel that something is pressing back.", end()),
    open: say(OPEN_IMG, "The Hands in the Glass")("The glass is clear here, from one side of the wall to the other. It waits.", [
        act("Hold up your hand, open.", [travel("NAMUH_GATE")]), act("Leave.", [END])
    ])
});
export const namuhOut = story("namuh_out", "The Other Side", "objGlassHandsOpen", "air", {
    air: say(OPEN_IMG, "The Other Side")("It is like walking through a held breath. Then there is wind, and it smells of leaves, and everyone stops where they are.", next("air_n1"), { bgm: "none" }),
    air_n1: nikoliSays("\"Ha! Thunder! You hear? Something here makes a noise!\" [pause] \"...Nikoli thinks they never had weather.\"", next("looks")),
    looks: codeySigns("Codey has turned back. From here it is only a wall again, green and enormous, and nobody walking under it would ever think there was somebody on the other side. He puts his palm on it, and he takes it away.", next("looks_m1")),
    looks_m1: mentoras("\"I have been telling myself we were taking the stone back to put an end to what it does here.\" [pause] \"It was never ours to put an end to. We are giving it back. That is all. It is a thing we took, and we are going to give it back.\"", next("road_n1")),
    road_n1: nikoliSays("\"With what, Commander? Drill is in there. Stair is gone. Hole is gone.\"", next("road_m1")),
    road_m1: mentoras("\"Then we find another way under that city. There is one more man in it who went down those stairs with me.\"", next("road")),
    road: codeySigns("Codey holds up his hand, open. He looks at each of you until you have done the same. Then he starts north.", end("Go with him.", [grant("namuh_left")]))
});

/* ---- the glacier's hollows, from outside or in: long before any of this ---- */
export const glassHands = story("glass_hands", "The Hands in the Glass", "objGlassHands", () => (has("glacier_open") ? "known" : has("codey_back") ? "codey" : "prints"), {
    prints: say(HANDS_IMG, "The Hands in the Glass")("A slab of glass, and in it the prints of hands. They are not carved. Somebody pressed them in while it was soft enough to burn them to the bone. All of them are open, and all of them are on the far side. Some are very small.", [act("Hold your own hand up against one.", [go("cold")]), act("Leave.", [END])]),
    cold: say(HANDS_IMG, "The Hands in the Glass")("It is a good fit. The glass is so cold that it takes a moment before you feel it, and pull away: something had begun to press back.", end("Step away.")),
    codey: say(CODEY_IMG, "The Hands in the Glass")("A slab of glass, and in it the prints of open hands. You have seen Codey hold his like that, when he is asking for something and does not expect to get it.", end()),
    known: say(OPEN_IMG, "The Hands in the Glass")("Open hands, pressed into the glass. You know now what they were asking. You hold up yours, and for a moment the slab is a little warmer.", end())
});
