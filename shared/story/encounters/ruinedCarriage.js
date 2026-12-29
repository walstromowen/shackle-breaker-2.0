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
export const RINGS = Object.entries(ItemDefinitions).filter(([, d]) => d.type === "accessory" && /\b(ring|signet)$/i.test(d.name)).map(([id]) => id);
const ringFinds = RINGS.map((id) => ({ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: `ring_${id}` } }] }));
const ringStages = Object.fromEntries(RINGS.map((id) => [`ring_${id}`, stage(RING_WORDS[id] || RING_TEXT, [{
    text: id === "royal_guards_signet" ? "Take the signet and go." : "Take it and go.",
    outcomes: [{ weight: 1, results: [{ type: "GIVE_ITEM", payload: { itemId: id, qty: 1 } }, LOOTED, END] }]
}])]));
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

const stages = {
    discovery: stage("A covered wagon stands abandoned in the tall grass, its canvas stained and its team long gone. The traces hang empty, ending in links of black iron. Fresh hoofprints circle the wagon.", [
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
    ]),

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
    ]),
    // the same man, but the ring hangs loose on a finger the cold has shrunk: it comes away with no roll at all
    body_loose: stage("He has been dead for days; the cold has kept him. His boots are good and his hands are soft. The flesh has shrunk on his fingers, and the ring hangs loose on one of them.", [
        { text: "Slip the ring from his finger.", outcomes: ringFinds },
        journal,
        { text: "Leave the dead in peace.", outcomes: [{ weight: 100, results: [END] }] }
    ]),
    ...ringStages,
    bone_snap: stage("The finger will not give up the ring. You pull harder, and the bone snaps as loud as a branch. Out in the grass, chains rattle.",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm" }),
    journal: stage("The last page is written in a shaking hand. \"We left the town at night. They laughed at nothing, never slept, and looked at us as though we were meat. They were not themselves. I am no longer sure they are still men. Somebody must find out what happened to them.\"", [
        {
            text: "Find out what happened to them.",
            outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId: QUEST } }, END] }]
        },
        { text: "Leave the journal with him.", outcomes: [{ weight: 100, results: [END] }] }
    ]),

    // ---- the herd ----
    hunt: stage("You follow the hoofprints out into the grass. They do not go far. The steeds stand in a ring with their heads down, iron dragging from their legs, and as one they lift their heads and look at you.",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm" }),
    steeds: stage("A board splits with a crack like a whip. Out in the grass something answers: a scream that is not quite a horse's. Black iron rattles as the shackled steeds come back for their wagon.",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm" }),
    strongbox_noise: stage("The lid holds, but the iron bands ring out across the plain like a bell. Out in the grass, heads come up. Chains rattle, and the shackled steeds come running.",
        fightTheHerd, { image: STEEDS_IMG, bgm: "plainsBattleBgm" }),

    // ---- after the herd: the wagon at leisure (ruined_carriage_cleared) ----
    cleared: stage("The last of the steeds goes down in a tangle of chain. The plain is quiet. Nothing is left to hear you, and the wagon is yours to pick over at your leisure.", [
        { text: "Search the wagon bed.", outcomes: searchFinds },
        {
            text: "Take your time over the strongbox.",
            outcomes: [{ weight: 1, results: [{ type: "ADVANCE_TIME", payload: { hours: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "strongbox_open" } }] }]
        },
        { text: "Search the dead man.", offerGroup: body("stuck"), unlessKept: RING_SNAPPED, outcomes: ringFinds },
        { text: "Search the dead man.", offerGroup: body("loose"), outcomes: ringFinds },
        journal
    ]),

    // ---- what a search turns up ----
    found_gold: stage("Under the seat, behind a loose board, sits a heavy purse sewn shut against thieves. Somebody's whole fortune, by the weight of it.", [{
        text: "Take it.",
        outcomes: [
            { weight: 3, results: [{ type: "MODIFY_CURRENCY", payload: { amount: 250 } }, LOOTED, END] },
            { weight: 1, results: [{ type: "MODIFY_CURRENCY", payload: { amount: 450 } }, LOOTED, END] }
        ]
    }]),
    found_valuables: stage("Crates stacked under the canvas held a merchant's best, wrapped in oilcloth and untouched by the rain.", [{
        text: "Take what you can carry.",
        outcomes: [{ weight: 1, results: [{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "ruined_carriage_valuables", minRolls: 2, maxRolls: 3 } }, LOOTED, END] }]
    }]),
    strongbox_open: stage("The lock gives with a crack. The strongbox is full: coin to the brim, a sealed draught glowing amber in its straw, Shmindolyn's mark on the wax, and a merchant's papers wrapped around something heavier.", [{
        text: "Empty it.",
        outcomes: [{ weight: 1, results: [
            { type: "MODIFY_CURRENCY", payload: { amount: 350 } },
            { type: "GIVE_ITEM", payload: { itemId: "shmindolyns_draught", qty: 1 } },   // forgets the last Insight learned
            { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "ruined_carriage_valuables", rolls: 1 } },
            LOOTED, END
        ] }]
    }]),

    // ---- a hurt hand ----
    splinters: stage("A rotten board gives way under your hand, and splinters drive deep into your palm. Whatever was under it, the rain has had it.", [{
        text: "Pull your hand free and back away.",
        outcomes: [{ weight: 1, results: [{ type: "MODIFY_VITALS", payload: { hp: -15, isPercentageOfMax: true, damageType: "pierce" } }, END] }]
    }])
};

export const ruinedCarriage = {
    id: "ruined_carriage",
    title: TITLE,
    imageSheet: "encounter_ruined_carriage",
    initialStage: "discovery",
    ambience: "battlefieldWind",
    stages
};

/* Played when the herd is beaten (START_BATTLE afterVictory): the same carriage, searched with nobody left to hear. */
export const ruinedCarriageCleared = {
    ...ruinedCarriage,
    id: "ruined_carriage_cleared",
    keepAs: "ruined_carriage",   // the same carriage: its dead man, his journal and a snapped ring are remembered as they were
    initialStage: "cleared"
};
