/* The Mad of Vicus Paludis (PALUDIS_MADMAN and PALUDIS_MADWOMAN in mapObjectDefinitions.js): the governor has given them up for lost, and the watch lets them be, so they walk the streets of
   the town by day and night (world/paludis.js MAD). Lost in what they are doing, they see only 4 tiles ahead, in a cone the way they face.

   Walked up to from behind, each has something of their own going on, and three ways to deal with it that no one else has:
     paludis_mad_man     he knocks at every door and thanks nobody. Tell him they are asleep [ATN] and he goes off on tiptoe; send him to the watch, who have more doors [INT];
                         or a quiet end [STR].
     paludis_mad_woman   she counts the lit windows and never gets past four. Count with her [ATN]; take the knife from her belt while she counts [DEX]; or a quiet end [STR].
   A failed roll and they turn on you. Seen first (.._sees), there is only the fight. The narrator only (voiceLines.js). */
const TITLE = "Vicus Paludis", HUMANOID = { type: "has_tag", tag: "HUMANOID" }, BGM = "plainsBattleBgm";
const LAUGHS = { col: 5, row: 0 }, DEAD = { sheet: "encounterGovernorsLetter", col: 1, row: 0 };
const toStage = (stageId) => [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const GONE = { type: "DESTROY_OBJECT" }, LOOT = { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "madman_drops", rolls: 1 } };
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: { col: 0, row: 0 }, text, decisions, ...extra });
const roll = (tag, attribute, threshold, text, won, extra = {}) => ({ text: `[${tag}] ${text}`, type: "skill_check", attribute, threshold, conditions: [HUMANOID], successOutcomes: toStage(won), failureOutcomes: toStage("turned"), ...extra });
const fight = (enemy) => [{ weight: 100, results: [GONE, { type: "START_BATTLE", payload: { enemies: [{ id: enemy }], bgm: BGM } }] }];

/* one of them: the entity, what is heard of them, what they are doing (its text, its choices, its play), and the stages those choices lead to */
const mad = (id, enemy, sheet, cry, unseen, ways) => {
    const cast = { mad: { met: true } }, common = { title: TITLE, imageSheet: sheet, cast };   // (acted out on the map, where it happens: story/staging/staging.js)
    return [
        { id, ...common, initialStage: "unseen", stages: {
            unseen: stage(unseen.text, [...unseen.rolls, { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] }, { text: "Walk on.", outcomes: end() }],
                { bgm: "aDisturbingSightBgm", scene: { hold: 1.2 }, play: [[0, "mad", "look", "away"], ...unseen.play] }),
            ...ways,
            quiet: stage("", [{ text: "Search the body.", outcomes: end([{ type: "RECORD_KILL", payload: { enemyId: enemy, amount: 1 } }, LOOT, GONE]) }],
                { image: DEAD, tone: "blood", scene: { hold: 3.2, auto: true }, play: [[0, "hero", "walk", "mad"], [0.7, "mad", "shake", 1.1], [0.7, "hero", "shake", 1.1], [1.8, "mad", "fall"], [2.5, "hero", "look", "mad"]] }),
            turned: stage("", [{ text: "Fight.", outcomes: fight(enemy) }],
                { image: LAUGHS, tone: "blood", bgm: BGM, scene: { hold: 2, auto: true }, play: [[0, "hero", "sfx", "twigSnap", 0.6], [0.4, "mad", "look", "hero"], [0.5, "mad", "sfx", cry, 0.7], [0.6, "mad", "mark", "!"], [1, "mad", "hop"]] })
        } },
        { id: `${id}_sees`, ...common, initialStage: "spotted", stages: {
            spotted: stage("", [{ text: "Draw your weapon.", outcomes: fight(enemy) }],
                { image: LAUGHS, bgm: BGM, scene: { hold: 1.6, auto: true }, play: [[0, "mad", "look", "hero"], [0, "mad", "mark", "!"], [0.2, "mad", "sfx", cry, 0.7], [0.5, "hero", "look", "mad"], [0.6, "mad", "hop"], [0.8, "party", "walk", "hero"]] })
        } }
    ];
};

export const PALUDIS_MAD = [
    ...mad("paludis_mad_man", "MAD_MAN", "madmanPortrait", "madmanCry", {
        text: "He goes from door to door, and knocks at every one. Nobody answers. He laughs, says thank you, and goes on to the next.",
        rolls: [
            roll("ATN", "attunement", 12, "Tell him that they are all asleep.", "asleep", { corruption: -1 }),
            roll("INT", "intelligence", 12, "Tell him the guards have a door he has not tried.", "sent"),
            roll("STR", "strength", 13, "An arm around his throat, until the laughing stops.", "quiet", { corruption: 2 })
        ],
        play: [[0.3, "mad", "hop"], [0.7, "mad", "hop"], [1, "mad", "mark", "..."]]
    }, {
        asleep: stage("", [{ text: "Let him go.", outcomes: end([GONE]) }], { scene: { hold: 4, auto: true }, play: [[0, "hero", "mark", "..."], [0.7, "mad", "look", "hero"], [1.3, "mad", "mark", "..."], [2.1, "mad", "walk", "off"]] }),
        sent: stage("", [{ text: "Go on.", outcomes: end([GONE]) }], { image: LAUGHS, scene: { hold: 3.6, auto: true }, play: [[0, "hero", "mark", "..."], [0.8, "mad", "mark", "!"], [1, "mad", "sfx", "madmanCry", 0.5], [1.4, "mad", "run", "off"]] })
    }),
    ...mad("paludis_mad_woman", "MAD_WOMAN", "madwomanPortrait", "madwomanCry", {
        text: "She is counting the windows that still have a light in them. She gets as far as four, laughs, and begins again.",
        rolls: [
            roll("ATN", "attunement", 12, "Count with her.", "counted", { corruption: -1 }),
            roll("DEX", "dexterity", 13, "Take the knife from her belt before she gets to four.", "robbed"),
            roll("STR", "strength", 13, "A hand over her mouth, and hold on.", "quiet", { corruption: 2 })
        ],
        play: [[0.3, "mad", "mark", "..."], [1, "mad", "hop"]]
    }, {
        counted: stage("You get to nine together. There are only nine. She stands looking at the last one for a while.", [{ text: "Leave her to it.", outcomes: end([GONE]) }],
            { scene: { hold: 2.4 }, play: [[0, "hero", "walk", "mad"], [0.8, "hero", "look", "UP"], [0.9, "mad", "look", "UP"], [1.4, "mad", "mark", "..."]] }),
        robbed: stage("", [{ text: "Keep the knife, and go on.", outcomes: end([LOOT, GONE]) }],
            { image: { col: 1, row: 0 }, scene: { hold: 3.8, auto: true }, play: [[0, "hero", "walk", "mad"], [0.7, "hero", "hop"], [1.1, "hero", "back", [-2, 0]], [1.9, "mad", "mark", "?"], [2.4, "mad", "walk", "off"]] })
    })
];
