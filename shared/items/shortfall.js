// shared/items/shortfall.js: what the party is short of for a cost, in words ("20 more coin, 2 more Iron Ingot"), or '' when it can pay.
import { gameState } from '../core/gameState.js';
import { ItemDefinitions } from './itemDefinitions.js';

/* `count(id)`: how many of a material there are to spend */
export function shortfall(currency, materials, count) {
    const short = [];
    const coin = (currency || 0) - (gameState.party.currency || 0);
    if (coin > 0) short.push(`${coin} more coin`);
    for (const [id, need] of Object.entries(materials || {})) {
        const have = count(id);
        if (have < need) short.push(`${need - have} more ${ItemDefinitions[id]?.name || id}`);
    }
    return short.join(', ');
}
