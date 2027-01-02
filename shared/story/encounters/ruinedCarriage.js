/* The Ruined Carriage (map object RUINED_CARRIAGE, 2 x 3 tiles, on the plains: biomeDefinitions.js PLAINS, its own band).

   A covered wagon abandoned in the grass, its strongbox still aboard and its owner dead against the wheel. Its horses went mad and broke their
   traces: they are shackled steeds now, and they graze close by. The carriage stays on the map until it has been looted, so the party may come
   back to it again and again: every choice does something (no stage only tells the party something and sends it back), and nothing that went
   wrong takes a choice away (a failure ends the visit; the next visit offers every choice again), but the dead man's ring: a finger snapped
   working it off, and the ring is not tried again at that carriage (failureKeeps "ring_snapped", remembered by the carriage, also after the
   herd is beaten; his journal can still be taken from his coat).

     discovery        Search the wagon bed [DEX 12], pry open the strongbox [STR 14], search the dead man, hunt down the herd, or leave.
     search           success: a heavy purse (found_gold) or a merchant's crates (found_valuables). Failure: the noise brings the herd (steeds) or a
                      rotten board splinters into your hand (splinters).
     strongbox        success: the biggest haul, coin, a Shmindolyn's Draught and a merchant's goods (strongbox_open). Failure: the iron rings out,
                      and the herd comes (strongbox_noise).
     the dead man     not on every carriage (offerGroup, picked once per carriage and kept: 45% his ring is stuck, 20% it hangs loose, 35% there
                      is no dead man). Stuck (body): [DEX 11] work it off: any ring there is in the game, each as likely as the next (RINGS: a stage
                      of its own for each, ring_<item>); failure snaps the finger, and the herd hears it (bone_snap): that ring is never tried
                      again.
                      Loose (body_loose): it slips off, no roll.
                      Half of them carry a journal, which starts the quest Cursed Populace (journal; offered until that quest has been taken up).
                      Or leave him in peace.
     the herd         hunt it down first (hunt), or fight it when the noise brings it: 2 to 4 shackled steeds. Win, and the wagon can be searched at
                      leisure (ruined_carriage_cleared: the purse or the crates, the strongbox, or the dead man's ring, no roll needed).
     his brother      the shopkeeper's ("Never Late", shopkeepers_brother: crazedShopkeeper.js): while he is looked for he is in the first carriage searched for him, under the canvas
                      with the tonics (brother); taking them leaves everything else aboard as it was.
   Every haul empties the carriage for good (REPLACE_OBJECT: RUINED_CARRIAGE_LOOTED): the purse 250 to 450 coin; the strongbox 350 coin, a Shmindolyn's
   Draught (eases corruption) and more; or two or three rolls of ruined_carriage_valuables (lootTableDefinitions.js); or the ring. The journal does not:
   the quest is a bonus on top of whatever the party takes.
   Art: assets/icons/encounters/ruined_carriage.png registered as `encounter_ruined_carriage` (one 128 px picture). */
import { ItemDefinitions } from '../../items/itemDefinitions.js';
import { toStage, END } from './stageKit.js';

const TITLE = "Ruined Carriage";
const IMG = { col: 0, row: 0 };
const STEEDS_IMG = { sheet: "shackledSteedPortrait", col: 0, row: 0 };
const QUEST = "cursed_populace";

const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const LOOTED = { type: "REPLACE_OBJECT", payload: { objectId: "RUINED_CARRIAGE_LOOTED" } };

/* the herd: two, three or four shackled steeds (three most often). Beat it, and the wagon is the party's to search at leisure. */
const herd = (n) => ({ type: "START_BATTLE", payload: { enemies: Array(n).fill("SHACKLED_STEED"), bgm: "plainsBattleBgm", afterVictory: { encounterId: "ruined_carriage_cleared" } } });
const herdOutcomes = [
    { weight: 1, results: [herd(2)] },
    { weight: 2, results: [herd(3)] },
    { weight: 1, results: [herd(4)] }
];
const fightTheHerd = [{ text: "Draw your weapons!", outcomes: herdOutcomes }];

/* what a search turns up: the purse or the crates */
const searchFinds = [
    { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "found_gold" } }] },
    { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "found_valuables" } }] }
];
/* what is on the dead man: any ring in the game (the accessories called a ring or a signet), each as likely as the next, and what it says of him.
   A ring added to the game later is found here too, with the plain words of RING_TEXT. */
const RING_TEXT = "The ring comes free. You wipe it clean and turn it in the light. It is not a merchant's ring, and he cannot tell you now how he came by it.";
const RING_WORDS = {
    nobles_ring: "The ring comes free: gold, set with a blue stone, a crest worn almost smooth inside the band. No merchant, then. A noble, travelling as one, and in a hurry.",
    royal_guards_signet: "The ring is cheap brass. What he hid is on a cord at his throat: a heavy iron signet stamped with the crest of the Royal Guard of Altus. A guard, escorting the wagon, or deserting with it.",
    poisonous_ring: "The ring comes free: tarnished bronze round a green stone, and the stone is wet. The finger under it has gone the same green. You wrap your hand in a rag before you touch it again.",
    burning_ring: "The ring comes free: blackened iron round an ember, and the ember is still lit. Days dead in the cold, and that one hand of his is warm.",
    frozen_ring: "The ring comes free with a crack of ice: a silver band rimed with frost, set with a shard of blue. It was not the cold that kept him, then. It was this.",
    gusting_ring: "The ring comes free: pale silver cut with curling lines, and a moonstone that begins to hum. The grass round the wagon lies down flat, and gets up again.",
    shocking_ring: "The ring comes free with a snap that numbs you to the elbow: dark steel round a yellow stone. His hair is standing on end. You had taken it for the cold."
};
const RING_LIGHT = { poisonous_ring: "110, 220, 90", burning_ring: "255, 140, 50", frozen_ring: "150, 210, 255", gusting_ring: "210, 230, 220", shocking_ring: "255, 235, 110" };
const ringPlay = (id) => [[0, "hero", "walk", "man"], [0.5, "hero", "sfx", "pickupSound", 0.8], [0.5, "hero", "glow", RING_LIGHT[id] || "255, 214, 130", 1.8]];
export const RINGS = Object.entries(ItemDefinitions).filter(([, d]) => d.type === "accessory" && /\b(ring|signet)$/i.test(d.name)).map(([id]) => id);
const ringFinds = RINGS.map((id) => ({ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: `ring_${id}` } }] }));
const ringStages = Object.fromEntries(RINGS.map((id) => [`ring_${id}`, stage(RING_WORDS[id] || RING_TEXT, [{
    text: id === "royal_guards_signet" ? "Take the signet and go." : "Take it and go.",
    outcomes: [{ weight: 1, results: [{ type: "GIVE_ITEM", payload: { itemId: id, qty: 1 } }, LOOTED, END] }]
}], { scene: { hold: 1.8, auto: true }, play: ringPlay(id) })]));
/* Not every carriage is the same (EncounterController offerGroup: picked once per carriage, kept, the same in every stage): a dead man whose ring
   will not come off (stuck), one whose ring slips free (loose), or nobody at all; and only some of them carry a journal. */
const BODY = { id: "carriage_body", weights: { stuck: 45, loose: 20, none: 35 } };
const JOURNAL = { id: "carriage_journal", weights: { yes: 50, no: 50 } };
const body = (variant) => ({ ...BODY, variant });
const RING_SNAPPED = "ring_snapped";   // the stuck ring failed once at this carriage: not offered again (EncounterController failureKeeps)
const journal = {
    text: "Take the journal from inside his coat.",
    offerGroup: { ...JOURNAL, variant: "yes" },
    conditions: [{ type: "quest_not_started", id: QUEST }],
    outcomes: toStage("journal")
};

/* the shopkeeper's brother, and his tonics: before anything else at a carriage, while he is looked for */
const brother = {
    text: "Look for the shopkeeper's brother.",
    conditions: [{ type: "quest_active", id: "shopkeepers_brother" }, { type: "lacks_milestone", id: "brother_found" }],
    outcomes: toStage("brother")
};

const stages = {
    discovery: stage("A covered wagon stands abandoned in the tall grass, its canvas stained and its team long gone. The traces hang empty, ending in links of black iron. Fresh hoofprints circle the wagon.", [
        brother,
        {
            text: "[DEX] Search the wagon bed.",
            type: "skill_check", attribute: "dexterity", threshold: 12,
            successOutcomes: searchFinds,
            failureOutcomes: [
                { weight: 3, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "steeds" } }] },
                { weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "splinters" } }] }
            ]
        },
        {
            text: "[STR] Pry open the strongbox.",
            type: "skill_check", attribute: "strength", threshold: 14,
            successOutcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "strongbox_open" } }] }],
            failureOutcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "strongbox_noise" } }] }]
        },
        // a dead man by the wheel, on some carriages: his ring stuck fast, or loose on a shrunken finger
        { text: "Search the dead man slumped against the front wheel.", offerGroup: body("stuck"), unlessKept: RING_SNAPPED, outcomes: toStage("body") },
        // his ring snapped a finger last time: only his coat is left to search, if it holds a journal
        { ...journal, text: "Search the dead man's coat.", ifKept: RING_SNAPPED },
        { text: "Search the dead man slumped against the front wheel.", offerGroup: body("loose"), outcomes: toStage("body_loose") },
        { text: "Hunt down the herd before you search.", outcomes: toStage("hunt") },
        { text: "Leave it be.", outcomes: [{ weight: 100, results: [END] }] }
    ], { scene: { hold: 0.8 }, play: [[0, "camera", "on", "all"]] }),

    // ---- the shopkeeper's brother ----
    brother: stage("He is under the canvas, days dead, with the shopkeeper's face. His arms are locked round a crate of violet bottles. He used his own coat to keep them from breaking.", [{
        text: "Take the tonics out of his arms.",
        outcomes: [{ weight: 1, results: [{ type: "GIVE_ITEM", payload: { itemId: "magic_tonics", qty: 1 } }, { type: "GRANT_MILESTONE", payload: { id: "brother_found" } }, END] }]
    }], { scene: { hold: 1.8 }, play: [[0, "hero", "walk", "wagon"], [0.9, "wagon", "glow", "150, 110, 255", 2.4], [1, "wagon", "sfx", "gemChime", 0.4], [1.2, "hero", "mark", "!"]] }),

    // ---- the dead man ----
    body: stage("He has been dead for days; the cold has kept him. His boots are good and his hands are soft. A ring glints on one swollen finger, sunk deep in the flesh.", [
        {
            text: "[DEX] Work the ring off his hand.",
            type: "skill_check", attribute: "dexterity", threshold: 11,
            failureKeeps: RING_SNAPPED, unlessKept: RING_SNAPPED,
            successOutcomes: ringFinds,
            failureOutcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "bone_snap" } }] }]
        },
        journal,
        { text: "Leave the dead in peace.", outcomes: [{ weight: 100, results: [END] }] }
    ], { scene: { hold: 1.2 }, play: [[0, "hero", "walk", "man"], [0.8, "man", "glow", "255, 214, 130", 1.6]] }),
    // the same man, but the ring hangs loose on a finger the cold has shrunk: it comes away with no roll at all
    body_loose: stage("He has been dead for days; the cold has kept him. His boots are good and his hands are soft. The flesh has shrunk on his fingers, and the ring hangs loose on one of them.", [
        { text: "Slip the ring from his finger.", outcomes: ringFinds },
        journal,
        { text: "Leave the dead in peace.", outcomes: [{ weight: 100, results: [END] }] }
    ], { scene: { hold: 1.2 }, play: [[0, "hero", "walk", "man"], [0.8, "man", "glow", "255, 214, 130", 1.6]] }),
    ...ringStages,
    bone_snap: stage("",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm", scene: { hold: 3.2, auto: true }, play: [[0, "hero", "shake", 0.8], [0.8, "hero", "sfx", "twigSnap", 1], [0.8, "camera", "jolt"], [0.9, "hero", "back", ["hero", -1, 0]], [1.6, "steed1", "sfx", "shackledSteedCry", 1], [1.8, "hero", "mark", "!"], [2.0, "steed1", "come", [8, -3], "hero"], [2.2, "steed2", "come", [8, 1], "hero"], [2.5, "steed3", "come", [7, 4], "hero"]] }),
    journal: stage("The last page is written in a shaking hand. \"We left the town at night. They laughed at nothing, never slept, and looked at us as though we were meat. They were not themselves. I am no longer sure they are still men. Somebody must find out what happened to them.\"", [
        {
            text: "Find out what happened to them.",
            outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId: QUEST } }, END] }]
        },
        { text: "Leave the journal with him.", outcomes: [{ weight: 100, results: [END] }] }
    ], { scene: { hold: 0.6 }, play: [[0, "hero", "walk", "man"], [0.4, "hero", "sfx", "pickupSound", 0.6]] }),

    // ---- the herd ----
    hunt: stage("",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm", scene: { hold: 4.6, auto: true }, play: [[0, "steed1", "show", [10, -1]], [0, "steed2", "show", [11, 1]], [0, "steed3", "show", [10, 3]], [0.1, "hero", "walk", [6, 1]], [0.3, "party", "walk", [5, 1]], [2.6, "steed1", "look", "hero"], [2.7, "steed2", "look", "hero"], [2.8, "steed3", "look", "hero"], [2.9, "steed1", "sfx", "shackledSteedCry", 1], [3, "hero", "mark", "!"], [3.5, "steed1", "run", "hero"], [3.6, "steed2", "run", "hero"], [3.7, "steed3", "run", "hero"]] }),
    steeds: stage("",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm", scene: { hold: 3, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.6, "wagon", "sfx", "twigSnap", 1], [0.6, "camera", "jolt"], [1.4, "steed1", "sfx", "shackledSteedCry", 1], [1.6, "hero", "mark", "!"], [1.8, "steed1", "come", [8, -3], "hero"], [2.0, "steed2", "come", [8, 1], "hero"], [2.3, "steed3", "come", [7, 4], "hero"]] }),
    strongbox_noise: stage("",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm", scene: { hold: 3.4, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.5, "hero", "shake", 0.8], [1, "wagon", "sfx", "gemChime", 1], [1, "camera", "jolt"], [1.8, "steed1", "sfx", "shackledSteedCry", 1], [2.0, "hero", "mark", "!"], [2.2, "steed1", "come", [8, -3], "hero"], [2.4, "steed2", "come", [8, 1], "hero"], [2.7, "steed3", "come", [7, 4], "hero"]] }),

    // ---- after the herd: the wagon at leisure (ruined_carriage_cleared) ----
    cleared: stage("The last of the steeds goes down in a tangle of chain. The plain is quiet. Nothing is left to hear you, and the wagon is yours to pick over at your leisure.", [
        brother,
        { text: "Search the wagon bed.", outcomes: searchFinds },
        {
            text: "Take your time over the strongbox.",
            outcomes: [{ weight: 1, results: [{ type: "ADVANCE_TIME", payload: { hours: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "strongbox_open" } }] }]
        },
        { text: "Search the dead man.", offerGroup: body("stuck"), unlessKept: RING_SNAPPED, outcomes: ringFinds },
        { text: "Search the dead man.", offerGroup: body("loose"), outcomes: ringFinds },
        journal
    ], { scene: { hold: 1 }, play: [[0, "camera", "on", "all"], [0.4, "hero", "look", "wagon"]] }),

    // ---- what a search turns up ----
    found_gold: stage("Under the seat, behind a loose board, sits a heavy purse sewn shut against thieves. Somebody's whole fortune, by the weight of it.", [{
        text: "Take it.",
        outcomes: [
            { weight: 3, results: [{ type: "MODIFY_CURRENCY", payload: { amount: 250 } }, LOOTED, END] },
            { weight: 1, results: [{ type: "MODIFY_CURRENCY", payload: { amount: 450 } }, LOOTED, END] }
        ]
    }], { scene: { hold: 1.8, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.8, "hero", "sfx", "coinsJingle", 0.8], [0.8, "hero", "mark", "!"]] }),
    found_valuables: stage("Crates stacked under the canvas held a merchant's best, wrapped in oilcloth and untouched by the rain.", [{
        text: "Take what you can carry.",
        outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "ruined_carriage_valuables", minRolls: 2, maxRolls: 3 } }, LOOTED, END] }]
    }], { scene: { hold: 1.8, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.8, "hero", "sfx", "pickupSound", 0.8], [0.8, "hero", "mark", "!"]] }),
    strongbox_open: stage("The lock gives with a crack. The strongbox is full: coins to the brim, a sealed draught glowing amber in its straw, Shmindolyn's mark on the wax, and a merchant's papers wrapped around something heavier.", [{
        text: "Empty it.",
        outcomes: [{ weight: 1, results: [
            { type: "MODIFY_CURRENCY", payload: { amount: 350 } },
            { type: "GIVE_ITEM", payload: { itemId: "shmindolyns_draught", qty: 1 } },   // forgets the last Insight learned
            { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "ruined_carriage_valuables", rolls: 1 } },
            LOOTED, END
        ] }]
    }], { scene: { hold: 2.4, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.5, "wagon", "sfx", "lockClick", 1], [1, "wagon", "sfx", "chestOpen", 1], [1, "wagon", "glow", "255, 200, 110", 2], [1.2, "hero", "mark", "!"]] }),

    // ---- a hurt hand ----
    splinters: stage("", [{
        text: "Pull your hand free and back away.",
        outcomes: [{ weight: 1, results: [{ type: "MODIFY_VITALS", payload: { hp: -15, isPercentageOfMax: true, damageType: "pierce" } }, END] }]
    }], { scene: { hold: 2.2, auto: true }, play: [[0, "hero", "walk", "wagon"], [0.6, "wagon", "sfx", "twigSnap", 1], [0.7, "hero", "shake", 0.8], [0.7, "camera", "jolt"], [1.2, "hero", "back", [0, 0]]] })
};

// it is acted out on the map, where it happens (story/staging/staging.js): the wagon, the dead man by it (on the carriages that have one) and the herd
const CAST = { wagon: { met: true }, man: { sprite: "wagonerSprite", at: ["wagon", 0, 2], dead: true, facing: "LEFT", group: { ...BODY, not: "none" } } };
const STEED = { sprite: "shackledSteedSprite", frame: { w: 64, h: 64, feetPad: 1 } };

export const ruinedCarriage = {
    id: "ruined_carriage",
    title: TITLE,
    imageSheet: "encounter_ruined_carriage",
    initialStage: "discovery",
    ambience: "battlefieldWind",
    cast: { ...CAST, steed1: { ...STEED, at: [8, -3], out: true }, steed2: { ...STEED, at: [8, 1], out: true }, steed3: { ...STEED, at: [7, 4], out: true } },
    stages
};

/* Played when the herd is beaten (START_BATTLE afterVictory): the same carriage, searched with nobody left to hear. */
export const ruinedCarriageCleared = {
    ...ruinedCarriage,
    id: "ruined_carriage_cleared",
    keepAs: "ruined_carriage",   // the same carriage: its dead man, his journal and a snapped ring are remembered as they were
    initialStage: "cleared",
    cast: { ...CAST, steed1: { ...STEED, at: [4, -3], dead: true }, steed2: { ...STEED, at: [3, 4], dead: true, facing: "RIGHT" }, steed3: { ...STEED, at: [7, 4], out: true } }
};
