/* The Peculiar Scarecrow (map object PECULIAR_SCARECROW, interaction { type: 'ENCOUNTER', id: 'peculiar_scarecrow', triggerRadius: 5 }).
   It used to be the long "Midnight Harvest" draft; it is now one short roll.

   The object is two tiles tall and only stands in abandoned villages, on the verge north of an east-west road, looking south. Stepping onto any of the 5 tiles
   straight beneath its base (its line of sight) starts this encounter (see OverworldController.checkEncounterZones), once per visit: it fires when you step into
   the line and again only after you have left it.

   Art: assets/icons/encounters/peculiar_scarecrow.png registered as `encounter_peculiar_scarecrow`, a 4 x 4 grid of 128 px cells (see encounter_peculiar_scarecrow_template.png):
     (0,0) the scarecrow         (1,0) the scarecrow stirs (its eyes blaze)

   Flow:  discovery -> [DEX 12] back away from it
                         success -> back_away: you are back on the tile you came from, nothing happens
                         failure -> it_stirs: one to three Hollow Harvesters (the `scarecrow_harvesters` table) climb off the post and attack
   Backing away leaves the scarecrow where it stands (it fires again when you step back into its line of sight): the way on is round it. Once it has stirred and started a fight,
   it is gone: the stage that starts the battle removes the object (DESTROY_OBJECT) first, so it is not standing there when you win. */
import { toStage, backAway } from './stageKit.js';

export const peculiarScarecrow = {
    id: "peculiar_scarecrow",
    title: "Peculiar Scarecrow",
    imageSheet: "encounter_peculiar_scarecrow",
    initialStage: "discovery",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        post: { met: true },
        him: { sprite: "hollowHarvesterSprite", at: ["post", -1, 0], out: true },
        other1: { sprite: "hollowHarvesterSprite", at: ["post", 1, -2], out: true, dead: true },
        other2: { sprite: "hollowHarvesterSprite", at: ["post", 1, 2], out: true, dead: true }
    },
    stages: {
        discovery: {
            displayText: "A Peculiar Scarecrow",
            image: { col: 0, row: 0 },
            text: "A scarecrow stands on a post beside the path, its hat pulled low over a sackcloth face. No crows perch on it.",
            play: [[0, "camera", "on", "post"], [0.8, "hero", "mark", "?"], ["+0.2", "post", "sfx", "twigSnap", 0.2], ["+0.3", "party", "look", "post"]],
            decisions: [
                {
                    text: "[DEX] Back away from the scarecrow.",
                    type: "skill_check",
                    attribute: "dexterity",
                    threshold: 12,
                    successOutcomes: toStage("back_away"),
                    failureOutcomes: toStage("it_stirs")
                },
                {
                    text: "Switch party member.",
                    type: "switch_character",
                    conditions: [{ type: "has_other_party_members" }]
                }
            ]
        },

        back_away: backAway({ col: 0, row: 0 }, "A Peculiar Scarecrow", [[0, "camera", "on", "post"], [0.9, "post", "sfx", "twigSnap", 0.3], [1, "hero", "mark", "..."]]),

        it_stirs: {
            displayText: "It Stirs",
            tone: "blood",
            image: { col: 1, row: 0 },
            bgm: "plainsBattleBgm",
            text: "",
            scene: { hold: 4, auto: true },
            play: [[0, "hero", "back", "from"], [0.3, "hero", "sfx", "twigSnap", 1], [0.5, "hero", "mark", "!"], [0.9, "post", "become", "SCARECROW_POST"], [0.9, "him", "drop", ["post", -1, 0]], [0.9, "him", "sfx", "hollowHarvesterCry", 1], [1.4, "him", "look", "hero"], [1.6, "other1", "show"], [1.7, "other2", "show"], [1.9, "other1", "rise"], [2.1, "other2", "rise"], [3.1, "him", "run", "hero"], [3.3, "other1", "run", "hero"], [3.3, "other2", "run", "hero"]],
            decisions: [
                {
                    text: "Ready your weapons!",
                    outcomes: [{ weight: 100, results: [{ type: "DESTROY_OBJECT" }, { type: "START_BATTLE", payload: { tableId: "scarecrow_harvesters" } }] }]
                }
            ]
        },
    }
};
