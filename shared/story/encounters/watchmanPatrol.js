/* A Watchman on his Round (WATCHMAN_PATROL in mapObjectDefinitions.js): one of the watch that keeps the streets of Vicus Paludis while somebody means to slip through them
   ("The Groveler", sneaking in: world/paludis.js), a crossbow over his arm and a list of names in his hand. He sees 5 tiles ahead of him, in a cone the way he faces.

     unseen      walked up to from behind: choke him into silence [STR], cut the string of his crossbow [DEX] (he is no good to anyone without it, and goes to have it mended),
                 call out a name from his list, as a voice in an alley would [INT], switch who goes first, or let him pass. A failed roll and he turns on you.
     choked      a quiet kill: search the body.
     unstrung    he finds it out a street later, and goes.
     called      he goes after the name.
     turned      the fight.
   watchman_spots_you: seen first, there is only the fight. The narrator only (voiceLines.js). */
const TITLE = "A Watchman on his Round";
const IMG = { col: 0, row: 0 };
const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
const BGM = "plainsBattleBgm";
const toStage = (stageId) => [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const fight = () => [{ weight: 100, results: [
    { type: "DESTROY_OBJECT" },
    { type: "START_BATTLE", payload: { enemies: [{ id: "WATCHMAN" }], bgm: BGM } }
] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const check = (text, attribute, threshold, success, extra = {}) => ({ text, type: "skill_check", attribute, threshold, conditions: [HUMANOID], successOutcomes: toStage(success), failureOutcomes: toStage("turned"), ...extra });

export const watchmanPatrol = {
    id: "watchman_patrol",
    title: TITLE,
    imageSheet: "watchmanPortrait",
    initialStage: "unseen",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true } },
    stages: {
        unseen: stage("A watchman stands with his back to you, a crossbow over his arm. He is reading names off a list, one house at a time. Most of them are crossed out.",
            [
                check("[STR] An arm around his throat, until he stops moving.", "strength", 13, "choked", { corruption: 2 }),
                check("[DEX] Cut the string of his crossbow.", "dexterity", 13, "unstrung"),
                check("[INT] Call one of the names from the next alley.", "intelligence", 12, "called"),
                { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] },
                { text: "Let him pass.", outcomes: end() }
            ], { bgm: "aDisturbingSightBgm", scene: { hold: 1 }, play: [[0, "man", "look", "away"], [0.5, "man", "mark", "..."]] }),
        choked: stage("",
            [{
                text: "Search the body.",
                outcomes: end([
                    { type: "RECORD_KILL", payload: { enemyId: "WATCHMAN", amount: 1 } },
                    { type: "MODIFY_CURRENCY", payload: { amount: 14 } },
                    { type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 1 } },
                    { type: "DESTROY_OBJECT" }
                ])
            }], { tone: "blood", scene: { hold: 3.2, auto: true }, play: [[0, "hero", "walk", "man"], [0.7, "man", "shake", 1.1], [0.7, "hero", "shake", 1.1], [1.8, "man", "fall"], [2.5, "hero", "look", "man"]] }),
        unstrung: stage("",
            [{ text: "Keep the string, and go on.", outcomes: end([{ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "watchman_drops", rolls: 1 } }, { type: "DESTROY_OBJECT" }]) }],
            { scene: { hold: 4, auto: true }, play: [[0, "hero", "walk", "man"], [0.6, "hero", "hop"], [0.7, "hero", "sfx", "twigSnap", 0.5], [1.1, "hero", "back", [-2, 0]], [1.8, "man", "mark", "?"], [2.4, "man", "walk", "off"]] }),
        called: stage("",
            [{ text: "Go on.", outcomes: end([{ type: "DESTROY_OBJECT" }]) }],
            { scene: { hold: 3.8, auto: true }, play: [[0, "hero", "mark", "..."], [0.9, "man", "mark", "!"], [1.5, "man", "run", "off"]] }),
        turned: stage("",
            [{ text: "Fight.", outcomes: fight() }], { tone: "blood", bgm: BGM, scene: { hold: 1.8, auto: true }, play: [[0, "hero", "sfx", "twigSnap", 0.7], [0.4, "man", "look", "hero"], [0.4, "man", "mark", "!"], [1, "man", "back", [2, 0]]] })
    }
};

/* A watchman who sees you first (from the front or the sides, in his 5 tiles of sight): nothing left but the fight. */
export const watchmanSpotsYou = {
    id: "watchman_spots_you",
    title: TITLE,
    imageSheet: "watchmanPortrait",
    initialStage: "spotted",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true } },
    stages: {
        spotted: stage("", [{ text: "Draw your weapon.", outcomes: fight() }], {
            displayText: "Seen", bgm: BGM, scene: { hold: 1.6, auto: true },
            play: [[0, "man", "look", "hero"], [0, "man", "mark", "!"], [0.3, "man", "sfx", "watchmanCry", 0.6], [0.6, "hero", "look", "man"], [0.8, "party", "walk", "hero"]] })
    }
};
