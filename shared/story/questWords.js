import { ENTITY_DEFINITIONS } from '../characters/entityDefinitions.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { cellarHouses } from '../world/paludis.js';

/* THE WORDS OF A QUEST, one place for all who show them: the tracker on the overworld, the journal, and the golden marker on the overworld and the
 * world map (world/questMarkers.js), so that they always say the same. */

const known = (table, id) => table[id] || table[String(id).toUpperCase()];
/* an id nothing is known of, made readable: OLD_KEY -> Old Key */
const plain = (id) => String(id).split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const VERBS = {
    kill_enemy: (o) => `Defeat ${known(ENTITY_DEFINITIONS, o.targetId)?.name || plain(o.targetId)}`,
    obtain_item: (o) => `Collect ${known(ItemDefinitions, o.targetId)?.name || plain(o.targetId)}`,
    craft: (o) => `Craft ${known(ItemDefinitions, o.targetId)?.name || plain(o.targetId)}`,
    party_level: (o) => `Reach Level ${o.targetLevel}`,
    talk: (o) => `Find the ${known(ENTITY_DEFINITIONS, o.targetId)?.name || plain(o.targetId)}`,
};

/* the places an objective's `list` names, those already ruled out left out */
const LISTS = { cellarHouses: () => cellarHouses().map((h) => `the ${h.trade}'s`) };

/** The words of one objective: its own ("Find someone who can help"), or worked out from its type and target ("Defeat Wolf"). */
export function objectiveText(obj) {
    const where = obj.list ? LISTS[obj.list]() : [];   // ("Find the cellar under the baker's, the cooper's or the chandler's house")
    if (where.length) return `${obj.description} under ${where.length > 1 ? `${where.slice(0, -1).join(', ')} or ` : ''}${where.at(-1)} house`;
    if (obj.description) return obj.description;
    return VERBS[obj.type] ? VERBS[obj.type](obj) : obj.targetId ? `Objective ${plain(obj.targetId)}` : 'Objective';
}

/** "Return to the Hooded Stranger", "Return to Nikoli": where a quest whose objectives are all done is handed in. */
export function returnText(def) {
    const g = ENTITY_DEFINITIONS[def.turnIn];
    return `Return to ${g ? (g.properName ? g.name : `the ${g.name}`) : 'the quest giver'}`;
}

/** The first objective of an active quest not done yet (`progress`: the quest's own), or null. */
export function nextObjective(def, progress = {}) {
    return def.objectives.find((o) => (progress[o.id] || 0) < (o.amount || 1)) || null;
}
