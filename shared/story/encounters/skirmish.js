/* Skirmish (map object SKIRMISH, before the gate of every Panzerian war outpost: world/fortPlanner.js; it starts when the party comes within 4 tiles
   of it).

   Before the outpost, in the snow, an Alterian legion is trying its walls: three legionaries with watchmen behind them, crossbows up, against three
   of the garrison's frozen warriors in their horned plate, come out of the gate to meet them, with frozen trappers at their flanks. The battle music
   is already playing when the party arrives, and the party chooses:

     take them all on       one fight against every one of them, both sides (the legionaries, the watchmen, the frozen warriors, the trappers).
                            Won (skirmish_all_won): the XP of all ten of them (the fight's own), coin and the field's loot, and one
                            time in three a waypoint.
     join the Alterians     fight beside the legion (a legionary on the field, the rest of the squad in reserve: START_BATTLE allySlots) against
                            the outpost's warriors and trappers. Won (skirmish_alterian_won): the legion's thanks, most likely an Artificers'
                            armour piece from their quartermaster's packs (one of the set's five; legionaries and watchmen drop them too).
     join the Panzerians    fight beside the garrison against the legionaries and the watchmen. Won (skirmish_panzerian_won): most likely a
                            Panzerian Warrior's armour piece (itemDefinitions.js panzerian_*; one of the set's five; frozen warriors and trappers
                            drop them too).
     let it play out        stand back and watch: one side or the other wins (an even chance): the legion falls back to its camp, or the garrison
                            goes back behind its walls. What is left on the field is the party's: a little loot from the fallen.
   Whatever the party does, the skirmish is over once it is decided (DESTROY_OBJECT); a fight lost or fled from leaves it where it is. The outpost
   itself stays the horde's, and its garrison as hostile as ever.
   Art: assets/icons/encounters/skirmish.png registered as `encounter_skirmish`: 4 cells of 128 in a row (the clash, the Alterians' victory, the
   Panzerians' victory, the fallen). */
import { END, toStage } from './stageKit.js';

const TITLE = "Skirmish";
const CLASH = { col: 0, row: 0 };
const ALTERIANS_WIN = { col: 1, row: 0 };
const PANZERIANS_WIN = { col: 2, row: 0 };
const FALLEN = { col: 3, row: 0 };
const BGM = "snowyMountainsBattleBgm";

const ALTERIANS = ["LEGIONARY", "LEGIONARY", "LEGIONARY", "WATCHMAN", "WATCHMAN"];
const PANZERIANS = ["FROSTBITTEN_WARRIOR", "FROSTBITTEN_WARRIOR", "FROSTBITTEN_WARRIOR", "FROZEN_TRAPPER", "FROZEN_TRAPPER"];
const DONE = { type: "DESTROY_OBJECT" };
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: CLASH, text, decisions, ...extra });

/* the fight: the enemies, the side fighting with the party (one of them on the field, the rest in reserve), and what plays when it is won */
const battle = (enemies, allies, after) => [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
    enemies: enemies.map((id) => ({ id })),
    ...(allies ? { allies: allies.map((id) => ({ id })), allySlots: 1 } : {}),
    bgm: BGM,
    afterVictory: { encounterId: after }
} }] }];

const SETS = {
    artificers: ["artificers_hood", "artificers_robe", "artificers_wraps", "artificers_leggings", "artificers_boots"],
    panzerian: ["panzerian_helm", "panzerian_cuirass", "panzerian_gauntlets", "panzerian_greaves", "panzerian_sabatons"],
};
/* one piece of an armour set, each as likely as the others (the rest of it is in the enemies' own drops: lootTableDefinitions.js) */
const armourPiece = (set, extra) => SETS[set].map((id) => ({ weight: 1, results: [{ type: "GIVE_ITEM", payload: { items: [{ id, qty: 1 }] } }, ...extra, DONE, END] }));

/* what the whole field gives the party that beat both sides (on top of the XP of ten enemies, the fight's own: an encounter gives none by itself,
   ExperienceSystem): coin, the field's loot, and one time in three a waypoint */
const allSpoils = [
    { type: "MODIFY_CURRENCY", payload: { amount: 200 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "battlefield_loot", rolls: 3 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 1 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 1 } },
];

const stages = {
    clash: stage("Steel rings across the snow before the outpost's gate. An Alterian legion is trying its walls: three legionaries in a ragged line, watchmen behind them working their crossbows. Out of the gate come three Panzerian warriors in frost-white horned plate, trappers at their flanks.",
        [
            { text: "Take them all on.", outcomes: toStage("all_in") },
            { text: "Join the Alterians.", outcomes: toStage("with_alterians") },
            { text: "Join the Panzerians.", outcomes: toStage("with_panzerians") },
            { text: "Let the battle play out.", outcomes: [
                { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "alterians_hold" } }] },
                { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "panzerians_hold" } }] }
            ] }
        ], { bgm: BGM, scene: { hold: 2.2 }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0.2, "legion1", "hop"], [0.3, "field", "sfx", "slashSfx", 0.4], [0.5, "warrior1", "hop"], [0.6, "warrior1", "shake", 0.3], [0.8, "legion2", "hop"], [0.9, "warrior2", "hop"], [1.1, "legion1", "hop"], [1.2, "field", "sfx", "shockSfx", 0.4], [1.4, "warrior1", "hop"], [1.5, "warrior1", "shake", 0.3], [1.7, "legion2", "hop"], [1.8, "warrior2", "hop"], [2.0, "legion1", "hop"], [2.1, "field", "sfx", "unsheathSwordSfx", 0.4], [2.3, "warrior1", "hop"], [2.4, "warrior1", "shake", 0.3], [2.6, "legion2", "hop"], [2.7, "warrior2", "hop"], [0.3, "camera", "on", "all"]] }),

    all_in: stage("",
        [{ text: "Draw your weapons!", outcomes: battle([...ALTERIANS.slice(0, 3), ...PANZERIANS.slice(0, 3), ALTERIANS[3], PANZERIANS[3], ALTERIANS[4], PANZERIANS[4]], null, "skirmish_all_won") }],
        { bgm: BGM, scene: { hold: 3, auto: true }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0, "hero", "walk", ["field", 0, 0]], [1.2, "legion1", "look", "hero"], [1.3, "warrior1", "look", "hero"], [1.4, "legion2", "look", "hero"], [1.5, "warrior2", "look", "hero"], [1.6, "trapper", "look", "hero"], [1.7, "legion3", "look", "hero"], [1.7, "legion1", "mark", "!"], [1.7, "warrior1", "mark", "!"], [2.6, "legion1", "run", "hero"], [2.6, "warrior1", "run", "hero"], [2.6, "camera", "jolt"]] }),
    with_alterians: stage("",
        [{ text: "Hold the line!", outcomes: battle(PANZERIANS, ALTERIANS, "skirmish_alterian_won") }],
        { bgm: BGM, image: ALTERIANS_WIN, scene: { hold: 2.8, auto: true }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0, "hero", "walk", "legion2"], [1, "legion2", "look", "hero"], [1.2, "legion2", "mark", "!"], [1.8, "legion2", "look", "warrior1"], [2, "hero", "look", "warrior1"], [2.2, "warrior1", "run", "hero"]] }),
    with_panzerians: stage("",
        [{ text: "Charge!", outcomes: battle(ALTERIANS, PANZERIANS, "skirmish_panzerian_won") }],
        { bgm: BGM, image: PANZERIANS_WIN, scene: { hold: 2.8, auto: true }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0, "hero", "walk", "warrior2"], [1, "warrior2", "look", "hero"], [1.2, "warrior2", "sfx", "frostbittenWarriorCry", 0.6], [1.8, "warrior2", "look", "legion1"], [2, "hero", "look", "legion1"], [2.2, "warrior2", "run", "legion1"]] }),

    // ---- standing back: one side or the other ----
    alterians_hold: stage("You keep your distance and watch. The watchmen's bolts find the trappers first; the legionaries take the frozen warriors one at a time behind their shields. But the walls are beyond them: the survivors fall back to their camp, and leave the dead in the snow.",
        [{ text: "Search the fallen.", outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 2 } }, DONE, END] }] },
         { text: "Walk on.", outcomes: [{ weight: 1, results: [DONE, END] }] }],
        { bgm: "none", image: ALTERIANS_WIN, scene: { hold: 4.6 }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0.2, "legion1", "hop"], [0.3, "field", "sfx", "slashSfx", 0.4], [0.5, "warrior1", "hop"], [0.6, "warrior1", "shake", 0.3], [0.8, "legion2", "hop"], [0.9, "warrior2", "hop"], [1.1, "legion1", "hop"], [1.2, "field", "sfx", "shockSfx", 0.4], [1.4, "warrior1", "hop"], [1.5, "warrior1", "shake", 0.3], [1.7, "legion2", "hop"], [1.8, "warrior2", "hop"], [2.0, "legion1", "hop"], [2.1, "field", "sfx", "unsheathSwordSfx", 0.4], [2.3, "warrior1", "hop"], [2.4, "warrior1", "shake", 0.3], [2.6, "legion2", "hop"], [2.7, "warrior2", "hop"], [1, "trapper", "fall"], [2, "warrior2", "fall"], [2.8, "warrior1", "fall"], [2.4, "legion3", "fall"], [3.6, "legion1", "walk", "off"], [3.8, "legion2", "walk", "off"]] }),
    panzerians_hold: stage("You keep your distance and watch. The frozen warriors wade through the crossbow bolts as if they were snow, and their hammers break the legion's line. The trappers finish what is left. Then the garrison goes back behind its walls, and the field is quiet.",
        [{ text: "Search the fallen.", outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 2 } }, DONE, END] }] },
         { text: "Walk on.", outcomes: [{ weight: 1, results: [DONE, END] }] }],
        { bgm: "none", image: PANZERIANS_WIN, scene: { hold: 4.6 }, play: [[0, "field", "gone"], [0.1, "legion1", "look", "warrior1"], [0.1, "legion2", "look", "warrior2"], [0.1, "legion3", "look", "trapper"], [0.1, "warrior1", "look", "legion1"], [0.1, "warrior2", "look", "legion2"], [0.1, "trapper", "look", "legion3"], [0.2, "legion1", "hop"], [0.3, "field", "sfx", "slashSfx", 0.4], [0.5, "warrior1", "hop"], [0.6, "warrior1", "shake", 0.3], [0.8, "legion2", "hop"], [0.9, "warrior2", "hop"], [1.1, "legion1", "hop"], [1.2, "field", "sfx", "shockSfx", 0.4], [1.4, "warrior1", "hop"], [1.5, "warrior1", "shake", 0.3], [1.7, "legion2", "hop"], [1.8, "warrior2", "hop"], [2.0, "legion1", "hop"], [2.1, "field", "sfx", "unsheathSwordSfx", 0.4], [2.3, "warrior1", "hop"], [2.4, "warrior1", "shake", 0.3], [2.6, "legion2", "hop"], [2.7, "warrior2", "hop"], [1, "legion3", "fall"], [2, "legion1", "fall"], [2.8, "legion2", "fall"], [3.6, "warrior1", "walk", "off"], [3.8, "warrior2", "walk", "off"], [3.9, "trapper", "walk", "off"]] }),

    // ---- won (each its own encounter, played after the fight: START_BATTLE afterVictory) ----
    all_won: stage("The last of them goes down in the trampled snow, Alterian and Panzerian side by side. Nobody is left to hold the field but you, and it is a rich field.",
        [{ text: "Search the field.", outcomes: [
            { weight: 1, results: [...allSpoils, { type: "GIVE_ITEM", payload: { itemId: "waypoint", qty: 1 } }, DONE, END] },   // one time in three, a waypoint too
            { weight: 2, results: [...allSpoils, DONE, END] }
        ] }],
        { bgm: "none", image: FALLEN, scene: { hold: 2.4 }, play: [[0, "field", "gone"], [0, "legion1", "fall"], [0, "legion2", "fall"], [0, "warrior1", "fall"], [0, "trapper", "fall"], [0, "legion3", "fall"], [0.3, "warrior2", "shake", 0.6], [0.9, "warrior2", "fall"], [1.6, "camera", "on", "all"]] }),
    alterian_won: stage("\"The quartermaster's. He won't be needing them. Take what fits.\"",
        [{ text: "Open the packs.", outcomes: armourPiece("artificers", []) }],
        { bgm: "none", image: ALTERIANS_WIN, scene: { hold: 2 }, play: [[0, "field", "gone"], [0, "warrior1", "fall"], [0, "trapper", "fall"], [0, "legion3", "fall"], [0.4, "warrior2", "fall"], [0.9, "hero", "look", "legion1"], [1.2, "legion1", "walk", "hero"], [1.8, "legion1", "look", "hero"]] }),
    panzerian_won: stage("The last legionary falls. The tallest Panzerian plants his hammer in the snow, has a bundle of blackened plate thrown down from the wall and kicks it to your feet with a laugh like a rockslide. A gift, or a challenge. With the Panzerians it is often both.",
        [{ text: "Take it.", outcomes: armourPiece("panzerian", []) }],
        { bgm: "none", image: PANZERIANS_WIN, scene: { hold: 3.4 }, play: [[0, "field", "gone"], [0, "legion1", "fall"], [0, "legion3", "fall"], [0.4, "legion2", "fall"], [1, "warrior1", "walk", "hero"], [2, "warrior1", "sfx", "frostbittenWarriorCry", 0.5], [2.2, "warrior1", "throw", "hero"], [2.9, "hero", "look", "DOWN"], [3, "warrior1", "mark", "note"]] }),
};

export const skirmish = {
    id: "skirmish",
    title: TITLE,
    imageSheet: "encounter_skirmish",
    initialStage: "clash",
    ambience: "battlefieldWind",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        field: { met: true },
        legion1: { sprite: "legionaryPatrolSprite", at: ["field", 0, -2] },
        legion2: { sprite: "legionaryPatrolSprite", at: ["field", 1, -1] },
        legion3: { sprite: "legionaryPatrolSprite", at: ["field", -1, -2] },
        warrior1: { sprite: "frostbittenWarriorSprite", at: ["field", 0, 1] },
        warrior2: { sprite: "frostbittenWarriorSprite", at: ["field", 1, 1] },
        trapper: { sprite: "frozenTrapperSprite", at: ["field", -1, 2] }
    },
    stages
};
export const skirmishAllWon = { ...skirmish, id: "skirmish_all_won", initialStage: "all_won" };
export const skirmishAlterianWon = { ...skirmish, id: "skirmish_alterian_won", initialStage: "alterian_won" };
export const skirmishPanzerianWon = { ...skirmish, id: "skirmish_panzerian_won", initialStage: "panzerian_won" };
