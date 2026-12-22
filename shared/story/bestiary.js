// shared/story/bestiary.js: what the party has met and killed, and what it has learnt of each. Browser-free.
//
// gameState.bestiary = { [entityId]: { seen: n, kills: n, level: highest met } }. It is the player's own (saved with the party, per player in multiplayer).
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
    PANZERKAMFER: 'A war beast plated by Panzerian smiths.',
    DARIUS_THE_GROVELER: 'He crawled for power and was given it.',
    INFERNUS_SENTINEL: 'A furnace given a shape, set to guard the catacombs.',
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

const levelFrom = (rec, c) => { rec.level = Math.max(rec.level || 1, (c.originalEntity || c).level || 1); };

export const PROJECTION_STEPS = [0, 3, 6];   // levels above the highest met that the stat table looks ahead to

const best = (table) => Object.entries(table || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0] || null;

/* A creature's numbers at a level, as it would be made for a fight (its first weapon when it picks from several). */
function statsAt(id, level) {
    const def = ENTITY_DEFINITIONS[id];
    const over = { level, ...(def.armedWith?.length && !def.equipment?.mainHand ? { equipment: { mainHand: def.armedWith[0] } } : {}) };
    const s = EntityFactory.create(id, over).calculatedStats;
    const atk = best(s.attack);
    return {
        level,
        attackType: atk ? atk[0] : '',
        values: [
            Math.round(s.maxHp), Math.round(s.maxStamina), Math.round(s.maxInsight), Math.round(s.speed),
            atk ? Math.round(atk[1]) : 0,
            ['blunt', 'slash', 'pierce'].map(t => Math.round(s.defense[t] || 0)).join('/'),
            Math.round(s.accuracy), Math.round(s.evasion), `${Math.round(s.critChance * 100)}%`
        ]
    };
}
export const STAT_ROWS = ['Health', 'Stamina', 'Insight', 'Speed', 'Attack', 'Defense (blunt/slash/pierce)', 'Accuracy', 'Evasion', 'Critical'];

export const Bestiary = {
    recordSeen(enemies) {
        for (const c of enemies || []) { const e = entry(speciesOf(c)); if (e) { e.seen += 1; levelFrom(e, c); } }
    },
    recordKills(enemies) {
        for (const c of enemies || []) {
            const e = entry(speciesOf(c));
            if (!e) continue;
            e.kills += 1;
            levelFrom(e, c);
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
        const res = Object.entries(def.baseStats?.baseResistance || {});
        const pct = (v) => `${Math.round(Math.abs(v) * 100)}%`;
        const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
        const table = def.lootTableId && LootTableDefinitions[def.lootTableId];
        const drops = table ? [...new Set((table.items || []).map(i => ItemDefinitions[typeof i === 'string' ? i : i.id]?.name).filter(Boolean))] : [];
        const abilities = (def.abilities || []).filter(a => a !== 'rest' && a !== 'punch').map(a => AbilityDefinitions[a]?.name).filter(Boolean);
        const weapons = [...(def.armedWith || []), def.equipment?.mainHand].map(w => ItemDefinitions[typeof w === 'string' ? w : w?.defId]?.name).filter(Boolean);
        const nextKills = boss ? null : Object.values(TIERS).filter(n => n > rec.kills).sort((a, b) => a - b)[0] || null;
        return {
            id, name: def.name, kills: rec.kills, seen: rec.seen, statRows: STAT_ROWS,
            kind: tags.filter(t => t !== 'ENTITY' && !t.startsWith('LANG_')).map(t => cap(t.toLowerCase().replace(/_/g, ' '))),
            note: NOTES[id] || '',
            sprite: def.spritePortrait, frameSize: def.frameSize || 128, frames: def.battlePortraitFramesFront || 32,
            stats: has('stats') ? PROJECTION_STEPS.map(n => statsAt(id, (rec.level || 1) + n)) : null,
            abilities: has('abilities') ? abilities : null,
            weapons: has('abilities') ? [...new Set(weapons)] : null,
            weak: has('resistances') ? res.filter(([, v]) => v < 0).map(([k, v]) => `${cap(k)} ${pct(v)}`) : null,
            resists: has('resistances') ? res.filter(([, v]) => v > 0).map(([k, v]) => `${cap(k)} ${pct(v)}`) : null,
            drops: has('loot') ? drops : null,
            next: nextKills
        };
    }
};
