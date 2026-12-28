/* Five things met by chance in the cold and under the ground, every one told with pictures the game already has (the bonfire, the frozen trappers, the
   cave-in, the chest, and the first frame of the creatures' own battle sheets). world/biomeDefinitions.js lists them:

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
    stages: {
        discovery: {
            displayText: "A Light in the Snow",
            image: FIRE,
            text: "A fire burns on the open slope, with no wood under it and no smoke above. The snow beside it has not melted. An old man sits there with his palms held out to the flames.",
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
            text: "His beard is ice to the root. \"Forty winters,\" he says, without looking round. \"It was warm, the first night.\" He makes room for you. There is a frayed iron link round his wrist, and nothing on the end of it.",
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
            text: "He holds the cup in both hands until it freezes over, and laughs like a boy. \"I felt that. I did.\" He pushes his bundle across the snow to you. \"Take it. I only kept it to have something to keep.\"",
            decisions: end("Take it, and wish him well.", loot(2))
        },
        cold_fire: {
            displayText: "A Cold Fire",
            image: FIRE,
            text: "It is no fire at all, but magic with the warmth gone out of it, feeding on him a little at a time. You mark how it holds its shape. Your own mind feels clearer for it.",
            decisions: [{ text: "Go down to him.", outcomes: [{ weight: 100, results: [vitals({ hp: 0, stamina: 0, insight: 25, isPercentageOfMax: true }), { type: "ADVANCE_STAGE", payload: { stageId: "beside_him" } }] }] }]
        },
        the_lesson: {
            displayText: "What It Is Made Of",
            tone: "arcane",
            image: HERMIT,
            text: "\"Of what I would not let go,\" he says. He closes his fist and the flames lie down like a dog. The cold goes out of your bones, and he looks, for a moment, only tired.",
            decisions: end("Thank him, and go on rested.", vitals({ hp: 25, stamina: 50, insight: 50, isPercentageOfMax: true, target: "entire_party" }))
        },
        seen: {
            displayText: "He Turns His Head",
            sfx: "ambushColdBreath",
            image: HERMIT,
            text: "You have looked too long. The old man turns his head, and the fire turns with it. \"Did you come to sit,\" he asks, \"or to see what I have?\"",
            decisions: [
                { text: "\"To sit.\"", outcomes: toStage("beside_him") },
                { text: "Draw your weapon.", corruption: 1, outcomes: toStage("turns_on_you") }
            ]
        },
        turns_on_you: {
            displayText: "The Fire Goes Out",
            tone: "blood",
            effect: "jolt",
            sfx: "rimeHermitCry",
            bgm: SNOW_BGM,
            image: ASHES,
            text: "The fire goes out all at once, and the cold it was holding back comes for you. He is already on his feet, and there is nothing of the old man in his eyes.",
            decisions: battle("Defend yourselves!", ["RIME_HERMIT"], SNOW_BGM)
        },
        walk_on: {
            displayText: "The Slope",
            image: FIRE,
            text: "You go on up the slope. When you look back the light is still there, very small, and he has not moved.",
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
    stages: {
        discovery: {
            displayText: "A Man in the Ice",
            image: WARRIOR_BACK,
            text: "A Panzerian warrior stands in the drift with his back to you, cased in clear ice from helm to heel. He must have stopped to rest on his feet. There is a pack frozen to his side.",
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
            decisions: end("Take it and go.", loot(1), { type: "MODIFY_CURRENCY", payload: { amount: 30 } })
        },
        broken_free: {
            displayText: "He Breathes",
            effect: "shake",
            sfx: "ambushColdBreath",
            image: WARRIOR,
            text: "The ice comes away in plates. Under it, against all sense, the man draws a breath. His eyes find you, and then the empty snow where seven others ought to be.",
            decisions: [
                check("ATN", "\"They are gone. You can stand down.\"", "attunement", 12, "stands_down", "a_crack", { corruption: -2 }),
                { text: "Strike before he remembers himself.", corruption: 3, outcomes: toStage("a_crack") }
            ]
        },
        stands_down: {
            displayText: "Stood Down",
            tone: "gold",
            image: WARRIOR_BACK,
            text: "He looks for a long time. Then he sets his pack down in front of you, turns to the pass, and walks. He is ice again before he reaches the ridge, but he is walking.",
            decisions: end("Take up the pack.", loot(2))
        },
        a_crack: {
            displayText: "The Watch Ends",
            tone: "blood",
            effect: "jolt",
            sfx: "frostbittenWarriorCry",
            bgm: SNOW_BGM,
            image: WARRIOR,
            text: "A crack runs up the ice like a shout. The mace comes round before the man does, and whatever is holding it has been on watch a very long time.",
            decisions: battle("Fight!", ["FROSTBITTEN_WARRIOR"], SNOW_BGM)
        },
        left_standing: {
            displayText: "Still on Watch",
            image: WARRIOR_BACK,
            text: "You leave him facing the pass. The wind has begun to round his shoulders off. By spring, if there is a spring, he will be a stone like the others.",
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
    stages: {
        discovery: {
            displayText: "Under the Ice",
            sfx: "rockThud",
            image: COIL_AWAY,
            text: "The ground booms under your feet. It is not ground at all, but ice with a little snow over it, and beneath it something long and pale slides by, turns, and comes back.",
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
            text: "Flat feet, long steps, nobody speaking. The shape keeps pace a while, then loses interest. On the far side something it once swallowed and could not keep lies frozen into the bank.",
            decisions: end("Dig it out and go.", loot(1))
        },
        still: {
            displayText: "Nothing Here",
            image: COIL_AWAY,
            text: "The cold climbs to your knees. An eye the size of a plate passes under you, looks up, and sees a stone. Then it is gone into the deep, and you find you can breathe.",
            decisions: end("Get off the ice.")
        },
        it_breaks: {
            displayText: "It Breaks",
            effect: "shake",
            sfx: "rockThud",
            image: COIL,
            text: "The ice drops a hand's width and splits. You go in to the waist, and the water is so cold that it burns. Behind you the crack is still running, and something is following it.",
            decisions: [{ text: "Haul yourself out!", outcomes: [{ weight: 100, results: [hurt(15), { type: "APPLY_STATUS_EFFECT", payload: { effectId: "wet", charges: 3 } }, { type: "ADVANCE_STAGE", payload: { stageId: "called_up" } }] }] }]
        },
        called_up: {
            displayText: "The Icecoil",
            tone: "blood",
            effect: "jolt",
            sfx: "ambushColdBreath",
            bgm: SNOW_BGM,
            image: COIL,
            text: "The ice bursts upward. The Icecoil comes out of it and keeps on coming, coil over coil, shedding water that freezes before it falls.",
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
    stages: {
        discovery: {
            displayText: "A Voice Ahead",
            sfx: "whispers",
            sfxVolume: 0.4,
            image: cave(0, 0),
            text: "Someone is counting in the dark ahead. \"Four hundred and nine. Four hundred and ten.\" The tunnel ends in a fall of rock, and a man sits against it holding up a lamp with no flame in it.",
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
            text: "The light goes up the walls, and he stops counting. He sees the rock fall. He sees how thin his hands are. \"Oh,\" he says. \"They stopped digging, then.\" He gives you everything he has carried out of this place, and asks which way is up.",
            decisions: end("Show him the way out.", loot(2))
        },
        he_listens: {
            displayText: "He Listens",
            image: LOST,
            text: "\"They said to count,\" he tells you, \"and they would be through before a thousand.\" You ask how many thousands it has been. He thinks, puts the lamp down, and shows you the seam he was sent in for.",
            decisions: end("Work the seam, and lead him out.", give("iron_ore", 2), loot(1))
        },
        satchel: {
            displayText: "The Satchel",
            image: cave(1, 0),
            text: "He never misses a number. The satchel is light, and there is a child's drawing on top of what is worth taking. \"Four hundred and thirty,\" he says behind you, to nobody.",
            decisions: end("Take it and go.", loot(1))
        },
        lamp_out: {
            displayText: "Who Put Out the Lamp?",
            tone: "blood",
            effect: "jolt",
            sfx: "magicAddictCry",
            bgm: CAVE_BGM,
            image: LOST_WILD,
            text: "The counting stops. \"Who put it out?\" he whispers. He looks into the empty lamp, and then at you, and the dark behind him seems to get up when he does. \"Who put it OUT?\"",
            decisions: battle("Hold him off!", ["MAGIC_ADDICT"], CAVE_BGM)
        },
        count_goes_on: {
            displayText: "The Count Goes On",
            image: cave(2, 0),
            text: "You back away. The numbers follow you a long way up the tunnel, patient and quite cheerful, and then you cannot tell them from the dripping.",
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
    stages: {
        discovery: {
            displayText: "A Chest in the Web",
            image: CHEST,
            text: "A chest stands on a ledge, wrapped so thick in web that it looks like something asleep. Threads run from it into the dark overhead. One of them is trembling, though there is no wind down here.",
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
            sfx: "chestOpen",
            image: CHEST_OPEN,
            text: "The last thread parts without a sound. Above you, eight long legs shift in their sleep and settle. You ease up the lid.",
            decisions: end("Empty it, quietly.", loot(2), { type: "MODIFY_CURRENCY", payload: { amount: 20 } })
        },
        burned: {
            displayText: "Up It Goes",
            effect: "flash",
            sfx: "chestCreak",
            image: SPIDER,
            text: "The web goes up in one breath, and for that breath the whole roof is bright and full of legs, all of them running. When the dark comes back there is a scorched chest, half of what was in it, and nobody home.",
            decisions: end("Take what is left.", loot(1))
        },
        the_owner: {
            displayText: "The Owner",
            tone: "blood",
            effect: "jolt",
            sfx: "caveSpiderCry",
            bgm: CAVE_BGM,
            image: cave(1, 1),
            text: "The thread hums like a plucked string. Something lets go of the roof, and then something else does, and they land without any sound at all.",
            decisions: [{ text: "Defend yourselves!", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: [{ id: "CAVE_SPIDER" }, { id: "CAVE_SPIDER" }], bgm: CAVE_BGM, afterVictory: { encounterId: "webbed_chest_won" } } }] }] }]
        },
        left_it: {
            displayText: "Left Hanging",
            image: CHEST,
            text: "You step back the way you came, setting your feet where you set them before. The thread stops trembling. It had been listening.",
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
    stages: {
        won: {
            displayText: "Nobody Home",
            tone: "gold",
            sfx: "chestOpen",
            image: CHEST_OPEN,
            text: "Nothing else comes down. You cut away the web and lift the lid.",
            decisions: end("Empty it.", loot(2), { type: "MODIFY_CURRENCY", payload: { amount: 20 } })
        }
    }
};
