// shared/items/enchantments.js: weapon enchantments. Browser-free, data and pure helpers (the battle reads them in AbilitySystem, the item in ItemModel).
//
// A weapon carries at most one enchantment, on the item itself (item.enchantment = { id, share? }), so it travels with the weapon when it is traded or
// swapped. It is made at the Enchanter's Table (frontend workshop, station 'enchanters_table') from one Insight of an element: the player picks which of that
// element's enchantments the weapon gets (makeEnchantment; a conversion's share is still rolled), and a new one replaces the old. (rollEnchantment picks
// one at random, for anything that hands out an enchanted weapon without asking.)
//
// Two kinds:
//   status    the wielder's damaging hits on an enemy have a 10% chance (`chance`) to put a status on it: Searing (fire: burn), Frostbitten (ice: frozen),
//             Stormstruck (lightning: paralyzed), Venomous (earth: poison). An ability that already has that status adds the chances together (one roll).
//   convert   part of the weapon's blunt / slash / pierce attack (`share`, rolled 25% to 50%) becomes attack in the element, which the wielder's spells of that
//             element hit with (and its own physical strikes lose). One for each magical element: Flame-Wrought, Frost-Wrought...
import { ItemDefinitions } from './itemDefinitions.js';
import { traitOf } from './weaponTraits.js';

export const PHYSICAL_TYPES = ['blunt', 'slash', 'pierce'];

// BALANCE KNOBS
export const STATUS_ENCHANT_CHANCE = 0.10;       // the bonus chance a status enchantment adds to every damaging hit on an enemy
export const STATUS_CHANCE_CAP = 0.75;           // an ability's own chance plus every bonus never goes above this
export const CONVERT_SHARE_MIN = 0.25;           // a conversion moves this much of the weapon's physical attack, at the least...
export const CONVERT_SHARE_MAX = 0.50;           // ...and at the most (in steps of 5%)
export const STATUS_ODDS = 0.5;                  // an element with a status enchantment: the chance the table gives that one rather than its conversion

export const ENCHANTMENTS = {
    // --- status ---
    searing: { id: 'searing', name: 'Searing', kind: 'status', element: 'fire', status: 'burn', chance: STATUS_ENCHANT_CHANCE, duration: 3,
        description: 'Hits on an enemy have a 10% chance to burn it.' },
    frostbitten: { id: 'frostbitten', name: 'Frostbitten', kind: 'status', element: 'ice', status: 'frozen', chance: STATUS_ENCHANT_CHANCE, duration: 2,
        description: 'Hits on an enemy have a 10% chance to freeze it.' },
    stormstruck: { id: 'stormstruck', name: 'Stormstruck', kind: 'status', element: 'lightning', status: 'paralyzed', chance: STATUS_ENCHANT_CHANCE, duration: 2,
        description: 'Hits on an enemy have a 10% chance to paralyze it.' },
    venomous: { id: 'venomous', name: 'Venomous', kind: 'status', element: 'earth', status: 'poison', chance: STATUS_ENCHANT_CHANCE, duration: 3,
        description: 'Hits on an enemy have a 10% chance to poison it.' },
    // --- conversion: part of the weapon's physical attack becomes the element's ---
    fire_wrought: { id: 'fire_wrought', name: 'Flame-Wrought', kind: 'convert', element: 'fire' },
    ice_wrought: { id: 'ice_wrought', name: 'Frost-Wrought', kind: 'convert', element: 'ice' },
    lightning_wrought: { id: 'lightning_wrought', name: 'Storm-Wrought', kind: 'convert', element: 'lightning' },
    water_wrought: { id: 'water_wrought', name: 'Tide-Wrought', kind: 'convert', element: 'water' },
    earth_wrought: { id: 'earth_wrought', name: 'Stone-Wrought', kind: 'convert', element: 'earth' },
    wind_wrought: { id: 'wind_wrought', name: 'Gale-Wrought', kind: 'convert', element: 'wind' },
    light_wrought: { id: 'light_wrought', name: 'Sun-Wrought', kind: 'convert', element: 'light' },
    dark_wrought: { id: 'dark_wrought', name: 'Shadow-Wrought', kind: 'convert', element: 'dark' },
    arcane_wrought: { id: 'arcane_wrought', name: 'Arcane-Wrought', kind: 'convert', element: 'arcane' },
};

/** The enchantments an element's Insight can give: [status?, conversion]. */
export function enchantmentsOfElement(element) {
    return Object.values(ENCHANTMENTS).filter(e => e.element === element);
}

const defOfItem = (item) => (item && (item.definition || ItemDefinitions[item.defId || item.id])) || null;

/** Can this weapon be enchanted? A weapon with some physical attack (not a shield, not an Insight). */
export function canEnchant(item) {
    const def = defOfItem(item);
    if (!def || def.type !== 'weapon') return false;
    return PHYSICAL_TYPES.some(t => (def.attack || {})[t] > 0);
}

/**
 * The table's roll for a weapon enchanted with an Insight of `element`: { id, share? }. `rand` gives numbers in [0, 1).
 * An element with a status enchantment gives it half the time (STATUS_ODDS), its conversion otherwise; a conversion's share is rolled.
 */
export function rollEnchantment(element, rand = Math.random) {
    const options = enchantmentsOfElement(element);
    const status = options.find(e => e.kind === 'status');
    const convert = options.find(e => e.kind === 'convert');
    if (!convert && !status) return null;
    if (status && (!convert || rand() < STATUS_ODDS)) return { id: status.id };
    const steps = Math.round((CONVERT_SHARE_MAX - CONVERT_SHARE_MIN) / 0.05);
    const share = Math.round((CONVERT_SHARE_MIN + Math.floor(rand() * (steps + 1)) * 0.05) * 100) / 100;
    return { id: convert.id, share };
}

/**
 * The enchantment the player chose at the table, made for the weapon: { id } for a status one, { id, share } for a conversion (its share is
 * still rolled, CONVERT_SHARE_MIN to MAX in steps of 5%). Null for an id that is not an enchantment.
 */
export function makeEnchantment(id, rand = Math.random) {
    const e = ENCHANTMENTS[id];
    if (!e) return null;
    if (e.kind !== 'convert') return { id };
    const steps = Math.round((CONVERT_SHARE_MAX - CONVERT_SHARE_MIN) / 0.05);
    return { id, share: Math.round((CONVERT_SHARE_MIN + Math.floor(rand() * (steps + 1)) * 0.05) * 100) / 100 };
}

/** An item's enchantment with its definition merged in ({ id, name, kind, element, share?, status?... }), or null. */
export function enchantmentOf(item) {
    const e = item && item.enchantment;
    if (!e || !ENCHANTMENTS[e.id]) return null;
    return { ...ENCHANTMENTS[e.id], ...e };
}

/** A weapon's attack with its conversion applied: `share` of each physical type moved into the element (rounded, so whole numbers stay whole). */
export function convertAttack(attack, enchantment) {
    if (!enchantment || enchantment.kind !== 'convert' || !attack) return attack;
    const out = { ...attack };
    let moved = 0;
    for (const t of PHYSICAL_TYPES) {
        if (!out[t]) continue;
        const m = Math.round(out[t] * (enchantment.share || 0));
        out[t] -= m;
        moved += m;
    }
    if (moved) out[enchantment.element] = (out[enchantment.element] || 0) + moved;
    return out;
}

/* A conversion turns the weapon's own skills (the abilities it grants) to its element: a Flame-Wrought sword's Slash burns. They hit as the element,
   against the target's defense and resistance to it, and are reckoned from the wielder's attack of the skill's own physical type plus what the
   conversion took out of it (attackBonus), so the skill strikes as hard as before: only the kind of harm changes. */
const grantedOf = (item) => {
    if (Array.isArray(item.grantedAbilities)) return item.grantedAbilities;
    const def = defOfItem(item);
    if (!def) return [];
    const out = [...(def.grantedAbilities || [])];
    for (let l = 2; l <= (item.level || 1); l++) out.push(...((def.abilityUnlocks || {})[l] || []));
    return out;
};

/** The conversion a skill of `entity`'s carries: { element, bonus, name } when the ability is granted by a weapon with a convert enchantment, or null. */
export function enchantedSkill(abilityId, entity) {
    const owner = entity && (entity.originalEntity || entity);
    const equipment = (owner && (owner.state?.equipment || owner.equipment)) || {};
    for (const item of Object.values(equipment)) {
        if (!item || typeof item !== 'object') continue;
        const e = enchantmentOf(item);
        if (!e || e.kind !== 'convert' || !grantedOf(item).includes(abilityId)) continue;
        let bonus = 0;
        if (typeof item._levelAttack === 'function') {
            const before = item._levelAttack() || {}, after = item.attack || {};
            for (const t of PHYSICAL_TYPES) bonus += Math.max(0, (before[t] || 0) - (after[t] || 0));
        }
        return { element: e.element, bonus, name: e.name };
    }
    return null;
}

/** The ability as an enchanted weapon's conversion makes it: its physical damage parts hit as the element (see enchantedSkill), or `def` itself. */
export function withEnchantedSkill(def, skill) {
    if (!def || !skill) return def;
    let changed = false;
    const effects = (def.effects || []).map(e => {
        const type = String(e.damageType || 'blunt').toLowerCase();
        if (e.type !== 'damage' || e.attackType || !PHYSICAL_TYPES.includes(type)) return e;
        changed = true;
        return { ...e, damageType: skill.element, attackType: type, attackBonus: (e.attackBonus || 0) + (skill.bonus || 0) };
    });
    return changed ? { ...def, effects, enchantedBy: skill.name } : def;
}

/** The enchanted name: "Searing Shortsword", "Flame-Wrought Shortsword". */
export function enchantedName(item) {
    const def = defOfItem(item);
    const name = def?.name || item?.name || '';
    const e = enchantmentOf(item);
    return e ? `${e.name} ${name}` : name;
}

/** One line saying what the enchantment does: "Hits on an enemy have a 10% chance to burn it." / "35% of its physical attack is fire." */
export function describeEnchantment(item) {
    const e = enchantmentOf(item);
    if (!e) return '';
    if (e.kind === 'convert') return `${Math.round((e.share || 0) * 100)}% of its physical attack is ${e.element} instead, and its skills deal ${e.element} damage.`;
    return e.description;
}

/** The status chances a combatant's enchanted gear adds to its damaging hits: [{ status, chance, duration, source }]. */
export function enchantmentStatuses(entity) {
    const owner = entity && (entity.originalEntity || entity);
    const equipment = (owner && (owner.state?.equipment || owner.equipment)) || {};
    const out = [];
    for (const item of Object.values(equipment)) {
        const e = item && typeof item === 'object' ? enchantmentOf(item) : null;
        if (e && e.kind === 'status') out.push({ status: e.status, chance: e.chance, duration: e.duration, source: e.name });
        // worn gear with a status of its own (the elemental rings: itemDefinitions.js `hitStatus`)
        const def = item && typeof item === 'object' ? defOfItem(item) : null;
        const hs = def && def.hitStatus;
        if (hs) out.push({ status: hs.status, chance: hs.chance, duration: hs.duration, source: def.name });
        const trait = item && typeof item === 'object' ? traitOf(item) : null;
        if (trait && trait.hitStatus) out.push({ ...trait.hitStatus, source: trait.name });
    }
    return out;
}
