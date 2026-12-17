// shared/items/rarity.js: an item's rarity. Each level an item is upgraded raises its rarity one tier, from its definition's own (`rarity`,
// common when it has none) up to legendary at the top: a common sword at level 5 (the most most gear reaches) is legendary.
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/** The rarity of an item of definition `def` at `level` (1: the definition's own). */
export function rarityAt(def, level = 1) {
    const base = Math.max(0, RARITIES.indexOf(String((def && def.rarity) || 'common').toLowerCase()));
    const steps = Math.max(0, Math.floor(level || 1) - 1);
    return RARITIES[Math.min(RARITIES.length - 1, base + steps)];
}

/** An item's rarity: an ItemModel, a saved item ({ defId, level }) or a definition. `def` may be given when the caller has it. */
export function rarityOf(item, def = null) {
    const d = def || (item && (item.definition || item)) || null;
    return rarityAt(d, (item && item.level) || 1);
}

/** "Rare", for a card's type line. */
export const rarityLabel = (rarity) => rarity ? rarity.charAt(0).toUpperCase() + rarity.slice(1) : '';
