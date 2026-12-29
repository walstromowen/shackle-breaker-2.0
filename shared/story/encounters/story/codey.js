/* The Dry Kraken, and Codey (act 2, "Behind the Mirage", questDefinitions.js codey3; the Hooded Stranger's desert search: story/encounters/story/hoodedStranger.js).

   mirage_vortex       after the fight in which the miragewright dies (SceneManager, story/storyAmbush.js mirageVortexDue): its body twists and
                       bursts into a vortex of sand, and the sand gathers in the distance. The spot (open sand) is pinned on the map
                       (WorldManager.noticeKrakenSand).
   dry_kraken_ambush   stepping onto that sand (story/storyAmbush.js) once the quest's level is reached: the desert goes still, a dune
                       breathes in, and the Dry Kraken rises, Codey bound high in one of its tentacles and helpless: he does not fight, the
                       player must free him. No way round it: the fight (a boss, no escape) starts at once. Its head and eight tentacles: entityDefinitions.js DRY_KRAKEN.
   codey_freed         after the fight (START_BATTLE afterVictory): the kraken drops Codey into the sand, too weak to land on his feet; he gets up,
                       nods to the player and leaves (back to the hooded man's tent, where the player finds them both: interiorFactory).
                       The kraken's death has already counted for the quest ("Find Codey").

   Codey: a Namuh nightblade, mute; he speaks with his hands (the narrator tells the signs). The Namuh nightblade's portrait stands in for his.
   Narrated (shared/story/voiceLines.js VOICED: no speakers). The world's (story/worldStory.js): the party near you is pulled in, and the fight is theirs too (the fight may still pull in
   the players nearby). */
import { toStage, next } from '../stageKit.js';
import { poseImage } from '../../encounterPoses.js';
const TITLE = "The Dry Kraken";
const KRAKEN_IMG = { sheet: "dryKrakenPortrait", col: 0, row: 0, size: 192 };
const CODEY_IMG = poseImage('codey', 'wounded');
const KRAKEN = ["DRY_KRAKEN", ...Array(8).fill("DRY_KRAKEN_TENTACLE")];


const MIRAGEWRIGHT_IMG = { sheet: "miragewrightPortrait", col: 0, row: 0, size: 128 };
// the approach: the sand vortex, then the still desert (a skull lying in it)
const SCENE = (col) => ({ sheet: "encounter_dry_kraken", col, row: 0 });

export const mirageVortex = {
    id: "mirage_vortex",
    title: "Behind the Mirage",
    personal: true,   // this player's kill: the spot is pinned on their map
    tone: "gold",
    initialStage: "twists",
    stages: {
        twists: {
            displayText: "The Miragewright",
            image: MIRAGEWRIGHT_IMG,
            effect: "shake",
            text: "The miragewright's body twists and turns, folding in on itself.",
            decisions: next("vortex")
        },
        vortex: {
            displayText: "Behind the Mirage",
            image: SCENE(0),
            sfx: "cinematicBoom",
            text: "Then it bursts apart into a vortex of sand. The sand streams away across the dunes and gathers in the distance.",
            decisions: [{
                text: "Follow the sand.",
                customActionText: "You mark the place on your map.",
                outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "mirage_vortex" } }, { type: "END_ENCOUNTER", payload: null }] }]
            }]
        }
    }
};

export const dryKrakenAmbush = {
    id: "dry_kraken_ambush",
    title: TITLE,
    personal: false,   // the world's story: shared with the party near you
    tone: "blood",
    initialStage: "stillness",
    stages: {
        stillness: {
            displayText: "Stillness",
            image: SCENE(1),
            bgm: "none",
            ambience: "none",
            text: "The wind dies. Every grain of sand around you stops moving at once.",
            decisions: next("breath")
        },
        breath: {
            displayText: "Stillness",
            image: SCENE(2),
            effect: "shake",
            sfx: "cinematicBoom",
            text: "Then the dune ahead breathes in.",
            decisions: next("rises")
        },
        rises: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            bgm: "apexPredatorBgm",
            text: "It rises out of the desert like a sunken ship: a vast head crusted in salt and sand, eyes like old gold. The sea left this thing behind an age ago. It never forgave the land for it.",
            decisions: next("captive")
        },
        captive: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            text: "One tentacle hangs half-severed, bleeding grey. Another is coiled tight around a man in torn black, holding him high above the sand. A curved blade hangs from his fist, his arm pinned useless at his side.",
            decisions: next("bound")
        },
        bound: {
            displayText: "The Man in Black",   // not named until the hooded man names him (hoodedStranger.js codey_intro)
            image: CODEY_IMG,
            text: "He strains against the coil, and it only tightens. He cannot free himself.",
            decisions: [{
                text: "Free him.",
                outcomes: [{ weight: 100, results: [
                    { type: "START_BATTLE", payload: { enemies: KRAKEN, bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "codey_freed" } } }
                ] }]
            }]
        }
    }
};

export const codeyFreed = {
    id: "codey_freed",
    title: "The Man in Black",
    personal: false,   // the world's story: shared with the party near you
    tone: "cold",
    initialStage: "sinks",
    stages: {
        sinks: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            bgm: "none",
            text: "The Dry Kraken sinks back into the sand it came from, and the desert closes over it like water.",
            // its death begins act 3 (story/actDefinitions.js, story/heroes.js)
            decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "kraken_slain" } }, { type: "ADVANCE_STAGE", payload: { stageId: "landed" } }] }] }]
        },
        landed: {
            displayText: "The Man in Black",
            image: CODEY_IMG,
            text: "The tentacle goes slack and drops the man into a heap of sand. He does not land on his feet. He lies there a long moment, too spent from the fight to rise.",
            decisions: next("rises")
        },
        rises: {
            displayText: "The Man in Black",
            image: CODEY_IMG,
            text: "At last he gets up, slowly, and shakes the sand from his cloak. He looks at you, gives you a single nod, and walks off into the dunes.",
            decisions: [{ text: "Leave.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        }
    }
};
