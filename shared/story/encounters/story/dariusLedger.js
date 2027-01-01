/* Darius's ledger (DARIUS_LEDGER): the small book on the footstool in the hall of his mansion, on the way up to the throne where he kneels (generators/castleInteriorGenerator.js
   MansionGenerator). The king told him to keep the people safe, and here he kept the count of them. It says what became of the town without telling why, and its last page
   is the one place the story says what magic takes: "Mind what you give. It always counts." (characters/corruptionSystem.js).
   Nothing to roll for and nothing to win; it can be read again, before him or after him. The narrator only (voiceLines.js). */
import { next, say, end, story } from '../stageKit.js';

const PAGE = say({ col: 0, row: 0 }, "The Governor's Ledger");

export const dariusLedger = story("darius_ledger", "The Governor's Ledger", "objDariusLedger", "count", {
    count: PAGE("A small book lies open on a footstool, worn soft with use. The early pages are neat: streets, households, names. At the foot of every page is a count. There are thousands of them.",
        [...next("marks"), ...end("Close the book.")], { scene: { hold: 0.8 }, play: [[0, "hero", "look", "book"]] }),
    marks: PAGE("Further in, a word has been added beside a name, here and there: laughing. Then beside whole households. Then down whole pages. The hand that wrote it has begun to shake.",
        next("safe")),
    safe: PAGE("Then the word changes. Now it stands beside every name, those who laughed and those who never did, in the neat hand of the first pages. Safe. Safe. Safe.",
        next("last"), { play: [["+0.2", "hero", "mark", "..."]] }),
    last: PAGE("The last name in the book is his own, with nothing beside it. Under it he has written: \"I gave a little of myself for them, every night. Mind what you give. It always counts.\"",
        end("Close the book."), { sfx: "whispers", sfxVolume: 0.4 })
}, { book: { met: true } });
