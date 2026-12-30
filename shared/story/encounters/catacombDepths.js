/* The catacombs' deeper rooms (placed by the CatacombGenerator, see world/catacombPuzzle.js):

     catacomb_vault_door     VAULT_DOOR: the locked door of a side room of chests and crates. A small iron key opens it (spent on the lock). As it opens
                             the warding rune over the lock flares: most often it only gutters out, but one time in three the vault's two guards rise
                             from their niches and must be fought (the door is open either way).
     infernus_sentinel       INFERNUS_SENTINEL: the boss of the catacombs, a living statue of a cosmic knight that guards the doorway down to Infernus,
                             the ancient kingdom under Altus (docs/story.md). It stands in the dark round hall before the main chamber, in front of the
                             lever that raises the last gate. Coming within 3 cells wakes it (triggerRadius): the statue comes to life and the only answer is to draw your weapon.
     infernus_sentinel_fallen   after the Sentinel's fight is won (afterVictory): it breaks apart and is gone from the map, so the lever can be pulled.

   Art: assets/icons/encounters/catacomb_depths.png registered as `encounter_catacomb_depths`, a 4 x 4 grid of 128 px cells:
     (0,0) the locked door  (1,0) the vault open  (2,0) the Sentinel in the dark  (3,0) the Sentinel broken, the lever behind
     (0,1) the vault's two guards rise */
import { toStage, END } from './stageKit.js';

const OPEN_DOOR = { type: "REPLACE_OBJECT", payload: { objectId: "VAULT_DOOR_OPEN" } };
const SENTINEL_FIGHT = { type: "START_BATTLE", payload: { tableId: "infernus_sentinel_boss", afterVictory: { encounterId: "infernus_sentinel_fallen" }, bgm: "choirOfTheDeadBgm" } };   // the same track as the stage, so it never stops

export const catacombVaultDoor = {
    id: "catacomb_vault_door",
    title: "The Vault",
    imageSheet: "encounter_catacomb_depths",
    initialStage: "locked",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        door: { met: true },
        left: { sprite: "skeletonSprite", at: ["door", -1, -2], out: true },
        right: { sprite: "skeletonSprite", at: ["door", -1, 2], out: true }
    },
    stages: {
        locked: {
            displayText: "A Locked Door",
            image: { col: 0, row: 0 },
            sfx: "lockClick",
            sfxVolume: 0.5,
            text: "A door of black oak bound in iron closes the passage. A padlock hangs from its hasp, small but stout, and above it a warding rune glows a faint, cold blue. Whatever the dead kept in there, they meant to keep it.",
            scene: { hold: 1 },
            play: [[0.3, "door", "glow", "120, 190, 255"], [0.6, "hero", "mark", "..."]],
            decisions: [
                {
                    text: "[Small Iron Key] Unlock the door.",
                    conditions: [
                        { type: "has_item", itemId: "small_iron_key", qty: 1 },
                        { type: "has_tag", tag: "HUMANOID" }
                    ],
                    outcomes: [
                        { weight: 2, results: [{ type: "REMOVE_ITEM", payload: { itemId: "small_iron_key", qty: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "rune_fades" } }] },
                        { weight: 1, results: [{ type: "REMOVE_ITEM", payload: { itemId: "small_iron_key", qty: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "guards_wake" } }] }
                    ]
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                },
                {
                    text: "Leave the door shut.",
                    outcomes: [{ weight: 100, results: [END] }]
                }
            ]
        },
        rune_fades: {
            displayText: "The Vault",
            tone: "gold",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "sfx", "lockClick", 0.8], [0.3, "door", "glow", "170, 220, 255", 1], [1.2, "door", "become", "VAULT_DOOR_OPEN"], [1.2, "door", "sfx", "chestCreak", 0.8], [1.8, "hero", "mark", "!"]],
            decisions: [{ text: "Step inside.", outcomes: [{ weight: 100, results: [OPEN_DOOR, END] }] }]
        },
        guards_wake: {
            displayText: "The Guards Wake",
            tone: "blood",
            image: { col: 0, row: 1 },
            bgm: "caveBattleBgm",
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "door", "glow", "255, 110, 90"], [0.5, "door", "become", "VAULT_DOOR_OPEN"], [0.5, "door", "sfx", "chestCreak", 0.8], [0.9, "left", "show"], [1, "right", "show"], [1, "left", "sfx", "bonesRattle", 0.9], [1.2, "hero", "mark", "!"], [1.6, "left", "walk", "hero"], [1.7, "right", "walk", "hero"]],
            decisions: [{
                text: "Draw your weapon.",
                outcomes: [{ weight: 100, results: [OPEN_DOOR, { type: "START_BATTLE", payload: { tableId: "vault_guardians" } }] }]
            }]
        }
    }
};

export const infernusSentinel = {
    id: "infernus_sentinel",
    title: "Infernus Sentinel",
    imageSheet: "encounter_catacomb_depths",
    initialStage: "wakes",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { statue: { met: true } },
    stages: {
        // walking up to the statue wakes it (triggerRadius): one stage, one choice, then the fight
        wakes: {
            displayText: "The Statue Wakes",
            image: { col: 2, row: 0 },
            bgm: "choirOfTheDeadBgm",   // Choir of the Dead: starts as the statue wakes and carries on into the fight
            sfx: "rockThud",
            effect: "shake",
            text: "\"Again the light. Again the fall.\"",
            scene: { hold: 2.4 },
            play: [[0.3, "camera", "on", "statue"], [0.6, "statue", "shake", 1], [1.4, "statue", "look", "hero"], [1.6, "statue", "walk", "hero"], [1.6, "camera", "jolt"], [2, "hero", "back", [-1, 0]], ["+0.3", "statue", "hop"]],
            decisions: [
                {
                    text: "Draw your weapon.",
                    outcomes: [{ weight: 100, results: [SENTINEL_FIGHT] }]
                }
            ]
        }
    }
};

export const infernusSentinelFallen = {
    id: "infernus_sentinel_fallen",
    title: "Infernus Sentinel",
    imageSheet: "encounter_catacomb_depths",
    initialStage: "fallen",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { statue: { find: ["INFERNUS_SENTINEL"], sprite: "infernusSentinelSprite", at: [2, 0] } },
    stages: {
        fallen: {
            displayText: "The Last Watch",
            image: { col: 3, row: 0 },
            bgm: "none",
            sfx: "rockThud",
            effect: "shake",
            text: "\"Below, they remember.\"",
            scene: { hold: 2.2 },
            play: [[0, "statue", "shake", 1.2], [1.2, "statue", "sink", 40, 0.8], [1.3, "statue", "sfx", "rockThud", 1], [1.3, "camera", "jolt"], ["+0.4", "statue", "gone"]],
            decisions: [{ text: "Leave the rubble to the dark.", outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, END] }] }]
        }
    }
};
