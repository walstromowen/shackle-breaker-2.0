/* A Frozen Warrior on Watch (FROSTBITTEN_WARRIOR_PATROL in mapObjectDefinitions.js): one of the Frostbitten Warriors who hold the Panzerian war
   outposts (structures.js PANZERIAN_OUTPOST), walking the yard or the wall-walk in his horned plate, his hammer at his side. He sees 5 tiles ahead,
   in a half circle the way he faces (`sight`), like the frozen trappers and the legionaries.

     unseen      walked up to from behind (he has not seen you): his back. Assassinate him [DEX], distract him [INT], steal from him [DEX], switch
                 who goes first, or walk away. A failed roll and he turns on you.
     slain       a quiet kill, through the gap at the back of his helm: search the body.
     distracted  he stamps off after the noise, round the tents, and is gone.
     robbed      the pouch at his belt is yours; he walks on.
     caught / turned   the fight.
   frostbitten_warrior_spots_you: seen first, there is only the fight.

   Like every patrol, one that is killed or sent off comes back when a new act begins (world/patrols.js). The narrator only (voiceLines.js).
   Its pictures for now are the Skirmish's (encounter_skirmish: the clash, the Panzerians holding the field, the fallen). */
import { siegeStages, siegeSpotted, siegeOpening } from './outpostGarrison.js';
const TITLE = "A Frozen Warrior on Watch";
const BACK = { col: 0, row: 0 };
const FRONT = { col: 2, row: 0 };
const SLAIN = { col: 3, row: 0 };
const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
const BGM = "snowyMountainsBattleBgm";
const toStage = (stageId) => [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const fight = () => [{ weight: 100, results: [
    { type: "DESTROY_OBJECT" },
    { type: "START_BATTLE", payload: { enemies: [{ id: "FROSTBITTEN_WARRIOR" }], bgm: BGM } }
] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: BACK, text, decisions, ...extra });
// one of the garrison of the outpost under siege ("Storm the Outpost": encounters/outpostGarrison.js): fought to the death, no sending him off
const SIEGE = {
    title: TITLE, enemyId: "FROSTBITTEN_WARRIOR", bgm: BGM, images: { back: BACK, front: FRONT, slain: SLAIN },
    unseen: "Horns are sounding all over the outpost. This warrior has not turned yet: he stands with his back to you, hammer in both fists, watching the smoke over the gate.",
    assassinate: "[DEX] Assassinate him: a blade through the gap at the back of his helm.", threshold: 15,
    slain: "The blade finds the gap. He stands a moment longer, then goes down like a felled tree, and the snow takes the sound.",
    turned: "He hears you. He turns, far quicker than a man in that much iron should, and the hammer comes up.",
    currency: 15, lootTableId: "frostbitten_warrior_drops"
};

export const outpostSentry = {
    id: "frostbitten_warrior_patrol",
    title: TITLE,
    imageSheet: "encounter_skirmish",
    initialStage: siegeOpening("siege_unseen", "unseen"),
    stages: {
        ...siegeStages(SIEGE),
        unseen: stage("A Panzerian warrior walks his round ahead of you, his back turned. Frost has crusted his horned plate white, and his hammer hangs from one fist as if it weighed nothing. His breath does not steam. He has not heard you.",
            [
                {
                    text: "[DEX] Assassinate him: a blade through the gap at the back of his helm.",
                    corruption: 2,   // a cruel act
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 15,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("slain"),
                    failureOutcomes: toStage("turned")
                },
                {
                    text: "[INT] Distract him: kick a brazier's coals across the snow.",
                    type: "skill_check",
                    attribute: "intelligence",
                    threshold: 13,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("distracted"),
                    failureOutcomes: toStage("turned")
                },
                {
                    text: "[DEX] Steal from him: lift the pouch from his belt.",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 15,
                    conditions: [HUMANOID],
                    successOutcomes: toStage("robbed"),
                    failureOutcomes: toStage("caught")
                },
                { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] },
                { text: "Walk away.", outcomes: end() }
            ], { bgm: "aDisturbingSightBgm" }),
        slain: stage("The blade finds the gap. He stands a moment longer, as if he has not noticed, then goes down like a felled tree, and the snow takes the sound.",
            [{
                text: "Search the body.",
                outcomes: end([
                    { type: "RECORD_KILL", payload: { enemyId: "FROSTBITTEN_WARRIOR", amount: 1 } },
                    { type: "MODIFY_CURRENCY", payload: { amount: 15 } },
                    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 1 } },
                    { type: "DESTROY_OBJECT" }
                ])
            }], { image: SLAIN, tone: "blood", effect: "blood", sfx: "quickStabSfx" }),
        distracted: stage("The coals hiss and spit across the snow. His helm turns to the sound, slowly, and he stamps off round the tents after it, hammer first.",
            [{ text: "Go on your way.", outcomes: end([{ type: "DESTROY_OBJECT" }]) }]),
        robbed: stage("The pouch comes away in your hand. He walks on, plate grinding, and never looks round.",
            [{
                text: "Count your take.",
                outcomes: end([
                    { type: "MODIFY_CURRENCY", payload: { amount: 25 } },
                    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 1 } },
                    { type: "DESTROY_OBJECT" }
                ])
            }]),
        caught: stage("A gauntlet like a vice closes on your wrist. He turns, unhurried, and the dark slit of his helm looks down at you.",
            [{ text: "Tear free and fight.", outcomes: fight() }], { image: FRONT, tone: "blood", effect: "jolt", bgm: BGM }),
        turned: stage("The snow crunches under your foot. He turns, far quicker than a man in that much iron should, and the hammer comes up.",
            [{ text: "Fight.", outcomes: fight() }], { image: FRONT, tone: "blood", effect: "jolt", bgm: BGM })
    }
};

/* A warrior who sees you coming (FROSTBITTEN_WARRIOR_PATROL from the front or the sides, in his 5 tiles of sight): nothing left but the fight. */
export const outpostSentrySpotsYou = {
    id: "frostbitten_warrior_spots_you",
    title: TITLE,
    imageSheet: "encounter_skirmish",
    initialStage: siegeOpening("siege_spotted", "spotted"),
    stages: {
        siege_spotted: siegeSpotted(SIEGE, "The warrior sees you across the yard. He does not shout, or wait for the others: he comes straight for you, hammer high. There is nowhere to go but through him."),
        spotted: {
            displayText: "Seen",
            image: FRONT,
            bgm: BGM,
            text: "The warrior stops. His horned helm turns your way, and he lifts his hammer in both hands. Intruders in the outpost.",
            decisions: [{ text: "Draw your weapon.", outcomes: fight() }]
        }
    }
};
