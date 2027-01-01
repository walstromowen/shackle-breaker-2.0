/* The cellar under the houses (quest paludis_cellar): sneaking into the governor's mansion, the hooded man knows of a cellar that runs beneath the square and comes up inside it, and that
   it lies under one of four houses: the baker's, the weaver's, the cooper's or the chandler's (world/paludis.js CELLARS, TRADES). Which one is another in every world. In the back room
   of each lies a rug (PALUDIS_RUG, generators/quietHouseGenerator.js).

     rug     a house without it: bare boards under the rug (PALUDIS_RUG_ASIDE, by which the quest's markers know the house).
     draft   the house with it, and nothing to tell it by: under the rug is the way down (PALUDIS_CELLAR; world flag paludis_cellar_found).
   The narrator only, and not about the houses. */
import { act, go, grant, END } from '../stageKit.js';
import { cellarHouse } from '../../../world/paludis.js';
import { gameState } from '../../../core/gameState.js';

const become = (objectId) => ({ type: "REPLACE_OBJECT", payload: { objectId } });
const stage = (text, decisions, extra = {}) => ({ displayText: "Beneath the Floorboards", image: { col: 0, row: 0 }, text, decisions, close: true, ...extra });
const rug = (under) => stage("A rug covers the floor of the back room.", [act("Pull the rug aside.", [go(under)]), act("Leave it.", [END])], { scene: { hold: 0.8 }, play: [[0, "hero", "look", "rug"], [0.3, "hero", "mark", "..."]] });

export const paludisRug = {
    id: "paludis_rug", title: "Beneath the Floorboards", imageSheet: "encounterPaludisRug", personal: false, tone: "cold",
    initialStage: () => { const h = cellarHouse(gameState.world.interiorId); return !h || h.cellar ? "draft" : "rug"; },
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { rug: { met: true } },
    stages: {
        rug: rug("bare"),
        draft: rug("down"),
        bare: stage("Bare boards, nailed down tight. The cellar is not here.", [act("Try another house.", [become("PALUDIS_RUG_ASIDE"), END])], { image: { col: 1, row: 0 }, play: [[0, "hero", "sfx", "twigSnap", 0.4]] }),
        down: stage("There is a trapdoor in the boards. Worn steps lead down into the dark, toward the mansion.",
            [act("Clear the way down.", [grant("paludis_cellar_found"), { type: "COMPLETE_QUEST", payload: { questId: "paludis_cellar", force: true } }, become("PALUDIS_CELLAR"), END])],
            { image: { col: 2, row: 0 }, play: [[0, "hero", "sfx", "chestCreak", 0.6], [0.2, "hero", "mark", "!"]] })
    }
};
