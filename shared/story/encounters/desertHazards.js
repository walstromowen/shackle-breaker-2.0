/* Two hazards of the open desert (biomeDefinitions.js DESERT: its encounter pool):

   quicksand   any time. The sand gives way: haul yourself out [STR 13], crawl flat for the edge [DEX 12], or lie still and let it hold you [INT 11]
               (which, done right, also turns up a buried traveller's pack). An escape rope is a sure way out, and is spent. Any failed attempt drags
               you deeper: you get out, but hurt and spent.
   cyclone     only in a sandstorm (the pool's `weather`). A cyclone with lightning in its heart, and something caught in its wall; the battle music
               starts with it. Reach into the wall [STR 14], dash through its eye [DEX 14], or read the storm [ATT 13]: done right, it gives up an
               Insight of Wind (the likeliest), of Earth, or of Lightning. Through the eye lies its heart: a great swarm of thunder locusts (six) guards
               what the storm carries, and beating it always gives one of those insights (cyclone_heart). Done wrong, it throws you, strikes you, or
               spits out a swarm of thunder locusts. There is no free way past it: sheltering behind a dune is a roll too [VIG 12] (a miss and it
               throws you, or brings the locusts), and so is leaving its eye without the fight [DEX 12] (a miss and it throws you).

   Art: assets/icons/encounters/quicksand.png and cyclone.png (one 128 px picture each, placeholders: tools/art/desertHazards.py). */
import { toStage, END, byAbility } from './stageKit.js';
const end = (text, results = []) => [{ text, outcomes: [{ weight: 100, results: [...results, END] }] }];
const IMG = { col: 0, row: 0 };

// ---------------------------------------------------------------- quicksand
const qs = (text, decisions, extra = {}) => ({ displayText: "Quicksand", image: IMG, text, decisions, ...extra });
export const quicksand = {
    id: "quicksand",
    title: "Quicksand",
    imageSheet: "encounter_quicksand",
    initialStage: "sinking",
    ambience: "battlefieldWind",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        pool: { picture: { sheet: "sceneQuicksand", col: 0, row: 0, size: 96, flat: true }, at: [0, 0] },
        rock: { prop: "BOULDER_1", at: [4, 0], out: true },
        pack: { picture: { sheet: "scenePack", col: 0, row: 0, size: 64 }, at: [2, 1], out: true }
    },
    stages: {
        sinking: qs("The sand gives way beneath you without a sound. In a heartbeat you are in it to the knees, and every move drags you deeper.", [
            {
                text: "[STR] Haul yourself out.",
                type: "skill_check", attribute: "strength", threshold: 13,
                successOutcomes: toStage("hauled"),
                failureOutcomes: toStage("deeper")
            },
            {
                text: "[DEX] Spread your weight and crawl for the edge.",
                type: "skill_check", attribute: "dexterity", threshold: 12,
                successOutcomes: toStage("crawled"),
                failureOutcomes: toStage("deeper")
            },
            {
                text: "[INT] Lie still, and let the sand hold you up.",
                type: "skill_check", attribute: "intelligence", threshold: 11,
                successOutcomes: toStage("floated"),
                failureOutcomes: toStage("deeper")
            },
            {
                text: "[Escape Rope] Throw it around a rock and pull yourself free.",
                conditions: [{ type: "has_item", itemId: "escape_rope", qty: 1 }],
                outcomes: toStage("roped")
            },
            byAbility("ice_shard", "INT", "intelligence", 8, "Freeze the sand around you, and climb out.", toStage("frozen"), toStage("deeper"))
        ], { effect: "shake", scene: { hold: 1.8 }, play: [[0.2, "hero", "sink", 14, 1.6], [0.3, "hero", "shake", 0.8], [0.6, "hero", "mark", "!"], [1, "party", "look", "hero"], [1.2, "party", "mark", "!"]] }),
        frozen: qs("",
            end("Move on, carefully."), { scene: { hold: 2.6, auto: true }, play: [[0, "hero", "sfx", "iceBoltImpactSfx", 0.7], [0, "pool", "glow", "170, 220, 255", 1.6], [0.8, "hero", "sink", 0, 0.4], [1.3, "hero", "walk", [2, 0]]] }),
        hauled: qs("",
            end("Move on, carefully.", [{ type: "MODIFY_VITALS", payload: { stamina: -20, isPercentageOfMax: true } }]), { scene: { hold: 3.4, auto: true }, play: [[0, "hero", "shake", 1.2], [0.4, "hero", "sink", 0, 1], [1.5, "hero", "walk", [2, 0]], [2.4, "hero", "kneel"]] }),
        crawled: qs("",
            end("Move on, carefully."), { scene: { hold: 3, auto: true }, play: [[0, "hero", "sink", 20, 0.4], [0.8, "hero", "walk", [2, 0]], [1.6, "hero", "sink", 0, 0.6], [2.6, "hero", "sfx", "restSfx", 0.4]] }),
        floated: qs("",
            end("Take the pack, and ease out.", [
                { type: "MODIFY_CURRENCY", payload: { amount: 60 } },
                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "desert", rolls: 1 } }
            ]), { scene: { hold: 2.8, auto: true }, play: [[0, "hero", "sink", 8, 1.2], [1.4, "pack", "show"], [1.6, "hero", "look", "pack"], [1.7, "hero", "mark", "!"]] }),
        roped: qs("",
            end("Move on, carefully.", [{ type: "REMOVE_ITEM", payload: { itemId: "escape_rope", qty: 1 } }]), { scene: { hold: 3, auto: true }, play: [[0, "rock", "show"], [0.3, "hero", "throw", "rock"], [1.2, "hero", "sink", 0, 0.8], [1.6, "hero", "walk", [3, 0]]] }),
        deeper: qs("",
            end("Move on.", [{ type: "MODIFY_VITALS", payload: { hp: -15, stamina: -30, isPercentageOfMax: true, damageType: "earth" } }]), { scene: { hold: 4, auto: true }, play: [[0, "hero", "shake", 1.2], [0.1, "hero", "sink", 30, 1.2], [1.8, "hero", "sink", 0, 0.8], [2.2, "hero", "walk", [2, 0]], [3, "hero", "kneel"]] })
    }
};

// ---------------------------------------------------------------- the cyclone
const BGM = "desertBattleBgm";   // from its first sight, through any fight it leads to
const cy = (text, decisions, extra = {}) => ({ displayText: "Cyclone", image: IMG, text, decisions, ...extra });
// what it gives up: an Insight of Wind most often, of Earth or of Lightning less
const insight = [
    { weight: 2, results: [{ type: "GIVE_ITEM", payload: { itemId: "insight_of_wind", qty: 1 } }, END] },
    { weight: 1, results: [{ type: "GIVE_ITEM", payload: { itemId: "insight_of_earth", qty: 1 } }, END] },
    { weight: 1, results: [{ type: "GIVE_ITEM", payload: { itemId: "insight_of_lightning", qty: 1 } }, END] }
];
const swarm = (n) => ({ type: "START_BATTLE", payload: { enemies: Array(n).fill("THUNDER_LOCUST"), bgm: BGM } });
export const cyclone = {
    id: "cyclone",
    title: "Cyclone",
    imageSheet: "encounter_cyclone",
    initialStage: "funnel",
    ambience: "battlefieldWind",
    tone: "blood",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        storm: { picture: { sheet: "encounter_cyclone", col: 0, row: 0, size: 128 }, at: [5, 0] },
        locust1: { picture: { sheet: "sceneLocust", col: 0, row: 0, size: 64, frames: 2, fps: 9 }, at: [5, -2], out: true },
        locust2: { picture: { sheet: "sceneLocust", col: 0, row: 0, size: 64, frames: 2, fps: 9 }, at: [6, 0], out: true },
        locust3: { picture: { sheet: "sceneLocust", col: 0, row: 0, size: 64, frames: 2, fps: 9 }, at: [5, 2], out: true }
    },
    stages: {
        funnel: cy("Out of the sandstorm a cyclone tears across the dunes toward you: a pillar of sand and screaming wind, lightning crackling in its heart. Something glints, caught in the spinning wall.", [
            {
                text: "[STR] Brace, and reach into the wall.",
                type: "skill_check", attribute: "strength", threshold: 14,
                successOutcomes: toStage("seized"),
                failureOutcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "thrown" } }] }, { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "swarm" } }] }]
            },
            byAbility("gust", "ATN", "attunement", 8, "Turn your own wind on it, and open a way in.", toStage("eye"), toStage("thrown")),
            {
                text: "[DEX] Time the gusts and dash through its eye.",
                type: "skill_check", attribute: "dexterity", threshold: 14,
                successOutcomes: toStage("eye"),
                failureOutcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "thrown" } }] }, { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "swarm" } }] }]
            },
            {
                text: "[ATT] Stand still, and read the storm.",
                type: "skill_check", attribute: "attunement", threshold: 13,
                successOutcomes: toStage("calm"),
                failureOutcomes: toStage("struck")
            },
            {
                // no way past it without a roll: dig in behind a dune and hold on, or be taken
                text: "[VIG] Throw yourself down behind a dune and hold on.",
                type: "skill_check", attribute: "vigor", threshold: 12,
                successOutcomes: toStage("shelter"),
                failureOutcomes: [{ weight: 2, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "thrown" } }] }, { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "swarm" } }] }]
            }
        ], { bgm: BGM, effect: "shake", scene: { hold: 2 }, play: [[0, "storm", "shake", 6], [0.2, "storm", "walk", [4, 0]], [0.4, "hero", "mark", "!"], [0.6, "storm", "glow", "150, 180, 255", 0.3], [0.7, "storm", "sfx", "shockZapSfx", 0.4], [1.6, "storm", "glow", "150, 180, 255", 0.3]] }),
        seized: cy("",
            [{ text: "Look at what you hold.", outcomes: insight }], { scene: { hold: 3.8, auto: true }, play: [[0, "storm", "shake", 4], [0, "hero", "walk", [3, 0]], [1, "hero", "shake", 1], [1.8, "hero", "glow", "150, 180, 255", 1.6], [1.9, "hero", "sfx", "gemChime", 0.6], [2, "hero", "back", [0, 0]], [2.4, "storm", "walk", "off"]] }),
        // through the eye, to its heart: a great swarm of thunder locusts guards what the storm carries. Win, and it is yours (cyclone_heart)
        eye: cy("You run with the gusts, and then you are through, into the eye. Deeper in, at the cyclone's heart, lightning gathers around something bright, and a great swarm of thunder locusts wheels about it, crackling.", [
            { text: "Fight your way into its heart.", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: Array(6).fill("THUNDER_LOCUST"), bgm: BGM, afterVictory: { encounterId: "cyclone_heart" } } }] }] },
            {
                text: "[DEX] Ride the next gust out.",
                type: "skill_check", attribute: "dexterity", threshold: 12,
                successOutcomes: toStage("slipped"),
                failureOutcomes: toStage("thrown")
            }
        ], { scene: { hold: 2 }, play: [[0, "storm", "shake", 8], [0, "hero", "run", [3, 0]], [0.8, "storm", "glow", "150, 180, 255"], [1, "locust1", "show"], [1.1, "locust2", "show"], [1.2, "locust3", "show"], [1.2, "locust2", "sfx", "shockZapSfx", 0.6], [9, "locust2", "run", "hero"]] }),
        slipped: cy("",
            end("Get up, and go on."), { scene: { hold: 3, auto: true }, play: [[0, "hero", "run", [7, 3]], [0.4, "storm", "shake", 2], [0.8, "storm", "walk", "off"], [1.6, "hero", "look", "storm"]] }),
        calm: cy("",
            [{ text: "Pick it up.", outcomes: insight }], { scene: { hold: 3, auto: true }, play: [[0, "hero", "mark", "..."], [0.4, "storm", "shake", 3], [0.6, "storm", "walk", "off"], [1.6, "hero", "glow", "150, 180, 255", 1.6], [1.6, "hero", "sfx", "gemChime", 0.6]] }),
        thrown: cy("",
            end("Get up.", [{ type: "MODIFY_VITALS", payload: { hp: -20, isPercentageOfMax: true, damageType: "wind" } }]), { scene: { hold: 3.2, auto: true }, play: [[0, "storm", "run", [1, 0]], [0.4, "hero", "hop"], [0.5, "hero", "run", [-3, 1]], [1, "camera", "jolt"], [1, "hero", "sfx", "bodyDrop", 0.9], [1.1, "hero", "kneel"], [1.2, "storm", "walk", "off"]] }),
        struck: cy("",
            end("Get up.", [{ type: "MODIFY_VITALS", payload: { hp: -20, isPercentageOfMax: true, damageType: "lightning" } }]), { scene: { hold: 3.2, auto: true }, play: [[0.4, "storm", "glow", "200, 215, 255", 0.5], [0.5, "hero", "sfx", "lightningStrikeImpactSfx", 0.9], [0.5, "hero", "glow", "200, 215, 255", 0.6], [0.5, "camera", "jolt"], [0.6, "hero", "shake", 0.8], [1.2, "hero", "kneel"], [1.6, "storm", "walk", "off"]] }),
        swarm: cy("",
            [{ text: "Fight them off!", outcomes: [
                { weight: 2, results: [swarm(2)] },
                { weight: 1, results: [swarm(3)] }
            ] }], { scene: { hold: 2.4, auto: true }, play: [[0, "hero", "back", [-1, 0]], [0.4, "storm", "walk", "off"], [0.6, "locust1", "show"], [0.7, "locust2", "show"], [0.8, "locust3", "show"], [0.8, "locust2", "sfx", "shockZapSfx", 0.6], [1.2, "locust2", "run", "hero"], [1, "hero", "mark", "!"]] }),
        shelter: cy("",
            end("Get up, and go on."), { scene: { hold: 3.4, auto: true }, play: [[0, "hero", "run", [-1, 2]], [0.6, "hero", "kneel"], [0.8, "storm", "shake", 3], [0.8, "storm", "run", "off"], [2.6, "hero", "rise"]] })
    }
};

/* After the swarm at the cyclone's heart is beaten (cyclone's START_BATTLE afterVictory): what the storm carried is yours, always one of the insights. */
export const cycloneHeart = {
    id: "cyclone_heart",
    title: "Cyclone",
    imageSheet: "encounter_cyclone",
    initialStage: "stilled",
    ambience: "battlefieldWind",
    tone: "blood",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        storm: { picture: { sheet: "encounter_cyclone", col: 0, row: 0, size: 128 }, at: [3, 0] }
    },
    stages: {
        stilled: cy("",
            [{ text: "Look at what you hold.", outcomes: insight }], { bgm: "none", scene: { hold: 3, auto: true }, play: [[0, "storm", "shake", 1], [0.8, "storm", "gone"], [1.4, "hero", "glow", "150, 180, 255", 2], [1.4, "hero", "sfx", "gemChime", 0.6]] })
    }
};
