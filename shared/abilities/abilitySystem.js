import { events } from '../core/eventBus.js';
import { equippedTraits, temperDamage } from '../items/weaponTraits.js';
import { isImmuneToStatus } from './statusImmunity.js';
import { CombatCalculator } from '../battle/combatCalculator.js';
import { StatusEffectFactory } from './statusEffectFactory.js';
import { StatusEffectDefinitions } from './statusEffectDefinitions.js';
import { AbilityDefinitions } from './abilityDefinitions.js';
import { AbilityModel } from './abilityModel.js';
import { gameState } from '../core/gameState.js';
import { CorruptionSystem } from '../characters/corruptionSystem.js';
import { TRAIT_DEFINITIONS } from './traitDefinitions.js';
import { rng } from '../core/random.js';
import { tellTruth } from './forbiddenTruths.js';
import { INSIGHT_ITEMS, rankOf, maxRank, corruptionForRank, spellsOfRank } from './insights.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { CraftingManager } from '../items/craftingManager.js';
import { craftingRecipeDefinitions } from '../items/craftingRecipeDefinitions.js';
import { knowsRecipe } from '../items/recipes.js';
import { enchantmentStatuses, STATUS_CHANCE_CAP, enchantedSkill, withEnchantedSkill } from '../items/enchantments.js';
import { withAmmo, spendAmmo } from '../items/ammo.js';

/* Effect types that are real but resolved by the battle code itself, not here: they must not trigger the "unknown effect type" warning. */
const EFFECTS_HANDLED_ELSEWHERE = ['summon', 'switch_self', 'transform'];   // summon / transform: battle/summons.js

export class AbilitySystem {
    /* Set by the scene manager. Overworld effects that must change the live scene (leaving an interior...) return `worldAction: { type, ... }`; it is handed to this
       function the moment the effect runs, so every caller (hotbar, item menu, anything later) gets the behaviour without doing anything. shared/ may not import
       the client, which is why the client plugs itself in here. */
    static worldActionHandler = null;

    /* Where may this ability be used? 'battle', 'overworld' or 'both' (see AbilityModel.contextOf). where = 'battle' | 'overworld'. */
    static usableIn(abilityId, where) {
        const ctx = AbilityModel.contextOf(AbilityDefinitions[abilityId]);
        return ctx === 'both' || ctx === where;
    }

    /* ctx.context = 'overworld' when the ability is used outside a fight (the character summary screen, a hotbar...). Battle callers pass nothing.
       Overworld effects (the static _world_* methods at the bottom of this class) only run with it; in a battle they are skipped. */
    static execute(abilityId, source, target, ctx = {}) {
        // a shot that takes ammo is as the arrows in the shooter's ammo slot make it (items/ammo.js), and a skill of a Wrought weapon hits as its
        // element (items/enchantments.js enchantedSkill)
        const def = withEnchantedSkill(withAmmo(AbilityDefinitions[abilityId], source), enchantedSkill(abilityId, source));
        if (!def) return { success: false, message: "Invalid Ability" };

        // --- Intercept Flee Behavior (Evasion-Based) ---
        if (def.behavior === 'flee_battle') {
            const stats = source.baseStats || source.stats || {};
            const evasion = stats.evasion || 100;
            const abilityAcc = def.accuracy !== undefined ? def.accuracy : 1.0;
            let fleeChance = abilityAcc * (evasion / 100);
            fleeChance = Math.max(0.05, Math.min(1.0, fleeChance));
            const roll = rng();
            const isSuccess = roll <= fleeChance;
            console.log(`[MATH DEBUG] Flee Check -> Evasion: ${evasion} | Chance: ${(fleeChance * 100).toFixed(1)}% | Roll: ${(roll * 100).toFixed(1)}% | Success: ${isSuccess}`);
            return {
                success: isSuccess,
                fled: isSuccess,
                outcome: isSuccess ? 'FLEE_SUCCESS' : 'FLEE_FAIL',
                delta: 0,
                message: isSuccess ? `${source.name} successfully escaped` : `Failed to escape`,
                addedTags: []
            };
        }

        // ---> NEW: REACH & IMMUNITY ENFORCEMENT <---
        // 1. Tag Immunity Check
        if (def.tags && target.checkImmunityToTags && target.checkImmunityToTags(def.tags)) {
            return {
                success: false,
                outcome: 'IMMUNE',
                delta: 0,
                message: `${target.name} is immune to ${def.name}`,
                addedTags: []
            };
        }

        // 2. Reach (Melee vs Flying) Check
        if (def.range === 'melee' && target.hasTag && target.hasTag('flying')) {
            const canReach = source.hasTag && (source.hasTag('flying') || source.hasTag('reach'));
            if (!canReach) {
                return {
                    success: false,
                    outcome: 'OUT_OF_RANGE',
                    delta: 0,
                    message: `${source.name} is out of range of ${target.name}`,
                    addedTags: []
                };
            }
        }
        // -------------------------------------------

        const result = { success: false, outcome: 'NONE', delta: 0, resource: 'hp', message: "", addedTags: [] };
        let attackHit = true;
        let dealtDamage = false;   // a damage effect landed for more than 0 (an enchantment's status may follow it)
        let landed = false;        // a damage effect of this use has hit: the rest of the same blow comes with it (one roll to hit per use)

        if (def.effects && Array.isArray(def.effects)) {
            for (const written of def.effects) {
                const effect = this._rolled(written);
                if (effect.type === 'damage') {
                    // `sureHit`: it never misses. A blow of two parts (Spirit Reap: the spirit, then a little to health) is rolled for once: its
                    // second part cannot miss once the first has hit (it did, and then the whole use was told as a miss)
                    const calc = this._handleDamage(effect, source, target, (def.sureHit || landed) ? Infinity : this.weatherAccuracy(def, source), def);
                    if (calc.hit) landed = true;
                    result.success = calc.hit;
                    result.outcome = calc.crit ? 'CRIT' : (calc.hit ? 'HIT' : 'MISS');
                    result.delta = -calc.damage;
                    result.message = result.message ? `${result.message} ${calc.message}` : calc.message;
                    if (!calc.hit) {
                        attackHit = false;
                        break;
                    }
                    if (calc.damage > 0) dealtDamage = true;
                } else if (effect.type === 'recover') {
                    const subResult = this._handleRecover(effect, source, target, def);
                    if (subResult.success) {
                        result.success = true;
                        result.outcome = 'HEAL';
                        result.delta = subResult.amount;
                        result.resource = effect.resource;
                        result.message = result.message ? `${result.message} ${subResult.message}` : subResult.message;
                    }
                } else if (effect.type === 'set') {
                    const subResult = this._handleSet(effect, target);
                    if (subResult.success) {
                        result.success = true;
                        result.message = result.message ? `${result.message} ${subResult.message}` : subResult.message;
                    }
                } else if (effect.type === 'dispel') {
                    if (target.statusEffects && Array.isArray(target.statusEffects)) {
                        let dispelledStatusNames = [];
                        for (let i = target.statusEffects.length - 1; i >= 0; i--) {
                            const currentStatus = target.statusEffects[i];
                            if (effect.tags.includes(currentStatus.id)) {
                                dispelledStatusNames.push(currentStatus.name || currentStatus.id);
                                if (typeof target.removeStatusEffect === 'function') {
                                    target.removeStatusEffect(currentStatus.id);
                                } else {
                                    target.statusEffects.splice(i, 1);
                                }
                            }
                        }
                        if (dispelledStatusNames.length > 0) {
                            const cleansedString = dispelledStatusNames.join(" and ");
                            result.success = true;
                            const cleanseMsg = `${target.name || 'Target'} was cleansed of ${cleansedString}`;
                            result.message = result.message ? `${result.message} ${cleanseMsg}` : cleanseMsg;
                        }
                    }
                } else if (typeof this['_world_' + effect.type] === 'function') {
                    if (ctx.context !== 'overworld') continue; // overworld effects never run inside a battle
                    const sub = this['_world_' + effect.type](effect, source, target, def, ctx);
                    if (sub.success) {
                        result.success = true;
                        result.outcome = 'WORLD';
                        result.message = result.message ? `${result.message} ${sub.message}` : sub.message;
                        if (sub.worldAction) {
                            (result.worldActions = result.worldActions || []).push(sub.worldAction);
                            this._dispatchWorldAction(sub.worldAction);
                        }
                    } else if (sub.message && !result.success) {
                        result.message = result.message ? `${result.message} ${sub.message}` : sub.message; // why it did nothing ("Your torch is still burning well.")
                    }
                } else if (!EFFECTS_HANDLED_ELSEWHERE.includes(effect.type)) {
                    const known = Object.getOwnPropertyNames(AbilitySystem).filter(n => n.startsWith('_world_')).map(n => n.slice(7));
                    console.warn(`[AbilitySystem] "${abilityId}" has an effect of unknown type "${effect.type}"; nothing happened. Known: damage, recover, set, dispel, ${known.join(', ')}.`);
                }
            }
        }

        // 2. Process Status Effects (Only if the attack didn't miss)
        // The wielder's enchanted weapons (items/enchantments.js) add their status chances to a damaging hit on an enemy: to the ability's own chance
        // of the same status (one roll), or as a roll of their own.
        const statusList = this._withEnchantmentStatuses(Array.isArray(def.statusEffects) ? def.statusEffects : [], source, target, dealtDamage && attackHit);
        if (attackHit && statusList.length) {
            for (const statusDef of statusList) {
                if (statusDef.battleOnly && ctx.context === 'overworld') continue;   // e.g. the smoke bomb's evasion: only a fight has turns to spend it in
                const roll = rng();
                const chance = statusDef.chance !== undefined ? statusDef.chance : 1.0;
                if (roll <= chance) {
                    // a creature that cannot have it (a skeleton does not bleed): said once, and nothing is put on
                    if (isImmuneToStatus(target, statusDef.id)) {
                        const def0 = StatusEffectFactory.createEffect(statusDef.id, 1, null);
                        result.message = ((result.message || '') + ' ' + `${target.name || 'The target'} is immune to ${(def0 && def0.name) || statusDef.id}.`).trim();
                        continue;
                    }
                    const existingStatus = (target.statusEffects || []).find(s => s.id === statusDef.id);
                    if (existingStatus) {
                        // `skipIfActive: true` -- do not stack or refresh; nothing happens and (when nothing else worked) the item is kept. A bear trap that is already set.
                        if (statusDef.skipIfActive) {
                            const why = this._parseMessage(statusDef.activeMessage || '{target} already has {status}.', source, target, def, { status: existingStatus.name });
                            if (!result.success) result.message = ((result.message || '') + ' ' + why).trim();
                            continue;
                        }
                        // a buff or debuff (leveled: 20% / 35% / 50%) goes up a level, or to the ability's own level if that is higher; anything else stacks
                        const leveled = !!(existingStatus.def && existingStatus.def.leveled);
                        if (leveled) existingStatus.raiseLevel(statusDef.level || 1); else existingStatus.addStack();
                        result.success = true;
                        result.addedTags.push(statusDef.id);
                        const stackText = leveled
                            ? (existingStatus.stacks === existingStatus.maxStacks ? `(Level ${existingStatus.stacks}, the highest)` : `(Level ${existingStatus.stacks})`)
                            : (existingStatus.stacks === existingStatus.maxStacks ? '(Max Stacks)' : `(x${existingStatus.stacks})`);
                        // a status with stages (bleeding) says the stage it has reached
                        const staged = !!(existingStatus.def && existingStatus.def.stageNames);
                        const template = statusDef.stackMessage || (staged
                            ? (existingStatus.stacks === existingStatus.maxStacks ? "{target}'s wound worsens: {status}!" : "{target}'s wound worsens: {status}.")
                            : "{target}'s {status} grew stronger {stackText}");
                        result.message += " " + this._parseMessage(template, source, target, def, { status: existingStatus.name, stackText: stackText });
                    } else {
                        const activeEffect = StatusEffectFactory.createEffect(statusDef.id, statusDef.duration, source, statusDef.level);
                        if (activeEffect) {
                            target.applyStatusEffect(activeEffect);
                            result.success = true;
                            result.addedTags.push(statusDef.id);
                            const template = statusDef.applyMessage || "{target} gained {status}";
                            result.message += " " + this._parseMessage(template, source, target, def, { status: activeEffect.name });
                        } else {
                            console.error(`[Debug] Factory failed to create the effect! Check StatusEffectFactory.`);
                        }
                    }
                }
            }
        }
        // a shot from the ammo slot spends one arrow, hit or miss (items/ammo.js); the last one spent says so
        if (def.ammoName && ctx.context !== 'overworld') {
            const spent = spendAmmo(source);
            if (spent && spent.left === 0) result.message = `${result.message || ''} ${source.name} has no ${spent.name} left.`.trim();
        }
        return result;
    }

    /* An effect as the dice make it this time: `powerRange: [least, most]` rolls its power (its `power` is what it comes to on average, for whoever
       reads the ability without using it). Rolled again for every hit of a multihit. */
    static _rolled(effect) {
        if (!effect.powerRange) return effect;
        const [least, most] = effect.powerRange;
        return { ...effect, power: least + rng() * (most - least) };
    }

    /* The ability's statuses with the source's enchantment bonuses folded in (only on a damaging hit, only on someone of the other side). */
    static _withEnchantmentStatuses(list, source, target, damaged) {
        if (!damaged || !source || !target) return list;
        if (!source.team || !target.team || source.team === target.team) return list;
        const bonuses = enchantmentStatuses(source);
        if (!bonuses.length) return list;
        const out = list.map(s => ({ ...s }));
        for (const b of bonuses) {
            const same = out.find(s => s.id === b.status);
            if (same) {
                const own = same.chance !== undefined ? same.chance : 1.0;
                same.chance = Math.max(own, Math.min(STATUS_CHANCE_CAP, Math.round((own + b.chance) * 1000) / 1000));   // the cap holds the bonuses back, never the ability's own chance
            }
            else out.push({ id: b.status, chance: b.chance, duration: b.duration });
        }
        return out;
    }

    /**
     * Evaluates a condition object on an effect to dynamically scale power.
     */
    static _calculateConditionalMultiplier(effect, source, target) {
        if (!effect.condition) return 1.0;
        let multiplier = 1.0;
        const condition = effect.condition;
        const condMultiplier = condition.multiplier || 1.0;

        // Target HP condition
        if (condition.target_hp_below !== undefined && target.maxHp) {
            const hpPercent = target.hp / target.maxHp;
            if (hpPercent < condition.target_hp_below) multiplier *= condMultiplier;
        }
        // Source HP condition
        if (condition.user_hp_below !== undefined && source.maxHp) {
            const hpPercent = source.hp / source.maxHp;
            if (hpPercent < condition.user_hp_below) multiplier *= condMultiplier;
        }
        // Target Status condition
        if (condition.target_has_status && target.statusEffects) {
            const hasStatus = target.statusEffects.some(s => s.id === condition.target_has_status);
            if (hasStatus) multiplier *= condMultiplier;
        }
        // Source Status condition
        if (condition.user_has_status && source.statusEffects) {
            const hasStatus = source.statusEffects.some(s => s.id === condition.user_has_status);
            if (hasStatus) multiplier *= condMultiplier;
        }
        // ---> Tag Conditions <---
        if (condition.target_has_tag && typeof target.hasTag === 'function') {
            if (target.hasTag(condition.target_has_tag)) multiplier *= condMultiplier;
        }
        if (condition.user_has_tag && typeof source.hasTag === 'function') {
            if (source.hasTag(condition.user_has_tag)) multiplier *= condMultiplier;
        }
        return multiplier;
    }

    /** The source's weather statuses (statusEffectDefinitions.js `weather: true`) as their definitions. */
    static _weatherOf(source) {
        return ((source && source.statusEffects) || []).map(s => StatusEffectDefinitions[s.id]).filter(d => d && d.weather);
    }

    /** The ability's accuracy as the weather leaves it: a ranged physical attack (a bow, a thrown knife or net) loses the fog's and sandstorm's share. */
    static weatherAccuracy(def, source) {
        const acc = def.accuracy !== undefined ? def.accuracy : 1.0;
        if (def.range !== 'ranged' || !(def.tags || []).includes('physical')) return acc;
        const add = this._weatherOf(source).reduce((s, d) => s + (d.rangedAccuracy || 0), 0);
        return add ? Math.max(0.05, acc + add) : acc;
    }

    /** The multiplier the source's weather puts on its damage of this type (1 when none). */
    static weatherDamage(damageType, source) {
        const t = String(damageType || '').toLowerCase();
        return this._weatherOf(source).reduce((m, d) => m * (1 + ((d.damageBoost || {})[t] || 0)), 1);
    }

    static _handleDamage(effect, source, target, abilityAccuracy = 1.0, def) {
        // `shatter: { status, multiplier, message }`: a target carrying that status loses it before the blow is worked out, and the blow lands
        // harder (Guard Break against Fortified: the guard's resistance would otherwise turn the hit into almost nothing)
        let shattered = null;
        if (effect.shatter && target.statusEffects && target.statusEffects.some(st => st.id === effect.shatter.status)) {
            shattered = effect.shatter;
            if (typeof target.removeStatusEffect === 'function') target.removeStatusEffect(effect.shatter.status);
            else target.statusEffects = target.statusEffects.filter(st => st.id !== effect.shatter.status);
        }
        const conditionMultiplier = this._calculateConditionalMultiplier(effect, source, target) * (shattered ? (shattered.multiplier || 1.5) : 1);
        const basePower = effect.power || 10;
        // the weather's damage boost (a sandstorm's wind and earth, the snow's ice: statusEffectDefinitions.js damageBoost)
        const traits = equippedTraits(source);
        const temper = temperDamage(traits, source, target);
        const finalPower = basePower * conditionMultiplier * temper * this.weatherDamage(effect.damageType || 'blunt', source);

        if (conditionMultiplier > 1.0) {
            console.log(`[BATTLE DEBUG] Condition met! Multiplier applied: x${conditionMultiplier} (Final Power: ${finalPower})`);
        }

        const calc = CombatCalculator.calculateDamage(source, target, finalPower, effect.damageType || 'blunt', abilityAccuracy, effect.attackType || null, effect.attackBonus || 0);

        if (calc.hit) {
            const targetResource = effect.resource || 'hp';
            // what the target had BEFORE the blow: a drain steals a share of what the blow really took (it cannot take more than was there)
            const resourceBefore = Math.max(0, (target[targetResource] ?? target.stats?.[targetResource]) || 0);
            target.modifyResource(targetResource, -calc.damage);
            // a blow at stamina or insight says what it really took: no more than was there (Mind Siphon on a mind nearly empty)
            const told = targetResource === 'hp' ? calc.damage : Math.min(calc.damage, resourceBefore);
            const template = calc.crit ? (def.critMessage || "{target} takes {damage} damage (Critical)") : (def.hitMessage || "{target} takes {damage} damage");
            calc.message = this._parseMessage(template, source, target, def, { damage: told });
            if (shattered) calc.message = `${this._parseMessage(shattered.message || "{target}'s guard is broken!", source, target, def)} ${calc.message}`;
            
            if (targetResource !== 'hp') {
                calc.message = calc.message.replace("damage", `${targetResource.toUpperCase()} damage`);
            }

            // a Vampiric weapon: the wielder heals a share of the health the blow really took
            const leech = traits.reduce((n, t) => n + (t.leech || 0), 0);
            if (leech && targetResource === 'hp' && source !== target && Math.min(calc.damage, resourceBefore) > 0) {
                const got = source.modifyResource('hp', Math.max(1, Math.floor(Math.min(calc.damage, resourceBefore) * leech)));
                if (typeof got === 'number' && got > 0) calc.message += ` ${source.name} drew ${got} HP from the wound.`;
            }
            // tempers that give a share of the blow back as stamina or insight
            for (const [key, resource] of [['leechStamina', 'stamina'], ['leechInsight', 'insight']]) {
                const share = traits.reduce((n, t) => n + (t[key] || 0), 0);
                if (share && targetResource === 'hp' && source !== target && Math.min(calc.damage, resourceBefore) > 0) {
                    source.modifyResource(resource, Math.max(1, Math.floor(Math.min(calc.damage, resourceBefore) * share)));
                }
            }

            if (effect.drain && effect.drain > 0) {
                const effectiveDamage = Math.min(calc.damage, resourceBefore);
                // at least 1 of any blow that took something (a scratch still feeds the drain), and only what the user had room for is told
                const drainAmount = effectiveDamage > 0 ? Math.max(1, Math.floor(effectiveDamage * effect.drain)) : 0;
                if (drainAmount > 0) {
                    const drainResource = effect.drainResource || targetResource;
                    const got = source.modifyResource(drainResource, drainAmount);
                    const gained = typeof got === 'number' ? Math.max(0, got) : drainAmount;
                    calc.message += gained > 0 ? ` ${source.name} absorbed ${gained} ${drainResource.toUpperCase()}` : ` ${source.name} can hold no more ${drainResource.toUpperCase()}`;
                }
            }

            if (effect.recoil && effect.recoil > 0) {
                const recoilAmount = Math.max(1, Math.floor(calc.damage * effect.recoil));
                const recoilResource = effect.recoilResource || 'hp';
                source.modifyResource(recoilResource, -recoilAmount);
                calc.message += ` ${source.name} took ${recoilAmount} recoil damage`;
            }

            if (target.statusEffects && Array.isArray(target.statusEffects)) {
                for (let i = target.statusEffects.length - 1; i >= 0; i--) {
                    const status = target.statusEffects[i];
                    // range = the range of the ability that hit ('melee', 'ranged'), so a status can answer only melee attacks (see StatusEffectModel `range`)
                    const reaction = status.onEvent('ON_DAMAGE_RECEIVED', target, { attacker: source, damage: calc.damage, range: def && def.range });
                    if (reaction.messages && reaction.messages.length > 0) {
                        calc.message += ` ${reaction.messages.join(' ')}`;
                    }
                    const applied = this._applyReactionStatuses(reaction, target);
                    if (applied) calc.message += ` ${applied}`;
                    if (status.isExpired()) {
                        target.removeStatusEffect(status.id);
                    }
                }
            }
        } else {
            const template = def.missMessage || "{user}'s ability missed {target}";
            calc.message = this._parseMessage(template, source, target, def);
        }
        return calc;
    }

    /* A status effect that answers a hit by putting ANOTHER status on someone (the bear trap binds its attacker) reports it in reaction.applyStatuses.
       Build and apply them here. `holder` is whose status reacted; it is recorded as the inflictor. Returns the messages to add to the log. */
    static _applyReactionStatuses(reaction, holder) {
        const messages = [];
        for (const entry of (reaction && reaction.applyStatuses) || []) {
            const victim = entry.target;
            if (!victim || typeof victim.applyStatusEffect !== 'function') continue;
            const effect = StatusEffectFactory.createEffect(entry.id, entry.charges, holder);
            if (!effect) {
                console.error(`[AbilitySystem] A status reacted by applying "${entry.id}", which StatusEffectFactory could not create.`);
                continue;
            }
            if (victim.applyStatusEffect(effect) === false) continue; // immune (an existing one just has its charges reset)
            if (entry.message) messages.push(entry.message.replace(/{target}/g, victim.name || 'the target').replace(/{status}/g, effect.name));
        }
        return messages.join(' ');
    }

    static _handleRecover(effect, source, target, def) {
        let amount = 0;
        if (effect.calculation === 'flat') {
            amount = effect.power;
        } else if (effect.calculation === 'attribute') {
            const currentStats = source.stats;
            amount = effect.power + Math.floor((currentStats.attributes?.[effect.attribute] || 0) * (effect.scaling || 0));
        } else if (effect.calculation === 'percent') {
            const maxProp = 'max' + effect.resource.charAt(0).toUpperCase() + effect.resource.slice(1);
            const maxValue = target[maxProp] || 1;
            amount = Math.floor(maxValue * effect.power);
        } else if (effect.calculation === 'max') {
            amount = 9999;
        }
        const actualChange = target.modifyResource(effect.resource, amount);
        const template = def.healMessage || "{target} recovers {amount} {resource}";
        const parsedMessage = this._parseMessage(template, source, target, def, { amount: actualChange, resource: effect.resource });
        return { success: actualChange !== 0, amount: actualChange, message: actualChange !== 0 ? parsedMessage : "Recover failed" };
    }

    static _handleSet(effect, target) {
        const currentVal = target.stats ? target.stats[effect.resource] : target[effect.resource];
        const diff = effect.value - currentVal;
        if (diff === 0) return { success: false };
        target.modifyResource(effect.resource, diff);
        return { success: true, message: `${effect.resource.toUpperCase()} set to ${effect.value}` };
    }

    // =========================================================================
    // OVERWORLD EFFECTS
    // To add a new kind of overworld effect, add ONE static method named _world_<effect type> here: (effect, source, target, def, ctx) => { success, message }.
    // execute() finds it by that name (no list to update). The item that carries the ability is only spent when success is true. A handler that needs the
    // live scene (warp, jump) should not touch it: return `worldAction: { type, ... }` and let the caller send it on.
    // =========================================================================

    /* { type: 'world_buff', id, minutes | hours, light?: { radius, color, maxAlpha, flickerAmp, flickerSpeed }, grants?: ['climb'], message? }
       A timed state that runs in IN-GAME time. `light` widens the player's light while it lasts (OverworldController.currentLight); `grants` are permissions
       other code asks about with AbilitySystem.hasWorldGrant('climb'). Using the same buff again restarts its clock (they do not add up). */
    static _world_world_buff(effect, source, target, def) {
        const id = effect.id || def.id;
        const minutes = effect.minutes !== undefined ? effect.minutes : (effect.hours !== undefined ? effect.hours : 8) * 60;
        const name = effect.name || def.name || id;
        // refreshBelow (0..1): while the buff still has MORE than that share of its time left, using the ability again does nothing and costs nothing (so
        // mashing a hotbar key does not burn a second torch). Leave it out and every use restarts the buff.
        const running = this.worldBuffStore()[id];
        if (running && effect.refreshBelow !== undefined && running.durationMinutes > 0 &&
            (running.expiresAt - this.worldNow()) / running.durationMinutes > effect.refreshBelow) {
            return { success: false, message: this._fillTemplate(effect.stillActive || '{name} is still active.', { name }) };
        }
        this.worldBuffStore()[id] = {
            id, name,
            expiresAt: this.worldNow() + minutes,
            durationMinutes: minutes,
            light: effect.light ? { ...effect.light } : null,
            grants: Array.isArray(effect.grants) ? [...effect.grants] : []
        };
        const hours = Math.round(minutes / 6) / 10;
        return { success: true, message: this._fillTemplate(effect.message || '{name} lasts {hours} hours.', { name, hours }) };
    }

    /** A light carried for `hours`, by an ability used on the map (abilityUses.js 'kindle'): as a world buff's, one of these at a time. */
    static kindle(id, name, { hours, light }) {
        return this._world_world_buff({ id: 'kindled', name, hours, light, refreshBelow: 0.5, stillActive: 'Your light still burns well.',
            message: '{name} lights the way for {hours} hours.' }, null, null, { id, name });
    }

    /* { type: 'exit_interior', message?, notInside? }
       Takes the player from inside a cave / house back to the entrance they came in by (the same place walking out of it would). Outside, it does nothing and
       the item is kept. The actual move is the scene manager's job: this only checks that it makes sense and sends { type: 'exit_interior' } on. */
    static _world_exit_interior(effect) {
        const w = gameState.world || {};
        if (!w.isInterior || !w.savedOverworld) {
            return { success: false, message: effect.notInside || 'There is nothing to escape from here.' };
        }
        return { success: true, message: effect.message || 'You are hauled back out to the entrance.', worldAction: { type: 'exit_interior' } };
    }

    /* { type: 'unshackle', message?, notShackled? }
       Frees the target if they are shackled (CorruptionSystem.unshackle): they wake with a quarter of their health and a lower corruption. On anyone else it does
       nothing and the item is kept. {target} is the target's name. */
    static _world_unshackle(effect, source, target) {
        const entity = target && (target.originalEntity || target);
        if (!CorruptionSystem.unshackle(entity)) {
            return { success: false, message: this._fillTemplate(effect.notShackled || '{target} is not shackled.', { target: entity?.name || 'They' }) };
        }
        return { success: true, message: this._fillTemplate(effect.message || '{target} is free.', { target: entity.name }) };
    }

    /* { type: 'forget_trait', message?, nothingToForget? }
       Kurtus's Brew, drunk outside a fight: the drinker forgets the trait they gained last, good or bad (it does not choose). With none, nothing is
       forgotten (the brew is still drunk: it set their health to 1 first). */
    static _world_forget_trait(effect, source, target) {
        const entity = target && (target.originalEntity || target);
        const traits = (entity && Array.isArray(entity.traits)) ? entity.traits : [];
        const last = traits[traits.length - 1];
        if (!last) return { success: false, message: this._fillTemplate(effect.nothingToForget || '{target} forgets nothing.', { target: entity?.name || 'They' }) };
        entity.removeTrait(last);
        const trait = (TRAIT_DEFINITIONS[last] && TRAIT_DEFINITIONS[last].name) || last;
        return { success: true, message: this._fillTemplate(effect.message || '{target} is no longer {trait}.', { target: entity.name, trait }) };
    }

    /* { type: 'learn_recipe' }: the recipe that was read (ctx.itemId: the item's id is the recipe's) is the party's for good (items/recipes.js) */
    static _world_learn_recipe(effect, source, target, def, ctx) {
        const recipe = craftingRecipeDefinitions[ctx.itemId], made = recipe && ItemDefinitions[recipe.outputItemId];
        if (!made) return { success: false, message: 'Nothing happens.' };
        if (knowsRecipe(recipe.id) || !CraftingManager.unlockRecipe(gameState, recipe.id)) return { success: false, message: `You already know how to make this: ${made.name}.` };
        return { success: true, message: `Recipe learned: ${made.name}.` };
    }

    /* { type: 'learn_insight', element }
       Reading an Insight (abilities/insights.js): the reader's rank in `element` rises by one, teaching that rank's spells and costing its corruption.
       It does nothing (and the Insight is kept) on someone shackled, or at the element's highest rank. Each rank learned is noted in state.insightLog, newest last, for the Shmindolyn's Draught to take back. */
    static _world_learn_insight(effect, source, target) {
        const entity = target && (target.originalEntity || target);
        const state = entity && entity.state;
        const el = effect.element;
        const book = (ItemDefinitions[INSIGHT_ITEMS[el]] || {}).name || 'the Insight';
        const name = entity?.name || 'They';
        if (!state || !INSIGHT_ITEMS[el]) return { success: false, message: 'Nothing happens.' };
        if (CorruptionSystem.isShackled(entity)) return { success: false, message: `${name} hears nothing through the iron.` };
        const rank = rankOf(entity, el);
        if (rank >= maxRank(el)) return { success: false, message: `${name} already knows all the ${book} can show.` };
        state.insights = { ...(state.insights || {}), [el]: rank + 1 };
        const r = CorruptionSystem.change(entity, corruptionForRank(rank + 1));
        (state.insightLog = state.insightLog || []).push({ element: el, rank: rank + 1, corruption: r.amount });
        const spells = spellsOfRank(el, rank + 1).map(id => AbilityDefinitions[id]?.name || id);
        events.emit('INSIGHT_LEARNED', { itemId: INSIGHT_ITEMS[el], name, rank: rank + 1, spells, truth: tellTruth(gameState) });   // (what calls is heard, and the next of the true story told: ui/revelation.js)
        const taught = spells.length ? ` ${name} learns ${spells.join(' and ')}.` : ` ${name}'s ${el} magic grows stronger.`;
        return { success: true, message: [`${name} lets the ${book} in (rank ${rank + 1}).${taught}`, ...r.messages].join(' ') };
    }

    /* { type: 'forget_insight', message?, nothingToForget?, shackledMessage? }
       The Shmindolyn's Draught: the drinker forgets the Insight rank they learned last (state.insightLog), losing its spells, and the corruption it cost
       them is taken off again. With nothing learned, or on someone shackled, nothing happens and the draught is kept. {element} is the Insight's name. */
    static _world_forget_insight(effect, source, target) {
        const entity = target && (target.originalEntity || target);
        const state = entity && entity.state;
        const name = entity?.name || 'They';
        if (CorruptionSystem.isShackled(entity)) return { success: false, message: this._fillTemplate(effect.shackledMessage || '{target} is shackled.', { target: name }) };
        const log = (state && state.insightLog) || [];
        // the last rank they learned that they still have (a rank given by the story, or at the start, is not in the log and cannot be forgotten)
        let entry = null;
        while (log.length && !entry) { const e = log.pop(); if (rankOf(entity, e.element) > 0) entry = e; }
        if (!entry) return { success: false, message: this._fillTemplate(effect.nothingToForget || '{target} has nothing to forget.', { target: name }) };
        const rank = rankOf(entity, entry.element) - 1;
        const insights = { ...(state.insights || {}) };
        if (rank > 0) insights[entry.element] = rank; else delete insights[entry.element];
        state.insights = insights;
        const r = CorruptionSystem.change(entity, -Math.abs(entry.corruption || 0));
        entity.insight = entity.insight;
        const element = (ItemDefinitions[INSIGHT_ITEMS[entry.element]] || {}).name || entry.element;
        const text = this._fillTemplate(effect.message || '{target} forgets the {element}.', { target: name, element, before: r.before, after: r.after });
        return { success: true, message: [text, ...r.messages].join(' ') };
    }

    /* { type: 'cleanse_corruption', amount, message?, nothingToCleanse?, shackledMessage? }
       The Shmindolyn's Draught: lowers the drinker's corruption by `amount` (CorruptionSystem.change, which also says when a tier's grip loosens).
       With no corruption to ease, or on someone shackled (only a meteorite frees them), nothing happens and the draught is kept. */
    static _world_cleanse_corruption(effect, source, target) {
        const entity = target && (target.originalEntity || target);
        const name = entity?.name || 'They';
        if (CorruptionSystem.isShackled(entity)) return { success: false, message: this._fillTemplate(effect.shackledMessage || '{target} is shackled.', { target: name }) };
        const r = CorruptionSystem.change(entity, -Math.abs(effect.amount || 25));
        if (!r.amount) return { success: false, message: this._fillTemplate(effect.nothingToCleanse || '{target} has no corruption to ease.', { target: name }) };
        const text = this._fillTemplate(effect.message || "{target}'s corruption eases.", { target: name, before: r.before, after: r.after });
        return { success: true, message: [text, ...r.messages].join(' ') };
    }

    /* { type: 'show_interior_map', message?, notInside?, alreadyOpen? }
       Turns the minimap on for the interior the player is standing in. gameState.world.interiorMapId holds the id of that interior (gameState.world.interiorId); the
       minimap draws inside only while the two match, and the scene manager clears it when the player leaves or enters an interior, so the map is good for this one
       visit. Outside, or with the map already open, it does nothing and the item is kept. */
    static _world_show_interior_map(effect) {
        const w = gameState.world || {};
        if (!w.isInterior || !w.interiorId) return { success: false, message: effect.notInside || 'There is nothing here to map.' };
        if (w.interiorMapId === w.interiorId) return { success: false, message: effect.alreadyOpen || 'You already have this place mapped.' };
        w.interiorMapId = w.interiorId;
        return { success: true, message: effect.message || 'You unfold the map.' };
    }

    /* { type: 'place_waypoint', notHere? }
       Plants a waypoint banner on the tile in front of the player. The scene manager sets AbilitySystem.waypointPlacer (it knows where the player stands and faces and holds the
       world); it returns { success, message }. With no placer (or inside a cave) nothing is planted and the item is kept. */
    static _world_place_waypoint(effect) {
        if (typeof this.waypointPlacer !== 'function') return { success: false, message: effect.notHere || 'A banner cannot be planted here.' };
        const r = this.waypointPlacer() || {};
        return { success: !!r.success, message: r.message || (r.success ? '' : (effect.notHere || 'A banner cannot be planted here.')) };
    }

    /* { type: 'start_encounter', encounterId, context?, message? }
       Opens an encounter from the item (a bedroll: the sleep encounter). The scene manager does the opening (worldAction 'start_encounter'); the item is spent by
       whoever used it, as for any other successful overworld ability. */
    static _world_start_encounter(effect) {
        if (!effect.encounterId) return { success: false, message: 'Nothing happens.' };
        return {
            success: true,
            message: effect.message || '',
            worldAction: { type: 'start_encounter', encounterId: effect.encounterId, context: { ...(effect.context || {}) } }
        };
    }

    /* { type: 'advance_time', hours?, minutes?, message? }
       Sleeps the clock forward (a bedroll). No encounter: the scene manager (worldAction 'advance_time') fades the screen out, moves the clock while it is dark
       (TimeSystem.advance) and fades back in. The item is spent by whoever used it, as for any other successful overworld ability. */
    static _world_advance_time(effect) {
        const minutes = (effect.hours || 0) * 60 + (effect.minutes || 0);
        if (minutes <= 0) return { success: false, message: 'Nothing happens.' };
        return { success: true, message: effect.message || '', worldAction: { type: 'advance_time', minutes } };
    }

    static _dispatchWorldAction(action) {
        if (typeof this.worldActionHandler === 'function') this.worldActionHandler(action);
        else console.warn(`[AbilitySystem] World action "${action.type}" has no handler (the scene manager sets AbilitySystem.worldActionHandler); nothing happened.`);
    }

    /* { type: 'grant_currency', amount, message? } */
    static _world_grant_currency(effect) {
        const amount = effect.amount || 0;
        if (!amount) return { success: false, message: '' };
        gameState.party.currency = (gameState.party.currency || 0) + amount;
        return { success: true, message: this._fillTemplate(effect.message || 'You gain {amount} coins.', { amount }) };
    }

    static _fillTemplate(template, vars) {
        return template.replace(/{(\w+)}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    }

    // --- timed world buffs: gameState.player.buffs = { [id]: { id, name, expiresAt, durationMinutes, light, grants } } (plain data, so a save keeps it) ---
    // Times are absolute in-game minutes (day * 1440 + minute of the day), so a buff burns on across midnight.

    static worldNow() {
        return (gameState.world.day || 0) * 1440 + (gameState.world.time || 0);
    }

    static worldBuffStore() {
        if (!gameState.player.buffs) gameState.player.buffs = {};
        return gameState.player.buffs;
    }

    /* The buffs still running. Ones that have run out are removed here. */
    static getWorldBuffs() {
        const player = gameState.player;
        const buffs = this.worldBuffStore();

        // saves from before buffs existed kept the torch in player.torch
        if (player.torch) {
            const t = player.torch;
            if (!buffs.torchlight) buffs.torchlight = { id: 'torchlight', name: t.name || 'Torch', expiresAt: t.expiresAt, durationMinutes: t.durationMinutes, light: t.light || null, grants: [] };
            delete player.torch;
        }

        const now = this.worldNow();
        const list = [];
        for (const id of Object.keys(buffs)) {
            const b = buffs[id];
            const left = b.expiresAt - now;
            if (left <= 0 || left > b.durationMinutes + 1) { // ran out (or a nonsense expiry from some other save)
                if (left <= 0) console.log(`[World] ${b.name} has run out.`);
                delete buffs[id];
                continue;
            }
            list.push(b);
        }
        return list;
    }

    /* Is a permission granted by a running buff, e.g. hasWorldGrant('climb')? */
    static hasWorldGrant(grant) {
        return this.getWorldBuffs().some(b => b.grants && b.grants.includes(grant));
    }

    static _parseMessage(template, source, target, def, extra = {}) {
        const targetName = target?.name || "the target";
        let msg = template
            .replace(/{user}/g, source?.name || "Someone")
            .replace(/{target}/g, targetName)
            .replace(/{ability}/g, def?.name || "the action");
            
        if (extra.damage !== undefined) msg = msg.replace(/{damage}/g, extra.damage);
        if (extra.status !== undefined) msg = msg.replace(/{status}/g, extra.status);
        if (extra.amount !== undefined) msg = msg.replace(/{amount}/g, extra.amount);
        // HP is an abbreviation and stays in capitals; the other resources are ordinary words ("recovers 10 stamina")
        if (extra.resource !== undefined) msg = msg.replace(/{resource}/g, extra.resource === 'hp' ? 'HP' : extra.resource);
        if (extra.stackText !== undefined) msg = msg.replace(/{stackText}/g, extra.stackText);
        
        return msg;
    }
}
