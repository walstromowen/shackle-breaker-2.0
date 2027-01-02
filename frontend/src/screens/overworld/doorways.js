// frontend/src/screens/overworld/doorways.js: going in at a door, a cave mouth, a tent flap or a way out, so that what is entered hides who enters it.
// Browser-free.
//
// The figure walks on at its own pace, into the opening, and is drawn over the picture but only where the opening is: the lintel hides the head, the
// jambs the shoulders, and what is deep inside is lost in it. Each opening is measured on its picture, in art px from the middle of the doorway cell's
// (or cells') bottom edge:
//   l, r    its sides      top   its upper edge      floor   where its floor begins, above that edge (a mouth set back in the rock is walked up to first)
//   arch    how much its upper corners are rounded
//   drape   or, between two curtains, how far down from their meeting at the top they hang across it
//   deep    how far in, past the floor's edge, before the figure is lost in the dark (or in the daylight): DEEP; less for a flap or a door that is shut
//   sill    a way out through the south wall instead: walked down through, hidden from this line on (below that edge)
//   pit     a hole in the ground: walked to this far above that edge, then down into
const stair = { l: -14, r: 14, top: 87, floor: 26 };
export const DOORWAYS = {
    HOUSE_DOOR_WOODEN: { l: -10, r: 10, top: 37 },
    SHOPKEEPER_HOUSE_DOOR: { l: -10, r: 10, top: 37 },
    SMITHY_DOOR: { l: -10, r: 10, top: 37 },
    WORKSHOP_DOOR: { l: -10, r: 10, top: 37 },
    MEAD_HALL_DOOR: { l: -12, r: 12, top: 36 },
    CASTLE_DOOR: { l: -14, r: 16, top: 48 },
    CASTLE_ARMORY_DOOR: { l: -14, r: 16, top: 48 },
    CASTLE_KEEP_DOOR: { l: -31, r: 31, top: 100, arch: 24 },
    CAVE_ENTRANCE: { l: -16, r: 17, top: 77, floor: 22, arch: 6 },
    CAVE_ENTRANCE_TALL: { l: -20, r: 20, top: 94, floor: 40, arch: 10 },
    FOREST_CAVE_ENTRANCE: { l: -20, r: 20, top: 94, floor: 40, arch: 10 },
    GLASS_CRAG_MOUTH: { l: -14, r: 17, top: 46, arch: 14 },
    CATACOMBS_STAIRS: { l: -13, r: 13, top: 54, arch: 6 },
    SAND_CASTLE_GATEWAY: { l: -20, r: 20, top: 88, floor: 30, arch: 16 },
    FORT_TENT_DOOR: { l: -16, r: 16, top: 54, floor: 13, drape: 18 },
    FORT_CRAFT_TENT_DOOR: { l: -12, r: 13, top: 51, floor: 17 },
    PALUDIS_MANSION_DOOR: { l: -24, r: 24, top: 72, floor: 7, arch: 22 },
    PALUDIS_HOUSE_DOOR: { l: -10, r: 10, top: 37 },
    PALUDIS_CELLAR_HOUSE_DOOR: { l: -10, r: 10, top: 37 },
    PALUDIS_BIG_HOUSE_DOOR: { l: -10, r: 10, top: 37 },
    PALUDIS_TENT_DOOR: { l: -12, r: 13, top: 51, floor: 17 },
    OUTPOST_TENT_DOOR: { l: -19, r: 19, top: 60, deep: 0 },
    OUTPOST_COMMAND_TENT_DOOR: { l: -16, r: 16, top: 60, deep: 0 },
    CAVE_EXIT_DOOR: { l: -27, r: 27, top: 88, floor: 22, arch: 18 },
    CATACOMBS_EXIT: stair, SAND_CASTLE_EXIT: stair, HALLS_EXIT: stair,
    HOUSE_EXIT_DOOR: { sill: 26 },
    CASTLE_EXIT_DOOR: { sill: 30 },
    TENT_EXIT_DOOR: { sill: 32 },
    HALLS_HATCH_OPEN: { pit: 10 },
    PALUDIS_CELLAR: { pit: 17 }, PALUDIS_CELLAR_TOP: { pit: 17 }, PALUDIS_CELLAR_EXIT: stair, PALUDIS_CELLAR_STAIRS: stair,
};
const DEEP = 6, LOST = 14;    // art px in before the figure begins to be lost, and until it is gone
const RISE = 0.4;             // inside, a step takes them this much of its length up the picture: further in, not up the wall
const FIGURE = 46;            // how tall a figure is

/** The opening of the object `obj` on the map (tiles of T art px): its measures, and in the map's art px `x`, the middle of its doorway, and `y`, that cell's bottom edge. */
export function doorwayOf(obj, T) {
    const b = (obj.hitboxes && obj.hitboxes[0]) || { xOffset: 0, yOffset: 0, w: 1, h: 1 }, o = DOORWAYS[obj.id] || {};
    return { l: -T / 2, r: T / 2, top: FIGURE, floor: 0, arch: 0, drape: 0, deep: DEEP, ...o, x: (obj.col + b.xOffset + b.w / 2) * T, y: (obj.row + b.yOffset + b.h) * T };
}
/** The way in: 'UP', or 'DOWN' through a south wall */
export const wayOf = (door) => (door.sill === undefined ? 'UP' : 'DOWN');
/** How far one walks from the doorway cell before the room beyond may take over: well inside, and as good as out of sight */
export const depthOf = (door) => (door.sill !== undefined ? door.sill + 10 : door.pit !== undefined ? 34 : door.floor + 40);

/** Someone standing at (x, y) (their tile's corner, map px) who has gone `gone` art px in: { ox, oy } from where they stand, how much of them is seen
    (`alpha`), how far they are down a hole (`sunk`), and what they are seen through (`clip`, map px: { l, r, top, floor, arch, drape } or { sill }), or null. */
export function entered(door, x, y, T, gone) {
    const across = door.x - (x + T / 2), feet = y + T;
    if (door.sill !== undefined) return { ox: 0, oy: gone, alpha: 1, sunk: 0, clip: { sill: door.y + door.sill } };
    if (door.pit !== undefined) {
        const up = feet - (door.y - door.pit), way = Math.max(1, Math.hypot(across, up)), u = Math.min(1, gone / way);
        return { ox: across * u, oy: -up * u, alpha: 1, sunk: Math.max(0, gone - way), clip: null };
    }
    const u = Math.min(1, gone / Math.max(12, door.floor)), edge = door.floor - (door.y - feet), inside = Math.max(0, gone - edge) * RISE;
    return {
        ox: across * u, oy: -(Math.min(gone, edge) + inside), sunk: 0, alpha: Math.max(0, Math.min(1, 1 - (inside - door.deep) / LOST)),
        clip: inside > 0 ? { l: door.x + door.l, r: door.x + door.r, top: door.y - door.top, floor: door.y - door.floor, arch: door.arch, drape: door.drape } : null,
    };
}
