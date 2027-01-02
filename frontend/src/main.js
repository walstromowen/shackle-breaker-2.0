import { AssetLoader } from "./engine/assetLoader.js";
import { graphics } from './engine/graphics.js';
import { SceneManager } from "./engine/sceneManager.js";
import { GameLoop } from "./engine/gameLoop.js";
import { audioManager } from './engine/audioManager.js';
import { CONFIG } from "../../shared/core/constants.js";
import { gameState } from '../../shared/core/gameState.js';
import { aDisturbingSight } from "../../shared/story/encounters/aDisturbingSight.js";
import { runAuthGate } from './auth/authGate.js';
import { STUDIO } from './screens/boot/studioSplash.js';
import { bootSplash, splashSheets } from './ui/loadingScreen.js';
import { INSIGHT_ELEMENTS } from '../../shared/abilities/insights.js';

// Moved to top for clean imports
const assetLoader = new AssetLoader();

const ASSET_MANIFEST = {
studio_logo: './assets/screens/studio_logo.png',   // the studio's screen (screens/boot/studioSplash.js): first, so that it is in by the time of the login
    studioGong: './assets/audio/sfx/ui/studio_gong.mp3',
title_bg: './assets/screens/title_bg.webp',   // (made from title_bg.png, which is 18 times its size)
shackle_breaker_theme_1: './assets/audio/music/Shackle_Breaker_Theme_1.mp3',
ui_icons: './assets/icons/ui_icons.png',

    // the ground textures (seamless, world-space: BlobTerrainRenderer groundTex; tools/art/sources/*_rollout/ground.py)
    plainsMatGrass:      './assets/tilesets/plains/material/grass_flat.png',
    plainsMatDirt:       './assets/tilesets/plains/material/dirt.png',
    blightMatGrass:      './assets/tilesets/capital_blight/material/blight.png',   // the Blighted March (tools/art/blightGround.py)
    blightMatAsh:        './assets/tilesets/capital_blight/material/ash.png',
    desertMatSand:       './assets/tilesets/desert/material/sand.png',
    desertMatPan:        './assets/tilesets/desert/material/pan.png',
    oceanMatSand:        './assets/tilesets/ocean/sand.png',   // the ocean (tools/art/oceanTileset.py): its beach, and what moves on its water (SeaRenderer)
    oceanPrimaryFloor:   './assets/tilesets/desert/primary_floor_blob47.png',
    oceanShallowWaves:   './assets/tilesets/ocean/shallow_waves.png',
    oceanDeepWaves:      './assets/tilesets/ocean/deep_waves.png',
    craterMatAsh:        './assets/tilesets/craters/material/ash.png',   // the Craters (tools/art/craterTileset.py)
    craterMatScorch:     './assets/tilesets/craters/material/scorch.png',
    wastesMatGround:     './assets/tilesets/namuh_wastes/material/ground.png',   // the Namuh Wastes (tools/art/wastesTileset.py)
    wastesMatPan:        './assets/tilesets/namuh_wastes/material/pan.png',
    swampMatMoss:        './assets/tilesets/marionette_forest/material/moss.png',   // the Marionette Forest (tools/art/marionetteTileset.py)
    swampMatMud:         './assets/tilesets/marionette_forest/material/mud.png',
    glassMatSand:        './assets/tilesets/sea_of_glass/material/sand.png',   // the Glass Glacier (tools/art/glassTileset.py)
    glassWall:           './assets/tilesets/sea_of_glass/material/wall.png',   // the Glass Glacier's face
    glassMatGlass:       './assets/tilesets/sea_of_glass/material/glass.png',
    snowMatSnow:         './assets/tilesets/snowy_mountains/material/snow.png',
    snowMatFrozen:       './assets/tilesets/snowy_mountains/material/frozen.png',
    caveMatStone:        './assets/tilesets/cave_interior/material/stone.png',
    caveMatEarth:        './assets/tilesets/cave_interior/material/earth.png',
    iceCaveMatRock:      './assets/tilesets/ice_cave_interior/material/rock.png',
    iceCaveMatIce:       './assets/tilesets/ice_cave_interior/material/ice.png',
    desertCaveMatGrit:   './assets/tilesets/desert_cave_interior/material/grit.png',
    desertCaveMatSand:   './assets/tilesets/desert_cave_interior/material/sand.png',
    plainsPrimaryFloor:     './assets/tilesets/plains/primary_floor_blob47.png',
    plainsSecondaryFloor:   './assets/tilesets/plains/secondary_floor_blob47.png',
    plainsLitter:           './assets/tilesets/plains/litter.png',   // floor litter: tufts, clover, flowers, pebbles, twigs on the grass; pebbles, cracks, prints on the dirt
    plainsSecondaryOnLevel: './assets/tilesets/plains/secondary_floor_on_level.png',
    plainsCliffFloor:       './assets/tilesets/plains/cliff_blob47_floor.png',
    plainsCliffWall:        './assets/tilesets/plains/cliff_blob47_wall.png',
    plainsCliffExt:         './assets/tilesets/plains/cliff_blob47_ext.png',
    plainsCliffExtStep: './assets/tilesets/plains/cliff_blob47_ext_step.png',
    plainsCliffShadow:      './assets/tilesets/plains/cliff_blob47_shadow.png',
    plainsWaterAnim:        './assets/tilesets/plains/water_blob47_anim.png',
    plainsWaterInterior:    './assets/tilesets/plains/water_interior_anim.png',
    plainsCliffStairs: './assets/tilesets/plains/cliff_stairs.png',   // after plainsCliffShadow
    // the blight round the capital (biome CAPITAL_BLIGHT): the plains' set with its green withered (tools/art/blightTileset.py)
    blightPrimaryFloor:     './assets/tilesets/capital_blight/primary_floor_blob47.png',
    blightSecondaryFloor:   './assets/tilesets/capital_blight/secondary_floor_blob47.png',
    blightLitter:           './assets/tilesets/capital_blight/litter.png',
    blightSecondaryOnLevel: './assets/tilesets/capital_blight/secondary_floor_on_level.png',
    blightCliffFloor:       './assets/tilesets/capital_blight/cliff_blob47_floor.png',
    blightCliffWall:        './assets/tilesets/capital_blight/cliff_blob47_wall.png',
    blightCliffExt:         './assets/tilesets/capital_blight/cliff_blob47_ext.png',
    blightCliffExtStep:     './assets/tilesets/capital_blight/cliff_blob47_ext_step.png',
    blightCliffShadow:      './assets/tilesets/capital_blight/cliff_blob47_shadow.png',
    blightCliffStairs:      './assets/tilesets/capital_blight/cliff_stairs.png',
    // the ruined castles that stand on the plains' great plateaus (biome CASTLE_GROUNDS: tools/art/castleRuinsTileset.py and the castle art scripts)
    castlePrimaryFloor: './assets/tilesets/castle_ruins_exterior/primary_floor_blob47.png',
    castleSecondaryFloor: './assets/tilesets/castle_ruins_exterior/secondary_floor_blob47.png',
    castleSecondaryOnLevel: './assets/tilesets/castle_ruins_exterior/secondary_floor_on_level.png',
    castleCliffFloor: './assets/tilesets/castle_ruins_exterior/cliff_blob47_floor.png',
    castleCliffWall: './assets/tilesets/castle_ruins_exterior/cliff_blob47_wall.png',
    castleCliffExt: './assets/tilesets/castle_ruins_exterior/cliff_blob47_ext.png',
    castleCliffExtStep: './assets/tilesets/castle_ruins_exterior/cliff_blob47_ext_step.png',
    castleCliffShadow: './assets/tilesets/castle_ruins_exterior/cliff_blob47_shadow.png',
    castleCliffStairs: './assets/tilesets/castle_ruins_exterior/cliff_stairs.png',
    castleCliffFront: './assets/tilesets/castle_ruins_exterior/cliff_blob47_front.png',
    castleWaterAnim: './assets/tilesets/castle_ruins_exterior/water_blob47_anim.png',
    castleWaterInterior: './assets/tilesets/castle_ruins_exterior/water_interior_anim.png',
    // the Panzerian war outposts: black basalt and iron, the castle's tile set's shapes (biome OUTPOST_GROUNDS), and their towers, gatehouse,
    // tents and banners (PixelLab; tools/art/outpostArt.py)
    outpostPrimaryFloor: './assets/tilesets/outpost_exterior/primary_floor_blob47.png',
    outpostSecondaryFloor: './assets/tilesets/outpost_exterior/secondary_floor_blob47.png',
    outpostSecondaryOnLevel: './assets/tilesets/outpost_exterior/secondary_floor_on_level.png',
    outpostCliffFloor: './assets/tilesets/outpost_exterior/cliff_blob47_floor.png',
    outpostCliffWall: './assets/tilesets/outpost_exterior/cliff_blob47_wall.png',
    outpostCliffExt: './assets/tilesets/outpost_exterior/cliff_blob47_ext.png',
    outpostCliffExtStep: './assets/tilesets/outpost_exterior/cliff_blob47_ext_step.png',
    outpostCliffShadow: './assets/tilesets/outpost_exterior/cliff_blob47_shadow.png',
    outpostCliffStairs: './assets/tilesets/outpost_exterior/cliff_stairs.png',
    outpostCliffFront: './assets/tilesets/outpost_exterior/cliff_blob47_front.png',
    objSkirmish: './assets/mapObjects/objSkirmish.png',   // the Skirmish before an outpost's gate (tools/art/skirmishSprite.py)
    objOutpostTower: './assets/mapObjects/objOutpostTower.png',
    objOutpostGatehouse: './assets/mapObjects/objOutpostGatehouse.png',
    objOutpostTent: './assets/mapObjects/objOutpostTent.png',
    objOutpostCommandTent: './assets/mapObjects/objOutpostCommandTent.png',
    objOutpostBanner: './assets/mapObjects/objOutpostBanner.png',
    objCastleTower: './assets/tilesets/castle_ruins_exterior/castle_tower_obj.png',       // (tools/art/castleObjects.py)
    objCastleKeep: './assets/tilesets/castle_ruins_exterior/castle_keep_obj.png',
    objCastleGatehouse: './assets/tilesets/castle_ruins_exterior/castle_gatehouse_obj.png',
    objCastleGatehouseInner: './assets/tilesets/castle_ruins_exterior/castle_gatehouse_inner_obj.png',


    /* desert */
    craterPrimaryFloor:     './assets/tilesets/craters/primary_floor_blob47.png',
    craterSecondaryFloor:   './assets/tilesets/craters/secondary_floor_blob47.png',
    craterSecondaryOnLevel: './assets/tilesets/craters/secondary_floor_on_level.png',
    craterCliffFloor:       './assets/tilesets/craters/cliff_blob47_floor.png',
    craterCliffWall:        './assets/tilesets/craters/cliff_blob47_wall.png',
    craterCliffExt:         './assets/tilesets/craters/cliff_blob47_ext.png',
    craterCliffExtStep:     './assets/tilesets/craters/cliff_blob47_ext_step.png',
    craterCliffStairs:      './assets/tilesets/craters/cliff_stairs.png',
    craterPoolShallow:      './assets/tilesets/craters/pool_shallow.png',
    craterPoolDeep:         './assets/tilesets/craters/pool_deep.png',
    craterWaterAnim:        './assets/tilesets/craters/water_blob47_anim.png',
    craterWaterInterior:    './assets/tilesets/craters/water_interior_anim.png',
    // the Namuh Wastes (tools/art/wastesTileset.py)
    wastesPrimaryFloor: './assets/tilesets/namuh_wastes/primary_floor_blob47.png',
    wastesSecondaryFloor: './assets/tilesets/namuh_wastes/secondary_floor_blob47.png',
    wastesSecondaryOnLevel: './assets/tilesets/namuh_wastes/secondary_floor_on_level.png',
    wastesCliffFloor: './assets/tilesets/namuh_wastes/cliff_blob47_floor.png',
    wastesCliffWall: './assets/tilesets/namuh_wastes/cliff_blob47_wall.png',
    wastesCliffExt: './assets/tilesets/namuh_wastes/cliff_blob47_ext.png',
    wastesCliffExtStep: './assets/tilesets/namuh_wastes/cliff_blob47_ext_step.png',
    wastesCliffStairs: './assets/tilesets/namuh_wastes/cliff_stairs.png',
    wastesLitter: './assets/tilesets/namuh_wastes/litter.png',
    wastesRavineWall: './assets/tilesets/namuh_wastes/ravine_wall.png',
    // the Marionette Forest (tools/art/marionetteTileset.py)
    swampPrimaryFloor: './assets/tilesets/marionette_forest/primary_floor_blob47.png',
    swampSecondaryFloor: './assets/tilesets/marionette_forest/secondary_floor_blob47.png',
    swampSecondaryOnLevel: './assets/tilesets/marionette_forest/secondary_floor_on_level.png',
    swampCliffFloor: './assets/tilesets/marionette_forest/cliff_blob47_floor.png',
    swampCliffWall: './assets/tilesets/marionette_forest/cliff_blob47_wall.png',
    swampCliffExt: './assets/tilesets/marionette_forest/cliff_blob47_ext.png',
    swampCliffExtStep: './assets/tilesets/marionette_forest/cliff_blob47_ext_step.png',
    swampCliffStairs: './assets/tilesets/marionette_forest/cliff_stairs.png',
    swampLitter: './assets/tilesets/marionette_forest/litter.png',
    swampBogShallow: './assets/tilesets/marionette_forest/bog_shallow.png',
    swampBogDeep: './assets/tilesets/marionette_forest/bog_deep.png',
    glassPrimaryFloor:      './assets/tilesets/sea_of_glass/primary_floor_blob47.png',
    glassSecondaryFloor:    './assets/tilesets/sea_of_glass/secondary_floor_blob47.png',
    glassSecondaryOnLevel:  './assets/tilesets/sea_of_glass/secondary_floor_on_level.png',
    glassCliffFloor:        './assets/tilesets/sea_of_glass/cliff_blob47_floor.png',
    glassCliffWall:         './assets/tilesets/sea_of_glass/cliff_blob47_wall.png',
    glassCliffExt:          './assets/tilesets/sea_of_glass/cliff_blob47_ext.png',
    glassCliffStairs:       './assets/tilesets/sea_of_glass/cliff_stairs.png',
    desertPrimaryFloor:     './assets/tilesets/desert/primary_floor_blob47.png',
    desertSecondaryFloor:   './assets/tilesets/desert/secondary_floor_blob47.png',
    desertSecondaryOnLevel: './assets/tilesets/desert/secondary_floor_on_level.png',
    desertCliffFloor:       './assets/tilesets/desert/cliff_blob47_floor.png',
    desertCliffWall:        './assets/tilesets/desert/cliff_blob47_wall.png',
    desertCliffExt:         './assets/tilesets/desert/cliff_blob47_ext.png',
    desertCliffExtStep: './assets/tilesets/desert/cliff_blob47_ext_step.png',
    desertCliffShadow:      './assets/tilesets/desert/cliff_blob47_shadow.png',
    desertWaterAnim:        './assets/tilesets/desert/water_blob47_anim.png',
    desertWaterInterior:    './assets/tilesets/desert/water_interior_anim.png',
    desertCliffStairs: './assets/tilesets/desert/cliff_stairs.png',   // after desertCliffShadow

    /* snow mountains */
    snowyMountainsPrimaryFloor:     './assets/tilesets/snowy_mountains/primary_floor_blob47.png',
    snowyMountainsSecondaryFloor:   './assets/tilesets/snowy_mountains/secondary_floor_blob47.png',
    snowyMountainsSecondaryOnLevel: './assets/tilesets/snowy_mountains/secondary_floor_on_level.png',
    snowyMountainsCliffFloor:       './assets/tilesets/snowy_mountains/cliff_blob47_floor.png',
    snowyMountainsCliffWall:        './assets/tilesets/snowy_mountains/cliff_blob47_wall.png',
    snowyMountainsCliffExt:         './assets/tilesets/snowy_mountains/cliff_blob47_ext.png',
    snowyMountainsCliffExtStep: './assets/tilesets/snowy_mountains/cliff_blob47_ext_step.png',
    snowyMountainsCliffShadow:      './assets/tilesets/snowy_mountains/cliff_blob47_shadow.png',
    snowyMountainsWaterAnim:        './assets/tilesets/snowy_mountains/water_blob47_anim.png',
    snowyMountainsWaterInterior:    './assets/tilesets/snowy_mountains/water_interior_anim.png',
    snowyMountainsCliffStairs:      './assets/tilesets/snowy_mountains/cliff_stairs.png',   // after snowyMountainsCliffShadow

    /* house interior (no water: LAYER_0 is void) */
    mansionPrimaryFloor: './assets/tilesets/mansion_interior/primary_floor_blob47.png',
    mansionSecondaryFloor: './assets/tilesets/mansion_interior/secondary_floor_blob47.png',
    mansionSecondaryOnLevel: './assets/tilesets/mansion_interior/secondary_floor_on_level.png',
    mansionCliffFloor: './assets/tilesets/mansion_interior/cliff_blob47_floor.png',
    mansionCliffWall: './assets/tilesets/mansion_interior/cliff_blob47_wall.png',
    mansionCliffExt: './assets/tilesets/mansion_interior/cliff_blob47_ext.png',
    mansionCliffShadow: './assets/tilesets/mansion_interior/cliff_blob47_shadow.png',
    houseInteriorPrimaryFloor:'./assets/tilesets/house_interior/primary_floor_blob47.png',
    houseInteriorSecondaryFloor:'./assets/tilesets/house_interior/secondary_floor_blob47.png',
    houseInteriorSecondaryOnLevel:'./assets/tilesets/house_interior/secondary_floor_on_level.png',
    houseInteriorCliffFloor:'./assets/tilesets/house_interior/cliff_blob47_floor.png',
    houseInteriorCliffWall: './assets/tilesets/house_interior/cliff_blob47_wall.png',
    houseInteriorCliffExt:  './assets/tilesets/house_interior/cliff_blob47_ext.png',
    houseInteriorCliffShadow:'./assets/tilesets/house_interior/cliff_blob47_shadow.png',
    // inside a desert fort's tents: canvas on a straw mat (tools/art/tentInterior.py)
    tentInteriorPrimaryFloor: './assets/tilesets/tent_interior/primary_floor_blob47.png',
    tentInteriorSecondaryFloor: './assets/tilesets/tent_interior/secondary_floor_blob47.png',
    tentInteriorSecondaryOnLevel: './assets/tilesets/tent_interior/secondary_floor_on_level.png',
    tentInteriorCliffFloor: './assets/tilesets/tent_interior/cliff_blob47_floor.png',
    tentInteriorCliffWall: './assets/tilesets/tent_interior/cliff_blob47_wall.png',
    tentInteriorCliffExt: './assets/tilesets/tent_interior/cliff_blob47_ext.png',
    tentInteriorCliffShadow: './assets/tilesets/tent_interior/cliff_blob47_shadow.png',
    // inside the Panzerian outposts' tents: the same canvas, on snow (tools/art/tentInterior.py)
    tentInteriorMarshPrimaryFloor: './assets/tilesets/tent_interior_marsh/primary_floor_blob47.png',   // the hooded man's tent by Vicus Paludis
    tentInteriorMarshSecondaryFloor: './assets/tilesets/tent_interior_marsh/secondary_floor_blob47.png',
    tentInteriorMarshSecondaryOnLevel: './assets/tilesets/tent_interior_marsh/secondary_floor_on_level.png',
    tentInteriorSnowPrimaryFloor: './assets/tilesets/tent_interior_snow/primary_floor_blob47.png',
    tentInteriorSnowSecondaryFloor: './assets/tilesets/tent_interior_snow/secondary_floor_blob47.png',
    tentInteriorSnowSecondaryOnLevel: './assets/tilesets/tent_interior_snow/secondary_floor_on_level.png',
    tentInteriorSnowCliffFloor: './assets/tilesets/tent_interior_snow/cliff_blob47_floor.png',
    tentInteriorSnowCliffWall: './assets/tilesets/tent_interior_snow/cliff_blob47_wall.png',
    tentInteriorSnowCliffExt: './assets/tilesets/tent_interior_snow/cliff_blob47_ext.png',
    tentInteriorSnowCliffShadow: './assets/tilesets/tent_interior_snow/cliff_blob47_shadow.png',

    /* cave interior (no water: LAYER_0 is void) */
    caveInteriorPrimaryFloor:     './assets/tilesets/cave_interior/primary_floor_blob47.png',
    caveInteriorSecondaryFloor:   './assets/tilesets/cave_interior/secondary_floor_blob47.png',
    caveInteriorSecondaryOnLevel: './assets/tilesets/cave_interior/secondary_floor_on_level.png',
    caveInteriorCliffFloor:       './assets/tilesets/cave_interior/cliff_blob47_floor.png',
    caveInteriorCliffWall:        './assets/tilesets/cave_interior/cliff_blob47_wall.png',
    caveInteriorCliffExt:         './assets/tilesets/cave_interior/cliff_blob47_ext.png',
    caveInteriorCliffExtStep: './assets/tilesets/cave_interior/cliff_blob47_ext_step.png',
    caveInteriorCliffShadow:      './assets/tilesets/cave_interior/cliff_blob47_shadow.png',
    caveInteriorCliffStairs:      './assets/tilesets/cave_interior/cliff_stairs.png',   // after caveInteriorCliffShadow
    // the catacombs under the mysterious altar: the cave's tiles made into crypt stone (bricked walls, flagstones, bones, grave soil), darker
    iceCavePrimaryFloor:     './assets/tilesets/ice_cave_interior/primary_floor_blob47.png',
    iceCaveSecondaryFloor:   './assets/tilesets/ice_cave_interior/secondary_floor_blob47.png',
    iceCaveSecondaryOnLevel: './assets/tilesets/ice_cave_interior/secondary_floor_on_level.png',
    iceCaveCliffFloor:       './assets/tilesets/ice_cave_interior/cliff_blob47_floor.png',
    iceCaveCliffWall:        './assets/tilesets/ice_cave_interior/cliff_blob47_wall.png',
    iceCaveCliffExt:         './assets/tilesets/ice_cave_interior/cliff_blob47_ext.png',
    iceCaveCliffExtStep: './assets/tilesets/ice_cave_interior/cliff_blob47_ext_step.png',
    iceCaveCliffStairs:      './assets/tilesets/ice_cave_interior/cliff_stairs.png',
    desertCavePrimaryFloor:     './assets/tilesets/desert_cave_interior/primary_floor_blob47.png',
    desertCaveSecondaryFloor:   './assets/tilesets/desert_cave_interior/secondary_floor_blob47.png',
    desertCaveSecondaryOnLevel: './assets/tilesets/desert_cave_interior/secondary_floor_on_level.png',
    desertCaveCliffFloor:       './assets/tilesets/desert_cave_interior/cliff_blob47_floor.png',
    desertCaveCliffWall:        './assets/tilesets/desert_cave_interior/cliff_blob47_wall.png',
    desertCaveCliffExt:         './assets/tilesets/desert_cave_interior/cliff_blob47_ext.png',
    desertCaveCliffExtStep: './assets/tilesets/desert_cave_interior/cliff_blob47_ext_step.png',
    desertCaveCliffStairs:      './assets/tilesets/desert_cave_interior/cliff_stairs.png',
    sandCastlePrimaryFloor: './assets/tilesets/sand_castle_interior/primary_floor_blob47.png',
    sandCastleSecondaryFloor: './assets/tilesets/sand_castle_interior/secondary_floor_blob47.png',
    sandCastleSecondaryOnLevel: './assets/tilesets/sand_castle_interior/secondary_floor_on_level.png',
    sandCastleCliffFloor: './assets/tilesets/sand_castle_interior/cliff_blob47_floor.png',
    sandCastleCliffWall: './assets/tilesets/sand_castle_interior/cliff_blob47_wall.png',
    sandCastleCliffExt: './assets/tilesets/sand_castle_interior/cliff_blob47_ext.png',
    sandCastleCliffStairs: './assets/tilesets/sand_castle_interior/cliff_stairs.png',
    sandCastleCliffVoid: './assets/tilesets/sand_castle_interior/cliff_blob47_void.png',   // the void on its walls' tops, cut to their rims
    catacombsPrimaryFloor:     './assets/tilesets/catacombs_interior/primary_floor_blob47.png',
    catacombsSecondaryFloor:   './assets/tilesets/catacombs_interior/secondary_floor_blob47.png',
    catacombsSecondaryOnLevel: './assets/tilesets/catacombs_interior/secondary_floor_on_level.png',
    catacombsCliffFloor:       './assets/tilesets/catacombs_interior/cliff_blob47_floor.png',
    catacombsCliffWall:        './assets/tilesets/catacombs_interior/cliff_blob47_wall.png',
    catacombsCliffExt:         './assets/tilesets/catacombs_interior/cliff_blob47_ext.png',
    catacombsCliffShadow:      './assets/tilesets/catacombs_interior/cliff_blob47_shadow.png',
    catacombsCliffStairs:      './assets/tilesets/catacombs_interior/cliff_stairs.png',
    // the Panzerian halls (tools/art/panzerianHalls.py): basalt, ash, and the lava as the pack's water
    hallsPrimaryFloor:   './assets/tilesets/panzerian_halls/primary_floor_blob47.png',
    hallsSecondaryFloor: './assets/tilesets/panzerian_halls/secondary_floor_blob47.png',
    hallsSecondaryOnLevel: './assets/tilesets/panzerian_halls/secondary_floor_on_level.png',
    hallsCliffFloor:     './assets/tilesets/panzerian_halls/cliff_blob47_floor.png',
    hallsCliffWall:      './assets/tilesets/panzerian_halls/cliff_blob47_wall.png',
    hallsCliffExt:       './assets/tilesets/panzerian_halls/cliff_blob47_ext.png',
    hallsCliffStairs:    './assets/tilesets/panzerian_halls/cliff_stairs.png',
    hallsCliffVoid:      './assets/tilesets/panzerian_halls/cliff_blob47_void.png',
    hallsLavaAnim:       './assets/tilesets/panzerian_halls/water_blob47_anim.png',
    hallsLavaInterior:   './assets/tilesets/panzerian_halls/water_interior_anim.png',
    hallsLavaField:      './assets/tilesets/panzerian_halls/lava_field_anim.png',
    hallsLavaRim:        './assets/tilesets/panzerian_halls/water_blob47_rim.png',

    /* map objects: one image per object (the `sheet` of each MAP_OBJECTS_DEFINITIONS entry). Delete the line of any object whose PNG does not exist yet;
       that object then keeps drawing from the plains / desert sheet above. */
    objGrassCoverage1: './assets/mapObjects/objGrassCoverage1.png',
    objGrassCoverage2: './assets/mapObjects/objGrassCoverage2.png',
    objGrassCoverage3: './assets/mapObjects/objGrassCoverage3.png',
    objBlightGrass1: './assets/mapObjects/objBlightGrass1.png',   // the grass tufts, withered (tools/art/blightTileset.py)
    objBlightGrass2: './assets/mapObjects/objBlightGrass2.png',
    objBlightGrass3: './assets/mapObjects/objBlightGrass3.png',
    objTulipsOrange: './assets/mapObjects/objTulipsOrange.png',
    objTulipsWhite: './assets/mapObjects/objTulipsWhite.png',
    objTulipsRed: './assets/mapObjects/objTulipsRed.png',
    objSmallRocks1: './assets/mapObjects/objSmallRocks1.png',
    objSmallRocks1Desert: './assets/mapObjects/objSmallRocks1Desert.png',
    objSmallRocks1Snow: './assets/mapObjects/objSmallRocks1Snow.png',
    objSmallRocks2: './assets/mapObjects/objSmallRocks2.png',
    objSmallRocks2Desert: './assets/mapObjects/objSmallRocks2Desert.png',
    objSmallRocks2Snow: './assets/mapObjects/objSmallRocks2Snow.png',
    objSmallRocks3: './assets/mapObjects/objSmallRocks3.png',
    objSmallRocks3Desert: './assets/mapObjects/objSmallRocks3Desert.png',
    objSmallRocks3Snow: './assets/mapObjects/objSmallRocks3Snow.png',
    objStick: './assets/mapObjects/objStick.png',
    objAftermath: './assets/mapObjects/objAftermath.png',
    objRuinedCarriage: './assets/mapObjects/objRuinedCarriage.png',               // the ruined carriage on the plains (2 x 3 tiles, seen from above): story/encounters/ruinedCarriage.js
    objRuinedCarriageLooted: './assets/mapObjects/objRuinedCarriageLooted.png',   // ... once its strongbox and coins are gone
    objFallenSoldier1: './assets/mapObjects/fallen_soldiers/objFallenSoldier1.png',   // the battlefield's dead (BATTLEFIELD in structures.js): 1-8 slumped, 9-15 lying
    objFallenSoldier2: './assets/mapObjects/fallen_soldiers/objFallenSoldier2.png',
    objFallenSoldier3: './assets/mapObjects/fallen_soldiers/objFallenSoldier3.png',
    objFallenSoldier4: './assets/mapObjects/fallen_soldiers/objFallenSoldier4.png',
    objFallenSoldier5: './assets/mapObjects/fallen_soldiers/objFallenSoldier5.png',
    objFallenSoldier6: './assets/mapObjects/fallen_soldiers/objFallenSoldier6.png',
    objFallenSoldier7: './assets/mapObjects/fallen_soldiers/objFallenSoldier7.png',
    objFallenSoldier8: './assets/mapObjects/fallen_soldiers/objFallenSoldier8.png',
    objFallenSoldier9: './assets/mapObjects/fallen_soldiers/objFallenSoldier9.png',
    objFallenSoldier10: './assets/mapObjects/fallen_soldiers/objFallenSoldier10.png',
    objFallenSoldier11: './assets/mapObjects/fallen_soldiers/objFallenSoldier11.png',
    objFallenSoldier12: './assets/mapObjects/fallen_soldiers/objFallenSoldier12.png',
    objFallenSoldier13: './assets/mapObjects/fallen_soldiers/objFallenSoldier13.png',
    objFallenSoldier14: './assets/mapObjects/fallen_soldiers/objFallenSoldier14.png',
    objFallenSoldier15: './assets/mapObjects/fallen_soldiers/objFallenSoldier15.png',
    objSandDune1: './assets/mapObjects/objSandDune1.png',
    objSandDune2: './assets/mapObjects/objSandDune2.png',
    objSandDune3: './assets/mapObjects/objSandDune3.png',
    objDesertSkull: './assets/mapObjects/objDesertSkull.png',
    objBonePile: './assets/mapObjects/objBonePile.png',
    objAbandonedHouse1: './assets/mapObjects/objAbandonedHouse1.png',
    objAbandonedStoneHouse: './assets/mapObjects/objAbandonedStoneHouse.png',
    objStoneWorkshop: './assets/mapObjects/objStoneWorkshop.png',   // the stone house as the workshop: lit windows, a smouldering chimney
    objCraftingHouse: './assets/mapObjects/objCraftingHouse.png',
    objMeadHall: './assets/mapObjects/objMeadHall.png',   // a Panzerian village's mead hall, and what stands in it (mapObjectDefinitions.js MEAD_*)
    objMeadHallDoor: './assets/mapObjects/objMeadHallDoor.png',
    objMeadTable: './assets/mapObjects/objMeadTable.png',
    objMeadBench1: './assets/mapObjects/objMeadBench1.png',
    objMeadBench2: './assets/mapObjects/objMeadBench2.png',
    objHighSeat: './assets/mapObjects/objHighSeat.png',
    objMeadHearth: './assets/mapObjects/objMeadHearth.png',
    objMeadHearthLit: './assets/mapObjects/objMeadHearthLit.png',
    objStable: './assets/mapObjects/objStable.png',   // the village stable (structures.js ABANDONED_STABLE)
    objAbandonedSmithy: './assets/mapObjects/objAbandonedSmithy.png',
    objCastleTownhouse: './assets/mapObjects/objCastleTownhouse.png',   // a house of the castle's town, in the keep's stone (tools/art/castleTownhouse.py)
    objCastleTownhouseLeft: './assets/mapObjects/objCastleTownhouseLeft.png',     // its side views (tools/art/castleTownhouseSide.py)
    objCastleTownhouseRight: './assets/mapObjects/objCastleTownhouseRight.png',
    // the castle town's other houses, every one a sealed side view (tools/art/castleTownVariants.py)
    objCastleHouseNarrow: './assets/mapObjects/objCastleHouseNarrow.png',
    objCastleHouseHall: './assets/mapObjects/objCastleHouseHall.png',
    objCastleHouseTall: './assets/mapObjects/objCastleHouseTall.png',
    objCastleHouseTower: './assets/mapObjects/objCastleHouseTower.png',
    objCastleHouseRow: './assets/mapObjects/objCastleHouseRow.png',
    objCastleHouseRuin: './assets/mapObjects/objCastleHouseRuin.png',
    objCastleDoor: './assets/mapObjects/objCastleDoor.png',             // the town house's iron door (tools/art/castleDoor.py)
    objPaludisMansion: './assets/mapObjects/objPaludisMansion.png',         // Darius's mansion in Vicus Paludis and its door, opening (tools/art/mansion.py)
    objPaludisMansionDoor: './assets/mapObjects/objPaludisMansionDoor.png',
    objKingsThrone: './assets/mapObjects/objKingsThrone.png',                   // his hall: the king's empty throne, his ledger, the things of a royal house gone to ruin (tools/art/mansionProps.py, mansionInterior.py)
    objDariusLedger: './assets/mapObjects/objDariusLedger.png',
    objPaludisSteps: './assets/mapObjects/objPaludisSteps.png',             // the steps up at either end of the cellar beneath its square (tools/art/paludisProps.py)
    objPaludisCellar: './assets/mapObjects/objPaludisCellar.png',           // Vicus Paludis: the way down to the mansion's cellar, the table with a letter (tools/art/paludisProps.py)
    objPaludisTableLetter: './assets/mapObjects/objPaludisTableLetter.png',
    objRugRoyal: './assets/mapObjects/objRugRoyal.png',
    objBrokenFloor: './assets/mapObjects/objBrokenFloor.png',
    objRoyalArmor: './assets/mapObjects/objRoyalArmor.png',
    objMansionRubble: './assets/mapObjects/objMansionRubble.png',
    objTableBroken: './assets/mapObjects/objTableBroken.png',
    objCandelabraCold: './assets/mapObjects/objCandelabraCold.png',
    objFireplaceDead: './assets/mapObjects/objFireplaceDead.png',
    objRoyalBanner: './assets/mapObjects/objRoyalBanner.png',
    objRoyalPainting: './assets/mapObjects/objRoyalPainting.png',
    objCastleKeepDoor: './assets/mapObjects/objCastleKeepDoor.png',     // the keep's great door, opening (tools/art/castleKeepDoor.py)
    objCastleArmory: './assets/mapObjects/objCastleArmory.png',       // every castle's armory (tools/art/castleTownVariants.py, ARMORY)
    // the castle town's market (tools/art/castleMarket.py)
    objMarketStall1: './assets/mapObjects/objMarketStall1.png',
    objMarketStall2: './assets/mapObjects/objMarketStall2.png',
    objMarketStall3: './assets/mapObjects/objMarketStall3.png',
    objWheelbarrow1: './assets/mapObjects/objWheelbarrow1.png',
    objWheelbarrow2: './assets/mapObjects/objWheelbarrow2.png',
    objWheelbarrow3: './assets/mapObjects/objWheelbarrow3.png',
    objMarketStallBack: './assets/mapObjects/objMarketStallBack.png',
    objMarketStallSideE: './assets/mapObjects/objMarketStallSideE.png',
    objMarketStallSideW: './assets/mapObjects/objMarketStallSideW.png',
    objMarketWell: './assets/mapObjects/objMarketWell.png',
    objAbandonedHouse1Left: './assets/mapObjects/objAbandonedHouse1Left.png',
    objAbandonedHouse1Right: './assets/mapObjects/objAbandonedHouse1Right.png',
    objAbandonedStoneHouseLeft: './assets/mapObjects/objAbandonedStoneHouseLeft.png',
    objAbandonedStoneHouseRight: './assets/mapObjects/objAbandonedStoneHouseRight.png',
    objAbandonedSmithyLeft: './assets/mapObjects/objAbandonedSmithyLeft.png',
    objAbandonedSmithyRight: './assets/mapObjects/objAbandonedSmithyRight.png',
    objCraftingHouseLeft: './assets/mapObjects/objCraftingHouseLeft.png',
    objCraftingHouseRight: './assets/mapObjects/objCraftingHouseRight.png',
    objWoodenFence: './assets/mapObjects/objWoodenFence.png',                 // 32 frames: the post joined to each neighbouring fence (shared/world/fenceConnections.js)
    objWoodenFenceFallen: './assets/mapObjects/objWoodenFenceFallen.png',
    // the Craters (tools/art/craterTileset.py)
    objMeteoriteRock1: './assets/mapObjects/objMeteoriteRock1.png',
    objMeteoriteRock2: './assets/mapObjects/objMeteoriteRock2.png',
    objCraterBoulder1: './assets/mapObjects/objCraterBoulder1.png',
    objCraterBoulder2: './assets/mapObjects/objCraterBoulder2.png',
    objCraterCrag1: './assets/mapObjects/objCraterCrag1.png',
    objCraterCrag2: './assets/mapObjects/objCraterCrag2.png',
    objCraterCrag3: './assets/mapObjects/objCraterCrag3.png',
    objCraterCrag4: './assets/mapObjects/objCraterCrag4.png',
    objCaveEntranceCrater: './assets/mapObjects/objCaveEntranceCrater.png',
    objSmallRocks1Crater: './assets/mapObjects/objSmallRocks1Crater.png',
    objSmallRocks2Crater: './assets/mapObjects/objSmallRocks2Crater.png',
    objSmallRocks3Crater: './assets/mapObjects/objSmallRocks3Crater.png',
    objCaveEntranceCraterTall: './assets/mapObjects/objCaveEntranceCraterTall.png',
    // the Marionette Forest (tools/art/marionetteTileset.py)
    objSwampBoulder1: './assets/mapObjects/objSwampBoulder1.png',
    objSwampBoulder2: './assets/mapObjects/objSwampBoulder2.png',
    objSmallRocks1Swamp: './assets/mapObjects/objSmallRocks1Swamp.png',
    objSmallRocks2Swamp: './assets/mapObjects/objSmallRocks2Swamp.png',
    objSmallRocks3Swamp: './assets/mapObjects/objSmallRocks3Swamp.png',
    objSwampReeds1: './assets/mapObjects/objSwampReeds1.png',
    objSwampReeds2: './assets/mapObjects/objSwampReeds2.png',
    objSwampReeds3: './assets/mapObjects/objSwampReeds3.png',
    objMarionette_1: './assets/mapObjects/objMarionette_1.png',
    objMarionette_2: './assets/mapObjects/objMarionette_2.png',
    objMarionette_3: './assets/mapObjects/objMarionette_3.png',
    objMarionette_4: './assets/mapObjects/objMarionette_4.png',
    objMarionette_5: './assets/mapObjects/objMarionette_5.png',
    objMarionette_6: './assets/mapObjects/objMarionette_6.png',
    objMarionette_7: './assets/mapObjects/objMarionette_7.png',
    objMarionette_8: './assets/mapObjects/objMarionette_8.png',
    objMarionette_9: './assets/mapObjects/objMarionette_9.png',
    objMarionetteAwake_1: './assets/mapObjects/objMarionetteAwake_1.png',
    objMarionetteAwake_2: './assets/mapObjects/objMarionetteAwake_2.png',
    objMarionetteAwake_3: './assets/mapObjects/objMarionetteAwake_3.png',
    objMarionetteQuiet_1: './assets/mapObjects/objMarionetteQuiet_1.png',
    objMarionetteQuiet_2: './assets/mapObjects/objMarionetteQuiet_2.png',
    objMarionetteQuiet_3: './assets/mapObjects/objMarionetteQuiet_3.png',
    objMarionetteCut_1: './assets/mapObjects/objMarionetteCut_1.png',
    objMarionetteCut_2: './assets/mapObjects/objMarionetteCut_2.png',
    objMarionetteCut_3: './assets/mapObjects/objMarionetteCut_3.png',
    objWastesBoulder1: './assets/mapObjects/objWastesBoulder1.png',
    objWastesBoulder2: './assets/mapObjects/objWastesBoulder2.png',
    objSmallRocks1Wastes: './assets/mapObjects/objSmallRocks1Wastes.png',
    objSmallRocks2Wastes: './assets/mapObjects/objSmallRocks2Wastes.png',
    objSmallRocks3Wastes: './assets/mapObjects/objSmallRocks3Wastes.png',
    // the Glass Glacier (tools/art/glassTileset.py)
    objGlassSpikes1: './assets/mapObjects/objGlassSpikes1.png', objGlassSpikes2: './assets/mapObjects/objGlassSpikes2.png',
    objFulgurite1: './assets/mapObjects/objFulgurite1.png', objFulgurite2: './assets/mapObjects/objFulgurite2.png',
    objGlassShards1: './assets/mapObjects/objGlassShards1.png', objGlassShards2: './assets/mapObjects/objGlassShards2.png', objGlassShards3: './assets/mapObjects/objGlassShards3.png',
    objScorchedBoulder1: './assets/mapObjects/objScorchedBoulder1.png', objScorchedBoulder2: './assets/mapObjects/objScorchedBoulder2.png',
    objGlassCrag1: './assets/mapObjects/objGlassCrag1.png', objGlassCrag2: './assets/mapObjects/objGlassCrag2.png', objGlassCrag3: './assets/mapObjects/objGlassCrag3.png',
    objGlassCrag4: './assets/mapObjects/objGlassCrag4.png', objGlassCragCave: './assets/mapObjects/objGlassCragCave.png', objGlassCragMouth: './assets/mapObjects/objGlassCragMouth.png',
    objBonesInGlass: './assets/mapObjects/objBonesInGlass.png', objCaveEntranceGlass: './assets/mapObjects/objCaveEntranceGlass.png',
    objBoulder1: './assets/mapObjects/objBoulder1.png',
    objBoulder2: './assets/mapObjects/objBoulder2.png',
    objSnowyBoulder1: './assets/mapObjects/objSnowyBoulder1.png',
    objSnowyBoulder2: './assets/mapObjects/objSnowyBoulder2.png',
    objCoalDeposit: './assets/mapObjects/objCoalDeposit.png',
    objIronOreDeposit: './assets/mapObjects/objIronOreDeposit.png',
    objIronOreDepositSnow: './assets/mapObjects/objIronOreDepositSnow.png',
    objCopperOreDeposit: './assets/mapObjects/objCopperOreDeposit.png',
    objTinOreDeposit: './assets/mapObjects/objTinOreDeposit.png',
    objSaltDeposit: './assets/mapObjects/objSaltDeposit.png',
    objAnimalTracks: './assets/mapObjects/objAnimalTracks.png',
    objSandTracks: './assets/mapObjects/objSandTracks.png',   // 4 cells: boot prints walking up, right, down, left (tools/art/codeyCape.py)
    objNightmareTracks: './assets/mapObjects/objNightmareTracks.png',   // 4 cells: the Poacher's Nightmare's prints, going up, right, down, left (tools/art/headhunter.py)
    objTrophyRack: './assets/mapObjects/objTrophyRack.png', objNightmareNest: './assets/mapObjects/objNightmareNest.png',
    objCaveEntranceForestTall: './assets/mapObjects/objCaveEntranceForestTall.png',
    // what grows in the overgrown cave
    objGlowshroomS1: './assets/mapObjects/objGlowshroomS1.png', objGlowshroomS2: './assets/mapObjects/objGlowshroomS2.png', objGlowshroomS3: './assets/mapObjects/objGlowshroomS3.png', objGlowshroomM1: './assets/mapObjects/objGlowshroomM1.png', objGlowshroomM2: './assets/mapObjects/objGlowshroomM2.png', objGlowshroomM3: './assets/mapObjects/objGlowshroomM3.png',
    objCaveVines1: './assets/mapObjects/objCaveVines1.png', objCaveVines2: './assets/mapObjects/objCaveVines2.png', objCaveVines3: './assets/mapObjects/objCaveVines3.png', objCaveVines4: './assets/mapObjects/objCaveVines4.png', objCaveVinesW1: './assets/mapObjects/objCaveVinesW1.png', objCaveVinesW2: './assets/mapObjects/objCaveVinesW2.png', objCaveVinesW3: './assets/mapObjects/objCaveVinesW3.png', objCaveVinesW4: './assets/mapObjects/objCaveVinesW4.png',
    objIvyPatch1: './assets/mapObjects/objIvyPatch1.png', objIvyPatch2: './assets/mapObjects/objIvyPatch2.png', objIvyPatch3: './assets/mapObjects/objIvyPatch3.png', objIvyPatch4: './assets/mapObjects/objIvyPatch4.png', objCavePlant1: './assets/mapObjects/objCavePlant1.png', objCavePlant2: './assets/mapObjects/objCavePlant2.png', objCavePlant3: './assets/mapObjects/objCavePlant3.png', objCavePlant4: './assets/mapObjects/objCavePlant4.png',
    objLilyPads1: './assets/mapObjects/objLilyPads1.png', objLilyPads2: './assets/mapObjects/objLilyPads2.png', objLilyPads3: './assets/mapObjects/objLilyPads3.png', objLilyPads4: './assets/mapObjects/objLilyPads4.png', objCaveBlooms1: './assets/mapObjects/objCaveBlooms1.png', objCaveBlooms2: './assets/mapObjects/objCaveBlooms2.png', objCaveBlooms3: './assets/mapObjects/objCaveBlooms3.png', objMossyLog1: './assets/mapObjects/objMossyLog1.png', objMossyLog2: './assets/mapObjects/objMossyLog2.png', objCaveWaterfall: './assets/mapObjects/objCaveWaterfall.png',
    objCaveRoots1: './assets/mapObjects/objCaveRoots1.png', objCaveRoots2: './assets/mapObjects/objCaveRoots2.png', objCaveRoots3: './assets/mapObjects/objCaveRoots3.png',
    objCaveFern1: './assets/mapObjects/objCaveFern1.png', objCaveFern2: './assets/mapObjects/objCaveFern2.png', objCaveFern3: './assets/mapObjects/objCaveFern3.png',
    objCodeyCapeScrap: './assets/mapObjects/objCodeyCapeScrap.png',
    iconMagicTonics: './assets/icons/magic_tonics.png',   // the shopkeeper's Crate of Magic Tonics (one 64 px cell)
    iconNightmareHead: './assets/icons/nightmare_head.png',   // the Nightmare's Skull (one 64 px cell)
    iconKillOrders: './assets/icons/kill_orders.png',   // the Bloodied Orders (one 64 px cell)
    iconCodeyCape: './assets/icons/codey_cape.png',   // the Torn Black Cloth item (one 64 px cell)
    objWoodenChest: './assets/mapObjects/objWoodenChest.png',
    objIronChest: './assets/mapObjects/objIronChest.png',
    objWoodenChestOpen: './assets/mapObjects/objWoodenChestOpen.png',
    objIronChestOpen: './assets/mapObjects/objIronChestOpen.png',
    objCampfireOut: './assets/mapObjects/objCampfireOut.png',
    // Panzeria: its villages' houses, the townsfolk frozen in them, and what stands in the three frozen towns (tools/art/frozenTowns.py)
    objAbandonedHouse1LeftSnow: './assets/mapObjects/objAbandonedHouse1LeftSnow.png',
    objAbandonedHouse1RightSnow: './assets/mapObjects/objAbandonedHouse1RightSnow.png',
    objAbandonedHouse1Snow: './assets/mapObjects/objAbandonedHouse1Snow.png',
    objAbandonedSmithyLeftSnow: './assets/mapObjects/objAbandonedSmithyLeftSnow.png',
    objAbandonedSmithyRightSnow: './assets/mapObjects/objAbandonedSmithyRightSnow.png',
    objAbandonedSmithySnow: './assets/mapObjects/objAbandonedSmithySnow.png',
    objAbandonedStoneHouseLeftSnow: './assets/mapObjects/objAbandonedStoneHouseLeftSnow.png',
    objAbandonedStoneHouseRightSnow: './assets/mapObjects/objAbandonedStoneHouseRightSnow.png',
    objAbandonedStoneHouseSnow: './assets/mapObjects/objAbandonedStoneHouseSnow.png',
    objBlacksmithDoorSnow: './assets/mapObjects/objBlacksmithDoorSnow.png',
    objBurntHouse1: './assets/mapObjects/objBurntHouse1.png',
    objBurntHouse1Left: './assets/mapObjects/objBurntHouse1Left.png',
    objBurntHouse1Right: './assets/mapObjects/objBurntHouse1Right.png',
    objBurntStoneHouse: './assets/mapObjects/objBurntStoneHouse.png',
    objBurntStoneHouseLeft: './assets/mapObjects/objBurntStoneHouseLeft.png',
    objBurntStoneHouseRight: './assets/mapObjects/objBurntStoneHouseRight.png',
    objCarvedBlock: './assets/mapObjects/objCarvedBlock.png',
    objCraftingHouseLeftSnow: './assets/mapObjects/objCraftingHouseLeftSnow.png',
    objCraftingHouseRightSnow: './assets/mapObjects/objCraftingHouseRightSnow.png',
    objCraftingHouseSnow: './assets/mapObjects/objCraftingHouseSnow.png',
    objFestivalPole: './assets/mapObjects/objFestivalPole.png',
    objFirewoodStack: './assets/mapObjects/objFirewoodStack.png',
    objFrozenBucket1: './assets/mapObjects/objFrozenBucket1.png',
    objFrozenBucket2: './assets/mapObjects/objFrozenBucket2.png',
    objFrozenChop1: './assets/mapObjects/objFrozenChop1.png',
    objFrozenChop2: './assets/mapObjects/objFrozenChop2.png',
    objFrozenCloak: './assets/mapObjects/objFrozenCloak.png',
    objFrozenDance1: './assets/mapObjects/objFrozenDance1.png',
    objFrozenDance2: './assets/mapObjects/objFrozenDance2.png',
    objFrozenFeast: './assets/mapObjects/objFrozenFeast.png',
    objFrozenFiddle: './assets/mapObjects/objFrozenFiddle.png',
    objFrozenHands1: './assets/mapObjects/objFrozenHands1.png',
    objFrozenHands2: './assets/mapObjects/objFrozenHands2.png',
    objFrozenShovel1: './assets/mapObjects/objFrozenShovel1.png',
    objFrozenShovel2: './assets/mapObjects/objFrozenShovel2.png',
    objFrozenSit1: './assets/mapObjects/objFrozenSit1.png',
    objFrozenSit2: './assets/mapObjects/objFrozenSit2.png',
    objFrozenSlump1: './assets/mapObjects/objFrozenSlump1.png',
    objFrozenSlump2: './assets/mapObjects/objFrozenSlump2.png',
    objFrozenSmith: './assets/mapObjects/objFrozenSmith.png',
    objFrozenSweep1: './assets/mapObjects/objFrozenSweep1.png',
    objFrozenSweep2: './assets/mapObjects/objFrozenSweep2.png',
    objFrozenToast1: './assets/mapObjects/objFrozenToast1.png',
    objFrozenToast2: './assets/mapObjects/objFrozenToast2.png',
    objHouseDoorWoodenSnow: './assets/mapObjects/objHouseDoorWoodenSnow.png',
    objNoticeBoardSnow: './assets/mapObjects/objNoticeBoardSnow.png',
    objStableSnow: './assets/mapObjects/objStableSnow.png',
    objGraveDug: './assets/mapObjects/objGraveDug.png',
    objScarecrowPost: './assets/mapObjects/objScarecrowPost.png',
    objPineTree: './assets/mapObjects/objPineTree.png',
    objPineTreeSnow: './assets/mapObjects/objPineTreeSnow.png',
    objOakTree1: './assets/mapObjects/objOakTree1.png',
    objDeadTree: './assets/mapObjects/objDeadTree.png',     // a dead, leafless tree
    objTreeStump: './assets/mapObjects/objTreeStump.png',
    objTreeStumpSnow: './assets/mapObjects/objTreeStumpSnow.png',
    // the trees drawn to the heroes' scale (shared/world/treeArt.js)
    p17OakTree1: './assets/mapObjects/plains17/objOakTree1.png',
    p17OakTree1_2: './assets/mapObjects/plains17/objOakTree1_2.png',
    p17OakTree1_3: './assets/mapObjects/plains17/objOakTree1_3.png',
    p17PineTree: './assets/mapObjects/plains17/objPineTree.png',
    p17PineTree_2: './assets/mapObjects/plains17/objPineTree_2.png',
    p17PineTree_3: './assets/mapObjects/plains17/objPineTree_3.png',
    p17DeadTree: './assets/mapObjects/plains17/objDeadTree.png',
    p17DeadTree_2: './assets/mapObjects/plains17/objDeadTree_2.png',
    p17DeadTree_3: './assets/mapObjects/plains17/objDeadTree_3.png',
    p17TreeStump: './assets/mapObjects/plains17/objTreeStump.png',
    swampOakTree1: './assets/mapObjects/swamp17/objOakTree1.png',
    swampOakTree1_2: './assets/mapObjects/swamp17/objOakTree1_2.png',
    swampOakTree1_3: './assets/mapObjects/swamp17/objOakTree1_3.png',
    swampPineTree: './assets/mapObjects/swamp17/objPineTree.png',
    swampPineTree_2: './assets/mapObjects/swamp17/objPineTree_2.png',
    swampPineTree_3: './assets/mapObjects/swamp17/objPineTree_3.png',
    swampDeadTree: './assets/mapObjects/swamp17/objDeadTree.png',
    swampDeadTree_2: './assets/mapObjects/swamp17/objDeadTree_2.png',
    swampDeadTree_3: './assets/mapObjects/swamp17/objDeadTree_3.png',
    swampTreeStump: './assets/mapObjects/swamp17/objTreeStump.png',
    wastesDeadTree: './assets/mapObjects/wastes17/objDeadTree.png',
    wastesDeadTree_2: './assets/mapObjects/wastes17/objDeadTree_2.png',
    wastesDeadTree_3: './assets/mapObjects/wastes17/objDeadTree_3.png',
    wastesTreeStump: './assets/mapObjects/wastes17/objTreeStump.png',
    n17PineTreeSnow: './assets/mapObjects/snow17/objPineTreeSnow.png',
    n17PineTreeSnow_2: './assets/mapObjects/snow17/objPineTreeSnow_2.png',
    n17PineTreeSnow_3: './assets/mapObjects/snow17/objPineTreeSnow_3.png',
    n17TreeStumpSnow: './assets/mapObjects/snow17/objTreeStumpSnow.png',
    objMediumCactus1: './assets/mapObjects/objMediumCactus1.png',
    objSmallCactus1: './assets/mapObjects/objSmallCactus1.png',
    objStrangeObelisk: './assets/mapObjects/objStrangeObelisk.png',
    objMysteriousAltar: './assets/mapObjects/objMysteriousAltar.png',
    objScarecrow: './assets/mapObjects/objScarecrow.png',
    objTombstone: './assets/mapObjects/objTombstone.png',
    objCursedGrave: './assets/mapObjects/objCursedGrave.png',   // a beaten party's grave (PLAYER_GRAVE): the tombstone, cursed
    objCaveEntrance: './assets/mapObjects/objCaveEntrance.png', objCaveEntranceTall: './assets/mapObjects/objCaveEntranceTall.png', objCaveEntranceBlightTall: './assets/mapObjects/objCaveEntranceBlightTall.png',
    objCaveEntranceDesert: './assets/mapObjects/objCaveEntranceDesert.png', objCaveEntranceDesertTall: './assets/mapObjects/objCaveEntranceDesertTall.png',
    objCaveEntranceSnow: './assets/mapObjects/objCaveEntranceSnow.png', objCaveEntranceSnowTall: './assets/mapObjects/objCaveEntranceSnowTall.png',
    objAncientSkeleton: './assets/mapObjects/objAncientSkeleton.png',
    objSkeletonRemains: './assets/mapObjects/objSkeletonRemains.png',
    objCaveExit: './assets/mapObjects/objCaveExit.png',
    objSandCastle: './assets/mapObjects/objSandCastle.png',             // the Sand Castle: the ruin (PixelLab), its gateway, the way out of its halls
    objSandCastleGateway: './assets/mapObjects/objSandCastleGateway.png',
    objSandCastleExit: './assets/mapObjects/objSandCastleExit.png',
    objSandGate: './assets/mapObjects/objSandGate.png',                 // its portcullis in sandstone (tools/art/sandCastle.py)
    objSandGateOpen: './assets/mapObjects/objSandGateOpen.png',
    objSandBlock: './assets/mapObjects/objSandBlock.png',               // its block puzzles: PixelLab statues (tools/art/sandCastlePuzzle.py)
    objSandPlate: './assets/mapObjects/objSandPlate.png',
    objSandPlateBlock: './assets/mapObjects/objSandPlateBlock.png',
    objSandStatue: './assets/mapObjects/objSandStatue.png',
    objGreatSkeleton: './assets/mapObjects/objGreatSkeleton.png',       // a great beast's bones in the desert, where Kagerou sits (PixelLab, tools/art/greatSkeleton.py)
    objFortPalisade: './assets/mapObjects/objFortPalisade.png',         // the desert fort (PixelLab, tools/art/desertFort.py): its log wall, 32 frames
    objFortGate: './assets/mapObjects/objFortGate.png',
    objFortTower: './assets/mapObjects/objFortTower.png',
    objFortPalisadeMarsh: './assets/mapObjects/objFortPalisadeMarsh.png',   // as they stand in the Marionette Forest (tools/art/marshFort.py)
    objFortGateMarsh: './assets/mapObjects/objFortGateMarsh.png',
    objFortTowerMarsh: './assets/mapObjects/objFortTowerMarsh.png',
    objTentExitDoorMarsh: './assets/mapObjects/objTentExitDoorMarsh.png',
    objFortTent: './assets/mapObjects/objFortTent.png',
    objFortBarricade1: './assets/mapObjects/objFortBarricade1.png',
    objFortBarricade2: './assets/mapObjects/objFortBarricade2.png',
    objFortRack: './assets/mapObjects/objFortRack.png',
    objFortBallista1: './assets/mapObjects/objFortBallista1.png',   // the fort's war machines (PixelLab, tools/art/desertFort.py)
    objFortBallista2: './assets/mapObjects/objFortBallista2.png',
    objFortTrebuchet: './assets/mapObjects/objFortTrebuchet.png',
    // the battlements at the crossings of the border river (world/borderWorks.js; tools/art/borderWorks.py)
    objBallistaWreckN: './assets/mapObjects/objBallistaWreckN.png',
    objBallistaWreckS: './assets/mapObjects/objBallistaWreckS.png',
    objBallistaWreckE: './assets/mapObjects/objBallistaWreckE.png',
    objBallistaWreckW: './assets/mapObjects/objBallistaWreckW.png',
    objWarTrebuchetN: './assets/mapObjects/objWarTrebuchetN.png',
    objWarTrebuchetS: './assets/mapObjects/objWarTrebuchetS.png',
    objWarTrebuchetE: './assets/mapObjects/objWarTrebuchetE.png',
    objWarTrebuchetW: './assets/mapObjects/objWarTrebuchetW.png',
    objTrebuchetWreckN: './assets/mapObjects/objTrebuchetWreckN.png',
    objTrebuchetWreckS: './assets/mapObjects/objTrebuchetWreckS.png',
    objTrebuchetWreckE: './assets/mapObjects/objTrebuchetWreckE.png',
    objTrebuchetWreckW: './assets/mapObjects/objTrebuchetWreckW.png',
    objAltusWarBanner: './assets/mapObjects/objAltusWarBanner.png',
    objPanzerianWarBanner: './assets/mapObjects/objPanzerianWarBanner.png',
    objFortBallistaS: './assets/mapObjects/objFortBallistaS.png',   // ballistas aiming south, east and west (tools/art/fortBallistas.py)
    objFortBallistaE: './assets/mapObjects/objFortBallistaE.png',
    objFortBallistaW: './assets/mapObjects/objFortBallistaW.png',
    objFortCraftTent: './assets/mapObjects/objFortCraftTent.png',
    objFortTentDoor: './assets/mapObjects/objFortTentDoor.png',
    objTentExitDoor: './assets/mapObjects/objTentExitDoor.png',     // the way out of a tent, seen from inside (tools/art/tentInterior.py)
    objTentBedroll: './assets/mapObjects/objTentBedroll.png',       // a soldier's bedroll (PixelLab)
    objTentLantern: './assets/mapObjects/objTentLantern.png',
    objTentExitDoorSnow: './assets/mapObjects/objTentExitDoorSnow.png',   // the way out of a Panzerian outpost's tent: snow beyond it       // a guttering lantern on a pole (PixelLab)
    objSandPillar: './assets/mapObjects/objSandPillar.png',             // its ruined columns (PixelLab, tools/art/sandCastlePuzzle.py)
    objSandKing: './assets/mapObjects/objSandKing.png',
    objSandThrone: './assets/mapObjects/objSandThrone.png',
    encounter_sand_king: './assets/icons/encounters/sand_king.png',
    objCaveExitIce: './assets/mapObjects/objCaveExitIce.png',
    objCaveExitDesert: './assets/mapObjects/objCaveExitDesert.png',
    objCaveExitForest: './assets/mapObjects/objCaveExitForest.png',
    objCatacombsStairs: './assets/mapObjects/objCatacombsStairs.png',   // the hidden staircase under the mysterious altar
    objHallsHatch: './assets/mapObjects/objHallsHatch.png',   // act III: the hatch into the Panzerian halls, in the yard of the outpost by Mentoras's camp
    objHallsHatchOpen: './assets/mapObjects/objHallsHatchOpen.png',   // the same, open: the way down
    // the Panzerian halls (generators/hallsGenerator.js; PixelLab props and painted pieces: tools/art/hallsProps.py)
    objHallsExit: './assets/mapObjects/objHallsExit.png',
    objHallsSlag: './assets/mapObjects/objHallsSlag.png',
    objSlagCrust: './assets/mapObjects/objSlagCrust.png',
    objHallsPlate: './assets/mapObjects/objHallsPlate.png',
    objHallsPlateSlag: './assets/mapObjects/objHallsPlateSlag.png',
    objHallsAnvil: './assets/mapObjects/objHallsAnvil.png',
    objHallsValve: './assets/mapObjects/objHallsValve.png',
    objHallsValveOpen: './assets/mapObjects/objHallsValveOpen.png',
    objHallsGauge: './assets/mapObjects/objHallsGauge.png',
    objHallsGaugeLit: './assets/mapObjects/objHallsGaugeLit.png',
    objMaulwurf: './assets/mapObjects/objMaulwurf.png',
    objHallsCageNikolai: './assets/mapObjects/objHallsCageNikolai.png', objHallsCageOpen: './assets/mapObjects/objHallsCageOpen.png',   // (tools/art/hallsCage.py)
    objHallsForge: './assets/mapObjects/objHallsForge.png',   // (tools/art/hallsDigProps.py)
    objHallsCistern: './assets/mapObjects/objHallsCistern.png',
    objHallsTunnel: './assets/mapObjects/objHallsTunnel.png',
    // in the hollows of the Glass Glacier, and the Lost Shadows (tools/art/lostShadows.py)
    objGlassHands: './assets/mapObjects/objGlassHands.png',
    objHallsBoiler: './assets/mapObjects/objHallsBoiler.png',
    objHallsGears: './assets/mapObjects/objHallsGears.png',
    objHallsTiger: './assets/mapObjects/objHallsTiger.png',
    objHallsBrazier: './assets/mapObjects/objHallsBrazier.png',
    objHallsReset: './assets/mapObjects/objLever.png',
    objCatacombsExit: './assets/mapObjects/objCatacombsExit.png',       // the stairway up out of the catacombs
    objLever: './assets/mapObjects/objLever.png',                       // the catacombs' gate puzzle (world/catacombPuzzle.js)
    objLeverOn: './assets/mapObjects/objLeverOn.png',
    objBrazierUnlit: './assets/mapObjects/objBrazierUnlit.png',
    objCatacombGate: './assets/mapObjects/objCatacombGate.png',
    objCatacombGateOpen: './assets/mapObjects/objCatacombGateOpen.png',
    objVaultDoor: './assets/mapObjects/objVaultDoor.png',               // the catacombs' locked vault (story/encounters/catacombDepths.js)
    objVaultDoorOpen: './assets/mapObjects/objVaultDoorOpen.png',
    objTrapArrow: './assets/mapObjects/objTrapArrow.png',               // the catacombs' traps (story/encounters/catacombTraps.js)
    objTrapArrowSprung: './assets/mapObjects/objTrapArrowSprung.png',
    objTrapPit: './assets/mapObjects/objTrapPit.png',
    objTrapPitSprung: './assets/mapObjects/objTrapPitSprung.png',
    objTrapAxes: './assets/mapObjects/objTrapAxes.png',
    objTrapAxesSprung: './assets/mapObjects/objTrapAxesSprung.png',
    objAncientBarrel: './assets/mapObjects/objAncientBarrel.png',       // the catacombs' barrels
    objRuinedBarrel: './assets/mapObjects/objRuinedBarrel.png',
    objChokingNettle: './assets/mapObjects/objChokingNettle.png',
    objHealingHerb: './assets/mapObjects/objHealingHerb.png',
    objCottonPlant: './assets/mapObjects/objCottonPlant.png',   // a village crop field's cotton (COTTON_PLANT)
    objWheatPlant: './assets/mapObjects/objWheatPlant.png',     // ... and its wheat (WHEAT_PLANT)
    objAloe: './assets/mapObjects/objAloe.png',
    objInvigoratingHerb: './assets/mapObjects/objInvigoratingHerb.png',
    objIlluminatingHerb: './assets/mapObjects/objIlluminatingHerb.png',
    objAnvil: './assets/mapObjects/objAnvil.png',
    objForge: './assets/mapObjects/objForge.png',
    objCarpentersBench: './assets/mapObjects/objCarpentersBench.png',
    objStoneBanker: './assets/mapObjects/objStoneBanker.png',
    objTailorsBench: './assets/mapObjects/objTailorsBench.png',
    objEnchantersTable: './assets/mapObjects/objEnchantersTable.png',
    objCampfire: './assets/mapObjects/objCampfire.png',
    objStandingTorch: './assets/mapObjects/objStandingTorch.png',
        objWaypointAlterian: './assets/mapObjects/objWaypointAlterian.png',
        objWaypointPanzerian: './assets/mapObjects/objWaypointPanzerian.png',
        objWaypointNamuh: './assets/mapObjects/objWaypointNamuh.png',
    objHouseDoorWooden: './assets/mapObjects/objHouseDoorWooden.png',
    objHouseExitDoor: './assets/mapObjects/objHouseExitDoor.png',
    objBlacksmithDoor: './assets/mapObjects/objBlacksmithDoor.png',
    objCarpenterDoor: './assets/mapObjects/objCarpenterDoor.png',
    objMasonDoor: './assets/mapObjects/objMasonDoor.png',
    objTailorDoor: './assets/mapObjects/objTailorDoor.png',
     objFlintRock: './assets/mapObjects/objFlintRock.png',
    objFlintRockSnow: './assets/mapObjects/objFlintRockSnow.png',
    /* house furniture (HouseGenerator / CraftingHouseGenerator) */
    objBarrel: './assets/mapObjects/objBarrel.png',
    objBedBlue: './assets/mapObjects/objBedBlue.png',
    objBedRed: './assets/mapObjects/objBedRed.png',
    objBookshelf: './assets/mapObjects/objBookshelf.png',
    objShopShelf1: './assets/mapObjects/objShopShelf1.png',
    objShopShelf2: './assets/mapObjects/objShopShelf2.png',
    objShopShelf3: './assets/mapObjects/objShopShelf3.png',   // what a shop has on its floor (tools/art/shopProps.py)
    objShopRack: './assets/mapObjects/objShopRack.png',
    objShopDisplay1: './assets/mapObjects/objShopDisplay1.png',
    objShopDisplay2: './assets/mapObjects/objShopDisplay2.png',
    objCandelabra: './assets/mapObjects/objCandelabra.png',
    objChair: './assets/mapObjects/objChair.png',
    objCounter: './assets/mapObjects/objCounter.png',
    objCrate: './assets/mapObjects/objCrate.png',
    objCrateSack: './assets/mapObjects/objCrateSack.png',
    objDoormat: './assets/mapObjects/objDoormat.png',
    objFireplace: './assets/mapObjects/objFireplace.png',
    objPottedPlant: './assets/mapObjects/objPottedPlant.png',
    objRugGreen: './assets/mapObjects/objRugGreen.png',
    objRugLong: './assets/mapObjects/objRugLong.png',
    objRugSmall: './assets/mapObjects/objRugSmall.png',
    objSacks: './assets/mapObjects/objSacks.png',
    objSmallTable: './assets/mapObjects/objSmallTable.png',
    objStool: './assets/mapObjects/objStool.png',
    objTableLong: './assets/mapObjects/objTableLong.png',
    objWardrobe: './assets/mapObjects/objWardrobe.png',

    spritesheet: './assets/sprites/hero.png',

    legionaryHeroPortrait: './assets/sprites/legionary_hero/legionary_hero_portrait.png',
    // the female version of each hero look (character creator: the Male / Female button). Blank placeholders for now, the same size as the male sheets.
    legionaryHeroFemalePortrait: './assets/sprites/legionary_hero/legionary_hero_female_portrait.png',
    legionaryHeroFemaleSprite: './assets/sprites/legionary_hero/legionary_hero_female_sprite.png',
    warlordHeroFemalePortrait: './assets/sprites/warlord_hero/warlord_hero_female_portrait.png',
    warlordHeroFemaleSprite: './assets/sprites/warlord_hero/warlord_hero_female_sprite.png',
    nightbladeHeroFemalePortrait: './assets/sprites/nightblade_hero/nightblade_hero_female_portrait.png',
    nightbladeHeroFemaleSprite: './assets/sprites/nightblade_hero/nightblade_hero_female_sprite.png',
    avalancherHeroFemalePortrait: './assets/sprites/avalancher_hero/avalancher_hero_female_portrait.png',
    avalancherHeroFemaleSprite: './assets/sprites/avalancher_hero/avalancher_hero_female_sprite.png',
    legionaryCompanionPortrait: './assets/sprites/legionary_companion/legionary_companion_portrait.png',
    warlordHeroPortrait: './assets/sprites/warlord_hero/warlord_hero_portrait.png',
    nightbladeHeroPortrait: './assets/sprites/nightblade_hero/nightblade_hero_portrait.png',
    legionaryHeroSprite: './assets/sprites/legionary_hero/legionary_hero_sprite.png',
    legionaryCompanionSprite: './assets/sprites/legionary_companion/legionary_companion_sprite.png',
    warlordHeroSprite: './assets/sprites/warlord_hero/warlord_hero_sprite.png',
    nightbladeHeroSprite: './assets/sprites/nightblade_hero/nightblade_hero_sprite.png',
    madmanSprite: './assets/sprites/madman/madman_sprite.png',
    madwomanSprite: './assets/sprites/madwoman/madwoman_sprite.png',   // the woman weeping near where a new game begins (tools/art/madwoman.py)
    frozenTownsmanSprite: './assets/sprites/frozen_townsman/frozen_townsman_sprite.png',   // the frozen townsfolk who still move (tools/art/frozenTowns.py)
    frozenTownswomanSprite: './assets/sprites/frozen_townswoman/frozen_townswoman_sprite.png',
    rotterSprite: './assets/sprites/rotter/rotter_sprite.png',   // on all fours, in the corners of houses (tools/art/rotter.py)
    madwomanKneelSprite: './assets/sprites/madwoman/madwoman_kneel.png',   // ... on her knees, weeping
    magicAddictSprite: './assets/sprites/magic_addict/magic_addict_sprite.png',   // (tools/art/magicAddictSheet.py)
    osricSprite: './assets/sprites/amputator_osric/osric_sprite.png',       // Senior Surgeon Osric, the old one-armed Amputator on his cane (his first, straw-hat look became Kagerou's)
    garrickSprite: './assets/sprites/amputator_garrick/garrick_sprite.png',
    garrickKneelSprite: './assets/sprites/amputator_garrick/garrick_kneel.png',   // on his knees, sawing (tools/art/garrickKneel.py)
    kagerouSprite: './assets/sprites/kagerou/kagerou_sprite.png',           // Kagerou, the straw-hat swordsman by the great bones in the desert (story/encounters/story/kagerou.js)
    arcKnightSprite: './assets/sprites/arc_knight/arc_knight_sprite.png',   // made from its 8-direction idle frames (tools/art/overworldSheetFromRotations.py)
    shadyMerchantSprite: './assets/sprites/shady_merchant/shady_merchant_spritesheet.png',
    deerSprite: './assets/sprites/deer/deer_sprite.png',   // the wild deer that starts the Wild Hunt (DEER; tools/art/deerSprite.py)
    crazedShopkeeperSprite: './assets/sprites/crazed_shopkeeper/crazed_shopkeeper_sprite.png',   // tools/art/crazedShopkeeper.py
    infernusSentinelSprite: './assets/sprites/infernus_sentinel/infernus_sentinel_sprite.png',   // the catacombs' boss as its map object draws it (128 px frames, a still statue)
    hoodedStrangerSprite: './assets/sprites/hooded_stranger/hooded_stranger_sprite.png',
    nikoliBattle: './assets/sprites/nikoli/nikoli_battle.png',   // Nikolai in battle: front (rows 0-1) and back (rows 4-5), the back shared with his twin (tools/art/brothersBattleSheets.py)
    jaegerBattle: './assets/sprites/jaeger/jaeger_battle.png',   // Jaeger in battle: Nikolai's picture, serious and frost-flecked; the same back as Nikolai's (tools/art/brothersBattleSheets.py)
    jaegerShackledBattle: './assets/sprites/jaeger/jaeger_shackled_battle.png',   // going shackled (tools/art/jaegerShackled.py)
    namuhShadowSprite: './assets/sprites/namuh/namuh_shadow_sprite.png',
    namuhShadowBattle: './assets/sprites/namuh/namuh_shadow_battle.png',
    namuhShadowThirstBattle: './assets/sprites/namuh/namuh_shadow_thirst_battle.png',
    hoodedStrangerBattle: './assets/sprites/hooded_stranger/hooded_stranger_battle.png',   // beside the party against the Arc Knight (HOODED_STRANGER_ALLY; tools/art/strangerBattleSheet.py)   // the quest giver in a village workshop (one front frame; tools/art/overworldSheetFromFrame.py)
    snowLeopardSprite: './assets/sprites/snow_leopard/snow_leopard_sprite.png',
    artificerHeroPortrait: './assets/sprites/artificer_hero/artificer_hero_portrait.png',   // the Artificer look: battle sheet (rows 0-1 facing, 4-5 back; made with PixelLab)
    artificerHeroSprite: './assets/sprites/artificer_hero/artificer_hero_sprite.png',
    artificerHeroFemalePortrait: './assets/sprites/artificer_hero/artificer_hero_female_portrait.png',
    artificerHeroFemaleSprite: './assets/sprites/artificer_hero/artificer_hero_female_sprite.png',
    avalancherHeroPortrait: './assets/sprites/avalancher_hero/avalancher_hero_portrait.png',
    avalancherHeroSprite: './assets/sprites/avalancher_hero/avalancher_hero_sprite.png',   // made from its 8-direction idle frames (idle, walk and run rows like every hero sheet)
    shadowCasterHeroPortrait: './assets/sprites/shadow_caster_hero/shadow_caster_hero_portrait.png',   // the Shadow Caster look, a Namuh spellsword (one shrouded sheet for both sexes)
    shadowCasterHeroSprite: './assets/sprites/shadow_caster_hero/shadow_caster_hero_sprite.png',

    legionaryPortrait: './assets/sprites/legionary/legionary_portrait.png',
    frozenTrapperSprite: './assets/sprites/frozen_trapper/frozen_trapper_sprite.png',   // the frozen trapper on the prowl (FROZEN_TRAPPER_PATROL): rows 0-3 idle, 4-7 walk (8-11 the walk again)
    frostbittenWarriorSprite: './assets/sprites/frostbitten_warrior/frostbitten_warrior_sprite.png',   // a frozen warrior of a Panzerian outpost's garrison (FROSTBITTEN_WARRIOR_PATROL): PixelLab rotations, tools/art/overworldSheetFromRotations.py
    watchmanSprite: './assets/sprites/watchman/watchman_sprite.png',   // a watchman on his round in Vicus Paludis (WATCHMAN_PATROL; tools/art/watchman.py)
    legionaryPatrolSprite: './assets/sprites/legionary/legionary_patrol_sprite.png',   // the legionary on patrol (LEGIONARY_PATROL): rows 0-3 idle, 4-7 walk (8-11 the walk again)
    watchmanPortrait: './assets/sprites/watchman/watchman_portrait.png',
    wolfPortrait: './assets/sprites/wolf/wolf_portrait.png',
    snowLeopardPortrait: './assets/sprites/snow_leopard/snow_leopard_portrait.png',
    caveSpiderPortrait: './assets/sprites/cave_spider/cave_spider_portrait.png',
    madmanPortrait: './assets/sprites/madman/madman_portrait.png',
    madwomanPortrait: './assets/sprites/madwoman/madwoman_portrait.png',
    frozenTownsmanPortrait: './assets/sprites/frozen_townsman/frozen_townsman_portrait.png',
    frozenTownswomanPortrait: './assets/sprites/frozen_townswoman/frozen_townswoman_portrait.png',
    // dropping dead on the map: 9 frames a row, down, right, up, left (tools/art/deaths.py, madmanDeath.py); each under the key of its map sheet + "Death"
    madmanSpriteDeath: './assets/sprites/madman/madman_death.png',
    rotterSpriteDeath: './assets/sprites/rotter/rotter_death.png',
    madwomanSpriteDeath: './assets/sprites/madwoman/madwoman_death.png',
    frozenTownsmanSpriteDeath: './assets/sprites/frozen_townsman/frozen_townsman_death.png',
    frozenTownswomanSpriteDeath: './assets/sprites/frozen_townswoman/frozen_townswoman_death.png',
    legionaryHeroSpriteDeath: './assets/sprites/legionary_hero/legionary_hero_death.png',
    legionaryHeroFemaleSpriteDeath: './assets/sprites/legionary_hero/legionary_hero_female_death.png',
    warlordHeroSpriteDeath: './assets/sprites/warlord_hero/warlord_hero_death.png',
    warlordHeroFemaleSpriteDeath: './assets/sprites/warlord_hero/warlord_hero_female_death.png',
    nightbladeHeroSpriteDeath: './assets/sprites/nightblade_hero/nightblade_hero_death.png',
    nightbladeHeroFemaleSpriteDeath: './assets/sprites/nightblade_hero/nightblade_hero_female_death.png',
    legionaryCompanionSpriteDeath: './assets/sprites/legionary_companion/legionary_companion_death.png',
    magicAddictSpriteDeath: './assets/sprites/magic_addict/magic_addict_death.png',
    osricSpriteDeath: './assets/sprites/amputator_osric/osric_death.png',
    garrickSpriteDeath: './assets/sprites/amputator_garrick/garrick_death.png',
    kagerouSpriteDeath: './assets/sprites/kagerou/kagerou_death.png',
    headhunterSprite: './assets/sprites/headhunter/headhunter_sprite.png',   // Ignacio Cuervo of the Headhunters (tools/art/headhunter.py, as all that is his)
    headhunterSpriteDeath: './assets/sprites/headhunter/headhunter_death.png',
    headhunterPortrait: './assets/sprites/headhunter/headhunter_portrait.png',
    arcKnightSpriteDeath: './assets/sprites/arc_knight/arc_knight_death.png',
    shadyMerchantSpriteDeath: './assets/sprites/shady_merchant/shady_merchant_death.png',
    deerSpriteDeath: './assets/sprites/deer/deer_death.png',
    crazedShopkeeperSpriteDeath: './assets/sprites/crazed_shopkeeper/crazed_shopkeeper_death.png',
    infernusSentinelSpriteDeath: './assets/sprites/infernus_sentinel/infernus_sentinel_death.png',
    hoodedStrangerSpriteDeath: './assets/sprites/hooded_stranger/hooded_stranger_death.png',
    snowLeopardSpriteDeath: './assets/sprites/snow_leopard/snow_leopard_death.png',
    frozenTrapperSpriteDeath: './assets/sprites/frozen_trapper/frozen_trapper_death.png',
    frostbittenWarriorSpriteDeath: './assets/sprites/frostbitten_warrior/frostbitten_warrior_death.png',
    watchmanSpriteDeath: './assets/sprites/watchman/watchman_death.png',
    legionaryPatrolSpriteDeath: './assets/sprites/legionary/legionary_patrol_death.png',
    germanSheepherdSpriteDeath: './assets/sprites/dogs/german_sheepherd_death.png',
    hawkSpriteDeath: './assets/sprites/hawk/hawk_death.png',
    bearSpriteDeath: './assets/sprites/bear/bear_death.png',
    // only on the map while an encounter is acted out there (tools/art/sceneFigures.py)
    wolfSprite: './assets/sprites/wolf/wolf_sprite.png',
    skeletonSprite: './assets/sprites/skeleton/skeleton_sprite.png',
    skeletonSpriteDeath: './assets/sprites/skeleton/skeleton_death.png',
    shackledSpiritSprite: './assets/sprites/shackled_spirit/shackled_spirit_sprite.png',
    hollowHarvesterSprite: './assets/sprites/hollow_harvester/hollow_harvester_sprite.png',
    hollowHarvesterSpriteDeath: './assets/sprites/hollow_harvester/hollow_harvester_death.png',
    dariusSprite: './assets/sprites/darius/darius_sprite.png',
    dariusSpriteDeath: './assets/sprites/darius/darius_death.png',
    shackledSteedSprite: './assets/sprites/shackled_steed/shackled_steed_sprite.png',
    shackledSteedSpriteDeath: './assets/sprites/shackled_steed/shackled_steed_death.png',
    grimStagSprite: './assets/sprites/grim_stag/grim_stag_sprite.png',
    poachersNightmareSprite: './assets/sprites/poachers_nightmare/poachers_nightmare_sprite.png',
    poachersNightmareSpriteDeath: './assets/sprites/poachers_nightmare/poachers_nightmare_death.png',
    kingSprite: './assets/sprites/king/king_sprite.png',
    dariusYoungSprite: './assets/sprites/darius_young/darius_young_sprite.png',
    dariusYoungSpriteDeath: './assets/sprites/darius_young/darius_young_death.png',
    wagonerSprite: './assets/sprites/wagoner/wagoner_sprite.png',
    wagonerSpriteDeath: './assets/sprites/wagoner/wagoner_death.png',
    // what only a scene shows and that never walks (tools/art/scenePictures.py)
    sceneHermit: './assets/encounters/hermit.png',
    sceneIced: './assets/encounters/iced.png',
    sceneColdfire: './assets/encounters/coldfire.png',
    sceneSpider: './assets/encounters/spider.png',
    sceneWebsack: './assets/encounters/websack.png',
    sceneLocust: './assets/encounters/locust.png',
    sceneSlag: './assets/encounters/slag.png',
    scenePack: './assets/encounters/pack.png',
    sceneCoil: './assets/encounters/coil.png',
    sceneQuicksand: './assets/encounters/quicksand.png',
    sceneTentacle: './assets/encounters/tentacle.png',
    sceneTiger: './assets/encounters/tiger.png',
    sceneSack: './assets/encounters/sack.png',
    sceneRubble: './assets/encounters/rubble.png',
    sceneShroud: './assets/encounters/shroud.png',
    sceneConstruct: './assets/encounters/construct.png',
    sceneBlade: './assets/encounters/blade.png',
    sceneBlood: './assets/encounters/blood.png',
    sceneHandler: './assets/encounters/handler.png',
    osricPortrait: './assets/sprites/amputator_osric/osric_portrait.png',
    garrickPortrait: './assets/sprites/amputator_garrick/garrick_portrait.png',
    kagerouPortrait: './assets/sprites/kagerou/kagerou_portrait.png',
    arcKnightPortrait: './assets/sprites/arc_knight/arc_knight_portrait.png',   // an Arc Knight, act 1's mini boss (story/encounters/story/arcKnight.js): 32 front idle frames
    magicAddictPortrait: './assets/sprites/magic_addict/magic_addict_portrait.png',
    rotterPortrait: './assets/sprites/rotter/rotter_portrait.png',
    germanSheepherdSprite: './assets/sprites/dogs/german_sheepherd_sprite.png',
    germanSheepherdPortrait: './assets/sprites/dogs/german_sheepherd_portrait.png',
    dryKrakenPortrait: './assets/sprites/dry_kraken/dry_kraken_portrait.png',   // the Dry Kraken's head: battle sheet, 192 px frames (placeholder shapes: tools/art/dryKrakenPlaceholder.py)
    dryKrakenTentaclePortrait: './assets/sprites/dry_kraken/dry_kraken_tentacle_portrait.png',   // one of its eight tentacles: battle sheet, 128 px frames (placeholder)
    hawkPortrait: './assets/sprites/hawk/hawk_portrait.png',   // the hunting hawk companion: battle sheet (rows 0-1 facing left, 4-5 facing right)
    hawkSprite: './assets/sprites/hawk/hawk_sprite.png',
    bearPortrait: './assets/sprites/bear/bear_portrait.png',   // the Bear (and Bear Form): blank until painted (tools/art/templates/README.md)
    bearSprite: './assets/sprites/bear/bear_sprite.png',       // its map sheet: it hovers over its shadow
    shackledSteedPortrait: './assets/sprites/shackled_steed/shackled_steed_portrait.png',
    sandStalkerPortrait: './assets/sprites/sand_stalker/sand_stalker_portrait.png',
    grimStagPortrait: './assets/sprites/grim_stag/grim_stag_portrait.png',
    poachersNightmarePortrait: './assets/sprites/poachers_nightmare/poachers_nightmare_portrait.png',
    hollowHarvesterPortrait: './assets/sprites/hollow_harvester/hollow_harvester_portrait.png',
    executionerPortrait: './assets/sprites/executioner/executioner_portrait.png',   // the castle grounds' foes (stand-in sheets: tools/art/castleFoesPlaceholder.py)
    abductorPortrait: './assets/sprites/abductor/abductor_portrait.png',
    skeletalWarriorPortrait: './assets/sprites/skeletal_warrior/skeletal_warrior_portrait.png',
    floatingSkullPortrait: './assets/sprites/floating_skull/floating_skull_portrait.png',
    fulguriteConstructPortrait: './assets/sprites/fulgurite_construct/fulgurite_construct_portrait.png',   // the Glass Glacier: 192 px frames (tools/art/battleFoes.py)
    glassGolemPortrait: './assets/sprites/glass_golem/glass_golem_portrait.png',   // the Glass Glacier: 192 px frames (tools/art/battleFoes.py)
    tigerPortrait: './assets/sprites/tiger/tiger_portrait.png',   // the Panzerian halls' foes: 192 px frames (tools/art/battleFoes.py)
    beastHandlerPortrait: './assets/sprites/beast_handler/beast_handler_portrait.png',
    warConstructPortrait: './assets/sprites/war_construct/war_construct_portrait.png',
    slagFiendPortrait: './assets/sprites/slag_fiend/slag_fiend_portrait.png',
    hangingShroudPortrait: './assets/sprites/hanging_shroud/hanging_shroud_portrait.png',
    shackledSpiritPortrait: './assets/sprites/shackled_spirit/shackled_spirit_portrait.png',
    ancientCultistPortrait: './assets/sprites/ancient_cultist/ancient_cultist_portrait.png',
    infernusSentinelPortrait: './assets/sprites/infernus_sentinel/infernus_sentinel_portrait.png',
    frozenTrapperPortrait: './assets/sprites/frozen_trapper/frozen_trapper_portrait.png',
    panzerkamferPortrait: './assets/sprites/panzerkamfer/panzerkamfer_portrait.png',
duneMawPortrait: './assets/sprites/dune_maw/dune_maw_portrait.png',
iceCoilPortrait: './assets/sprites/icecoil/icecoil_portrait.png',   // the Icecoil's battle sheet (16 x 6 frames of 128: rows 0-1 idle facing the party, side-on; rows 4-5 its other pose)
scorchedVagrantPortrait: './assets/sprites/scorched_vagrant/scorched_vagrant_portrait.png',
miragewrightPortrait: './assets/sprites/miragewright/miragewright_portrait.png',
calcifiedCrusaderPortrait: './assets/sprites/calcified_crusader/calcified_crusader_portrait.png',
frostbittenWarriorPortrait: './assets/sprites/frostbitten_warrior/frostbitten_warrior_portrait.png',   // the snow trio (with the Frozen Trapper)
rimeHermitPortrait: './assets/sprites/rime_hermit/rime_hermit_portrait.png',
shadyMerchantPortrait: './assets/sprites/shady_merchant/shady_merchant_portrait.png',
thunderLocustPortrait: './assets/sprites/thunder_locust/thunder_locust_portrait.png',
dariusTheGrovelerPortrait:'./assets/sprites/darius_the_groveler/darius_the_groveler_portrait.png',
    dariusRagePortrait: './assets/sprites/darius_the_groveler/darius_rage_portrait.png',   // his second phase, on his feet (tools/art/dariusRage.py)
    dariusRageRise: './assets/sprites/darius_the_groveler/darius_rage_rise.png',
// UI / Icon Atlases
    weapons: './assets/icons/weapons.png',
    armor: './assets/icons/armor.png',
    consumables: './assets/icons/consumables.png',
    recipes: './assets/icons/recipes.png',   // the recipes to find and read (tools/art/recipeIcons.py)
    materials: './assets/icons/materials.png',
    abilities: './assets/icons/abilities.png',
    statusEffects: './assets/icons/status_effects.png',
    battleProjectiles: './assets/icons/battle_projectiles.png',

    // --- 1:1 ABILITY ANIMATIONS ---
    acidPoolAnimation: './assets/abilityAnimations/acid_pool.png',
    acidicSmogAnimation: './assets/abilityAnimations/acidic_smog.png',
    arcaneDartAnimation: './assets/abilityAnimations/arcane_dart.png',
    arcaneBlastAnimation: './assets/abilityAnimations/arcane_blast.png',
    biteAnimation: './assets/abilityAnimations/bite.png',
    bleedAnimation: './assets/abilityAnimations/bleed.png',
    burnAnimation: './assets/abilityAnimations/burn.png',
    clawAnimation: './assets/abilityAnimations/claw.png',
    talonStrikeAnimation: './assets/abilityAnimations/talon_strike.png',   // the artist's talons (also the ability's icon)
    takeFlightAnimation: './assets/abilityAnimations/take_flight.png',     // the artist's wings, as on the Flying status
    earthquakeAnimation: './assets/abilityAnimations/earthquake.png',
    eviscerateAnimation: './assets/abilityAnimations/eviscerate.png',
    firePunchAnimation: './assets/abilityAnimations/fire_punch.png',
    fireballAnimation: './assets/abilityAnimations/fireball.png',
    frozenAnimation: './assets/abilityAnimations/frozen.png',
    poisonAnimation: './assets/abilityAnimations/poison.png',
    punchAnimation: './assets/abilityAnimations/punch.png',
    shockAnimation: './assets/abilityAnimations/shock.png',
    slashAnimation: './assets/abilityAnimations/slash.png',
    thrustAnimation: './assets/abilityAnimations/thrust.png',
    throwingKnifeAnimation: './assets/abilityAnimations/throwing_knife.png',
    poisonKnifeAnimation: './assets/abilityAnimations/poison_throwing_knife.png',
    strikeAnimation: './assets/abilityAnimations/strike.png',
    uppercutAnimation: './assets/abilityAnimations/uppercut.png',
    vineLashAnimation: './assets/abilityAnimations/vine_lash.png',
    spiritReapAnimation: './assets/abilityAnimations/spirit_reap.png',
    iceBoltAnimation: './assets/abilityAnimations/ice_bolt.png',
    impactAnimation: './assets/abilityAnimations/impact.png',
    // Bow abilities: the projectile is a straight copy of the ability's own icon (the only arrow drawn: it sticks in the target).
    looseArrowAnimation: './assets/abilityAnimations/loose_arrow.png',
    quickDrawAnimation: './assets/abilityAnimations/quick_draw.png',
    poisonedArrowAnimation: './assets/abilityAnimations/poisoned_arrow.png',
    waterBlastAnimation: './assets/abilityAnimations/water_blast.png',
    bolsterAnimation: './assets/abilityAnimations/bolster.png',
    cleaveAnimation: './assets/abilityAnimations/cleave.png',
    wildSwingAnimation: './assets/abilityAnimations/wild_swing.png',
    whirlwindSlashAnimation: './assets/abilityAnimations/whirlwind_slash.png',
    lowSweepAnimation: './assets/abilityAnimations/low_sweep.png',
    leapingSlashAnimation: './assets/abilityAnimations/leaping_slash.png',
    guardBreakAnimation: './assets/abilityAnimations/guard_break.png',
    vulnerableAnimation: './assets/abilityAnimations/vulnerable.png',
    purifyAnimation: './assets/abilityAnimations/purify.png',
    meteorShowerAnimation: './assets/abilityAnimations/meteor_shower.png',
    frigidGaleAnimation: './assets/abilityAnimations/frigid_gale.png',
    flamethrowerAnimation: './assets/abilityAnimations/flamethrower.png',
    waterfallAnimation: './assets/abilityAnimations/waterfall.png',
    overloadAnimation: './assets/abilityAnimations/overload.png',
    // the Insights' newer spells
    gustAnimation: './assets/abilityAnimations/gust.png',
    downwindAnimation: './assets/abilityAnimations/downwind.png',
    tempestAnimation: './assets/abilityAnimations/tempest.png',
    stormFrontAnimation: './assets/abilityAnimations/storm_front.png',
    tidalWaveAnimation: './assets/abilityAnimations/tidal_wave.png',
    mendingTideAnimation: './assets/abilityAnimations/mending_tide.png',
    glacialSpikeAnimation: './assets/abilityAnimations/glacial_spike.png',
    frostWardAnimation: './assets/abilityAnimations/frost_ward.png',
    chainLightningAnimation: './assets/abilityAnimations/chain_lightning.png',
    fulguriteBoltAnimation: './assets/abilityAnimations/fulgurite_bolt.png',
    glassSplinterAnimation: './assets/abilityAnimations/glass_splinter.png',
    lightningStrikeAnimation: './assets/abilityAnimations/lightning_strike.png',
    // the spells that complete each Insight to five
    immolateAnimation: './assets/abilityAnimations/immolate.png',
    maelstromAnimation: './assets/abilityAnimations/maelstrom.png',
    thunderstormAnimation: './assets/abilityAnimations/thunderstorm.png',
    blizzardAnimation: './assets/abilityAnimations/blizzard.png',
    hurricaneAnimation: './assets/abilityAnimations/hurricane.png',
    mindSiphonAnimation: './assets/abilityAnimations/mind_siphon.png',
    arcaneNovaAnimation: './assets/abilityAnimations/arcane_nova.png',
    radianceAnimation: './assets/abilityAnimations/radiance.png',
    soulHarvestAnimation: './assets/abilityAnimations/soul_harvest.png',
    spiteAnimation: './assets/abilityAnimations/spite.png',
    boulderThrowAnimation: './assets/abilityAnimations/boulder_throw.png',
    quickStabAnimation: './assets/abilityAnimations/quick_stab.png',
    boundAnimation: './assets/abilityAnimations/bound.png',
    sluggishAnimation: './assets/abilityAnimations/sluggish.png',
    intimidateAnimation: './assets/abilityAnimations/intimidate.png',
    rallyAnimation: './assets/abilityAnimations/rally.png',
    smokeAnimation: './assets/abilityAnimations/smoke.png',

    // Backgrounds
    arcaneVortexBg: './assets/backgrounds/arcane_vortex_bg.png',
    voidBackground: './assets/backgrounds/void_bg.png',
    plainsBattleDayBg: './assets/backgrounds/plains_battle_day_bg.png',
    plainsBattleDuskBg: './assets/backgrounds/plains_battle_dusk_bg.png',
    plainsBattleNightBg: './assets/backgrounds/plains_battle_night_bg.png',
    blightedMarchBattleDayBg: './assets/backgrounds/blighted_march_battle_day_bg.png',
    blightedMarchBattleDuskBg: './assets/backgrounds/blighted_march_battle_dusk_bg.png',
    blightedMarchBattleNightBg: './assets/backgrounds/blighted_march_battle_night_bg.png',
    desertBattleDayBg: './assets/backgrounds/desert_battle_day_bg.png',
    desertBattleDuskBg: './assets/backgrounds/desert_battle_dusk_bg.png',
    desertBattleNightBg: './assets/backgrounds/desert_battle_night_bg.png',
    oceanBattleDayBg: './assets/backgrounds/ocean_battle_day_bg.png',
    oceanBattleDuskBg: './assets/backgrounds/ocean_battle_dusk_bg.png',
    oceanBattleNightBg: './assets/backgrounds/ocean_battle_night_bg.png',
    poachersNightmareBg: './assets/backgrounds/poachers_nightmare_bg.png',
    snowyMountainsBattleDayBg: './assets/backgrounds/snowy_mountains_battle_day_bg.png',
    snowyMountainsBattleDuskBg: './assets/backgrounds/snowy_mountains_battle_dusk_bg.png',
    snowyMountainsBattleNightBg: './assets/backgrounds/snowy_mountains_battle_night_bg.png',
    // (every place's painting is brought to the fighters' pixel size and a small palette by tools/art/paintedBackgrounds.py)
    castleGroundsBattleDayBg: './assets/backgrounds/castle_grounds_battle_day_bg.png',
    castleGroundsBattleDuskBg: './assets/backgrounds/castle_grounds_battle_dusk_bg.png',
    castleGroundsBattleNightBg: './assets/backgrounds/castle_grounds_battle_night_bg.png',
    houseInteriorBg: './assets/backgrounds/house_interior_battle_bg.png',
    caveBattleBg: './assets/backgrounds/cave_battle_bg.png', // one background for every hour: it is always dark down there
    sandCastleBattleBg: './assets/backgrounds/sand_castle_battle_bg.png',
    panzerianHallsBattleBg: './assets/backgrounds/panzerian_halls_battle_bg.png',
    catacombsBattleBg: './assets/backgrounds/catacombs_battle_bg.png',
    iceCaveBattleBg: './assets/backgrounds/ice_cave_battle_bg.png',
    cratersBattleBg: './assets/backgrounds/craters_battle_bg.png',
    marionetteForestBattleBg: './assets/backgrounds/marionette_forest_battle_bg.png',
    namuhWastesBattleBg: './assets/backgrounds/namuh_wastes_battle_bg.png',
    seaOfGlassBattleBg: './assets/backgrounds/sea_of_glass_battle_bg.png',
    forestCaveBattleBg: './assets/backgrounds/forest_cave_battle_bg.png',
    desertCaveBattleBg: './assets/backgrounds/desert_cave_battle_bg.png',
    tentInteriorBattleBg: './assets/backgrounds/tent_interior_battle_bg.png', // the desert forts' tents
    tentInteriorSnowBattleBg: './assets/backgrounds/tent_interior_snow_battle_bg.png', // the Panzerian outposts'
    mansionBattleBg: './assets/backgrounds/mansion_battle_bg.png', // the governor's throne hall (Darius)
    castleInteriorBattleBg: './assets/backgrounds/castle_interior_battle_bg.png', // a ruined castle's keep and armory
    shackle_breaker_theme_1: './assets/audio/music/Shackle_Breaker_Theme_1.mp3',
    shackledMarchBgm: './assets/audio/music/shackled_march.mp3',
    prologueMarch: './assets/audio/sfx/encounters/story/prologue/prologue_march.wav',
    prologueWind: './assets/audio/sfx/encounters/story/prologue/prologue_wind.wav',
    prologueMarchWind: './assets/audio/sfx/encounters/story/prologue/prologue_march_wind.mp3',   // the march with the wind 9 dB under it (90 s, both loops line up)
    doorPound: './assets/audio/sfx/encounters/door_pound.mp3',   // a fist on the hooded man's door
    bodyDrop: './assets/audio/sfx/encounters/story/prologue/body_drop.mp3',
    chainSnap: './assets/audio/sfx/encounters/story/prologue/chain_snap.mp3',
    heartbeat: './assets/audio/sfx/encounters/story/prologue/heartbeat.mp3',
    // --- ENCOUNTER AMBIENCE (loops) AND STAGE SOUNDS (see the cues in data/encounters/*.js) ---
    fireCrackle: './assets/audio/sfx/encounters/fire_crackle.wav',
    forestNight: './assets/audio/sfx/encounters/forest_night.wav',   // crickets at night: the night encounters, and the plains' own nights (BiomeModel.getNightAmbience)
    snowWind: './assets/audio/sfx/encounters/snow_wind.wav',
    obeliskHum: './assets/audio/sfx/encounters/obelisk_hum.wav',
    altarDrone: './assets/audio/sfx/encounters/story/altar_drone.wav',
    battlefieldWind: './assets/audio/sfx/encounters/battlefield_wind.wav',
    twigSnap: './assets/audio/sfx/encounters/twig_snap.mp3',
    madwomanWeep: './assets/audio/sfx/encounters/madwoman_weep.mp3',   // (tools/voice/makeMadwomanSounds.sh)
    axeBlock: './assets/audio/sfx/encounters/axe_block.mp3',   // (tools/voice/makeFrozenTownSounds.sh)
    frozenFiddle: './assets/audio/sfx/encounters/frozen_fiddle.mp3',
    stoneGrind: './assets/audio/sfx/encounters/stone_grind.mp3',
    glyphChime: './assets/audio/sfx/encounters/glyph_chime.mp3',
    gemChime: './assets/audio/sfx/encounters/gem_chime.mp3',
    chestCreak: './assets/audio/sfx/encounters/chest_creak.mp3',
    lockClick: './assets/audio/sfx/encounters/lock_click.mp3',
    chestOpen: './assets/audio/sfx/encounters/chest_open.mp3',
    chestBlast: './assets/audio/sfx/encounters/chest_blast.mp3',
    bonesRattle: './assets/audio/sfx/encounters/bones_rattle.mp3',
    arrowHit: './assets/audio/sfx/encounters/arrow_hit.mp3',
    rockThud: './assets/audio/sfx/encounters/rock_thud.mp3',
    glowSwell: './assets/audio/sfx/encounters/glow_swell.mp3',
    whispers: './assets/audio/sfx/encounters/whispers.mp3',
    // the voices (engine/voicesPlayer.js): six dark, ghostly, faint whispers, one chosen at random each time (ElevenLabs sound effects, darkened,
    // echoed and levelled with ffmpeg: tools/voice/makeWhispers.sh)
    whisper1: './assets/audio/sfx/voices/whisper_1.mp3',
    whisper2: './assets/audio/sfx/voices/whisper_2.mp3',
    whisper3: './assets/audio/sfx/voices/whisper_3.mp3',
    whisper4: './assets/audio/sfx/voices/whisper_4.mp3',
    whisper5: './assets/audio/sfx/voices/whisper_5.mp3',
    whisper6: './assets/audio/sfx/voices/whisper_6.mp3',
    // the incantations heard as an Insight is let in, one for each element (ui/revelation.js; tools/voice/makeIncantations.sh)
    ...Object.fromEntries(INSIGHT_ELEMENTS.map(el => [`incantation_${el}`, `./assets/audio/sfx/voices/incantation_${el}.mp3`])),
    hoofbeats: './assets/audio/sfx/encounters/hoofbeats.mp3',
    snowSteps: './assets/audio/sfx/encounters/snow_steps.mp3',

    //Encounters
    encounter_wounded_mutt: './assets/icons/encounters/wounded_mutt.png',
    encounter_a_disturbing_sight: './assets/icons/encounters/a_disturbing_sight.png',
    encounter_weeping_woman: './assets/icons/encounters/weeping_woman.png',   // (story/encounters/weepingWoman.js)
    encounter_frozen_trapper_patrol: './assets/icons/encounters/frozen_trapper_patrol.png',   // 4 x 2 cells of 128: his back, front, dead, walking off, grabbing, robbed, spotting you (story/encounters/frozenTrapperPatrol.js)
    encounter_legionary_patrol: './assets/icons/encounters/legionary_patrol.png',   // 4 x 2 cells of 128: his back, front, dead, walking off, grabbing, robbed, saluting (story/encounters/legionaryPatrol.js)
    encounter_bonfire: './assets/icons/encounters/bonfire.png',
    encounter_wild_hunt: './assets/icons/encounters/wild_hunt.png',
    encounter_treasure_chest: './assets/icons/encounters/treasure_chest.png',
    encounter_strange_obelisk: './assets/icons/encounters/strange_obelisk.png',
    encounterPaludisRug: './assets/icons/encounters/story/paludis_rug.png',   // the rug the cellar may be under (story/encounters/story/paludisCellar.js)
    encounterGovernorsLetter: './assets/icons/encounters/story/governors_letter.png',   // one of Darius's letters (story/encounters/story/paludisLetters.js)
    encounter_mysterious_altar: './assets/icons/encounters/story/mysterious_altar.png',
    encounter_darius_approach: './assets/icons/encounters/story/darius_approach.png',   // Darius on his knees, his back to you, as you find him
    encounter_darius_kneeling: './assets/icons/encounters/story/darius_kneeling.png',   // Darius turned to face you: only when he turns on you, right before the fight
    encounter_darius_young: './assets/icons/encounters/story/darius_young.png',   // as he was, in A Dark Truth's vision, and the king who left him
    encounter_king: './assets/icons/encounters/story/king.png',
    encounter_darius_defeated: './assets/icons/encounters/story/darius_defeated.png',
    encounter_hooded_stranger: './assets/icons/encounters/story/hooded_stranger.png',   // the Hooded Stranger, arms folded (story/encounters/story/hoodedStranger.js)   // Darius slumped over the altar (act_two)
    encounter_codey_cape: './assets/icons/encounters/story/codey_cape.png',   // the black cape in the sand cave (story/encounters/codeyCape.js)
    encounter_dry_kraken: './assets/icons/encounters/story/dry_kraken.png',   // 3 cells of 128: the sand vortex (tools/art/dryKrakenScenes.py), then twice a skull lying in the still desert (tools/art/encounterCutouts.py)
    encounter_old_gravestone: './assets/icons/encounters/old_gravestone.png',
    encounter_suspicious_merchant: './assets/icons/encounters/suspicious_merchant.png',
    encounter_crazed_shopkeeper: './assets/icons/encounters/crazed_shopkeeper.png',   // (0,0) terrified (1,0) fraying (2,0) mad (story/encounters/crazedShopkeeper.js)
    encounter_aftermath: './assets/icons/encounters/aftermath.png',
    // the encounters' poses: each stage shows its character as the dialogue has him, a scene as it unfolds (shared/story/encounterPoses.js;
    // tools/art/encounterPoses.py)
    poses_garrick: './assets/icons/encounters/poses/garrick.png',
    poses_headhunter: './assets/icons/encounters/poses/headhunter.png',
    poses_kagerou: './assets/icons/encounters/poses/kagerou.png',
    poses_osric: './assets/icons/encounters/poses/osric.png',
    poses_nikoli: './assets/icons/encounters/poses/nikoli.png',
    poses_jaeger: './assets/icons/encounters/poses/jaeger.png',
    poses_stranger: './assets/icons/encounters/poses/stranger.png',
    poses_arc_knight: './assets/icons/encounters/poses/arc_knight.png',
    poses_codey: './assets/icons/encounters/poses/codey.png',
    poses_bear: './assets/icons/encounters/poses/bear.png',
    poses_frostbitten: './assets/icons/encounters/poses/frostbitten.png',
    poses_frozen: './assets/icons/encounters/poses/frozen.png',
    poses_quicksand: './assets/icons/encounters/poses/quicksand.png',
    poses_cyclone: './assets/icons/encounters/poses/cyclone.png',
    poses_carriage: './assets/icons/encounters/poses/carriage.png',
    poses_betrayal: './assets/icons/encounters/poses/betrayal.png',
    poses_scarecrow: './assets/icons/encounters/poses/scarecrow.png',
    poses_cold: './assets/icons/encounters/poses/cold.png',
    poses_caves: './assets/icons/encounters/poses/caves.png',
    poses_outpost: './assets/icons/encounters/poses/outpost.png',
    poses_dig: './assets/icons/encounters/poses/dig.png',
    poses_found: './assets/icons/encounters/poses/found.png',
    poses_forest: './assets/icons/encounters/poses/forest.png',
    encounter_skirmish: './assets/icons/encounters/skirmish.png',   // 4 cells of 128: the clash, the Alterians' victory, the Panzerians', the fallen (story/encounters/skirmish.js)
    encounter_ruined_carriage: './assets/icons/encounters/ruined_carriage.png',   // one 128 px picture
    encounter_quicksand: './assets/icons/encounters/quicksand.png',   // the desert's hazards (story/encounters/desertHazards.js): placeholders, tools/art/desertHazards.py
    encounter_cyclone: './assets/icons/encounters/cyclone.png',
    encounter_tracks_in_the_snow: './assets/icons/encounters/tracks_in_the_snow.png',
    encounter_prologue: './assets/icons/encounters/story/prologue.png',
    encounter_peculiar_scarecrow: './assets/icons/encounters/peculiar_scarecrow.png',
    encounter_maulwurf_tunnel: './assets/icons/encounters/maulwurf_tunnel.png',   // the mouth of the Maulwurf's tunnel without the rock round it, one picture of 192 px
    encounter_cave_in: './assets/icons/encounters/cave_in.png',
    encounter_catacomb_traps: './assets/icons/encounters/catacomb_traps.png',
    encounter_catacomb_depths: './assets/icons/encounters/catacomb_depths.png',   // the vault door and the Infernus Sentinel (story/encounters/catacombDepths.js)
    // --- 1:1 ABILITY AUDIO SFX ---
    earthquake1Sfx: './assets/audio/sfx/abilities/earthquake/earthquake_1.mp3',
    earthquake2Sfx: './assets/audio/sfx/abilities/earthquake/earthquake_2.mp3',
    earthquake3Sfx: './assets/audio/sfx/abilities/earthquake/earthquake_3.mp3',
    fireballCastSfx: './assets/audio/sfx/abilities/fireball/fireball_cast.mp3',
    fireballImpactSfx: './assets/audio/sfx/abilities/fireball/fireball_impact.mp3',
    acidPoolSfx: './assets/audio/sfx/abilities/acid_pool.mp3',
    healSfx: './assets/audio/sfx/abilities/heal.mp3',
    darkMagicSFX: './assets/audio/sfx/abilities/dark_magic.mp3',
    firePunchSfx: './assets/audio/sfx/abilities/fire_punch.mp3',
    bowReleaseSfx: './assets/audio/sfx/abilities/bow_release.mp3',
    arrowImpactSfx: './assets/audio/sfx/abilities/arrow_impact.mp3',
    poisonSplashSfx: './assets/audio/sfx/abilities/poison_splash.mp3',
    shockZapSfx: './assets/audio/sfx/abilities/shock_zap.mp3',
    arcaneDartSfx: './assets/audio/sfx/abilities/arcane_dart.mp3',
    cleaveSfx: './assets/audio/sfx/abilities/cleave.mp3',
    crunchSfx: './assets/audio/sfx/abilities/crunch.mp3',
    punchSfx: './assets/audio/sfx/abilities/punch.mp3',
    restSfx: './assets/audio/sfx/abilities/rest.mp3',
    retreatSfx: './assets/audio/sfx/abilities/retreat.mp3',
    shockSfx: './assets/audio/sfx/abilities/shock.mp3',
    slashSfx: './assets/audio/sfx/abilities/slash.mp3',
    thrustSfx: './assets/audio/sfx/abilities/thrust.mp3',
    strikeSfx: './assets/audio/sfx/abilities/strike.mp3',
    eviscerateSfx: './assets/audio/sfx/abilities/eviscerate.mp3',
    spiritReapSfx: './assets/audio/sfx/abilities/spirit_reap.mp3',
    iceBoltCastSfx: './assets/audio/sfx/abilities/ice_bolt/ice_bolt_cast.mp3',
    iceBoltImpactSfx: './assets/audio/sfx/abilities/ice_bolt/ice_bolt_impact.mp3',
    clawSfx: './assets/audio/sfx/abilities/claw.mp3',
    talonStrikeSfx: './assets/audio/sfx/abilities/talon_strike.mp3',   // a diving whoosh and a raking tear (ElevenLabs)
    takeFlightSfx: './assets/audio/sfx/abilities/take_flight.mp3',     // heavy wing beats and a rising rush of air (ElevenLabs)
    pounceSfx: './assets/audio/sfx/abilities/pounce.mp3',             // a snarl and a heavy thud (ElevenLabs)
    // the Insights' newer spells (ElevenLabs, tools/voice/makeInsightSfx.sh)
    gustSfx: './assets/audio/sfx/abilities/insight/gust.mp3',
    downwindSfx: './assets/audio/sfx/abilities/insight/downwind.mp3',
    tempestSfx: './assets/audio/sfx/abilities/insight/tempest.mp3',
    stormFrontSfx: './assets/audio/sfx/abilities/insight/storm_front.mp3',
    tidalWaveSfx: './assets/audio/sfx/abilities/insight/tidal_wave.mp3',
    mendingTideSfx: './assets/audio/sfx/abilities/insight/mending_tide.mp3',
    glacialSpikeCastSfx: './assets/audio/sfx/abilities/insight/glacial_spike_cast.mp3',
    glacialSpikeImpactSfx: './assets/audio/sfx/abilities/insight/glacial_spike_impact.mp3',
    frostWardSfx: './assets/audio/sfx/abilities/insight/frost_ward.mp3',
    chainLightningSfx: './assets/audio/sfx/abilities/insight/chain_lightning.mp3',
    glassShatterSfx: './assets/audio/sfx/abilities/glass_shatter.mp3',
    lightningStrikeChargeSfx: './assets/audio/sfx/abilities/insight/lightning_strike_charge.mp3',
    lightningStrikeImpactSfx: './assets/audio/sfx/abilities/insight/lightning_strike_impact.mp3',
    immolateSfx: './assets/audio/sfx/abilities/insight/immolate.mp3',
    maelstromSfx: './assets/audio/sfx/abilities/insight/maelstrom.mp3',
    thunderstormSfx: './assets/audio/sfx/abilities/insight/thunderstorm.mp3',
    blizzardSfx: './assets/audio/sfx/abilities/insight/blizzard.mp3',
    hurricaneSfx: './assets/audio/sfx/abilities/insight/hurricane.mp3',
    mindSiphonSfx: './assets/audio/sfx/abilities/insight/mind_siphon.mp3',
    arcaneNovaSfx: './assets/audio/sfx/abilities/insight/arcane_nova.mp3',
    radianceSfx: './assets/audio/sfx/abilities/insight/radiance.mp3',
    soulHarvestSfx: './assets/audio/sfx/abilities/insight/soul_harvest.mp3',
    vineLashSfx: './assets/audio/sfx/abilities/vine_lash.mp3',
    recklessChargeApproachSfx: './assets/audio/sfx/abilities/reckless_charge/reckless_charge_approach.mp3',
    recklessChargeImpactSfx: './assets/audio/sfx/abilities/reckless_charge/reckless_charge_impact.mp3',
    waterBlastSfx: './assets/audio/sfx/abilities/water_blast.mp3',
    cleaveSfx: './assets/audio/sfx/abilities/cleave.mp3',
    wildSwingSfx: './assets/audio/sfx/abilities/wild_swing.mp3',
    purifySfx: './assets/audio/sfx/abilities/purify.mp3',
    lightShimmerSfx: './assets/audio/sfx/abilities/light_shimmer.mp3',   // glistening fairy dust: the holy abilities (Cleanse, Purify, Bless, Solar Beam)
    lightBellSfx: './assets/audio/sfx/abilities/light_bell.mp3',         // an ominous church bell: the same, as the light lands
    meteorShowerImpactSfx: './assets/audio/sfx/abilities/meteor_shower/meteor_shower_impact.mp3',
    quickStabSfx: './assets/audio/sfx/abilities/quick_stab.mp3',
    spiteCastSfx: './assets/audio/sfx/abilities/spite/spite_cast.mp3',
    rallySfx: './assets/audio/sfx/abilities/rally.mp3',
    smokeSfx: './assets/audio/sfx/abilities/smoke.mp3',
    intimidateSfx: './assets/audio/sfx/abilities/intimidate.mp3',
    
    //BATTLE STATUS AND WEATHER SFX
    poisonSfx: './assets/audio/sfx/statusEffects/poison.mp3',
    paralyzedSfx: './assets/audio/sfx/statusEffects/paralyzed.mp3',
    bleedSfx: './assets/audio/sfx/statusEffects/bleed.mp3',
    frozenSfx: './assets/audio/sfx/statusEffects/frozen.mp3',
    burnSfx: './assets/audio/sfx/statusEffects/burn.mp3',

    // --- GLOBAL MUSIC & ENVIRONMENT AUDIO ---
    plainsBattleBgm: './assets/audio/music/plains_battle_1.mp3',
    plainsBgmDay: './assets/audio/music/plains_overworld_day_1.mp3',
    plainsBgmNight: './assets/audio/music/plains_overworld_night.mp3',

    desertBattleBgm: './assets/audio/music/desert_battle_1.mp3',
    desertBgmDay: './assets/audio/music/desert_overworld_day.mp3',
    desertBgmNight: './assets/audio/music/desert_overworld_night.mp3',

    snowyMountainsBattleBgm: './assets/audio/music/snowy_mountains_battle.mp3',   // Blizzard Skirmish
    snowyMountainsBgm: './assets/audio/music/snowy_mountains_overworld.mp3',   // Frozen Wasteland, at every hour
    blightedMarchBgm: './assets/audio/music/blighted_march.mp3',   // Sunken Imperial Majesty, at every hour
    capitalBattleBgm: './assets/audio/music/capital_battle.mp3',   // Imperial Fury: fights in the Blighted March and in the capital, its castles' halls too
    castleGroundsBgm: './assets/audio/music/abandoned_town.mp3',   // the castle grounds, at every hour

    caveBattleBgm: './assets/audio/music/cave_battle_1.mp3',
    caveBgm: './assets/audio/music/cave_bgm.mp3',
    catacombsBgm: './assets/audio/music/catacombs.mp3',

    weatherFog: './assets/audio/sfx/weather_fog.wav',
    weatherRain: './assets/audio/sfx/weather_rain.wav',
    weatherRainShort: './assets/audio/sfx/weather_rain_short.mp3',
    thunderstormLoop: './assets/audio/sfx/weather_thunderstorm.mp3',   // rain, wind and thunder rolling far off, a 30 s loop (tools/voice/makeStormLoop.sh)
    // a thunderstorm's thunder, three of each by how far off it struck (engine/thunder.js; tools/voice/makeThunder.sh)
    thunderClose1: './assets/audio/sfx/thunder/close_1.mp3',
    thunderClose2: './assets/audio/sfx/thunder/close_2.mp3',
    thunderClose3: './assets/audio/sfx/thunder/close_3.mp3',
    thunderMid1: './assets/audio/sfx/thunder/mid_1.mp3',
    thunderMid2: './assets/audio/sfx/thunder/mid_2.mp3',
    thunderMid3: './assets/audio/sfx/thunder/mid_3.mp3',
    thunderFar1: './assets/audio/sfx/thunder/far_1.mp3',
    thunderFar2: './assets/audio/sfx/thunder/far_2.mp3',
    thunderFar3: './assets/audio/sfx/thunder/far_3.mp3',
    spookyWind: './assets/audio/sfx/spooky_wind.mp3',
    aDisturbingSightBgm: './assets/audio/music/a_disturbing_sight.mp3',
    poachersNightmareBgm: './assets/audio/music/poachers_nightmare.mp3',
    apexPredatorBgm: './assets/audio/music/apex_predator.mp3',
    choirOfTheDeadBgm: './assets/audio/music/choir_of_the_dead.mp3',   // the Infernus Sentinel: from the moment the statue wakes (catacombDepths.js, stage wakes) on into its fight
    dariusEncounterBgm: './assets/audio/music/darius-final-battle.mp3',   // Darius the Groveler: from the moment he turns on you (mysteriousAltar.js, stage darius_turns) on into his fight

    // --- CREATURE CRIES & DEATHS ---
    legionaryCry: './assets/audio/sfx/cries/legionary_cry.mp3',
    wolfCry: './assets/audio/sfx/cries/wolf_cry.mp3',
    snowLeopardCry: './assets/audio/sfx/cries/snow_leopard_cry.mp3',
    hawkCry: './assets/audio/sfx/cries/hawk_cry.mp3',   // the hunting hawk companion: a falling scream, synthesized
    caveSpiderCry: './assets/audio/sfx/cries/cave_spider_cry.mp3',
    dogCry: './assets/audio/sfx/cries/dog_cry.mp3',
    shackledSteedCry: './assets/audio/sfx/cries/shackled_steed_cry.mp3',
    madmanCry: './assets/audio/sfx/cries/madman_cry.mp3',
    madwomanCry: './assets/audio/sfx/cries/madwoman_cry.mp3',   // (tools/voice/makeMadwomanSounds.sh)
    magicAddictCry: './assets/audio/sfx/cries/magic_addict_cry.mp3',
    dariusCry: './assets/audio/sfx/cries/darius_cry.mp3',   // Darius the Groveler's own cry (and his death)
    sandStalkerCry: './assets/audio/sfx/cries/sand_stalker_cry.mp3',
    dogDeath: './assets/audio/sfx/deaths/dog_death.mp3',
    bearCry: './assets/audio/sfx/cries/bear_cry.mp3',       // the Bear: a deep, ferocious roar (tools/voice/makeBearSounds.sh)
    unsheathSwordSfx: './assets/audio/sfx/unsheath_sword.mp3',
    grimStagCry: './assets/audio/sfx/cries/grim_stag_cry.mp3',
    poachersNightmareCry: './assets/audio/sfx/cries/poachers_nightmare_cry.mp3',
    hollowHarvesterCry: './assets/audio/sfx/cries/hollow_harvester_cry.mp3',
    executionerCry: './assets/audio/sfx/cries/executioner_cry.mp3',
    abductorCry: './assets/audio/sfx/cries/abductor_cry.mp3',
    rotterCry: './assets/audio/sfx/cries/rotter_cry.mp3',
    duneMawCry: './assets/audio/sfx/cries/dune_maw_cry.mp3',
    scorchedVagrantCry: './assets/audio/sfx/cries/scorched_vagrant_cry.mp3',
    miragewrightCry: './assets/audio/sfx/cries/miragewright_cry.mp3',
    calcifiedCrusaderCry: './assets/audio/sfx/cries/calcified_crusader_cry.mp3',
    fulguriteConstructCry: './assets/audio/sfx/cries/fulgurite_construct_cry.mp3',
    glassGolemCry: './assets/audio/sfx/cries/glass_golem_cry.mp3',
    tigerCry: './assets/audio/sfx/cries/tiger_cry.mp3',   // the Panzerian halls' foes (tools/voice/makeHallsCries.sh)
    beastHandlerCry: './assets/audio/sfx/cries/beast_handler_cry.mp3',
    warConstructCry: './assets/audio/sfx/cries/war_construct_cry.mp3',
    slagFiendCry: './assets/audio/sfx/cries/slag_fiend_cry.mp3',
    hangingShroudCry: './assets/audio/sfx/cries/hanging_shroud_cry.mp3',
    thunderLocustCry: './assets/audio/sfx/cries/thunder_locust_cry.mp3',
    shadyMerchantCry: './assets/audio/sfx/cries/shady_merchant_cry.mp3',
    skeletalWarriorCry: './assets/audio/sfx/cries/skeletal_warrior_cry.mp3',
    floatingSkullCry: './assets/audio/sfx/cries/floating_skull_cry.mp3',
    frozenTrapperCry: './assets/audio/sfx/cries/frozen_trapper_cry.mp3',
    frostbittenWarriorCry: './assets/audio/sfx/cries/frostbitten_warrior_cry.mp3',
    rimeHermitCry: './assets/audio/sfx/cries/rime_hermit_cry.mp3',
    panzerkamferCry: './assets/audio/sfx/cries/panzerkamfer_cry.mp3',
    watchmanCry: './assets/audio/sfx/cries/watchman_cry.mp3',
    ancientCultistCry: './assets/audio/sfx/cries/ancient_cultist_cry.mp3',   // the skeletal cultist's own (tools/voice/makeCultistCry.sh)
    // --- UI SFX ---
    diceTick: './assets/audio/sfx/ui/dice_tick.mp3',
    hoverTick: './assets/audio/sfx/ui/hover_tick.mp3',
    cinematicBoom: './assets/audio/sfx/ui/cinematic_boom.mp3',
    cinematicBoomCancel: './assets/audio/sfx/ui/cinematic_boom_cancel.mp3',
    craftingSuccess: './assets/audio/sfx/ui/crafting_success.mp3',
    coinsJingle: './assets/audio/sfx/ui/coins_jingle.mp3',
    pickupSound: './assets/audio/sfx/ui/pickup_sound.mp3',
    uiClick: './assets/audio/sfx/ui/ui_click.mp3',




    ambushColdBreath: './assets/audio/sfx/ui/ambush_cold_breath.mp3',
    battleStart: './assets/audio/sfx/ui/battle_start.mp3',
    
};

let sceneManager;
let gameLoop;

// The canvas draws with these fonts, so wait for them (or give up after a few seconds: the fallback fonts still read fine)
const FONT_FACES = ['600 64px "Cormorant Garamond"', '700 40px "Cormorant Garamond"', '400 32px "Barlow"', '500 32px "Barlow"', '600 32px "Barlow"', 'italic 400 28px "Barlow"', '400 28px "DM Mono"'];
const loadFonts = () => Promise.race([
    Promise.all(FONT_FACES.map(face => document.fonts.load(face))),
    new Promise(resolve => setTimeout(resolve, 5000))
]).catch(err => console.warn('[main] Fonts could not be loaded:', err));

// what the login screen is made of: loaded alone, before the rest, and waited for
const LOGIN_ASSETS = ['title_bg'];
// ... and what comes straight after it: the studio's screen (its picture, its gong, the title's music, which starts on it) and the picture of the item on the first loading
// screen, which is another each time: it is chosen now, so that only its one sheet has to be in by then, not all of them
const SOON_ASSETS = [STUDIO.picture, STUDIO.gong, ...splashSheets(bootSplash()), STUDIO.music];
const LOGIN_WAIT_MS = 12000;   // (at most: a player on a very slow line logs in over a dark page rather than wait any longer)

async function initialize() {
    const fontsReady = loadFonts();
    // 0. Log in / create an account BEFORE the game starts (no boot screen, no canvas yet). The assets download in the background meanwhile,
    //    so by the time the player is through the login the boot screen usually has nothing left to wait for.
    const assetsReady = assetLoader.loadAll(ASSET_MANIFEST, LOGIN_ASSETS, SOON_ASSETS).catch(err => console.error('[main] Asset loading failed:', err));
    await Promise.race([Promise.all([fontsReady, assetLoader.firstReady]), new Promise(resolve => setTimeout(resolve, LOGIN_WAIT_MS))]);
    document.getElementById('starting')?.remove();
    await runAuthGate();

    await fontsReady;

    // 1. Link the AudioManager to the loader so it can fetch decoded audio buffers
    audioManager.init(assetLoader);
    // the login's button was the click a browser wants before it lets a page sound: the studio's gong and the title's music need no other
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) audioManager._unlockAudioContext();

    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d'); // <-- Grab the context here to apply scaling

    // The canvas always draws at the game's own 1920x1080; CSS stretches it to fit the window (styles.css).
    // It used to be multiplied by window.devicePixelRatio. On a laptop with Windows display scaling at 125% or 150% that drew 1.6x to 2.3x the pixels
    // every frame (for nothing: the browser shrank it back to the screen), and the mouse no longer lined up, since input and many screens read
    // canvas.width as the 1920-wide game space.
    canvas.width = CONFIG.CANVAS_WIDTH;
    canvas.height = CONFIG.CANVAS_HEIGHT;
    ctx.imageSmoothingEnabled = false;

    // Is the browser drawing with the graphics card? Without it, Light graphics (Settings > Display, 'auto') keeps the game playable, and the
    // title screen tells the player how to get the card back (engine/graphics.js)
    graphics.detect();
    graphics.applyTo(ctx);


    // 2. Initialize SceneManager and GameLoop FIRST so the Boot screen can render
    sceneManager = new SceneManager(canvas, assetLoader, CONFIG);

    gameLoop = new GameLoop(
        (deltaTime) => sceneManager.update(deltaTime),
        (interpolation, totalTime) => sceneManager.render(interpolation, totalTime)
    );

    sceneManager.debugOverlayRenderer.loop = gameLoop;   // the debug overlay ("~") reads the loop's frame timing

    // 3. START the game loop! The Boot screen will begin drawing immediately.
    gameLoop.start();

    // 4. The assets (Images AND Audio) started loading in step 0; the Boot screen shows the progress until they are all in
    await assetsReady;
}

initialize();

window.gameState = gameState; // Expose for console debugging
