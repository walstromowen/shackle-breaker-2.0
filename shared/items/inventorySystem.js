// shared/items/inventorySystem.js
import { gameState } from '../core/gameState.js';
import { ItemModel } from './itemModel.js';
import { ItemDefinitions } from './itemDefinitions.js';
import { hotbarEntry } from '../abilities/abilityUses.js';

// ---> NEW: Import Quest systems
import { QuestModel } from '../story/questModel.js';
import { QuestDefinitions } from '../story/questDefinitions.js';
import { ActSystem } from '../story/actSystem.js';
import { rollWeaponVariant, rollsVariant, variantName } from './dropVariants.js';
import { events } from '../core/eventBus.js';

export const InventorySystem = {
    /**
     * Adds an item to the party inventory.
     * @param {string} defId - The item definition ID (e.g. "healing_herb")
     * @param {number} amount - How many to add
     */
    /**
     * Loot: like addItem, but a weapon rolls its own level and maybe an enchantment, one by one (items/dropVariants.js). Use it for what a loot
     * table gives (a fallen enemy, a chest, a search), not for what is bought, crafted or handed over. Returns what was added, for the screen:
     * [{ id, qty, name, item }] (a weapon one by one, with its name: "Lv 3 Flame-Wrought Shortsword"; anything else as one entry, name null; `item`
     * is the one now in the bag).
     */
    addLoot(defId, amount = 1, rand = Math.random) {
        const inBag = () => gameState.party.inventory.findLast(i => i.defId === defId) || null;
        if (!rollsVariant(defId)) { this.addItem(defId, amount); return [{ id: defId, qty: amount, name: null, item: inBag() }]; }
        const act = ActSystem.getAct ? ActSystem.getAct() : 1;
        const added = [];
        for (let i = 0; i < amount; i++) {
            const v = rollWeaponVariant(defId, act, rand);
            this.addItem(defId, 1, { level: v.level, ...(v.enchantment ? { enchantment: v.enchantment } : {}), ...(v.trait ? { trait: v.trait } : {}) });
            added.push({ id: defId, qty: 1, name: variantName(defId, v), level: v.level, enchanted: !!v.enchantment, item: inBag() });
        }
        return added;
    },

    /** A bag with its small stacks of the same thing put together (an older save's, from when a stack held fewer). The same items otherwise, in their order. */
    mergeStacks(list) {
        const out = [];
        for (const item of list) {
            if (item.stackable) for (const s of out) {
                if (s.defId !== item.defId || s.qty >= s.maxStack || !item.qty) continue;
                const n = Math.min(s.maxStack - s.qty, item.qty);
                s.qty += n; item.qty -= n;
            }
            if (item.qty > 0) out.push(item);
        }
        return out;
    },

    /** `quiet`: nothing new comes to the player (their own things back, what they set out with): an Insight is not revealed (INSIGHT_GAINED, ui/revelation.js). */
    addItem(defId, amount = 1, extraState = null, { quiet = false } = {}) {
        const inventory = gameState.party.inventory;
        const def = ItemDefinitions[defId];
        if (!def) {
            console.error(`[InventorySystem] Item definition not found: ${defId}`);
            return;
        }

        // Store the original amount being added for quest tracking, 
        // since the 'amount' variable gets decremented in the loop below.
        const amountAdded = amount;
        if (def.insight && !quiet) events.emit('INSIGHT_GAINED', { itemId: defId });

        const isStackable = def.stackable || false;
        const maxStack = def.maxStack || 1;

        // 1. If stackable, try to fill existing stacks first
        if (isStackable) {
            const existingStacks = inventory.filter(i => i.defId === defId && i.qty < maxStack);
            for (const stack of existingStacks) {
                if (amount <= 0) break;
                const space = maxStack - stack.qty;
                const toAdd = Math.min(amount, space);
                stack.qty += toAdd;
                amount -= toAdd;
            }
        }

        // 2. If we still have amount left (or it wasn't stackable), create new stacks
        while (amount > 0) {
            const qtyForThisStack = isStackable ? Math.min(amount, maxStack) : 1;
            const newItem = new ItemModel(defId, { ...(extraState || {}), qty: qtyForThisStack });   // (extraState: a found weapon's level, enchantment)
            inventory.push(newItem);
            amount -= qtyForThisStack;
        }

        // ---> NEW: QUEST PROGRESSION <---
        Object.keys(gameState.quests.active).forEach(questId => {
            const questDef = QuestDefinitions[questId];
            if (questDef) {
                questDef.objectives.forEach(obj => {
                    // Check if this quest needs this specific item
                    if (obj.type === 'obtain_item' && obj.targetId === defId) {
                        const didUpdate = QuestModel.updateProgress(gameState, questId, obj.id, amountAdded);
                        
                        if (didUpdate && QuestModel.checkCompletion(gameState, questId)) {
                            console.log(`[Quest System] Quest Complete: ${questDef.name}!`);
                            // If you have a toast/notification system, you can emit an event here:
                            // events.emit('SHOW_TOAST', { message: `Quest Complete: ${questDef.name}!` });
                        }
                    }
                });
            }
        });
        // --------------------------------
    },

    /**
     * Removes a specific item instance or quantity from the inventory.
     * @param {string} defId - The definition ID to remove
     * @param {number} amount - How many to remove
     */
    removeItem(defId, amount = 1) {
        const inventory = gameState.party.inventory;
        const stacks = inventory
            .filter(i => i.defId === defId)
            .sort((a, b) => a.qty - b.qty);

        let remainingToRemove = amount;

        for (const stack of stacks) {
            if (remainingToRemove <= 0) break;
            if (stack.qty <= remainingToRemove) {
                remainingToRemove -= stack.qty;
                const idx = inventory.indexOf(stack);
                if (idx > -1) inventory.splice(idx, 1);
            } else {
                stack.qty -= remainingToRemove;
                remainingToRemove = 0;
            }
        }
        return remainingToRemove === 0;
    },

    /**
     * Checks if the inventory contains at least X amount of an item
     */
    hasItem(defId, amount = 1) {
        return InventorySystem.countItem(defId) >= amount;
    },

    /** How many of an item the party carries, across all stacks. */
    countItem(defId) {
        return gameState.party.inventory
            .filter(i => i.defId === defId)
            .reduce((sum, i) => sum + i.qty, 0);
    },

    // =========================================================================
    // HOTBAR: consumables and abilities with a use on the map (abilities/abilityUses.js) the player can use straight from the overworld (keys 1-9 and 0, or a
    // click). An ability is 'ability:<id>'. Stored as item DEFINITION ids in gameState.player.hotbar (plain data, so a save keeps it); the count shown
    // is however many of that item the party carries, so a slot survives running out and fills again on pickup.
    // =========================================================================
    HOTBAR_KEYS: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'],   // one slot per key, left to right
    HOTBAR_LABELS: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],                                                   // what the slot shows as its key

    /** The hotbar array (always at least one entry per key). */
    getHotbar() {
        const player = gameState.player;
        if (!Array.isArray(player.hotbar)) player.hotbar = [];
        while (player.hotbar.length < InventorySystem.HOTBAR_KEYS.length) player.hotbar.push(null);
        // (an older save may have what no longer goes on it)
        for (let i = 0; i < player.hotbar.length; i++) {
            const entry = hotbarEntry(player.hotbar[i]);
            if (entry !== player.hotbar[i]) player.hotbar[i] = entry && player.hotbar.includes(entry) ? null : entry;
        }
        return player.hotbar;
    },

    /** Put an item in a slot. An item is on the hotbar once: it leaves any other slot it was in. */
    setHotbarSlot(index, defId) {
        const bar = InventorySystem.getHotbar();
        if (index < 0 || index >= bar.length) return false;
        defId = hotbarEntry(defId);
        if (!defId) return false;
        for (let i = 0; i < bar.length; i++) if (bar[i] === defId) bar[i] = null;
        bar[index] = defId;
        return true;
    },

    clearHotbarSlot(index) {
        const bar = InventorySystem.getHotbar();
        if (index >= 0 && index < bar.length) bar[index] = null;
    },

    /** The slot an item is in, or -1. */
    hotbarSlotOf(defId) {
        return defId ? InventorySystem.getHotbar().indexOf(hotbarEntry(defId) || defId) : -1;
    }
};