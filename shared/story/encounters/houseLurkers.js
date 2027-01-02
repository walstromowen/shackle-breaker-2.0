/* Somebody in the corner. In some houses, in the villages and in Vicus Paludis, one, two or three of the mad or the rotting stand in the corners of one of the rooms, their faces to the
   wall (HOUSE_LURKER_<who>_<facing>: world/generators/houseGenerator.js _hideLurkers, interiorDefinitions.js `lurkers`). Whoever comes near one of them inside that room wakes them all: they
   turn round, and run at the player. There is only the fight, with every one of them (START_BATTLE `gather`), and nobody gets away from it; afterwards the corners are empty for good.
   One stage for each of the four, by who was come near: they look and cry out differently. No words. */
export const LURKERS = ["MAD_MAN", "MAD_WOMAN", "ROTTER", "MAGIC_ADDICT"];
export const LURKER_FACES = ["UP", "LEFT", "RIGHT"];
export const LURKER_IDS = LURKERS.flatMap((who) => LURKER_FACES.map((way) => `HOUSE_LURKER_${who}_${way}`));
export const lurkerOf = (objectId) => LURKERS.find((who) => String(objectId).startsWith(`HOUSE_LURKER_${who}_`)) || LURKERS[0];

const BGM = "plainsBattleBgm";
const spring = (image, cry) => ({
    displayText: "Not Alone", image, tone: "blood", bgm: BGM, text: "",
    decisions: [{ text: "Draw your weapon.", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: [], gather: LURKER_IDS, noEscape: true, bgm: BGM } }] }] }],
    scene: { hold: 2.6, auto: true, shows: "They turn round in their corners, and run at you" },
    play: [[0, "first", "shake", 0.4], [0.3, "first", "look", "hero"], [0.3, "first", "mark", "!"], [0.4, "first", "sfx", cry, 0.75], [0.5, "hero", "look", "first"], [0.5, "hero", "sfx", "unsheathSwordSfx", 0.7],
        [0.7, "second", "look", "hero"], [0.75, "second", "mark", "!"], [1, "third", "look", "hero"], [1.05, "third", "mark", "!"],
        [1, "first", "run", "hero"], [1.3, "second", "run", "hero"], [1.6, "third", "run", "hero"], [1.1, "party", "walk", "hero"]]
});

export const houseAmbush = {
    id: "house_ambush", title: "Not Alone", imageSheet: "madmanPortrait", personal: false, tone: "blood",
    initialStage: (ctx) => lurkerOf(ctx && ctx.objectId).toLowerCase(),
    // it is acted out on the map, where it happens (story/staging/staging.js): the nearest of them first
    cast: { first: { find: LURKER_IDS, nth: 0 }, second: { find: LURKER_IDS, nth: 1 }, third: { find: LURKER_IDS, nth: 2 } },
    stages: {
        mad_man: spring({ col: 5, row: 0 }, "madmanCry"),
        mad_woman: spring({ sheet: "madwomanPortrait", col: 5, row: 0 }, "madwomanCry"),
        rotter: spring({ sheet: "rotterPortrait", col: 8, row: 0 }, "rotterCry"),
        magic_addict: spring({ sheet: "magicAddictPortrait", col: 5, row: 0 }, "magicAddictCry")
    }
};
