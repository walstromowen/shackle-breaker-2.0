import { DAMAGE_SCALING, ENEMY_DAMAGE_SCALING, BEST_OF_SCALING, DEFENSE_PER_SCALING_POINT, CORRUPTION } from '../core/constants.js';
import { INSIGHT_CORRUPTION } from '../abilities/insights.js';
import { HP_PER_VIGOR_SCALE, VIGOR_DEFENSE_PER_POINT, STAMINA_RECOVERY_PER_DEX, INSIGHT_RECOVERY_PER_ATT, STAMINA_ATTRIBUTES, INSIGHT_ATTRIBUTES,
    ENEMY_VIGOR_DEFENSE_PER_POINT, ENEMY_RECOVERY_PER_POINT, StatCalculator } from './statCalculator.js';
import { rollModifier, formatModifier } from '../story/encounterRolls.js';
import { ATTRIBUTE_CAPS } from './attributeCaps.js';

// What each attribute and stat does, for the in-game help (hover / select one on the level-up, character creator, character summary and
// encounter screens). The words are the game's own: the descriptions come from the first version of the game's stat help, brought up to date.
// The numbers are not typed in here: damage comes from DAMAGE_SCALING (core/constants.js), the pools from the same constants StatCalculator uses
// and the soft and hard caps from ATTRIBUTE_CAPS (attributeCaps.js), so changing the balance changes the help text with it. A "+N per point" is a
// full point's worth, below the first soft cap.

export const ATTRIBUTE_KEYS = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];

const NAMES = {
    vigor: 'Vigor',
    strength: 'Strength',
    dexterity: 'Dexterity',
    intelligence: 'Intelligence',
    attunement: 'Attunement',
};

// Kept short: the first sentence is what the attribute raises (the level-up screen's compact card shows only that), the second what encounters
// roll it for. The numbers are in the rows under it.
const DESCRIPTIONS = {
    vigor: "Toughness: raises max health. Rolled to endure hardship.",
    strength: "Physical power: raises blunt and slash damage and defense, and stamina. Rolled for feats of strength.",
    dexterity: "Finesse: raises slash and pierce damage and defense, and stamina. Rolled for stealth, sleight of hand and agility.",
    intelligence: "Knowledge: raises light, dark and arcane damage and defense, and insight. Rolled for perception and reasoning.",
    attunement: "Bond with the elements: raises elemental damage and defense, and insight. Rolled for intuition and nature.",
};

// A line of the game's story for each attribute, shown last and quietly on the card (italic, muted). Each says how that attribute keeps madness at bay, in the
// voice of the starting backgrounds (character creator): the blacksmiths who kept their sanity, the rangers who left the cities, the scholars who studied magic and
// the hermits who studied it alone. Magic is what drives people mad, and Insight is what it costs. It never carries a number or a rule.
const FLAVOR = {
    vigor: 'A sound body is the last wall madness must climb.',
    strength: 'Honest labour leaves little room for the whispers. The smiths kept their wits.',
    dexterity: 'A mind watching its footing has no time to listen. Keep moving.',
    intelligence: 'Reason is the lamp you hold against the dark. The scholars found it burns thin.',
    attunement: 'Touch magic and it touches back. This is how long you can listen before it answers.',
};

// A fact the rows cannot show, where there is one (one short sentence)
const NOTES = {
    strength: 'Slash uses the higher of Strength or Dexterity.',
    dexterity: 'Slash uses the higher of Strength or Dexterity.',
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// 1 -> "1", 0.65 -> "0.65", 1.5 -> "1.5"
export const trimNumber = (n) => String(Math.round(n * 100) / 100);

const perPoint = (n) => `+${trimNumber(n)} per point`;

/* A beast (a dog, a snow leopard: anything not built like a person, StatCalculator.usesEnemyScaling) plays by other rules, and its help says so:
   Strength feeds every physical attack and Intelligence every magical one (ENEMY_DAMAGE_SCALING); its attributes give no defense, Vigor does
   (ENEMY_VIGOR_DEFENSE_PER_POINT against everything); stamina comes from Dexterity alone and insight from Attunement alone, recovering
   ENEMY_RECOVERY_PER_POINT per point. */
const BEAST_STAMINA = ['dexterity'], BEAST_INSIGHT = ['attunement'];
const BEAST_NOTES = {
    vigor: 'A beast: Vigor is its health and its defense.',
    strength: 'A beast: Strength drives all its physical attacks.',
    dexterity: 'A beast: Dexterity is all its stamina.',
    intelligence: 'A beast: Intelligence drives all its magic.',
    attunement: 'A beast: Attunement is all its insight.',
};

/** The options a screen hands the help cards for one character: its multipliers, whether it is a beast, its own attribute points (for the
 *  encounter roll each one gives) and the game's difficulty. */
export function helpOptionsFor(character, difficulty = 'normal') {
    if (!character) return { difficulty };
    return {
        multipliers: character.statMultipliers || character.state?.statMultipliers,
        enemyRules: StatCalculator.usesEnemyScaling(character),
        rollAttributes: character.attributes || character.state?.attributes || null,
        difficulty,
    };
}

// Damage types an attribute feeds, grouped by weight: [{ types: ['blunt', 'slash', 'pierce'], weight: 1 }, ...]
export function damageTypesFor(attr, table = DAMAGE_SCALING) {
    const groups = new Map();
    for (const [type, weights] of Object.entries(table)) {
        const w = weights[attr];
        if (!w) continue;
        if (!groups.has(w)) groups.set(w, { types: [], weight: w });
        groups.get(w).types.push(type);
    }
    return [...groups.values()].sort((a, b) => b.weight - a.weight);
}

const ELEMENTS = ['fire', 'ice', 'lightning', 'water', 'earth', 'wind'];
// 'Blunt / Slash attack', or 'Every elemental attack' for the six elements (the card's detail line names them)
const groupLabel = (types, stat) => {
    if (types.length === ELEMENTS.length && ELEMENTS.every(t => types.includes(t))) return `Every elemental ${stat}`;
    const MAGIC = [...ELEMENTS, 'light', 'dark', 'arcane'];
    if (types.length === MAGIC.length && MAGIC.every(t => types.includes(t))) return `Every magical ${stat}`;   // a beast's Intelligence
    if (types.length <= 3) return `${types.map(cap).join(' / ')} ${stat}`;
    return `${types.length} damage types (${stat})`;
};
const halfRate = (w) => {
    const per = w * DEFENSE_PER_SCALING_POINT;
    return per === 0.5 ? '+1 per 2 points' : perPoint(per);
};

const joinNames = (types) => {
    const names = types.map(cap);
    if (names.length <= 1) return names.join('');
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
};

// The stats that are not attributes. Where one comes in a version per damage type (attack, defense, resistance), the key is 'attack:blunt'.
export const STAT_KEYS = ['level', 'xp', 'currency', 'skillPoints', 'maxHp', 'maxStamina', 'maxInsight', 'hpRecovery', 'staminaRecovery', 'insightRecovery',
    'speed', 'accuracy', 'evasion', 'critChance', 'critMultiplier', 'corruption', 'attack', 'defense', 'resistance'];
const TYPED_STATS = ['attack', 'defense', 'resistance'];

const STAT_NAMES = {
    level: 'Level', xp: 'Experience', currency: 'Currency', skillPoints: 'Skill Points',
    maxHp: 'Max Health', maxStamina: 'Max Stamina', maxInsight: 'Max Insight',
    hpRecovery: 'Health Recovery', staminaRecovery: 'Stamina Recovery', insightRecovery: 'Insight Recovery',
    speed: 'Speed', accuracy: 'Accuracy', evasion: 'Evasion', critChance: 'Critical', critMultiplier: 'Critical Damage', corruption: 'Corruption',
};

const STAT_DESCRIPTIONS = {
    level: "Value determining one's overall power. Higher levels will result in more dangerous encounters and foes.",
    xp: "Experience earned from fights and encounters. Reaching the amount shown raises one's level and grants a skill point.",
    currency: "Coins carried by the party. They can be used to buy and upgrade items, as well as to barter with others.",
    skillPoints: "Points available to the current character. Each one raises the value of one attribute and its corresponding stats.",
    maxHp: "Value measuring one's life.",
    maxStamina: "Value measuring one's ability to perform physical abilities.",
    maxInsight: "Value measuring one's ability to perform magical abilities.",
    hpRecovery: "Health recovered at the end of a round of combat.",
    staminaRecovery: "Stamina recovered at the end of a round of combat. Outside of combat, it is how fast one gets their breath back, and how long they can run.",
    insightRecovery: "Insight recovered at the end of a round of combat. Outside of combat, it is how fast insight returns while walking.",
    speed: "Additive value impacting ability turn order.",
    accuracy: "How likely one's abilities are to land, where 100% is normal. A hit's chance is the ability's accuracy times this, divided by the target's evasion.",
    evasion: "How hard one is to hit, where 100% is normal. A hostile ability's chance to land is divided by this.",
    critChance: "Chance for an ability to land a critical hit, dealing bonus damage.",
    critMultiplier: "How much damage a critical hit deals, compared to a normal one.",
    corruption: "A measure of one's progress towards becoming shackled. Impacts and is affected by moral decisions.",
};

const an = (word) => (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word;

const TYPED = {
    attack: (type) => `Raw damage delivered to a target as a result of ${an(type)} attack.`,
    defense: (type) => `Additive value negated on receiving ${an(type)} attack.`,
    resistance: (type) => `Multiplicative value negated on receiving ${an(type)} attack.`,
};

// 'attack:blunt' -> { key: 'attack', type: 'blunt' }; 'speed' -> { key: 'speed', type: null }
export function parseStatId(id) {
    const [key, type] = String(id || '').split(':');
    return { key, type: type || null };
}

/**
 * The help for one attribute or stat.
 * @param {string} attr  one of ATTRIBUTE_KEYS or STAT_KEYS ('attack', 'defense' and 'resistance' with a damage type: 'attack:blunt', or opts.type)
 * @param {object} [opts]
 * @param {object} [opts.multipliers]  the character's statMultipliers ({ hpPerVigor, staminaPerDex, insightPerAtt }); defaults match new characters
 * @param {boolean} [opts.skillChecks] add the line about encounter skill checks (the encounter screen)
 * @param {string} [opts.type]  the damage type, for attack / defense / resistance
 * @returns {{ key, name, description, rows: {label, value, kind}[], note: string ('' when there is none), detail: string, flavor: string } | null}
 */
export function getStatDescription(attr, opts = {}) {
    const parsed = parseStatId(attr);
    const key = ATTRIBUTE_KEYS.includes(parsed.key.toLowerCase()) ? parsed.key.toLowerCase() : parsed.key;
    const type = (parsed.type || opts.type || '').toLowerCase() || null;
    if (ATTRIBUTE_KEYS.includes(key)) return describeAttribute(key, opts);
    if (STAT_KEYS.includes(key)) return describeStat(key, type, opts);
    return null;
}

// "max health halved, magic damage +25%" for one corruption tier
const tierEffects = (tier) => {
    const parts = [];
    if (tier.maxHpMultiplier !== undefined) parts.push(tier.maxHpMultiplier === 0.5 ? 'max health halved' : `max health x${trimNumber(tier.maxHpMultiplier)}`);
    if (tier.magicDamageBonus) parts.push(`magic damage +${Math.round(tier.magicDamageBonus * 100)}%`);
    return parts.join(', ');
};

const multipliersOf = (opts) => ({ hpPerVigor: 3, staminaPerDex: 2, insightPerAtt: 2, ...(opts.multipliers || {}) });
const feederRows = (type, kind = 'attack') => Object.entries(DAMAGE_SCALING[type] || {}).map(([attr, w]) => ({ label: NAMES[attr], value: kind === 'attack' ? perPoint(w) : halfRate(w), kind }));
const bestOfNote = (type) => {
    if (!BEST_OF_SCALING.includes(type)) return '';
    return `Uses the higher of ${Object.keys(DAMAGE_SCALING[type]).map(a => NAMES[a]).join(' or ')}, not both. `;
};

function describeStat(key, type, opts) {
    const mults = multipliersOf(opts);
    const beast = !!opts.enemyRules;
    const rows = [];
    let name = STAT_NAMES[key] || cap(key), description = STAT_DESCRIPTIONS[key] || '', note = '';

    if (TYPED_STATS.includes(key)) {
        if (!type || !DAMAGE_SCALING[type]) return null;
        name = `${cap(type)} ${cap(key)}`;
        description = TYPED[key](type);
    }

    if (key === 'level') {
        rows.push({ label: 'Defense (all types)', value: '+1 per 2 levels', kind: 'defense' });
        rows.push({ label: 'Skill points', value: '+1 per level', kind: 'check' });
    } else if (key === 'maxHp') {
        rows.push({ label: NAMES.vigor, value: perPoint(mults.hpPerVigor * HP_PER_VIGOR_SCALE), kind: 'hp' });
        const hpTier = CORRUPTION.TIERS.find(t => t.maxHpMultiplier !== undefined);
        if (hpTier) note = `Gear and traits add to it. From act ${CORRUPTION.REVEAL_ACT}, corruption of ${hpTier.at}% or more ${hpTier.maxHpMultiplier === 0.5 ? 'halves it' : `multiplies it by ${trimNumber(hpTier.maxHpMultiplier)}`}.`;
    } else if (key === 'maxStamina') {
        for (const a of (beast ? BEAST_STAMINA : STAMINA_ATTRIBUTES)) rows.push({ label: NAMES[a], value: perPoint(mults.staminaPerDex), kind: 'stamina' });
        note = 'Stamina pays for physical abilities.';
    } else if (key === 'maxInsight') {
        for (const a of (beast ? BEAST_INSIGHT : INSIGHT_ATTRIBUTES)) rows.push({ label: NAMES[a], value: perPoint(mults.insightPerAtt), kind: 'insight' });
        note = 'Insight pays for spells.';
    } else if (key === 'staminaRecovery') {
        for (const a of (beast ? BEAST_STAMINA : STAMINA_ATTRIBUTES)) rows.push({ label: NAMES[a], value: perPoint(beast ? ENEMY_RECOVERY_PER_POINT : STAMINA_RECOVERY_PER_DEX), kind: 'stamina' });
    } else if (key === 'insightRecovery') {
        for (const a of (beast ? BEAST_INSIGHT : INSIGHT_ATTRIBUTES)) rows.push({ label: NAMES[a], value: perPoint(beast ? ENEMY_RECOVERY_PER_POINT : INSIGHT_RECOVERY_PER_ATT), kind: 'insight' });
    } else if (key === 'corruption') {
        // What it does comes from the same table the game plays by (CORRUPTION in core/constants.js)
        rows.push({ label: 'Each Insight read', value: `+${INSIGHT_CORRUPTION[0]}% to +${INSIGHT_CORRUPTION[INSIGHT_CORRUPTION.length - 1]}%`, kind: 'attack' });
        for (const tier of CORRUPTION.TIERS) rows.push({ label: `At ${tier.at}%`, value: tierEffects(tier), kind: 'defense' });
        rows.push({ label: `At ${CORRUPTION.SHACKLE_AT}%`, value: 'Shackled', kind: 'defense' });
        note = 'Cruel choices raise it and kind ones lower it. A shackled member is down until a fallen meteorite breaks the chains, and may turn on the party first.';
    } else if (key === 'attack') {
        rows.push(...(beast ? Object.entries(ENEMY_DAMAGE_SCALING[type] || {}).map(([a, w]) => ({ label: NAMES[a], value: perPoint(w), kind: 'attack' })) : feederRows(type)));
        note = (beast ? '' : bestOfNote(type)) + "A weapon adds to it, and each ability multiplies it by its power.";
    } else if (key === 'defense') {
        if (!beast) rows.push(...feederRows(type, 'defense'));
        const vigorDef = beast ? ENEMY_VIGOR_DEFENSE_PER_POINT : VIGOR_DEFENSE_PER_POINT;
        if (vigorDef) rows.push({ label: NAMES.vigor, value: halfRate(vigorDef / DEFENSE_PER_SCALING_POINT), kind: 'defense' });
        rows.push({ label: 'Level', value: '+1 per 2 levels', kind: 'defense' });
        note = (beast ? '' : bestOfNote(type)) + 'Taken off every hit of this type, after resistance.';
    } else if (key === 'resistance') {
        note = 'A share of the damage, taken off before defense.';
    } else if (key === 'speed') {
        note = 'The faster side acts first in a round.';
    } else if (key === 'evasion') {
        note = "At 125% evasion, a 95% ability from a normal attacker lands 76% of the time. Hits never land more than 95% of the time, unless they cannot miss.";
    } else if (key === 'accuracy') {
        note = "At 120% against a target with 100% evasion, an 80% ability lands 96%, kept to 95%: hits never land more than 95% of the time, unless they cannot miss.";
    }

    // a stat fed by attributes: its "per point" is a full point's, and a point counts for less past an attribute's soft caps (attributeCaps.js)
    if (!beast && ['maxHp', 'maxStamina', 'maxInsight', 'staminaRecovery', 'insightRecovery', 'attack', 'defense'].includes(key)) {
        note = [note, `An attribute's points count for less past its soft caps (${ATTRIBUTE_CAPS.SOFT.join(' / ')}).`].filter(Boolean).join(' ');
    }
    return { key: type ? `${key}:${type}` : key, name, description, rows, detail: '', note, flavor: '' };
}

function describeAttribute(key, opts) {
    const mults = multipliersOf(opts);
    const rows = [];
    const beast = !!opts.enemyRules;
    const table = beast ? ENEMY_DAMAGE_SCALING : DAMAGE_SCALING;

    if (key === 'vigor') {
        rows.push({ label: 'Max HP', value: perPoint(mults.hpPerVigor * HP_PER_VIGOR_SCALE), kind: 'hp' });
        const vigorDef = beast ? ENEMY_VIGOR_DEFENSE_PER_POINT : VIGOR_DEFENSE_PER_POINT;
        if (vigorDef) rows.push({ label: 'Defense (all types)', value: halfRate(vigorDef / DEFENSE_PER_SCALING_POINT), kind: 'defense' });
    }

    // Attack and defense rows come straight from the scaling table the character plays by (a beast's attributes give no defense)
    for (const { types, weight } of damageTypesFor(key, table)) {
        rows.push({ label: groupLabel(types, 'attack'), value: perPoint(weight), kind: 'attack' });
        if (!beast) rows.push({ label: groupLabel(types, 'defense'), value: halfRate(weight), kind: 'defense' });
    }

    if ((beast ? BEAST_STAMINA : STAMINA_ATTRIBUTES).includes(key)) {
        rows.push({ label: 'Max stamina', value: perPoint(mults.staminaPerDex), kind: 'stamina' });
        rows.push({ label: 'Stamina recovery', value: perPoint(beast ? ENEMY_RECOVERY_PER_POINT : STAMINA_RECOVERY_PER_DEX), kind: 'stamina' });
    }
    if ((beast ? BEAST_INSIGHT : INSIGHT_ATTRIBUTES).includes(key)) {
        rows.push({ label: 'Max insight', value: perPoint(mults.insightPerAtt), kind: 'insight' });
        rows.push({ label: 'Insight recovery', value: perPoint(beast ? ENEMY_RECOVERY_PER_POINT : INSIGHT_RECOVERY_PER_ATT), kind: 'insight' });
    }

    // The soft and hard caps (attributeCaps.js): a point counts for less past each soft cap, and nothing past the hard cap. A beast is not capped.
    if (!beast) rows.push({ label: 'Soft caps', value: `${ATTRIBUTE_CAPS.SOFT.join(' / ')}, max ${ATTRIBUTE_CAPS.HARD}`, kind: 'cap' });

    // Encounters: every attribute is rolled for in skill checks (shared/story/encounterRolls.js): with the character's own points, what it adds
    // now; without, the rule
    const difficulty = opts.difficulty || 'normal';
    const own = opts.rollAttributes && opts.rollAttributes[key];
    rows.push(Number.isFinite(own)
        ? { label: 'Encounter roll', value: `d20 ${rollModifier(own, difficulty) === 0 ? '+0' : formatModifier(rollModifier(own, difficulty))}`, kind: 'check' }
        : { label: 'Encounter roll', value: '+1 per 3 above 10', kind: 'check' });

    // For the elements, say which ones (the row label can only say "Every elemental attack")
    const wide = damageTypesFor(key, table).find(g => g.types.length > 3);
    const detail = wide ? `${joinNames(wide.types)}.` : '';

    return {
        key,
        name: NAMES[key],
        description: DESCRIPTIONS[key],
        rows,
        detail,
        note: (beast ? BEAST_NOTES[key] : NOTES[key]) || '',
        flavor: FLAVOR[key] || '',
    };
}
