/* The Grizzly (BEAR_PATROL in mapObjectDefinitions.js): a great brown bear, rare, out in the plains and the snowy mountains (biomeDefinitions.js). It
   is seen on the map, keeping to its patch of ground: a few slow steps about where it stands, and long stops to grub at the roots (its `wander`).
   Coming within 3 tiles of it starts this.

     spotted     it lifts its head and huffs at you. Fight it; back away ([DEX]: it lets you go, and stays where it is); or stand tall and roar
                 back ([STR]: it lumbers off, and is gone). A failed roll and it charges.
     charge      the fight, and nothing to choose but how to meet it.
     backed_off  it goes back to its roots; come near again and it sees you again.
     driven_off  it leaves, and the map loses it.

   The narrator only: a bear says nothing (voiceLines.js). */
import { toStage, byAbility } from './stageKit.js';

const TITLE = "A Grizzly";
const IMG = { col: 0, row: 0 };   // the Bear's own battle sheet, its first frame
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const fight = (levelOffset) => [{ weight: 100, results: [
    { type: "DESTROY_OBJECT" },
    { type: "START_BATTLE", payload: { enemies: [{ id: "BEAR", levelOffset }], bgm: "apexPredatorBgm" } }   // a hunt's music, as the Arc Knights' patrols
] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });

export const bearPatrol = {
    id: "bear_patrol",
    title: TITLE,
    imageSheet: "bearPortrait",
    initialStage: "spotted",
    // it is acted out where the bear stands (story/staging/staging.js)
    cast: { bear: { met: true } },
    stages: {
        spotted: stage("It smells you.",
            [
                { text: "Fight it.", outcomes: fight(1) },
                {
                    text: "[DEX] Back away slowly.",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "backed_off" } }] }],
                    failureOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "charge" } }] }]
                },
                {
                    text: "[STR] Stand tall and roar back.",
                    type: "skill_check",
                    attribute: "strength",
                    threshold: 14,
                    successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "driven_off" } }] }],
                    failureOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "charge" } }] }]
                },
                byAbility("intimidate", "STR", "strength", 10, "Make yourself the bigger beast.", toStage("driven_off"), toStage("charge")),
                { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] }
            ], { bgm: "apexPredatorBgm",
                play: [[0, 'bear', 'look', 'away'], [0.7, 'bear', 'mark', '...'], [1.5, 'bear', 'look', 'hero'], [1.6, 'bear', 'hop'], [1.6, 'bear', 'mark', '!'], [1.7, 'bear', 'sfx', 'bearCry', 0.55], [1.9, 'hero', 'back', [-1, 0]]] }),
        charge: stage("",
            [{ text: "Brace yourself.", outcomes: fight(2) }], { bgm: "apexPredatorBgm", scene: { hold: 1.5, auto: true },
                play: [[0, 'bear', 'sfx', 'bearCry', 0.8], [0, 'bear', 'shake', 0.6], [0, 'bear', 'mark', 'anger'], [0.6, 'bear', 'run', 'hero'], [0.8, 'hero', 'hop'], [1.1, 'camera', 'jolt']] }),
        backed_off: stage("",
            [{ text: "Leave it be.", outcomes: end() }], { scene: { hold: 3.2, auto: true },
                play: [[0, 'hero', 'back', [-3, 0]], [0, 'party', 'back', [-4, 1]], [1.6, 'bear', 'mark', '...'], [2.4, 'bear', 'look', 'away']] }),
        driven_off: stage("",
            [{ text: "Let it go.", outcomes: end([{ type: "DESTROY_OBJECT" }]) }], { scene: { hold: 4.6, auto: true },
                play: [[0, 'hero', 'walk', [1, 0]], [0.3, 'hero', 'shake', 0.8], [0.3, 'hero', 'mark', 'anger'], [0.3, 'camera', 'jolt'], [1.4, 'bear', 'hop'], [1.4, 'bear', 'mark', '!'], [2.2, 'bear', 'look', 'away'], [2.6, 'bear', 'walk', 'off']] })
    }
};
