/* Every shot at the deer takes an arrow (has_arrow: in the shooter's ammo slot or the bag), spent hit or miss (SPEND_ARROW). */
import { toStage, backAway } from './stageKit.js';

export const wildHunt = {
  id: "wild_hunt",
  title: "Wild Hunt",
  imageSheet: "encounter_wild_hunt",
  initialStage: "discovery",
  // it is acted out on the map, where it happens (story/staging/staging.js)
  cast: {
    deer: { met: true, grazes: true },
    stag: { sprite: "grimStagSprite", at: [6, 3], out: true, frame: { w: 64, h: 64, feetPad: 1 } },
    nightmare: { sprite: "poachersNightmareSprite", at: [6, 0], out: true, frame: { w: 96, h: 96, feetPad: 11 } }
  },
  stages: {
    discovery: {
      displayText: "The Woods",
      image: { col: 0, row: 0 },
      text: "You spot a lone deer grazing peacefully at the edge of the woods. It hasn't noticed you yet.",
      scene: { hold: 1 },
      play: [[0, "camera", "on", "all"], [0, "deer", "look", "away"], [0.4, "deer", "mark", "..."]],
      decisions: [
        {
          text: "[DEX] Track the deer quietly.",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 0,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_track1" }],
          successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "deep_woods" } }] }],
          failureOutcomes: [
            { weight: 60, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_track1" } }, { type: "ADVANCE_STAGE", payload: { stageId: "lost_trail" } }] },
            { weight: 40, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_track1" } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_stag" } }] }
          ]
        },
        {
          text: "[DEX] Shoot the deer immediately. (1 arrow)",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 10,
          conditions: [
            { type: "context_flag_not_set", flagId: "failed_wildhunt_shoot1" }, { type: "has_arrow" },
            { type: "has_tag", tag: "HUMANOID" }
          ],
          successOutcomes: [{ weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "ADVANCE_STAGE", payload: { stageId: "successful_hunt" } }] }],
          failureOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_shoot1" } }, { type: "ADVANCE_STAGE", payload: { stageId: "missed_shot" } }] }
          ]
        },
        {
          text: "Switch party member.",
          type: "switch_character",
          conditions: [{ type: "has_other_party_members" }]
        },
        {
          text: "Back away, and leave the deer be.",
          outcomes: toStage("back_away")
        }
      ]
    },
    back_away: backAway({ col: 0, row: 0 }, "The Woods"),
    deep_woods: {
      displayText: "The Deep Woods",
      image: { col: 0, row: 1 },
      text: "The canopy thickens, casting long shadows. You maintain pursuit, but the deer is behaving slightly erratically, pausing often to nervously check its surroundings.",
      scene: { hold: 3.6 },
      play: [[0, "deer", "walk", [9, 2]], [0.5, "hero", "walk", [5, 1]], [0.7, "party", "walk", [4, 0]], [2.6, "deer", "mark", "?"], [2.8, "deer", "look", "hero"], [3.4, "deer", "look", "away"]],
      decisions: [
        {
          text: "[ATT] Keep tracking the nervous deer.",
          type: "skill_check",
          attribute: "attunement",
          threshold: 14,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_track2" }],
          successOutcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "ominous_woods" } }] }],
          failureOutcomes: [
            { weight: 60, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_track2" } }, { type: "ADVANCE_STAGE", payload: { stageId: "lost_trail" } }] },
            { weight: 40, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_track2" } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_stag" } }] }
          ]
        },
        {
          text: "[DEX] Take aim and shoot here. (1 arrow)",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 13,
          conditions: [
            { type: "context_flag_not_set", flagId: "failed_wildhunt_shoot2" }, { type: "has_arrow" },
            { type: "has_tag", tag: "HUMANOID" }
          ],
          successOutcomes: [{ weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "ADVANCE_STAGE", payload: { stageId: "successful_hunt" } }] }],
          failureOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_shoot2" } }, { type: "ADVANCE_STAGE", payload: { stageId: "missed_shot" } }] }
          ]
        }
      ]
    },
    "ominous_woods": {
      displayText: "The Ominous Woods",
      tone: "cold",
      ambience: "none",
      ambienceFade: 3.0,
      image: { col: 0, row: 2 },
      text: "The environment abruptly shifts. The woods here are dead silent—no birds, no insects. The deer finally stops in a fog-choked clearing, completely motionless.",
      scene: { hold: 3.2 },
      play: [[0, "screen", "dark", 3, 0.45], [0, "deer", "walk", ["deer", 5, -1]], [0.5, "hero", "walk", ["hero", 4, -1]], [0.7, "party", "walk", ["hero", 3, 0]], [2.6, "deer", "mark", "..."]],
      decisions: [
        {
          text: "[DEX] Creep silently into the clearing.",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 18,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_creep" }],
          successOutcomes: [
            { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_anomaly" } }] }
          ],
          failureOutcomes: [
            { weight: 60, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_creep" } }, { type: "ADVANCE_STAGE", payload: { stageId: "lost_trail" } }] },
            { weight: 40, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_creep" } }, { type: "ADVANCE_STAGE", payload: { stageId: "startled_stag" } }] }
          ]
        },
        {
          text: "[DEX] Ignore the dread and take the shot. (1 arrow)",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 14,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_shoot3" }, { type: "has_arrow" },{ type: "has_tag", tag: "HUMANOID" }],
          successOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "ADVANCE_STAGE", payload: { stageId: "successful_hunt" } }] }
          ],
          failureOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_shoot3" } }, { type: "ADVANCE_STAGE", payload: { stageId: "missed_shot" } }] }
          ]
        }
      ]
    },
    "the_anomaly": {
      displayText: "An Unnatural Stillness",
      tone: "cold",
      image: { col: 1, row: 2 },
      text: "You track the deer to the center of the clearing. However, something is deeply wrong. The deer is frozen in place, trembling violently. It isn't grazing; it's staring wide-eyed into the pitch-black tree line, paralyzed by fear.",
      scene: { hold: 2.4 },
      play: [[0, "hero", "walk", ["deer", -2, 0]], [0.3, "deer", "sfx", "heartbeat", 0.8], [0.4, "deer", "look", "away"], [0.6, "deer", "shake", 3], [1.4, "deer", "mark", "!"]],
      decisions: [
        {
          text: "[ATT] Hold perfectly still in the shadows.",
          type: "skill_check",
          attribute: "attunement",
          threshold: 14,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_hide" }],
          successOutcomes: [
            { weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "boss_revealed" } }] }
          ],
          failureOutcomes: [
            { weight: 100, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_hide" } }, { type: "ADVANCE_STAGE", payload: { stageId: "boss_surprised" } }] }
          ]
        },
        {
          text: "[DEX] Shoot the deer and run. (1 arrow)",
          type: "skill_check",
          attribute: "dexterity",
          threshold: 12,
          conditions: [{ type: "context_flag_not_set", flagId: "failed_wildhunt_shootrun" }, { type: "has_arrow" }, { type: "has_tag", tag: "HUMANOID" }],
          successOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "ADVANCE_STAGE", payload: { stageId: "successful_hunt" } }] }
          ],
          failureOutcomes: [
            { weight: 100, results: [{ type: "SPEND_ARROW" }, { type: "SET_CONTEXT_FLAG", payload: { flagId: "failed_wildhunt_shootrun" } }, { type: "ADVANCE_STAGE", payload: { stageId: "missed_shot" } }] }
          ]
        }
      ]
    },
    "boss_revealed": {
      displayText: "The True Predator",
      tone: "blood",
      image: { sheet: "poachersNightmarePortrait", col: 0, row: 0, size: 192 },
      bgm: "poachersNightmareBgm",
      text: "",
      scene: { hold: 3, auto: true },
      play: [[0, "hero", "back", ["hero", -1, 0]], [0.6, "camera", "on", "deer"], [1, "nightmare", "drop", "deer"], [1.3, "deer", "fall"], [1.3, "nightmare", "sfx", "poachersNightmareCry", 1], [1.4, "nightmare", "shake", 0.8], [2.4, "nightmare", "look", "deer"]],
      decisions: [
          {
              text: "Continue.",
              outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "boss_revealed_2" } }] }]
          }
      ]
    },

    boss_revealed_2: {
      displayText: "The True Predator",
      tone: "blood",
      image: { sheet: "poachersNightmarePortrait", col: 0, row: 0, size: 192 },
      bgm: "poachersNightmareBgm",
      background: "poachersNightmareBg",
      text: "",
      scene: { hold: 2.4, auto: true },
      play: [[0, "nightmare", "mark", "?"], [0.8, "nightmare", "look", "hero"], [0.9, "nightmare", "mark", "!"], [1.1, "hero", "mark", "!"], [1.5, "nightmare", "run", "hero"]],
      decisions: [
        {
          text: "Charge the monstrosity!",
          outcomes: [
            {
              weight: 100,
              results: [
                { type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["POACHERS_NIGHTMARE"], bgm: "poachersNightmareBgm", background: "poachersNightmareBg" } }
              ]
            }
          ]
        }
      ]
    },
    "boss_surprised": {
      displayText: "The Trap is Sprung",
      tone: "blood",
      image: { sheet: "poachersNightmarePortrait", col: 0, row: 0, size: 192 },
      text: "",
      scene: { hold: 2.6, auto: true },
      play: [[0, "hero", "sfx", "twigSnap", 1], [0, "camera", "jolt"], [0.3, "deer", "mark", "!"], [0.4, "deer", "run", ["deer", 4, 0]], [1, "nightmare", "drop", ["deer", 1, 0]], [1.3, "deer", "fall"], [1.4, "nightmare", "look", "deer"], [1.4, "nightmare", "shake", 0.7]],
      decisions: [
          {
              text: "Continue.",
              outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "boss_surprised_3" } }] }]
          }
      ]
    },

    boss_surprised_3: {
      displayText: "The Trap is Sprung",
      tone: "blood",
      image: { sheet: "poachersNightmarePortrait", col: 0, row: 0, size: 192 },
      text: "",
      scene: { hold: 2, auto: true },
      play: [[0, "nightmare", "look", "hero"], [0.1, "nightmare", "mark", "!"], [0.2, "nightmare", "sfx", "poachersNightmareCry", 1], [0.2, "camera", "jolt"], [1, "nightmare", "run", "hero"]],
      decisions: [
        {
          text: "Draw your weapon!",
          outcomes: [
            {
              weight: 100,
              results: [
                { type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["POACHERS_NIGHTMARE"], bgm: "poachersNightmareBgm", background: "poachersNightmareBg" } }
              ]
            }
          ]
        }
      ]
    },
    "successful_hunt": {
      displayText: "A Clean Kill",
      tone: "gold",
      image: { col: 2, row: 3 },
      text: "",
      scene: { hold: 3, auto: true },
      play: [[0.1, "hero", "look", "deer"], [0.3, "hero", "shoot", "deer"], [0.5, "deer", "sfx", "arrowHit", 1], [0.6, "deer", "fall"], [1.6, "hero", "run", "deer"], [1.6, "screen", "light", 1]],
      decisions: [
        {
          text: "Collect the valuable materials.",
          outcomes: [
            {
              weight: 100,
              results: [
                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "wild_hunt_deer", rolls: 1 } },   // a large haul of leather
                { type: "DESTROY_OBJECT" },   // the deer on the map (DEER) is gone
                { type: "END_ENCOUNTER", payload: null }
              ]
            }
          ]
        }
      ]
    },
    "missed_shot": {
      displayText: "A Wide Miss",
      image: { col: 1, row: 3 },
      text: "",
      scene: { hold: 3, auto: true },
      play: [[0.1, "hero", "look", "deer"], [0.3, "hero", "shoot", ["deer", 3, 2]], [0.6, "deer", "mark", "!"], [0.8, "deer", "sfx", "hoofbeats", 1], [0.8, "deer", "run", "off"], [1.4, "hero", "mark", "..."], [1.6, "screen", "light", 1]],
      decisions: [
        {
          text: "Curse your luck and move on.",
          outcomes: [
            { weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "END_ENCOUNTER", payload: null }] }
          ]
        }
      ]
    },
    "startled_stag": {
      displayText: "The Wrong Prey",
      tone: "blood",
      image: { sheet: "grimStagPortrait", col: 0, row: 0 },
      bgm: "plainsBattleBgm",
      text: "",
      scene: { hold: 4, auto: true },
      play: [[0, "hero", "sfx", "twigSnap", 1], [0.3, "deer", "mark", "!"], [0.4, "deer", "run", "off"], [1.2, "stag", "come", ["hero", 6, 3], ["hero", 3, 1]], [1.4, "hero", "mark", "!"], [2.4, "stag", "look", "hero"], [2.4, "stag", "shake", 0.7], [2.4, "stag", "sfx", "grimStagCry", 1], [3.2, "stag", "run", "hero"]],
      decisions: [
        {
          text: "Brace for the sudden fight!",
          outcomes: [
            {
              weight: 100,
              results: [
                { type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { enemies: ["GRIM_STAG"] } }
              ]
            }
          ]
        }
      ]
    },
    "lost_trail": {
      displayText: "Trail Goes Cold",
      image: { col: 1, row: 3 },
      text: "",
      scene: { hold: 3.8, auto: true },
      play: [[0, "deer", "run", "off"], [0.4, "hero", "walk", ["hero", 3, 0]], [2, "hero", "look", "UP"], [2.4, "hero", "look", "DOWN"], [2.5, "hero", "mark", "?"], [2.6, "screen", "light", 1]],
      decisions: [
        {
          text: "Return to the path.",
          outcomes: [
            { weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "END_ENCOUNTER", payload: null }] }
          ]
        }
      ]
    }
  }
};
