/* Vicus Paludis (world/paludis.js), out in its streets: the guards in the square before the governor's mansion. Each springs where the player walks (story/storyAmbush.js paludisWave).

     paludis_barred    while the houses are searched, each time the player comes near the mansion: the three nearest run across the way, the player steps back the way they came, and the guards go back to their places.
                       Not a word.
     paludis_front     the same while the player is sneaking in: the doors are not the way; or they are stormed after all.

   Storming it ("The Groveler", once the letters have been read and the player has said so to the hooded man: world flag paludis_storm), group by group:
     paludis_square    the two in the square: a horn, and two fights with no time between them (paludis_square_2). Won: what is left of them runs; paludis_square_taken.
     paludis_steps     the two at the doors: two more (paludis_steps_2). Won: the last of them run; paludis_steps_taken, and the doors are the player's.

   The guards in it are those on the map (PALUDIS_GUARD_<n>: world/paludis.js GUARDS). Anyone may turn back before the horn; after it, no fight can be fled. A fight lost leaves
   its groups where they stood for the next try. In a party the whole party is pulled in. The narrator only. */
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

// the horn, and the first three are upon you: `who`, their names in the scene
const horn = (who) => stage("A horn sounds from the roof. The nearest of them are already running.", [fight("Cut your way through.", [1, 2, 3], "paludis_square_2")],
    { bgm: BGM, scene: { hold: 2.4 }, play: [[0, "camera", "jolt"], [0, "hero", "sfx", "legionaryCry", 0.7], [0.1, "hero", "sfx", "unsheathSwordSfx", 0.7], ...who.flatMap((g, i) => [[0.5, g, "look", "hero"], [0.8 + i * 0.15, g, "run", "hero"]])] });

// the four groups, by number (world/paludis.js GUARDS): left and right in the square, left and right of the doors; the first three of each are those who fight
const RANK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], DOORS = [11, 12, 13, 14, 15, 16, 17, 18];
// the three of them nearest the player, whichever way they come: across the way, shoulder to shoulder, and back to their places once the player has given way
const NEAREST = Object.fromEntries([0, 1, 2].map((nth) => [`b${nth + 1}`, { find: [...RANK, ...DOORS].map(guard), nth }])), BAR = ["b1", "b2", "b3"];
const bar = [[0, "b1", "mark", "!"], [0.1, "b1", "sfx", "unsheathSwordSfx", 0.5], ...BAR.flatMap((b, i) => [[0.15 + i * 0.08, b, "run", [1, [0, -1, 1][i]]], [0.2 + i * 0.08, b, "look", "hero"]]), [0.5, "hero", "mark", "!"]];
const giveWay = (t) => [[t, "hero", "back", "from"], [t + 0.1, "party", "back", "from"], ...BAR.map((b, i) => [t + 0.9 + i * 0.12, b, "walk", "post"])];
export const paludisBarred = scene("paludis_barred", NEAREST, {
    barred: stage("", [act("Back away.", [END])], { scene: { hold: 2.4, auto: true }, play: [...bar, ...giveWay(1.4)] })
});
export const paludisFront = scene("paludis_front", NEAREST, {
    front: stage("The nearest of them step across your way, shoulder to shoulder, and not one of them makes a sound. Behind them the doors are barred.",
        [BACK, act("Storm the doors after all.", [grant("paludis_storm"), { type: "COMPLETE_QUEST", payload: { questId: "paludis_cellar", force: true } }, go("horn")])],
        { scene: { hold: 1.4 }, play: bar }),
    horn: horn(BAR),
    back: stage("", [act("Back away.", [END])], { scene: { hold: 2, auto: true }, play: giveWay(0) })
});

export const paludisSquare = scene("paludis_square", guards(RANK), {
    square: stage("Four groups of soldiers stand between you and the governor's doors, every blade drawn. Every face in the square turns toward you at once.",
        [act("Storm the mansion.", [go("horn")]), BACK], { bgm: "none", scene: { hold: 1.6 }, play: [[0, "camera", "on", "g1"], ...each(RANK, (g) => [[0.7, g, "look", "hero"]]), [0.9, "hero", "mark", "!"]] }),
    horn: horn(["g1", "g2", "g3"]),
    ...turnBack
});
export const paludisSquare2 = scene("paludis_square_2", guards([4, 5, 6, 7, 8, 9, 10], [1, 2, 3]), {
    again: stage("Before you can catch your breath, the horn sounds again, and the second group comes at you from across the square.", [fight("Stand your ground.", [6, 7, 8], "paludis_square_won")],
        { bgm: BGM, scene: { hold: 2.4 }, play: [[0, "hero", "sfx", "watchmanCry", 0.7], [0, "camera", "jolt"], [0.2, "hero", "mark", "!"], ...charge([6, 7, 8], 0.3)] })
});
export const paludisSquareWon = scene("paludis_square_won", guards([4, 5, 6, 7, 8, 9, 10], [1, 2, 3]), {
    won: stage("The rest of them break. They drop their blades and run for the streets, and none of them looks back at the mansion.", [act("To the doors.", [grant("paludis_square_taken"), END])],
        { bgm: "none", scene: { hold: 2.8 }, play: [...each([6, 7, 8], (g) => [[0.2, g, "fall"]]), ...flee([4, 5, 9, 10], 1.2)] })
});

export const paludisSteps = scene("paludis_steps", guards(DOORS), {
    steps: stage("Two groups are left, one on either side of the doors. They do not come down to meet you. Whatever is behind those doors, they are more afraid of that.",
        [fight("Take the doors.", [11, 12, 13], "paludis_steps_2"), BACK], { bgm: BGM, scene: { hold: 1.6 }, play: [[0, "camera", "on", "g11"], ...each(DOORS, (g) => [[0.3, g, "look", "hero"]]), [0.4, "g13", "sfx", "unsheathSwordSfx", 0.7], [0.5, "hero", "mark", "!"]] }),
    ...turnBack
});
export const paludisSteps2 = scene("paludis_steps_2", guards([14, 15, 16, 17, 18], [11, 12, 13]), {
    close: stage("The last group crosses over, and stands where the others stood.", [fight("Finish it.", [15, 16, 17], "paludis_steps_won")],
        { bgm: BGM, scene: { hold: 2 }, play: [[0, "hero", "sfx", "legionaryCry", 0.7], [0.2, "hero", "mark", "!"], ...charge([15, 16, 17], 0.3)] })
});
export const paludisStepsWon = scene("paludis_steps_won", guards([14, 15, 16, 17, 18], [11, 12, 13]), {
    won: stage("The last two look at each other, and run. Nobody is left between you and the governor.", [act("The doors are yours.", [grant("paludis_steps_taken"), END])],
        { bgm: "none", scene: { hold: 2.6 }, play: [...each([15, 16, 17], (g) => [[0.2, g, "fall"]]), ...flee([14, 18], 1.2)] })
});
export const PALUDIS_WAVES = [paludisBarred, paludisFront, paludisSquare, paludisSquare2, paludisSquareWon, paludisSteps, paludisSteps2, paludisStepsWon];
