import { rng } from '../core/random.js';
// BALANCE KNOB: armor can blunt a hit but never cancel it. Whatever the defense, a hit still does at least this share of its damage (after resistance),
// and never less than 1. Without it, flat defense turned most enemy hits into a flat 1.
const MIN_DAMAGE_SHARE = 0.1;

// BALANCE KNOB: every ability hit in battle deals attack x power x this, before defense and resistance. Vigor gives twice the HP it used to, so hits
// had to grow with it: at 1.4 a level 1 Traveler kills a level 1 Madman in 2 to 3 Slashes (backend/test/scaling.test.js checks it).
// Encounter (out-of-battle) damage is written as raw numbers and does not use it. The ability preview (frontend/src/ui/abilityPreview.js) does.
export const DAMAGE_SCALE = 1.4;

// Every side deals damage by the same rule: an enemy is not handicapped for being hostile. How hard enemies hit comes from their attributes, and
// how those grow with their level (EntityFactory: LEVEL_EDGE_*; humanoids use the player's own stat rules, StatCalculator.usesEnemyScaling).

/** The level of a combatant, an entity or a plain stat holder (1 when it has none). */
export const levelOf = (c) => (c && (c.originalEntity?.level ?? c.level ?? c.state?.level)) || 1;

export class CombatCalculator { 
    /** 
     * Pure math function to calculate mitigated damage. 
     * Shared by both the combat system and out-of-combat encounters. 
     */ 
    static calculateMitigatedDamage(rawDamage, defenseVal, resistanceVal, applyVariance = true) { 
        const r_modifier = Math.max(0, 1 - resistanceVal); 
        let baseDamage = (rawDamage * r_modifier) - defenseVal; 
        let damage = Math.max(1, rawDamage * r_modifier * MIN_DAMAGE_SHARE, baseDamage); 
        
        if (applyVariance) { 
            const variance = 0.9 + (rng() * 0.2); 
            damage *= variance; 
        } 
        
        return Math.floor(Math.max(1, damage)); 
    } 

    /* attackType: the attack the blow is reckoned from, where it is not its own type (a fire arrow's flames: shot from the bow's pierce, burning
       as fire against the target's fire defense and resistance; items/ammo.js). Without it, the blow's own type. */
    /* attackBonus: added to that attack (a Wrought weapon's skill: what the conversion took out of its physical attack, items/enchantments.js). */
    static calculateDamage(attacker, defender, power = 1.0, damageType = 'blunt', abilityAccuracy = 1.0, attackType = null, attackBonus = 0) { 
        const result = { hit: false, crit: false, damage: 0 }; 
        const attStats = attacker.stats || attacker.baseStats || attacker.attributes || {}; 
        const defStats = defender.stats || defender.baseStats || defender.attributes || {}; 
        const safeType = damageType.toLowerCase(); 
        
        // --- 1. Hit Check --- 
        const attackerAcc = attStats.accuracy ?? 100; 
        const defenderEvasion = defStats.evasion ?? 100; 
        
        const rawHitChance = abilityAccuracy * (attackerAcc / Math.max(1, defenderEvasion)); 
        // a sure hit (an ability's `sureHit`, passed as an accuracy of Infinity) never misses, whatever the evasion: no 95% cap
        const hitChance = abilityAccuracy === Infinity ? 1 : Math.min(0.95, rawHitChance); 
        const hitRoll = rng(); 
        
        console.log(`[MATH DEBUG] Hit Check -> Acc:${abilityAccuracy} * (AtkAcc:${attackerAcc} / DefEva:${defenderEvasion}) = Raw ${(rawHitChance * 100).toFixed(1)}% | Capped: ${(hitChance * 100).toFixed(1)}% | Roll: ${(hitRoll * 100).toFixed(1)}% | Hit: ${hitRoll <= hitChance}`); 
        
        if (hitRoll > hitChance) { 
            return result; 
        } 
        result.hit = true; 
        
        // --- 2. Crit Check --- 
        const critChance = attStats.critChance ?? 0.05; 
        if (rng() < critChance) result.crit = true; 
        
        // --- 3. Gather Initial Stats --- 
        const atkType = attackType ? String(attackType).toLowerCase() : safeType; 
        const attackVal = (attacker.getAttack ? attacker.getAttack(atkType) : (attStats.attack?.[atkType] || 0)) + (attackBonus || 0); 
        const defenseVal = defender.getDefense ? defender.getDefense(safeType) : (defStats.defense?.[safeType] || 0); 
        const resistanceVal = defender.getResistance ? defender.getResistance(safeType) : (defStats.resistance?.[safeType] || 0); 
        
        let rawDamage = attackVal * power * DAMAGE_SCALE; 
        
        if (result.crit) { 
            const multi = attStats.critMultiplier ?? 1.5; 
            rawDamage *= multi; 
            console.log(`[MATH DEBUG] CRITICAL HIT! (x${multi}) -> Raw Dmg: ${rawDamage.toFixed(2)}`); 
        } 
        
        // --- 4. Mitigation & Variance Pipeline --- 
        result.damage = this.calculateMitigatedDamage(rawDamage, defenseVal, resistanceVal, true); 
        console.log(`[MATH DEBUG] Final Mitigated Damage: ${result.damage}`); 
        
        return result; 
    } 
}