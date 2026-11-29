/* The Sand Castle (SAND_CASTLE in mapObjectDefinitions.js): the ruin of a towered castle of packed sand that stands in the desert only while a
   sandstorm blows. Inside (generators/sandCastleGenerator.js), past its gates and its block puzzles, the throne room, where the Sand King waits:

     sand_king          SAND_KING: a dead king of sand on his throne at the head of the throne room. Coming within 4 cells wakes him (triggerRadius),
                        and the only answer is to fight him and the crusaders who rise out of the floor at his call.
     sand_king_fallen   after his fight is won (afterVictory): he pours away into the sand, and his throne stands empty (REPLACE_OBJECT: SAND_THRONE).

   Art: assets/icons/encounters/sand_king.png registered as `encounter_sand_king`, 2 x 1 cells of 128 px: (0,0) the King on his throne, (1,0) the
   empty throne. */
import { END } from './stageKit.js';

const KING_FIGHT = { type: "START_BATTLE", payload: { tableId: "sand_king_boss", afterVictory: { encounterId: "sand_king_fallen" }, bgm: "desertBattleBgm" } };

export const sandKing = {
    id: "sand_king",
    title: "The Sand King",
    imageSheet: "encounter_sand_king",
    initialStage: "wakes",
    stages: {
        wakes: {
            displayText: "The King Wakes",
            image: { col: 0, row: 0 },
            bgm: "desertBattleBgm",
            sfx: "rockThud",
            effect: "shake",
            text: "At the head of the hall a king of sand sits his throne, a sword across his knees. As you come up the runner, sand begins to run from his crown, and then it runs upward. The skull lifts. He rises, and from the floor of his hall the knights who kept it rise with him.",
            decisions: [{ text: "Draw your weapon.", outcomes: [{ weight: 100, results: [KING_FIGHT] }] }]
        }
    }
};

export const sandKingFallen = {
    id: "sand_king_fallen",
    title: "The Sand King",
    imageSheet: "encounter_sand_king",
    initialStage: "fallen",
    stages: {
        fallen: {
            displayText: "Sand to Sand",
            image: { col: 1, row: 0 },
            bgm: "none",
            sfx: "rockThud",
            text: "His sword falls first. Then the rest of him lets go, all at once, and there is only a heap of sand on the seat of an empty throne, and a crown in it.",
            decisions: [{ text: "Leave the throne to the wind.", outcomes: [{ weight: 100, results: [{ type: "REPLACE_OBJECT", payload: { objectId: "SAND_THRONE" } }, END] }] }]
        }
    }
};
