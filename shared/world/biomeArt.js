/* Art redrawn for one biome (tools/art/sources/plains_rollout/rollout.py): a map object's sheet key, as its definition resolves it,
   swapped for the biome's own drawing. Everywhere else the object keeps its old sheet. */
export const BIOME_ART = {
    PLAINS: {
        objBoulder1: 'p17Boulder1',
        objBoulder2: 'p17Boulder2',
        objCaveEntrance: 'p17CaveEntrance',
        objCoalDeposit: 'p17CoalDeposit',
        objCopperOreDeposit: 'p17CopperOreDeposit',
        objCottonPlant: 'p17CottonPlant',
        objDeadTree: 'p17DeadTree',
        objDeer: 'p17Deer',
        objFlintRock: 'p17FlintRock',
        objGrassCoverage1: 'p17GrassCoverage1',
        objGrassCoverage2: 'p17GrassCoverage2',
        objGrassCoverage3: 'p17GrassCoverage3',
        objHealingHerb: 'p17HealingHerb',
        objIlluminatingHerb: 'p17IlluminatingHerb',
        objInvigoratingHerb: 'p17InvigoratingHerb',
        objOakTree1: 'p17OakTree1',
        objPineTree: 'p17PineTree',
        objRuinedCarriage: 'p17RuinedCarriage',
        objSmallRocks1: 'p17SmallRocks1',
        objSmallRocks2: 'p17SmallRocks2',
        objSmallRocks3: 'p17SmallRocks3',
        objStick: 'p17Stick',
        objStrangeObelisk: 'p17StrangeObelisk',
        objTinOreDeposit: 'p17TinOreDeposit',
        objTreeStump: 'p17TreeStump',
        objTulipsOrange: 'p17TulipsOrange',
        objTulipsRed: 'p17TulipsRed',
        objTulipsWhite: 'p17TulipsWhite'
    }
};
/* the flat ones (grass, pebbles, a stick): they lie on the ground, so they throw no cast shadow */
export const FLAT_ART = new Set(['p17FlintRock', 'p17GrassCoverage1', 'p17GrassCoverage2', 'p17GrassCoverage3', 'p17SmallRocks1', 'p17SmallRocks2', 'p17SmallRocks3', 'p17Stick']);
