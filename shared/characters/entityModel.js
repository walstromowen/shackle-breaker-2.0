import { packageOf, packageAbilitiesAt } from './naturalPackages.js';
import { StatCalculator } from './statCalculator.js';
import { isImmuneToStatus } from '../abilities/statusImmunity.js';
import { AbilityFactory } from '../abilities/abilityFactory.js';
import { enchantedSkill, withEnchantedSkill } from '../items/enchantments.js';
import { insightSpells } from '../abilities/insights.js';

const EXTRA_SLOTS = ['accessory', 'accessory2', 'ammo'];

export class EntityModel {
    constructor(config) {
        this.state = structuredClone(config);

        if (config.equipment) {
            this.state.equipment = config.equipment;
        }
        if (config.inventory) {
            this.state.inventory = config.inventory;
        }

        // =========================================================
        // 1. INITIALIZATION
        // =========================================================
        if (!this.state.baseStats) {
            this.state.baseStats = {
                maxHp: 10, maxStamina: 10, maxInsight: 10,
                hpRecovery: 0, staminaRecovery: 0, insightRecovery: 0,
                speed: 0, corruption: 0, critical: 0.05,
                baseAttack: { blunt: 0, slash: 0, pierce: 0 },
                baseDefense: { blunt: 0, slash: 0, pierce: 0 }
            };
        }

        if (!this.state.stats) {
            this.state.stats = { hp: this.state.baseStats.maxHp, stamina: this.state.baseStats.maxStamina, insight: this.state.baseStats.maxInsight };
        }
        if (!this.state.attributes) {
            this.state.attributes = { vigor: 0, strength: 0, dexterity: 0, intelligence: 0, attunement: 0 };
        }
        if (!this.state.statMultipliers) {
            this.state.statMultipliers = { hpPerVigor: 3, staminaPerDex: 2, insightPerAtt: 2 };
        }

        if (!this.state.spriteOverworld) this.state.spriteOverworld = "missing_texture";
        if (!this.state.spritePortrait) this.state.spritePortrait = "missing_face";
        if (!this.state.crySound) this.state.crySound = "generic_cry";
        if (!this.state.deathSound) this.state.deathSound = "generic_faint";
        
        if (!this.state.traits) this.state.traits = [];
        if (!this.state.equipment) this.state.equipment = {};
        // every person and beast has two accessory slots and an ammo slot: a save from before they were there, or a companion defined with
        // a few slots of its own, gets the missing ones, empty
        if ((this.state.tags || []).some(t => t === 'HUMANOID' || t === 'BEAST')) {
            for (const slot of EXTRA_SLOTS) if (!(slot in this.state.equipment)) this.state.equipment[slot] = null;
        }
        if (!Array.isArray(this.state.inventory)) this.state.inventory = [];
        if (!this.state.statusEffects) this.state.statusEffects = [];
        if (typeof this.state.lootTableId === 'undefined') this.state.lootTableId = null;
        if (!this.state.traitRewards) this.state.traitRewards = []; // <-- Default to empty array

        if (typeof this.state.xp === 'undefined') this.state.xp = 0;
        if (typeof this.state.maxXp === 'undefined') this.state.maxXp = 100;
        if (typeof this.state.skillPoints === 'undefined') this.state.skillPoints = 0;
        if (typeof this.state.level === 'undefined') this.state.level = 1;

        this._learnedAbilities = [];
        if (this.state.abilities) {
            const innateMoves = AbilityFactory.createAbilities(this.state.abilities);
            this.addAbilities(innateMoves, 'innate');
        }
    }

    // =========================================================
    // GETTERS & SETTERS
    // =========================================================
    get id() { return this.state.id; }
    get name() { return this.state.name; }
    set name(val) { this.state.name = val; }
    get frameSize() { return this.state.frameSize; }
    get spritePortrait() { return this.state.spritePortrait; }
    get spriteOverworld() { return this.state.spriteOverworld; }
    get battlePortraitFramesFront() { return this.state.battlePortraitFramesFront; }
    get battlePortraitFramesBack() { return this.state.battlePortraitFramesBack; }
    get crySound() { return this.state.crySound; }
    get deathSound() { return this.state.deathSound; }

    get level() { return this.state.level; }
    set level(val) { this.state.level = val; }
    get xp() { return this.state.xp; }
    set xp(val) { this.state.xp = val; }
    get maxXp() { return this.state.maxXp; }
    set maxXp(val) { this.state.maxXp = val; }
    get skillPoints() { return this.state.skillPoints; }
    set skillPoints(val) { this.state.skillPoints = val; }

    get attributes() { return this.state.attributes; }
    get statMultipliers() { return this.state.statMultipliers; }
    get equipment() { return this.state.equipment; }
    get statusEffects() { return this.state.statusEffects; }
    get traits() { return this.state.traits; }
    get tags() { return this.state.tags || []; }
    get baseStats() { return this.state.baseStats; }
    get lootTableId() { return this.state.lootTableId; }
    get traitRewards() { return this.state.traitRewards; } // <-- Added Getter

    // =========================================================
    // CALCULATED STATS
    // =========================================================
    get calculatedStats() { return StatCalculator.calculate(this); }
    get attack() { return this.calculatedStats.attack; }
    get defense() { return this.calculatedStats.defense; }
    get resistance() { return this.calculatedStats.resistance; }
    get speed() { return this.calculatedStats.speed; }
    get critical() { return this.calculatedStats.critChance; }
    get critMultiplier() { return this.calculatedStats.critMultiplier; }
    get corruption() { return this.calculatedStats.corruption; }
    get hpRecovery() { return this.calculatedStats.hpRecovery ?? this.state.baseStats.hpRecovery; }
    get staminaRecovery() { return this.calculatedStats.staminaRecovery ?? this.state.baseStats.staminaRecovery; }
    get insightRecovery() { return this.calculatedStats.insightRecovery ?? this.state.baseStats.insightRecovery; }

    // =========================================================
    // RESOURCES
    // =========================================================
    modifyResource(resourceId, amount, isPercent = false) {
        if (this[resourceId] === undefined) {
            console.warn(`[EntityModel] Resource '${resourceId}' not found.`);
            return 0;
        }
        let finalChange = amount;
        if (isPercent) {
            const maxKey = `max${resourceId.charAt(0).toUpperCase() + resourceId.slice(1)}`;
            const maxVal = this[maxKey] || 0;
            finalChange = Math.trunc(maxVal * (amount / 100));
        }
        const oldValue = this[resourceId];
        this[resourceId] += finalChange;
        return this[resourceId] - oldValue;
    }

    get hp() { return this.state.stats.hp; }
    // whole numbers only. A shackled character is down like a fainted one and stays down: no healing, rest or revival gives health back until they are freed
    // (CorruptionSystem.unshackle clears the flag first).
    set hp(val) { this.state.stats.hp = this.state.shackled ? 0 : Math.max(0, Math.min(Math.round(val), this.maxHp)); }
    get shackled() { return !!this.state.shackled; }
    get maxHp() { return this.calculatedStats.maxHp; }

    get stamina() { return this.state.stats.stamina; }
    set stamina(val) { this.state.stats.stamina = Math.max(0, Math.min(Math.round(val), this.maxStamina)); }   // whole numbers only
    get maxStamina() { return this.calculatedStats.maxStamina; }

    get insight() { return this.state.stats.insight; }
    set insight(val) { this.state.stats.insight = Math.max(0, Math.min(Math.round(val), this.maxInsight)); }   // whole numbers only
    get maxInsight() { return this.calculatedStats.maxInsight; }

    addTrait(traitId) {
        if (!this.state.traits.includes(traitId)) this.state.traits.push(traitId);
    }
    removeTrait(traitId) {
        const idx = this.state.traits.indexOf(traitId);
        if (idx > -1) {
            this.state.traits.splice(idx, 1);
            this.hp = this.hp;
            this.stamina = this.stamina;
            this.insight = this.insight;
        }
    }

    // =========================================================
    // ABILITY & ITEM MANAGEMENT
    // =========================================================
    get abilities() {
        const activeList = [...(this._learnedAbilities || [])];
        // the spells of the character's Insight ranks (abilities/insights.js)
        const spells = insightSpells(this);
        if (spells.length) {
            AbilityFactory.createAbilities(spells).forEach(move => {
                if (!move || activeList.find(a => a.id === move.id)) return;
                move.source = 'insight';
                activeList.push(move);
            });
        }
        // An enemy learns its moves with the acts, not with its level (state.actAbilityCap, set by SceneManager START_BATTLE to the act): its gear
        // grants only what that gear grants at a level no higher than the act, and its natural package one move fewer than the act. Its stats
        // still grow with its level. A recruit loses the cap (EntityFactory.removeLevelEdge).
        const actCap = Number.isInteger(this.state.actAbilityCap) ? this.state.actAbilityCap : null;
        // a natural package's moves, one every 5 levels (characters/naturalPackages.js)
        let learned = packageAbilitiesAt(packageOf(this), this.level ?? this.state.level);
        if (actCap !== null) learned = learned.slice(0, Math.max(0, actCap - 1));
        if (learned.length) {
            AbilityFactory.createAbilities(learned).forEach(move => {
                if (!move || activeList.find(a => a.id === move.id)) return;
                move.source = 'Innate';   // built in: the abilities screen shows it as innate, like its own
                activeList.push(move);
            });
        }
        if (this.state.equipment) {
            Object.values(this.state.equipment).forEach(item => {
                if (item && item.grantedAbilities) {
                    const granted = actCap !== null && typeof item.abilitiesUpTo === 'function' ? item.abilitiesUpTo(actCap) : item.grantedAbilities;
                    const gearMoves = AbilityFactory.createAbilities(granted);
                    gearMoves.forEach(move => {
                        move.source = 'equipment';
                        const conv = withEnchantedSkill(move.config, enchantedSkill(move.id, this));
                        if (conv !== move.config) move.config = conv;
                        if (!activeList.find(a => a.id === move.id)) {
                            activeList.push(move);
                        }
                    });
                }
            });
        }
        return activeList;
    }

    addAbilities(abilityList, source = 'innate') {
        if (!abilityList || abilityList.length === 0) return;
        abilityList.forEach(ability => {
            ability.source = source;
            if (!this._learnedAbilities.find(a => a.id === ability.id)) {
                this._learnedAbilities.push(ability);
            }
        });
    }

    removeAbilitiesBySource(source) {
        if (source === 'innate') return;
        this._learnedAbilities = this._learnedAbilities.filter(a => a.source !== source);
    }

    equipItem(slot, itemModel) {
        this.unequipItem(slot);
        this.state.equipment[slot] = itemModel;
    }

    unequipItem(slot) {
        this.state.equipment[slot] = null;
        this.hp = this.hp;
        this.stamina = this.stamina;
        this.insight = this.insight;
    }

    // =========================================================
    // STATUS EFFECT MANAGEMENT
    // =========================================================
    /** Puts a status on this creature. Returns false (and puts nothing on) when it is immune to it (abilities/statusImmunity.js). */
    applyStatusEffect(activeEffect) {
        if (activeEffect && isImmuneToStatus(this, activeEffect.id)) return false;
        // A boss shrugs things off: a status someone else puts on it lasts half as long (rounded up, at least a turn). Not one with no end,
        // not one for the whole fight (the weather's), and not what the boss casts on itself (Darius's own Bless lasts its full time).
        if (activeEffect && (this.state.tags || []).includes('BOSS')) {
            const by = activeEffect.inflictor;
            const ownCast = !!by && (by === this || by.originalEntity === this);
            const c = activeEffect.charges;
            if (!ownCast && !activeEffect.isInfinite && Number.isFinite(c) && c > 1 && c < 99) activeEffect.charges = Math.max(1, Math.ceil(c / 2));
        }
        const existingEffect = this.state.statusEffects.find(e => e.id === activeEffect.id);
        if (existingEffect) {
            existingEffect.charges = activeEffect.charges;
            // a buff or debuff put on at a higher level than it has (statusEffectDefinitions.js STATUS_LEVELS) rises to it; it never drops a level this way
            if (existingEffect.def && existingEffect.def.leveled && (activeEffect.stacks || 1) > (existingEffect.stacks || 1)) existingEffect.stacks = activeEffect.stacks;
        } else {
            this.state.statusEffects.push(activeEffect);
        }
        return true;
    }

    removeStatusEffect(effectId) {
        this.state.statusEffects = this.state.statusEffects.filter(e => e.id !== effectId);
    }

    clearAllStatusEffects() {
        this.state.statusEffects = [];
    }

    hasStatusEffect(effectId) {
        return this.state.statusEffects.some(e => e.id === effectId);
    }

    isDead() { return this.hp <= 0; }
    toJSON() { return this.state; }
}


