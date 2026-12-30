/* A STRANGE OBELISK
   Three ways to study it (decipher the glyphs, dig round its base, examine its surface), each ending in a success or a failure stage. Whatever the
   approach, the party member comes away changed: the success stages hand out a trait (mostly good ones), the failure stages a trait (mostly bad ones),
   and every implemented trait has a chance to turn up in both. The weights are in one place (GOOD_TRAITS / BAD_TRAITS and the two weights below).

   A fourth option, offered only to a party member who has at least one trait, strips every trait (good and bad) and spends the obelisk. It needs the
   has_any_trait condition and REMOVE_TRAIT { all: true } in encounterLogic.js.

   Images (encounter_obelisk sheet, 128 x 128 cells): (0,0) the obelisk, (1,0) any success, (2,0) any failure. */

import { TRAIT_DEFINITIONS } from '../../abilities/traitDefinitions.js';
import { SCAR_TRAITS } from '../../abilities/abilityTraits.js';

/* every trait in traitDefinitions.js that is fully implemented. 'ghostly' is left out until its ability (become_ethereal) exists in abilityDefinitions.js,
   and 'unstable' because it is the Fulgurite Construct's own. */
const BAD_TRAITS = SCAR_TRAITS;
const GOOD_TRAITS = Object.keys(TRAIT_DEFINITIONS).filter((id) => id !== 'ghostly' && id !== 'unstable' && !BAD_TRAITS.includes(id));

const COMMON = 10;       // weight of each trait the stage favours (good traits after a success, bad traits after a failure)
const RARE = 1;          // weight of each of the others: a small chance of the unexpected

/* one outcome: the party member gains `traitId` and the obelisk is spent. In a party of players a bad trait marks everyone who was there
   (party: 'all'); a good one is only the toucher's. */
const gain = (traitId, weight) => ({
  weight,
  results: [
    { type: "ADD_TRAIT", payload: { traitId, target: "active_character", ...(BAD_TRAITS.includes(traitId) ? { party: "all" } : {}) } },
    { type: "DESTROY_OBJECT" },
    { type: "END_ENCOUNTER", payload: null }
  ]
});
const successTraits = () => [...GOOD_TRAITS.map((t) => gain(t, COMMON)), ...BAD_TRAITS.map((t) => gain(t, RARE))];
const failureTraits = () => [...BAD_TRAITS.map((t) => gain(t, COMMON)), ...GOOD_TRAITS.map((t) => gain(t, RARE))];

/* a skill-check approach: on a failure the flag stops that approach from being tried again at this obelisk */
const approach = ({ text, attribute, flag, success, failure }) => ({
  text,
  type: "skill_check",
  attribute,
  threshold: 14,
  conditions: [
    { type: "context_flag_not_set", flagId: flag },
    { type: "has_tag", tag: "HUMANOID" }
  ],
  successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: success } }] }],
  failureOutcomes: [{
    weight: 100,
    results: [
      { type: "SET_CONTEXT_FLAG", payload: { flagId: flag } },
      { type: "ADVANCE_STAGE", payload: { stageId: failure } }
    ]
  }]
});

export const strangeObelisk = {
  id: "strange_obelisk",
  title: "A Strange Obelisk",
  imageSheet: "encounter_strange_obelisk",
  initialStage: "discovery",
  // Cues: tone / ambience here apply to every stage; a stage sets its own tone, effect, sfx and ambience (see story/encounters/story/prologue.js)
  tone: "arcane",
  ambience: "obeliskHum",
  // it is acted out on the map, where it happens (story/staging/staging.js)
  cast: { stone: { met: true } },
  stages: {
    discovery: {
      displayText: "A Monolith in the Mist",
      image: { col: 0, row: 0 },
      text: "Your party discovers a towering obelisk of smooth, black stone. Strange geometries are carved into its surface, and they seem to shift when not directly observed.",
      scene: { hold: 1.8, auto: true },
      play: [[0, "party", "look", "stone"], [0.5, "stone", "sfx", "glyphChime", 0.8], [0.5, "stone", "glow", "120, 150, 255", 2]],
      decisions: [
          {
              text: "Continue.",
              outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "discovery_2" } }] }]
          }
      ]
    },

    discovery_2: {
      displayText: "A Monolith in the Mist",
      image: { col: 0, row: 0 },
      text: "Its base is half buried, and fine seams run across the stone.",
      scene: { hold: 0.3 },
      play: [[0, "hero", "look", "stone"]],
      decisions: [
        approach({
          text: "[INT] Decipher the shifting glyphs.",
          attribute: "intelligence",
          flag: "failed_obelisk_int",
          success: "decipher_success",
          failure: "decipher_fail"
        }),
        approach({
          text: "[STR] Excavate the earth around its base.",
          attribute: "strength",
          flag: "failed_obelisk_str",
          success: "excavate_success",
          failure: "excavate_fail"
        }),
        approach({
          text: "[DEX] Examine its surface and seams.",
          attribute: "dexterity",
          flag: "failed_obelisk_dex",
          success: "examine_success",
          failure: "examine_fail"
        }),
        {
          text: "Lay a hand on the stone and let it unwrite you.",
          conditions: [{ type: "has_any_trait" }],
          outcomes: [
            { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "unmaking" } }] }
          ]
        },
        {
          text: "Switch party member.",
          type: "switch_character",
          conditions: [{ type: "has_other_party_members" }]
        },
        {
          text: "Leave the obelisk alone.",
          outcomes: [
            { weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }
          ]
        }
      ]
    },

    // ---------- unmaking: removes every trait ----------
    unmaking: {
      displayText: "The Unwriting",
      tone: "blood",
      image: { col: 0, row: 0 },
      text: "The glyphs crawl toward your hand and the stone grows warm. Whatever you have become, for better or worse, it will be unwritten. Every trait, the good with the bad. The stone will not be used twice.",
      scene: { hold: 0.6 },
      play: [[0, "hero", "walk", "stone"], [0.5, "stone", "sfx", "glowSwell", 0.9], [0.5, "stone", "glow", "220, 60, 60", 3]],
      decisions: [
        {
          text: "Let it take everything.",
          outcomes: [
            {
              weight: 100,
              results: [
                { type: "REMOVE_TRAIT", payload: { all: true, target: "active_character" } },
                { type: "DESTROY_OBJECT" },
                { type: "END_ENCOUNTER", payload: null }
              ]
            }
          ]
        },
        {
          text: "Pull your hand away.",
          outcomes: [
            { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "discovery_2" } }] }
          ]
        }
      ]
    },

    // ---------- decipher ----------
    decipher_success: {
      displayText: "Cosmic Truths",
      image: { col: 1, row: 0 },
      text: "The shifting lines suddenly make perfect sense. They recount the early days of the Altus Kingdom, and the knowledge settles into your mind and changes who you are.",
      scene: { hold: 0.8 },
      play: [[0, "hero", "walk", "stone"], [0.5, "stone", "sfx", "glyphChime", 0.9], [0.5, "stone", "glow", "110, 160, 255", 3]],
      decisions: [
        {
          text: "Take what the stone has taught you.",
          conditions: [{ type: "has_tag", tag: "HUMANOID" }],
          outcomes: successTraits()
        }
      ]
    },
    decipher_fail: {
      displayText: "A Fractured Mind",
      tone: "blood",
      image: { col: 2, row: 0 },
      text: "",
      scene: { hold: 3.4, auto: true },
      play: [[0, "hero", "walk", "stone"], [0.5, "stone", "sfx", "shockSfx", 0.9], [0.5, "stone", "glow", "220, 60, 60", 3], [0.6, "camera", "jolt"], [0.6, "hero", "shake", 1], [1.2, "hero", "back", [-1, 0]], [1.4, "hero", "kneel"], [2.6, "hero", "rise"]],
      decisions: [
        {
          text: "Stumble away from the stone.",
          outcomes: failureTraits()
        }
      ]
    },

    // ---------- excavate ----------
    excavate_success: {
      displayText: "Buried Foundations",
      tone: "gold",
      image: { col: 1, row: 0 },
      text: "Beneath the soil, the obelisk's foundation is carved with row upon row of tools, scenes and figures. Working them free, you learn of a strange people group, in a world backward your own.",
      scene: { hold: 1.4 },
      play: [[0, "hero", "walk", "stone"], [0.4, "stone", "sfx", "stoneGrind", 0.9], [0.4, "hero", "shake", 1.4], [1.8, "stone", "glow", "110, 160, 255", 3]],
      decisions: [
        {
          text: "Take what the stone has taught you.",
          conditions: [{ type: "has_tag", tag: "HUMANOID" }],
          outcomes: successTraits()
        }
      ]
    },
    excavate_fail: {
      displayText: "A Costly Dig",
      tone: "blood",
      image: { col: 2, row: 0 },
      text: "",
      scene: { hold: 3.6, auto: true },
      play: [[0, "hero", "walk", "stone"], [0.4, "stone", "sfx", "stoneGrind", 1], [0.4, "hero", "shake", 1.2], [1.4, "camera", "jolt"], [1.5, "hero", "back", [-1, 0]], [1.7, "hero", "kneel"], [2.9, "hero", "rise"]],
      decisions: [
        {
          text: "Give up the dig.",
          outcomes: failureTraits()
        }
      ]
    },

    // ---------- examine ----------
    examine_success: {
      displayText: "A Hidden Seam",
      image: { col: 1, row: 0 },
      text: "",
      scene: { hold: 3, auto: true },
      play: [[0, "hero", "walk", "stone"], [0.6, "stone", "sfx", "stoneGrind", 0.5], [1.2, "stone", "sfx", "glyphChime", 1], [1.2, "stone", "glow", "110, 160, 255", 2.4], [1.2, "hero", "glow", "110, 160, 255", 2.4]],
      decisions: [
        {
          text: "Take what the stone has taught you.",
          conditions: [{ type: "has_tag", tag: "HUMANOID" }],
          outcomes: successTraits()
        }
      ]
    },
    examine_fail: {
      displayText: "The Stone Bites Back",
      tone: "blood",
      image: { col: 2, row: 0 },
      text: "",
      scene: { hold: 2.6, auto: true },
      play: [[0, "hero", "walk", "stone"], [0.6, "stone", "sfx", "lockClick", 1], [0.6, "camera", "jolt"], [0.6, "hero", "shake", 1], [1.2, "hero", "back", [-1, 0]]],
      decisions: [
        {
          text: "Pull away from the stone.",
          outcomes: failureTraits()
        }
      ]
    }
  }
};
