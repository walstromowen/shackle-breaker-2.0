import { gameState, resetWorldForNewGame } from '../../../../shared/core/gameState.js';
import { EntityFactory } from '../../../../shared/characters/entityFactory.js';
import { ItemFactory } from '../../../../shared/items/itemFactory.js';
import { events } from '../../../../shared/core/eventBus.js';
import { TextEntry } from '../../../../shared/core/textEntry.js';
import { StatCalculator } from '../../../../shared/characters/statCalculator.js';
import { TRAIT_DEFINITIONS } from '../../../../shared/abilities/traitDefinitions.js';
import { InventorySystem } from '../../../../shared/items/inventorySystem.js';
import { PartyManager } from '../../../../shared/characters/partyManager.js';
import { QuestModel } from '../../../../shared/story/questModel.js';
import { CONFIG, DEV_CONSOLE } from '../../../../shared/core/constants.js';
import { multiplayerSession } from '../../engine/multiplayerSession.js';
const ALLOWED_TRAITS = ['quick', 'inquisitive', 'brawler', 'tough', 'stealthy'];
const UI_TRAITS = ALLOWED_TRAITS.map(key => ({
    id: key,
    label: TRAIT_DEFINITIONS[key].name,
    desc: TRAIT_DEFINITIONS[key].description,
    ...TRAIT_DEFINITIONS[key]
}));

/* The starting backgrounds. Every one is level 1, and a level-1 character has 50 attribute points (its level + BACKGROUND_LEVEL_BASE), so none is
   ahead of another: they differ only in where the points are. There is one for each way to build a character, five on a single attribute and ten on a
   pair (`build`, shown on the screen), and the Diseased, even in everything:
     on one attribute   it has 19 (Vigor's own has 22), with 10 Vigor to live on
     on a pair          13 and 13 with 10 Vigor; with Vigor in the pair, 16 Vigor and 13
     all the rest       7: what a build does not use is left at the lowest an Insight or a weapon asks for (6 where even that is never needed)
   13, 16, 19 and 22 are where an attribute's bonus to skill rolls goes up (story/encounterRolls.js), so not a point lies idle. Whoever means to use magic
   knows a first Insight of the kind their attribute feeds (abilities/insights.js), at no cost; every weapon can be wielded from the start. */
export const BACKGROUND_LEVEL_BASE = 49;
export const backgroundLevel = (bg) => Math.max(1, Object.values((bg && bg.attributes) || {}).reduce((a, b) => a + b, 0) - BACKGROUND_LEVEL_BASE);

/* the numbers the screen shows, each with what is added to it (_previewBonuses) */
const BONUS_STATS = ['maxHp', 'maxStamina', 'maxInsight', 'vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];

export const CREATION_DATA = {
    BACKGROUNDS: [
        {
            id: "FARMER", label: "Farmer", build: "Vigor",
            desc: "While the discovery of magic dramatically changed the populations of the big cities, those tending their fields experienced little change. As a result, these men and women were the most prepared when the Altus Kingdom fell.",
            level: 1, attributes: { vigor: 22, strength: 8, dexterity: 7, intelligence: 7, attunement: 6 },   // nothing but Vigor, and the Strength a club takes
            equipment: { mainHand: "wooden_club", offHand: "wooden_buckler", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "WARRIOR", label: "Warrior", build: "Strength",
            desc: "For generations, warriors have been respected for their power. Only recently have some become feared for it.",
            level: 1, attributes: { vigor: 10, strength: 19, dexterity: 7, intelligence: 7, attunement: 7 },   // pure Strength
            equipment: { mainHand: "handaxe", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "THIEF", label: "Thief", build: "Dexterity",
            desc: "Many thought the discovery of magic would mark the end of thievery and poverty. Alas, it only made thieving easier.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 19, intelligence: 7, attunement: 7 },   // pure Dexterity
            equipment: { mainHand: "dagger", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "SCHOLAR", label: "Scholar", build: "Intelligence",
            desc: "Almost overnight, the scholars and philosophers of the Altus Kingdom abandoned their studies to research magic. Some saw magic as a science, others as life itself.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 7, intelligence: 19, attunement: 7 },   // pure Intelligence
            insights: { arcane: 1 },
            equipment: { head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "HERMIT", label: "Hermit", build: "Attunement",
            desc: "Most of those who studied magic wished to stay as close to the artifact as possible. However, for better or for worse, a handful chose to study it in solitude.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 7, intelligence: 7, attunement: 19 },   // pure Attunement
            insights: { earth: 1 },
            equipment: { head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "BLACKSMITH", label: "Blacksmith", build: "Vigor and Strength",
            desc: "Blacksmithing was an honest trade, held in high esteem by Alterians and Panzerians alike. After the discovery of magic, most blacksmiths found themselves out of work, but with their sanity intact.",
            level: 1, attributes: { vigor: 16, strength: 13, dexterity: 7, intelligence: 7, attunement: 7 },
            equipment: { mainHand: "warhammer", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "BOUNTY_HUNTER", label: "Bounty Hunter", build: "Vigor and Dexterity",
            desc: "In the years leading up to the fall of the Altus Kingdom, the demand for bounty hunters rose dramatically, as someone had to deal with those who went mad. Particularly skilled hunters often wielded rare weapons, such as Panzerian firearms or special Alterian swords. Ironically, this also made them particularly difficult to hunt when they, too, went mad.",
            level: 1, attributes: { vigor: 16, strength: 8, dexterity: 13, intelligence: 7, attunement: 6 },   // (and the Strength a sword takes)
            equipment: { mainHand: "shortsword", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "PHYSICIAN", label: "Physician", build: "Vigor and Intelligence",
            desc: "When the madness first appeared, it was the physicians who were sent for. They sat with the afflicted for months, and most caught what they could not cure. Those who did not had one thing in common: they were remarkably hard to kill.",
            level: 1, attributes: { vigor: 16, strength: 7, dexterity: 7, intelligence: 13, attunement: 7 },
            insights: { light: 1 },
            equipment: { head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "PILGRIM", label: "Pilgrim", build: "Vigor and Attunement",
            desc: "Not everyone came to Altus out of curiosity. Pilgrims walked for months, many of them barefoot, to kneel before the artifact as though it were holy. The road hardened their bodies. What they felt when they arrived, few were ever able to describe.",
            level: 1, attributes: { vigor: 16, strength: 7, dexterity: 7, intelligence: 7, attunement: 13 },
            insights: { water: 1 },
            equipment: { head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "TRAVELER", label: "Traveler", build: "Strength and Dexterity",
            desc: "Travelers from far and wide came to see the incredible discovery of magic in the Altus Kingdom. Those first to arrive were amazed by what they saw. Those last to arrive were horrified.",
            level: 1, attributes: { vigor: 10, strength: 13, dexterity: 13, intelligence: 7, attunement: 7 },
            equipment: { mainHand: "glaive", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "BATTLEMAGE", label: "Battlemage", build: "Strength and Intelligence",
            desc: "The Altus army was quick to see what magic could do for a soldier. The first to be trained in both were the pride of the kingdom, paraded through the capital with mace in hand. They were also among the first to be locked up.",
            level: 1, attributes: { vigor: 10, strength: 13, dexterity: 7, intelligence: 13, attunement: 7 },
            insights: { arcane: 1 },
            equipment: { mainHand: "mace", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "SAILOR", label: "Sailor", build: "Strength and Attunement",
            desc: "Sailors have always claimed they could feel a storm coming long before it could be seen. After the discovery of magic, some found that the storm could feel them, too. Most ships never returned to port.",
            level: 1, attributes: { vigor: 10, strength: 13, dexterity: 7, intelligence: 7, attunement: 13 },
            insights: { lightning: 1 },
            equipment: { mainHand: "handaxe", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "SPY", label: "Spy", build: "Dexterity and Intelligence",
            desc: "During the Alterian-Panzerian War, both sides sent spies to steal what the other had learned of magic. They were taught to read it, to remember it, and never to use it. Most kept to the first two.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 13, intelligence: 13, attunement: 7 },
            insights: { dark: 1 },
            equipment: { mainHand: "crossbow", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "RANGER", label: "Ranger", build: "Dexterity and Attunement",
            desc: "Not all were enamored with the discovery of magic. A select few of the populace sought an escape from the people's obsession with it. Many of those who left became rangers, hunting wild animals and, later, more unnatural things.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 13, intelligence: 7, attunement: 13 },
            insights: { wind: 1 },
            equipment: { mainHand: "shortbow", head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "APPRENTICE", label: "Apprentice", build: "Intelligence and Attunement",
            desc: "The great halls of study took in hundreds of apprentices in the years after the discovery. They were taught a little of everything and warned of very little. The youngest were often the most gifted, and rarely stayed young for long.",
            level: 1, attributes: { vigor: 10, strength: 7, dexterity: 7, intelligence: 13, attunement: 13 },
            insights: { arcane: 1, fire: 1 },
            equipment: { head: "tattered_hood", arms: "tattered_gloves", torso: "tattered_shirt", legs: "tattered_pants", feet: "tattered_boots" }
        },
        {
            id: "DISEASED", label: "Diseased", build: "Any build",
            desc: "During the Alterian-Panzerian War, and before the fall of the Altus Kingdom, those showing signs of madness were often taken from their homes for treatment. It was believed that magic held the key to curing the buildup of madness, and so patients were exposed to even more of the artifact's influence. Still, perhaps being afflicted has its advantages?",
            level: 1, attributes: { vigor: 10, strength: 10, dexterity: 10, intelligence: 10, attunement: 10 },   // every attribute 10: nothing given up, nothing leaned on
            equipment: {}
        }
    ],
    ORIGINS: [
        { label: "Alterian", tag: "LANG_ALTERIAN", desc: "Alterians are the oldest of peoples, credited with the discovery of magic to the known world. They are a fearless and adventurous people who hail from the ancient Altus Kingdom. Despite their reputation as conquerors, Alterians are actually quite diplomatic. They value strength, honor, and loyalty to family. Or at least, they used to." },
        { label: "Panzerian", tag: "LANG_PANZERIAN", desc: "Panzerians are a creative and powerful people from the icy mountains of Panzeria. They are master engineers who have accomplished a variety of impressive technological and architectural feats, most notably their weapons of war: cannons, genetically engineered beasts, and the famous Panzerian armor, all of which were eventually used against them." },
        { label: "Namuh", tag: "LANG_NAMUH", desc: "The Namuh are a silent and mysterious people who communicate only through a form of sign language. Little is known about them beyond rumors, many of which speak of a great tragedy that befell the Namuh and left them a shadow of their former selves." }
    ],
    // Each look has a male and a female version: the sprites on the entry are the male's, `female` holds the female's (the SEX row, under LOOK,
    // picks between them). The Shadow Caster, shrouded, names its own sheets for both.
    // `unfinished`: its art is not all there yet, so it is not offered (nor given to a mercenary).
    APPEARANCES: [
        { label: "Legionary", spritePortrait: "legionaryHeroPortrait", spriteOverworld: "legionaryHeroSprite", female: { spritePortrait: "legionaryHeroFemalePortrait", spriteOverworld: "legionaryHeroFemaleSprite" } },
        { label: "Warlord", spritePortrait: "warlordHeroPortrait", spriteOverworld: "warlordHeroSprite", female: { spritePortrait: "warlordHeroFemalePortrait", spriteOverworld: "warlordHeroFemaleSprite" } },
        { label: "Nightblade", spritePortrait: "nightbladeHeroPortrait", spriteOverworld: "nightbladeHeroSprite", female: { spritePortrait: "nightbladeHeroFemalePortrait", spriteOverworld: "nightbladeHeroFemaleSprite" } },
        { label: "Avalancher", unfinished: true, spritePortrait: "avalancherHeroPortrait", spriteOverworld: "avalancherHeroSprite", female: { spritePortrait: "avalancherHeroFemalePortrait", spriteOverworld: "avalancherHeroFemaleSprite" } },
        { label: "Artificer", unfinished: true, spritePortrait: "artificerHeroPortrait", spriteOverworld: "artificerHeroSprite", female: { spritePortrait: "artificerHeroFemalePortrait", spriteOverworld: "artificerHeroFemaleSprite" } },
        // a Namuh spellsword, shrouded head to foot: the same sheets whichever the SEX row says
        { label: "Shadow Caster", unfinished: true, spritePortrait: "shadowCasterHeroPortrait", spriteOverworld: "shadowCasterHeroSprite", female: { spritePortrait: "shadowCasterHeroPortrait", spriteOverworld: "shadowCasterHeroSprite" } },
    ].filter((look) => !look.unfinished),
    SEXES: [
        { id: "male", label: "Male" },
        { id: "female", label: "Female" }
    ],
    TRAITS: UI_TRAITS,
    KEEPSAKES: [
        { label: "None", itemId: null, desc: "You carry nothing but your burden." },
        { label: "Smith's stash", desc: "Start with a smith's stock: wood, leather, stone, ores and a few ingots ready for the forge, plus a torch and herbs for the road. Like every keepsake, it holds a waypoint banner and a healing tonic.", items: [{ id: "healing_tonic", qty: 1 }, { id: "torch", qty: 2 }, { id: "healing_herb", qty: 3 }, { id: "hard_wood", qty: 8 }, { id: "soft_wood", qty: 6 }, { id: "leather", qty: 8 }, { id: "stone", qty: 6 }, { id: "iron_ore", qty: 6 }, { id: "copper_ore", qty: 4 }, { id: "tin_ore", qty: 4 }, { id: "coal", qty: 4 }, { id: "iron_ingot", qty: 2 }, { id: "waypoint", qty: 1 }] },
        { label: "Healer's Pouch", desc: "Start with a healer's supplies: five of each herb, a tonic of each kind, and bandages, antidotes and aloe to treat bleeding, poison and burns. Like every keepsake, it holds a waypoint banner and a healing tonic.", items: [{ id: "torch", qty: 2 }, { id: "healing_herb", qty: 5 }, { id: "invigorating_herb", qty: 5 }, { id: "illuminating_herb", qty: 5 }, { id: "healing_tonic", qty: 2 }, { id: "invigorating_tonic", qty: 1 }, { id: "illuminating_tonic", qty: 1 }, { id: "bandage", qty: 3 }, { id: "antidote", qty: 3 }, { id: "aloe", qty: 3 }, { id: "waypoint", qty: 1 }] },
        { label: "Drunkard", desc: "Start with a few bottles of a strange ale (Kurtus's Brew: one drop from death, but enraged), and something for the morning after. Like every keepsake, it holds a waypoint banner and a healing tonic.", items: [{ id: "torch", qty: 2 }, { id: "healing_herb", qty: 4 }, { id: "healing_tonic", qty: 1 }, { id: "kurtus_brew", qty: 3 }, { id: "waypoint", qty: 1 }] },
        { label: "Assassin's Tools", desc: "Start with the tools of a quiet killer: throwing knives, a bundle dipped in poison, smoke bombs to vanish behind and a trap to lay. Like every keepsake, it holds a waypoint banner and a healing tonic.", items: [{ id: "healing_tonic", qty: 1 }, { id: "torch", qty: 2 }, { id: "healing_herb", qty: 2 }, { id: "throwing_knife", qty: 10 }, { id: "poison_throwing_knife", qty: 5 }, { id: "smoke_bomb", qty: 4 }, { id: "bear_trap", qty: 1 }, { id: "antidote", qty: 2 }, { id: "waypoint", qty: 1 }] },
        { label: "Explorer's Bag", desc: "Start with what a delver packs for caves and long roads: torches, bedrolls, maps of the next places you enter, ropes to haul you out of trouble, a waypoint banner to plant and travel back to, and a healing tonic.", items: [{ id: "healing_tonic", qty: 1 }, { id: "torch", qty: 5 }, { id: "healing_herb", qty: 2 }, { id: "bedroll", qty: 2 }, { id: "interior_map", qty: 3 }, { id: "escape_rope", qty: 2 }, { id: "waypoint", qty: 1 }] },
        { label: "Miner's Supplies", desc: "Start with a pickaxe, plenty of torches to see where you are breaking rock, and some ore and coal already in the sack. Equip the pickaxe to mine. Like every keepsake, it holds a waypoint banner and a healing tonic.", items: [{ id: "healing_tonic", qty: 1 }, { id: "pickaxe", qty: 1 }, { id: "torch", qty: 6 }, { id: "healing_herb", qty: 2 }, { id: "iron_ore", qty: 4 }, { id: "copper_ore", qty: 4 }, { id: "tin_ore", qty: 4 }, { id: "coal", qty: 4 }, { id: "stone", qty: 6 }, { id: "waypoint", qty: 1 }] },
    ],
    COMPANIONS: [
        { label: "None", speciesId: null, desc: "Walk the path alone.", attributes: {}, equipment: {} },
        { label: "War Dog", speciesId: "DOG", desc: "Loyal and sturdy.", attributes: { vigor: 12, strength: 10 } },
        { label: "Snow Leopard", speciesId: "SNOW_LEOPARD", desc: "A swift mountain hunter. Fast and deadly, but fragile.", attributes: { vigor: 10, strength: 12, dexterity: 16, intelligence: 3, attunement: 6 } },
        { label: "Hunting Hawk", speciesId: "HAWK", desc: "Fast and watchful. The quickest and hardest to hit of the companions, with a keen eye for the weak spot, but it cannot take many blows. Starts every fight in the air for 2 turns, out of reach of blades and blows.", attributes: { vigor: 7, strength: 7, dexterity: 16, intelligence: 4, attunement: 6 } },
        { 
            label: "Mercenary", 
            speciesId: "HUMANOID", 
            isRandomizer: true, 
            // Always looks like the Legionary Companion (same sprites as LEGIONARY_COMPANION in entityDefinitions) instead of a random hero appearance
            appearance: { spritePortrait: "legionaryCompanionPortrait", spriteOverworld: "legionaryCompanionSprite" },
            desc: "A fellow adventurer seeking fortune and glory, in the garb of the Altus legion. Arrives with a random background, origin, and trait.", 
            attributes: {}, 
            equipment: {} 
        },
        /*
        { 
        label: "Test: 5 Mercs", 
        speciesId: "HUMANOID", 
        isRandomizer: true, 
        spawnCount: 5, // Custom property to trigger the loop
        desc: "[TEST] Pushes five random mercenaries into the party.", 
        attributes: {}, 
        equipment: {} 
    }
        */
    ],
    DIFFICULTIES: [
        { id: "easy", label: "Easy", desc: "Easier challenge." },
        { id: "normal", label: "Normal", desc: "Balanced challenge." },
        { id: "hard", label: "Hard", desc: "Difficult challenge" },
        { id: "nightmare", label: "Nightmare", desc: "Hope is an illusion..." }
    ],
    // Cheats: lets this game use the developer console ("/" in the overworld): items, XP, party members, story milestones. Off unless chosen here. The row is
    // left out of the menu altogether when the console is switched off for a release (DEV_CONSOLE.ENABLED in constants.js).
    CHEATS: DEV_CONSOLE.ENABLED ? [
        { id: false, label: "Off", desc: "No cheats. The game is played as it was meant to be." },
        { id: true, label: "On", desc: "Allows the developer console in this game: press / in the overworld to give yourself items, XP, party members and more, and ~ in a battle shows the battle debugger. It is saved with the game. Without it neither can be used (~ still shows the frame rate panel)." }
    ] : null
};

/** The sprites of a look for a sex: { spritePortrait, spriteOverworld } (the female's when there is one, else the look's own). */
export function appearanceSprites(app, sex = 'male') {
    const look = (sex === 'female' && app && app.female) || app || {};
    return { spritePortrait: look.spritePortrait, spriteOverworld: look.spriteOverworld };
}

export class CharacterCreatorLogic {
    constructor() {
        this.menuOrder = ['name', 'background', 'origin', 'appearance', 'sex', 'keepsake', 'companion', 'trait', 'difficulty', ...(CREATION_DATA.CHEATS ? ['cheats'] : []), 'seed', 'start'];
        this.currentRow = 0;
        this.nameInput = new TextEntry("Shackle Breaker", 16);
        this.seedInput = new TextEntry("", 16);
        this.isEditingName = false;
        this.isEditingSeed = false;

        this.state = {
            name: "Shackle Breaker",
            seed: "",
            backgroundIdx: CREATION_DATA.BACKGROUNDS.findIndex((b) => b.id === 'TRAVELER'),
            originIdx: 0,
            appearanceIdx: 0,
            sexIdx: 0,
            keepsakeIdx: 0,
            companionIdx: 0,
            traitIdx: 0,
            difficultyIdx: 1,
            cheatsIdx: 0
        };

        this.cachedStats = null;
        this.isDirty = true;
    }

    setRowByStep(stepName) {
        const idx = this.menuOrder.indexOf(stepName);
        if (idx !== -1) this.currentRow = idx;
    }

    moveRow(dir) {
        this.currentRow = this._cycle(this.currentRow, this.menuOrder.length, dir);
    }

    /** The rows a player joining someone's world may not change: the world's own settings, which are the host's. */
    lockedSteps() {
        return multiplayerSession.creatingCharacter ? ['difficulty', 'cheats', 'seed'] : [];
    }

    /** What a locked row shows: the host world's value when it is known, else that the host decides. */
    hostSetting(step) {
        const w = multiplayerSession.pending && multiplayerSession.pending.world;
        if (step === 'difficulty') { const d = w && CREATION_DATA.DIFFICULTIES.find(x => x.id === w.difficulty); return d ? d.label : "Host's choice"; }
        if (step === 'cheats') return w ? (w.cheats === true ? 'On' : 'Off') : "Host's choice";
        if (step === 'seed') return "Host's world";
        return '';
    }

    /** Waiting for the other players of a new world to make their characters: { ready, total, waitingFor } or null. */
    waitingForOthers() { return multiplayerSession.newWorldWaiting(); }

    modifyValue(dir) {
        const step = this.menuOrder[this.currentRow];
        if (this.lockedSteps().includes(step) || this.waitingForOthers()) return false;
        const d = CREATION_DATA;

        const stepConfig = {
            background: { key: 'backgroundIdx', max: d.BACKGROUNDS.length, triggersDirty: true },
            origin: { key: 'originIdx', max: d.ORIGINS.length, triggersDirty: true },
            appearance: { key: 'appearanceIdx', max: d.APPEARANCES.length, triggersDirty: false },
            sex: { key: 'sexIdx', max: d.SEXES.length, triggersDirty: false },
            keepsake: { key: 'keepsakeIdx', max: d.KEEPSAKES.length, triggersDirty: true },
            companion: { key: 'companionIdx', max: d.COMPANIONS.length, triggersDirty: false },
            trait: { key: 'traitIdx', max: d.TRAITS.length, triggersDirty: true },
            difficulty: { key: 'difficultyIdx', max: d.DIFFICULTIES.length, triggersDirty: false },
            cheats: { key: 'cheatsIdx', max: d.CHEATS ? d.CHEATS.length : 1, triggersDirty: false }
        };

        if (stepConfig[step]) {
            const { key, max, triggersDirty } = stepConfig[step];
            this.state[key] = this._cycle(this.state[key], max, dir);
            if (triggersDirty) this.isDirty = true;
            return true;   // it changed, whether or not the numbers did: the caller gives the tick and scrolls the details back up
        }
        return false;
    }

    validateActiveInput() {
        if (this.isEditingName) {
            if (this.nameInput.value.trim() === "") {
                this.nameInput.reset("Shackle Breaker");
                this.state.name = "Shackle Breaker";
            }
            this.isEditingName = false;
        }

        if (this.isEditingSeed) {
            this.state.seed = this.seedInput.value;
            this.isEditingSeed = false;
        }
    }

    /** 'male' or 'female': the SEX row's choice. */
    get sex() { return CREATION_DATA.SEXES[this.state.sexIdx].id; }

    handleAction() {
        const step = this.menuOrder[this.currentRow];
        if (this.waitingForOthers()) return;
        if (this.lockedSteps().includes(step)) return;
        if (step === 'name') this.isEditingName = true;
        else if (step === 'seed') this.isEditingSeed = true;
        else if (step === 'start') this.finalizeCharacter();
    }

    _cycle(current, max, dir) {
        return (current + dir + max) % max;
    }

    getCurrentStep() {
        return this.menuOrder[this.currentRow];
    }

    getPreviewStats() {
        if (this.isDirty) {
            try {
                const tempEntity = this._createPreviewEntity();
                this.cachedStats = tempEntity ? StatCalculator.calculateDetailed(tempEntity) : null;
                this.previewEntity = tempEntity;
                if (this.cachedStats) Object.assign(this.cachedStats, this._previewBonuses(this.cachedStats));
            } catch (e) {
                console.error("Preview Calculation CRASHED:", e);
                this.cachedStats = null;
            }
            this.isDirty = false;
        }
        return this.cachedStats;
    }

    /** What the trait, the gear and the magic known add to the bare background: { bonus: { strength: 2, maxHp: 20 ... } (what each is over the
     *  background's own number, counting what an attribute's bonus brings with it), extras: [{ kind: 'attack', type: 'blunt', value: 3 }] (what no
     *  number on the screen shows: any change of speed and critical chance, and the trait's and the magic's own of the rest) }. */
    _previewBonuses(now) {
        const o = this._buildPlayerOverrides(), create = (over) => StatCalculator.calculateDetailed(EntityFactory.create('HUMANOID', { ...o, ...over }));
        const bare = create({ equipment: {}, traits: [], insights: {} });
        const of = (s, id) => (s[id] && typeof s[id] === 'object' ? s[id].total : s[id] ?? s.attributes[id]) || 0;
        const bonus = {}, over = (id) => +(of(now, id) - of(bare, id)).toFixed(2);
        for (const id of BONUS_STATS) if (over(id)) bonus[id] = over(id);

        const sums = new Map(), add = (kind, type, value) => { if (value) { const k = `${kind}:${type}`; sums.set(k, (sums.get(k) || 0) + value); } };
        const own = TRAIT_DEFINITIONS[o.traits[0]]?.stats || {};
        for (const kind of ['attack', 'defense', 'resistance']) for (const [type, v] of Object.entries(own[kind] || {})) add(kind, type, v);
        for (const id of ['speed', 'critChance']) add('combat', id, over(id));
        for (const [stat, v] of Object.entries(own.combat || {})) if (stat !== 'speed' && stat !== 'critChance' && !BONUS_STATS.includes(stat)) add('combat', stat, v);
        if (Object.keys(o.insights).length) {
            const known = create({ equipment: {}, traits: [] });
            for (const [type, v] of Object.entries(known.attack)) add('attack', type, v - (bare.attack[type] || 0));
        }
        return { bonus, extras: [...sums].filter(([, v]) => v).map(([k, value]) => ({ kind: k.split(':')[0], type: k.split(':')[1], value })) };
    }

    _buildPlayerOverrides() {
        const bg = CREATION_DATA.BACKGROUNDS[this.state.backgroundIdx];
        const origin = CREATION_DATA.ORIGINS[this.state.originIdx];
        const app = appearanceSprites(CREATION_DATA.APPEARANCES[this.state.appearanceIdx], this.sex);
        const trait = CREATION_DATA.TRAITS[this.state.traitIdx];

        return {
            name: this.state.name,
            attributes: { ...bg.attributes },
            equipment: bg.equipment,
            insights: { ...(bg.insights || {}) },
            spritePortrait: app.spritePortrait,
            spriteOverworld: app.spriteOverworld,
            tags: [origin.tag],
            traits: [trait.id],
            level: backgroundLevel(bg), presetAttributes: true, levelEdge: false   // the background's level, its attributes as they are
        };
    }

    _createPreviewEntity() {
        const overrides = this._buildPlayerOverrides();
        overrides.equipment = this._resolveEquipment(overrides.equipment);
        return EntityFactory.create("HUMANOID", overrides);
    }

    _resolveEquipment(equipmentIdMap) {
        const resolved = {};
        if (!equipmentIdMap) return resolved;

        for (const [slot, itemId] of Object.entries(equipmentIdMap)) {
            const item = ItemFactory.createItem(itemId);
            if (item) resolved[slot] = item;
        }
        return resolved;
    }

    // ========================================================
    // FINALIZATION
    // ========================================================
    finalizeCharacter() {
        if (!this.state.name || this.state.name.trim() === "") {
            this.currentRow = 0;
            this.isEditingName = true;
            return;
        }

        console.log("--- START FINALIZE ---");

        let finalSeed;
        if (this.state.seed && this.state.seed.trim() !== "") {
            finalSeed = parseInt(this.state.seed, 10);
            if (isNaN(finalSeed)) {
                finalSeed = this.state.seed.split('').reduce((a, b) => {
                    a = ((a << 5) - a) + b.charCodeAt(0);
                    return a & a;
                }, 0);
                finalSeed = Math.abs(finalSeed);
            }
        } else {
            finalSeed = Math.floor(Math.random() * 1000000);
        }
        
        gameState.seed = finalSeed;
        resetWorldForNewGame();   // nothing of an earlier game in this session (its villages, roads, quests) may carry over onto the new world

        // Note: Make sure PartyManager.createMainCharacter NO LONGER injects the quest
        // if you previously added it there!
        PartyManager.createMainCharacter("HUMANOID", this._buildPlayerOverrides());

        const keep = CREATION_DATA.KEEPSAKES[this.state.keepsakeIdx];
        if (keep.items) {
            keep.items.forEach(i => InventorySystem.addItem(i.id, i.qty));
        } else if (keep.itemId) {
            InventorySystem.addItem(keep.itemId, 1);
        }

        const comp = CREATION_DATA.COMPANIONS[this.state.companionIdx];
        if (comp.speciesId) {
            const count = comp.spawnCount || 1;
            for (let i = 0; i < count; i++) {
                let companionOverrides = {};
                if (comp.isRandomizer && comp.speciesId === "HUMANOID") {
                    const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];
                    const bg = randomElement(CREATION_DATA.BACKGROUNDS);
                    const origin = randomElement(CREATION_DATA.ORIGINS);
                    const app = comp.appearance || randomElement(CREATION_DATA.APPEARANCES);
                    const trait = randomElement(CREATION_DATA.TRAITS);
                    const companionName = count > 1 ? `Mercenary ${i + 1}` : "Mercenary";
                    
                    companionOverrides = {
                        name: companionName,
                        attributes: { ...bg.attributes },
                        equipment: { ...bg.equipment },
                        insights: { ...(bg.insights || {}) },
                        spritePortrait: app.spritePortrait,
                        spriteOverworld: app.spriteOverworld,
                        tags: [origin.tag],
                        traits: [trait.id],
                        level: backgroundLevel(bg), presetAttributes: true, levelEdge: false,
                        xp: 0
                    };
                } else {
                    companionOverrides = {
                        name: count > 1 ? `${comp.label} ${i + 1}` : comp.label,
                        attributes: { ...comp.attributes },
                        equipment: comp.equipment,
                        // a beast starts at its master's level (the background's), its points spread as a recruit's are
                        level: (gameState.party.members[0] && gameState.party.members[0].level) || 1, levelEdge: false,
                        xp: 0
                    };
                }

                const companionInstance = PartyManager.addMember(comp.speciesId, companionOverrides);
                if (companionInstance) {
                    companionInstance.hp = companionInstance.maxHp;
                    companionInstance.stamina = companionInstance.maxStamina;
                }
            }
        }

        // --- NEW GAME GRANTS ---
        gameState.milestones = [];   // a new game is always act 1
        gameState.world.time = CONFIG.START_TIME_MINUTES;   // and always starts in the morning, even when an earlier game was played in this session
        gameState.party.currency = 100;
        gameState.difficulty = CREATION_DATA.DIFFICULTIES[this.state.difficultyIdx].id;
        gameState.cheats = CREATION_DATA.CHEATS ? CREATION_DATA.CHEATS[this.state.cheatsIdx].id === true : false;   // may the developer console be used in this game

        // ---> START QUESTS <---
        
        // 1. Start the main tutorial quest
        QuestModel.startQuest(gameState, 'shackled_stranger');   // find the Hooded Stranger: he hands out the rest of the questline
        
        // 2. Start the background-specific quest
        const selectedBackground = CREATION_DATA.BACKGROUNDS[this.state.backgroundIdx];
        const backgroundQuestId = `bg_${selectedBackground.id.toLowerCase()}_1`;
        QuestModel.startQuest(gameState, backgroundQuestId);

        // ---> TRACK QUESTS ON HUD <---
        if (!gameState.quests.trackedIds) {
            gameState.quests.trackedIds = [];
        }
        
        // Track Main Quest
        if (!gameState.quests.trackedIds.includes('shackled_stranger')) {
            gameState.quests.trackedIds.push('shackled_stranger');
        }
        
        // Track Background Quest
        if (!gameState.quests.trackedIds.includes(backgroundQuestId)) {
            gameState.quests.trackedIds.push(backgroundQuestId);
        }

        // a new world started together (Host a World > New World): wait for the others, then everyone plays the prologue (engine/multiplayerSession.js)
        if (multiplayerSession.makingNewWorld) { multiplayerSession.characterReady(); return; }
        // a multiplayer guest's first visit: the party steps into the host's world instead of a new one (engine/multiplayerSession.js)
        if (multiplayerSession.creatingCharacter) { multiplayerSession.characterCreated(); return; }

        events.emit('CHANGE_SCENE', { scene: 'overworld' });
    }
}
