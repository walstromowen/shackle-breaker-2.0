// shared/abilities/abilityUses.js: one list of abilities (abilityDefinitions.js), used in three places. What an ability does in a FIGHT is its own
// `effects`. What it is good for outside one is its `use`: a Cleave cuts, a Fireball burns, a Gust sweeps. This file says what each use does:
//   on the MAP        from the hotbar (OverworldController.useFieldAbility): fell a tree, light the way, heal the party...
//   in an ENCOUNTER   a choice with `needs: 'fire'` is open to whoever can do that, by a spell, a tool or something in the bag (waysTo)
// It costs the same wherever it is used: the ability's own `cost`, scaled to the user as in a fight (AbilityModel.scaleCost).
//
// To give an ability a second life: write `use: 'cut'` in its definition. A new use is an entry here (and a `does` in OverworldController).
// An ability with `common: true` is everyone's (Cut Tree, Mine, Torchlight, Forage); `needs` says what it takes: { tool: 'axe' } carried by
// anyone, or { item: 'torch' } used up.
import { AbilityDefinitions } from './abilityDefinitions.js';
import { AbilityModel } from './abilityModel.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { gameState } from '../core/gameState.js';

//   does: 'harvest' works the thing in front that asks for `tool` | 'gather' picks up all within `reach` tiles | 'kindle' a light for `hours`
//         'cast' the ability's own effects | 'hide' unseen for `seconds`   (none: it has no use on the map)
//   cooldown: seconds until that ability can be used on the map again.   field / encounter: what the player is told it does in each place
export const USES = {
    cut: { name: 'Cut', does: 'harvest', tool: 'axe', cooldown: 6, nothing: 'Face a tree to cut it down.',
        field: 'Fells the tree in front of you.', encounter: 'Cuts through what is in the way.' },
    break: { name: 'Break', does: 'harvest', tool: 'pickaxe', cooldown: 6, nothing: 'Face a boulder or an ore deposit to break it.',
        field: 'Breaks the boulder or ore in front of you.', encounter: 'Breaks open what is shut or blocked.' },
    fire: { name: 'Fire', does: 'kindle', hours: 4, cooldown: 10, light: { radius: 6, color: '255, 130, 40', maxAlpha: 0.7, flickerAmp: 0.5, flickerSpeed: 0.12 },
        field: 'Lights your way for four hours.', encounter: 'Burns, thaws and lights.' },
    light: { name: 'Light', does: 'kindle', hours: 8, cooldown: 10, light: { radius: 8, color: '255, 240, 200', maxAlpha: 0.8 },
        field: 'Lights your way for eight hours.', encounter: 'Lights what is dark.' },
    heal: { name: 'Heal', does: 'cast', cooldown: 30, field: 'Works as it does in battle.', encounter: 'Tends wounds.' },
    wind: { name: 'Wind', does: 'gather', reach: 5, cooldown: 15, nothing: 'There is nothing here to sweep in.',
        field: 'Sweeps in everything loose within five tiles.', encounter: 'Turns the wind.' },
    gather: { name: 'Gather', does: 'gather', reach: 3, cooldown: 15, nothing: 'There is nothing to gather here.',
        field: 'Gathers everything loose within three tiles.' },
    hide: { name: 'Hide', does: 'hide', seconds: 12, cooldown: 45, field: 'Patrols do not see you for 12 seconds.' },
    freeze: { name: 'Freeze', encounter: 'Freezes water and loose ground.' },
    scare: { name: 'Scare', encounter: 'Drives off man and beast.' }
};

export const useOf = (def) => (def && USES[def.use]) || null;
/** The abilities everyone has. */
export const COMMON_ABILITIES = Object.values(AbilityDefinitions).filter(d => d.common);

/** Where an ability can be used: { battle, field, encounter }. */
export function placesOf(def) {
    const use = useOf(def);
    return { battle: !!def && AbilityModel.contextOf(def) !== 'overworld', field: !!(use && use.does), encounter: !!(use && use.encounter) };
}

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

/**
 * The ways `who` (the character an encounter is about) can do `use` (one, or a list of them), the best first: what they can do themselves (the
 * cheapest first), then with a tool the party carries, then by using something up. Each: { label, picture, def, cost } or { label, picture, item, left }.
 */
export function waysTo(use, who) {
    const uses = [].concat(use), fits = (def) => !!def && uses.includes(def.use);
    if (!who) return [];
    const price = (def) => { const c = costOf(def, who); return POOLS.reduce((n, r) => n + (c[r] || 0), 0); };
    const own = (who.abilities || []).map(a => AbilityDefinitions[a.id]).filter(d => fits(d) && !d.common && !shortOf(d, who)).sort((a, b) => price(a) - price(b));
    const tools = COMMON_ABILITIES.filter(d => fits(d) && d.needs?.tool && hasNeeds(d) && !shortOf(d, who));
    const items = [...new Set((gameState.party?.inventory || []).map(i => i && i.defId))].map(id => ItemDefinitions[id])
        .filter(it => it && fits(AbilityDefinitions[it.useAbility]) && inBag(it.id)).sort((a, b) => (a.value || 0) - (b.value || 0));
    const left = (id) => gameState.party.inventory.reduce((n, i) => n + (i && i.defId === id ? i.qty ?? 1 : 0), 0);
    return [...own.map(def => ({ label: def.name, picture: pictureOf(def), def, cost: costOf(def, who) })),
        ...tools.map(def => ({ def, cost: costOf(def, who), tool: ItemDefinitions[carriedTool(def.needs.tool)] })).map(w => ({ label: w.tool.name, picture: w.tool, def: w.def, cost: w.cost })),
        ...items.map(it => ({ label: it.name, picture: it, item: it.id, left: left(it.id) }))];
}
/** The way a choice with `needs` will be done: the first of waysTo, or only a name (another player's screen, which sees no way of its own). */
export const wayFor = (use, who) => waysTo(use, who)[0] || { label: [].concat(use).map(u => USES[u]?.name || u)[0], picture: null };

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
