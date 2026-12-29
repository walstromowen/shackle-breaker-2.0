// shared/abilities/abilityUses.js: abilities on the MAP. There is one list of abilities (abilityDefinitions.js); most are for a fight only. A few, whose
// nature it is, have a `use` and also go on the hotbar (OverworldController.useFieldAbility): healing heals, Hide hides, Radiance lights, a Gust sweeps.
// Each costs what it costs in a fight (the ability's own `cost`, scaled to the user: AbilityModel.scaleCost) and then rests a long while (`cooldown`).
// Work with a tool is no ability: Space on a tree or a rock does it, with the axe or pickaxe carried by anyone (`carriedTool`). A torch is an item.
// Encounters do not use this: each writes its own choices, some with the condition `has_ability` or `has_item` (story/encounterDefinitions.js).
//
// To give an ability a use on the map: write `use: 'heal'` in its definition. A new use is an entry here (and a `does` in OverworldController).
import { AbilityDefinitions } from './abilityDefinitions.js';
import { AbilityModel } from './abilityModel.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { gameState } from '../core/gameState.js';

//   does: 'gather' picks up all within `reach` tiles | 'kindle' a light for `hours` | 'cast' the ability's own effects
//         'hide' for `seconds` the eyes of patrols reach only `sight` of their distance (OverworldController.sightOf)
//   cooldown: seconds until that ability can be used on the map again.   field: what the player is told it does
export const USES = {
    light: { does: 'kindle', hours: 8, cooldown: 60, light: { radius: 8, color: '255, 240, 200', maxAlpha: 0.8 }, field: 'Lights your way for eight hours.' },
    heal: { does: 'cast', cooldown: 90, field: 'Heals as it does in battle.' },
    wind: { does: 'gather', reach: 5, cooldown: 60, nothing: 'There is nothing here to sweep in.', field: 'Sweeps in everything loose within five tiles.' },
    hide: { does: 'hide', seconds: 30, sight: 0.4, cooldown: 120, field: 'For 30 seconds patrols see less than half as far.' }
};

export const useOf = (def) => (def && USES[def.use]) || null;

/** Where an ability can be used: { battle, field }. */
export const placesOf = (def) => ({ battle: !!def && AbilityModel.contextOf(def) !== 'overworld', field: !!useOf(def) });

// ---------------------------------------------------------------- who can do it, and what it takes
const living = () => (gameState.party?.members || []).filter(m => m && m.hp > 0 && !m.shackled);
export const knows = (who, def) => (who?.abilities || []).some(a => a.id === def.id);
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
/** What a hotbar entry is now. An older save may have abilities on it that are no more: Torchlight is the torch itself again; Cut Tree, Mine and
 *  Forage, and the tools, leave it (null). */
export function hotbarEntry(entry) {
    if (typeof entry !== 'string') return entry ?? null;
    if (entry === PREFIX + 'torchlight') return 'torch';
    if (entry.startsWith(PREFIX)) return fieldAbilityOf(entry) ? entry : null;
    return toolsOf(entry).length ? null : entry;
}
/** What to draw and name for a hotbar entry: the item's definition, or an ability in the same shape. */
export function hotbarDef(entry) {
    const ab = fieldAbilityOf(entry);
    return ab ? pictureOf(ab) : (entry && ItemDefinitions[entry]) || null;
}
