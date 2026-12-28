// shared/abilities/fieldAbilities.js: what the party can do to the world itself, from the overworld hotbar: fell a tree, break a rock, light a
// torch. Each is put on a hotbar slot on the Character screen, takes a share of the leader's max stamina, and then needs a while before it
// can be used again. A new one is an entry here (and its picture: tools/art/fieldAbilityIcons.py); OverworldController.useFieldAbility does it.
//
//   does: 'harvest'  works the thing in front of the player that asks for `tool` (interaction.tool on the map object); someone must carry one
//         'item'     uses up one of `item`, with that item's own ability (abilityDefinitions.js)
//         'gather'   picks up everything lying within `reach` tiles
//   stamina: a share of the leader's max.  cooldown: seconds, from when it is done.
//   nothing: what is said when there is nothing to use it on.
//
// On the hotbar (gameState.player.hotbar) one is kept as 'ability:<id>', beside the items kept by their own ids.
import { ItemDefinitions } from '../items/itemDefinitions.js';

export const FIELD_ABILITIES = {
    cut_tree: {
        id: 'cut_tree', name: 'Cut Tree', icon: { col: 19, row: 16 }, does: 'harvest', tool: 'axe', stamina: 0.08, cooldown: 6,
        description: 'Fell the tree in front of you for its wood.', needs: 'Needs an axe in the bag or in hand.',
        noTool: 'You need an axe for that.', nothing: 'Face a tree to cut it down.'
    },
    mine: {
        id: 'mine', name: 'Mine', icon: { col: 20, row: 16 }, does: 'harvest', tool: 'pickaxe', stamina: 0.08, cooldown: 6,
        description: 'Break the boulder or ore in front of you.', needs: 'Needs a pickaxe in the bag or in hand.',
        noTool: 'You need a pickaxe for that.', nothing: 'Face a boulder or an ore deposit to mine it.'
    },
    light_torch: {
        id: 'light_torch', name: 'Light Torch', icon: { col: 15, row: 15 }, does: 'item', item: 'torch', stamina: 0, cooldown: 10,
        description: 'Light a torch: a wider, warmer light for eight hours.', needs: 'Uses up one torch.',
        noTool: 'You have no torches.'
    },
    forage: {
        id: 'forage', name: 'Forage', icon: { col: 21, row: 16 }, does: 'gather', reach: 3, stamina: 0.05, cooldown: 15,
        description: 'Gather everything lying within three tiles: herbs, sticks, stones.',
        nothing: 'There is nothing to gather here.'
    }
};

const PREFIX = 'ability:';
const drawable = new Map();

/** The field ability a hotbar entry stands for, or null (an item, an empty slot). */
export const fieldAbilityOf = (entry) => (typeof entry === 'string' && entry.startsWith(PREFIX) && FIELD_ABILITIES[entry.slice(PREFIX.length)]) || null;

export const fieldEntry = (id) => PREFIX + id;

/** What an item stands for on the hotbar: a harvesting tool its work, a torch its lighting; anything else itself. */
export function hotbarEntry(entry) {
    const def = entry && ItemDefinitions[entry];
    if (!def) return entry;
    const tools = Array.isArray(def.harvestTool) ? def.harvestTool : [];
    const ab = Object.values(FIELD_ABILITIES).find(a => (a.tool && tools.includes(a.tool)) || a.item === entry);
    return ab ? fieldEntry(ab.id) : entry;
}

/** The field ability that works a map object asking for this tool ('axe', 'pickaxe'), or null. */
export const fieldAbilityForTool = (tool) => Object.values(FIELD_ABILITIES).find(a => a.does === 'harvest' && a.tool === tool) || null;

/** What to draw and name for a hotbar entry: the item's definition, or a field ability in the same shape. */
export function hotbarDef(entry) {
    const ab = fieldAbilityOf(entry);
    if (!ab) return (entry && ItemDefinitions[entry]) || null;
    if (!drawable.has(ab.id)) drawable.set(ab.id, { id: entry, name: ab.name, type: 'ability', iconSheet: 'abilities', icon: ab.icon });
    return drawable.get(ab.id);
}
