import { COMMON_ABILITIES } from '../../../../shared/abilities/abilityUses.js';
import { StatCalculator } from '../../../../shared/characters/statCalculator.js';
import { ranksOf, spellsAt } from '../../../../shared/abilities/insights.js';
import { canWear } from '../../../../shared/items/equipRules.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { AbilitySystem } from '../../../../shared/abilities/abilitySystem.js';
import { TextEntry } from '../../../../shared/core/textEntry.js';
import { gameState } from '../../../../shared/core/gameState.js';

// two columns either side of the portrait: the main hand and the off hand on the same row, the ammo beside the arms, an accessory under each hand
const SLOT_ORDER = ['head', 'torso', 'arms', 'mainHand', 'accessory', 'legs', 'feet', 'ammo', 'offHand', 'accessory2'];
/* the slot an item of this kind goes in also takes it under its other name: an accessory fits either accessory slot */
export const slotTakes = (slotKey, itemSlot) => itemSlot === slotKey || (itemSlot === 'accessory' && slotKey === 'accessory2');

export class CharacterSummaryLogic {
    constructor(config) {
        this.config = config || {};
        this.readOnly = this.config.readOnly || this.config.isCombat || false;
        this.memberIndex = 0;
        
        if (this.config.memberIndex !== undefined) {
            this.memberIndex = this.config.memberIndex;
        } else if (this.config.character) {
            const index = gameState.party.members.findIndex(m =>
                m === this.config.character || m.id === this.config.character.id
            );
            this.memberIndex = index !== -1 ? index : 0;
        }

        // --- NAME EDITING STATE ---
        this.isEditingName = false;
        this.nameInput = new TextEntry("", 16, /^[a-zA-Z0-9 ]$/);
    }

    get currentMember() {
        return gameState.party.members[this.memberIndex];
    }

    get isLocked() {
        const isBattleSelection = this.config && typeof this.config.onItemSelected === 'function';
        return this.readOnly || isBattleSelection;
    }

    // ========================================================
    // NAME EDITING LOGIC
    // ========================================================
    startNameEdit() {
        if (this.readOnly) return;
        this.isEditingName = true;
        // Cache the original name so we can revert if they leave it blank
        this.originalName = this.currentMember.name || "Unknown";
        this.nameInput.reset(this.originalName);
    }

    validateName() {
        if (!this.isEditingName) return false;
        // Mirror Character Creator: Revert if empty, otherwise save trimmed value
        if (this.nameInput.value.trim() === "") {
            this.nameInput.reset(this.originalName);
            this.currentMember.name = this.originalName;
        } else {
            this.currentMember.name = this.nameInput.value.trim();
        }
        this.isEditingName = false;
        return true;
    }

    // ========================================================
    // CORE LOGIC
    // ========================================================
    cycleMember(direction) {
        if (this.isLocked) return false;
        const count = gameState.party.members.length;
        this.memberIndex = (this.memberIndex + direction + count) % count;
        return true;
    }

    getActiveSlots() {
        const member = this.currentMember;
        if (!member) return [];
        const availableSlots = Object.keys(member.equipment || {});
        return availableSlots.sort((a, b) => {
            const indexA = SLOT_ORDER.indexOf(a);
            const indexB = SLOT_ORDER.indexOf(b);
            const indexALower = SLOT_ORDER.findIndex(s => s.toLowerCase() === a.toLowerCase());
            const indexBLower = SLOT_ORDER.findIndex(s => s.toLowerCase() === b.toLowerCase());
            const finalA = (indexA !== -1) ? indexA : (indexALower !== -1 ? indexALower : 99);
            const finalB = (indexB !== -1) ? indexB : (indexBLower !== -1 ? indexBLower : 99);
            return finalA - finalB;
        });
    }

    getFilteredInventory() {
        return gameState.party.inventory.filter(item => item);
    }

    canEquipToSlot(item, targetSlotRaw) {
        const def = ItemDefinitions[item.defId];
        if (!def) return false;
        if (!canWear(def, this.currentMember)) return false;   // a ring is for a person, a saddle for a dog or a leopard (shared/items/equipRules.js)
        const itemSlot = (def.slot || def.type || '').toLowerCase().replace(/\s/g, '');
        const slotKey = targetSlotRaw.toLowerCase().replace(/\s/g, '');
        return slotTakes(slotKey, itemSlot) ||
               (slotKey === 'mainhand' && ['weapon', 'tool', 'twohand', 'onehand'].includes(itemSlot)) ||
               (slotKey === 'offhand' && ['shield', 'weapon', 'onehand'].includes(itemSlot));
    }

    equipItem(inventoryItem, targetSlotOverride, activeSlots) {
        if (this.readOnly) return null;
        const member = this.currentMember;
        let slotName = targetSlotOverride;
        const def = ItemDefinitions[inventoryItem.defId];
        if (def && !canWear(def, member)) return null;   // not for this one to wear (shared/items/equipRules.js)
        const rawItemType = def ? (def.slot || def.type || '').toLowerCase() : '';
        const itemTypeNormalized = rawItemType.replace(/\s/g, '');
        
        const mainHandSlot = activeSlots.find(s => s.toLowerCase() === 'mainhand') || 'mainHand';
        const offHandSlot = activeSlots.find(s => s.toLowerCase() === 'offhand') || 'offHand';
        const currentMainItem = member.equipment[mainHandSlot];
        const currentOffItem = member.equipment[offHandSlot];
        const currentMainDef = currentMainItem ? ItemDefinitions[currentMainItem.defId] : null;
        const isMainTwoHanded = currentMainDef && (currentMainDef.slot || currentMainDef.type || '').toLowerCase().replace(/\s/g, '') === 'twohand';

        // --- SMART ROUTING LOGIC ---
        if (!slotName) {
            if (itemTypeNormalized === 'onehand' || rawItemType === 'weapon') {
                if (currentMainItem && !currentOffItem && !isMainTwoHanded) {
                    slotName = offHandSlot;
                } else {
                    slotName = mainHandSlot;
                }
            } else if (itemTypeNormalized === 'twohand') {
                slotName = mainHandSlot;
            } else if (rawItemType === 'shield') {
                slotName = offHandSlot;
            } else {
                // an accessory goes in the first accessory slot that is free (the first, if both are taken)
                const accs = rawItemType === 'accessory' ? activeSlots.filter(s => slotTakes(s.toLowerCase(), 'accessory')) : [];
                if (accs.length) slotName = accs.find(s => !member.equipment[s]) || accs[0];
                else slotName = activeSlots.find(s => {
                    const sKey = s.toLowerCase();
                    if (sKey === rawItemType) return true;
                    if (sKey === 'mainhand' && rawItemType === 'tool') return true;
                    return false;
                });
            }
            if (!slotName) {
                console.warn("Could not auto-determine slot for item.");
                return null;
            }
        }

        // --- TWO-HANDED RULE ENFORCEMENT ---
        if (itemTypeNormalized === 'twohand') {
            slotName = mainHandSlot;
            if (currentOffItem) {
                member.unequipItem(offHandSlot);
                gameState.party.inventory.push(currentOffItem);
            }
        }
        if (slotName.toLowerCase() === 'offhand' && isMainTwoHanded) {
            member.unequipItem(mainHandSlot);
            gameState.party.inventory.push(currentMainItem);
        }

        // --- EXECUTION ---
        const currentEquip = member.equipment[slotName];
        // more of the arrows already in the slot go onto that stack (up to its most), what does not fit stays in the bag
        if (currentEquip && currentEquip !== inventoryItem && currentEquip.defId === inventoryItem.defId && currentEquip.stackable) {
            const room = Math.max(0, (currentEquip.maxStack || 1) - (currentEquip.qty || 1));
            const moved = Math.min(room, inventoryItem.qty || 1);
            currentEquip.qty = (currentEquip.qty || 1) + moved;
            inventoryItem.qty = (inventoryItem.qty || 1) - moved;
            if (inventoryItem.qty <= 0) {
                const i = gameState.party.inventory.indexOf(inventoryItem);
                if (i > -1) gameState.party.inventory.splice(i, 1);
            }
            return slotName;
        }
        if (currentEquip && currentEquip !== inventoryItem) {
            gameState.party.inventory.push(currentEquip);
        }
        
        const bagIdx = gameState.party.inventory.indexOf(inventoryItem);
        if (bagIdx > -1) {
            gameState.party.inventory.splice(bagIdx, 1);
        }
        
        member.equipItem(slotName, inventoryItem);
        return slotName;
    }

    unequipSlot(slotName) {
        if (this.readOnly) return false;
        const member = this.currentMember;
        const currentEquip = member.equipment[slotName];
        if (currentEquip) {
            member.unequipItem(slotName);
            gameState.party.inventory.push(currentEquip);
            return true;
        }
        return false;
    }

    getDerivedStats() {
        const member = this.currentMember;
        const computedStats = StatCalculator.calculate(member);
        const baseSource = member.state ? member.state.stats : (member.attributes || {});
        
        const formatStat = (key, currentVal) => {
            const base = baseSource[key] || 0;
            return { base: base, bonus: (currentVal - base), total: currentVal };
        };
        
        return {
            ...computedStats,
            maxHp: formatStat('maxHp', computedStats.maxHp || member.maxHp),
            maxStamina: formatStat('maxStamina', computedStats.maxStamina || member.maxStamina),
            maxInsight: formatStat('maxInsight', computedStats.maxInsight || member.maxInsight)
        };
    }

    compileAbilities() {
        const member = this.currentMember;
        const abilityMap = new Map();
        
        if (member.equipment) {
            for (const [slot, item] of Object.entries(member.equipment)) {
                if (!item) continue;
                const def = ItemDefinitions[item.defId];
                const grantedAbilities = (def && (def.abilities || def.grantedAbilities)) || [];
                
                grantedAbilities.forEach(ability => {
                    const id = typeof ability === 'string' ? ability : ability.id;
                    const abilityData = typeof ability === 'object' ? ability : { id, name: id };
                    abilityMap.set(id, {
                        ...abilityData,
                        source: def.name || item.defId,
                        sourceSlot: slot,
                        isEquipment: true
                    });
                });
            }
        }
        
        // spells known from Insight ranks (abilities/insights.js): labelled with the Insight and the rank
        const fromInsight = new Map();
        for (const [el, rank] of Object.entries(ranksOf(member))) {
            for (const id of spellsAt(el, rank)) if (!fromInsight.has(id)) fromInsight.set(id, `Insight, rank ${rank}`);
        }

        const intrinsicAbilities = member.abilities || (member.template && member.template.abilities) || [];
        intrinsicAbilities.forEach(ability => {
            const id = typeof ability === 'string' ? ability : ability.id;
            const abilityData = typeof ability === 'object' ? ability : { id, name: id };
            if (!abilityMap.has(id)) {
                abilityMap.set(id, { ...abilityData, source: fromInsight.get(id) || 'Intrinsic', isEquipment: false, isInsight: fromInsight.has(id) });
            }
        });
        
        // what everyone can do on the map (Cut Tree, Mine, Torchlight, Forage: abilities/abilityUses.js); not looked up in a fight
        if (!this.readOnly) for (const { id, name } of COMMON_ABILITIES) abilityMap.set(id, { id, name, source: 'Everyone', isEquipment: false });

        return Array.from(abilityMap.values());
    }

    dropItem(item, amount = 1) {
        if (this.readOnly) return false;
        const bagIdx = gameState.party.inventory.indexOf(item);
        if (bagIdx > -1) {
            if (item.qty > 1) {
                item.qty -= amount;
                if (item.qty <= 0) {
                    gameState.party.inventory.splice(bagIdx, 1);
                }
            } else {
                gameState.party.inventory.splice(bagIdx, 1);
            }
            return true;
        }
        return false;
    }

    useItem(item, targetMember) {
        if (this.readOnly) return false;
        const def = ItemDefinitions[item.defId];
        if (!def) return false;

        this.lastUseMessage = null; // what happened, for the controller to show the player
        this.lastUseOk = false;
        this.lastUseWorld = false;  // true when an overworld effect (a torch, currency...) ran

        const abilityId = item.useAbility || def.useAbility;
        if (abilityId) {
            if (!AbilitySystem.usableIn(abilityId, 'overworld')) {
                this.lastUseMessage = 'That can only be used in battle.';
                return false;
            }
            // context 'overworld' lets the ability's overworld effects run (AbilitySystem skips them in a battle); Minor Heal and the like work the same either way
            const result = AbilitySystem.execute(abilityId, targetMember, targetMember, { context: 'overworld' });
            this.lastUseOk = !!result.success;
            this.lastUseWorld = result.outcome === 'WORLD';
            this.lastUseMessage = (result.message || '').trim() || (result.success ? 'Used.' : 'It has no effect.');
            if (result.success) {
                console.log(`[Item Use] Success: ${result.message}`);
                return this.dropItem(item, 1);
            } else {
                console.log(`[Item Use] Failed or no effect: ${result.message || "HP already full."}`);
                return false;
            }
        }
        
        console.log(`[Item Use] Used non-ability item: ${item.defId}`);
        return this.dropItem(item, 1);
    }
}