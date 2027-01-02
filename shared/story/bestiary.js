// shared/story/bestiary.js: what the party has met and killed, and what it has learnt of each. Browser-free.
//
// gameState.bestiary = { [entityId]: { seen: n, kills: n } }. It is the player's own (saved with the party, per player in multiplayer).
// More kills reveal more (TIERS); a boss gives everything up on its first death.
import { gameState } from '../core/gameState.js';
import { ENTITY_DEFINITIONS } from '../characters/entityDefinitions.js';
import { EntityFactory } from '../characters/entityFactory.js';
import { LootTableDefinitions } from '../items/lootTableDefinitions.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { AbilityDefinitions } from '../abilities/abilityDefinitions.js';

export const TIERS = { stats: 1, abilities: 1, resistances: 3, loot: 5 };   // kills needed

const NOTES = {
    MAD_MAN: 'A villager whose mind gave way. Attacks whatever comes near, with whatever is to hand.',
    MAD_WOMAN: 'Quicker than the men, and never without a knife. What she cannot reach with it, she throws it at.',
    FROZEN_TOWNSMAN: 'He went on working after the sun went down, and laughed about it. Somewhere in there he is still laughing.',
    FROZEN_TOWNSWOMAN: 'The hearth is out, and she has the poker with her. She only wants to be warm.',
    FROZEN_TRAPPER: 'A hunter of the snows who never came in from the last storm.',
    FROSTBITTEN_WARRIOR: 'A soldier gone numb in body and mind, armored in his own frost.',
    RIME_HERMIT: 'A recluse who studied the cold until it took him.',
    MAGIC_ADDICT: 'Craves insight past all sense, and casts with what little is left.',
    ROTTER: 'Decay walks in them. Keep your distance if you can.',
    LEGIONARY: 'A drilled soldier, still holding to orders long after they stopped making sense.',
    WATCHMAN: 'Keeper of a night watch that has not ended.',
    EXECUTIONER: 'He still carries out sentences nobody is left to pass.',
    ABDUCTOR: 'Takes the living somewhere they do not come back from.',
    HOLLOW_HARVESTER: 'It gathers what remains after others have fed.',
    SCORCHED_VAGRANT: 'Burned by the desert and by something worse than the sun.',
    SAND_STALKER: 'Waits under the dunes until you are close.',
    MIRAGEWRIGHT: 'Shapes the heat haze into things that are not there.',
    CALCIFIED_CRUSADER: 'A crusader turned to stone by the shifting sands, and still walking.',
    SKELETAL_WARRIOR: 'Old bones, old drill. Blades slide off more than blows do.',
    FLOATING_SKULL: 'A skull kept aloft by a lingering spell.',
    SHACKLED_SPIRIT: 'A soul still bound. Steel passes mostly through it.',
    FULGURITE_CONSTRUCT: 'Lightning went into the sand and got up again. Even it does not know what it will do next.',
    GLASS_GOLEM: 'Slabs of storm glass standing like a man. It is in no hurry.',
    ANCIENT_CULTIST: 'Dead long ago and still chanting.',
    DOG: 'Loyal once. Hungry now.',
    WOLF: 'Hunts in the cold and does not tire easily.',
    BEAR: 'Slow to anger and very hard to stop.',
    SNOW_LEOPARD: 'You see the eyes last.',
    CAVE_SPIDER: 'Spins in the dark where light seldom reaches.',
    SHACKLED_STEED: 'A horse that never slipped its chains.',
    HAWK: 'Strikes from above, out of reach of a short blade.',
    GRIM_STAG: 'The quarry of the Wild Hunt.',
    DUNE_MAW: 'All mouth, swimming through sand.',
    ICECOIL: 'A serpent of the high snows.',
    THUNDER_LOCUST: 'A swarm that carries the storm with it.',
    POACHERS_NIGHTMARE: 'The forest answering for every snare.',
    TIGER: 'Left in the kennels when the city was sealed. It found enough to eat.',
    BEAST_HANDLER: 'He muzzled his beasts, and then himself. Never fight him while a tiger can hear him.',
    WAR_CONSTRUCT: 'A warlord\'s armour, built to walk through a wall with nobody inside. Its orders were never taken back.',
    NAMUH_SHADOW: 'Somebody was standing here when the light came. It has forgotten who.',
    NAMUH_SHADOW_THIRST: 'It has no shape of its own left, so it takes a little of yours.',
    HANGING_SHROUD: 'First Altus killed the shackled quietly, and called it a fever. When that no longer kept the people calm, it brought them here by the cartload, sewn into sacks. The rope did not finish all of them.',
    SLAG_FIEND: 'A Panzerian blacksmith the curse grafted into his own slag and forge. He is still at work.',
    PANZERKAMFER: 'A war beast plated by Panzerian smiths.',
    DARIUS_THE_GROVELER: 'Told to keep them safe. He kept them quiet.',
    INFERNUS_SENTINEL: 'A furnace given a shape, set to guard the catacombs.',
    JAEGER_SHACKLED: 'Jaeger, going shackled. The knights beside him once broke his army. They move when he moves.',
    ARC_KNIGHT_ESCORT: 'It stands where he stands and stops when he stops. Nothing in the plate but ash.',
    ARC_KNIGHT: 'Armored in cursed Alterian craft, and quick with arcane force.',
    DRY_KRAKEN: 'A sea creature that outlived its sea. Its limbs shield its head.',
    DRY_KRAKEN_TENTACLE: 'Each one cut away opens the head a little more.',
    NIKOLI: 'A Panzerian soldier of the snows.',
    JAEGER_BOSS: 'A Panzerian hunter, at home in the cold.',
    AMPUTATOR_GARRICK: 'A surgeon of the Amputators who kept cutting.',
};

const entry = (id) => {
    if (!ENTITY_DEFINITIONS[id]) return null;
    const book = gameState.bestiary || (gameState.bestiary = {});
    return book[id] || (book[id] = { seen: 0, kills: 0 });
};

/** A combatant or entity's definition id. */
export const speciesOf = (c) => {
    const e = c && (c.originalEntity || c);
    return (e && (e.definitionKey || e.templateId || e.state?.definitionKey || e.state?.templateId)) || null;
};

/* The level the numbers are shown at: the party's highest member's. */
const partyLevel = () => Math.max(1, ...(gameState.party?.members || []).map(m => m.level || 1));

export const PROJECTION_STEPS = [0, 3, 6];   // levels above the party's highest that the stat table looks ahead to

export const DAMAGE_TYPES = ['blunt', 'slash', 'pierce', 'fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark', 'arcane'];

/* A creature's numbers at a level, as it would be made for a fight (its first weapon when it picks from several). */
function statsAt(id, level) {
    const def = ENTITY_DEFINITIONS[id];
    const over = { level, ...(def.armedWith?.length && !def.equipment?.mainHand ? { equipment: { mainHand: def.armedWith[0] } } : {}) };
    return EntityFactory.create(id, over).calculatedStats;
}

/* The combat numbers shown beside their pictures, in STAT_ROWS' order. */
const combatValues = (s) => [
    Math.round(s.maxHp), Math.round(s.maxStamina), Math.round(s.maxInsight), Math.round(s.speed),
    `${Math.round(s.accuracy)}%`, `${Math.round(s.evasion)}%`, `${Math.round(s.critChance * 100)}%`
];
export const STAT_ROWS = ['hp', 'stamina', 'insight', 'speed', 'accuracy', 'evasion', 'critical'];

export const Bestiary = {
    recordSeen(enemies) {
        for (const c of enemies || []) { const e = entry(speciesOf(c)); if (e) e.seen += 1; }
    },
    recordKills(enemies) {
        for (const c of enemies || []) {
            const e = entry(speciesOf(c));
            if (!e) continue;
            e.kills += 1;
            if (!e.seen) e.seen = 1;
        }
    },
    /** The ids discovered, by name. */
    known() {
        return Object.keys(gameState.bestiary || {}).filter(id => ENTITY_DEFINITIONS[id])
            .sort((a, b) => ENTITY_DEFINITIONS[a].name.localeCompare(ENTITY_DEFINITIONS[b].name));
    },
    /** What the party knows of one: { name, kind, kills, note, abilities, weak, resists, drops, next } (null where still unlearnt). */
    info(id) {
        const def = ENTITY_DEFINITIONS[id];
        const rec = (gameState.bestiary || {})[id];
        if (!def || !rec) return null;
        const tags = def.tags || [];
        const boss = tags.includes('BOSS') && rec.kills >= 1;
        const has = (k) => boss || rec.kills >= TIERS[k];
        const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
        const table = def.lootTableId && LootTableDefinitions[def.lootTableId];
        const named = (ids) => [...new Set(ids)].filter(i => ItemDefinitions[i]).map(i => ({ id: i, name: ItemDefinitions[i].name }));
        const drops = table ? named((table.items || []).map(i => (typeof i === 'string' ? i : i.id))) : [];
        const abilities = (def.abilities || []).filter(a => a !== 'rest' && a !== 'punch' && AbilityDefinitions[a])
            .map(a => ({ name: AbilityDefinitions[a].name, icon: AbilityDefinitions[a].icon || { col: 0, row: 0 } }));
        const weapons = named([...(def.armedWith || []), def.equipment?.mainHand].map(w => (typeof w === 'string' ? w : w?.defId)));
        const levels = PROJECTION_STEPS.map(n => partyLevel() + n);
        const sheets = has('stats') || has('resistances') ? levels.map(l => statsAt(id, l)) : null;
        // the TYPE / ATK / DEF / RES table of the character screen: attack and defense at each level, resistance as a percentage
        const typeRows = !sheets ? null : DAMAGE_TYPES.map(type => ({
            type,
            atk: has('stats') ? sheets.map(s => Math.round(s.attack?.[type] || 0)) : null,
            def: has('stats') ? sheets.map(s => Math.round(s.defense?.[type] || 0)) : null,
            res: has('resistances') ? Math.round((sheets[0].resistance?.[type] || 0) * 100) : null
        })).filter(r => r.res || r.atk?.some(Boolean) || r.def?.some(Boolean));
        const nextKills = boss ? null : Object.values(TIERS).filter(n => n > rec.kills).sort((a, b) => a - b)[0] || null;
        return {
            id, name: def.name, kills: rec.kills, seen: rec.seen, statRows: STAT_ROWS,
            kind: tags.filter(t => t !== 'ENTITY' && !t.startsWith('LANG_')).map(t => cap(t.toLowerCase().replace(/_/g, ' '))),
            note: NOTES[id] || '',
            sprite: def.spritePortrait, frameSize: def.frameSize || 128, frames: def.battlePortraitFramesFront || 32,
            levels,
            stats: has('stats') ? sheets.map(combatValues) : null,
            typeRows,
            abilities: has('abilities') ? abilities : null,
            weapons: has('abilities') ? weapons : null,
            drops: has('loot') ? drops : null,
            next: nextKills
        };
    }
};
