/* One of the Hanged (AWAKE_MARIONETTE_TREE, in the Marionette Forest: world/landPlan.js MIRE.WAKES): the trees there are full of the shackled whom Altus hanged in its last
   years, sewn into sacks (docs/story.md). Most of them are dead. Come within 2 tiles of one that is not, and it has noticed.

     stirs      read its tag, cut it down before it wakes [DEX], stand still until it settles [ATN], bless it [ATN], or fight
     cut_down   it lies on the ground: go through the sack, or leave it closed
     settles, at_rest   it hangs as the others do (QUIET_MARIONETTE_TREE)
     wakes      it tears itself loose, and the fight; whoever comes down leaves a cut rope behind (CUT_MARIONETTE_TREE)
   The narrator only (voiceLines.js). */
import { poseImage } from '../encounterPoses.js';
import { END, say, act, byAbility, toStage, story } from './stageKit.js';

const TITLE = "One of the Hanged", STILL = poseImage('forest', 'still'), AWAKE = poseImage('forest', 'awake'), DOWN = poseImage('forest', 'down'), TAG = poseImage('forest', 'tag');
const becomes = (objectId) => ({ type: "REPLACE_OBJECT", payload: { objectId } }), CUT = becomes("CUT_MARIONETTE_TREE"), QUIET = becomes("QUIET_MARIONETTE_TREE");
// where it comes down: under the tree on the side they stand, or, when they stand right there (to read its tag), beside them, never behind them. And whoever steps
// back from it steps away from it, wherever the two of them have got to.
const DROPS = { of: "tree", to: "hero", by: 0.6 };
const fight = [CUT, { type: "START_BATTLE", payload: { tableId: "hanging_shroud_falls", bgm: "aDisturbingSightBgm" } }];
const check = (tag, attribute, threshold, text, success) => ({ text: `[${tag}] ${text}`, type: "skill_check", attribute, threshold, successOutcomes: toStage(success), failureOutcomes: toStage("wakes") });
const choices = [
    check("DEX", "dexterity", 12, "Cut the rope, and be on top of it before it wakes.", "cut_down"),
    check("ATN", "attunement", 11, "Stand still, and let it settle.", "settles"),
    byAbility("bless", "ATN", "attunement", 8, "Say over it what nobody said.", toStage("at_rest"), toStage("wakes"), { corruption: -3 }),
    { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] },
    act("Draw your weapon.", fight)
];

export const hangingShroud = story("hanging_shroud", TITLE, "poses_forest", "stirs", {
    stirs: say(STILL, TITLE)("Every sack in these trees turns a little in the wind. This one has stopped. The cloth over its face draws in, as if for a breath, and goes out again.",
        [act("Read the tag on its chest.", [{ type: "ADVANCE_STAGE", payload: { stageId: "tag" } }]), ...choices], { bgm: "aDisturbingSightBgm", scene: { hold: 2 }, play: [[0.3, "camera", "on", "tree"], [0.6, "tree", "shake", 0.5], [1.6, "tree", "shake", 0.5], [1.8, "hero", "mark", "!"]] }),
    tag: say(TAG, "No Name")("A number, a date from the last years, and the king's seal over three words: \"Not for burial.\"", choices, { scene: { hold: 0.8 }, play: [[0, "hero", "walk", "tree"], ["+0.5", "tree", "shake", 0.5]] }),
    cut_down: say(DOWN, "Cut Down")("The rope parts, and it lands harder than a body should. You kneel on the seams until whatever was waking in there gives up on it. One arm has come out. It lies open in the wet moss, asking for nothing.", [
        { text: "Go through the sack.", corruption: 1, outcomes: [{ weight: 100, results: [{ type: "RECORD_KILL", payload: { enemyId: "HANGING_SHROUD", amount: 1 } }, { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "hanging_shroud_drops", rolls: 1 } }, CUT, END] }] },
        { text: "Fold the arm back in, and leave it closed.", corruption: -2, outcomes: [{ weight: 100, results: [{ type: "RECORD_KILL", payload: { enemyId: "HANGING_SHROUD", amount: 1 } }, CUT, END] }] }
    ], { sfx: "quickStabSfx", scene: { hold: 2.8 }, play: [[0, "hero", "walk", "tree"], [0.6, "tree", "become", "CUT_MARIONETTE_TREE"], [0.7, "sack", "show", DROPS], [0.7, "sack", "sfx", "bodyDrop", 0.9], [0.8, "camera", "jolt"], [1.2, "sack", "shake", 0.8], [2.2, "hero", "look", "sack"]] }),
    settles: say(STILL, "It Settles")("", [act("Go, quietly.", [QUIET, END])], { scene: { hold: 3, auto: true }, play: [[0, "tree", "shake", 0.4], [0.8, "hero", "mark", "..."], [1.8, "tree", "become", "QUIET_MARIONETTE_TREE"]] }),
    at_rest: say(STILL, "At Rest")("", [act("Go on your way.", [QUIET, END])], { scene: { hold: 3.4, auto: true }, play: [[0, "hero", "walk", "tree"], [0.6, "tree", "glow", "255, 236, 180", 2.2], [0.7, "tree", "sfx", "glowSwell", 0.6], [2, "tree", "become", "QUIET_MARIONETTE_TREE"]] }),
    wakes: say(AWAKE, "It Wakes")("", [act("Fight.", fight)], { tone: "blood", scene: { hold: 2.8, auto: true }, play: [[0, "tree", "shake", 0.8], [0.9, "tree", "become", "CUT_MARIONETTE_TREE"], [0.9, "shroud", "show", DROPS], [0.9, "shroud", "sfx", "hangingShroudCry", 1], [1, "camera", "jolt"], [1.1, "hero", "mark", "!"], [1.1, "hero", "look", "shroud"], [1.3, "hero", "back", { of: "hero", to: "shroud", by: -1 }], [1.8, "shroud", "walk", "hero"]] })
}, {
        tree: { met: true },
        sack: { picture: { sheet: "sceneSack", col: 0, row: 0, size: 64 }, at: ["tree", -1, 0], out: true },
        shroud: { picture: { sheet: "sceneShroud", col: 0, row: 0, size: 64 }, at: ["tree", -1, 0], out: true }
    });
