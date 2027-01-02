// shared/items/shortfall.js: what the party is short of for a cost, in words ("20 more coins, 2 more Iron Ingot"), or '' when it can pay.
import { gameState } from '../core/gameState.js';
import { ItemDefinitions } from './itemDefinitions.js';

/** So many coins, in words: "1 coin", "20 coins". The one word the player ever reads for money is coins (the code calls it currency). */
export const coins = (n) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/* `count(id)`: how many of a material there are to spend */
export function shortfall(currency, materials, count) {
    const short = [];
    const coin = (currency || 0) - (gameState.party.currency || 0);
    if (coin > 0) short.push(`${coin} more ${coin === 1 ? 'coin' : 'coins'}`);
    for (const [id, need] of Object.entries(materials || {})) {
        const have = count(id);
        if (have < need) short.push(`${need - have} more ${ItemDefinitions[id]?.name || id}`);
    }
    return short.join(', ');
}
