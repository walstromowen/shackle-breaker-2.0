// shared/story/companions.js: those who walk with the party for a stretch of the story without being of it. On the new road (heroes.js newRoad) Mentoras storms the Panzerian outpost
// beside the player, and goes down into the halls with them; Nikolai, once he is let out of his cage there, comes along too. They are with the party inside the outpost's walls and in the
// halls, from the gate broken (outpost_breached) until the Maulwurf is awake:
//   on the map   they walk at the end of the party's line (screens/overworld/partyFollowers.js); outside the walls Mentoras waits at the gate (`waiting`)
//   in a fight   every fight there is fought with them (SceneManager START_BATTLE), one of them on the field beside two of the party, both beside one
//   in a scene   they are where they walk (screens/encounter/mapScene.js), under the names the scenes call them by
import { gameState } from '../core/gameState.js';
import { has, newRoad } from './heroes.js';
import { inOutpost } from './storyAmbush.js';

/** the name a scene's cast has for each: his sheet on the map, and who he is in a fight */
export const COMPANIONS = {
    mentoras: { sprite: 'hoodedStrangerSprite', ally: { id: 'HOODED_STRANGER_ALLY', name: 'Mentoras' } },
    nikoli: { sprite: 'warlordHeroSprite', ally: { id: 'NIKOLI' } }
};
export const HALLS = 'PANZERIAN_HALLS';
const along = () => newRoad() && has('outpost_breached') && !has('maulwurf_awake');
const all = () => ['mentoras', ...(has('nikolai_freed') ? ['nikoli'] : [])];

/** Who walks with the party where it stands now: names of COMPANIONS, in walking order. */
export function companions(col = gameState.player && gameState.player.col, row = gameState.player && gameState.player.row) {
    const w = gameState.world;
    if (!w || !along()) return [];
    return (w.isInterior ? w.interiorType === HALLS : inOutpost(col, row)) ? all() : [];
}
/** Who of them waits at the outpost's gate, the player having gone out of it. */
export const waiting = () => (gameState.world && !gameState.world.isInterior && along() && !companions().length ? all() : []);
/** They as a fight's `allies`. */
export const companionAllies = (names = companions()) => names.map((n) => ({ ...COMPANIONS[n].ally }));
