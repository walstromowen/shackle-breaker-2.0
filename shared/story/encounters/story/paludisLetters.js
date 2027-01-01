/* The Quiet Houses (quest paludis_survivors): the hooded man has the player search six houses of Vicus Paludis for anyone still alive (world/paludis.js HOUSES). There is nobody. In each
   the mad lie dead on the floor where they fell, and on the table (PALUDIS_TABLE_LETTER, generators/quietHouseGenerator.js) lies a letter from the governor to his town.

   The house is there to be looked at; nobody describes it. Walked up to, the letter is read, in the governor's own voice (voiceLines.js: DARIUS).
   The letters are read in the order they were written, whichever house is gone into first: the encounter opens on the one after the last that was found (flags paludis_letter_1 .. 6).
   They go from a man who keeps his door open day and night, by way of the King's order to put the mad down, which he tries to carry out, and cannot, to the one thing he still
   thinks he can do for the people who have not begun to laugh.

   A letter taken up leaves the table bare (PALUDIS_TABLE_READ, in the world's changes, by which the quest's markers know a house that has been searched). */
import { act, go, say, END, story } from '../stageKit.js';
import { lettersFound, PALUDIS_LETTERS } from '../../../world/paludis.js';

const letter = say({ col: 0, row: 0 }, "The Governor's Letter");

const LETTERS = [
    "\"To the people of Vicus Paludis. The King has ridden out, and he has left you in my care. There is bread at the mansion for any house that goes without. If you are afraid, send for me, day or night, and I will come. Your governor, Darius.\"",
    "\"To every household. The laughing is a sickness, and nothing more. If someone you love begins to laugh, do not hide them. Send them to the mansion. I will sit with them myself until it passes. It will pass.\"",
    "\"It does not pass. The King has ordered that the mad be put down, and I will not ask another man to do it. The baker was the first. I held his hand until he stopped laughing. Forgive me. The rest of you are safe now.\"",
    "\"Nineteen this morning, and thirty the morning after. I put one down, and two more are laughing by nightfall. I have stopped writing to their families, for in some of those houses there is no one left to read it. I cannot kill this thing. I have tried. I have tried.\"",
    "\"I have been going about it backwards. The mad are lost already, so let them laugh. It is you I can still save, you who have not begun. I sat in the burial ground tonight, and it was so quiet. Do you understand? The dead do not laugh.\"",
    "\"There will be no more letters. Leave your door on the latch. Set the table, and wait for me. It does not hurt if you hold still. I will come to your house tonight. Then you will be safe.\""
];

const stages = Object.fromEntries(LETTERS.map((words, i) => [`letter_${i + 1}`, letter(words, [act("Put the letter away.", [
    { type: "GRANT_MILESTONE", payload: { id: `paludis_letter_${i + 1}` } },
    { type: "REPLACE_OBJECT", payload: { objectId: "PALUDIS_TABLE_READ" } },
    i + 1 === PALUDIS_LETTERS ? go("none") : END])], { sfx: "pageTurn", sfxVolume: 0.7, scene: { hold: 0.6 }, play: [[0, "hero", "look", "table"]] })]));
stages.none = letter("Six houses. Six letters. There is no one left alive to bring back.", [act("Go and tell the hooded man.", [END])], { play: [[0.2, "hero", "mark", "..."]] });
for (const s of Object.values(stages)) s.close = true;

export const paludisLetter = {
    ...story("paludis_letter", "A Quiet House", "encounterGovernorsLetter", "letter_1", stages, { table: { met: true } }),
    initialStage: () => `letter_${Math.min(PALUDIS_LETTERS, lettersFound() + 1)}`
};
