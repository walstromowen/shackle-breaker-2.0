/* Skirmish (map object SKIRMISH, outside every snowy stone fort: world/fortPlanner.js; it starts when the party comes within 4 tiles of it).

   Before the fort, in the snow, the Alterians and the Panzerians are at each other: three legionaries of the old garrison with watchmen behind
   them, crossbows up, against three frozen Panzerian warriors in their horned plate with frozen trappers at their flanks. The battle music is
   already playing when the party arrives, and the party chooses:

     take them all on       one fight against every one of them, both sides (the legionaries, the watchmen, the frozen warriors, the trappers).
                            Won (skirmish_all_won): the XP of all ten of them (the fight's own), coin and the field's loot, and one
                            time in three a waypoint.
     join the Alterians     fight beside them (a legionary on the field, the rest of the squad in reserve: START_BATTLE allySlots) against the
                            frozen warriors and their trappers. Won (skirmish_alterian_won): the Alterians' thanks, most likely an Artificers'
                            armour set from their quartermaster's packs (3 in 4 the whole set, else two pieces of it).
     join the Panzerians    fight beside them against the legionaries and the watchmen. Won (skirmish_panzerian_won): most likely a Panzerian
                            Warrior's armour set (itemDefinitions.js panzerian_*; 3 in 4 the whole set, else two pieces of it).
     let it play out        stand back and watch: one side or the other wins (an even chance), and goes back behind the walls. What is left on
                            the field is the party's: a little loot from the fallen.
   Whatever the party does, the skirmish is over once it is decided (DESTROY_OBJECT); a fight lost or fled from leaves it where it is.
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

/* an armour set: 3 in 4 the whole of it, else two of its pieces */
const SETS = {
    artificers: ["artificers_hood", "artificers_robe", "artificers_wraps", "artificers_leggings", "artificers_boots"],
    panzerian: ["panzerian_helm", "panzerian_cuirass", "panzerian_gauntlets", "panzerian_greaves", "panzerian_sabatons"],
};
const armourSet = (set, extra) => [
    { weight: 3, results: [{ type: "GIVE_ITEM", payload: { items: SETS[set].map((id) => ({ id, qty: 1 })) } }, ...extra, DONE, END] },
    ...[[0, 1], [1, 3], [2, 4], [1, 2], [3, 4]].map(([a, b]) => ({ weight: 0.2, results: [{ type: "GIVE_ITEM", payload: { items: [{ id: SETS[set][a], qty: 1 }, { id: SETS[set][b], qty: 1 }] } }, ...extra, DONE, END] }))
];

/* what the whole field gives the party that beat both sides (on top of the XP of ten enemies, the fight's own: an encounter gives none by itself,
   ExperienceSystem): coin, the field's loot, and one time in three a waypoint */
const allSpoils = [
    { type: "MODIFY_CURRENCY", payload: { amount: 200 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "battlefield_loot", rolls: 3 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 1 } },
    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 1 } },
];

const stages = {
    clash: stage("Steel rings across the snow before the fort. Three Alterian legionaries hold a ragged line, watchmen behind them working their crossbows. Against them come three Panzerian warriors in frost-white horned plate, frozen trappers at their flanks. Neither side has seen you.",
        [
            { text: "Take them all on.", outcomes: toStage("all_in") },
            { text: "Join the Alterians.", outcomes: toStage("with_alterians") },
            { text: "Join the Panzerians.", outcomes: toStage("with_panzerians") },
            { text: "Let the battle play out.", outcomes: [
                { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "alterians_hold" } }] },
                { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "panzerians_hold" } }] }
            ] }
        ], { bgm: BGM }),

    all_in: stage("You walk into the middle of it. One by one they turn from each other to stare at you: legionary and frozen warrior, crossbow and spear. For a breath the skirmish is forgotten. Then all of them come at once.",
        [{ text: "Draw your weapons!", outcomes: battle([...ALTERIANS.slice(0, 3), ...PANZERIANS.slice(0, 3), ALTERIANS[3], PANZERIANS[3], ALTERIANS[4], PANZERIANS[4]], null, "skirmish_all_won") }],
        { bgm: BGM }),
    with_alterians: stage("You fall in beside the legionaries. The nearest snaps you a hard look, then a nod, and the line closes up around you as the frozen warriors come on through the snow.",
        [{ text: "Hold the line!", outcomes: battle(PANZERIANS, ALTERIANS, "skirmish_alterian_won") }],
        { bgm: BGM, image: ALTERIANS_WIN }),
    with_panzerians: stage("You fall in beside the Panzerians. The tallest of them grunts something in his own tongue through the slit of his horned helm and swings his hammer toward the legion's line. You understand him well enough.",
        [{ text: "Charge!", outcomes: battle(ALTERIANS, PANZERIANS, "skirmish_panzerian_won") }],
        { bgm: BGM, image: PANZERIANS_WIN }),

    // ---- standing back: one side or the other ----
    alterians_hold: stage("You keep your distance and watch. The watchmen's bolts find the trappers first; the legionaries take the frozen warriors one at a time behind their shields. When it is over the survivors limp back through the gate without a glance at you, and leave their dead in the snow.",
        [{ text: "Search the fallen.", outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "frostbitten_warrior_drops", rolls: 2 } }, DONE, END] }] },
         { text: "Walk on.", outcomes: [{ weight: 1, results: [DONE, END] }] }],
        { bgm: "none", image: ALTERIANS_WIN }),
    panzerians_hold: stage("You keep your distance and watch. The frozen warriors wade through the crossbow bolts as if they were snow, and their hammers break the legion's line. The trappers finish what is left. Then the Panzerians are gone into the white, and the field is quiet.",
        [{ text: "Search the fallen.", outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 2 } }, DONE, END] }] },
         { text: "Walk on.", outcomes: [{ weight: 1, results: [DONE, END] }] }],
        { bgm: "none", image: PANZERIANS_WIN }),

    // ---- won (each its own encounter, played after the fight: START_BATTLE afterVictory) ----
    all_won: stage("The last of them goes down in the trampled snow, Alterian and Panzerian side by side. Nobody is left to hold the field but you, and it is a rich field.",
        [{ text: "Search the field.", outcomes: [
            { weight: 1, results: [...allSpoils, { type: "GIVE_ITEM", payload: { itemId: "waypoint", qty: 1 } }, DONE, END] },   // one time in three, a waypoint too
            { weight: 2, results: [...allSpoils, DONE, END] }
        ] }],
        { bgm: "none", image: FALLEN }),
    alterian_won: stage("The last frozen warrior topples into the snow. The legionaries' sergeant pulls off his helm, breathing hard, and jerks his head toward the packs piled by the gate. \"The quartermaster's. He won't be needing them. Take what fits.\"",
        [{ text: "Open the packs.", outcomes: armourSet("artificers", []) }],
        { bgm: "none", image: ALTERIANS_WIN }),
    panzerian_won: stage("The last legionary falls. The tallest Panzerian plants his hammer in the snow, unbuckles a bundle of blackened plate from a pack mule and drops it at your feet with a laugh like a rockslide. A gift, or a challenge. With the Panzerians it is often both.",
        [{ text: "Take it.", outcomes: armourSet("panzerian", []) }],
        { bgm: "none", image: PANZERIANS_WIN }),
};

export const skirmish = {
    id: "skirmish",
    title: TITLE,
    imageSheet: "encounter_skirmish",
    initialStage: "clash",
    ambience: "battlefieldWind",
    stages
};
export const skirmishAllWon = { ...skirmish, id: "skirmish_all_won", initialStage: "all_won" };
export const skirmishAlterianWon = { ...skirmish, id: "skirmish_alterian_won", initialStage: "alterian_won" };
export const skirmishPanzerianWon = { ...skirmish, id: "skirmish_panzerian_won", initialStage: "panzerian_won" };
