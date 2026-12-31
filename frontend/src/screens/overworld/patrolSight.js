// frontend/src/screens/overworld/patrolSight.js: the shape of what a pair of eyes on the map watches (`sight` on an ENCOUNTER: the patrols, the bears, the
// scarecrow): a cone the way it faces, or for the scarecrow (`straight`) only the tiles straight ahead of it. Step into it and you are seen (OverworldController.watches). It is never shown: which way they look is all there is to go by.

/** How wide the cone is: this many tiles to either side for each tile ahead (about 40 degrees either way). */
export const SIGHT_SPREAD = 0.8;

/** Is a cell `along` tiles ahead and `across` tiles aside between the cone's two sides (`straight`: right ahead)? */
export function inCone(along, across, straight = false) {
    return along > 0 && Math.abs(across) <= (straight ? 0 : along * SIGHT_SPREAD);
}

/** How far eyes that see `sight` tiles reach, middle to middle: to the far side of the last cell straight ahead. */
export function sightReach(sight) { return sight + 0.5; }

/** The way a map character faces: a wanderer the way it walks or looks (obj._facing), another the way it was placed. */
export function facingOf(obj) { return obj._facing || (obj.character && obj.character.facing) || 'DOWN'; }
