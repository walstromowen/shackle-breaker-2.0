import { gameState } from '../../../../shared/core/gameState.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';

/* the share of its price a shop pays for a weapon, shield or piece of armor (everything else sells for half) */
export const GEAR_SELL_SHARE = 0.3;
import { InventorySystem } from '../../../../shared/items/inventorySystem.js';
import { Covenants } from '../../../../shared/story/covenants.js';

export class ShopLogic {
    constructor(config) {
        this.config = config || {};
        this.shopId = this.config.shopId || 'default_shop';
        
        // 100% clean now. We trust the Factory to have given us a unique instance ID.
        this.encounterInstanceId = this.config.encounterInstanceId || null; 
        
        this.vendorWares = this._initializeWares(this.config.wares || []);
    }

    get partyInventory() {
        return gameState.party.inventory.filter(item => item);
    }

    getShopName() {
        return this.config.shopName || "Merchant";
    }

    getPartyCurrency() {
        return gameState.party.currency || 0;
    }

    _initializeWares(baseWares) {
        // --- TEMPORARY ENCOUNTER PERSISTENCE ---
        if (this.encounterInstanceId) {
            // Because the factory adds Date.now(), a new encounter will NEVER match the old ID.
            if (gameState.tempShopId === this.encounterInstanceId && gameState.tempShopWares) {
                return gameState.tempShopWares; // Load existing state during THIS encounter
            }
            
            // Format the newly rolled wares and cache them temporarily
            const formattedWares = this._formatWares(baseWares);
            gameState.tempShopId = this.encounterInstanceId;
            gameState.tempShopWares = formattedWares;
            return formattedWares;
        }

        // --- PERMANENT SHOP PERSISTENCE (For static towns) ---
        if (!gameState.shops) {
            gameState.shops = {};
        }
        if (gameState.shops[this.shopId]) {
            return gameState.shops[this.shopId];
        }

        const formattedWares = this._formatWares(baseWares);
        gameState.shops[this.shopId] = formattedWares;
        return formattedWares;
    }

    _formatWares(wares) {
        return wares.map(ware => {
            const itemId = ware.defId || ware.id;
            const def = ItemDefinitions[itemId];
            return {
                ...ware,
                defId: itemId,
                name: def?.name || itemId, 
                cost: ware.cost || def?.cost || def?.value || 10,
                type: def?.type || 'item'
            };
        });
    }

    /** What the merchant pays for one of this item: half its value. */
    /* What a shop pays: half the price, but less than a third (GEAR_SELL_SHARE) for weapons and armor, so the gear found on the road is not a
       fountain of coin. A levelled piece's price grows with its level (ItemModel.value). */
    sellValue(item) {
        const def = ItemDefinitions[item.defId];
        const price = (typeof item.value === 'number' && item.value > 0) ? item.value : (def?.cost || def?.value || 10);
        const gear = def && /^(weapon|armor|shield)$/.test(def.type);
        return Math.floor(price * (gear ? GEAR_SELL_SHARE : 0.5));
    }

    buyItem(item, amount = 1) {
        const totalCost = item.cost * amount;
        if (gameState.party.currency >= totalCost) {
            gameState.party.currency -= totalCost;
            InventorySystem.addItem(item.defId, amount);
            // an insight from a covenant's face counts against what the asker's rank allows (story/covenants.js INSIGHT_ALLOWANCE)
            if (item.covenant) Covenants.recordPurchase(item.covenant, item.defId, amount);

            const vendorIdx = this.vendorWares.indexOf(item);
            if (vendorIdx > -1) {
                if (item.qty && item.qty > amount) {
                    item.qty -= amount;
                } else {
                    this.vendorWares.splice(vendorIdx, 1);
                }
            }
            return true;
        }
        return false;
    }

    sellItem(item, amount = 1) {
        const def = ItemDefinitions[item.defId];
        if (def && def.questItem) return false;   // a quest item is not for sale: the quest needs it
        const sellValue = this.sellValue(item);
        const bagIdx = gameState.party.inventory.indexOf(item);

        if (bagIdx > -1) {
            if (gameState.party.currency === undefined) gameState.party.currency = 0;
            gameState.party.currency += (sellValue * amount);

            const existingVendorItem = this.vendorWares.find(w => w.defId === item.defId);
            if (existingVendorItem) {
                existingVendorItem.qty = (existingVendorItem.qty || 1) + amount;
            } else {
                this.vendorWares.push({
                    defId: item.defId,
                    id: item.defId,
                    name: item.name || def?.name || item.defId,
                    cost: def?.cost || def?.value || 10,
                    type: def?.type || 'item',
                    qty: amount
                });
            }

            if (item.qty > amount) {
                item.qty -= amount;
            } else {
                gameState.party.inventory.splice(bagIdx, 1);
            }
            return true;
        }
        return false;
    }
}