// shared/items/ammo.js: the ammo slot (entityDefinitions.js: every person and beast has one). What is in it changes the shots of an ability
// marked `usesAmmo` (abilityDefinitions.js: the bow's Loose Arrow): the arrow item's `ammo` (itemDefinitions.js "AMMO") says how.
//   power          added to the shot's power (the ability's first damage part)
//   accuracy       added to its accuracy
//   extra          damage parts added after the shot's own (a fire arrow's flames): hit or miss with the shot, one roll for the lot
//                  (AbilitySystem.execute). `attackType` is the attack they are reckoned from (the bow's pierce) where it is not their own type,
//                  so a fire arrow burns as hard as it is shot, not by the archer's fire magic
//   statusEffects  added to the ability's own, rolled when the shot lands ({ id, chance, duration })
//   battleMessage  what the battle says of the shot ("{user} looses a fire arrow at {target}!")
// Each shot in a fight spends one arrow from the stack in the slot (spendAmmo, from AbilitySystem.execute); the last one gone, the slot is
// empty. No ammo in the slot: the shot is as the ability defines it (plain arrows, never run out).
import { ItemDefinitions } from './itemDefinitions.js';

const equipmentOf = (entity) => entity && (entity.equipment || (entity.state && entity.state.equipment) || (entity.originalEntity && entity.originalEntity.equipment)) || null;

/** Spends one arrow from the ammo slot. Returns { name, left } (left: how many are still there), or null when nothing is loaded. */
export function spendAmmo(entity) {
    const eq = equipmentOf(entity);
    const item = eq && eq.ammo;
    if (!item || typeof item !== 'object' || !equippedAmmo(entity)) return null;
    const name = item.name || ItemDefinitions[item.defId].name;
    item.qty = Math.max(0, (item.qty || 1) - 1);
    if (item.qty === 0) eq.ammo = null;
    return { name, left: item.qty };
}

/** The ammo slot's item def of a party member, an enemy or a combatant (its originalEntity's), or null. */
export function equippedAmmo(entity) {
    if (!entity) return null;
    const eq = equipmentOf(entity);
    const item = eq && eq.ammo;
    const id = item && (typeof item === 'string' ? item : item.defId);
    const def = id && ItemDefinitions[id];
    return def && def.ammo ? def : null;
}

/** The ability as the shooter's ammo makes it: a copy of `def` with the ammo's changes, or `def` itself when it takes no ammo or none is loaded. */
export function withAmmo(def, source) {
    if (!def || !def.usesAmmo) return def;
    const a = equippedAmmo(source);
    if (!a) return def;
    const m = a.ammo;
    let first = true;
    const effects = (def.effects || []).map(e => {
        if (!first || e.type !== 'damage') return e;
        first = false;
        return { ...e, power: Math.round(((e.power || 0) + (m.power || 0)) * 1000) / 1000 };
    }).concat((m.extra || []).map(e => ({ type: 'damage', ...e })));
    return {
        ...def,
        effects,
        accuracy: Math.min(1, (def.accuracy ?? 1) + (m.accuracy || 0)),
        statusEffects: [...(def.statusEffects || []), ...(m.statusEffects || [])],
        battleMessage: m.battleMessage || def.battleMessage,
        ammoName: a.name
    };
}
