import { ENTITY_DEFINITIONS } from '../characters/entityDefinitions.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';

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

/** The words of one objective: its own ("Find someone who can help"), or worked out from its type and target ("Defeat Wolf"). */
export function objectiveText(obj) {
    if (obj.description) return obj.description;
    return VERBS[obj.type] ? VERBS[obj.type](obj) : obj.targetId ? `Objective ${plain(obj.targetId)}` : 'Objective';
}

/** "Return to the Hooded Stranger", "Return to Nikolai": where a quest whose objectives are all done is handed in. */
export function returnText(def) {
    const g = ENTITY_DEFINITIONS[def.turnIn];
    return `Return to ${g ? (g.properName ? g.name : `the ${g.name}`) : 'the quest giver'}`;
}

/** The first objective of an active quest not done yet (`progress`: the quest's own), or null. */
export function nextObjective(def, progress = {}) {
    return def.objectives.find((o) => (progress[o.id] || 0) < (o.amount || 1)) || null;
}
