import { ItemDefinitions } from './itemDefinitions.js';
import { ENCHANTMENTS, convertAttack, enchantmentOf } from './enchantments.js';
import { rarityAt } from './rarity.js';
import { WEAPON_TRAITS, TRAIT_VALUE_BONUS, traitOf } from './weaponTraits.js';

export class ItemModel {
    constructor(defId, instanceState = {}) {
        const definition = ItemDefinitions[defId];
        if (!definition) {
            throw new Error(`[ItemModel] Definition not found for: ${defId}`);
        }

        this.defId = defId;
        this.definition = definition;
        
        // Unique ID for this specific item instance (persists across saves)
        this.instanceId = instanceState.instanceId || crypto.randomUUID(); 
        
        // Quantity defaults to 1
        this.qty = instanceState.qty || 1;

        // --- NEW: Track instance level (defaults to 1) ---
        this.level = instanceState.level || 1;

        // A weapon's enchantment (items/enchantments.js): { id, share? }, made at the Enchanter's Table. It belongs to this one weapon.
        this.enchantment = (instanceState.enchantment && ENCHANTMENTS[instanceState.enchantment.id]) ? { ...instanceState.enchantment } : null;

        // A found weapon's quirk (items/weaponTraits.js): an id
        this.trait = WEAPON_TRAITS[instanceState.trait] ? instanceState.trait : null;
    }

    // --- STACKING SETTINGS ---
    get stackable() { return this.definition.stackable || false; }
    get maxStack() { return this.definition.maxStack || 1; }

    // --- UPGRADE PROPERTIES (New) ---
    get maxLevel() { return this.definition.maxLevel || 1; }
    get isUpgradeable() { return this.maxLevel > 1; }
    // each upgrade raises it a tier (items/rarity.js)
    get rarity() { return rarityAt(this.definition, this.level); }
    get isMaxLevel() { return this.level >= this.maxLevel; }

    get nextUpgradeCost() {
        if (!this.isUpgradeable || this.isMaxLevel) return null;
        return this.definition.upgradeCosts[this.level + 1];
    }

    // --- BASIC INFO ---
    get name() { return this.definition.name; }
    get description() { return this.definition.description; }
    get type() { return this.definition.type; }
    
    // --- UPDATED: Dynamic Value Calculation ---
    get value() { 
        return this.trait ? Math.floor(this._levelValue() * TRAIT_VALUE_BONUS) : this._levelValue();
    }

    _levelValue() {
        const baseValue = this.definition.value || 0;
        if (this.level === 1) return baseValue;

        // Increases value by 50% per level above 1, compounding.
        const levelMultiplier = Math.pow(1.5, this.level - 1); 
        return Math.floor(baseValue * levelMultiplier);
    }
    
    get slot() { return this.definition.slot || null; }
    get icon() { return this.definition.icon || { col: 0, row: 0 }; }
    
    // --- USABILITY ---
    // Returns array of contexts, e.g. ['menu', 'battle']
    get usability() { return this.definition.usability || []; }
    // A non-consumable that still has a "Use" entry in the item menu (the Fallen Meteorite frees a shackled character); its useAbility says what it does
    get usable() { return !!this.definition.usable; }

    // --- DYNAMIC STATS (Updated for scaling) ---
    // the attack at this level, with an enchantment's conversion on top (part of the physical attack turned into an element's)
    get attack() {
        return convertAttack(this._levelAttack(), enchantmentOf(this));
    }

    _levelAttack() {
        const mult = traitOf(this)?.attack;
        if (!mult) return this._growthAttack();
        return Object.fromEntries(Object.entries(this._growthAttack()).map(([k, v]) => [k, Math.round(v * mult)]));
    }

    _growthAttack() {
        const baseAttack = this.definition.attack || {};
        const growth = this.definition.statGrowth?.attack || {};
        
        if (this.level === 1 || Object.keys(growth).length === 0) return baseAttack;

        const currentAttack = { ...baseAttack };
        const levelUps = this.level - 1;

        for (const [stat, value] of Object.entries(growth)) {
            currentAttack[stat] = (currentAttack[stat] || 0) + (value * levelUps);
        }

        return currentAttack;
    } 
    
    get defense() { 
        const baseDefense = this.definition.defense || {};
        const growth = this.definition.statGrowth?.defense || {};
        
        if (this.level === 1 || Object.keys(growth).length === 0) return baseDefense;

        const currentDefense = { ...baseDefense };
        const levelUps = this.level - 1;

        for (const [stat, value] of Object.entries(growth)) {
            currentDefense[stat] = (currentDefense[stat] || 0) + (value * levelUps);
        }

        return currentDefense;
    }

    get resistances() { return this.definition.resistances || {}; }
    
    // Secondary combat stats (crit, speed, etc.)
    get combat() {
        const base = this.definition.combat || {};
        const extra = traitOf(this)?.combat;
        if (!extra) return base;
        const out = { ...base };
        for (const [k, v] of Object.entries(extra)) out[k] = (out[k] || 0) + v;
        return out;
    }

    // Resource modifiers (maxHp, maxStamina, etc.)
    get resources() { return this.definition.resources || {}; }
    get harvestTool() {
      return this.definition.harvestTool || [];
  }
    // Core attributes (strength, intelligence, etc.)
    get attributes() { return this.definition.attributes || {}; }

    // --- ABILITIES (Updated for level unlocks) ---
    get grantedAbilities() { 
        return this.abilitiesUpTo(this.level);
    }

    /** The abilities it grants at `maxLevel` or below (an enemy's weapon is forged up with its level, but its moves come with the act: EntityModel.abilities). */
    abilitiesUpTo(maxLevel = this.level) {
        const baseAbilities = this.definition.grantedAbilities || [];
        const top = Math.min(this.level || 1, maxLevel || 1);

        // If level 1 or no unlocks exist, just return base abilities
        if (top <= 1 || !this.definition.abilityUnlocks) {
            return baseAbilities;
        }

        // Otherwise, gather all abilities up to that level
        let allAbilities = [...baseAbilities];
        const unlocks = this.definition.abilityUnlocks;

        for (let lvl = 2; lvl <= top; lvl++) {
            if (unlocks[lvl]) {
                allAbilities.push(...unlocks[lvl]); 
            }
        }

        // Return a Set converted back to an array to strip duplicates
        return [...new Set(allAbilities)]; 
    }

    get nextAbilityUnlocks() {
        if (!this.isUpgradeable || this.isMaxLevel || !this.definition.abilityUnlocks) return [];
        return this.definition.abilityUnlocks[this.level + 1] || [];
    }

    get useAbility() { return this.definition.useAbility || null; }

    // --- SERIALIZATION (Updated to save level) ---
    toJSON() {
        return {
            defId: this.defId,
            instanceId: this.instanceId,
            qty: this.qty,
            level: this.level, // IMPORTANT: Saves the item's level!
            ...(this.enchantment ? { enchantment: { ...this.enchantment } } : {}),
            ...(this.trait ? { trait: this.trait } : {})
        };
    }
}