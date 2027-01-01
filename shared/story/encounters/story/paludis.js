/* Storming Vicus Paludis ("The Groveler", when the player told the hooded man they would take the gate: world flag paludis_storm; world/paludis.js). The gate stands open and the streets
   are empty: the garrison is waiting. Its waves spring where the way to the mansion passes (story/storyAmbush.js paludisWave), each once, in this order:

     paludis_gate      coming up to the gate: the horn, and two waves of legionaries and watchmen with no time between them (paludis_gate_2). Won: paludis_gate_taken.
     paludis_square    the square before the mansion: the watch on every side of it. Won: paludis_square_taken.
     paludis_steps     at the foot of the mansion's steps: the last of the legion. Won: paludis_steps_taken; the door is the player's.

   Anyone may turn back before the gate; past it, no fight can be fled. A fight lost leaves its wave waiting for the next try. In a party the whole party is pulled in. */
import { next } from '../stageKit.js';

const TITLE = "Vicus Paludis";
const BGM = "capitalBattleBgm";
const LEGION = "legionaryPatrolSprite", WATCH = "watchmanSprite";
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: { col: 0, row: 0 }, text, decisions, ...extra });
const fight = (text, enemies, won) => ({ text, outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
    enemies: enemies.map((id) => ({ id })), bgm: BGM, noEscape: true, afterVictory: { encounterId: won } } }] }] });
const taken = (text, flag) => [{ text, outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: flag } }, { type: "END_ENCOUNTER", payload: null }] }] }];
const wave = (id, cast, stages) => ({
    id, title: TITLE, imageSheet: "watchmanPortrait", personal: false, tone: "blood", initialStage: Object.keys(stages)[0],
    // it is acted out on the map, where it happens (story/staging/staging.js)
    // ... and every wave is met head on, going north: the gate, the square, the mansion
    heading: 'UP', cast, stages
});
// three of them coming on, from `from` to `to` ([ahead, side] of the player, who is looking north)
const three = (sprites, at) => Object.fromEntries(sprites.map((sprite, i) => [`foe${i + 1}`, { sprite, at: at[i], out: true }]));
const come = (from, to, t = 0.9) => from.map((a, i) => [t + i * 0.15, `foe${i + 1}`, "come", a, to[i]]);
const fallen = (t = 0) => [1, 2, 3].map((n) => [t, `foe${n}`, "fall"]);

const GATE_FROM = [[9, 0], [10, -1], [10, 1]], GATE_TO = [[3, 0], [4, -1], [4, 1]];
export const paludisGate = wave("paludis_gate", three([LEGION, LEGION, WATCH], GATE_TO), {
    gate: stage("The gate of Vicus Paludis stands open. Nobody guards it. Past it the lanterns are lit all the way up the street, and there is not a soul under them.",
        next("horn"), { bgm: "none", scene: { hold: 2 }, play: [[0, "hero", "look", "UP"], [0.3, "hero", "mark", "..."]] }),
    horn: stage("A horn sounds from the wall.", [
        fight("Storm the gate.", ["LEGIONARY", "LEGIONARY", "WATCHMAN"], "paludis_gate_2"),
        { text: "Fall back.", outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] }
    ], { bgm: BGM, scene: { hold: 2.6 }, play: [[0, "hero", "mark", "!"], [0, "camera", "jolt"], [0, "hero", "sfx", "legionaryCry", 0.7], ...come(GATE_FROM, GATE_TO, 0.4)] })
});
export const paludisGate2 = wave("paludis_gate_2", {
    ...three([LEGION, WATCH, WATCH], GATE_TO),
    dead1: { sprite: LEGION, at: [2, 1], dead: true }, dead2: { sprite: LEGION, at: [3, -2], dead: true }, dead3: { sprite: WATCH, at: [3, 2], dead: true }
}, {
    again: stage("Before you can catch your breath, the horn sounds again.", [fight("Stand your ground.", ["LEGIONARY", "WATCHMAN", "WATCHMAN"], "paludis_gate_won")],
        { bgm: BGM, scene: { hold: 2.4 }, play: [[0, "hero", "sfx", "watchmanCry", 0.7], [0, "camera", "jolt"], [0.2, "hero", "mark", "!"], ...come(GATE_FROM, GATE_TO, 0.3)] })
});
export const paludisGateWon = wave("paludis_gate_won", three([LEGION, WATCH, WATCH], GATE_TO), {
    won: stage("", taken("Into the city.", "paludis_gate_taken"), { bgm: "none", scene: { hold: 2.6, auto: true }, play: [...[1, 2, 3].map((n) => [0, `foe${n}`, "show"]), ...fallen(0.2), [1.6, "hero", "look", "UP"]] })
});

const SQUARE_FROM = [[0, -8], [0, 8], [8, 0]], SQUARE_TO = [[0, -3], [0, 3], [3, 0]];
export const paludisSquare = wave("paludis_square", three([WATCH, WATCH, LEGION], SQUARE_TO), {
    square: stage("The square. The dead hang from the trees on either side of it, and more of them sit where they fell. Boots come running out of every street at once.",
        [fight("Cut your way through.", ["LEGIONARY", "WATCHMAN", "WATCHMAN"], "paludis_square_won")],
        { bgm: BGM, scene: { hold: 2.6 }, play: [[0, "hero", "mark", "!"], [0.2, "hero", "sfx", "watchmanCry", 0.7], ...come(SQUARE_FROM, SQUARE_TO, 0.3)] })
});
export const paludisSquareWon = wave("paludis_square_won", three([WATCH, WATCH, LEGION], SQUARE_TO), {
    won: stage("", taken("To the mansion.", "paludis_square_taken"), { bgm: "none", scene: { hold: 2.6, auto: true }, play: [...[1, 2, 3].map((n) => [0, `foe${n}`, "show"]), ...fallen(0.2), [1.6, "hero", "look", "UP"]] })
});

const STEPS_TO = [[2, -1], [2, 1], [2, 0]];
export const paludisSteps = wave("paludis_steps", three([LEGION, LEGION, LEGION], STEPS_TO), {
    steps: stage("Three legionaries stand shoulder to shoulder before the doors. They do not come down to meet you. Whatever is behind them, they are more afraid of that.",
        [fight("Take the doors.", ["LEGIONARY", "LEGIONARY", "LEGIONARY"], "paludis_steps_won")],
        { bgm: BGM, scene: { hold: 2 }, play: [...[1, 2, 3].flatMap((n) => [[0, `foe${n}`, "show"], [0, `foe${n}`, "look", "hero"]]), [0.4, "foe3", "sfx", "unsheathSwordSfx", 0.7], [0.5, "hero", "mark", "!"]] })
});
export const paludisStepsWon = wave("paludis_steps_won", three([LEGION, LEGION, LEGION], STEPS_TO), {
    won: stage("", taken("The doors are yours.", "paludis_steps_taken"), { bgm: "none", scene: { hold: 2.6, auto: true }, play: [...[1, 2, 3].map((n) => [0, `foe${n}`, "show"]), ...fallen(0.2), [1.6, "hero", "look", "UP"]] })
});
export const PALUDIS_WAVES = [paludisGate, paludisGate2, paludisGateWon, paludisSquare, paludisSquareWon, paludisSteps, paludisStepsWon];
