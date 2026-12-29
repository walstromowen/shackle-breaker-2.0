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
const fight = [CUT, { type: "START_BATTLE", payload: { tableId: "marionette_forest_battles", bgm: "aDisturbingSightBgm" } }];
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
        [act("Read the tag on its chest.", [{ type: "ADVANCE_STAGE", payload: { stageId: "tag" } }]), ...choices], { bgm: "aDisturbingSightBgm" }),
    tag: say(TAG, "No Name")("There is no name on it. There is a number, a date from the last years, and the king's seal over three words: \"Not for burial.\" Before that date it was always a fever, and the coffins went home nailed shut. By then nothing went home. Above the tag, the cloth draws in again.", choices),
    cut_down: say(DOWN, "Cut Down")("The rope parts, and it lands harder than a body should. You kneel on the seams until whatever was waking in there gives up on it. One arm has come out. It lies open in the wet moss, asking for nothing.", [
        { text: "Go through the sack.", corruption: 1, outcomes: [{ weight: 100, results: [{ type: "RECORD_KILL", payload: { enemyId: "HANGING_SHROUD", amount: 1 } }, { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "hanging_shroud_drops", rolls: 1 } }, CUT, END] }] },
        { text: "Fold the arm back in, and leave it closed.", corruption: -2, outcomes: [{ weight: 100, results: [{ type: "RECORD_KILL", payload: { enemyId: "HANGING_SHROUD", amount: 1 } }, CUT, END] }] }
    ], { sfx: "quickStabSfx" }),
    settles: say(STILL, "It Settles")("You count your own breaths, since they are the only ones left to count. The cloth lies flat. A gust comes through the branches, and it turns with all the others.", [act("Go, quietly.", [QUIET, END])]),
    at_rest: say(STILL, "At Rest")("You have no name to say, so you say the rest of it without one. The cloth lies flat. Inside the sack a fist you had not noticed comes open.", [act("Go on your way.", [QUIET, END])]),
    wakes: say(AWAKE, "It Wakes")("The seam over its chest goes one stitch at a time, and then all of them. A grey arm comes out and finds the rope, and the rope gives before it does. What lands in the moss lands on its feet.", [act("Fight.", fight)], { tone: "blood", effect: "jolt", sfx: "hangingShroudCry" })
});
