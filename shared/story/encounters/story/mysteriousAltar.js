/* The Mysterious Altar (object MYSTERIOUS_ALTAR, interaction { type: 'ENCOUNTER', id: 'mysterious_altar' }).

   Art: assets/icons/encounters/story/mysterious_altar.png registered as `encounter_mysterious_altar`, a 4 x 4 grid of 128 px cells (see encounter_mysterious_altar_template.png):
     (0,0) approach       (1,0) at_the_altar   (2,0) bones_stir     (3,0) smoke_cloud
     (0,1) blue_glow      (1,1) green_glow     (2,1) red_glow       (3,1) darius_rises

   Flow:  approach     -> [VIG] walk up to the altar (a miss: the bones stir, or a cloud of smoke drains stamina and insight)
          at_the_altar -> [INT] examine the skull: blue glow (full restore) / green glow (loot) on a success, red glow (skeleton fight) on a failure
   (approach)  [Fallen Meteorite] approach with it: no roll, and Darius the Groveler wakes at once (the meteorite is spent). Offered while the party carries one.
               He fights with the stone's light in him: blessed, his magic strengthened (STONE_BUFFS).
   (approach)  [The hooded man has the stone] the player gave it to him (stone_to_stranger): Darius wakes the same, but never feels the light
               (no darius_sees, no darius_pause): he turns on you (darius_turns), and fights without the buffs.
                          darius_rises .. darius_wrath: Darius speaking to you (the king's adviser, given a fallen star to keep until the king came back; he lost it,
                          his soldiers search for it still, and he waits; then he sees the glow of the star you carry and takes it for the king's sign), a silent pause
                          as he understands, then envy and the boss fight. No music while he talks, only the altar's drone kept low; his music starts on the
                          pause, with his back still to you, and carries on through his turn into the fight.
   Every find or ambush is announced on its own stage first and the effect is handed out on the button after it. A fight that starts from the
   approach leaves the altar standing (it can be tried again); anything that spends the skull or the meteorite (touching the skull: any of the three
   lights, or Darius) uncovers the catacombs: the altar gives way to the hidden staircase down (CATACOMBS_STAIRS), so there is a catacomb under every altar. */
import { toStage } from '../stageKit.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
/* The altar once the meteorite has been offered at it: it looks the same, and opens on Darius every time until he is beaten (a lost fight costs no
   second stone). Kept in the world's changes, so it is saved and every player of a shared world sees it. */
const AWAKENED_ALTAR = "MYSTERIOUS_ALTAR_AWAKENED";
/* The altar is spent: it gives way to the stair down into the catacombs beneath it. */
const UNCOVER_CATACOMBS = { type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } };
/* The stone, kept: Darius has felt its light and takes it for his king's sign, and he fights blessed and with his magic strengthened (STONE_BUFFS).
   Given to the hooded man instead (milestone stone_to_stranger, story/encounters/story/hoodedStranger.js waiting_shackled8_3): he never feels it
   (no darius_sees, no pause), he only turns on you, and fights as he is. */
export const STONE_BUFFS = [{ id: "blessed", duration: 5 }, { id: "enlightened", duration: 5 }, { id: "attuned", duration: 5 }];
const WITH_STRANGER = "stone_with_stranger";   // (a context flag: this scene began without the stone)
const fight = (tableId, spend, afterVictory, bgm, enemyStatuses) => [{
    weight: 100,
    results: [
        // facing Darius before finding the hooded man beside the altar: the search for him is over all the same (it starts shackled8, so the kill counts)
        ...(tableId === 'darius_boss' ? [{ type: "COMPLETE_QUEST", payload: { questId: "shackled_altar", force: true } }] : []),
        { type: "START_BATTLE", payload: { tableId, ...(afterVictory ? { afterVictory } : {}), ...(bgm ? { bgm } : {}), ...(enemyStatuses ? { enemyStatuses } : {}) } },
        ...(spend ? [UNCOVER_CATACOMBS] : [])
    ]
}];

export const mysteriousAltar = {
    id: "mysterious_altar",
    title: "Mysterious Altar",
    imageSheet: "encounter_mysterious_altar",
    // an altar the meteorite has been offered at (MYSTERIOUS_ALTAR_AWAKENED) waits for Darius: it opens on facing him, no stone needed again
    initialStage: (context) => (context && context.objectId === AWAKENED_ALTAR ? "awakened" : "approach"),
    // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
    tone: "arcane",
    ambience: "altarDrone",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        altar: { met: true },
        bones1: { sprite: "skeletonSprite", at: ["altar", -1, -2], dead: true },
        bones2: { sprite: "skeletonSprite", at: ["altar", -2, 2], dead: true },
        bones3: { sprite: "skeletonSprite", at: ["altar", 0, 3], dead: true },
        darius: { sprite: "dariusSprite", at: ["altar", -1, 0], out: true, facing: "UP" }
    },
    stages: {
        // the altar the meteorite was offered at: Darius is still there, and the stone is already his
        awakened: {
            displayText: "The Waiting Altar",
            image: { col: 0, row: 0 },
            text: "The altar of dark stone waits where you left it. Your meteorite rests in the hollow beneath the skull, still glowing. Somewhere in the dark, Darius is kneeling.",
            scene: { hold: 0.8 },
            play: [[0, "party", "look", "altar"], [0.3, "altar", "glow", "120, 170, 255", 60]],
            decisions: [
                { text: "Face Darius.", conditions: [HUMANOID], outcomes: toStage("darius_rises") },
                {
                    text: "[The Groveler is dead] Search behind the altar.",
                    conditions: [{ type: "has_milestone", id: "darius_slain" }, HUMANOID],
                    outcomes: toStage("hidden_stair")
                },
                { text: "Leave the altar alone.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }
            ]
        },
        approach: {
            displayText: "A Mysterious Altar",
            image: { col: 0, row: 0 },
            text: "Your party comes upon a mysterious altar of dark stone. Bones lie scattered across the ground around it, and an ominous chill fills the air.",
            scene: { hold: 1 },
            play: [[0, "party", "look", "altar"], [0.4, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "[VIG] Approach the altar.",
                    type: "skill_check",
                    attribute: "vigor",
                    threshold: 12,
                    conditions: [
                        { type: "context_flag_not_set", flagId: "altar_approached" },
                        HUMANOID
                    ],
                    successOutcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "altar_approached" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "at_the_altar" } }
                            ]
                        }
                    ],
                    failureOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "bones_stir" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "smoke_cloud" } }] }
                    ]
                },
                {
                    text: "[Glowing Meteorite] Approach with the meteorite.",
                    // Offered whenever the party carries one: the bones and the smoke leave whoever carries it alone, and walking up with it is what wakes
                    // Darius the Groveler (he feels the light at his back). The meteorite is his to take: it is spent here, and his scene begins.
                    conditions: [
                        { type: "has_item", itemId: "grave_meteorite", qty: 1 },
                        HUMANOID
                    ],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "altar_approached" } },
                                { type: "REMOVE_ITEM", payload: { itemId: "grave_meteorite", qty: 1 } },
                                { type: "REPLACE_OBJECT", payload: { objectId: AWAKENED_ALTAR } },   // the stone is spent here, once: the altar remembers it
                                { type: "ADVANCE_STAGE", payload: { stageId: "darius_rises" } }
                            ]
                        }
                    ]
                },
                {
                    // the stone given to the hooded man (he waits beside this altar): nothing in your hands, and Darius wakes all the same
                    text: "[The hooded man has the stone] Approach the altar.",
                    conditions: [{ type: "has_milestone", id: "stone_to_stranger" }, { type: "lacks_milestone", id: "darius_slain" }, HUMANOID],
                    outcomes: [{ weight: 100, results: [
                        { type: "SET_CONTEXT_FLAG", payload: { flagId: WITH_STRANGER } },
                        { type: "ADVANCE_STAGE", payload: { stageId: "darius_rises" } }
                    ] }]
                },
                {
                    // once Darius the Groveler is beaten (act 2), every altar hides the same thing: a stair down into the catacombs
                    text: "[The Groveler is dead] Search behind the altar.",
                    conditions: [{ type: "has_milestone", id: "darius_slain" }, HUMANOID],
                    outcomes: toStage("hidden_stair")
                },
                {
                    text: "Step up to the altar again.",
                    conditions: [
                        { type: "context_flag_set", flagId: "altar_approached" },
                        HUMANOID
                    ],
                    outcomes: toStage("at_the_altar")
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave the altar alone.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        hidden_stair: {
            displayText: "A Hidden Stair",
            tone: "cold",
            image: { col: 1, row: 0 },
            text: "Under the altar, worn steps lead down into the dark. Cold air rises from below, and it smells of old bones.",
            scene: { hold: 3 },
            play: [[0, "hero", "walk", "altar"], [0.8, "altar", "sfx", "stoneGrind", 1], [0.8, "altar", "shake", 1.2], [1.9, "altar", "become", "CATACOMBS_STAIRS"], [2, "hero", "mark", "!"], [2.4, "hero", "sfx", "whispers", 0.5]],
            decisions: [
                {
                    text: "Leave the way open.",
                    outcomes: [{ weight: 100, results: [{ type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } }, { type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        },

        bones_stir: {
            displayText: "The Bones Stir",
            tone: "blood",
            ambience: "none",
            ambienceFade: 0.4,
            bgm: "plainsBattleBgm",   // danger: the biome's battle music (the cave's in a cave) starts here and carries on into the fight
            image: { col: 2, row: 0 },
            text: "",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "walk", ["altar", -2, 0]], [0.6, "bones1", "sfx", "bonesRattle", 1], [0.8, "bones1", "rise"], [0.8, "bones2", "rise"], [0.8, "bones3", "rise"], [1, "hero", "mark", "!"], [1, "camera", "jolt"], [1.2, "bones1", "run", "hero"], [1.2, "bones2", "run", "hero"], [1.3, "bones3", "run", "hero"]],
            decisions: [
                {
                    text: "Draw your weapons!",
                    conditions: [HUMANOID],
                    outcomes: fight("altar_skeletons", false)
                }
            ]
        },
        smoke_cloud: {
            displayText: "A Choking Cloud",
            tone: "cold",
            effect: "poison",
            image: { col: 3, row: 0 },
            text: "",
            scene: { hold: 3.8, auto: true },
            play: [[0, "hero", "walk", ["altar", -2, 0]], [0.8, "altar", "sfx", "smokeSfx", 1], [0.8, "altar", "glow", "200, 205, 215", 3], [1.4, "hero", "shake", 1.4], [1.4, "party", "shake", 1.4], [1.6, "hero", "kneel"], [2.8, "hero", "rise"]],
            decisions: [
                {
                    text: "Stagger the rest of the way to the altar.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_VITALS", payload: { stamina: -25, insight: -25, isPercentageOfCurrent: true, damageType: "true", party: "all" } },   // the smoke reaches the whole party
                                { type: "SET_CONTEXT_FLAG", payload: { flagId: "altar_approached" } },
                                { type: "ADVANCE_STAGE", payload: { stageId: "at_the_altar" } }
                            ]
                        }
                    ]
                }
            ]
        },

        at_the_altar: {
            displayText: "At the Altar",
            sfx: "whispers",
            sfxVolume: 0.6,
            image: { col: 1, row: 0 },
            text: "You walk up to the altar and see a skull resting high above the bones on the ground. The skull almost feels as if it were placed there on purpose.",
            scene: { hold: 1.6 },
            play: [[0, "hero", "walk", ["altar", -1, 0]], [0.8, "altar", "glow", "170, 200, 255", 60]],
            decisions: [
                {
                    text: "[INT] Examine the skull.",
                    type: "skill_check",
                    attribute: "intelligence",
                    threshold: 15,
                    conditions: [HUMANOID],
                    successOutcomes: [
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "blue_glow" } }] },
                        { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "green_glow" } }] }
                    ],
                    failureOutcomes: toStage("red_glow")
                },
                {
                    text: "Back up.",
                    outcomes: toStage("approach")
                }
            ]
        },

        blue_glow: {
            displayText: "A Blue Light",
            tone: "frost",
            effect: "glow_blue",
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 3.2, auto: true },
            play: [[0, "altar", "glow", "90, 150, 255", 4], [0.2, "altar", "sfx", "glowSwell", 1], [0.8, "camera", "jolt"], [1.2, "hero", "glow", "90, 150, 255", 3], [1.2, "party", "glow", "90, 150, 255", 3], [1.6, "party", "hop"], [1.6, "hero", "hop"]],
            decisions: [
                {
                    text: "Feel the strength return.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "MODIFY_VITALS", payload: { hp: 9999, stamina: 9999, insight: 9999, damageType: "true", party: "all" } },   // the light fills the whole area
                                UNCOVER_CATACOMBS,   // the skull is gone: the stair down into the catacombs is uncovered
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        green_glow: {
            displayText: "A Green Light",
            tone: "cold",
            effect: "glow_green",
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "altar", "glow", "90, 230, 120", 4], [0.2, "altar", "sfx", "glowSwell", 1], [1.4, "hero", "sfx", "gemChime", 1], [1.4, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Gather what the altar offers.",
                    outcomes: [
                        {
                            weight: 100,
                            results: [
                                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls: 2 } },
                                UNCOVER_CATACOMBS,   // the skull is gone: the stair down into the catacombs is uncovered
                                { type: "END_ENCOUNTER", payload: null }
                            ]
                        }
                    ]
                }
            ]
        },
        red_glow: {
            displayText: "A Red Light",
            tone: "blood",
            effect: "glow_red",
            ambience: "none",
            ambienceFade: 1.0,
            bgm: "plainsBattleBgm",   // as in bones_stir: the battle music begins as the skeletons rise
            image: { col: 2, row: 1 },
            text: "",
            scene: { hold: 3.8, auto: true },
            play: [[0, "altar", "glow", "230, 50, 40", 4], [0.2, "altar", "sfx", "glowSwell", 1], [1, "bones1", "sfx", "bonesRattle", 1], [1, "bones1", "rise"], [1, "bones2", "rise"], [1, "bones3", "rise"], [1.2, "hero", "mark", "!"], [1.2, "hero", "back", [0, 0]], [1.6, "bones1", "run", "hero"], [1.6, "bones2", "run", "hero"], [1.7, "bones3", "run", "hero"]],
            decisions: [
                {
                    text: "Ready your weapons!",
                    conditions: [HUMANOID],
                    outcomes: fight("altar_skeletons", true)
                }
            ]
        },

        // ---- Darius the Groveler: a conversation, then the fight. Each line of his is a stage, and each reply of yours is the text of the button you press. ----
        // Written quietly: a man who has waited a very long time for a king who never came, who sees the meteorite in the stranger's hands and takes it for the king's
        // favour. Nothing in it is shown, only said. The altar's drone fades out for the talking and comes back when he turns on you.
        // Darius the Groveler: he speaks to you, the way a boss speaks to the player in a dark fantasy game. He talks with his back to you, kneeling at the
        // altar, and only turns around on the last stage, right before the fight. No narration but that turn: every stage is his own words, and
        // the screen effects carry what he does. The player never answers ("Continue."). While he talks there is no music at all, only the altar's drone,
        // kept low; his track starts the moment he turns on you, and the fight plays the same track, so it carries on unbroken into the battle.
        darius_rises: {
            displayText: "A Voice in the Dark",
            tone: "arcane",
            effect: "glow_blue",   // (silent: no whoosh with the light)
            bgm: "none",
            ambience: "altarDrone",
            ambienceVolume: 0.35,
            ambienceFade: 1.5,
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // Darius bowed over the altar, as you find him
            text: "\"Footsteps... after so long. Is it you, my king? Have you come back so soon?! Heh.\"",
            play: [[0, "darius", "kneel"], [0, "hero", "walk", ["altar", -3, 0]], [0.4, "altar", "glow", "120, 170, 255", 60], [0.8, "darius", "show"], [1.4, "hero", "look", "darius"], [1.4, "hero", "mark", "!"]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_rises_2") }]
        },
        darius_rises_2: {
            displayText: "A Voice in the Dark",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, bowed over the altar
            text: "\"No. No, you are not him. Forgive an old man. Hm-hm.\"",
            play: [[0.2, "darius", "shake", 0.5]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_speaks") }]
        },
        darius_speaks: {
            displayText: "Darius the Groveler",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, bowed over the altar
            text: "\"He told me, keep the stone safe, Darius, and I shall return for it. So I kept it, every winter, every long dark... or I did. Heh... heh... heh.\"",
            play: [["+0.1", "darius", "shake", 0.7]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_speaks_2") }]
        },
        darius_speaks_2: {
            displayText: "Darius the Groveler",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, bowed over the altar
            text: "\"It was no fault of my own, you see. But perhaps... you have seen it? For it is a matter of great importance. Heh heh.\"",
            decisions: [{ text: "Continue.", outcomes: toStage("darius_late") }]
        },
        darius_late: {
            displayText: "Darius the Groveler",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, bowed over the altar
            text: "\"You think he is not coming. I can hear it in your silence. And if anyone is found to have kept the stone from me, well... they shall be punished most severely. Heh... heh. Heh heh.\"",
            decisions: [
                { text: "Continue.", conditions: [{ type: "context_flag_not_set", flagId: WITH_STRANGER }], outcomes: toStage("darius_sees") },
                // the stone is with the hooded man: no light at his back; he only turns on you
                { text: "Continue.", conditions: [{ type: "context_flag_set", flagId: WITH_STRANGER }], outcomes: toStage("darius_turns") }
            ]
        },
        darius_sees: {
            displayText: "Darius the Groveler",
            effect: "jolt",
            sfx: "heartbeat",
            bgm: "none",
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, bowed over the altar
            text: "\"That light at my back... I can feel it. His sign, at last.\" \"But he gave it to you. A stranger in chains. Hah.\"",
            play: [[0, "hero", "glow", "255, 170, 90", 5], [0.1, "darius", "mark", "!"]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_pause") }]
        },
        // He has understood: the light was given to you, not to him. He says nothing. This is where his music starts, still with his back to you.
        darius_pause: {
            displayText: "Darius the Groveler",
            tone: "blood",
            ambience: "none",
            ambienceFade: 1.2,
            bgm: "dariusEncounterBgm",   // his track: from here, through the turn, on into the fight (the same track carries on, it does not restart)
            image: { sheet: "encounter_darius_approach", col: 0, row: 0 },   // his back to you, still bowed over the altar
            text: "[Deep breathing]",
            play: [[0, "camera", "on", "darius"], [0.4, "darius", "shake", 1.6]],
            decisions: [{ text: "Continue.", outcomes: toStage("darius_wrath") }]
        },
        darius_wrath: {
            displayText: "Darius the Groveler",
            tone: "blood",
            effect: "shake",
            sfx: "cinematicBoom",
            ambience: "none",
            bgm: "dariusEncounterBgm",   // his track, already playing since the pause, carries on into the fight
            image: { sheet: "encounter_darius_kneeling", col: 0, row: 0 },   // he turns: his face, his eyes, for the first time
            text: "\"No... No, that is not possible! That stone is rightfully... mine!\"",
            play: [[0, "darius", "rise"], [0.7, "darius", "look", "hero"], [0.7, "darius", "mark", "anger"], ["+0", "darius", "run", "hero"], ["+0", "darius", "sfx", "dariusCry", 0.9]],   // the recording builds with rage, then turns cold on "mine" (tools/voice/voices.json)
            decisions: [
                {
                    text: "Draw your weapon.",
                    conditions: [HUMANOID],
                    // Winning plays the encounter that starts act 2 (story/encounters/story/actTwo.js) before the party is back on the map
                    // the altar stays through the fight (lose, and it still waits for you); A Dark Truth, after a win, uncovers the stair down
                    outcomes: fight("darius_boss", false, { encounterId: "act_two" }, "dariusEncounterBgm", STONE_BUFFS)
                }
            ]
        },
        // the stone with the hooded man: he never feels its light, never understands; he turns on you, and his music starts with the turn
        darius_turns: {
            displayText: "Darius the Groveler",
            tone: "blood",
            effect: "shake",
            sfx: "cinematicBoom",
            ambience: "none",
            ambienceFade: 1.2,
            bgm: "dariusEncounterBgm",
            image: { sheet: "encounter_darius_kneeling", col: 0, row: 0 },
            text: "\"Empty hands! Years on my knees, and they send me a beggar in chains! Heh... heh-heh... HAH! Then you will kneel beside me!\"",
            play: [[0, "darius", "rise"], [0.7, "darius", "look", "hero"], [0.7, "darius", "mark", "anger"], ["+0", "darius", "run", "hero"]],   // he snaps: the giggle breaks into a scream
            decisions: [
                {
                    text: "Draw your weapon.",
                    conditions: [HUMANOID],
                    outcomes: fight("darius_boss", false, { encounterId: "act_two" }, "dariusEncounterBgm")
                }
            ]
        },
    }
};
