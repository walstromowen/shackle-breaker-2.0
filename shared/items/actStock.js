// shared/items/actStock.js: what a travelling trader carries, by act (story/actSystem.js). Browser-free.
//
// An encounter's open_shop decision names a stock (`actStock: 'suspicious_merchant'`); the encounter screen rolls it for the act the player is in
// (rollActStock) and adds it to the decision's fixed `wares`. Each act carries more (`picks`), and from better pools: the pool of an act is its own
// list on top of every earlier act's, with the earlier lists' weights scaled by `older` (the cheap things thin out as the dear ones come in).
// A pick is { id, w (weight), qty: [min, max] } (qty only for things sold by the stack); no item is picked twice in one stock. `recipes`: how many
// crafting recipes the party does not know he has besides (items/recipes.js).

import { pickRecipe } from './recipes.js';

export const ACT_STOCK = {
    // the Suspicious Merchant (story/encounters/suspiciousMerchant.js): a madman's cloak of odds and ends, then black-market finds
    suspicious_merchant: {
        older: 0.5, recipes: 2,
        acts: {
            1: { picks: 6, pool: [
                { id: 'healing_herb', w: 6, qty: [2, 4] }, { id: 'invigorating_herb', w: 4, qty: [2, 3] }, { id: 'illuminating_herb', w: 4, qty: [2, 3] }, { id: 'choking_nettle', w: 3, qty: [2, 4] },
                { id: 'bandage', w: 4, qty: [2, 4] }, { id: 'antidote', w: 3, qty: [1, 3] }, { id: 'torch', w: 3, qty: [1, 2] },
                { id: 'throwing_knife', w: 3, qty: [2, 4] }, { id: 'hunting_arrows', w: 3, qty: [10, 20] }, { id: 'smoke_bomb', w: 2, qty: [1, 2] },
                { id: 'dagger', w: 2 }, { id: 'quarterstaff', w: 1.5 }, { id: 'cloth_hood', w: 2 }, { id: 'cloth_gloves', w: 2 }, { id: 'leather_bracers', w: 1.5 }, { id: 'leather_boots', w: 1.5 },
                { id: 'madmans_tooth_necklace', w: 0.6 },
            ] },
            2: { picks: 8, pool: [
                { id: 'healing_tonic', w: 4, qty: [1, 3] }, { id: 'invigorating_tonic', w: 3, qty: [1, 2] }, { id: 'illuminating_tonic', w: 3, qty: [1, 2] },
                { id: 'poison_throwing_knife', w: 3, qty: [2, 3] }, { id: 'broadhead_arrows', w: 3, qty: [10, 15] }, { id: 'bodkin_arrows', w: 2, qty: [10, 15] },
                { id: 'venom_arrows', w: 2, qty: [8, 12] }, { id: 'escape_rope', w: 2 }, { id: 'bear_trap', w: 1.5 },
                { id: 'leather_armor', w: 2 }, { id: 'leather_helmet', w: 2 }, { id: 'iron_gauntlets', w: 1.5 }, { id: 'iron_greaves', w: 1.5 },
                { id: 'mace', w: 1.5 }, { id: 'spear', w: 1.5 }, { id: 'crossbow', w: 1.5 },
                { id: 'poisonous_ring', w: 0.8 }, { id: 'burning_ring', w: 0.8 }, { id: 'insight_of_fire', w: 0.7 }, { id: 'insight_of_earth', w: 0.7 },
            ] },
            3: { picks: 10, pool: [
                { id: 'fire_arrows', w: 3, qty: [8, 12] }, { id: 'frost_arrows', w: 2, qty: [8, 12] }, { id: 'interior_map', w: 2 },
                { id: 'scythe', w: 2 }, { id: 'glaive', w: 2 }, { id: 'warhammer', w: 2 },
                { id: 'artificers_hood', w: 1.5 }, { id: 'artificers_wraps', w: 1.5 }, { id: 'dreamers_hat', w: 1.5 }, { id: 'dreamers_wraps', w: 1.5 },
                { id: 'amputators_gloves', w: 1.5 }, { id: 'amputators_boots', w: 1.5 },
                { id: 'frozen_ring', w: 1.2 }, { id: 'gusting_ring', w: 1.2 }, { id: 'shocking_ring', w: 1.2 }, { id: 'jar_of_shifting_sands', w: 0.8 },
                { id: 'insight_of_ice', w: 1 }, { id: 'insight_of_lightning', w: 1 }, { id: 'insight_of_wind', w: 1 }, { id: 'shmindolyns_draught', w: 0.8 },
            ] },
            4: { picks: 12, pool: [
                { id: 'shmindolyns_draught', w: 2 }, { id: 'waypoint', w: 1.5 },
                { id: 'panzerian_greatsword', w: 2 }, { id: 'executioners_axe', w: 2 },
                { id: 'artificers_robe', w: 1.5 }, { id: 'dreamers_coat', w: 1.5 }, { id: 'amputators_apron', w: 1.5 },
                { id: 'arc_knight_helm', w: 1.2 }, { id: 'arc_knight_gauntlets', w: 1.2 }, { id: 'panzerian_helm', w: 1 }, { id: 'panzerian_sabatons', w: 1 },
                { id: 'insight_of_arcane', w: 1.2 }, { id: 'insight_of_light', w: 1.2 }, { id: 'insight_of_darkness', w: 1.2 }, { id: 'insight_of_water', w: 1.2 },
                { id: 'namuh_charm', w: 0.8 }, { id: 'quiver', w: 0.8 },
            ] },
        },
    },
    // the Crazed Shopkeeper (story/encounters/crazedShopkeeper.js): what a village shop kept, and then what he has hoarded since the world went wrong
    crazed_shopkeeper: {
        older: 0.45, recipes: 3,
        acts: {
            1: { picks: 6, pool: [
                { id: 'healing_herb', w: 5, qty: [3, 5] }, { id: 'bandage', w: 5, qty: [3, 5] }, { id: 'antidote', w: 3, qty: [2, 3] }, { id: 'torch', w: 4, qty: [2, 3] },
                { id: 'bedroll', w: 2 }, { id: 'hunting_arrows', w: 3, qty: [15, 25] }, { id: 'healing_tonic', w: 2, qty: [1, 2] },
                { id: 'cloth_robe', w: 2 }, { id: 'cloth_pants', w: 2 }, { id: 'cloth_shoes', w: 2 }, { id: 'leather_helmet', w: 1.5 }, { id: 'leather_leggings', w: 1.5 },
                { id: 'shortsword', w: 1.5 }, { id: 'shortbow', w: 1.5 }, { id: 'wooden_buckler', w: 1.5 },
            ] },
            2: { picks: 8, pool: [
                { id: 'healing_tonic', w: 4, qty: [2, 3] }, { id: 'invigorating_tonic', w: 3, qty: [1, 3] }, { id: 'illuminating_tonic', w: 3, qty: [1, 3] },
                { id: 'escape_rope', w: 2 }, { id: 'broadhead_arrows', w: 3, qty: [12, 20] }, { id: 'bodkin_arrows', w: 3, qty: [12, 20] },
                { id: 'leather_armor', w: 2.5 }, { id: 'iron_helmet', w: 2 }, { id: 'iron_armor', w: 1.5 }, { id: 'iron_boots', w: 2 },
                { id: 'handaxe', w: 1.5 }, { id: 'mace', w: 1.5 }, { id: 'crossbow', w: 1.5 }, { id: 'spear', w: 1.5 },
                { id: 'quiver', w: 0.7 }, { id: 'nobles_ring', w: 0.4 },
            ] },
            3: { picks: 10, pool: [
                { id: 'fire_arrows', w: 2.5, qty: [10, 15] }, { id: 'frost_arrows', w: 2.5, qty: [10, 15] }, { id: 'venom_arrows', w: 2.5, qty: [10, 15] },
                { id: 'interior_map', w: 2 }, { id: 'smoke_bomb', w: 2, qty: [2, 3] }, { id: 'bear_trap', w: 1.5 },
                { id: 'glaive', w: 2 }, { id: 'warhammer', w: 2 }, { id: 'scythe', w: 1.5 },
                { id: 'artificers_leggings', w: 1.5 }, { id: 'artificers_boots', w: 1.5 }, { id: 'dreamers_hakama', w: 1.5 }, { id: 'dreamers_tabi', w: 1.5 },
                { id: 'amputators_hood', w: 1.5 }, { id: 'amputators_trousers', w: 1.5 },
                { id: 'royal_guards_signet', w: 0.8 }, { id: 'grim_stag_antler', w: 0.8 }, { id: 'elbow_blade', w: 0.8 },
            ] },
            4: { picks: 12, pool: [
                { id: 'shmindolyns_draught', w: 2 }, { id: 'waypoint', w: 1.5 },
                { id: 'arc_knight_cuirass', w: 1.5 }, { id: 'arc_knight_greaves', w: 1.5 }, { id: 'arc_knight_sabatons', w: 1.5 },
                { id: 'panzerian_cuirass', w: 1 }, { id: 'panzerian_gauntlets', w: 1 }, { id: 'panzerian_greaves', w: 1 },
                { id: 'artificers_robe', w: 1.2 }, { id: 'dreamers_coat', w: 1.2 },
                { id: 'panzerian_greatsword', w: 1.5 }, { id: 'executioners_axe', w: 1.5 },
                { id: 'panzerian_spring_inserts', w: 0.8 }, { id: 'frozen_ring', w: 1 }, { id: 'shocking_ring', w: 1 }, { id: 'gusting_ring', w: 1 },
            ] },
        },
    },
};

const ACTS = (stock) => Object.keys(stock.acts).map(Number).sort((a, b) => a - b);

/** The pool a stock draws from in `act`: every act's list up to it, the earlier ones' weights scaled by `older` for each act since. */
export function actPool(stockId, act) {
    const stock = ACT_STOCK[stockId];
    if (!stock) return [];
    const acts = ACTS(stock);
    const top = acts.filter(n => n <= act).pop() ?? acts[0];
    const out = new Map();
    for (const n of acts) {
        if (n > top) break;
        const scale = Math.pow(stock.older ?? 0.5, top - n);
        for (const p of stock.acts[n].pool) out.set(p.id, { ...p, w: (out.has(p.id) ? out.get(p.id).w : 0) + p.w * scale });
    }
    return [...out.values()];
}

/** How many things a stock carries in `act`. */
export function actPicks(stockId, act) {
    const stock = ACT_STOCK[stockId];
    if (!stock) return 0;
    const acts = ACTS(stock);
    const top = acts.filter(n => n <= act).pop() ?? acts[0];
    return stock.acts[top].picks;
}

/** A stock rolled for `act`: [{ id, qty }], no item twice. `rand` gives numbers in [0, 1). `exclude`: ids never rolled (the trader's fixed wares). */
export function rollActStock(stockId, act, rand = Math.random, exclude = []) {
    const skip = new Set(exclude);
    let pool = actPool(stockId, act).filter(p => !skip.has(p.id));
    const out = [];
    for (let n = actPicks(stockId, act); n > 0 && pool.length; n--) {
        const sum = pool.reduce((s, p) => s + p.w, 0);
        let roll = rand() * sum, pick = pool[pool.length - 1];
        for (const p of pool) { roll -= p.w; if (roll < 0) { pick = p; break; } }
        pool = pool.filter(p => p !== pick);
        const [lo, hi] = pick.qty || [1, 1];
        out.push({ id: pick.id, qty: lo + Math.floor(rand() * (hi - lo + 1)) });
    }
    return out;
}

/** The recipes a stock has beside its goods: [{ id, qty: 1 }], each one the party neither knows nor carries. */
export function rollRecipes(stockId, rand = Math.random) {
    const out = [];
    for (let n = (ACT_STOCK[stockId] || {}).recipes || 0; n > 0; n--) {
        const id = pickRecipe(rand(), out.map((o) => o.id));
        if (id) out.push({ id, qty: 1 });
    }
    return out;
}
