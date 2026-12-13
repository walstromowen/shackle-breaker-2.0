// The box of cells a structure changed, so the renderers re-draw only near it (TerrainGenerator.markDirty / dirtySince).

/** `box` ([c0, r0, c1, r1], or false for none yet) grown to hold the cell (c, r). */
export function growBox(box, c, r) {
    if (!box) return [c, r, c, r];
    if (c < box[0]) box[0] = c;
    if (r < box[1]) box[1] = r;
    if (c > box[2]) box[2] = c;
    if (r > box[3]) box[3] = r;
    return box;
}

/** Tell the terrain the cells in `box` changed (a terrain with no markDirty: its overrideVersion moves on, so everything is re-drawn). */
export function markBox(terrain, box) {
    if (terrain.markDirty) terrain.markDirty(box[0], box[1], box[2], box[3]);
    else terrain.overrideVersion = (terrain.overrideVersion || 0) + 1;
}
