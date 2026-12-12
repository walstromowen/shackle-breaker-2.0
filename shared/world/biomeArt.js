/* Art redrawn for one biome (tools/art/sources/biome_art.py; the plains: plains_rollout/rollout.py, the desert: desert_rollout/desert.py):
   a map object's sheet key, as its definition resolves it, swapped for the biome's own drawing. Everywhere else the object keeps its
   old sheet. A list: several drawings, one chosen per cell. The flat ones (grass, pebbles, a stick) lie on the ground and throw no cast shadow.
   ALL: art redrawn for every biome and interior (left out of the biome blocks); it throws the sun's cast shadow only in a biome with a
   block of its own, where everything else does too. */
// <PLAINS>
const PLAINS = {
    objAbandonedHouse1: 'p17AbandonedHouse1',
    objAbandonedHouse1Left: 'p17AbandonedHouse1Left',
    objAbandonedHouse1Right: 'p17AbandonedHouse1Right',
    objAbandonedSmithy: 'p17AbandonedSmithy',
    objAbandonedSmithyLeft: 'p17AbandonedSmithyLeft',
    objAbandonedSmithyRight: 'p17AbandonedSmithyRight',
    objAbandonedStoneHouse: 'p17AbandonedStoneHouse',
    objAbandonedStoneHouseLeft: 'p17AbandonedStoneHouseLeft',
    objAbandonedStoneHouseRight: 'p17AbandonedStoneHouseRight',
    objAftermath: 'p17Aftermath',
    objBarrel: 'p17Barrel',
    objBlacksmithDoor: 'p17BlacksmithDoor',
    objBoulder1: 'p17Boulder1',
    objBoulder2: 'p17Boulder2',
    objCaveEntrance: 'p17CaveEntrance',
    objCoalDeposit: 'p17CoalDeposit',
    objCopperOreDeposit: 'p17CopperOreDeposit',
    objCottonPlant: 'p17CottonPlant',
    objCraftingHouse: 'p17CraftingHouse',
    objCraftingHouseLeft: 'p17CraftingHouseLeft',
    objCraftingHouseRight: 'p17CraftingHouseRight',
    objCrate: 'p17Crate',
    objDeadStump: 'p17DeadStump',
    objDeadTree: ['p17DeadTree', 'p17DeadTree_2', 'p17DeadTree_3'],
    objDeer: 'p17Deer',
    objFlintRock: ['s17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4'],
    objGrassCoverage1: 'p17GrassCoverage1',
    objGrassCoverage2: 'p17GrassCoverage2',
    objGrassCoverage3: 'p17GrassCoverage3',
    objHealingHerb: 'p17HealingHerb',
    objHouseDoorWooden: 'p17HouseDoorWooden',
    objIlluminatingHerb: 'p17IlluminatingHerb',
    objInvigoratingHerb: 'p17InvigoratingHerb',
    objOakStump: 'p17OakStump',
    objOakTree1: ['p17OakTree1', 'p17OakTree1_2', 'p17OakTree1_3'],
    objPineStump: 'p17PineStump',
    objPineTree: ['p17PineTree', 'p17PineTree_2', 'p17PineTree_3'],
    objRuinedCarriage: 'p17RuinedCarriage',
    objSacks: 'p17Sacks',
    objSmallRocks1: ['s17SmallRocks1', 's17SmallRocks1_2', 's17SmallRocks1_3', 's17SmallRocks1_4'],
    objSmallRocks2: ['s17SmallRocks2', 's17SmallRocks2_2', 's17SmallRocks2_3', 's17SmallRocks2_4', 's17SmallRocks2_5'],
    objSmallRocks3: ['s17SmallRocks3', 's17SmallRocks3_2', 's17SmallRocks3_3', 's17SmallRocks3_4', 's17SmallRocks3_5'],
    objStable: 'p17Stable',
    objStick: ['s17Stick', 's17Stick_2', 's17Stick_3', 's17Stick_4', 's17Stick_5', 's17Stick_6', 's17Stick_7'],
    objStrangeObelisk: 'p17StrangeObelisk',
    objTinOreDeposit: 'p17TinOreDeposit',
    objTombstone: 'p17Tombstone',
    objTreeStump: 'p17TreeStump',
    objTulipsOrange: 'p17TulipsOrange',
    objTulipsRed: 'p17TulipsRed',
    objTulipsWhite: 'p17TulipsWhite',
    objWoodenFence: 'p17WoodenFence'
};
const PLAINS_FLAT = ['p17Aftermath', 'p17GrassCoverage1', 'p17GrassCoverage2', 'p17GrassCoverage3', 'p17HealingHerb', 'p17IlluminatingHerb', 'p17InvigoratingHerb', 'p17TulipsOrange', 'p17TulipsRed', 'p17TulipsWhite', 's17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4', 's17SmallRocks1', 's17SmallRocks1_2', 's17SmallRocks1_3', 's17SmallRocks1_4', 's17SmallRocks2', 's17SmallRocks2_2', 's17SmallRocks2_3', 's17SmallRocks2_4', 's17SmallRocks2_5', 's17SmallRocks3', 's17SmallRocks3_2', 's17SmallRocks3_3', 's17SmallRocks3_4', 's17SmallRocks3_5', 's17Stick', 's17Stick_2', 's17Stick_3', 's17Stick_4', 's17Stick_5', 's17Stick_6', 's17Stick_7'];
// </PLAINS>
// <DESERT>
const DESERT = {
    objAloe: 'd17Aloe',
    objBarrel: 'p17Barrel',
    objBoulder1: 'p17Boulder1',
    objBoulder2: 'p17Boulder2',
    objCrate: 'p17Crate',
    objCrateSack: 'd17CrateSack',
    objDesertSkull: 'd17DesertSkull',
    objFortBallista1: 'd17FortBallista1',
    objFortBallista2: 'd17FortBallista2',
    objFortBallistaE: 'd17FortBallistaE',
    objFortBallistaS: 'd17FortBallistaS',
    objFortBallistaW: 'd17FortBallistaW',
    objFortBarricade1: 'd17FortBarricade1',
    objFortBarricade2: 'd17FortBarricade2',
    objFortCraftTent: 'd17FortCraftTent',
    objFortGate: 'd17FortGate',
    objFortPalisade: 'd17FortPalisade',
    objFortRack: 'd17FortRack',
    objFortTent: 'd17FortTent',
    objFortTower: 'd17FortTower',
    objFortTrebuchet: 'd17FortTrebuchet',
    objGreatSkeleton: 'd17GreatSkeleton',
    objMediumCactus1: ['d17MediumCactus1', 'd17MediumCactus1_2', 'd17MediumCactus1_3'],
    objSacks: 'p17Sacks',
    objSaltDeposit: 'd17SaltDeposit',
    objSandCastle: 'd17SandCastle',
    objSandDune1: 'd17SandDune1',
    objSandDune2: 'd17SandDune2',
    objSandDune3: 'd17SandDune3',
    objSmallCactus1: ['d17SmallCactus1', 'd17SmallCactus1_2', 'd17SmallCactus1_3'],
    objSmallRocks1Desert: 'd17SmallRocks1Desert',
    objSmallRocks2Desert: 'd17SmallRocks2Desert',
    objSmallRocks3Desert: 'd17SmallRocks3Desert',
    objStrangeObelisk: 'p17StrangeObelisk',
    objTombstone: 'p17Tombstone',
    objWoodenChest: 'd17WoodenChest'
};
const DESERT_FLAT = ['d17DesertSkull', 'd17SandDune1', 'd17SandDune2', 'd17SandDune3', 'd17SmallRocks1Desert', 'd17SmallRocks2Desert', 'd17SmallRocks3Desert'];
// </DESERT>
// <CAVE_INTERIOR>
const CAVE_INTERIOR = {
    objBoulder1: 'p17Boulder1',
    objBoulder2: 'p17Boulder2',
    objCoalDeposit: 'p17CoalDeposit',
    objCopperOreDeposit: 'p17CopperOreDeposit',
    objDesertSkull: 'd17DesertSkull',
    objFlintRock: ['s17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4'],
    objIronChest: 'c17IronChest',
    objIronOreDeposit: 'c17IronOreDeposit',
    objSaltDeposit: 'd17SaltDeposit',
    objSmallRocks1: ['s17SmallRocks1', 's17SmallRocks1_2', 's17SmallRocks1_3', 's17SmallRocks1_4'],
    objSmallRocks2: ['s17SmallRocks2', 's17SmallRocks2_2', 's17SmallRocks2_3', 's17SmallRocks2_4', 's17SmallRocks2_5'],
    objSmallRocks3: ['s17SmallRocks3', 's17SmallRocks3_2', 's17SmallRocks3_3', 's17SmallRocks3_4', 's17SmallRocks3_5'],
    objTinOreDeposit: 'p17TinOreDeposit',
    objWoodenChest: 'd17WoodenChest'
};
const CAVE_INTERIOR_FLAT = ['d17DesertSkull', 's17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4', 's17SmallRocks1', 's17SmallRocks1_2', 's17SmallRocks1_3', 's17SmallRocks1_4', 's17SmallRocks2', 's17SmallRocks2_2', 's17SmallRocks2_3', 's17SmallRocks2_4', 's17SmallRocks2_5', 's17SmallRocks3', 's17SmallRocks3_2', 's17SmallRocks3_3', 's17SmallRocks3_4', 's17SmallRocks3_5'];
// </CAVE_INTERIOR>
// <DESERT_CAVE_INTERIOR>
const DESERT_CAVE_INTERIOR = {
    objBoulder1: 'p17Boulder1',
    objBoulder2: 'p17Boulder2',
    objCoalDeposit: 'p17CoalDeposit',
    objCopperOreDeposit: 'p17CopperOreDeposit',
    objDesertSkull: 'd17DesertSkull',
    objFlintRock: ['s17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4'],
    objIronChest: 'c17IronChest',
    objIronOreDeposit: 'c17IronOreDeposit',
    objSaltDeposit: 'd17SaltDeposit',
    objSmallRocks1Desert: 'd17SmallRocks1Desert',
    objSmallRocks2Desert: 'd17SmallRocks2Desert',
    objSmallRocks3Desert: 'd17SmallRocks3Desert',
    objTinOreDeposit: 'p17TinOreDeposit',
    objWoodenChest: 'd17WoodenChest'
};
const DESERT_CAVE_INTERIOR_FLAT = ['d17DesertSkull', 'd17SmallRocks1Desert', 'd17SmallRocks2Desert', 'd17SmallRocks3Desert', 's17FlintRock', 's17FlintRock_2', 's17FlintRock_3', 's17FlintRock_4'];
// </DESERT_CAVE_INTERIOR>
// <ICE_CAVE_INTERIOR>
const ICE_CAVE_INTERIOR = {
    objBoulder1: 'p17Boulder1',
    objBoulder2: 'p17Boulder2',
    objCoalDeposit: 'p17CoalDeposit',
    objCopperOreDeposit: 'p17CopperOreDeposit',
    objFlintRockSnow: ['n17FlintRockSnow', 'n17FlintRockSnow_2', 'n17FlintRockSnow_3', 'n17FlintRockSnow_4'],
    objIronChest: 'c17IronChest',
    objIronOreDeposit: 'c17IronOreDeposit',
    objIronOreDepositSnow: 'n17IronOreDepositSnow',
    objSmallRocks1Snow: ['n17SmallRocks1Snow', 'n17SmallRocks1Snow_2', 'n17SmallRocks1Snow_3', 'n17SmallRocks1Snow_4'],
    objSmallRocks2Snow: ['n17SmallRocks2Snow', 'n17SmallRocks2Snow_2', 'n17SmallRocks2Snow_3', 'n17SmallRocks2Snow_4', 'n17SmallRocks2Snow_5'],
    objSmallRocks3Snow: ['n17SmallRocks3Snow', 'n17SmallRocks3Snow_2', 'n17SmallRocks3Snow_3', 'n17SmallRocks3Snow_4', 'n17SmallRocks3Snow_5'],
    objSnowyBoulder1: 'n17SnowyBoulder1',
    objSnowyBoulder2: 'n17SnowyBoulder2',
    objTinOreDeposit: 'p17TinOreDeposit',
    objWoodenChest: 'd17WoodenChest'
};
const ICE_CAVE_INTERIOR_FLAT = ['n17FlintRockSnow', 'n17FlintRockSnow_2', 'n17FlintRockSnow_3', 'n17FlintRockSnow_4', 'n17SmallRocks1Snow', 'n17SmallRocks1Snow_2', 'n17SmallRocks1Snow_3', 'n17SmallRocks1Snow_4', 'n17SmallRocks2Snow', 'n17SmallRocks2Snow_2', 'n17SmallRocks2Snow_3', 'n17SmallRocks2Snow_4', 'n17SmallRocks2Snow_5', 'n17SmallRocks3Snow', 'n17SmallRocks3Snow_2', 'n17SmallRocks3Snow_3', 'n17SmallRocks3Snow_4', 'n17SmallRocks3Snow_5'];
// </ICE_CAVE_INTERIOR>
// <SNOWY_MOUNTAINS>
const SNOWY_MOUNTAINS = {
    objAbandonedHouse1: 'p17AbandonedHouse1',
    objAbandonedHouse1Left: 'p17AbandonedHouse1Left',
    objAbandonedHouse1Right: 'p17AbandonedHouse1Right',
    objAbandonedSmithy: 'p17AbandonedSmithy',
    objAbandonedSmithyLeft: 'p17AbandonedSmithyLeft',
    objAbandonedSmithyRight: 'p17AbandonedSmithyRight',
    objAbandonedStoneHouse: 'p17AbandonedStoneHouse',
    objAbandonedStoneHouseLeft: 'p17AbandonedStoneHouseLeft',
    objAbandonedStoneHouseRight: 'p17AbandonedStoneHouseRight',
    objAnimalTracks: 'n17AnimalTracks',
    objBarrel: 'p17Barrel',
    objBlacksmithDoor: 'p17BlacksmithDoor',
    objCaveEntranceSnow: 'n17CaveEntranceSnow',
    objCraftingHouse: 'p17CraftingHouse',
    objCraftingHouseLeft: 'p17CraftingHouseLeft',
    objCraftingHouseRight: 'p17CraftingHouseRight',
    objCrate: 'p17Crate',
    objCrateSack: 'd17CrateSack',
    objFlintRockSnow: ['n17FlintRockSnow', 'n17FlintRockSnow_2', 'n17FlintRockSnow_3', 'n17FlintRockSnow_4'],
    objHouseDoorWooden: 'p17HouseDoorWooden',
    objIronOreDepositSnow: 'n17IronOreDepositSnow',
    objPineTreeSnow: ['n17PineTreeSnow', 'n17PineTreeSnow_2', 'n17PineTreeSnow_3'],
    objSacks: 'p17Sacks',
    objSmallRocks1Snow: ['n17SmallRocks1Snow', 'n17SmallRocks1Snow_2', 'n17SmallRocks1Snow_3', 'n17SmallRocks1Snow_4'],
    objSmallRocks2Snow: ['n17SmallRocks2Snow', 'n17SmallRocks2Snow_2', 'n17SmallRocks2Snow_3', 'n17SmallRocks2Snow_4', 'n17SmallRocks2Snow_5'],
    objSmallRocks3Snow: ['n17SmallRocks3Snow', 'n17SmallRocks3Snow_2', 'n17SmallRocks3Snow_3', 'n17SmallRocks3Snow_4', 'n17SmallRocks3Snow_5'],
    objSnowyBoulder1: 'n17SnowyBoulder1',
    objSnowyBoulder2: 'n17SnowyBoulder2',
    objStable: 'p17Stable',
    objStick: ['s17Stick', 's17Stick_2', 's17Stick_3', 's17Stick_4', 's17Stick_5', 's17Stick_6', 's17Stick_7'],
    objStrangeObelisk: 'p17StrangeObelisk',
    objTombstone: 'p17Tombstone',
    objTreeStumpSnow: 'n17TreeStumpSnow',
    objWoodenFence: 'p17WoodenFence'
};
const SNOWY_MOUNTAINS_FLAT = ['n17AnimalTracks', 'n17FlintRockSnow', 'n17FlintRockSnow_2', 'n17FlintRockSnow_3', 'n17FlintRockSnow_4', 'n17SmallRocks1Snow', 'n17SmallRocks1Snow_2', 'n17SmallRocks1Snow_3', 'n17SmallRocks1Snow_4', 'n17SmallRocks2Snow', 'n17SmallRocks2Snow_2', 'n17SmallRocks2Snow_3', 'n17SmallRocks2Snow_4', 'n17SmallRocks2Snow_5', 'n17SmallRocks3Snow', 'n17SmallRocks3Snow_2', 'n17SmallRocks3Snow_3', 'n17SmallRocks3Snow_4', 'n17SmallRocks3Snow_5', 's17Stick', 's17Stick_2', 's17Stick_3', 's17Stick_4', 's17Stick_5', 's17Stick_6', 's17Stick_7'];
// </SNOWY_MOUNTAINS>
// <ALL>
const ALL = {
    objBonePile: ['s17BonePile', 's17BonePile_2', 's17BonePile_3', 's17BonePile_4', 's17BonePile_5', 's17BonePile_6', 's17BonePile_7', 's17BonePile_8'],
    objBrazierUnlit: 'a17BrazierUnlit',
    objCampfire: ['a17Campfire', 'a17Campfire_2', 'a17Campfire_3'],
    objStandingTorch: ['a17StandingTorch', 'a17StandingTorch_2', 'a17StandingTorch_3'],
    objWheatPlant: ['s17WheatPlant', 's17WheatPlant_2', 's17WheatPlant_3', 's17WheatPlant_4', 's17WheatPlant_5']
};
const ALL_FLAT = ['s17BonePile', 's17BonePile_2', 's17BonePile_3', 's17BonePile_4', 's17BonePile_5', 's17BonePile_6', 's17BonePile_7', 's17BonePile_8'];
// </ALL>
export const BIOME_ART = { PLAINS, DESERT, CAVE_INTERIOR, DESERT_CAVE_INTERIOR, ICE_CAVE_INTERIOR, SNOWY_MOUNTAINS };
export const ALL_ART = ALL;
export const FLAT_ART = new Set([...PLAINS_FLAT, ...DESERT_FLAT, ...CAVE_INTERIOR_FLAT, ...DESERT_CAVE_INTERIOR_FLAT, ...ICE_CAVE_INTERIOR_FLAT, ...SNOWY_MOUNTAINS_FLAT, ...ALL_FLAT]);
