/* An Arc Knight: act 1's mini boss.

   The Arc Knights are the king's new royal guard (docs/story.md). In the year leading up to the fall of Altus the king came to rely on them over the
   old guard, Mentoras's, who used no magic: they took the artifact's fire into their weapons and armour, and the old guard was sent home. Now they are
   the guard of the corrupted king, enforcers of his will in the dark lands. "Soldiers with bright blades", the Hooded Stranger calls them (he does not
   say what he was; nothing here may give him away). This one is just one of them, burning still. Once the player has dug up the Stranger's stone (quest shackled7, "What the Dead Keep") and handed it in, he
   stands in the gate of the Stranger's yard, the only way out (world flag arc_knight_roused; WorldManager arcKnightObjects), and coming near him
   is the meeting: the narrator sees him, he speaks (the fight's music starts), his blade at your throat, the Hooded Stranger comes out of his
   workshop, and the fight, the Stranger beside you (HOODED_STRANGER_ALLY, an ally as Nikoli is in the snow). He is bound to the King's will and has one errand, the player's death; he says no more than
   that. Put down, the voice leaves him, and he is gone for good (arc_knight_slain).
   From act 2 others like him are abroad, rare, on patrol in the plains (ARC_KNIGHT_PATROL): they say nothing; coming near one is the fight
   (arcKnightPatrol).

   The world's: like Nikoli and Osric, his story belongs to the world being played (story/worldStory.js): in a party everyone meets the same knight.
   How he talks: as little as he can. A knight of the King's guard on an errand, hollow, the fire crackling in his throat; the narrator gives only what
   he does (the helm turning, the blade lifted), never what he thinks. Only in dying does he say more (fallen).
   His pictures (encounterPoses.js arc_knight) follow the text: met, he keeps a knight's vigil, the burning sword drawn but planted point-down,
   both hands on the pommel, the helm bowed (gate); "the helm turns toward you", the same stance with the helm raised to look up at you and
   the fire along the blade flaring (turn); "he lifts his blade", the sword drawn and laid at your throat (throat, with the steel's sound);
   beaten, still on his feet and facing you, the fire gone from the blade, a hand to his wound (beaten): he says what he has to say standing,
   and only then falls (the rule for everyone: story/staging/staging.js). The Hooded Stranger, who fought beside you, stands there all along. */
import { next, toStage, backAway } from '../stageKit.js';

const TITLE = "Arc Knight";
const IMG = { col: 0, row: 0 };
const OBJECTS = ['ARC_KNIGHT_NPC', 'ARC_KNIGHT_NPC_LEFT', 'ARC_KNIGHT_NPC_RIGHT'];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const STRANGER_IMG = { sheet: "encounter_hooded_stranger", col: 0, row: 0 };
const mentoras = (text, decisions, extra = {}) => stage(text, decisions, { displayText: "The Hooded Stranger", image: STRANGER_IMG, bgm: "none", ...extra });

/* Where the hooded man sends you after the knight: a cave with an altar, drawn on your map; the journal's next step is to find him there
   (shackled_altar), and he goes ahead (stranger_to_altar: he waits beside that altar, not in his workshop, until Darius is dead). Found there, he
   gives Darius (hoodedStranger.js meet_altar). Also hoodedStranger.js give_shackled8, for a
   save that killed the knight before this scene existed. */
export const TO_THE_ALTAR = "\"Meet me at this location.\" [pause] \"Make sure you are well prepared.\"";
export const GO_TO_THE_ALTAR = [
    { type: "COMPLETE_QUEST", payload: { questId: "shackled_knight", force: true } },   // the knight at the gate, faced
    { type: "START_QUEST", payload: { questId: "shackled_altar" } },   // find him there (he gives Darius, shackled8, beside the altar)
    { type: "GRANT_MILESTONE", payload: { id: "stranger_to_altar" } }
];

const STAGES = {
    ak_meet: stage("A knight in blackened plate fills the gate of the yard, the only way out. His great helm is scorched about the eye-slit, and his sword is a bar of living flame. He stands as still as the fence posts beside him.",
        next("ak_hold"), { scene: { hold: 2.6, auto: true }, play: [[0, "camera", "on", "knight"], [0.2, "hero", "look", "knight"], [0.6, "knight", "glow", "255, 140, 50", 3], [0.6, "knight", "sfx", "fireCrackle", 0.8]] }),
    // he turns on you: the fight's music starts here, before the choice, and carries on into the battle unbroken (the same track)
    ak_hold: stage("\"Hold.\" [pause] \"He knows your face.\"",
        next("ak_4"), { bgm: "apexPredatorBgm", play: [[0, "knight", "look", "hero"], [0, "knight", "sfx", "fireballCastSfx", 0.4], [0, "knight", "glow", "255, 140, 50", 4], ["+0.2", "hero", "mark", "!"]] }),
    ak_4: stage("He lifts his blade and lays its burning edge at your throat. \"Stand still, shackled one. It is easier this way.\"",
        [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
                enemies: [{ id: "ARC_KNIGHT", levelOffset: 2 }],
                allies: [{ id: "HOODED_STRANGER_ALLY" }],   // the Hooded Stranger comes out of his workshop and fights beside you (as Nikoli does in the snow)
                bgm: "apexPredatorBgm",   // a mini boss: a hunt's music, not the plains'
                afterVictory: { encounterId: "arc_knight_fallen" }
            } }] }]
        }, { text: "Back away.", outcomes: toStage("back_away") }],
        { bgm: "apexPredatorBgm", play: [[0, "knight", "sfx", "unsheathSwordSfx", 0.5], [0, "knight", "glow", "255, 140, 50", 60], [0.3, "knight", "walk", "hero"]] }),
    back_away: backAway(IMG, TITLE),
    // after the fight
    fallen: stage("\"Cold. I had forgotten cold.\"",
        next("fallen_2"), { bgm: "none", play: [[0, "hero", "look", "knight"], [0, "knight", "look", "hero"], [0, "stranger", "look", "knight"], [0.3, "knight", "shake", 0.5], [0.9, "knight", "glow", "90, 130, 220", 1.6], [0.9, "knight", "sfx", "whispers", 0.5]] }),
    fallen_2: stage("\"He is gone from my head. Do you know how long it has been?\" \"He has others still kneeling. He will send them.\"", next("fallen_3"), { bgm: "none" }),
    fallen_3: stage("",
        [{ text: "Leave him to the dark.", outcomes: [{ weight: 100, results: [
            { type: "GRANT_MILESTONE", payload: { id: "arc_knight_slain" } },   // Dolos wakes (story/dolos.js wake): the voices start at once
            ...OBJECTS.map(objectId => ({ type: "REMOVE_STORY_NPC", payload: { objectId } })),
            { type: "ADVANCE_STAGE", payload: { stageId: "fallen_m1" } }
        ] }] }], { bgm: "none", scene: { hold: 2.6, auto: true }, play: [[0.3, "knight", "fall"], [1, "knight", "sfx", "bodyDrop", 0.8]] }),
    // the hooded man, after the fight he joined: the first whisper comes as he gets his breath back (sfx), and he sees that you hear them too.
    // He goes ahead to the altar he marks on your map (world.strangerAltarCave, WorldManager.noticeStrangerAltar), and is found there (shackled_altar)
    fallen_m1: mentoras("[hooded man panting] \"That was no ordinary madman.\"", next("fallen_m2"), { sfx: "whisper3", play: [[0, "stranger", "look", "hero"], [0.3, "hero", "look", "stranger"]] }),
    fallen_m2: mentoras("\"So you hear the voices too now? I can see it in your eyes.\"", next("fallen_m3"), { play: [[0, "hero", "shake", 0.6], [0.4, "stranger", "mark", "!"]] }),
    fallen_m3: mentoras("\"We can't stay here long. Gather your things, we must move quickly.\"", next("fallen_m4"), { play: [[0, "stranger", "look", "away"], [1.2, "stranger", "look", "hero"]] }),
    fallen_m4: mentoras(TO_THE_ALTAR, [{ text: "\"I'll be there.\"", outcomes: end(GO_TO_THE_ALTAR) }], { play: [[0, "stranger", "mark", "..."], ["+0.3", "stranger", "walk", "off"]] })
};

export const arcKnight = {
    id: "arc_knight",
    title: TITLE,
    imageSheet: "arcKnightPortrait",
    personal: false,   // the world's story: in a party, the players near you are pulled in
    tone: "cold",
    initialStage: "ak_meet",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        knight: { met: true, find: OBJECTS, sprite: "arcKnightSprite", at: [2, 0] },
        stranger: { sprite: "hoodedStrangerSprite", at: [-3, 1], out: true }
    },
    stages: STAGES
};

/* Played when the fight is won (START_BATTLE afterVictory) */
export const arcKnightFallen = {
    ...arcKnight, id: "arc_knight_fallen", initialStage: "fallen",
    cast: { ...arcKnight.cast, stranger: { sprite: "hoodedStrangerSprite", at: [-1, 1] } }   // he fought beside you: he is there
};

/* Act 2: an Arc Knight on patrol (ARC_KNIGHT_PATROL, rare in the plains). No words: the music of the hunt starts as he sees you, and the only
   thing left is to draw. Beaten, he is gone from the map. */
export const arcKnightPatrol = {
    id: "arc_knight_patrol",
    title: TITLE,
    imageSheet: "arcKnightPortrait",
    tone: "cold",
    initialStage: "spotted",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { knight: { met: true } },
    stages: {
        spotted: stage("",
            [{
                text: "Draw your weapon.",
                outcomes: [{ weight: 100, results: [
                    { type: "DESTROY_OBJECT" },
                    { type: "START_BATTLE", payload: { enemies: [{ id: "ARC_KNIGHT", levelOffset: 1 }], bgm: "apexPredatorBgm" } }
                ] }]
            }], { bgm: "apexPredatorBgm", scene: { hold: 2.4, auto: true }, play: [[0, "knight", "look", "hero"], [0, "knight", "mark", "!"], [0.4, "knight", "sfx", "unsheathSwordSfx", 0.9], [0.4, "knight", "glow", "255, 150, 60", 2], [0.8, "hero", "look", "knight"], [1.1, "knight", "walk", "hero"]] })
    }
};
