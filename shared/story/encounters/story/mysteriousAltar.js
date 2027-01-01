/* The Mysterious Altar (object MYSTERIOUS_ALTAR, interaction { type: 'ENCOUNTER', id: 'mysterious_altar' }).

   Art: assets/icons/encounters/story/mysterious_altar.png registered as `encounter_mysterious_altar`, a 4 x 4 grid of 128 px cells (see encounter_mysterious_altar_template.png):
     (0,0) approach       (1,0) at_the_altar   (2,0) bones_stir     (3,0) smoke_cloud
     (0,1) blue_glow      (1,1) green_glow     (2,1) red_glow       (3,1) darius_rises

   A step of the main quest and nothing else: the altar can only be walked up to while the quest for Darius is on (InteriorFactory.altarQuest puts
   MYSTERIOUS_ALTAR_QUEST in the cave the hooded man marked); at any other time it is a thing to look at (MYSTERIOUS_ALTAR). The skeletons lying
   about it are on the map from the start (SKELETON_REMAINS_*).

   Flow:  approach -> darius_rises, one way or another:
     [Fallen Meteorite] approach with it: Darius the Groveler wakes at once (the meteorite is spent). He fights with the stone's light in him:
               blessed, his magic strengthened (STONE_BUFFS).
     [The hooded man has the stone] the player gave it to him (stone_to_stranger): Darius wakes the same, but never feels the light
               (no darius_sees, no darius_pause): he turns on you (darius_turns), and fights without the buffs.
   darius_rises .. darius_wrath: Darius speaking to you (the king's adviser, given a fallen star to keep until the king came back; he lost it,
   his soldiers search for it still, and he waits; then he sees the glow of the star you carry and takes it for the king's sign), a silent pause
   as he understands, then envy and the boss fight. He kneels in the middle of the altar's front, between it and you; he is never off his knees
   (his sheet: tools/art/sceneFigures.py). No music while he talks, only the altar's drone kept low; his music starts on the
   pause, with his back still to you, and carries on through his turn into the fight.
   The fight leaves the altar standing (lose it, and it waits for you: awakened). Beating him uncovers the catacombs: the altar gives way to the
   hidden staircase down (CATACOMBS_STAIRS; actTwo.js). */
import { toStage } from '../stageKit.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
/* The altar once the meteorite has been offered at it: it looks the same, and opens on Darius every time until he is beaten (a lost fight costs no
   second stone). Kept in the world's changes, so it is saved and every player of a shared world sees it. */
const AWAKENED_ALTAR = "MYSTERIOUS_ALTAR_AWAKENED";
/* The stone, kept: Darius has felt its light and takes it for his king's sign, and he fights blessed and with his magic strengthened (STONE_BUFFS).
   Given to the hooded man instead (milestone stone_to_stranger, story/encounters/story/hoodedStranger.js waiting_shackled8_3): he never feels it
   (no darius_sees, no pause), he only turns on you, and fights as he is. */
export const STONE_BUFFS = [{ id: "blessed", duration: 5 }, { id: "enlightened", duration: 5 }, { id: "attuned", duration: 5 }];
const WITH_STRANGER = "stone_with_stranger";   // (a context flag: this scene began without the stone)
const fight = (enemyStatuses) => [{
    weight: 100,
    results: [
        // facing Darius before finding the hooded man beside the altar: the search for him is over all the same (it starts shackled8, so the kill counts)
        { type: "COMPLETE_QUEST", payload: { questId: "shackled_altar", force: true } },
        // Winning plays the encounter that starts act 2 (story/encounters/story/actTwo.js) before the party is back on the map
        { type: "START_BATTLE", payload: { tableId: "darius_boss", afterVictory: { encounterId: "act_two" }, bgm: "dariusEncounterBgm", ...(enemyStatuses ? { enemyStatuses } : {}) } }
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
        darius: { sprite: "dariusSprite", frame: { w: 96, h: 96, feetPad: 14 }, at: { before: "altar", by: 1 }, out: true, facing: "UP" }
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
                { text: "Face Darius.", conditions: [{ type: "lacks_milestone", id: "darius_slain" }, HUMANOID], outcomes: toStage("darius_rises") },
                {
                    // (a save from before the altar gave way by itself)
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
                    text: "[Glowing Meteorite] Approach with the meteorite.",
                    // Walking up with it is what wakes Darius the Groveler (he feels the light at his back). The meteorite is his to take: it is spent
                    // here, and his scene begins.
                    conditions: [
                        { type: "has_item", itemId: "grave_meteorite", qty: 1 },
                        HUMANOID
                    ],
                    outcomes: [
                        {
                            weight: 100,
                            results: [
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
                    // no stone at all (the story no longer has the player find one): he wakes to empty hands as well
                    text: "Approach the altar.",
                    conditions: [{ type: "lacks_item", itemId: "grave_meteorite", qty: 1 }, { type: "lacks_milestone", id: "stone_to_stranger" }, HUMANOID],
                    outcomes: [{ weight: 100, results: [
                        { type: "SET_CONTEXT_FLAG", payload: { flagId: WITH_STRANGER } },
                        { type: "ADVANCE_STAGE", payload: { stageId: "darius_rises" } }
                    ] }]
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

        // ---- Darius the Groveler: a conversation, then the fight. Each line of his is a stage, and each reply of yours is the text of the button you press. ----
        // Written quietly: a man who has waited a very long time for a king who never came, who sees the meteorite in the stranger's hands and takes it for the king's
        // favour. Nothing in it is shown, only said. The altar's drone fades out for the talking and comes back when he turns on you.
        // Darius the Groveler: he speaks to you, the way a boss speaks to the player in a dark fantasy game. He talks with his back to you, kneeling at the
        // altar, and only turns around on the last stage, right before the fight (where he stands: he never walks up to the player, whose party is in the way). No narration but that turn: every stage is his own words, and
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
            play: [[0, "hero", "walk", { before: "altar", by: 3 }], [0.4, "altar", "glow", "120, 170, 255", 60], [1.6, "darius", "show", { before: "altar", by: 1 }], [2.2, "hero", "look", "darius"], [2.2, "hero", "mark", "!"]],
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
            play: [[0.3, "darius", "look", "hero"], [0.5, "darius", "mark", "anger"], ["+0", "darius", "sfx", "dariusCry", 0.9]],   // the recording builds with rage, then turns cold on "mine" (tools/voice/voices.json)
            decisions: [
                {
                    text: "Draw your weapon.",
                    conditions: [HUMANOID],
                    // the altar stays through the fight (lose, and it still waits for you); A Dark Truth, after a win, uncovers the stair down
                    outcomes: fight(STONE_BUFFS)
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
            play: [[0.3, "darius", "look", "hero"], [0.5, "darius", "mark", "anger"]],   // he snaps: the giggle breaks into a scream
            decisions: [
                {
                    text: "Draw your weapon.",
                    conditions: [HUMANOID],
                    outcomes: fight()
                }
            ]
        },
    }
};
