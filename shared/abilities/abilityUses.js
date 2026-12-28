// shared/abilities/abilityUses.js: abilities on the MAP. There is one list of abilities (abilityDefinitions.js); most are for a fight only. One with a
// `use` also goes on the hotbar (OverworldController.useFieldAbility):
//   everyone's own (`common: true`): Cut Tree, Mine, Forage, Torchlight. `needs` says what they take: { tool: 'axe' } carried by anyone, or
//                 { item: 'torch' } used up. Trees and rocks are worked by Cut Tree and Mine alone: no attack does it.
//   a character's: the few whose nature it is. Healing heals, Hide hides, Radiance lights, a Gust sweeps.
// It costs the same as in a fight: the ability's own `cost`, scaled to the user (AbilityModel.scaleCost).
// Encounters do not use this: each writes its own choices, some with the condition `has_ability` or `has_item` (story/encounterDefinitions.js).
//
// To give an ability a use on the map: write `use: 'heal'` in its definition. A new use is an entry here (and a `does` in OverworldController).
import { AbilityDefinitions } from './abilityDefinitions.js';
import { AbilityModel } from './abilityModel.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { gameState } from '../core/gameState.js';

//   does: 'harvest' works the thing in front that asks for `tool` | 'gather' picks up all within `reach` tiles | 'kindle' a light for `hours`
//         'cast' the ability's own effects | 'hide' unseen for `seconds`
//   cooldown: seconds until that ability can be used on the map again.   field: what the player is told it does
export const USES = {
    chop: { does: 'harvest', tool: 'axe', cooldown: 6, nothing: 'Face a tree to cut it down.', field: 'Fells the tree in front of you.' },
    mine: { does: 'harvest', tool: 'pickaxe', cooldown: 6, nothing: 'Face a boulder or an ore deposit to mine it.', field: 'Breaks the boulder or ore in front of you.' },
    light: { does: 'kindle', hours: 8, cooldown: 10, light: { radius: 8, color: '255, 240, 200', maxAlpha: 0.8 }, field: 'Lights your way for eight hours.' },
    heal: { does: 'cast', cooldown: 30, field: 'Heals as it does in battle.' },
    wind: { does: 'gather', reach: 5, cooldown: 15, nothing: 'There is nothing here to sweep in.', field: 'Sweeps in everything loose within five tiles.' },
    gather: { does: 'gather', reach: 3, cooldown: 15, nothing: 'There is nothing to gather here.', field: 'Gathers everything loose within three tiles.' },
    hide: { does: 'hide', seconds: 12, cooldown: 45, field: 'Patrols do not see you for 12 seconds.' }
};

export const useOf = (def) => (def && USES[def.use]) || null;
/** The abilities everyone has. */
export const COMMON_ABILITIES = Object.values(AbilityDefinitions).filter(d => d.common);

/** Where an ability can be used: { battle, field }. */
export const placesOf = (def) => ({ battle: !!def && AbilityModel.contextOf(def) !== 'overworld', field: !!useOf(def) });

// ---------------------------------------------------------------- who can do it, and what it takes
const living = () => (gameState.party?.members || []).filter(m => m && m.hp > 0 && !m.shackled);
export const knows = (who, def) => !!def.common || (who?.abilities || []).some(a => a.id === def.id);
export const costOf = (def, who) => AbilityModel.scaleCost(def.cost || {}, who);
const POOLS = ['stamina', 'insight', 'hp'];
/** What `who` is short of for it ('stamina', 'insight', 'hp'), or null when they can pay. */
export function shortOf(def, who) {
    const cost = costOf(def, who);
    return POOLS.find(r => cost[r] && (r === 'hp' ? who.hp <= cost.hp : who[r] < cost[r])) || null;
}
export function payCost(def, who) {
    const cost = costOf(def, who);
    for (const r of POOLS) if (cost[r]) who.modifyResource(r, -cost[r]);
}
/** Who of the party uses it on the map: the first (the leader before the rest) who knows it and can pay, else the first who knows it, else null. */
export function userOf(def) {
    const able = living().filter(m => knows(m, def));
    return able.find(m => !shortOf(def, m)) || able[0] || null;
}

const toolsOf = (item) => {
    const def = typeof item === 'string' ? ItemDefinitions[item] : item.definition || ItemDefinitions[item.defId] || ItemDefinitions[item.id];
    const own = Array.isArray(item.harvestTool) && item.harvestTool.length ? item.harvestTool : def && def.harvestTool;
    return Array.isArray(own) ? own : [];
};
/** The item id of a tool of this kind ('axe', 'pickaxe') in the bag or in anyone's hands, or null. */
export function carriedTool(tool) {
    const worn = (gameState.party?.members || []).flatMap(m => (m && m.equipment ? Object.values(m.equipment) : []));
    const it = [...(gameState.party?.inventory || []), ...worn].find(i => i && toolsOf(i).includes(tool));
    return it ? (typeof it === 'string' ? it : it.defId || it.id) : null;
}
const inBag = (id) => (gameState.party?.inventory || []).some(i => i && i.defId === id && (i.qty ?? 1) > 0);
/** Is what a common ability needs there (its tool, one of its item)? */
export const hasNeeds = (def) => !def.needs || (def.needs.tool ? !!carriedTool(def.needs.tool) : inBag(def.needs.item));

// ---------------------------------------------------------------- in an encounter: the choices with `has_ability` or `has_item` (story/encounters)
const conditionOf = (decision, type) => (decision?.conditions || []).find(c => c.type === type) || null;
/** The ability a choice is made with (its `has_ability` condition), or null. */
export const abilityOfChoice = (decision) => AbilityDefinitions[conditionOf(decision, 'has_ability')?.abilityId] || null;
/** Can `who` use it now: it is one of theirs, and they can pay for it? */
export const canUse = (who, def) => !!who && !!def && knows(who, def) && !shortOf(def, who);
/** What a choice is made with, to be shown beside it: { label, picture, cost } for an ability, { label, picture, left } for an item it names, or null. */
export function wayOf(decision, who) {
    const def = abilityOfChoice(decision);
    if (def) return { label: def.name, picture: pictureOf(def), cost: who ? costOf(def, who) : {} };
    const item = ItemDefinitions[conditionOf(decision, 'has_item')?.itemId];
    if (!item || !String(decision.text).startsWith(`[${item.name}]`)) return null;
    return { label: item.name, picture: item, left: (gameState.party?.inventory || []).reduce((n, i) => n + (i && i.defId === item.id ? i.qty ?? 1 : 0), 0) };
}

// ---------------------------------------------------------------- on the hotbar (gameState.player.hotbar): 'ability:<id>', beside items by their own ids
const PREFIX = 'ability:';
const drawable = new Map();
/** An ability in the shape of an item, to be drawn as one (CanvasUI.drawItemIcon). */
function pictureOf(def) {
    if (!drawable.has(def.id)) drawable.set(def.id, { id: PREFIX + def.id, name: def.name, type: 'ability', iconSheet: 'abilities', icon: def.icon });
    return drawable.get(def.id);
}

export const fieldEntry = (id) => PREFIX + id;
/** The ability a hotbar entry stands for, or null (an item, an empty slot, one with no use on the map). */
export function fieldAbilityOf(entry) {
    const def = typeof entry === 'string' && entry.startsWith(PREFIX) ? AbilityDefinitions[entry.slice(PREFIX.length)] : null;
    return def && placesOf(def).field ? def : null;
}
/** What an item stands for on the hotbar: a harvesting tool its work, a torch its lighting; anything else itself. */
export function hotbarEntry(entry) {
    const item = entry && ItemDefinitions[entry];
    if (!item) return entry;
    const ab = COMMON_ABILITIES.find(d => d.needs && (d.needs.tool ? toolsOf(entry).includes(d.needs.tool) : d.needs.item === entry));
    return ab ? fieldEntry(ab.id) : entry;
}
/** What to draw and name for a hotbar entry: the item's definition, or an ability in the same shape. */
export function hotbarDef(entry) {
    const ab = fieldAbilityOf(entry);
    return ab ? pictureOf(ab) : (entry && ItemDefinitions[entry]) || null;
}
