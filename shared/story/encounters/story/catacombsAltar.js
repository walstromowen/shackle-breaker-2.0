/* The altar of dark stone in a cave of the plains (CATACOMBS_ALTAR), the one way down to the catacombs. It stands at the bottom of the first plains cave walked into from
   Sparks of the Mad on (InteriorFactory.altarCave; world.strangerAltarCave), skeletons lying all about it.
   There is nothing to do at it until Darius is dead and the player's shackles are warm (actTwo.js iron): laid against the stone, they open it, and it gives way to the hidden
   staircase (CATACOMBS_STAIRS). Its two screens are the altar's own from before the throne took its place in Darius's story. The narrator only. */
import { say, act, on, go, END, end, story } from '../stageKit.js';

export const catacombsAltar = {
    ...story("catacombs_altar", "Mysterious Altar", "encounter_mysterious_altar", "found", {
        found: say({ col: 0, row: 0 }, "A Mysterious Altar")(
            "Your party comes upon a mysterious altar of dark stone. Bones lie scattered across the ground around it, and an ominous chill fills the air.",
            [act("Your shackles are warm. Lay them against the stone.", [go("hidden_stair")], [on("darius_slain")]), ...end("Leave the altar alone.")],
            { scene: { hold: 1 }, play: [[0, "party", "look", "altar"], [0.4, "hero", "mark", "..."]] }),
        hidden_stair: say({ col: 1, row: 0 }, "A Hidden Stair")(
            "Under the altar, worn steps lead down into the dark. Cold air rises from below, and it smells of old bones.",
            [act("Leave the way open.", [{ type: "REPLACE_OBJECT", payload: { objectId: "CATACOMBS_STAIRS" } }, END])],
            { scene: { hold: 3.4 }, play: [[0, "hero", "walk", "altar"], [0.9, "hero", "glow", "255, 110, 50", 2], [1.2, "altar", "sfx", "stoneGrind", 1], [1.2, "altar", "shake", 1.2], [2.3, "altar", "become", "CATACOMBS_STAIRS"], [2.4, "hero", "mark", "!"], [2.8, "hero", "sfx", "whispers", 0.5]] })
    }, { altar: { met: true } }),
    tone: "arcane",
    ambience: "altarDrone"
};
