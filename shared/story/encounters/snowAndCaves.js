/* Five things met by chance in the cold and under the ground, their pictures drawn for them (story/encounterPoses.js: the sets `cold` and
   `caves`). world/biomeDefinitions.js lists them:

     hermits_fire      the snowy mountains   an old hermit by a fire that gives no heat: sit with him, share what you have, or take what is his
     iced_patrol       the snowy mountains   a Panzerian warrior frozen where he stood, a mace still in his hand: chip it out, thaw him, or let him be
     under_the_ice     the snowy mountains and the ice caves   something long turns under the ice you are standing on
     lamp_in_the_dark  every cave            a man alone in a dead-end tunnel, sure that his lamp is lit
     webbed_chest      every cave            a chest hung in web, with its owner somewhere above it

   Each has a way through for the strong, the quick and the clever, a kind choice or a cruel one where there is one to make (`corruption`), and a fight
   only when it goes wrong or is asked for. Finds are one roll of the place's own loot table. */
import { toStage, END, byAbility } from './stageKit.js';

const HERMIT = { sheet: "rimeHermitPortrait", col: 0, row: 0 }, FIRE = { sheet: "encounter_bonfire", col: 0, row: 0 }, ASHES = { sheet: "encounter_bonfire", col: 1, row: 0 };
const WARRIOR = { sheet: "frostbittenWarriorPortrait", col: 0, row: 0 }, WARRIOR_BACK = { sheet: "frostbittenWarriorPortrait", col: 0, row: 4 };
const COIL = { sheet: "iceCoilPortrait", col: 0, row: 0 }, COIL_AWAY = { sheet: "iceCoilPortrait", col: 0, row: 4 };
const LOST = { sheet: "magicAddictPortrait", col: 0, row: 0 }, LOST_WILD = { sheet: "magicAddictPortrait", col: 0, row: 1 };
const SPIDER = { sheet: "caveSpiderPortrait", col: 0, row: 0 };
const CHEST = { sheet: "encounter_treasure_chest", col: 0, row: 0 }, CHEST_OPEN = { sheet: "encounter_treasure_chest", col: 1, row: 0 };
const cave = (col, row) => ({ sheet: "encounter_cave_in", col, row }), tracks = (col, row) => ({ sheet: "encounter_tracks_in_the_snow", col, row });

const SNOW_BGM = "snowyMountainsBattleBgm", CAVE_BGM = "caveBattleBgm";
const loot = (rolls = 1) => ({ type: "ROLL_LOOT_TABLE", payload: { lootTableId: "biome_default", rolls } });
const give = (itemId, qty = 1) => ({ type: "GIVE_ITEM", payload: { itemId, qty } });
const spend = (itemId, qty = 1) => ({ type: "REMOVE_ITEM", payload: { itemId, qty } });
const vitals = (payload) => ({ type: "MODIFY_VITALS", payload });
const hurt = (pct) => vitals({ hp: -pct, stamina: 0, insight: 0, isPercentageOfMax: true, bypassDefense: true });
const fight = (enemies, bgm) => ({ type: "START_BATTLE", payload: { enemies: enemies.map(id => ({ id })), bgm } });
const end = (text, ...results) => [{ text, outcomes: [{ weight: 100, results: [...results, END] }] }];
const battle = (text, enemies, bgm) => [{ text, outcomes: [{ weight: 100, results: [fight(enemies, bgm)] }] }];
const check = (tag, text, attribute, threshold, won, lost, more = {}) => ({ text: `[${tag}] ${text}`, type: "skill_check", attribute, threshold, successOutcomes: toStage(won), failureOutcomes: toStage(lost), ...more });
const SWITCH = { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] };

export const hermitsFire = {
    id: "hermits_fire",
    title: "The Hermit's Fire",
    imageSheet: "encounter_bonfire",
    initialStage: "discovery",
    tone: "cold",
    ambience: "snowWind",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        old: { picture: { sheet: "sceneHermit", col: 0, row: 0, size: 64 }, at: [3, 0] },
        fire: { picture: { sheet: "sceneColdfire", col: 0, row: 0, size: 64, frames: 4, fps: 7 }, at: [2, 0] },
        seat: { here: true, at: [2, 1] }
    },
    stages: {
        discovery: {
            displayText: "A Light in the Snow",
            image: FIRE,
            text: "A fire burns on the open slope, with no wood under it and no smoke above. The snow beside it has not melted. An old man sits there with his palms held out to the flames.",
            scene: { hold: 1.8 },
            play: [[0.3, "fire", "glow", "120, 190, 255"], [0.6, "camera", "on", "fire"], [1.2, "hero", "mark", "?"]],
            decisions: [
                { text: "Sit down beside him.", corruption: -1, outcomes: toStage("beside_him") },
                check("INT", "Study the fire from a distance.", "intelligence", 11, "cold_fire", "seen"),
                { text: "Leave him to it.", outcomes: toStage("walk_on") },
                SWITCH
            ]
        },
        beside_him: {
            displayText: "The Rime Hermit",
            image: HERMIT,
            text: "\"Forty winters. It was warm, the first night.\"",
            scene: { hold: 1.4 },
            play: [[0, "hero", "walk", "seat"], [1.2, "hero", "look", "fire"]],
            decisions: [
                { text: "[Healing Herb] Brew him something hot.", corruption: -3, conditions: [{ type: "has_item", itemId: "healing_herb", qty: 1 }], outcomes: [{ weight: 100, results: [spend("healing_herb"), { type: "ADVANCE_STAGE", payload: { stageId: "something_hot" } }] }] },
                check("ATN", "Ask what the fire is made of.", "attunement", 12, "the_lesson", "turns_on_you"),
                { text: "Take the bundle at his feet and go.", corruption: 3, outcomes: toStage("turns_on_you") },
                { text: "Say goodnight and go on.", outcomes: toStage("walk_on") }
            ]
        },
        something_hot: {
            displayText: "Something Hot",
            tone: "gold",
            image: HERMIT,
            text: "\"I felt that. I did.\" [pause] \"Take it. I only kept it to have something to keep.\"",
            scene: { hold: 0.8 },
            play: [[0.2, "hero", "look", "old"], [0.5, "old", "hop"], [0.7, "old", "mark", "heart"]],
            decisions: end("Take it, and wish him well.", loot(2))
        },
        cold_fire: {
            displayText: "A Cold Fire",
            image: FIRE,
            text: "It is no fire at all, but magic with the warmth gone out of it, feeding on him a little at a time.",
            scene: { hold: 1.4 },
            play: [[0, "hero", "back", [-1, 0]], [0.6, "fire", "glow", "160, 220, 255"], [1, "hero", "mark", "..."]],
            decisions: [{ text: "Go down to him.", outcomes: [{ weight: 100, results: [vitals({ hp: 0, stamina: 0, insight: 25, isPercentageOfMax: true }), { type: "ADVANCE_STAGE", payload: { stageId: "beside_him" } }] }] }]
        },
        the_lesson: {
            displayText: "What It Is Made Of",
            tone: "arcane",
            image: HERMIT,
            text: "\"Of what I would not let go.\"",
            scene: { hold: 0.4 },
            play: [[0.2, "hero", "look", "old"], [1.6, "fire", "glow", "255, 170, 90", 3], [1.8, "party", "glow", "255, 170, 90", 2]],
            decisions: end("Thank him, and go on rested.", vitals({ hp: 25, stamina: 50, insight: 50, isPercentageOfMax: true, target: "entire_party" }))
        },
        seen: {
            displayText: "He Turns His Head",
            sfx: "ambushColdBreath",
            image: HERMIT,
            text: "\"Did you come to sit,\" [pause] \"or to see what I have?\"",
            scene: { hold: 0.8 },
            play: [[0, "old", "shake", 0.4], [0.2, "old", "mark", "!"], [0.4, "fire", "shake", 1]],
            decisions: [
                { text: "\"To sit.\"", outcomes: toStage("beside_him") },
                { text: "Draw your weapon.", corruption: 1, outcomes: toStage("turns_on_you") }
            ]
        },
        turns_on_you: {
            displayText: "The Fire Goes Out",
            tone: "blood",
            bgm: SNOW_BGM,
            image: ASHES,
            text: "",
            scene: { hold: 2.4, auto: true },
            play: [[0, "hero", "walk", "old"], [0.6, "fire", "gone"], [0.6, "fire", "glow", "0, 0, 0", 0.1], [0.7, "screen", "dark", 0.3, 0.75], [1, "old", "mark", "anger"], [1, "old", "sfx", "rimeHermitCry", 1], [1.2, "camera", "jolt"], [1.4, "hero", "back", [0, 0]]],
            decisions: battle("Defend yourselves!", ["RIME_HERMIT"], SNOW_BGM)
        },
        walk_on: {
            displayText: "The Slope",
            image: FIRE,
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "camera", "on", "fire"], [0.1, "hero", "back", "from"], [0.2, "party", "back", "from"], [1, "old", "mark", "..."]],
            decisions: end("Go on.")
        }
    }
};

export const icedPatrol = {
    id: "iced_patrol",
    title: "The Iced Patrol",
    imageSheet: "frostbittenWarriorPortrait",
    initialStage: "discovery",
    tone: "cold",
    ambience: "snowWind",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        ice: { picture: { sheet: "sceneIced", col: 0, row: 0, size: 64 }, at: [2, 0] },
        man: { sprite: "frostbittenWarriorSprite", at: [2, 0], out: true, facing: "UP" },
        pack: { picture: { sheet: "scenePack", col: 0, row: 0, size: 64 }, at: [2, 1], out: true }
    },
    stages: {
        discovery: {
            displayText: "A Man in the Ice",
            image: WARRIOR_BACK,
            text: "A Panzerian warrior stands in the drift with his back to you, cased in clear ice from helm to heel. He must have stopped to rest on his feet. There is a pack frozen to his side.",
            scene: { hold: 1.4 },
            play: [[0.4, "camera", "on", "ice"], [1, "hero", "mark", "?"]],
            decisions: [
                check("DEX", "Chip the pack out of the ice.", "dexterity", 12, "pack_out", "a_crack"),
                check("STR", "Break the ice off him.", "strength", 13, "broken_free", "a_crack"),
                { text: "[Torch] Thaw him out.", corruption: -2, conditions: [{ type: "has_item", itemId: "torch", qty: 1 }], outcomes: [{ weight: 100, results: [spend("torch"), { type: "ADVANCE_STAGE", payload: { stageId: "broken_free" } }] }] },
                byAbility("fireball", "INT", "intelligence", 9, "Hold the fire back, and thaw him slowly.", toStage("broken_free"), toStage("a_crack"), { corruption: -2 }),
                { text: "Let him stand his watch.", outcomes: toStage("left_standing") },
                SWITCH
            ]
        },
        pack_out: {
            displayText: "The Pack",
            tone: "gold",
            sfx: "pickupSound",
            image: tracks(3, 0),
            text: "Sliver by sliver the ice gives up the strap, then the pack. Inside are a dead man's rations and a dead patrol's pay, eight names scratched on the lid. Seven are crossed out.",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "ice"], [0.8, "ice", "sfx", "glassShatterSfx", 0.3], [0.9, "ice", "shake", 0.5], [1.4, "pack", "show"], [1.8, "hero", "look", "pack"]],
            decisions: end("Take it and go.", loot(1), { type: "MODIFY_CURRENCY", payload: { amount: 30 } })
        },
        broken_free: {
            displayText: "He Breathes",
            image: WARRIOR,
            text: "The ice comes away in plates. Under it, against all sense, the man draws a breath. His eyes find you, and then the empty snow where seven others ought to be.",
            scene: { hold: 4 },
            play: [[0, "hero", "walk", "ice"], [0.6, "ice", "shake", 0.8], [1.3, "ice", "sfx", "glassShatterSfx", 0.8], [1.4, "camera", "jolt"], [1.4, "ice", "gone"], [1.4, "man", "show"], [1.6, "man", "sfx", "ambushColdBreath", 0.9], [2.4, "man", "look", "hero"], [3, "man", "look", "away"], [3.2, "man", "mark", "?"]],
            decisions: [
                check("ATN", "\"They are gone. You can stand down.\"", "attunement", 12, "stands_down", "a_crack", { corruption: -2 }),
                { text: "Strike before he remembers himself.", corruption: 3, outcomes: toStage("a_crack") }
            ]
        },
        stands_down: {
            displayText: "Stood Down",
            tone: "gold",
            image: WARRIOR_BACK,
            text: "",
            scene: { hold: 4.6, auto: true },
            play: [[0.4, "man", "look", "hero"], [1, "man", "mark", "..."], [2, "pack", "show"], [2.6, "man", "walk", "off"]],
            decisions: end("Take up the pack.", loot(2))
        },
        a_crack: {
            displayText: "The Watch Ends",
            tone: "blood",
            bgm: SNOW_BGM,
            image: WARRIOR,
            text: "",
            scene: { hold: 2.4, auto: true },
            play: [[0, "ice", "shake", 0.6], [0.7, "ice", "sfx", "glassShatterSfx", 1], [0.7, "ice", "gone"], [0.7, "man", "show"], [0.8, "camera", "jolt"], [0.9, "man", "look", "hero"], [1, "man", "sfx", "frostbittenWarriorCry", 0.8], [1, "man", "mark", "anger"], [1.4, "man", "run", "hero"]],
            decisions: battle("Fight!", ["FROSTBITTEN_WARRIOR"], SNOW_BGM)
        },
        left_standing: {
            displayText: "Still on Watch",
            image: WARRIOR_BACK,
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "camera", "on", "ice"], [0.1, "hero", "back", "from"], [0.2, "party", "back", "from"], [1, "hero", "mark", "..."]],
            decisions: end("Go on.")
        }
    }
};

export const underTheIce = {
    id: "under_the_ice",
    title: "Under the Ice",
    imageSheet: "iceCoilPortrait",
    initialStage: "discovery",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        coil: { picture: { sheet: "sceneCoil", col: 0, row: 0, size: 96 }, at: [3, 0], out: true },
        pack: { picture: { sheet: "scenePack", col: 0, row: 0, size: 64 }, at: [6, 0], out: true }
    },
    stages: {
        discovery: {
            displayText: "Under the Ice",
            sfx: "rockThud",
            image: COIL_AWAY,
            text: "The ground booms under your feet. It is not ground at all, but ice with a little snow over it, and beneath it something long and pale slides by, turns, and comes back.",
            scene: { hold: 2.2 },
            play: [[0, "hero", "sfx", "rockThud", 0.8], [0.1, "camera", "jolt"], [0.5, "hero", "mark", "!"], [0.9, "hero", "look", "DOWN"], [1.6, "hero", "sfx", "rockThud", 0.5], [1.7, "camera", "jolt"]],
            decisions: [
                check("DEX", "Spread out and go softly.", "dexterity", 12, "softly", "it_breaks"),
                check("VIG", "Stand dead still until it loses you.", "vigor", 11, "still", "it_breaks"),
                { text: "Strike the ice, and have it out.", outcomes: toStage("called_up") },
                SWITCH
            ]
        },
        softly: {
            displayText: "One Step, Then Another",
            image: tracks(0, 0),
            text: "",
            scene: { hold: 4, auto: true },
            play: [[0, "hero", "walk", [2, 0]], [0.6, "party", "walk", [1, 0]], [1.4, "pack", "show"], [1.8, "hero", "walk", "pack"], [3.4, "hero", "look", "pack"]],
            decisions: end("Dig it out and go.", loot(1))
        },
        still: {
            displayText: "Nothing Here",
            image: COIL_AWAY,
            text: "",
            scene: { hold: 4, auto: true },
            play: [[0, "hero", "mark", "..."], [0.6, "hero", "sfx", "heartbeat", 0.8], [1.6, "camera", "jolt"], [2, "hero", "sfx", "heartbeat", 0.5], [3.4, "hero", "sfx", "restSfx", 0.4]],
            decisions: end("Get off the ice.")
        },
        it_breaks: {
            displayText: "It Breaks",
            effect: "shake",
            sfx: "rockThud",
            image: COIL,
            text: "The ice drops a hand's width and splits. You go in to the waist, and the water is so cold that it burns. Behind you the crack is still running, and something is following it.",
            scene: { hold: 1.6 },
            play: [[0, "hero", "sfx", "glassShatterSfx", 0.9], [0.1, "camera", "jolt"], [0.3, "hero", "sink", 22, 0.3], [0.5, "hero", "shake", 1.6], [0.7, "hero", "mark", "!"]],
            decisions: [{ text: "Haul yourself out!", outcomes: [{ weight: 100, results: [hurt(15), { type: "APPLY_STATUS_EFFECT", payload: { effectId: "wet", charges: 3 } }, { type: "ADVANCE_STAGE", payload: { stageId: "called_up" } }] }] }]
        },
        called_up: {
            displayText: "The Icecoil",
            tone: "blood",
            bgm: SNOW_BGM,
            image: COIL,
            text: "",
            scene: { hold: 2.4, auto: true },
            play: [[0, "hero", "sink", 0, 0.3], [0.3, "hero", "back", [-1, 0]], [0.7, "hero", "sfx", "glassShatterSfx", 1], [0.8, "coil", "show"], [0.8, "camera", "jolt"], [0.8, "coil", "shake", 0.6], [1, "coil", "sfx", "ambushColdBreath", 1], [1.2, "hero", "mark", "!"]],
            decisions: battle("Stand and fight!", ["ICECOIL"], SNOW_BGM)
        }
    }
};

export const lampInTheDark = {
    id: "lamp_in_the_dark",
    title: "A Lamp in the Dark",
    imageSheet: "encounter_cave_in",
    initialStage: "discovery",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        man: { sprite: "madmanSprite", at: [3, 0], facing: "DOWN" },
        lamp: { prop: "TENT_LANTERN", at: [3, 1] },
        rubble: { picture: { sheet: "sceneRubble", col: 0, row: 0, size: 64 }, at: [4, 0] }
    },
    stages: {
        discovery: {
            displayText: "A Voice Ahead",
            sfx: "whispers",
            sfxVolume: 0.4,
            image: cave(0, 0),
            text: "\"Four hundred and nine. Four hundred and ten.\"",
            scene: { hold: 0.6 },
            play: [[0, "man", "kneel"], [0.4, "camera", "on", "man"], [1, "man", "look", "DOWN"]],
            decisions: [
                { text: "[Torch] Light his lamp for him.", corruption: -3, conditions: [{ type: "has_item", itemId: "torch", qty: 1 }], outcomes: [{ weight: 100, results: [spend("torch"), { type: "ADVANCE_STAGE", payload: { stageId: "lamp_lit" } }] }] },
                byAbility("radiance", "ATN", "attunement", 7, "Let him see the light he is counting by.", toStage("lamp_lit"), toStage("lamp_out"), { corruption: -3 }),
                check("ATN", "Speak to him gently.", "attunement", 11, "he_listens", "lamp_out"),
                check("DEX", "Slip his satchel away while he counts.", "dexterity", 13, "satchel", "lamp_out", { corruption: 2 }),
                { text: "Go back the way you came.", outcomes: toStage("count_goes_on") },
                SWITCH
            ]
        },
        lamp_lit: {
            displayText: "Four Hundred and Eleven",
            tone: "gold",
            sfx: "glowSwell",
            image: LOST,
            text: "\"Oh. They stopped digging, then.\"",
            scene: { hold: 2.8 },
            play: [[0, "hero", "walk", "man"], [0.8, "lamp", "glow", "255, 190, 110"], [0.9, "man", "rise"], [1.6, "man", "look", "rubble"], [2.2, "man", "mark", "..."]],
            decisions: end("Show him the way out.", loot(2))
        },
        he_listens: {
            displayText: "He Listens",
            image: LOST,
            text: "\"They said to count, and they would be through before a thousand.\"",
            scene: { hold: 1 },
            play: [[0, "hero", "walk", "man"], [0.6, "man", "look", "hero"], [0.8, "man", "mark", "?"], ["+0.6", "man", "rise"], ["+1.2", "man", "look", "rubble"]],
            decisions: end("Work the seam, and lead him out.", give("iron_ore", 2), loot(1))
        },
        satchel: {
            displayText: "The Satchel",
            image: cave(1, 0),
            text: "\"Four hundred and thirty.\"",
            scene: { hold: 1.8 },
            play: [[0, "hero", "walk", "man"], [0.8, "hero", "hop"], [0.9, "hero", "sfx", "coinsJingle", 0.4], [1.3, "hero", "back", [0, 0]]],
            decisions: end("Take it and go.", loot(1))
        },
        lamp_out: {
            displayText: "Who Put Out the Lamp?",
            tone: "blood",
            bgm: CAVE_BGM,
            image: LOST_WILD,
            text: "\"Who put it out?\" [pause] \"Who put it OUT?\"",
            scene: { hold: 0.8 },
            play: [[0, "man", "look", "lamp"], [0.3, "man", "mark", "?"], ["+0", "man", "rise"], ["+0.5", "man", "look", "hero"], ["+0.5", "man", "mark", "anger"], ["+0.8", "man", "sfx", "magicAddictCry", 1], ["+0.9", "man", "run", "hero"]],
            decisions: battle("Hold him off!", ["MAGIC_ADDICT"], CAVE_BGM)
        },
        count_goes_on: {
            displayText: "The Count Goes On",
            image: cave(2, 0),
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "camera", "on", "man"], [0.2, "hero", "back", "from"], [0.3, "party", "back", "from"], [1.6, "man", "mark", "..."]],
            decisions: end("Go on.")
        }
    }
};

export const webbedChest = {
    id: "webbed_chest",
    title: "The Webbed Chest",
    imageSheet: "encounter_treasure_chest",
    initialStage: "discovery",
    tone: "cold",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        web: { picture: { sheet: "sceneWebsack", col: 0, row: 0, size: 64 }, at: [2, 0] },
        chest: { prop: "WOODEN_CHEST", at: [2, 0], out: true },
        spider1: { picture: { sheet: "sceneSpider", col: 0, row: 0, size: 64 }, at: [3, -1], out: true },
        spider2: { picture: { sheet: "sceneSpider", col: 0, row: 0, size: 64 }, at: [3, 1], out: true }
    },
    stages: {
        discovery: {
            displayText: "A Chest in the Web",
            image: CHEST,
            text: "A chest stands on a ledge, wrapped so thick in web that it looks like something asleep. Threads run from it into the dark overhead. One of them is trembling, though there is no wind down here.",
            scene: { hold: 1.8 },
            play: [[0.4, "camera", "on", "web"], [1, "web", "shake", 0.8], [1.4, "hero", "mark", "?"]],
            decisions: [
                check("DEX", "Cut it free, thread by thread.", "dexterity", 13, "cut_free", "the_owner"),
                check("INT", "Work out which thread is the alarm.", "intelligence", 12, "cut_free", "the_owner"),
                { text: "[Torch] Burn the web.", conditions: [{ type: "has_item", itemId: "torch", qty: 1 }], outcomes: [{ weight: 100, results: [spend("torch"), { type: "ADVANCE_STAGE", payload: { stageId: "burned" } }] }] },
                byAbility("fireball", "INT", "intelligence", 9, "Burn it in one breath.", toStage("burned"), toStage("the_owner")),
                { text: "It is not worth it.", outcomes: toStage("left_it") },
                SWITCH
            ]
        },
        cut_free: {
            displayText: "Not a Tremor",
            tone: "gold",
            image: CHEST_OPEN,
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "web"], [0.8, "hero", "sfx", "quickStabSfx", 0.3], [1.2, "web", "gone"], [1.2, "chest", "show"], [1.8, "chest", "become", "WOODEN_CHEST_OPEN"], [1.8, "chest", "sfx", "chestOpen", 0.7]],
            decisions: end("Empty it, quietly.", loot(2), { type: "MODIFY_CURRENCY", payload: { amount: 20 } })
        },
        burned: {
            displayText: "Up It Goes",
            effect: "flash",
            image: SPIDER,
            text: "",
            scene: { hold: 3.4, auto: true },
            play: [[0, "hero", "back", [-1, 0]], [0.3, "web", "glow", "255, 150, 60", 1.4], [0.4, "web", "sfx", "burnSfx", 0.9], [0.6, "web", "gone"], [0.6, "chest", "show"], [0.8, "spider1", "show"], [0.8, "spider2", "show"], [1.2, "spider1", "run", "off"], [1.2, "spider2", "run", "off"], [2.4, "chest", "become", "WOODEN_CHEST_OPEN"], [2.4, "chest", "sfx", "chestCreak", 0.7]],
            decisions: end("Take what is left.", loot(1))
        },
        the_owner: {
            displayText: "The Owner",
            tone: "blood",
            bgm: CAVE_BGM,
            image: cave(1, 1),
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "web", "shake", 0.8], [0.7, "spider1", "drop", [2, -1]], [1, "spider2", "drop", [2, 1]], [1, "camera", "jolt"], [1.1, "spider1", "sfx", "caveSpiderCry", 0.8], [1.1, "hero", "mark", "!"], [1.4, "hero", "back", [-1, 0]]],
            decisions: [{ text: "Defend yourselves!", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: [{ id: "CAVE_SPIDER" }, { id: "CAVE_SPIDER" }], bgm: CAVE_BGM, afterVictory: { encounterId: "webbed_chest_won" } } }] }] }]
        },
        left_it: {
            displayText: "Left Hanging",
            image: CHEST,
            text: "",
            scene: { hold: 2.6, auto: true },
            play: [[0, "camera", "on", "web"], [0.1, "hero", "back", "from"], [0.2, "party", "back", "from"], [1.2, "hero", "mark", "..."]],
            decisions: end("Go on.")
        }
    }
};

/* the spiders beaten: the chest is theirs who won it */
export const webbedChestWon = {
    id: "webbed_chest_won",
    title: "The Webbed Chest",
    imageSheet: "encounter_treasure_chest",
    initialStage: "won",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        web: { picture: { sheet: "sceneWebsack", col: 0, row: 0, size: 64 }, at: [2, 0] },
        chest: { prop: "WOODEN_CHEST", at: [2, 0], out: true }
    },
    stages: {
        won: {
            displayText: "Nobody Home",
            tone: "gold",
            image: CHEST_OPEN,
            text: "",
            scene: { hold: 2.8, auto: true },
            play: [[0, "hero", "walk", "web"], [1.2, "web", "gone"], [1.2, "chest", "show"], [1.8, "chest", "become", "WOODEN_CHEST_OPEN"], [1.8, "chest", "sfx", "chestOpen", 0.7]],
            decisions: end("Empty it.", loot(2), { type: "MODIFY_CURRENCY", payload: { amount: 20 } })
        }
    }
};
