// shared/items/salvage.js: breaking a weapon, shield or piece of armor down for its materials. Browser-free.
//
// What comes back (salvageYield):
//   - half of what it takes to make, rounded down (its recipe in craftingRecipeDefinitions, or SALVAGE_BASE for gear that is found, never made),
//     always at least one of its main material;
//   - half of the materials spent on each level it was raised to (its upgradeCosts), so a levelled weapon found on the road is worth breaking
//     down. The coin paid for those levels is not given back, and an enchantment is lost with the item.
// Quest items and anything that is not a weapon, shield or armor cannot be salvaged.
import { ItemDefinitions } from './itemDefinitions.js';
import { craftingRecipeDefinitions, ARMOR_COST } from './craftingRecipeDefinitions.js';

/* the share of the making and of each level's materials that comes back */
export const SALVAGE_SHARE = 0.5;

/* What the gear that has no recipe is made of, as if it had one (the same scale as the recipes). Armor without a recipe goes by its family
   (ARMOR_FAMILY) and the slot's amounts (ARMOR_COST). */
export const SALVAGE_BASE = {
    wooden_club: { hard_wood: 4 },
    mace: { iron_ingot: 6, hard_wood: 2 },
    amputators_saw: { iron_ingot: 5, leather: 2 },
    executioners_axe: { iron_ingot: 8, hard_wood: 3 },
    panzerian_greatsword: { steel_ingot: 3, iron_ingot: 6, leather: 2 }
};
const ARMOR_FAMILY = {
    tattered: ['cotton', null],            // rags: a little cotton and nothing else
    artificers: ['linen', 'cotton'],
    dreamers: ['linen', 'cotton'],
    headhunters: ['leather', 'bone'],
    amputators: ['leather', 'fur'],
    arc_knight: ['iron_ingot', 'fur'],
    panzerian: ['steel_ingot', 'iron_ingot']
};

const defOf = (item) => (item && (item.definition || ItemDefinitions[item.defId] || ItemDefinitions[item.id])) || null;

/** Can this item be broken down? A weapon, shield or piece of armor that is not a quest item. */
export function canSalvage(item) {
    const def = defOf(item);
    return !!(def && !def.questItem && /^(weapon|shield|armor)$/.test(def.type));
}

/** What making the item takes: { materialId: qty }. */
export function makingCost(def) {
    const recipe = Object.values(craftingRecipeDefinitions).find(r => r.outputItemId === def.id);
    if (recipe && recipe.materials) return { ...recipe.materials };
    if (SALVAGE_BASE[def.id]) return { ...SALVAGE_BASE[def.id] };
    if (def.type === 'armor') {
        const family = Object.keys(ARMOR_FAMILY).find(f => def.id.startsWith(f + '_'));
        const [main, bind] = ARMOR_FAMILY[family] || ['leather', 'fur'];
        const [a, b] = ARMOR_COST[def.slot] || [3, 2];
        if (family === 'tattered') return { [main]: 2 };
        return bind ? { [main]: a, [bind]: b } : { [main]: a };
    }
    return { iron_ingot: 2 };
}

/** What salvaging `item` gives: [{ id, qty }], largest first. Empty when it cannot be salvaged. */
export function salvageYield(item) {
    if (!canSalvage(item)) return [];
    const def = defOf(item);
    const out = new Map();
    const add = (id, n) => { if (n > 0 && ItemDefinitions[id]) out.set(id, (out.get(id) || 0) + n); };
    const making = makingCost(def);
    for (const [id, n] of Object.entries(making)) add(id, Math.floor(n * SALVAGE_SHARE));
    if (out.size === 0) {   // a small thing still gives one of what it is mostly made of
        const [main] = Object.entries(making).sort((x, y) => y[1] - x[1])[0] || [];
        if (main) add(main, 1);
    }
    const level = item.level || 1;
    for (let lv = 2; lv <= level; lv++) {
        const cost = def.upgradeCosts && def.upgradeCosts[lv];
        for (const [id, n] of Object.entries((cost && cost.materials) || {})) add(id, Math.floor(n * SALVAGE_SHARE));
    }
    return [...out].map(([id, qty]) => ({ id, qty })).sort((x, y) => y.qty - x.qty);
}

/** "3 Iron Ingot, 1 Hard Wood" */
export function describeYield(list) {
    return list.map(({ id, qty }) => `${qty} ${(ItemDefinitions[id] && ItemDefinitions[id].name) || id}`).join(', ');
}
