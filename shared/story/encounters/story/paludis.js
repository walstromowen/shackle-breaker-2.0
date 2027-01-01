/* Vicus Paludis (world/paludis.js), out in its streets: its gate, its square, and the guards before the governor's mansion. Each springs where the player walks (story/storyAmbush.js paludisWave).

     paludis_empty     the gate, the first time through it, to search the houses.
     paludis_watched   the square while the houses are searched: the guards stand before the mansion, and there is no way past them yet.
     paludis_front     the same while the player is sneaking in: the doors are not the way; or they are stormed after all.

   Storming it ("The Groveler", once the letters have been read and the player has said so to the hooded man: world flag paludis_storm), rank by rank:
     paludis_square    the rank across the square: a horn, and two fights with no time between them (paludis_square_2). Won: what is left of it runs; paludis_square_taken.
     paludis_steps     the rank across the doors: two more (paludis_steps_2). Won: the last two run; paludis_steps_taken, and the doors are the player's.

   The guards in it are those on the map (PALUDIS_GUARD_<n>: world/paludis.js GUARDS). Anyone may turn back before the horn; after it, no fight can be fled. A fight lost leaves
   its rank where it stood for the next try. In a party the whole party is pulled in. The narrator only. */
import { act, go, grant, END } from '../stageKit.js';
import { MAP_OBJECTS_DEFINITIONS as OBJECTS } from '../../../world/mapObjectDefinitions.js';

const TITLE = "Vicus Paludis";
const BGM = "capitalBattleBgm";
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: { col: 0, row: 0 }, text, decisions, ...extra });
const scene = (id, cast, stages) => ({
    id, title: TITLE, imageSheet: "watchmanPortrait", personal: false, tone: "blood", initialStage: Object.keys(stages)[0],
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast, stages
});
const guard = (n) => `PALUDIS_GUARD_${n}`, who = (n) => OBJECTS[guard(n)].character.entity;
// the guards `ns` of the map, by number: g1, g2 ...; `dead`: those already fallen
const guards = (ns, dead = []) => Object.fromEntries([...ns.map((n) => [n, false]), ...dead.map((n) => [n, true])].map(([n, d]) => [`g${n}`, { find: [guard(n)], ...(d && { dead: true }) }]));
const each = (ns, cue) => ns.flatMap((n, i) => cue(`g${n}`, i));
const fight = (text, ns, won) => act(text, [{ type: "START_BATTLE", payload: { enemies: ns.map((n) => ({ id: who(n) })), bgm: BGM, noEscape: true, afterVictory: { encounterId: won } } }]);
const turnBack = { back: stage("", [act("Back away.", [END])], { scene: { hold: 1.4, auto: true }, play: [[0, "hero", "back", "from"], [0.15, "party", "back", "from"]] }) };
const BACK = act("Back away.", [go("back")]);
const charge = (ns, t = 0.5) => each(ns, (g, i) => [[t, g, "look", "hero"], [t + 0.3 + i * 0.15, g, "run", "hero"]]);
const flee = (ns, t) => each(ns, (g, i) => [[t + i * 0.12, g, "mark", "!"], [t + 0.5 + i * 0.12, g, "run", "off"]]);

export const paludisEmpty = scene("paludis_empty", {}, {
    gate: stage("The gate of Vicus Paludis stands open. Nobody guards it. Past it the lanterns are lit all the way up the street, and there is not a soul under them.",
        [act("Go in.", [grant("paludis_entered"), END])], { scene: { hold: 1.6 }, play: [[0, "hero", "look", "UP"], [0.3, "hero", "mark", "..."]] })
});

const RANK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], DOORS = [11, 12, 13, 14, 15, 16, 17, 18];
export const paludisWatched = scene("paludis_watched", guards(RANK), {
    watched: stage("The square is full of soldiers. They stand in ranks before the governor's mansion, shoulder to shoulder, every blade drawn, and not one of them makes a sound. The dead hang from the trees on either side of them.",
        [BACK], { scene: { hold: 1.4 }, play: [[0, "camera", "on", "g1"], [0.6, "hero", "mark", "!"]] }),
    ...turnBack
});
export const paludisFront = scene("paludis_front", guards(RANK), {
    front: stage("The guards have not moved. They fill the square from side to side, and the only thing they are watching is the way to the doors.",
        [BACK, act("Storm the doors after all.", [grant("paludis_storm"), { type: "CHANGE_ENCOUNTER", payload: { encounterId: "paludis_square", stageId: "horn" } }])],
        { scene: { hold: 1.2 }, play: [[0, "camera", "on", "g1"], [0.5, "hero", "mark", "..."]] }),
    ...turnBack
});

export const paludisSquare = scene("paludis_square", guards(RANK), {
    square: stage("They stand in ranks before the governor's mansion, shoulder to shoulder, every blade drawn. Every face in the front rank turns toward you at once.",
        [act("Storm the mansion.", [go("horn")]), BACK], { bgm: "none", scene: { hold: 1.6 }, play: [[0, "camera", "on", "g1"], ...each(RANK, (g) => [[0.7, g, "look", "hero"]]), [0.9, "hero", "mark", "!"]] }),
    horn: stage("A horn sounds from the roof.", [fight("Cut your way through.", [1, 2, 3], "paludis_square_2")],
        { bgm: BGM, scene: { hold: 2.4 }, play: [[0, "camera", "jolt"], [0, "hero", "sfx", "legionaryCry", 0.7], [0.1, "hero", "sfx", "unsheathSwordSfx", 0.7], ...charge([1, 2, 3])] }),
    ...turnBack
});
export const paludisSquare2 = scene("paludis_square_2", guards([4, 5, 6, 7, 8, 9, 10], [1, 2, 3]), {
    again: stage("Before you can catch your breath, the horn sounds again.", [fight("Stand your ground.", [4, 5, 6], "paludis_square_won")],
        { bgm: BGM, scene: { hold: 2.4 }, play: [[0, "hero", "sfx", "watchmanCry", 0.7], [0, "camera", "jolt"], [0.2, "hero", "mark", "!"], ...charge([4, 5, 6], 0.3)] })
});
export const paludisSquareWon = scene("paludis_square_won", guards([4, 5, 6, 7, 8, 9, 10], [1, 2, 3]), {
    won: stage("The rest of the rank breaks. They drop their blades and run for the streets, and none of them looks back at the mansion.", [act("To the doors.", [grant("paludis_square_taken"), END])],
        { bgm: "none", scene: { hold: 2.8 }, play: [...each([4, 5, 6], (g) => [[0.2, g, "fall"]]), ...flee([7, 8, 9, 10], 1.2)] })
});

export const paludisSteps = scene("paludis_steps", guards(DOORS), {
    steps: stage("The last of them stand across the doors. They do not come down to meet you. Whatever is behind them, they are more afraid of that.",
        [fight("Take the doors.", [11, 12, 13], "paludis_steps_2"), BACK], { bgm: BGM, scene: { hold: 1.6 }, play: [[0, "camera", "on", "g11"], ...each(DOORS, (g) => [[0.3, g, "look", "hero"]]), [0.4, "g13", "sfx", "unsheathSwordSfx", 0.7], [0.5, "hero", "mark", "!"]] }),
    ...turnBack
});
export const paludisSteps2 = scene("paludis_steps_2", guards([14, 15, 16, 17, 18], [11, 12, 13]), {
    close: stage("The rest close the gap, and stand where the others stood.", [fight("Finish it.", [14, 15, 16], "paludis_steps_won")],
        { bgm: BGM, scene: { hold: 2 }, play: [[0, "hero", "sfx", "legionaryCry", 0.7], [0.2, "hero", "mark", "!"], ...charge([14, 15, 16], 0.3)] })
});
export const paludisStepsWon = scene("paludis_steps_won", guards([14, 15, 16, 17, 18], [11, 12, 13]), {
    won: stage("The last two look at each other, and run. Nobody is left between you and the governor.", [act("The doors are yours.", [grant("paludis_steps_taken"), END])],
        { bgm: "none", scene: { hold: 2.6 }, play: [...each([14, 15, 16], (g) => [[0.2, g, "fall"]]), ...flee([17, 18], 1.2)] })
});
export const PALUDIS_WAVES = [paludisEmpty, paludisWatched, paludisFront, paludisSquare, paludisSquare2, paludisSquareWon, paludisSteps, paludisSteps2, paludisStepsWon];
