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
export const TREE_ART = { PLAINS, SNOWY_MOUNTAINS, NAMUH_WASTES };
