/* The Quiet Houses (quest paludis_survivors): the hooded man has the player search six houses of Vicus Paludis for anyone still alive (world/paludis.js HOUSES). There is nobody. In each
   the mad lie dead on the floor where they fell, and on the table (PALUDIS_TABLE_LETTER, generators/quietHouseGenerator.js) lies a letter from the governor to his town.

   The letters are read in the order they were written, whichever house is gone into first: the encounter opens on the one after the last that was found (flags paludis_letter_1 .. 6).
   They go from a man who keeps his door open day and night, by way of the King's order to put the mad down, which he tries to carry out, and cannot, to the one thing he still
   thinks he can do for the people who have not begun to laugh. `find_n` is what the player sees in that house: it has to be true of any of them.

   A letter taken up leaves the table bare (PALUDIS_TABLE_READ, in the world's changes, by which the quest's markers know a house that has been searched).
   Voice (voiceLines.js): the governor's own, in letter_*; the rest is the narrator's. */
import { act, go, next, say, END, story, toStage } from '../stageKit.js';
import { lettersFound, PALUDIS_LETTERS } from '../../../world/paludis.js';

const LETTER = { col: 0, row: 0 }, folk = (n) => say({ col: 1 + (n - 1) % 3, row: 0 }, "A Quiet House");   // (the dead of the house, and the letter)
const letter = say(LETTER, "The Governor's Letter");
const roll = (tag, attribute, threshold, text, won, lost) => ({ text: `[${tag}] ${text}`, type: "skill_check", attribute, threshold, successOutcomes: toStage(won), failureOutcomes: toStage(lost) });

/* n -> what is found, what it says, and for some of them a closer look: [tag, attribute, threshold, the choice, what it shows, what it does not] */
const HOUSES = [
    ["The hearth is cold. A man and a woman lie dead on the floor where they fell. Their clothes are in rags and their nails are broken, the way the mad tear at themselves. On the table is a letter with the governor's seal.",
        "\"To the people of Vicus Paludis. The King has ridden out, and he has left you in my care. There is bread at the mansion for any house that goes without. If you are afraid, send for me, day or night, and I will come. Your governor, Darius.\"",
        ["ATN", "attunement", 11, "Kneel down by them.", "One small wound each, under the ear. It was done quickly, by a steady hand, and someone closed their eyes afterward.", "They are cold. Whatever happened in this house, it was over long before you came."]],
    ["You call out. Nobody answers. More of the mad lie dead here. One of them still has his mouth open, as if he had been stopped in the middle of a laugh. There is another letter.",
        "\"To every household. The laughing is a sickness, and nothing more. If someone you love begins to laugh, do not hide them. Send them to the mansion. I will sit with them myself until it passes. It will pass.\""],
    ["There are marks of fingernails all along the walls of this house, and the ones who made them lie dead on the floor. This letter has been opened and closed so many times that it is coming apart.",
        "\"It does not pass. The King has ordered that the mad be put down, and I will not ask another man to do it. The baker was the first. I held his hand until he stopped laughing. Forgive me. The rest of you are safe now.\""],
    ["Someone tied these people to their beds with strips of linen, gently, so that they could not hurt themselves. The linen has been cut, and they lie dead on the floor. On the letter, the neat handwriting has begun to shake.",
        "\"Nineteen this morning, and thirty the morning after. I put one down, and two more are laughing by nightfall. I have stopped writing to their families, for in some of those houses there is no one left to read it. I cannot kill this thing. I have tried. I have tried.\"",
        ["INT", "intelligence", 12, "Compare the dates on the letters.", "Weeks went by between the first letter and the second. Between the last two there is a single night.", "The dates run together. You read them twice, and then you stop."]],
    ["You have seen by now what the madness does to a face. You do not see it on these. They lie dead on their own floor like all the others, and not one of them was mad. The ink on this letter has run. Someone wept over it.",
        "\"I have been going about it backwards. The mad are lost already, so let them laugh. It is you I can still save, you who have not begun. I sat in the burial ground tonight, and it was so quiet. Do you understand? The dead do not laugh.\""],
    ["The last house. The table was set for supper, and nobody has touched it. They lie dead around it. Here the seal is not even broken. They never read it, or they did not need to.",
        "\"There will be no more letters. Leave your door on the latch. Set the table, and wait for me. It does not hurt if you hold still. I will come to your house tonight. Then you will be safe.\""]
];

const stages = {};   // (all of them looked at closely: the dead on the floor, or the letter, large beside the words)
HOUSES.forEach(([seen, words, look], i) => {
    const n = i + 1, house = folk(n), read = act(n === 6 ? "Break the seal." : "Read the letter.", [go(`letter_${n}`)]), SCENE = { hold: 1 };
    stages[`find_${n}`] = house(seen, look ? [read, roll(...look.slice(0, 4), `look_${n}`, `look_${n}_no`)] : [read],
        { scene: SCENE, play: [[0, "hero", "look", "table"], [0.4, "hero", "mark", "..."]], ...(n === 1 ? { sfx: "whispers", sfxVolume: 0.35 } : {}) });
    if (look) {
        stages[`look_${n}`] = house(look[4], [read], { play: [[0, "hero", "mark", "!"]] });
        stages[`look_${n}_no`] = house(look[5], [read]);
    }
    stages[`letter_${n}`] = letter(words, [act("Put the letter away.", [
        { type: "GRANT_MILESTONE", payload: { id: `paludis_letter_${n}` } },
        { type: "REPLACE_OBJECT", payload: { objectId: "PALUDIS_TABLE_READ" } },
        n === PALUDIS_LETTERS ? go("none") : END])], { sfx: "pageTurn", sfxVolume: 0.7 });
});
for (const s of Object.values(stages)) s.close = true;
stages.none = letter("Six houses. Six letters. There is no one left alive to bring back.", [act("Go and tell the hooded man.", [END])], { play: [[0.2, "hero", "mark", "..."]] });

export const paludisLetter = {
    ...story("paludis_letter", "A Quiet House", "encounterGovernorsLetter", "find_1", stages, { table: { met: true } }),
    initialStage: () => `find_${Math.min(PALUDIS_LETTERS, lettersFound() + 1)}`
};
