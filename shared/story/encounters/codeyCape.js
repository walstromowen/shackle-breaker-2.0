/* "Tracks in the Sand": the end of the trail (quest codey_cape, story/encounters/story/hoodedStranger.js).
 *
 * WorldManager.noticeCodeyTracks lays boot prints from the desert fort's gate to the nearest sand cave; InteriorFactory puts
 * the CODEY_CAPE_SCRAP object in that cave. Walking onto it plays this: the player takes the torn cloth back to the hooded man. */
const IMG = { col: 0, row: 0 };

export const codeyCape = {
    id: "codey_cape",
    title: "Tracks in the Sand",
    imageSheet: "encounter_codey_cape",
    initialStage: "found",
    tone: "blood",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { cape: { met: true } },
    stages: {
        found: {
            displayText: "Tracks in the Sand",
            image: IMG,
            text: "The tracks end here. Half-buried in the sand lies part of a black cape, torn away and stiff with dried blood. There is no one else.",
            scene: { hold: 1.8 },
            play: [[0.3, "hero", "walk", "cape"], [0.8, "hero", "look", "cape"], [1.2, "hero", "mark", "!"]],
            decisions: [
                {
                    text: "Take it.",
                    outcomes: [{ weight: 100, results: [
                        { type: "GIVE_ITEM", payload: { itemId: "codey_cape_scrap", qty: 1 } },
                        { type: "DESTROY_OBJECT" },
                        { type: "END_ENCOUNTER", payload: null }
                    ] }]
                },
                {
                    text: "Leave it.",
                    outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        }
    }
};
