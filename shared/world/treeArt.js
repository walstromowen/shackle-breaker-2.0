/* The trees drawn to the heroes' scale (tools/art/sources/plains_rollout, snow_rollout), each biome's in place of the old sheet of the same
   name: a list is several drawings of one tree, each cell always getting the same one. Such an object is drawn at its image's own size,
   standing on the bottom of its cells and centred across them, with its shade (MapRenderer.drawShades). */
const PLAINS = {
    objOakTree1: ['p17OakTree1', 'p17OakTree1_2', 'p17OakTree1_3'],
    objPineTree: ['p17PineTree', 'p17PineTree_2', 'p17PineTree_3'],
    objDeadTree: ['p17DeadTree', 'p17DeadTree_2', 'p17DeadTree_3'],
    objTreeStump: 'p17TreeStump',
};
const SNOWY_MOUNTAINS = {
    objPineTreeSnow: ['n17PineTreeSnow', 'n17PineTreeSnow_2', 'n17PineTreeSnow_3'],
    objTreeStumpSnow: 'n17TreeStumpSnow',
};
const NAMUH_WASTES = {
    objDeadTree: ['wastesDeadTree', 'wastesDeadTree_2', 'wastesDeadTree_3'],
    objTreeStump: 'wastesTreeStump',
};
/* the Marionette Forest's (tools/art/marionetteTileset.py): the hanged in their sacks; each FRAMES pictures side by side. The awake, the quiet and
   the cut are the same three trees, in the same order, so that one turns into the other */
const MARIONETTE_FOREST = {
    objOakTree1: ['swampOakTree1', 'swampOakTree1_2', 'swampOakTree1_3'],
    objPineTree: ['swampPineTree', 'swampPineTree_2', 'swampPineTree_3'],
    objDeadTree: ['swampDeadTree', 'swampDeadTree_2', 'swampDeadTree_3'],
    objTreeStump: 'swampTreeStump',
    objMarionette_1: ['objMarionette_1', 'objMarionette_2', 'objMarionette_3', 'objMarionette_4', 'objMarionette_5', 'objMarionette_6', 'objMarionette_7', 'objMarionette_8', 'objMarionette_9'],
    objMarionetteAwake_1: ['objMarionetteAwake_1', 'objMarionetteAwake_2', 'objMarionetteAwake_3'],
    objMarionetteQuiet_1: ['objMarionetteQuiet_1', 'objMarionetteQuiet_2', 'objMarionetteQuiet_3'],
    objMarionetteCut_1: ['objMarionetteCut_1', 'objMarionetteCut_2', 'objMarionetteCut_3'],
};
export const TREE_ART = { PLAINS, SNOWY_MOUNTAINS, NAMUH_WASTES, MARIONETTE_FOREST };
