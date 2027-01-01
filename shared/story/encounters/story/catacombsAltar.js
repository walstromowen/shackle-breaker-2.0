/* The altar of dark stone in a cave of the plains (CATACOMBS_ALTAR), over the way down to the catacombs. It stands at the bottom of the plains cave the hooded man marks
   on the map for Sparks of the Mad (InteriorFactory.altarCave; world.strangerAltarCave), skeletons lying all about it. Two of Darius's followers stand before it until they are put down
   (altarFollowers.js); the altar has nothing to do with him: it opens to whoever dares it.

   Art: encounter_mysterious_altar, a 4 x 4 grid of 128 px cells.
   Flow:  found        -> [VIG] walk up to the altar (a miss: the bones stir, or a cloud of smoke drains stamina and insight)
          at_the_altar -> [INT] examine the skull: blue glow (full restore) / green glow (loot) on a success, red glow (skeleton fight) on a failure
   Touching the skull, whichever light answers, uncovers the catacombs: the altar gives way to the hidden staircase (CATACOMBS_STAIRS). The fight on the way up to it (bones_stir)
   leaves it standing, to be tried again. The narrator only. */
import { say, act, go, END, end, story, toStage } from '../stageKit.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
const UNCOVER_CATACOMBS = { type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } };
const APPROACHED = { type: "SET_CONTEXT_FLAG", payload: { flagId: "altar_approached" } };
const fight = (...more) => [{ weight: 100, results: [{ type: "START_BATTLE", payload: { tableId: "altar_skeletons" } }, ...more] }];
const rise = (t, run) => [[t, "bones1", "sfx", "bonesRattle", 1], ...["bones1", "bones2", "bones3"].flatMap((b) => [[t, b, "rise"], [run, b, "run", "hero"]]), [t + 0.2, "hero", "mark", "!"], [t + 0.2, "camera", "jolt"]];
const at = (col, row) => ({ col, row });

export const catacombsAltar = {
    ...story("catacombs_altar", "Mysterious Altar", "encounter_mysterious_altar", "found", {
        found: say(at(0, 0), "A Mysterious Altar")(
            "Your party comes upon a mysterious altar of dark stone. Bones lie scattered across the ground around it, and an ominous chill fills the air.",
            [
                {
                    text: "[VIG] Approach the altar.", type: "skill_check", attribute: "vigor", threshold: 12,
                    conditions: [{ type: "context_flag_not_set", flagId: "altar_approached" }, HUMANOID],
                    successOutcomes: [{ weight: 100, results: [APPROACHED, go("at_the_altar")] }],
                    failureOutcomes: [{ weight: 1, results: [go("bones_stir")] }, { weight: 1, results: [go("smoke_cloud")] }]
                },
                act("Step up to the altar again.", [go("at_the_altar")], [{ type: "context_flag_set", flagId: "altar_approached" }, HUMANOID]),
                { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] },
                ...end("Leave the altar alone.")
            ], { scene: { hold: 1 }, play: [[0, "party", "look", "altar"], [0.4, "hero", "mark", "..."]] }),
        // danger: the biome's battle music (the cave's in a cave) starts as they rise, and carries on into the fight
        bones_stir: say(at(2, 0), "The Bones Stir")("",
            [act("Draw your weapons!", fight()[0].results, [HUMANOID])],
            { tone: "blood", ambience: "none", ambienceFade: 0.4, bgm: "plainsBattleBgm", scene: { hold: 3.4, auto: true },
                play: [[0, "hero", "walk", { before: "altar", by: 2 }], ...rise(0.8, 1.9)] }),
        smoke_cloud: say(at(3, 0), "A Choking Cloud")("",
            [act("Stagger the rest of the way to the altar.", [
                { type: "MODIFY_VITALS", payload: { stamina: -25, insight: -25, isPercentageOfCurrent: true, damageType: "true", party: "all" } },   // the smoke reaches the whole party
                APPROACHED, go("at_the_altar")
            ])],
            { tone: "cold", effect: "poison", scene: { hold: 3.8, auto: true },
                play: [[0, "hero", "walk", { before: "altar", by: 2 }], [0.8, "altar", "sfx", "smokeSfx", 1], [0.8, "altar", "glow", "200, 205, 215", 3], [1.4, "hero", "shake", 1.4], [1.4, "party", "shake", 1.4], [1.6, "hero", "look", "DOWN"], [3, "hero", "look", "altar"]] }),
        at_the_altar: say(at(1, 0), "At the Altar")(
            "You walk up to the altar and see a skull resting high above the bones on the ground. The skull almost feels as if it were placed there on purpose.",
            [
                {
                    text: "[INT] Examine the skull.", type: "skill_check", attribute: "intelligence", threshold: 15, conditions: [HUMANOID],
                    successOutcomes: [{ weight: 1, results: [go("blue_glow")] }, { weight: 1, results: [go("green_glow")] }],
                    failureOutcomes: toStage("red_glow")
                },
                act("Back up.", [go("found")])
            ], { sfx: "whispers", sfxVolume: 0.6, scene: { hold: 1.6 }, play: [[0, "hero", "walk", { before: "altar", by: 1 }], [0.8, "altar", "glow", "170, 200, 255", 60]] }),
        blue_glow: say(at(0, 1), "A Blue Light")("",
            [act("Feel the strength return.", [
                { type: "MODIFY_VITALS", payload: { hp: 9999, stamina: 9999, insight: 9999, damageType: "true", party: "all" } },   // the light fills the whole area
                go("hidden_stair")
            ])],
            { tone: "frost", effect: "glow_blue", scene: { hold: 3.2, auto: true },
                play: [[0, "altar", "glow", "90, 150, 255", 4], [0.2, "altar", "sfx", "glowSwell", 1], [0.8, "camera", "jolt"], [1.2, "hero", "glow", "90, 150, 255", 3], [1.2, "party", "glow", "90, 150, 255", 3], [1.6, "party", "hop"], [1.6, "hero", "hop"]] }),
        green_glow: say(at(1, 1), "A Green Light")("",
            [act("Gather what the altar offers.", [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 2 } }, go("hidden_stair")])],
            { tone: "cold", effect: "glow_green", scene: { hold: 2.8, auto: true },
                play: [[0, "altar", "glow", "90, 230, 120", 4], [0.2, "altar", "sfx", "glowSwell", 1], [1.4, "hero", "sfx", "gemChime", 1], [1.4, "hero", "mark", "!"]] }),
        // (won or lost, the altar has given way behind them when it is over)
        red_glow: say(at(2, 1), "A Red Light")("",
            [act("Ready your weapons!", fight(UNCOVER_CATACOMBS)[0].results, [HUMANOID])],
            { tone: "blood", effect: "glow_red", ambience: "none", ambienceFade: 1, bgm: "plainsBattleBgm", scene: { hold: 4.2, auto: true },
                play: [[0, "altar", "glow", "230, 50, 40", 5], [0.2, "altar", "sfx", "glowSwell", 1], [1.4, "hero", "back", { before: "altar", by: 3 }], ...rise(1, 2.3)] }),
        hidden_stair: say(at(1, 0), "A Hidden Stair")(
            "Under the altar, worn steps lead down into the dark. Cold air rises from below, and it smells of old bones.",
            [act("Leave the way open.", [UNCOVER_CATACOMBS, END])],
            { tone: "cold", scene: { hold: 3 }, play: [[0, "hero", "back", { before: "altar", by: 2 }], [0.8, "altar", "sfx", "stoneGrind", 1], [0.8, "altar", "shake", 1.2], [1.9, "altar", "become", "CATACOMBS_STAIRS"], [2, "hero", "mark", "!"], [2.4, "hero", "sfx", "whispers", 0.5]] })
    }, {
        altar: { met: true },
        bones1: { sprite: "skeletonSprite", at: { before: "altar", by: 2, side: -3 }, dead: true },
        bones2: { sprite: "skeletonSprite", at: { before: "altar", by: 2, side: 3 }, dead: true },
        bones3: { sprite: "skeletonSprite", at: { before: "altar", by: 5, side: 2 }, dead: true }
    }),
    tone: "arcane",
    ambience: "altarDrone"
};
