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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        wright: { sprite: "madmanSprite", at: [2, 0] },
        storm: { picture: { sheet: "encounter_cyclone", col: 0, row: 0, size: 128 }, at: [2, 0], out: true }
    },
    stages: {
        twists: {
            displayText: "The Miragewright",
            image: MIRAGEWRIGHT_IMG,
            effect: "shake",
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "wright", "kneel"], [0.8, "wright", "rise"], [1.2, "wright", "shake", 1.4], [1.4, "wright", "glow", "235, 205, 140", 1.6]],
            decisions: next("vortex")
        },
        vortex: {
            displayText: "Behind the Mirage",
            image: SCENE(0),
            sfx: "cinematicBoom",
            text: "Then it bursts apart into a vortex of sand. The sand streams away across the dunes and gathers in the distance.",
            scene: { hold: 3 },
            play: [[0, "wright", "gone"], [0, "storm", "show"], [0.1, "camera", "jolt"], [0.1, "storm", "shake", 1.6], [0.3, "hero", "back", [-1, 0]], [1.6, "storm", "run", "off"], [2.6, "hero", "look", "storm"], [2.7, "hero", "mark", "!"]],
            decisions: [{
                text: "Follow the sand.",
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        tentacle1: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [4, -2], out: true },
        tentacle2: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [5, 2], out: true },
        tentacle3: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [3, 3], out: true },
        tentacle4: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [6, 0], out: true },
        codey: { sprite: "nightbladeHeroSprite", at: [4, 0], out: true }
    },
    stages: {
        stillness: {
            displayText: "Stillness",
            image: SCENE(1),
            bgm: "none",
            ambience: "none",
            text: "The wind dies. Every grain of sand around you stops moving at once.",
            scene: { hold: 2.6, auto: true },
            play: [[0.2, "hero", "mark", "..."], [1, "hero", "look", "LEFT"], [1.7, "hero", "look", "RIGHT"]],
            decisions: next("breath")
        },
        breath: {
            displayText: "Stillness",
            image: SCENE(2),
            effect: "shake",
            sfx: "cinematicBoom",
            text: "",
            scene: { hold: 2.2, auto: true },
            play: [[0.2, "camera", "jolt"], [0.8, "hero", "mark", "!"], [1, "party", "walk", "hero"], [1.4, "camera", "jolt"]],
            decisions: next("rises")
        },
        rises: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            bgm: "apexPredatorBgm",
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "tentacle4", "show"], [0.1, "tentacle4", "shake", 0.6], [0.1, "camera", "jolt"], [0.4, "tentacle1", "show"], [0.4, "tentacle1", "shake", 0.6], [0.8, "tentacle2", "show"], [0.8, "tentacle2", "shake", 0.6], [0.9, "camera", "jolt"], [1.2, "tentacle3", "show"], [1.3, "hero", "back", [-1, 0]], [1.5, "tentacle4", "sfx", "earthquake2Sfx", 0.8]],
            decisions: next("captive")
        },
        captive: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "camera", "on", "codey"], [0.1, "codey", "show"], [0.2, "codey", "shake", 1.6], [0.6, "codey", "mark", "!"]],
            decisions: next("bound")
        },
        bound: {
            displayText: "The Man in Black",   // not named until the hooded man names him (hoodedStranger.js codey_intro)
            image: CODEY_IMG,
            text: "He strains against the coil, and it only tightens. He cannot free himself.",
            scene: { hold: 1.4 },
            play: [[0, "codey", "shake", 1], [0.4, "codey", "look", "hero"], [0.6, "codey", "mark", "..."]],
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
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        tentacle1: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [4, -2] },
        tentacle2: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [5, 2] },
        tentacle3: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [3, 3] },
        tentacle4: { picture: { sheet: "sceneTentacle", col: 0, row: 0, size: 96 }, at: [6, 0] },
        codey: { sprite: "nightbladeHeroSprite", at: [3, 0], out: true }
    },
    stages: {
        sinks: {
            displayText: TITLE,
            image: KRAKEN_IMG,
            bgm: "none",
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "camera", "jolt"], [0, "tentacle1", "shake", 1], [0.3, "tentacle1", "sink", 90, 1.4], [0.5, "tentacle2", "sink", 90, 1.4], [0.7, "tentacle3", "sink", 90, 1.4], [0.9, "tentacle4", "sink", 90, 1.6], [1, "tentacle4", "sfx", "earthquake1Sfx", 0.6]],
            // its death begins act 3 (story/actDefinitions.js, story/heroes.js)
            decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "kraken_slain" } }, { type: "ADVANCE_STAGE", payload: { stageId: "landed" } }] }] }]
        },
        landed: {
            displayText: "The Man in Black",
            image: CODEY_IMG,
            text: "",
            scene: { hold: 3, auto: true },
            play: [[0, "codey", "drop", [3, 0]], [0.6, "codey", "sfx", "bodyDrop", 0.9], [0.7, "codey", "fall"], [1.2, "hero", "walk", "codey"], [1.4, "hero", "mark", "!"]],
            decisions: next("rises")
        },
        rises: {
            displayText: "The Man in Black",
            image: CODEY_IMG,
            text: "",
            scene: { hold: 5.4, auto: true },
            play: [[0.3, "codey", "rise"], [1.6, "codey", "shake", 0.4], [2.2, "codey", "look", "hero"], [2.8, "codey", "hop"], [3.6, "codey", "walk", "off"]],
            decisions: [{ text: "Leave.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        }
    }
};
