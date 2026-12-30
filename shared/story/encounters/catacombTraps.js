/* The catacombs' traps (map objects TRAP_ARROW, TRAP_PIT, TRAP_AXES, placed in the halls by the CatacombGenerator). All three look the same: a raised stone
   pressure plate with a few slight cracks, so which one it is is only found out by stepping on it. Each is a walk-in encounter: stepping onto it springs it. One saving throw decides how it goes (Dexterity to dodge the arrows, Vigor for the pit and the blades); on a failure the one who rolled takes damage (a share of their max HP, of a real
   damage type, so armour takes the edge off it). Either way the trap is spent afterwards (REPLACE_OBJECT with its sprung look) and never fires again.
   A trap springs on whoever stepped on it: there is no time to send someone else (no "Switch party member").

     arrow_trap      [DEX 12]  a pressure plate; arrows from the walls          fail: 40% of max HP, pierce
     pit_trap        [VIG 13]  the floor drops into a pit of stakes            fail: 50% of max HP, pierce, and half an hour to climb out
     swinging_axes   [VIG 14]  blades swing down from the ceiling              fail: 60% of max HP, slash

   Art: assets/icons/encounters/catacomb_traps.png registered as `encounter_catacomb_traps`, a 4 x 4 grid of 128 px cells:
     (tools/art/encounterCutouts.py: the things themselves, no corridor round them)
     (0,0) the plate the arrows come from  (1,0) (2,0) the arrows
     (3,0) (0,1) (1,1) the pit trap's stakes
     (2,1) the blades drop  (3,1) dashed through
     (0,2) the blade strikes */
import { toStage } from './stageKit.js';

const spend = (objectId, extra = []) => [{ weight: 100, results: [...extra, { type: "REPLACE_OBJECT", payload: { objectId } }, { type: "END_ENCOUNTER", payload: null }] }];

export const arrowTrap = {
    id: "arrow_trap",
    title: "Arrow Trap",
    imageSheet: "encounter_catacomb_traps",
    initialStage: "click",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        west: { here: true, at: ["hero", 0, -5] },
        east: { here: true, at: ["hero", 0, 5] }
    },
    stages: {
        click: {
            displayText: "A Pressure Plate",
            image: { col: 0, row: 0 },
            sfx: "rockThud",
            text: "A stone plate sinks under your foot with a dry click. Dark holes stare out of the walls on either side.",
            scene: { hold: 0.6 },
            play: [[0, "hero", "sfx", "stoneGrind", 0.6], [0.2, "hero", "mark", "!"], [0.4, "hero", "look", "DOWN"]],
            decisions: [
                {
                    text: "[DEX] Throw yourself flat!",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    successOutcomes: toStage("dodged"),
                    failureOutcomes: toStage("struck")
                }
            ]
        },
        dodged: {
            displayText: "Arrows Overhead",
            image: { col: 1, row: 0 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "fall"], [0.3, "west", "shoot", "east"], [0.5, "east", "shoot", "west"], [0.8, "hero", "sfx", "rockThud", 0.4], [1.8, "hero", "rise"]],
            decisions: [{ text: "Get up and move on.", outcomes: spend("TRAP_ARROW_SPRUNG") }]
        },
        struck: {
            displayText: "Struck",
            tone: "blood",
            image: { col: 2, row: 0 },
            text: "",
            scene: { hold: 2.2, auto: true },
            play: [[0, "west", "shoot", "hero"], [0.15, "east", "shoot", "hero"], [0.5, "hero", "sfx", "arrowHit", 1], [0.5, "camera", "jolt"], [0.5, "hero", "shake", 0.6], [0.8, "hero", "kneel"]],
            decisions: [{
                text: "Pull the arrows out and press on.",
                outcomes: spend("TRAP_ARROW_SPRUNG", [{ type: "MODIFY_VITALS", payload: { hp: -40, isPercentageOfMax: true, damageType: "pierce" } }])
            }]
        }
    }
};

export const pitTrap = {
    id: "pit_trap",
    title: "Pit Trap",
    imageSheet: "encounter_catacomb_traps",
    initialStage: "give_way",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        edge: { here: true, at: [1, 0] }
    },
    stages: {
        give_way: {
            displayText: "The Floor Gives Way",
            image: { col: 3, row: 0 },
            effect: "shake",
            sfx: "rockThud",
            text: "A stone plate sinks under your foot, and the floor around it tilts and drops away. Below, sharpened stakes wait in the dark.",
            scene: { hold: 0.6 },
            play: [[0, "camera", "jolt"], [0.1, "hero", "sink", 16, 0.4], [0.2, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "[VIG] Catch the edge!",
                    type: "skill_check",
                    attribute: "vigor",
                    threshold: 13,
                    successOutcomes: toStage("caught"),
                    failureOutcomes: toStage("fell")
                }
            ]
        },
        caught: {
            displayText: "Hanging On",
            image: { col: 0, row: 1 },
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "shake", 1], [1.1, "hero", "sink", 0, 0.6], [1.6, "hero", "walk", "edge"], [2.2, "hero", "sfx", "restSfx", 0.4]],
            decisions: [{ text: "Climb out and step around it.", outcomes: spend("TRAP_PIT_SPRUNG") }]
        },
        fell: {
            displayText: "Onto the Stakes",
            tone: "blood",
            image: { col: 1, row: 1 },
            text: "",
            scene: { hold: 3.6, auto: true },
            play: [[0, "hero", "sink", 60, 0.35], [0.4, "hero", "sfx", "bodyDrop", 1], [0.4, "camera", "jolt"], [0.8, "party", "mark", "!"], [1, "screen", "dark", 0.6, 0.85], [2, "hero", "sink", 0, 0.1], [2.2, "screen", "light", 0.6], [2.3, "hero", "kneel"]],
            decisions: [{
                text: "Drag yourself out.",
                outcomes: spend("TRAP_PIT_SPRUNG", [
                    { type: "MODIFY_VITALS", payload: { hp: -50, isPercentageOfMax: true, damageType: "pierce" } },
                    { type: "ADVANCE_TIME", payload: { minutes: 30 } }
                ])
            }]
        }
    }
};

export const swingingAxes = {
    id: "swinging_axes",
    title: "Swinging Axes",
    imageSheet: "encounter_catacomb_traps",
    initialStage: "blades",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        blade1: { picture: { sheet: "sceneBlade", col: 0, row: 0, size: 96 }, at: [2, 0], out: true },
        blade2: { picture: { sheet: "sceneBlade", col: 0, row: 0, size: 96 }, at: [4, 0], out: true }
    },
    stages: {
        blades: {
            displayText: "Swinging Blades",
            image: { col: 2, row: 1 },
            effect: "shake",
            text: "A stone plate sinks under your foot. Chains grind overhead, and great blades drop from slots in the ceiling to swing across the hall, one after another.",
            scene: { hold: 1.2 },
            play: [[0, "hero", "sfx", "chainSnap", 0.8], [0.1, "blade1", "drop", [2, 0]], [0.5, "blade2", "drop", [4, 0]], [0.5, "camera", "jolt"], [0.6, "hero", "mark", "!"], [0.8, "blade1", "shake", 6], [0.8, "blade2", "shake", 6]],
            decisions: [
                {
                    text: "[VIG] Dash between the blades!",
                    type: "skill_check",
                    attribute: "vigor",
                    threshold: 14,
                    successOutcomes: toStage("through"),
                    failureOutcomes: toStage("cut")
                }
            ]
        },
        through: {
            displayText: "Through",
            image: { col: 3, row: 1 },
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "blade1", "shake", 2], [0, "hero", "run", [6, 0]], [0.4, "hero", "sfx", "gustSfx", 0.5], [1.2, "blade2", "sfx", "rockThud", 0.9], [1.2, "camera", "jolt"], [1.8, "hero", "look", "blade2"]],
            decisions: [{ text: "Move on.", outcomes: spend("TRAP_AXES_SPRUNG") }]
        },
        cut: {
            displayText: "Cut",
            tone: "blood",
            image: { col: 0, row: 2 },
            text: "",
            scene: { hold: 2.2, auto: true },
            play: [[0, "blade1", "shake", 1], [0, "hero", "run", [2, 1]], [0.4, "hero", "sfx", "slashSfx", 1], [0.4, "camera", "jolt"], [0.5, "hero", "kneel"], [0.5, "hero", "shake", 0.6]],
            decisions: [{
                text: "Get up, holding the wound.",
                outcomes: spend("TRAP_AXES_SPRUNG", [{ type: "MODIFY_VITALS", payload: { hp: -60, isPercentageOfMax: true, damageType: "slash" } }])
            }]
        }
    }
};
