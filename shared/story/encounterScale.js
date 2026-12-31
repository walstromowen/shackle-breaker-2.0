// shared/story/encounterScale.js: how big an encounter's picture stands beside the hero. Whoever is met is drawn at twice its pixels, as the hero is
// (encounterRenderer.js FIGURE), and so is whatever is as big as a person or bigger: a carriage, a vault door, a shrine, a cyclone. The things
// below are smaller than that (a chest, a campfire, a gravestone, a key): drawn at their own pixels, so they stand to the hero as they should.

/* sheet -> which of its cells ('col,row') */
export const SMALL_THINGS = {
    encounter_treasure_chest: ['0,0', '0,1', '1,0', '2,0', '3,0'],                 // the chest (shut, open, venting, burning) and the key; not the dark cloud
    encounter_bonfire: ['0,0', '1,0', '0,2'],                                      // the fire, its embers, what was left by it; not who comes to it
    encounter_old_gravestone: ['0,0', '1,0', '2,0', '3,0'],                        // the stone; not the spirit
    encounter_mysterious_altar: ['0,0', '0,1', '1,0', '1,1', '2,1'],               // the altar block; not who rises from it
    encounter_catacomb_traps: ['0,1', '1,1', '3,0'],                               // the pit's stakes; not the great blades (nor the arrows and their plate, drawn small)
    encounter_aftermath: ['0,0', '1,0', '3,1'],                                    // the arms left lying, the officer's orders
    encounter_weeping_woman: ['1,1'],                                              // what was in her blanket
    encounter_prologue: ['0,1', '2,1'],                                            // the broken chain, the shackle on your wrist
    encounter_cave_in: ['2,0', '3,0'],                                             // the tools; not the boulders (nor the chest found in them, drawn small)
    encounter_dry_kraken: ['1,0', '2,0'],                                          // the skull in the sand; not the vortex
    encounter_quicksand: ['0,0'],
    poses_carriage: ['2,0', '3,0', '5,0', '7,0', '8,0', '9,0', '10,0', '11,0'],    // the rings, the journal, the strongbox; the carriage and its seat are as big as they are
    poses_cold: ['3,0', '6,0', '10,0'],                                            // the cold fire, the frozen man's pack, the chest in the ice
    poses_caves: ['3,0', '4,0', '5,0', '6,0'],                                     // the satchel, the chest in its web
    poses_dig: ['4,0', '8,0'],                                                     // the shackle glowing, the living coal
    poses_forest: ['3,0'],                                                         // the tag on the sack; not whoever is in it
    poses_found: ['1,0'],                                                          // the torn cape; not the tracks (too faint that small)
};

/** Is this encounter picture ({ sheet, col, row }) one of the small things? */
export function isSmallThing(info) {
    const cells = info && SMALL_THINGS[info.sheet];
    return !!(cells && cells.includes(`${info.col || 0},${info.row || 0}`));
}

/** How many screen pixels each pixel of the picture takes: 1 for a small thing, 2 for the rest, 4 for a figure drawn small (a 64 px map sprite). */
export function pictureScale(info) {
    if (isSmallThing(info)) return 1;
    return (info.size || 128) < 128 && !/^obj/.test(info.sheet) ? 4 : 2;   // (obj...: a map object, at the scale of the map figures it stands by, doubled)
}
