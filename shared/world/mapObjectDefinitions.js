import { FENCE_FRAMES, FENCE_CONNECT_KEY } from './fenceConnections.js';
import { ENTITY_DEFINITIONS } from '../characters/entityDefinitions.js';
import { LURKERS, LURKER_FACES } from '../story/encounters/houseLurkers.js';

/* A fallen soldier's footprint: the 2 x 2 tiles its picture covers, the anchor's and the row above it. */
const BODY_HITBOX = { xOffset: 0, yOffset: -1, w: 2, h: 2 };
/* The gravestone's body, shared by TOMBSTONE and OLD_GRAVESTONE below: one sprite, one footprint, one hitbox, so nothing on screen tells the two apart. */
const GRAVESTONE = { sheet: 'objTombstone', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } };

/* A fence piece's body: 32 frames on one sheet, the right one picked by the renderer from the neighbouring fences (fenceConnections.js). */
const WOODEN_FENCE = { sheet: 'objWoodenFence', spriteX: 0, spriteY: 0, width: 1, height: 1, frames: FENCE_FRAMES, connects: FENCE_CONNECT_KEY, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } };

/* An NPC standing in the world is the character entity itself: it takes the overworld sheet of that entity (ENTITY_DEFINITIONS[entityId].spriteOverworld, the sheet the
   creature walks and runs from) and shows the idle animation of that sheet, rows 0-3 (South, East, North, West), in the direction `facing`. `row` is that row's index within the idle block (0 = the first row
   of the sheet while the idle block starts there), worked out here so it can be read at a glance and checked by a test; MapRenderer.drawCharacterObject draws that row.
   `more`: { lying: true } it lies on the ground instead, as its fall leaves it (its sheet's `<sheet>Death`). */
const IDLE_ROW_OF = { DOWN: 0, RIGHT: 1, UP: 2, LEFT: 3 };
const npcBody = (entityId, facing = 'DOWN', more = {}) => {
    const entity = ENTITY_DEFINITIONS[entityId];
    if (!entity || !entity.spriteOverworld) throw new Error(`[mapObjectDefinitions] an NPC needs a character entity with an overworld sheet, got "${entityId}"`);
    return { character: { entity: entityId, sheet: entity.spriteOverworld, facing, row: IDLE_ROW_OF[facing], ...more }, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } };
};
/* a 64 x 64 drawing that stands on one cell, over the middle of it */
const wide = (sheet, more = {}) => ({ sheet, spriteX: 0, spriteY: 0, width: 2, height: 2, spriteDx: -16, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, ...more });

/* a building of the villages: in the snow it is Panzeria's own (tools/art/frozenTowns.py), on the same ground and with its door in the same place */
const snowy = (sheet) => ({ default: sheet, SNOWY_MOUNTAINS: `${sheet}Snow` });
/* a house burnt down (Aschfeld: world/frozenTowns.js): nobody goes in any more */
const burnt = (sheet) => ({ sheet, spriteX: 0, spriteY: 0, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 2, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] });
const folk = { interaction: { type: 'ENCOUNTER', id: 'frozen_folk' } };

const shroomLight = (radius, maxAlpha) => ({ hasLight: true, radius, color: '90, 235, 200', tint: 0.5, maxAlpha, flickerSpeed: 0.01, flickerAmp: 0.25 });

const SLAB = { spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } };
const glassCrag = (sheet, w, h) => ({ sheet, spriteX: 0, spriteY: 0, width: w, height: h, isSolid: true, isGround: false, isAnchor: true, blocksLight: 3,
    hitboxes: [{ xOffset: 0, yOffset: -1, w, h: 2 }], clearance: { left: 1, right: w, up: h - 1, down: 1 } });
/* a great tree the hanged are in: 7 cells across and 8 high as it is drawn; it stands on 5, its trunk on 3, a cell up from its lowest root */
const hangingTree = (sheet) => ({ sheet, spriteX: 0, spriteY: 0, width: 5, height: 8, frames: 8, speed: 0.4, offbeat: true, rootBand: 36, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 1, yOffset: -1, w: 3, h: 2 } });
/* the altar, and, in the governor's mansion, what stands in its place at the head of the hall: the king's empty throne */
const ALTAR_SHEET = { default: 'objMysteriousAltar', MANSION_INTERIOR: 'objKingsThrone' };
export const MAP_OBJECTS_DEFINITIONS = {
    // --- GROUND DECORATION ---
    GRASS_COVERAGE_1: { sheet: 'objGrassCoverage1', spriteX: 6, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    GRASS_COVERAGE_2: { sheet: 'objGrassCoverage2', spriteX: 7, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    GRASS_COVERAGE_3: { sheet: 'objGrassCoverage3', spriteX: 8, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    // withered tufts: the blight round the capital (biome CAPITAL_BLIGHT)
    BLIGHT_GRASS_1: { sheet: 'objBlightGrass1', spriteX: 6, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    BLIGHT_GRASS_2: { sheet: 'objBlightGrass2', spriteX: 7, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    BLIGHT_GRASS_3: { sheet: 'objBlightGrass3', spriteX: 8, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    TULIPS_ORANGE: { sheet: 'objTulipsOrange', spriteX: 1, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'plant_fibers', amount: 1 } },
    TULIPS_WHITE: { sheet: 'objTulipsWhite', spriteX: 2, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'plant_fibers', amount: 1 } },
    TULIPS_RED: { sheet: 'objTulipsRed', spriteX: 3, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'plant_fibers', amount: 1 } },
    
    // --- UPDATED: SMALL ROCKS WITH PICKUP ---
    SMALL_ROCKS_1: { sheet: { default: 'objSmallRocks1', DESERT: 'objSmallRocks1Desert', SNOWY_MOUNTAINS: 'objSmallRocks1Snow', DESERT_CAVE_INTERIOR: 'objSmallRocks1Desert', ICE_CAVE_INTERIOR: 'objSmallRocks1Snow', CRATERS: 'objSmallRocks1Crater', NAMUH_WASTES: 'objSmallRocks1Wastes', MARIONETTE_FOREST: 'objSmallRocks1Swamp' }, spriteX: 4, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'stone', amount: 1 } },
    SMALL_ROCKS_2: { sheet: { default: 'objSmallRocks2', DESERT: 'objSmallRocks2Desert', SNOWY_MOUNTAINS: 'objSmallRocks2Snow', DESERT_CAVE_INTERIOR: 'objSmallRocks2Desert', ICE_CAVE_INTERIOR: 'objSmallRocks2Snow', CRATERS: 'objSmallRocks2Crater', NAMUH_WASTES: 'objSmallRocks2Wastes', MARIONETTE_FOREST: 'objSmallRocks2Swamp' }, spriteX: 5, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'stone', amount: 1 } },
    SMALL_ROCKS_3: { sheet: { default: 'objSmallRocks3', DESERT: 'objSmallRocks3Desert', SNOWY_MOUNTAINS: 'objSmallRocks3Snow', DESERT_CAVE_INTERIOR: 'objSmallRocks3Desert', ICE_CAVE_INTERIOR: 'objSmallRocks3Snow', CRATERS: 'objSmallRocks3Crater', NAMUH_WASTES: 'objSmallRocks3Wastes', MARIONETTE_FOREST: 'objSmallRocks3Swamp' }, spriteX: 10, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'stone', amount: 1 } },
    /* FLINT: a dark nodule with a chalky tan rind. Walk over it (or face it and interact) to pick up 1 flint. Generates on the dirt (LAYER_1) of the plains and the snowy mountains, see biomeDefinitions. */
    FLINT_ROCK: { sheet: { default: 'objFlintRock', SNOWY_MOUNTAINS: 'objFlintRockSnow', ICE_CAVE_INTERIOR: 'objFlintRockSnow' }, spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'flint', amount: 1 } },
    STICK: { sheet: 'objStick', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'soft_wood', amount: 1, lootTableId: 'stick_wood' } /* a stick is soft wood, or hard wood one time in four (see LootTableDefinitions.stick_wood) */ },
    // ----------------------------------------

    SAND_DUNE_1: { sheet: 'objSandDune1', spriteX: 6, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'sand', amount: 1 } },
    SAND_DUNE_2: { sheet: 'objSandDune2', spriteX: 7, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'sand', amount: 1 } },
    SAND_DUNE_3: { sheet: 'objSandDune3', spriteX: 8, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'sand', amount: 1 } },
    DESERT_SKULL: { sheet: 'objDesertSkull', spriteX: 3, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'bone', amount: 1 } },
    BONE_PILE: { sheet: 'objBonePile', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'bone', amount: 1 } },

    // --- BUILDINGS ---
    /* The houses are painted on a 32 px grid with the door gap (one door wide, 1.5 tiles tall, down to the bottom edge) cut into the front wall; the door object (HOUSE_DOOR_WOODEN / WORKSHOP_DOOR)
       is placed in that gap by the yard (structures.js). The object's cell is the bottom-left tile of the sprite. Only the walls are solid: the bottom two rows, except the gap, whose own
       door object is the way in (the one cell above it is wall). The roof rows above are not solid, so you can walk behind a house and it draws over you. */
    ABANDONED_HOUSE_1: { sheet: snowy('objAbandonedHouse1'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 2, h: 2 } /* the wall left of the door */, { xOffset: 2, yOffset: -1, w: 1, h: 1 } /* the wall above the door */, { xOffset: 3, yOffset: -1, w: 2, h: 2 } /* the wall right of the door */] },
    /* the stone-walled house: the same size, door gap and walls as ABANDONED_HOUSE_1, with fieldstone instead of planks. Dark, like every house but the blacksmith's
       (it was the lit workshop once; villages no longer build it, but the ones already in a world stay, unlit) */
    ABANDONED_STONE_HOUSE: { sheet: snowy('objAbandonedStoneHouse'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 2, h: 2 }, { xOffset: 2, yOffset: -1, w: 1, h: 1 }, { xOffset: 3, yOffset: -1, w: 2, h: 2 }] },
    /* the workshop: a main gable (5 wide, with the door) and a lower side wing (3 wide) */
    CRAFTING_HOUSE: { sheet: snowy('objCraftingHouse'), spriteX: 5, spriteY: 7, width: 7, height: 6, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 2, h: 2 }, { xOffset: 2, yOffset: -1, w: 1, h: 1 }, { xOffset: 3, yOffset: -1, w: 4, h: 2 } /* the wall right of the door, wing included */] },
    /* the blacksmith's house: house A's size and door gap in fieldstone under a slate roof; its door (the blacksmith's door art) leads into the workshop with every crafting
       station, where the Hooded Stranger lives. The only lit house: its window glows and its chimney smoulders (in the art), and it gives off a warm light at the window,
       on the ground before it (the wall itself blocks light) and above the chimney (`lights` on ABANDONED_SMITHY: tiles from its top left) */
    /* the castle town's house (castleLayout.js): the abandoned house's size, door gap and walls, in the keep's gothic stone under slate */
    CASTLE_TOWNHOUSE: { sheet: 'objCastleTownhouse', spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 2, h: 2 }, { xOffset: 2, yOffset: -1, w: 1, h: 1 }, { xOffset: 3, yOffset: -1, w: 2, h: 2 }] },
    /* and seen from the side (its long wall to the south): sealed, no door, the whole wall solid; Left / Right differ in where the chimney, dormer and windows are */
    CASTLE_TOWNHOUSE_LEFT: { sheet: 'objCastleTownhouseLeft', spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    CASTLE_TOWNHOUSE_RIGHT: { sheet: 'objCastleTownhouseRight', spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    /* A ruined castle's tall pieces (castleSites.js writes them, tools/art/castleObjects.py draws their sheets). Nothing about them is solid but the keep:
       a tower and the gatehouse stand over cells the castle's levels already wall in (a tower is walked through along its wall, the gatehouse's arch walked
       under). CASTLE_TOWER_n: one frame of the tower sheet each (0 a door on the ground, 1 none, 2-4 its foot stopping where a wall runs south of it),
       4 x 15 tiles, standing on its footprint's last row and drawn 28 px lower, so its foot hangs into the row below as a wall's face does.
       CASTLE_KEEP: 20 x 22, on the last row of its footprint (20 x 10, all solid). CASTLE_GATEHOUSE: 6 x 11, on the gate's face row; two frames, 0 open, 1 its portcullis down: the renderer shows
       the closed one while that gate is shut (castleGate: WorldManager.castleGatesShut, which also bars the way through; all open for now). */
    CASTLE_TOWER_0: { sheet: 'objCastleTower', spriteX: 0, spriteY: 0, width: 4, height: 15, frames: 5, frame: 0, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    CASTLE_TOWER_1: { sheet: 'objCastleTower', spriteX: 0, spriteY: 0, width: 4, height: 15, frames: 5, frame: 1, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    CASTLE_TOWER_2: { sheet: 'objCastleTower', spriteX: 0, spriteY: 0, width: 4, height: 15, frames: 5, frame: 2, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    CASTLE_TOWER_3: { sheet: 'objCastleTower', spriteX: 0, spriteY: 0, width: 4, height: 15, frames: 5, frame: 3, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    CASTLE_TOWER_4: { sheet: 'objCastleTower', spriteX: 0, spriteY: 0, width: 4, height: 15, frames: 5, frame: 4, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    // (its footprint all solid but its door, columns 9 and 10 of its last row: CASTLE_KEEP_DOOR stands there)
    CASTLE_KEEP: { sheet: 'objCastleKeep', spriteX: 0, spriteY: 0, width: 20, height: 22, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -9, w: 20, h: 9 }, { xOffset: 0, yOffset: 0, w: 9, h: 1 }, { xOffset: 11, yOffset: 0, w: 9, h: 1 }] },
    /* the keep's great door (tools/art/castleKeepDoor.py: cut out of the keep's own art, then its leaves swinging in): 2 x 4, standing on the terrace
       before the keep and drawn a cell higher (spriteDy -32) over the painted door, its hitbox the door's two cells; stepping in opens it and leads
       into the keep's hall (KEEP_INTERIOR). Out again, you stand on the terrace (returnDy 0: the row it stands on). */
    CASTLE_KEEP_DOOR: { sheet: 'objCastleKeepDoor', spriteX: 0, spriteY: 0, width: 2, height: 4, frames: 4, speed: 0.17, spriteDy: -32, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'KEEP_INTERIOR', returnDy: 0, isRepeatable: true } },
    /* Darius's mansion in the middle of Vicus Paludis (world/paludis.js; art tools/art/mansion.py, PixelLab): 12 x 11, its last three rows solid but for the door,
       columns 5 and 6 of the last. Its door is cut from the same picture, its leaves swinging in: into his hall (MANSION_INTERIOR). */
    PALUDIS_MANSION: { sheet: 'objPaludisMansion', spriteX: 0, spriteY: 0, width: 12, height: 11, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -2, w: 12, h: 2 }, { xOffset: 0, yOffset: 0, w: 5, h: 1 }, { xOffset: 7, yOffset: 0, w: 5, h: 1 }] },
    PALUDIS_MANSION_DOOR: { sheet: 'objPaludisMansionDoor', spriteX: 0, spriteY: 0, width: 2, height: 3, frames: 4, speed: 0.17, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'MANSION_INTERIOR', isRepeatable: true } },
    PALUDIS_MANSION_DOOR_BARRED: { sheet: 'objPaludisMansionDoor', spriteX: 0, spriteY: 0, width: 2, height: 3, frames: 4, frame: 0, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },   // (while its guards stand)
    /* the mansion's cellar: a trapdoor in the floor of one of four houses, under a rug (generators/quietHouseGenerator.js, story/encounters/story/paludisCellar.js). It leads
       into a tunnel beneath the square (generators/cellarGenerator.js), whose steps come up in the mansion: _EXIT, back up into the house (`returnDy`: below the trapdoor); _STAIRS, on
       into the same rooms as the front door (`through`: SceneManager, MansionGenerator.cellarSpawn); _TOP, the trapdoor there, and the way back down (`below`: always back by it). PALUDIS_RUG: the rug as it lies in every house that may have it, while it is looked for (_STILL: at any other time, only a rug); _ASIDE: pulled off bare boards */
    PALUDIS_CELLAR: { sheet: 'objPaludisCellar', frames: 2, frame: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'PALUDIS_CELLAR_TUNNEL', returnDy: 1, isRepeatable: true, walkIn: true } },
    PALUDIS_CELLAR_EXIT: { sheet: 'objPaludisSteps', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true } },
    PALUDIS_CELLAR_STAIRS: { sheet: 'objPaludisSteps', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'MANSION_INTERIOR', through: 'PALUDIS_MANSION_DOOR', isRepeatable: true, walkIn: true } },
    PALUDIS_CELLAR_TOP: { sheet: 'objPaludisCellar', frames: 2, frame: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 },
        interaction: { type: 'WARP', id: 'exit_interior', below: true, isRepeatable: true, walkIn: true } },
    MANSION_DOOR_BARRED: { sheet: 'objHouseExitDoor', spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, frame: 0, isSolid: true, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 1 } },   // (its front doors from inside, while its guards stand)
    PALUDIS_RUG: { sheet: 'objRugGreen', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 }, interaction: { type: 'ENCOUNTER', id: 'paludis_rug', triggerRadius: 1, sameRoom: true } },
    PALUDIS_RUG_STILL: { sheet: 'objRugGreen', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 } },
    PALUDIS_RUG_ASIDE: { sheet: 'objPaludisCellar', frames: 2, frame: 1, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    // the governor's guards before its doors, by number (world/paludis.js GUARDS): one in three is a watchman (story/encounters/story/paludis.js fights them)
    ...Object.fromEntries(Array.from({ length: 18 }, (_, i) => [`PALUDIS_GUARD_${i + 1}`, npcBody(i % 3 === 2 ? 'WATCHMAN' : 'LEGIONARY', 'DOWN')])),
    // in the houses that are searched (generators/quietHouseGenerator.js): the table with the governor's letter on it, and once it has been taken
    PALUDIS_TABLE_LETTER: { sheet: 'objPaludisTableLetter', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'paludis_letter', isRepeatable: true } },
    PALUDIS_TABLE_READ: { sheet: 'objTableLong', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    CASTLE_GATEHOUSE: { sheet: 'objCastleGatehouse', spriteX: 0, spriteY: 0, width: 6, height: 11, frames: 2, frame: 0, castleGate: 'outer', isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    /* the Panzerian war outpost's own towers and gatehouse (world/outpostSites.js; art tools/art/outpostArt.py, PixelLab): stone of many greys
       and blue-greys bound in iron, spiked, the horde's blue, white and gold tiger-claw banners. OUTPOST_TOWER_n: 3 x 6 on its 3 x 3 footprint's
       last row (the footprint raised to the wall's level, over the wall's outer two cells and a cell proud of it), solid, its foot 28 px into the
       row below as a wall's face's is, so its face runs down into the wall's beside it; n: the columns (bits 1, 2, 4) where the wall-walk runs on
       south from it, its foot cut away there so the walk meets it. The gatehouse in three pieces on the south
       wall's last row, each 2 x 6, their foot 28 px into the row below as the wall's face's is: OUTPOST_GATE_L and _R its piers (solid over the
       wall's depth: the walk ends at them), OUTPOST_GATE_M its gateway, the opening under the portcullis clear so whoever walks through shows. */
    OUTPOST_TOWER_0: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 0, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_1: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 1, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_2: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 2, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_3: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 3, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_4: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 4, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_5: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 5, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_6: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 6, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_TOWER_7: { sheet: 'objOutpostTower', spriteX: 0, spriteY: 0, width: 3, height: 6, frames: 8, frame: 7, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 3, h: 3 } },
    OUTPOST_GATE_L: { sheet: 'objOutpostGatehouse', spriteX: 0, spriteY: 0, width: 2, height: 6, frames: 3, frame: 0, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 2, h: 3 } },
    OUTPOST_GATE_M: { sheet: 'objOutpostGatehouse', spriteX: 0, spriteY: 0, width: 2, height: 6, frames: 3, frame: 1, spriteDy: 28, isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    OUTPOST_GATE_R: { sheet: 'objOutpostGatehouse', spriteX: 0, spriteY: 0, width: 2, height: 6, frames: 3, frame: 2, spriteDy: 28, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 2, h: 3 } },
    // the inner ward's smaller gatehouse (castle_gatehouse_inner_obj.png, 4 x 8), on the inner wall's last row, the flight up ending at the foot of its arch;
    // two frames like the gatehouse's (closed while the inner gate is shut: WorldManager.castleGatesShut('inner'))
    CASTLE_GATEHOUSE_INNER: { sheet: 'objCastleGatehouseInner', spriteX: 0, spriteY: 0, width: 4, height: 8, frames: 2, frame: 0, castleGate: 'inner', isSolid: false, isGround: false, isAnchor: true, hitboxes: [] },
    /* the castle's armory (tools/art/castleTownVariants.py, ARMORY), one in every castle: 11 x 9 (a round stair turret on its right corner), a front view like the town house, its walls the bottom two rows,
       solid but for the door gap in column 5 (its CASTLE_DOOR stands there; the one cell above the door is wall) */
    CASTLE_ARMORY: { sheet: 'objCastleArmory', spriteX: 0, spriteY: 0, width: 11, height: 9, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }, { xOffset: 5, yOffset: -1, w: 1, h: 1 }, { xOffset: 6, yOffset: -1, w: 5, h: 2 }] },
    /* the castle town's other houses (tools/art/castleTownVariants.py): side views, sealed, the whole wall (the bottom two rows) solid. NARROW 3 x 5, HALL 7 x 5,
       TALL 4 x 6 (two storeys), TOWER 4 x 7 (a tower house), ROW 6 x 5 (two houses as one), RUIN 5 x 5 (fallen in at one end) */
    CASTLE_HOUSE_NARROW: { sheet: 'objCastleHouseNarrow', spriteX: 0, spriteY: 0, width: 3, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 3, h: 2 }] },
    CASTLE_HOUSE_HALL: { sheet: 'objCastleHouseHall', spriteX: 0, spriteY: 0, width: 7, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 7, h: 2 }] },
    CASTLE_HOUSE_TALL: { sheet: 'objCastleHouseTall', spriteX: 0, spriteY: 0, width: 4, height: 6, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 4, h: 2 }] },
    CASTLE_HOUSE_TOWER: { sheet: 'objCastleHouseTower', spriteX: 0, spriteY: 0, width: 4, height: 7, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 4, h: 2 }] },
    CASTLE_HOUSE_ROW: { sheet: 'objCastleHouseRow', spriteX: 0, spriteY: 0, width: 6, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 6, h: 2 }] },
    CASTLE_HOUSE_RUIN: { sheet: 'objCastleHouseRuin', spriteX: 0, spriteY: 0, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    /* the castle town's market (tools/art/castleMarket.py): wooden shop stands, 3 x 3 (their counter and the row behind it solid, the awning over it walked
       under), the same seen from behind (BACK) and from the side (SIDE_E: its counter facing east, SIDE_W: west; 2 x 3, its bottom 2 x 2 solid), the square's
       well (2 x 3, its bottom 2 x 2 solid), and wheelbarrows (2 x 2 sprites, the barrow's body the bottom row, solid) */
    MARKET_STALL_BACK: { sheet: 'objMarketStallBack', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    MARKET_STALL_SIDE_E: { sheet: 'objMarketStallSideE', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 } },
    MARKET_STALL_SIDE_W: { sheet: 'objMarketStallSideW', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 } },
    MARKET_WELL: { sheet: 'objMarketWell', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 } },
    WHEELBARROW_1: { sheet: 'objWheelbarrow1', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    WHEELBARROW_2: { sheet: 'objWheelbarrow2', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    WHEELBARROW_3: { sheet: 'objWheelbarrow3', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    MARKET_STALL_1: { sheet: 'objMarketStall1', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    MARKET_STALL_2: { sheet: 'objMarketStall2', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    MARKET_STALL_3: { sheet: 'objMarketStall3', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    ABANDONED_SMITHY: { sheet: snowy('objAbandonedSmithy'),
        lights: [
            { hasLight: true, dx: 1.35, dy: 4.15, radius: 2.4, maxAlpha: 0.5, color: '255, 165, 75', flickerAmp: 0.14, flickerSpeed: 0.07 },
            { hasLight: true, dx: 1.35, dy: 5.1, radius: 2.2, maxAlpha: 0.42, color: '255, 160, 70', flickerAmp: 0.14, flickerSpeed: 0.07 },
            { hasLight: true, dx: 3.45, dy: 1.0, radius: 1.8, maxAlpha: 0.45, color: '255, 115, 45', flickerAmp: 0.35, flickerSpeed: 0.12 },
        ], spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 2, h: 2 }, { xOffset: 2, yOffset: -1, w: 1, h: 1 }, { xOffset: 3, yOffset: -1, w: 2, h: 2 }] },
    /* THE SIDE VIEWS: the same houses seen from the side, for the plots beside a north-south road (the gable with the door faces the road, so only the long wall shows). They have no
       door: the whole wall (the bottom two rows) is solid and the house is a sealed shell. Left / Right differ only in where the chimney and the windows are. Each is as tall as its front view. */
    ABANDONED_HOUSE_1_LEFT: { sheet: snowy('objAbandonedHouse1Left'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    ABANDONED_HOUSE_1_RIGHT: { sheet: snowy('objAbandonedHouse1Right'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    ABANDONED_STONE_HOUSE_LEFT: { sheet: snowy('objAbandonedStoneHouseLeft'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    ABANDONED_STONE_HOUSE_RIGHT: { sheet: snowy('objAbandonedStoneHouseRight'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    ABANDONED_SMITHY_LEFT: { sheet: snowy('objAbandonedSmithyLeft'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    ABANDONED_SMITHY_RIGHT: { sheet: snowy('objAbandonedSmithyRight'), spriteX: 5, spriteY: 7, width: 5, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 2 }] },
    /* the village stable: the houses' scale (their wall height, planks and thatch), only longer: 8 x 5 (its wall about 6.5 tiles, with the houses' soft
       shadow at its foot in the margin either side), a row of empty horse stalls with shut half-doors. Not entered: the whole front is solid */
    STABLE: { sheet: snowy('objStable'), spriteX: 5, spriteY: 7, width: 8, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 8, h: 2 }] },
    /* a Panzerian village's mead hall (structures.js MEAD_HALL_SPEC): log walls hung with shields, a second gable over the first; the door in the middle of it (MEAD_HALL_DOOR) */
    MEAD_HALL: { sheet: 'objMeadHall', spriteX: 5, spriteY: 7, width: 9, height: 7, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 4, h: 2 }, { xOffset: 4, yOffset: -1, w: 1, h: 1 }, { xOffset: 5, yOffset: -1, w: 4, h: 2 }] },
    CRAFTING_HOUSE_LEFT: { sheet: snowy('objCraftingHouseLeft'), spriteX: 5, spriteY: 7, width: 6, height: 6, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 6, h: 2 }] },
    CRAFTING_HOUSE_RIGHT: { sheet: snowy('objCraftingHouseRight'), spriteX: 5, spriteY: 7, width: 6, height: 6, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, hitboxes: [{ xOffset: 0, yOffset: -1, w: 6, h: 2 }] },

    // --- STRUCTURES / FENCES ---
    /* The wooden fence: six names for one connecting piece (a post with rails towards its neighbours, see fenceConnections.js). The names stay so
       the yards in structures.js keep reading like a plan (H a straight run along, V down, four corners); the picture is chosen from the neighbours. */
    WOODEN_FENCE_H: WOODEN_FENCE,
    WOODEN_FENCE_V: WOODEN_FENCE,
    WOODEN_FENCE_TL_CORNER: WOODEN_FENCE,
    WOODEN_FENCE_TR_CORNER: WOODEN_FENCE,
    WOODEN_FENCE_BL_CORNER: WOODEN_FENCE,
    WOODEN_FENCE_BR_CORNER: WOODEN_FENCE,
    /* A fence piece that has come down: a snapped post and a rail in the grass. It does not connect to anything. */
    WOODEN_FENCE_FALLEN: { sheet: 'objWoodenFenceFallen', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },

    // --- INTERACTABLES & OBSTACLES ---
    /* BOULDERS: mined with a pickaxe (equipped, like an axe for a tree) for 3 stone, and the boulder is gone. Without a pickaxe they are plain solid rocks and show no prompt. */
    BOULDER_1: { sheet: 'objBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    BOULDER_2: { sheet: 'objBoulder2', spriteX: 1, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    SNOWY_BOULDER_1: { sheet: 'objSnowyBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    SNOWY_BOULDER_2: { sheet: 'objSnowyBoulder2', spriteX: 1, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    // --- THE CRATERS (biome CRATERS, tools/art/craterTileset.py; landPlan.js puts them): the fallen stones, light still in their cracks, and spires of broken rock
    METEORITE_ROCK_1: { sheet: 'objMeteoriteRock1', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 },
        light: { hasLight: true, radius: 4, color: '150, 96, 235', tint: 0.8, maxAlpha: 0.75, flickerSpeed: 0.02, flickerAmp: 0.5 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'iron_ore', amount: 3, duration: 3.5 } },
    METEORITE_ROCK_2: { sheet: 'objMeteoriteRock2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        light: { hasLight: true, radius: 2.6, color: '150, 96, 235', tint: 0.8, maxAlpha: 0.65, flickerSpeed: 0.02, flickerAmp: 0.4 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'iron_ore', amount: 1, duration: 2.5 } },
    CRATER_BOULDER_1: { sheet: 'objCraterBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    CRATER_BOULDER_2: { sheet: 'objCraterBoulder2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    WASTES_BOULDER_1: { sheet: 'objWastesBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    WASTES_BOULDER_2: { sheet: 'objWastesBoulder2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    SWAMP_BOULDER_1: { sheet: 'objSwampBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    SWAMP_BOULDER_2: { sheet: 'objSwampBoulder2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    // the Marionette Forest's (tools/art/marionetteTileset.py): the trees the hanged are in, sewn into their sacks, two to four to a tree (which drawing: treeArt.js; each
    // keeps its own time: `offbeat`). Nobody cuts them down. In a few one is not dead (AWAKE_: encounters/hangingShroud.js, within 2 tiles); after it, the same tree with him
    // hanging still (QUIET_) or gone (CUT_). And reeds about the bogs.
    MARIONETTE_TREE: hangingTree('objMarionette_1'),
    AWAKE_MARIONETTE_TREE: { ...hangingTree('objMarionetteAwake_1'), frames: 16, speed: 0.11, interaction: { type: 'ENCOUNTER', id: 'hanging_shroud', triggerRadius: 2 } },
    QUIET_MARIONETTE_TREE: hangingTree('objMarionetteQuiet_1'),
    CUT_MARIONETTE_TREE: hangingTree('objMarionetteCut_1'),
    SWAMP_REEDS_1: { sheet: 'objSwampReeds1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SWAMP_REEDS_2: { sheet: 'objSwampReeds2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SWAMP_REEDS_3: { sheet: 'objSwampReeds3', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    CRATER_CRAG_1: glassCrag('objCraterCrag1', 7, 9),
    CRATER_CRAG_2: glassCrag('objCraterCrag2', 9, 8),
    CRATER_CRAG_3: glassCrag('objCraterCrag3', 4, 7),
    CRATER_CRAG_4: glassCrag('objCraterCrag4', 5, 5),
    // --- THE SEA OF GLASS (biome SEA_OF_GLASS, tools/art/glassTileset.py): spikes of glass, the branching tubes lightning melts into sand, splinters,
    // boulders scorched and glazed by it, and bones under a skin of glass (their bone can still be broken out) ---
    GLASS_SPIKES_1: { sheet: 'objGlassSpikes1', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    GLASS_SPIKES_2: { sheet: 'objGlassSpikes2', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    FULGURITE_1: { sheet: 'objFulgurite1', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    FULGURITE_2: { sheet: 'objFulgurite2', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    GLASS_SHARDS_1: { sheet: 'objGlassShards1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    GLASS_SHARDS_2: { sheet: 'objGlassShards2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    GLASS_SHARDS_3: { sheet: 'objGlassShards3', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SCORCHED_BOULDER_1: { sheet: 'objScorchedBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    SCORCHED_BOULDER_2: { sheet: 'objScorchedBoulder2', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'stone', amount: 3, duration: 2.5 } },
    BONES_IN_GLASS: { sheet: 'objBonesInGlass', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'bone', amount: 1 } },
    /* its mountains (glassSites.js puts them; art tools/art/glassCrags.py): crags of broken spires. The two rows of their feet are solid; `clearance`: the
       ground their picture covers, and a row or more before it, that nothing else stands on. GLASS_CRAG_CAVE has a cave mouth in its foot. */
    GLASS_CRAG_1: glassCrag('objGlassCrag1', 7, 9),
    GLASS_CRAG_2: glassCrag('objGlassCrag2', 9, 8),
    GLASS_CRAG_3: glassCrag('objGlassCrag3', 4, 7),
    GLASS_CRAG_4: glassCrag('objGlassCrag4', 5, 5),
    GLASS_CRAG_CAVE: { ...glassCrag('objGlassCragCave', 7, 8), clearance: { left: 1, right: 7, up: 7, down: 3 },
        hitboxes: [{ xOffset: 0, yOffset: -1, w: 7, h: 1 }, { xOffset: 0, yOffset: 0, w: 3, h: 1 }, { xOffset: 4, yOffset: 0, w: 3, h: 1 }],
        companions: [{ id: 'GLASS_CRAG_MOUTH', dx: 3, dy: 0 }] },
    GLASS_CRAG_MOUTH: { sheet: 'objGlassCragMouth', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'DESERT_CAVE', isRepeatable: true, walkIn: true } },
    /* ORE DEPOSITS: solid rock with a vein in it. Mined with a pickaxe (it must be equipped, like an axe for a tree): the deposit gives `amount` of `itemId` and is gone. `duration` = seconds of swinging. */
    COAL_DEPOSIT: { sheet: 'objCoalDeposit', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'coal', amount: 1, maxAmount: 3, duration: 2 } }, // caves
    IRON_ORE_DEPOSIT: { sheet: { default: 'objIronOreDeposit', SNOWY_MOUNTAINS: 'objIronOreDepositSnow', ICE_CAVE_INTERIOR: 'objIronOreDepositSnow' }, spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'iron_ore', amount: 1, duration: 3 } }, // deep caves, high in the snowy mountains
    COPPER_ORE_DEPOSIT: { sheet: 'objCopperOreDeposit', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'copper_ore', amount: 2, duration: 2.5 } }, // caves
    TIN_ORE_DEPOSIT: { sheet: 'objTinOreDeposit', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'tin_ore', amount: 2, duration: 2.5 } }, // plains
    SALT_DEPOSIT: { sheet: 'objSaltDeposit', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'pickaxe', itemId: 'salt', amount: 2, duration: 2 } }, // desert

    // --- ANIMAL TRACKS: a ground mark in the snow that starts the "Tracks In The Snow" encounter. Not solid: you walk onto it
    // (`walkIn: true`, needs the small OverworldController change in overworldController.walkin_encounter.patch.js; without it you face the tracks and press interact).
    ANIMAL_TRACKS: { sheet: 'objAnimalTracks', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'ENCOUNTER', id: 'tracks_in_the_snow', isRepeatable: false, walkIn: true } },
    // --- SAND TRACKS: a young Namuh's boot prints, from the desert fort's gate to the nearest sand cave ("Tracks in the Sand",
    // WorldManager.noticeCodeyTracks). Only marks on the ground, one per direction of travel; they are gone once the quest is done.
    SAND_TRACKS_UP: { sheet: 'objSandTracks', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SAND_TRACKS_RIGHT: { sheet: 'objSandTracks', spriteX: 1, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SAND_TRACKS_DOWN: { sheet: 'objSandTracks', spriteX: 2, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    SAND_TRACKS_LEFT: { sheet: 'objSandTracks', spriteX: 3, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true },
    /* THE HEADHUNTER'S TRAIL (world/headhunter.js; story/encounters/story/headhunter.js): the Poacher's Nightmare's own prints, a stag's but far bigger, one pair for each way it
       was going; the bear it has killed, until it has been looked at and as it is left after; the overgrown cave at the end of it. */
    ...Object.fromEntries(['UP', 'RIGHT', 'DOWN', 'LEFT'].map((dir, n) => [`NIGHTMARE_TRACKS_${dir}`, { sheet: 'objNightmareTracks', frames: 4, frame: n, spriteX: n, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true }])),
    NIGHTMARE_KILL: { ...npcBody('BEAR', 'RIGHT', { lying: true }), interaction: { type: 'ENCOUNTER', id: 'nightmare_kill', triggerRadius: 2, nearOnce: true } },
    NIGHTMARE_KILL_READ: { ...npcBody('BEAR', 'RIGHT', { lying: true }), isSolid: false },
    // (the mouth of a cave as every other's, in a wall of the forest's own rock: CAVE_ENTRANCE_TALL, tools/art/caveMouthTall.py)
    FOREST_CAVE_ENTRANCE: { sheet: 'objCaveEntranceForestTall', spriteX: 0, spriteY: 0, width: 3, height: 4, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'FOREST_CAVE', isRepeatable: true, walkIn: true } },
    // in the cave (interiorDefinitions.js FOREST_CAVE): what grows there, and what sleeps there
    // (the mushrooms: a few at your feet, which you walk through, and a cluster as high as your chest: each gives light by its size)
    ...Object.fromEntries([1, 2, 3].flatMap((n) => [
        [`GLOWSHROOM_S${n}`, { sheet: `objGlowshroomS${n}`, spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, light: shroomLight(1.7, 0.45) }],
        [`GLOWSHROOM_M${n}`, wide(`objGlowshroomM${n}`, { light: shroomLight(3.2, 0.65) })]])),
    // vines, on the rock face over their cell (nobody stands there); ivy flat on the ground; what has leaves is walked through; pads on the water; the fall of the spring
    ...Object.fromEntries([1, 2, 3, 4].flatMap((n) => [
        [`CAVE_VINES_${n}`, { sheet: `objCaveVines${n}`, onWall: true, spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false }],
        [`CAVE_VINES_W${n}`, { sheet: `objCaveVinesW${n}`, onWall: true, spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: false }],
        [`IVY_PATCH_${n}`, { sheet: `objIvyPatch${n}`, spriteX: 0, spriteY: 0, width: 2, height: 2, spriteDx: -16, isSolid: false, isGround: true }],
        [`CAVE_PLANT_${n}`, wide(`objCavePlant${n}`, { isSolid: false })],
        [`LILY_PADS_${n}`, { sheet: `objLilyPads${n}`, spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true }]])),
    ...Object.fromEntries([1, 2, 3].map((n) => [`CAVE_BLOOMS_${n}`, { sheet: `objCaveBlooms${n}`, spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true }])),
    ...Object.fromEntries([1, 2].map((n) => [`MOSSY_LOG_${n}`, { sheet: `objMossyLog${n}`, spriteX: 0, spriteY: 0, width: 3, height: 2, spriteDx: -32, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: -1, yOffset: 0, w: 3, h: 1 } }])),
    CAVE_WATERFALL: { sheet: 'objCaveWaterfall', spriteX: 0, spriteY: 0, width: 2, height: 7, frames: 8, speed: 0.07, isSolid: false, isGround: false },
    ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`CAVE_ROOTS_${n}`, wide(`objCaveRoots${n}`)], [`CAVE_FERN_${n}`, wide(`objCaveFern${n}`, { isSolid: false })]])),
    NIGHTMARE_NEST: { sheet: 'objNightmareNest', spriteX: 0, spriteY: 0, width: 4, height: 2, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    POACHERS_NIGHTMARE_NPC: { ...npcBody('POACHERS_NIGHTMARE', 'DOWN', { frame: { w: 120, h: 120, feetPad: 6 } }), interaction: { type: 'ENCOUNTER', id: 'poachers_nightmare', triggerRadius: 5 } },
    POACHERS_NIGHTMARE_DEAD: { ...npcBody('POACHERS_NIGHTMARE', 'DOWN', { lying: true, frame: { w: 120, h: 120, feetPad: 6 } }), isSolid: false },
    // The strip of his cape at the end of the tracks, in the sand cave (CaveGenerator places config.storyItem). Walk onto it.
    CODEY_CAPE_SCRAP: { sheet: 'objCodeyCapeScrap', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'ENCOUNTER', id: 'codey_cape', isRepeatable: false, walkIn: true } },
    
    WOODEN_CHEST: { sheet: 'objWoodenChest', spriteX: 0, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'treasure_chest', isRepeatable: false } },
    IRON_CHEST: { sheet: 'objIronChest', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'iron_chest', isRepeatable: false } },
    PINE_TREE: { sheet: 'objPineTree', spriteX: 3, spriteY: 1, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, interaction: { type: 'HARVEST', tool: 'axe', itemId: 'soft_wood', amount: 2, duration: 1.5, replaceWith: 'TREE_STUMP' } },
    SNOWY_PINE_TREE: { sheet: 'objPineTreeSnow', spriteX: 3, spriteY: 1, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, interaction: { type: 'HARVEST', tool: 'axe', itemId: 'soft_wood', amount: 2, duration: 1.5, replaceWith: 'SNOWY_TREE_STUMP' } },
    /* a dead tree: leafless, grey and gnarled, the oak's size and style (PixelLab, the game's own trees as the style). Cut down for wood like the others */
    /* rootBand: the lowest art px of the tree's drawing to scale (treeArt.js), its roots spreading over the cells either side: drawn under
       whoever walks there (MapRenderer.renderSortedPass) */
    DEAD_TREE: { sheet: 'objDeadTree', spriteX: 0, spriteY: 1, width: 3, height: 3, rootBand: 20, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 1, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'axe', itemId: 'soft_wood', amount: 2, duration: 1.5, replaceWith: 'TREE_STUMP' } },
    OAK_TREE_1: { sheet: 'objOakTree1', spriteX: 0, spriteY: 1, width: 3, height: 3, rootBand: 24, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 1, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'HARVEST', tool: 'axe', itemId: 'hard_wood', amount: 2, duration: 2.0, replaceWith: 'TREE_STUMP' } },
    TREE_STUMP: { sheet: 'objTreeStump', spriteX: 0, spriteY: 4, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SNOWY_TREE_STUMP: { sheet: 'objTreeStumpSnow', spriteX: 0, spriteY: 4, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    MEDIUM_CACTUS_1: { sheet: 'objMediumCactus1', spriteX: 1, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    SMALL_CACTUS_1: { sheet: 'objSmallCactus1', spriteX: 2, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    /* what an encounter leaves of a thing, only ever seen in its scene (story/staging/staging.js `become`; tools/art/encounterProps.py). `nudge`: its picture is larger than its cell */
    WOODEN_CHEST_OPEN: { sheet: 'objWoodenChestOpen', width: 1, height: 1, spriteX: 0, spriteY: 0, isSolid: true, isGround: false, isAnchor: true },
    IRON_CHEST_OPEN: { sheet: 'objIronChestOpen', width: 1, height: 1, spriteX: 0, spriteY: 0, isSolid: true, isGround: false, isAnchor: true },
    CAMPFIRE_OUT: { sheet: 'objCampfireOut', width: 1, height: 1, spriteX: 0, spriteY: 0, isSolid: true, isGround: false, isAnchor: true },
    GRAVE_DUG: { sheet: 'objGraveDug', width: 2, height: 2, spriteX: 0, spriteY: 0, isSolid: true, isGround: false, isAnchor: true, nudge: { x: -16, y: 16 } },
    SCARECROW_POST: { sheet: 'objScarecrowPost', width: 2, height: 2, spriteX: 0, spriteY: 0, isSolid: true, isGround: false, isAnchor: true },
    STRANGE_OBELISK: { sheet: 'objStrangeObelisk', spriteX: 1, spriteY: 4, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'strange_obelisk', isRepeatable: false } },
    /* PECULIAR_SCARECROW: a scarecrow bound to a post, two tiles wide and two tall (64 x 64 sheet, its shadow baked in like the trees'; the two base tiles are solid).
       It has eyes like a patrol's (`sight`: 4 tiles, `straight`: only the strip right before it, as wide as itself, looking south; nothing shows it): stepping into what it sees starts the encounter, once each time
       (OverworldController.checkEncounterZones). It only stands in abandoned villages, on the verge north of an east-west road
       (structures.js `scarecrows`). */
    PECULIAR_SCARECROW: { sheet: 'objScarecrow', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'peculiar_scarecrow', sight: 4, straight: true } },
    /* TOMBSTONE / OLD_GRAVESTONE: the same gravestone twice (GRAVESTONE above). The plain TOMBSTONE is scenery and is the common one; OLD_GRAVESTONE is the rare twin
       that starts the "Old Gravestone" encounter (dig for what was buried, or wake what was). Both stand on the plains (biomeDefinitions.js PLAINS, each its own band). */
    TOMBSTONE: { ...GRAVESTONE },
    /* AFTERMATH_REMAINS: a helmet on the ground with a sword through it, what an old battle left behind. Face it and interact to start the Aftermath encounter (biomeDefinitions.js PLAINS, its own band). */
    AFTERMATH_REMAINS: { sheet: 'objAftermath', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'aftermath', triggerRadius: 3 } },
    /* RUINED_CARRIAGE: a covered wagon abandoned in the plains grass, seen from above, 2 x 3 tiles (64 x 96 px: the anchor's row and the two rows above
       it, the anchor at the left), from the wagon asset tools/art/sources/coveredWagon.png (tools/art/ruinedCarriage.py). Face it and interact to start the Ruined Carriage encounter (biomeDefinitions.js PLAINS, its own band). Once looted it stays where it is, empty
       (RUINED_CARRIAGE_LOOTED: the same wagon, nothing more to do). */
    RUINED_CARRIAGE: { sheet: 'objRuinedCarriage', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 2, h: 3 }, interaction: { type: 'ENCOUNTER', id: 'ruined_carriage' } },
    RUINED_CARRIAGE_LOOTED: { sheet: 'objRuinedCarriageLooted', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -2, w: 2, h: 3 } },
    /* the battlefield's dead (BATTLEFIELD in structures.js): soldiers in dark armour, slumped (1-8) or lying (9-15). 64 px, so 2 x 2 tiles, drawn up and
       right of the anchor; the body fills most of that, so all four tiles are solid (walked around, never through). */
    FALLEN_SOLDIER_1: { sheet: 'objFallenSoldier1', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_2: { sheet: 'objFallenSoldier2', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_3: { sheet: 'objFallenSoldier3', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_4: { sheet: 'objFallenSoldier4', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_5: { sheet: 'objFallenSoldier5', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_6: { sheet: 'objFallenSoldier6', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_7: { sheet: 'objFallenSoldier7', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_8: { sheet: 'objFallenSoldier8', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_9: { sheet: 'objFallenSoldier9', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_10: { sheet: 'objFallenSoldier10', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_11: { sheet: 'objFallenSoldier11', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_12: { sheet: 'objFallenSoldier12', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_13: { sheet: 'objFallenSoldier13', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_14: { sheet: 'objFallenSoldier14', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    FALLEN_SOLDIER_15: { sheet: 'objFallenSoldier15', width: 2, height: 2, isSolid: true, isGround: false, hitbox: BODY_HITBOX },
    OLD_GRAVESTONE: { ...GRAVESTONE, interaction: { type: 'ENCOUNTER', id: 'old_gravestone', isRepeatable: false } },
    // the old gravestone the Hooded Stranger buried his stone under (world.strangerGrave, WorldManager.noticeStrangerGrave): an Old Gravestone to look at, and
    // its encounter has one more choice here, to dig where he said (story/encounters/oldGravestone.js). Only on the map of a player whose quest it is.
    STRANGER_GRAVE: { ...GRAVESTONE, interaction: { type: 'ENCOUNTER', id: 'old_gravestone', isRepeatable: true } },
    // the two other old graves marked with it (world.strangerGraveDecoys): dug, they hold grave goods or a skeleton, never the stone
    STRANGER_GRAVE_DECOY: { ...GRAVESTONE, interaction: { type: 'ENCOUNTER', id: 'old_gravestone', isRepeatable: true } },
    /* PLAYER_GRAVE: where a party fell, holding its bag and coin until its owner digs it up (world/graves.js). The gravestone's shape,
       cursed: violet-black stone with glowing cracks, a breathing aura and wisps rising off it (4 frames), and a faint violet light at night.
       The world map and the minimap mark it. */
    PLAYER_GRAVE: { ...GRAVESTONE, sheet: 'objCursedGrave', frames: 4, speed: 0.22, interaction: { type: 'GRAVE', isRepeatable: true },
        light: { hasLight: true, radius: 2.5, color: '150, 70, 255', maxAlpha: 0.55, flickerSpeed: 0.08, flickerAmp: 0.25 } },
    MYSTERIOUS_ALTAR: { sheet: ALTAR_SHEET, heightIn: { MANSION_INTERIOR: 4 }, spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    /* ... and once the meteorite has been offered at it: it opens on facing Darius, until he is beaten */
    MYSTERIOUS_ALTAR_AWAKENED: { sheet: ALTAR_SHEET, heightIn: { MANSION_INTERIOR: 4 }, spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 }, interaction: { type: 'ENCOUNTER', id: 'mysterious_altar' } },
    /* the altar in the plains cave, over the catacombs (InteriorFactory.altarCave; story/encounters/story/catacombsAltar.js) */
    CATACOMBS_ALTAR: { sheet: 'objMysteriousAltar', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 }, interaction: { type: 'ENCOUNTER', id: 'catacombs_altar', isRepeatable: true } },

    /* who came to the altar before you: skeletons lying where they fell, about it from the start (interiorDefinitions.js ALTAR). Walked over; nothing to take. */
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`SKELETON_REMAINS_${i + 1}`, { sheet: 'objSkeletonRemains', frames: 4, frame: i, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true }])),

    /* The governor's mansion (MansionGenerator; tools/art/mansionInterior.py, mansionProps.py). Darius on his knees before the king's empty throne
       (story/encounters/story/mysteriousAltar.js); and as he lies there once he is beaten (actTwo.js). */
    DARIUS_KNEELING: { ...npcBody('DARIUS_THE_GROVELER', 'UP', { frame: { w: 96, h: 96, feetPad: 14 } }), interaction: { type: 'ENCOUNTER', id: 'mysterious_altar', isRepeatable: true } },
    DARIUS_DEAD: { ...npcBody('DARIUS_THE_GROVELER', 'DOWN', { lying: true, frame: { w: 96, h: 96, feetPad: 14 } }), isSolid: false },
    /* his ledger, a small book on a footstool: every name in the town (story/encounters/story/dariusLedger.js) */
    DARIUS_LEDGER: { sheet: 'objDariusLedger', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'darius_ledger', isRepeatable: true } },
    // the carpet up to it, worn, torn and burnt through; and where the parquet has fallen in, down to the flagstones
    ...Object.fromEntries([0, 1, 2].flatMap((i) => [[`RUG_ROYAL_${i + 1}`, 'objRugRoyal'], [`BROKEN_FLOOR_${i + 1}`, 'objBrokenFloor']].map(([id, sheet]) =>
        [id, { sheet, frames: 3, frame: i, width: 3, height: 2, isSolid: false, isGround: true, underlay: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } }]))),
    // suits of armour on their plinths, two whole and two that are not
    ...Object.fromEntries([0, 1, 2].map((i) => [`ROYAL_ARMOR_${i + 1}`, { sheet: 'objRoyalArmor', frames: 3, frame: i, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } }])),
    // what has come down: heaps of stone and roof beams, a table snapped in two
    ...Object.fromEntries([0, 1, 2].map((i) => [`MANSION_RUBBLE_${i + 1}`, { sheet: 'objMansionRubble', frames: 3, frame: i, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } }])),
    TABLE_BROKEN: { sheet: 'objTableBroken', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    // the mad, men and women, lying as they fell: in the mansion, the houses of Vicus Paludis and the houses of the villages (houseGenerator.js _layDead)
    ...Object.fromEntries([['MAD_MAN', 'DOWN'], ['MAD_WOMAN', 'UP'], ['MAD_MAN', 'RIGHT'], ['MAD_WOMAN', 'LEFT'], ['MAD_WOMAN', 'DOWN'], ['MAD_MAN', 'UP']].map(([who, facing], i) =>
        [`DEAD_FOLK_${i + 1}`, { ...npcBody(who, facing, { lying: true }), isSolid: false }])),
    // a cold, pale flame, and a hearth long out
    CANDELABRA_COLD: { sheet: 'objCandelabraCold', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, light: { hasLight: true, radius: 4.6, color: '120, 225, 195', tint: 0.6, maxAlpha: 1, glow: 0.07, flickerSpeed: 0.16, flickerAmp: 0.5 } },
    SMALL_TABLE_DARK: { sheet: 'objSmallTable', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },   // the small table with nothing burning by it
    FIREPLACE_DEAD: { sheet: 'objFireplaceDead', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    // on its walls: anchored on the lower of the two rows of a wall's face
    ...Object.fromEntries([0, 1].map((i) => [`ROYAL_BANNER_${i + 1}`, { sheet: 'objRoyalBanner', frames: 2, frame: i, width: 1, height: 2, onWall: true, isSolid: false, isGround: true, isAnchor: true }])),
    ...Object.fromEntries([0, 1].map((i) => [`ROYAL_PAINTING_${i + 1}`, { sheet: 'objRoyalPainting', frames: 2, frame: i, width: 1, height: 2, onWall: true, isSolid: false, isGround: true, isAnchor: true }])),

    // --- HERBS --- (walk over them to pick them up, like the small rocks and the bones)
    HEALING_HERB: { sheet: 'objHealingHerb', spriteX: 9, spriteY: 1, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'healing_herb', amount: 1, maxAmount: 2 } },
    CHOKING_NETTLE: { sheet: 'objChokingNettle', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'choking_nettle', amount: 1, maxAmount: 2 } },  // plains and the Marionette Forest
    ALOE_PLANT: { sheet: 'objAloe', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'aloe', amount: 1, maxAmount: 2 } },  // desert only (biomeDefinitions.js DESERT)
    /* the crops of the villages' fields besides the herbs: cotton (for cloth) and wheat, picked by walking over them like the herbs (structures.js CROP_FIELD) */
    COTTON_PLANT: { sheet: 'objCottonPlant', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'cotton', amount: 1, maxAmount: 2 } },
    WHEAT_PLANT: { sheet: 'objWheatPlant', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'wheat', amount: 1, maxAmount: 2 } },
    INVIGORATING_HERB: { sheet: 'objInvigoratingHerb', spriteX: 10, spriteY: 1, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'invigorating_herb', amount: 1, maxAmount: 2 } },
    ILLUMINATING_HERB: { sheet: 'objIlluminatingHerb', spriteX: 11, spriteY: 1, width: 1, height: 1, isSolid: false, isGround: true, interaction: { type: 'PICKUP', itemId: 'illuminating_herb', amount: 1, maxAmount: 2 } },

    // --- CRAFTING STATIONS ---
    ANVIL: { sheet: 'objAnvil', spriteX: 6, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'anvil', title: 'Anvil' } },
    FORGE: { sheet: 'objForge', spriteX: 8, spriteY: 6, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'forge', title: 'Forge' }, light: { hasLight: true, radius: 4, color: '255, 120, 50', maxAlpha: 0.6, flickerSpeed: 0.1, flickerAmp: 0.2 } },
    CARPENTERS_BENCH: { sheet: 'objCarpentersBench', spriteX: 7, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'carpenters_bench', title: "Carpenter's Bench" } },
    STONE_BANKER: { sheet: 'objStoneBanker', spriteX: 9, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'stone_banker', title: 'Stone Banker' } },
    TAILORS_BENCH: { sheet: 'objTailorsBench', spriteX: 8, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'tailors_bench', title: "Tailor's Bench" } },
    // the Enchanter's Table (items/enchantments.js): weapons are enchanted here, each for one Insight. Placeholder art (tools/art/enchantersTable.py).
    ENCHANTERS_TABLE: { sheet: 'objEnchantersTable', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'CRAFTING_STATION', station: 'enchanters_table', title: "Enchanter's Table" }, light: { hasLight: true, radius: 2, color: '170, 120, 255', maxAlpha: 0.35, flickerSpeed: 0.05, flickerAmp: 0.1 } },

    // --- NPCS ---
    /* People and animals standing in the world. They are map objects (placed by a biome's mapObjects rules like a tree, see PLAINS / DESERT / SNOWY_MOUNTAINS), but they have no
       picture of their own: `...npcBody(entityId, facing)` takes the creature's own character entity (ENTITY_DEFINITIONS) and draws the idle row of its overworld sheet (the one it walks and runs from) facing South / East / North / West
       ('DOWN' / 'RIGHT' / 'UP' / 'LEFT'), standing on the tile exactly as a character does (MapRenderer.drawCharacterObject). Face one and interact to start its encounter; the
       encounter takes the object off the map (DESTROY_OBJECT) when the creature leaves, flees, is fought or joins you.
         interaction.triggerRadius: the encounter also starts by itself when you step within that many tiles of it, in every direction (a square, diagonals too), once each time
                                    you come into range (OverworldController.findEncounterZones).
         interaction.sight: it sees that many tiles ahead in a cone, past nothing solid (patrolSight.js): the patrols, the bears; with `straight`, straight ahead alone: the scarecrow. */
    SHADY_MERCHANT_NPC: { ...npcBody('SHADY_MERCHANT'), interaction: { type: 'ENCOUNTER', id: 'suspicious_merchant' } },
    // the Crazed Shopkeeper, behind his counter in his house (interiorDefinitions.js SHOPKEEPER_HOUSE): frightened, and madder each act.
    // `calls`: sent to him by that quest (`until` its milestone), the player is called out to in the middle of the shop (houseGenerator.js calledAt); else he is spoken to, across the counter
    CRAZED_SHOPKEEPER_NPC: { ...npcBody('CRAZED_SHOPKEEPER'), interaction: { type: 'ENCOUNTER', id: 'crazed_shopkeeper', calls: { quest: 'shackled1', until: 'shopkeeper_asked' } } },
    // the other two neighbours, each in a house of his own near the workshop (InteriorFactory.neighborsIn), with his back to the door (story/encounters/neighbors.js). Coming within 2 tiles of him, in the same room, starts it, once; after that he is walked up to
    NEIGHBOR_MADMAN: { ...npcBody('MAD_MAN', 'UP'), interaction: { type: 'ENCOUNTER', id: 'neighbor_madman', triggerRadius: 2, sameRoom: true, nearOnce: true } },
    NEIGHBOR_ADDICT: { ...npcBody('MAGIC_ADDICT', 'UP'), interaction: { type: 'ENCOUNTER', id: 'neighbor_addict', triggerRadius: 2, sameRoom: true, nearOnce: true } },
    // two of Darius's followers, magic addicts, before the altar over the catacombs (InteriorFactory.altarFollowers; story/encounters/story/altarFollowers.js): come near, and that is the encounter
    // in the corners of some houses, their faces to the wall (generators/houseGenerator.js _hideLurkers): come near them in the same room, and all of them turn round (story/encounters/houseLurkers.js)
    ...Object.fromEntries(LURKERS.flatMap((who) => LURKER_FACES.map((way) => [`HOUSE_LURKER_${who}_${way}`, { ...npcBody(who, way), interaction: { type: 'ENCOUNTER', id: 'house_ambush', triggerRadius: 3, sameRoom: true } }]))),
    DARIUS_FOLLOWER: { ...npcBody('MAGIC_ADDICT', 'UP'), interaction: { type: 'ENCOUNTER', id: 'altar_followers', triggerRadius: 3 } },
    DARIUS_FOLLOWER_2: { ...npcBody('MAGIC_ADDICT', 'UP'), interaction: { type: 'ENCOUNTER', id: 'altar_followers', triggerRadius: 3 } },
    DARIUS_FOLLOWER_DEAD: { ...npcBody('MAGIC_ADDICT', 'DOWN', { lying: true }), isSolid: false },
    NEIGHBOR_ADDICT_DEAD: { ...npcBody('MAGIC_ADDICT', 'DOWN', { lying: true }), isSolid: false },   // (the madman lies there as FORGE_MADMAN_DEAD)
    /* the wild deer (the scatter of the plains and of the Marionette Forest): it grazes where it stands and never leaves the spot. Once you come within 5 tiles, all the way
       round, the Wild Hunt starts (story/encounters/wildHunt.js); that happens once (`nearOnce`), and after backing away it starts when you walk up to it and interact with it. Hunted (or lost) it is gone from the map (DESTROY_OBJECT). It is an animal of the map alone, no
       entity: its sheet (tools/art/deerSprite.py) is laid out as a character's, but stands lower in its frames (`frame`); `idle`: the columns of its standing rows in the order
       they are shown, its head up a while, then down to graze. */
    DEER: { character: { sheet: 'deerSprite', facing: 'RIGHT', row: IDLE_ROW_OF.RIGHT, frame: { w: 64, h: 64, feetPad: 1 },
            idle: [...Array(12).fill(0), 1, 2, 3, 4, ...[1, 2, 3, 4].flatMap(() => [5, 5, 6, 6, 7, 7, 6, 6]), 4, 3, 2, 1] },
        width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'wild_hunt', triggerRadius: 5, nearOnce: true } },
    // (it lies hurt on its side until it is helped up)
    DOG_NPC: { ...npcBody('DOG', 'LEFT', { lying: true }), interaction: { type: 'ENCOUNTER', id: 'wounded_mutt' } },
    // the madmen wander about where they stand, and stop now and then, as if listening, looking about (WorldManager.tickWanderers).
    // He sees 5 tiles ahead of him, in a cone the way he faces (`sight`): step into it and he has seen you, and it is the fight
    // (seenId: madman_spots_you). Behind him he sees nothing: walk up and interact with him to come upon A Disturbing Sight, with the chances a sneak gives
    MADMAN_NPC: { ...npcBody('MAD_MAN', 'UP'), interaction: { type: 'ENCOUNTER', id: 'a_disturbing_sight', seenId: 'madman_spots_you', sight: 5 },
        wander: { radius: 3, stepMs: [1100, 1500], pauseChance: 0.35, pauseMs: [1500, 4500], waypoints: 5 } },
    // the madwoman near where a new game begins (WorldManager.noticeWeepingWoman), on her knees, weeping: she does nothing until somebody walks up and talks to her
    // (story/encounters/weepingWoman.js). Dead, she lies there
    WEEPING_WOMAN_NPC: { ...npcBody('MAD_WOMAN', 'DOWN', { sheet: 'madwomanKneelSprite' }), interaction: { type: 'ENCOUNTER', id: 'weeping_woman' } },
    WEEPING_WOMAN_DEAD: { ...npcBody('MAD_WOMAN', 'DOWN', { lying: true }), isSolid: false },
    // the quest giver: only ever one, in one village workshop (InteriorFactory picks it: world.strangerHome); talking to him hands out the Shackled questline
    HOODED_STRANGER_NPC: { ...npcBody('HOODED_STRANGER'), interaction: { type: 'ENCOUNTER', id: 'hooded_stranger' } },
    // the two madmen who have come for him, in his workshop when it is first walked into (InteriorFactory config.intruders): coming a few steps into the back room is
    // the first meeting, not coming in at the door (sameRoom, and the generator's sceneRow), so that a whole party of players has room to be there (story/encounters/story/hoodedStranger.js stranger_forge), and they are gone from the map when it is over
    // (side by side before him, a tile between them, looking up the room at him: craftingHouseGenerator.js _placeIntruders)
    FORGE_MADMAN: { ...npcBody('MAD_MAN', 'UP'), interaction: { type: 'ENCOUNTER', id: 'stranger_forge', triggerRadius: 6, sameRoom: true, onArrival: true } },
    FORGE_MADMAN_2: { ...npcBody('MAD_MAN', 'UP'), interaction: { type: 'ENCOUNTER', id: 'stranger_forge' } },
    FORGE_MADMAN_DEAD: { ...npcBody('MAD_MAN', 'DOWN', { lying: true }), isSolid: false },   // ... where they fell, until the player has been out of the door (staging.js `lies`)
    // the desert tent once Codey is back (InteriorFactory.workshopResident): the two of them face to face across it
    HOODED_STRANGER_NPC_LEFT: { ...npcBody('HOODED_STRANGER', 'LEFT'), interaction: { type: 'ENCOUNTER', id: 'hooded_stranger' } },
    // Nikolai, the Panzerian general: by the first snowy campfire, later in the Hooded Stranger's old workshop (WorldManager / InteriorFactory put him there)
    NIKOLI_NPC: { ...npcBody('NIKOLI'), interaction: { type: 'ENCOUNTER', id: 'nikoli' } },
    // before the player has met him: he stands just north of his campfire facing up, at the snow leopards stalking down toward him; coming within 3 tiles
    // of him or of a cat starts the meeting (WorldManager._storyObjects puts the scene there, and takes it away once he has been met)
    NIKOLI_NPC_WATCHING: { ...npcBody('NIKOLI', 'UP'), interaction: { type: 'ENCOUNTER', id: 'nikoli', triggerRadius: 3 } },
    // the Amputators (story/encounters/story/amputators.js): Osric among the stones of the first small graveyard the player came upon in act 1, and Surgeon
    // Garrick where Osric sends you (WorldManager._storyObjects puts them there); coming within 2 tiles of Garrick starts the fight
    OSRIC_NPC: { ...npcBody('AMPUTATOR_OSRIC'), interaction: { type: 'ENCOUNTER', id: 'amputator_osric' } },
    // Kagerou by his great bones in the desert (world.kagerouBones: WorldManager.noticeKagerouBones; story/encounters/story/kagerou.js)
    KAGEROU_NPC: { ...npcBody('KAGEROU'), interaction: { type: 'ENCOUNTER', id: 'kagerou' } },
    // Ignacio Cuervo of the Headhunters at his camp in the Marionette Forest (world.headhunterCamp: WorldManager.noticeHeadhunter; world/headhunter.js), beside his rack of heads.
    // Met or not, he is walked up to and spoken to: coming near starts nothing
    HEADHUNTER_NPC_WAITING: { ...npcBody('HEADHUNTER_IGNACIO'), interaction: { type: 'ENCOUNTER', id: 'headhunter' } },
    HEADHUNTER_NPC: { ...npcBody('HEADHUNTER_IGNACIO'), interaction: { type: 'ENCOUNTER', id: 'headhunter' } },
    TROPHY_RACK: { sheet: 'objTrophyRack', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    // an Arc Knight standing in the gate of the Hooded Stranger's yard, facing the house (story/encounters/story/arcKnight.js, WorldManager
    // arcKnightObjects): the only way out. Coming within a tile of him is the meeting (the door is further off than that: walking out is not)
    ARC_KNIGHT_NPC: { ...npcBody('ARC_KNIGHT', 'UP'), interaction: { type: 'ENCOUNTER', id: 'arc_knight', triggerRadius: 1 } },
    ARC_KNIGHT_NPC_LEFT: { ...npcBody('ARC_KNIGHT', 'LEFT'), interaction: { type: 'ENCOUNTER', id: 'arc_knight', triggerRadius: 1 } },     // a gate in the east fence
    ARC_KNIGHT_NPC_RIGHT: { ...npcBody('ARC_KNIGHT', 'RIGHT'), interaction: { type: 'ENCOUNTER', id: 'arc_knight', triggerRadius: 1 } },   // a gate in the west fence
    // act 2: Arc Knights on patrol, rare, out in the plains (biomeDefinitions.js, minAct 2): they walk with a purpose, and they see 5 tiles ahead,
    // in a cone the way they face (`sight`): seen, it is the fight (story/encounters/story/arcKnight.js arcKnightPatrol)
    ARC_KNIGHT_PATROL: { ...npcBody('ARC_KNIGHT', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'arc_knight_patrol', sight: 5 },
        wander: { radius: 6, stepMs: [800, 1000], pauseChance: 0.1, pauseMs: [900, 2200], straight: 0.75, waypoints: 4 } },
    // a grizzly, rare, out in the plains and the snowy mountains (biomeDefinitions.js): it keeps to its patch, a slow step or two about where it
    // stands and long stops to grub at the roots; it sees 5 tiles ahead, in a cone the way it faces (`sight`), and seeing you starts
    // "A Grizzly" (story/encounters/bearPatrol.js)
    // a legionary of the old garrison, gone shackled and still walking his round: one in every village (villagePlanner.js), a few down the lanes of
    // every castle (castleLayout.js). He sees 5 tiles ahead, in a cone the way he faces (`sight`): seen, it is the fight (legionary_spots_you);
    // walked up to from behind, "A Legionary on Patrol" (story/encounters/legionaryPatrol.js): assassinate, distract, steal, or walk away
    LEGIONARY_PATROL: { ...npcBody('LEGIONARY', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'legionary_patrol', seenId: 'legionary_spots_you', sight: 5 },
        wander: { radius: 6, stepMs: [900, 1200], pauseChance: 0.2, pauseMs: [1200, 3200], straight: 0.75, waypoints: 4 } },
    // a watchman of Vicus Paludis on his round with a crossbow (world/paludis.js): as the legionary (story/encounters/watchmanPatrol.js)
    PALUDIS_TENT_DOOR: { sheet: 'objFortTentDoor', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },   // the hooded man's tent, south of the town
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'TENT_WORKSHOP_MARSH', isRepeatable: true, walkIn: true } },
    WATCHMAN_PATROL: { ...npcBody('WATCHMAN', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'watchman_patrol', seenId: 'watchman_spots_you', sight: 5 },
        wander: { radius: 6, stepMs: [800, 1000], pauseChance: 0.25, pauseMs: [1200, 3000], straight: 0.75, waypoints: 4 } },
    // the mad in the streets of Vicus Paludis (world/paludis.js MAD): lost in what they are doing, they see only 4 tiles ahead (story/encounters/paludisMad.js)
    ...Object.fromEntries([['PALUDIS_MADMAN', 'MAD_MAN', 'paludis_mad_man'], ['PALUDIS_MADWOMAN', 'MAD_WOMAN', 'paludis_mad_woman']].map(([id, who, scene]) => [id, { ...npcBody(who, 'DOWN'),
        interaction: { type: 'ENCOUNTER', id: scene, seenId: `${scene}_sees`, sight: 4 }, wander: { radius: 6, stepMs: [1000, 1500], pauseChance: 0.35, pauseMs: [1200, 4200], waypoints: 5 } }])),
    // a frozen trapper walking his trapline in the open snow of the mountains (biomeDefinitions.js, the snowy mountains' rules). He sees 5 tiles ahead, in a
    // cone the way he faces (`sight`): seen, it is the fight (frozen_trapper_spots_you); walked up to from behind, "A Trapper on the Prowl"
    // (story/encounters/frozenTrapperPatrol.js): assassinate, distract, steal, or walk away. Like every patrol, back with each new act (world/patrols.js)
    FROZEN_TRAPPER_PATROL: { ...npcBody('FROZEN_TRAPPER', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'frozen_trapper_patrol', seenId: 'frozen_trapper_spots_you', sight: 5 },
        wander: { radius: 6, stepMs: [850, 1150], pauseChance: 0.25, pauseMs: [1200, 3500], straight: 0.6, waypoints: 5 } },
    // a frozen warrior of a Panzerian outpost's garrison (structures.js PANZERIAN_OUTPOST), walking the yard or the wall-walk. He sees 5 tiles ahead,
    // in a cone the way he faces (`sight`): seen, it is the fight (frostbitten_warrior_spots_you); walked up to from behind, "A Frozen Warrior on
    // Watch" (story/encounters/outpostSentry.js). Slow and heavy on his round. Like every patrol, back with each new act (world/patrols.js)
    FROSTBITTEN_WARRIOR_PATROL: { ...npcBody('FROSTBITTEN_WARRIOR', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'frostbitten_warrior_patrol', seenId: 'frostbitten_warrior_spots_you', sight: 5 },
        wander: { radius: 6, stepMs: [1000, 1300], pauseChance: 0.25, pauseMs: [1500, 3500], straight: 0.7, waypoints: 4 } },
    BEAR_PATROL: { ...npcBody('BEAR', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'bear_patrol', sight: 5 },
        wander: { radius: 2, stepMs: [1500, 2100], pauseChance: 0.6, pauseMs: [3000, 7000], waypoints: 3 } },
    GARRICK_NPC: { ...npcBody('AMPUTATOR_GARRICK', 'LEFT', { sheet: 'garrickKneelSprite' }), interaction: { type: 'ENCOUNTER', id: 'amputator_garrick', triggerRadius: 2 } },
    // Jaeger, posing as his brother Nikolai: in the hoard of the first catacombs the player walks into, until he has been met (InteriorFactory, CatacombGenerator)
    JAEGER_NPC: { ...npcBody('JAEGER'), interaction: { type: 'ENCOUNTER', id: 'jaeger' } },
    // ---- act 3 (story/heroes.js, story/encounters/story/heroesNorth.js): each player's own story puts these where they are ----
    // Codey, with Mentoras in his camp's tent; wounded, the tent wrecked, when Jaeger has taken Mentoras (coming near starts it)
    CODEY_NPC: { ...npcBody('CODEY'), interaction: { type: 'ENCOUNTER', id: 'codey' } },
    CODEY_NPC_RIGHT: { ...npcBody('CODEY', 'RIGHT'), interaction: { type: 'ENCOUNTER', id: 'codey' } },
    CODEY_NPC_WOUNDED: { ...npcBody('CODEY'), interaction: { type: 'ENCOUNTER', id: 'codey', triggerRadius: 3 } },
    // Nikolai in Mentoras's camp before the reunion (or his brother's arrival) has played: coming near starts it
    NIKOLI_NPC_REUNION: { ...npcBody('NIKOLI'), interaction: { type: 'ENCOUNTER', id: 'nikoli', triggerRadius: 3 } },
    // Jaeger in the catacombs' hoard with his prisoner: coming near starts the fight; Mentoras in chains beside him
    JAEGER_CAPTOR: { ...npcBody('JAEGER'), interaction: { type: 'ENCOUNTER', id: 'pursuer', triggerRadius: 3 } },
    MENTORAS_CHAINED: { ...npcBody('HOODED_STRANGER'), interaction: { type: 'ENCOUNTER', id: 'pursuer' } },
    // the desert workshop once Mentoras has gone north: an anvil with Codey's mark scratched into it, and a drawing of mountains under snow
    STRANGER_MARK: { sheet: 'objAnvil', spriteX: 6, spriteY: 5, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'stranger_mark' } },
    /* Nikolai's camp (world/nikolaiCamp.js): his brother's men, dead, and the leopards at them (coming near starts nikolai_camp); the leopards dead, the men can be looked at (nikolai_hunters) */
    ...Object.fromEntries(['LEFT', 'RIGHT'].map((dir) => [`SNOW_LEOPARD_FEEDING_${dir}`, { ...npcBody('SNOW_LEOPARD', dir), interaction: { type: 'ENCOUNTER', id: 'nikolai_camp', triggerRadius: 4 } }])),
    SNOW_LEOPARD_DEAD: { ...npcBody('SNOW_LEOPARD', 'RIGHT', { lying: true }), isSolid: false },
    ...Object.fromEntries(['DOWN', 'LEFT', 'RIGHT'].flatMap((dir, i) => [
        [`NIKOLAI_HUNTER_EATEN_${i + 1}`, npcBody('FROSTBITTEN_WARRIOR', dir, { lying: true })],
        [`NIKOLAI_HUNTER_DEAD_${i + 1}`, { ...npcBody('FROSTBITTEN_WARRIOR', dir, { lying: true }), interaction: { type: 'ENCOUNTER', id: 'nikolai_hunters' } }]])),
    /* The frozen towns (world/frozenTowns.js; story/encounters/story/frozenTowns.js), and the villages of the snow: the townsfolk standing where the cold took them, one drawing each
       (the digit: there are two of most); those who still move, and those lying dead; what Nikolai and Jaeger left there */
    ...Object.fromEntries(['CHOP_1', 'CHOP_2', 'BUCKET_1', 'BUCKET_2', 'SHOVEL_1', 'SHOVEL_2', 'SWEEP_1', 'SWEEP_2', 'SLUMP_1', 'SLUMP_2', 'SIT_1', 'SIT_2', 'TOAST_1', 'TOAST_2', 'DANCE_1', 'DANCE_2', 'HANDS_1', 'HANDS_2', 'FIDDLE', 'SMITH']
        .map((pose) => [`FROZEN_FOLK_${pose}`, wide(`objFrozen${pose[0]}${pose.slice(1).toLowerCase().replace('_', '')}`, folk)])),
    ...Object.fromEntries(['MAN', 'WOMAN'].flatMap((who) => [[`FROZEN_TOWNS${who}_DEAD`, { ...npcBody(`FROZEN_TOWNS${who}`, 'RIGHT', { lying: true }), isSolid: false }],
        ...['UP', 'DOWN', 'LEFT', 'RIGHT'].map((way) => [`FROZEN_WAKER_${who}_${way}`, { ...npcBody(`FROZEN_TOWNS${who}`, way), ...folk }])])),
    ...Object.fromEntries([1, 2, 3].map((n) => [`JAEGER_NOTICE_${n}`, wide('objNoticeBoardSnow', { interaction: { type: 'ENCOUNTER', id: 'jaeger_notice' } })])),
    FIREWOOD_STACK: wide('objFirewoodStack'),
    FESTIVAL_POLE: wide('objFestivalPole', { height: 4 }),
    ...Object.fromEntries([['', { type: 'ENCOUNTER' }], ['_SHUT', null]].flatMap(([shut, met]) => [
        // (`_SHUT`: the sign of the town before has not been read yet)
        [`NIKOLAI_SIGN_BLOCK${shut}`, { sheet: 'objCarvedBlock', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, ...(met && { interaction: { ...met, id: 'holzheim' } }) }],
        [`NIKOLAI_SIGN_CLOAK${shut}`, wide('objFrozenCloak', met ? { interaction: { ...met, id: 'aschfeld' } } : folk)],
        [`NIKOLAI_SIGN_FEAST${shut}`, { sheet: 'objFrozenFeast', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 }, ...(met && { interaction: { ...met, id: 'hohenfest' } }) }]])),
    BURNT_HOUSE_1: burnt('objBurntHouse1'), BURNT_HOUSE_1_LEFT: burnt('objBurntHouse1Left'), BURNT_HOUSE_1_RIGHT: burnt('objBurntHouse1Right'),
    BURNT_STONE_HOUSE: burnt('objBurntStoneHouse'), BURNT_STONE_HOUSE_LEFT: burnt('objBurntStoneHouseLeft'), BURNT_STONE_HOUSE_RIGHT: burnt('objBurntStoneHouseRight'),
    SNOW_LEOPARD_STALKING: { ...npcBody('SNOW_LEOPARD', 'DOWN'), interaction: { type: 'ENCOUNTER', id: 'nikoli', triggerRadius: 3 } },

    // --- ANIMATED ---
    CAMPFIRE: { sheet: 'objCampfire', spriteX: 0, spriteY: 6, frames: 32, speed: 0.1, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'bonfire' }, light: { hasLight: true, radius: 5.5, color: '255, 100, 0', maxAlpha: 0.8, flickerSpeed: 0.1, flickerAmp: 0.5 } },
    /* The waypoint banners, planted by the Waypoint item (shared/world/waypoints.js): 32 x 64, tattered, swaying (4 frames), one per origin in that origin's colours (Alterian: legionary crimson, Panzerian: warlord steel, Namuh: nightblade black). The cairn at the foot is solid; the world map lists them and fast travel goes to them. */
    WAYPOINT_BANNER_ALTERIAN: { sheet: 'objWaypointAlterian', spriteX: 0, spriteY: 0, frames: 4, speed: 0.22, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    WAYPOINT_BANNER_PANZERIAN: { sheet: 'objWaypointPanzerian', spriteX: 0, spriteY: 0, frames: 4, speed: 0.22, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    WAYPOINT_BANNER_NAMUH: { sheet: 'objWaypointNamuh', spriteX: 0, spriteY: 0, frames: 4, speed: 0.22, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    WAYPOINT_BANNER: { sheet: 'objWaypointAlterian', spriteX: 0, spriteY: 0, frames: 4, speed: 0.22, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },   // older saves: the plain banner is the Alterian one
    STANDING_TORCH: { sheet: 'objStandingTorch', spriteX: 0, spriteY: 0, frames: 4, speed: 0.14, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, light: { hasLight: true, radius: 5.5, color: '255, 140, 50', maxAlpha: 0.75, flickerSpeed: 0.1, flickerAmp: 0.4 } },
    
    // --- HOUSE FURNITURE ---
    BARREL: { sheet: 'objBarrel', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } , interaction: { type: 'SEARCH', lootTableId: 'container_barrel', name: 'barrel' } },
    CRATE: { sheet: 'objCrate', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_crate', name: 'crate' } },
    CRATE_SACK: { sheet: 'objCrateSack', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_crate_sack', name: 'crate of sacks' } },
    SACKS: { sheet: 'objSacks', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_sacks', name: 'sacks' } },
    POTTED_PLANT: { sheet: 'objPottedPlant', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    /* stools and chairs can be walked over (not solid), and are drawn with the floor, under whoever steps on them */
    STOOL: { sheet: 'objStool', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    CHAIR: { sheet: 'objChair', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SMALL_TABLE: { sheet: 'objSmallTable', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, light: { hasLight: true, radius: 3.5, color: '255, 190, 110', maxAlpha: 0.55, flickerSpeed: 0.12, flickerAmp: 0.25 } },
    TABLE_LONG: { sheet: 'objTableLong', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    COUNTER: { sheet: 'objCounter', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    /* in a mead hall (generators/meadHallGenerator.js): the long tables, laid and frosted over; its benches; the chief's high seat; and the hearth, laid with dry wood, snow on it from the smoke
       hole above, the only light in there. It was never lit: the player can (encounters/meadHearth.js), and it burns from then on */
    MEAD_TABLE: { sheet: 'objMeadTable', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    MEAD_BENCH_1: { sheet: 'objMeadBench1', spriteX: 0, spriteY: 0, width: 3, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    MEAD_BENCH_2: { sheet: 'objMeadBench2', spriteX: 0, spriteY: 0, width: 3, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    HIGH_SEAT: { sheet: 'objHighSeat', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    MEAD_HEARTH: { sheet: 'objMeadHearth', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'mead_hearth', isRepeatable: true }, light: { hasLight: true, radius: 6, color: '150, 180, 225', maxAlpha: 0.5, flickerSpeed: 0.01, flickerAmp: 0.05 } },
    MEAD_HEARTH_LIT: { sheet: 'objMeadHearthLit', spriteX: 0, spriteY: 0, width: 3, height: 2, frames: 32, speed: 0.1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 },
        light: { hasLight: true, radius: 10, color: '255, 130, 50', maxAlpha: 0.85, flickerSpeed: 0.1, flickerAmp: 0.35 } },
    // a shop's: whoever stands behind it is spoken to across it (`across`: OverworldController.getFacedObject)
    SHOP_COUNTER: { sheet: 'objCounter', spriteX: 0, spriteY: 0, width: 2, height: 1, across: true, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    SHOP_SHELF_1: { sheet: 'objShopShelf1', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SHOP_SHELF_2: { sheet: 'objShopShelf2', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SHOP_SHELF_3: { sheet: 'objShopShelf3', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SHOP_RACK: { sheet: 'objShopRack', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    SHOP_DISPLAY_1: { sheet: 'objShopDisplay1', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    SHOP_DISPLAY_2: { sheet: 'objShopDisplay2', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    BED_RED: { sheet: 'objBedRed', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 2 } },
    BED_BLUE: { sheet: 'objBedBlue', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 2 } },
    BOOKSHELF: { sheet: 'objBookshelf', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    WARDROBE: { sheet: 'objWardrobe', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_wardrobe', name: 'wardrobe' } },
    FIREPLACE: { sheet: 'objFireplace', spriteX: 0, spriteY: 0, width: 2, height: 2, frames: 4, speed: 0.1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 }, light: { hasLight: true, radius: 7, color: '255, 140, 60', maxAlpha: 0.85, flickerSpeed: 0.1, flickerAmp: 0.3 } },
    CANDELABRA: { sheet: 'objCandelabra', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, light: { hasLight: true, radius: 5, color: '255, 190, 110', maxAlpha: 0.7, flickerSpeed: 0.12, flickerAmp: 0.3 } },
    RUG_SMALL: { sheet: 'objRugSmall', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, underlay: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    RUG_GREEN: { sheet: 'objRugGreen', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, underlay: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    RUG_LONG: { sheet: 'objRugLong', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: false, isGround: true, underlay: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    DOORMAT: { sheet: 'objDoormat', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, underlay: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },

    /* the inside of a house or workshop door (HouseGenerator / CraftingHouseGenerator put it on the south wall); it leads back out (SceneManager's 'exit_interior'). 2 tiles tall like every door: the door itself is 1.5 tiles (the lowest 48 px of the 64 px frame) and the top 10 px of the frame are the wall above it, painted into objHouseExitDoor.png.
       The generators put it on the row below the doorway cell, so the sprite fills the two wall-face rows; the hitbox (the cell you walk onto) is the doorway cell one row up. isGround draws it under the player, so you stand in front of the door while it opens. */
    HOUSE_EXIT_DOOR: {
      sheet: 'objHouseExitDoor',
      spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true }
    },
     HOUSE_DOOR_WOODEN: {
      sheet: snowy('objHouseDoorWooden'),
      spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'HOUSE_INTERIOR', isRepeatable: true }
    },
    // Vicus Paludis (world/paludis.js): the doors of the houses with a letter in them, and of the others, small and big, one of which has the cellar under it
    PALUDIS_HOUSE_DOOR: { sheet: 'objHouseDoorWooden', spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'PALUDIS_HOUSE', isRepeatable: true } },
    PALUDIS_CELLAR_HOUSE_DOOR: { sheet: 'objHouseDoorWooden', spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'PALUDIS_CELLAR_HOUSE', isRepeatable: true } },
    PALUDIS_BIG_HOUSE_DOOR: { sheet: 'objBlacksmithDoor', spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'PALUDIS_CELLAR_HOUSE', isRepeatable: true } },
    /* the same door on the one house of each village the Crazed Shopkeeper keeps (villagePlanner.js _planShopkeeper): it opens into his house */
    SHOPKEEPER_HOUSE_DOOR: {
      sheet: snowy('objHouseDoorWooden'),
      spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
      interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'SHOPKEEPER_HOUSE', isRepeatable: true }
    },
    // a mead hall's door (MEAD_HALL_INTERIOR)
    MEAD_HALL_DOOR: {
        sheet: 'objMeadHallDoor',
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'MEAD_HALL_INTERIOR', isRepeatable: true }
    },
    /* the castle town house's door: plates of dark iron, strapped and studded (tools/art/castleDoor.py); it leads into an ordinary house */
    CASTLE_DOOR: {
        sheet: 'objCastleDoor',
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'HOUSE_INTERIOR', isRepeatable: true }
    },
    // the armory's door: the same iron door (it swings open as you step in), into the armory (ARMORY_INTERIOR)
    CASTLE_ARMORY_DOOR: {
        sheet: 'objCastleDoor',
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'ARMORY_INTERIOR', isRepeatable: true }
    },
    // the way out of the keep and the armory: the iron door seen from inside (as HOUSE_EXIT_DOOR: anchored under the doorway, its hitbox on the doorway cell)
    CASTLE_EXIT_DOOR: {
        sheet: 'objCastleDoor',
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true }
    },
    // a blacksmith house's door: inside, the workshop with every crafting station (the Hooded Stranger lives in the first one entered: InteriorFactory)
    SMITHY_DOOR: {
        sheet: snowy('objBlacksmithDoor'),
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'ABANDONED_WORKSHOP', isRepeatable: true }
    },
    /* the door of the village's one required workshop, which is a blacksmith house too (structures.js WORKSHOP): the same door, the same room */
    WORKSHOP_DOOR: {
        sheet: snowy('objBlacksmithDoor'),
        spriteX: 0, spriteY: 7, width: 1, height: 2, frames: 6, speed: 0.1, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'ABANDONED_WORKSHOP', isRepeatable: true }
    },

    // ==========================================
    // CAVE MOUTHS (3 x 3 cells, painted into a cliff face; only the middle cell of the bottom row is the doorway).
    // `walkIn: true` on a WARP: with a single frame there is no door to open, so OverworldController.finishMove warps as soon as you step on the doorway cell.
    // `roomTypes` on a WARP: the interior by the biome the door stands in (SceneManager), `roomType` where the biome is not listed: a cave mouth
    // in the snowy mountains opens into an ice cave, one in the desert into a sandstone cave (interiorDefinitions.js).
    // ==========================================
    CAVE_ENTRANCE: {
        sheet: { default: 'objCaveEntrance', DESERT: 'objCaveEntranceDesert', SNOWY_MOUNTAINS: 'objCaveEntranceSnow', SEA_OF_GLASS: 'objCaveEntranceGlass', CRATERS: 'objCaveEntranceCrater' },
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'CAVE', roomTypes: { SNOWY_MOUNTAINS: 'ICE_CAVE', DESERT: 'DESERT_CAVE', SEA_OF_GLASS: 'DESERT_CAVE' }, isRepeatable: true, walkIn: true }
    },
    // the same in a cliff two tall, all of it in the rock (bluffs.js; tools/art/caveMouthTall.py)
    CAVE_ENTRANCE_TALL: {
        sheet: { default: 'objCaveEntranceTall', DESERT: 'objCaveEntranceDesertTall', SNOWY_MOUNTAINS: 'objCaveEntranceSnowTall', CAPITAL_BLIGHT: 'objCaveEntranceBlightTall', CRATERS: 'objCaveEntranceCraterTall' },
        spriteX: 0, spriteY: 0, width: 3, height: 4, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'CAVE', roomTypes: { SNOWY_MOUNTAINS: 'ICE_CAVE', DESERT: 'DESERT_CAVE', SEA_OF_GLASS: 'DESERT_CAVE' }, isRepeatable: true, walkIn: true }
    },
    /* The hidden staircase: what the altar in the plains cave (CATACOMBS_ALTAR) gives way to once its skull is touched (story/encounters/story/catacombsAltar.js:
       REPLACE_OBJECT). The altar's 3 x 3 cells; the stairwell runs down the middle column and its top step (the middle of the bottom row) leads into the
       catacombs under the cave. walkIn: stepping onto it goes down. */
    CATACOMBS_STAIRS: {
        sheet: 'objCatacombsStairs',
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: true, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'CATACOMBS', isRepeatable: true, walkIn: true }
    },
    /* The hatch into the Panzerian halls (act III): a round iron hatch with a tiger on its lid, set flat in the yard of the outpost by Mentoras's camp
       (a story object: WorldManager.noticeCampOutpost, hallsHatchObjects). 2 x 2, walked onto (halls_hatch: shut until the outpost is taken). */
    HALLS_HATCH: {
        sheet: 'objHallsHatch',
        spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'halls_hatch', isRepeatable: true, walkIn: true }
    },
    // the hatch open (hatch_open): the way down, walked onto, into the halls (PANZERIAN_HALLS); out again a row below it
    HALLS_HATCH_OPEN: {
        sheet: 'objHallsHatchOpen',
        spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 2, h: 2 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'PANZERIAN_HALLS', isRepeatable: true, walkIn: true }
    },
    /* the way back up out of the catacombs, in the south rim where a cave has its mouth: it leads back to the cave, at the foot of the hidden staircase */
    CATACOMBS_EXIT: {
        sheet: 'objCatacombsExit',
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true }
    },
    // ==========================================
    // THE CATACOMBS' GATE PUZZLE (world/catacombPuzzle.js): a lever in each far room, a cold brazier for each lever by the gate, and the gate itself.
    // ==========================================
    // an unpulled lever's rune glows faintly, so it can be found in the dark; pulled, it burns bright
    LEVER: { sheet: 'objLever', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SWITCH', isRepeatable: true }, light: { hasLight: true, radius: 1.4, color: '120, 200, 255', maxAlpha: 0.3, flickerSpeed: 0.05, flickerAmp: 0.3 } },
    LEVER_ON: { sheet: 'objLeverOn', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, light: { hasLight: true, radius: 1.6, color: '120, 220, 255', maxAlpha: 0.45 } },
    BRAZIER_UNLIT: { sheet: 'objBrazierUnlit', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    /* 3 cells wide, 2 tall; its bottom row closes the corridor into the main chamber. Raised, it can be walked under. */
    CATACOMB_GATE: { sheet: { default: 'objCatacombGate', SAND_CASTLE_INTERIOR: 'objSandGate' }, spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    CATACOMB_GATE_OPEN: { sheet: { default: 'objCatacombGateOpen', SAND_CASTLE_INTERIOR: 'objSandGateOpen' }, spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    // THE BOSS'S HALL (world/catacombPuzzle.js): between the gate and the main chamber, a dark round hall where the Infernus Sentinel, a living stone statue
    // of a cosmic knight on its plinth, guards the doorway down to the Infernus kingdom: the lever behind it raises a second gate into the main chamber.
    // Coming within 3 cells wakes it (story/encounters/catacombDepths.js). The lever does nothing while the Sentinel stands. Drawn like the hooded stranger,
    // from its character's own overworld sheet (npcBody), only bigger: 128 px frames where a person has 64, standing on a base three cells wide centred on
    // its cell. The faint violet starlight in its cracks is all the light in the hall.
    INFERNUS_SENTINEL: {
        ...npcBody('INFERNUS_SENTINEL'),
        character: { ...npcBody('INFERNUS_SENTINEL').character, frame: { w: 128, h: 128, shiftX: 0 } },
        hitbox: { xOffset: -1, yOffset: 0, w: 3, h: 1 },
        interaction: { type: 'ENCOUNTER', id: 'infernus_sentinel', triggerRadius: 3 },
        light: { hasLight: true, radius: 3.2, color: '165, 140, 255', maxAlpha: 0.6, flickerSpeed: 0.03, flickerAmp: 0.3 }
    },
    BOSS_LEVER: { sheet: 'objLever', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SWITCH', isRepeatable: true }, light: { hasLight: true, radius: 1.4, color: '120, 200, 255', maxAlpha: 0.3, flickerSpeed: 0.05, flickerAmp: 0.3 } },
    // THE VAULT (story/encounters/catacombDepths.js): a side room of chests and crates behind a locked door of iron-bound oak; a small iron key opens it.
    // 3 x 2 cells like the gate, its bottom row closing the passage in; open, it can be walked through.
    VAULT_DOOR: { sheet: 'objVaultDoor', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'catacomb_vault_door' } },
    VAULT_DOOR_OPEN: { sheet: 'objVaultDoorOpen', spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    // ==========================================
    // THE CATACOMBS' TRAPS (story/encounters/catacombTraps.js): stepping on one springs it (a walk-in encounter: a Dexterity saving throw for the arrows, Vigor for the pit and the blades). Each is one floor tile:
    // a raised pressure plate of the floor's own stone with a few slight cracks, all three alike, so in the dark they are easy to miss and impossible to tell
    // apart. Spent, the plate is pressed down level with the floor and does nothing more.
    // ==========================================
    TRAP_ARROW: { sheet: 'objTrapArrow', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'arrow_trap', walkIn: true } },
    TRAP_ARROW_SPRUNG: { sheet: 'objTrapArrowSprung', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    TRAP_PIT: { sheet: 'objTrapPit', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'pit_trap', walkIn: true } },
    TRAP_PIT_SPRUNG: { sheet: 'objTrapPitSprung', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    TRAP_AXES: { sheet: 'objTrapAxes', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'swinging_axes', walkIn: true } },
    TRAP_AXES_SPRUNG: { sheet: 'objTrapAxesSprung', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 0, h: 0 } },
    // the catacombs' own barrels (the ordinary CRATE stands among them): an ancient one holds what the dead were laid to rest with; a ruined one has burst,
    // and little is left in it but staves and scraps
    ANCIENT_BARREL: { sheet: 'objAncientBarrel', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_ancient_barrel', name: 'ancient barrel' } },
    RUINED_BARREL: { sheet: 'objRuinedBarrel', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SEARCH', lootTableId: 'container_ruined_barrel', name: 'ruined barrel' } },
    // the ice caves' puzzle boulders (generators/icePuzzle.js): frozen into the lake, so they cannot be mined or moved, only slid against
    ICE_BOULDER_1: { sheet: 'objSnowyBoulder1', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    ICE_BOULDER_2: { sheet: 'objSnowyBoulder2', spriteX: 1, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, blocksLight: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    /* The bones of someone who came down into the cave long ago, at the bottom of its deepest room in place of the iron chest (one cave in two,
       interiorDefinitions.js). Searched, they give up what they held on to: an insight of the cave's own element (`finds`, by the biome the
       bones lie in: the plains' caves earth, the ice caves ice, the sandstone caves fire). Once only. */
    ANCIENT_SKELETON: {
        sheet: 'objAncientSkeleton', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 },
        interaction: {
            type: 'SEARCH', name: 'ancient skeleton', message: 'Under the bony fingers, an insight, kept safe all these years.',
            finds: { default: [{ id: 'insight_of_earth', qty: 1 }], ICE_CAVE_INTERIOR: [{ id: 'insight_of_ice', qty: 1 }], DESERT_CAVE_INTERIOR: [{ id: 'insight_of_fire', qty: 1 }] }
        }
    },
    /* THE SAND CASTLE (story/encounters/sandCastle.js): the ruin of a towered castle of packed sand, standing in the open desert only while a
       sandstorm blows (`weather`: WorldManager hides it, and its gateway, in any other weather: not drawn, not solid, not there). One spot in each
       160 x 160 cells of desert can hold one (biomeDefinitions.js DESERT, `_ANYWHERE`; `clearance`: nothing else grows on its ground). 12 x 12 cells,
       its walls the four rows above its bottom row (solid but for the gateway's two columns), the dunes heaped before them walked over. Its gateway
       (SAND_CASTLE_GATEWAY, a `companion`) is walked into, like a cave mouth, and leads into its halls (interiorDefinitions.js SAND_CASTLE). */
    /* The bones of a great horned beast, long dead in the open desert (4 x 4, solid across its bottom two rows): one region site in 96 x 96 cells
       holds one, half the time. The first the player comes near is where Kagerou sits (WorldManager.noticeKagerouBones), in front of it. */
    GREAT_SKELETON: { sheet: 'objGreatSkeleton', spriteX: 0, spriteY: 0, width: 4, height: 4, isSolid: true, isGround: false, isAnchor: true,
        hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 },
        clearance: { left: 1, right: 4, up: 3, down: 2 } },   // (its picture, and open sand round it and before it, where Kagerou sits)
    SAND_CASTLE: { sheet: 'objSandCastle', spriteX: 0, spriteY: 0, width: 12, height: 12, isSolid: true, isGround: false, isAnchor: true, blocksLight: 6, weather: 'SANDSTORM',
        hitboxes: [{ xOffset: 1, yOffset: -4, w: 10, h: 3 }, { xOffset: 1, yOffset: -1, w: 4, h: 1 }, { xOffset: 7, yOffset: -1, w: 4, h: 1 }],
        clearance: { left: 0, right: 11, up: 11, down: 3 },   // (its picture, and three rows of open sand before its gateway)
        companions: [{ id: 'SAND_CASTLE_GATEWAY', dx: 5, dy: -1 }] },
    SAND_CASTLE_GATEWAY: { sheet: 'objSandCastleGateway', spriteX: 0, spriteY: 0, width: 2, height: 1, isSolid: false, isGround: true, isAnchor: true, weather: 'SANDSTORM', hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'SAND_CASTLE', isRepeatable: true, walkIn: true } },
    // the way back up out of its halls, into the desert (a stairway in the entrance hall's north wall, in sand)
    SAND_CASTLE_EXIT: {
        sheet: 'objSandCastleExit',
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true }
    },
    /* Its block puzzles (world/sandCastlePuzzle.js, tools/art/sandCastlePuzzle.py): a hooded knight's statue on its plinth, pushed a cell by walking into it
       (`pushable`), never out of its room; a pressure plate set into the floor; and the statue on the plate, pressing it (that plate's gate rises) */
    SAND_BLOCK: { sheet: 'objSandBlock', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, pushable: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SAND_PLATE: { sheet: 'objSandPlate', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    SAND_PLATE_BLOCK: { sheet: 'objSandPlateBlock', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, pushable: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    // a ruined sandstone column standing in the castle's halls (2 x 4, solid across its base: SandCastleGenerator._pillar)
    SAND_PILLAR: { sheet: 'objSandPillar', spriteX: 0, spriteY: 0, width: 2, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    // a great hooded knight carved in sandstone, hands on his planted sword, flanking the way north out of the great hall (3 x 4)
    SAND_STATUE: { sheet: 'objSandStatue', spriteX: 0, spriteY: 0, width: 3, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 3, h: 1 } },
    /* the Sand King on his throne at the head of the throne room (5 x 4: the throne in the middle three columns, its dais the bottom two rows); coming
       within 4 cells wakes him (story/encounters/sandCastle.js). Beaten, he is gone, and his throne stands empty (SAND_THRONE). */
    SAND_KING: { sheet: 'objSandKing', spriteX: 0, spriteY: 0, width: 5, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 1, yOffset: -1, w: 3, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'sand_king', triggerRadius: 4 } },
    SAND_THRONE: { sheet: 'objSandThrone', spriteX: 0, spriteY: 0, width: 5, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 1, yOffset: -1, w: 3, h: 2 } },
    /* THE DESERT FORT (structures.js DESERT_FORT, fortPlanner.js; art: tools/art/desertFort.py). A ring of log palisade with a watchtower on each corner,
       a gate in the south wall, tents and the crafting tent inside, spike walls out on the sand.
       FORT_PALISADE_n: one stake post of the wall (1 x 3, solid on its cell), frame n of its sheet: n = N 1 + E 2 + S 4 + W 8 for the sides the wall
       goes on (the gate and the towers count as wall), + 16 for the second look (the logs in another order). The planner works the frame out as it
       builds, so a piece always meets the gate and the towers. */
    ...Object.fromEntries(Array.from({ length: 32 }, (_, n) => [`FORT_PALISADE_${n}`, { sheet: { default: 'objFortPalisade', MARIONETTE_FOREST: 'objFortPalisadeMarsh' }, spriteX: 0, spriteY: 0, width: 1, height: 3, frames: 32, frame: n, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } }])),
    // the gate (6 x 6): two log posts on the wall line with the doors flung wide and lying back against them (the two cells either side, solid), the
    // two middle cells clear sand to walk through, a walkway over them; its outer cells are the palisade's straight run, so the wall goes on into it
    FORT_GATE: { sheet: { default: 'objFortGate', MARIONETTE_FOREST: 'objFortGateMarsh' }, spriteX: 0, spriteY: 0, width: 6, height: 6, isSolid: true, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 0, yOffset: 0, w: 2, h: 1 }, { xOffset: 4, yOffset: 0, w: 2, h: 1 }] },
    // a watchtower over a corner of the wall (5 x 6, seen square from the front; its legs solid across the bottom two rows, its middle column on the corner)
    FORT_TOWER: { sheet: { default: 'objFortTower', MARIONETTE_FOREST: 'objFortTowerMarsh' }, spriteX: 0, spriteY: 0, width: 5, height: 6, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 5, h: 2 } },
    /* the tents (doorway on the middle column of the bottom row; the cell itself is the door object, FORT_TENT_DOOR / FORT_CRAFT_TENT_DOOR):
       a soldier's tent (5 x 4) and the crafting tent (7 x 5), the fort's workshop: solid across their bottom two rows where the canvas stands; the outermost
       column on either side is bare ground in the picture, and is walked on */
    FORT_TENT: { sheet: 'objFortTent', spriteX: 0, spriteY: 0, width: 5, height: 4, isSolid: true, isGround: false, isAnchor: true,
        hitboxes: [{ xOffset: 1, yOffset: -1, w: 3, h: 1 }, { xOffset: 1, yOffset: 0, w: 1, h: 1 }, { xOffset: 3, yOffset: 0, w: 1, h: 1 }] },
    FORT_CRAFT_TENT: { sheet: 'objFortCraftTent', spriteX: 0, spriteY: 0, width: 7, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 5,
        hitboxes: [{ xOffset: 1, yOffset: -1, w: 5, h: 1 }, { xOffset: 1, yOffset: 0, w: 2, h: 1 }, { xOffset: 4, yOffset: 0, w: 2, h: 1 }] },
    FORT_TENT_DOOR: { sheet: 'objFortTentDoor', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'TENT_INTERIOR', isRepeatable: true, walkIn: true } },
    FORT_CRAFT_TENT_DOOR: { sheet: 'objFortTentDoor', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'TENT_WORKSHOP', isRepeatable: true, walkIn: true } },
    // inside a tent: the way out, a lantern and a bedroll
    /* the way out of a tent, as a cave's: a gap of dusty daylight between the flaps (3 x 2, drawn over the south wall; its middle column the doorway,
       so it is anchored a column to the left: interiorDefinitions `exitDx`), and a light in the gloom */
    TENT_EXIT_DOOR: { sheet: { default: 'objTentExitDoor', TENT_INTERIOR_SNOW: 'objTentExitDoorSnow', TENT_INTERIOR_MARSH: 'objTentExitDoorMarsh' }, spriteX: 0, spriteY: 0, width: 3, height: 2, isSolid: false, isGround: true, isAnchor: true, hitbox: { xOffset: 1, yOffset: -1, w: 1, h: 1 },
        lights: [{ hasLight: true, dx: 1.5, dy: 0.2, radius: 4.2, color: '255, 214, 150', maxAlpha: 0.62, flickerSpeed: 0.02, flickerAmp: 0.05 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true } },
    // its light: a battered oil lantern sitting on a rough little table, square to the room and the size of the game's other small tables (1 x 1), a
    // weak dirty flame: the only light in a tent but the day at its doorway, and not much of one (the light at the lantern, on the table's top)
    TENT_LANTERN: { sheet: 'objTentLantern', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        lights: [{ hasLight: true, dx: 0.55, dy: 0.25, radius: 3.6, color: '225, 140, 60', maxAlpha: 0.6, flickerSpeed: 0.09, flickerAmp: 0.45 }] },
    TENT_BEDROLL: { sheet: 'objTentBedroll', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 1, h: 2 } },
    // spike walls out on the sand: segments (2 x 2, seen square from the front, slim stakes; solid along their bottom row) laid end to end in runs,
    // and a rack of spears and a shield in the yard (seen square from the front)
    FORT_BARRICADE_1: { sheet: 'objFortBarricade1', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    FORT_BARRICADE_2: { sheet: 'objFortBarricade2', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    /* SKIRMISH: an Alterian legion's assault on a Panzerian outpost, in the snow before its gate (fortPlanner.js, outpost mode), 5 x 2 tiles: two
       legionaries against a horned frozen warrior and a frozen trapper of its garrison, shuffling as they fight (8 frames: tools/art/skirmishSprite.py). Come within 4 tiles and the
       Skirmish encounter starts (story/encounters/skirmish.js); once it is decided they are gone. Solid along its bottom row. */
    SKIRMISH: { sheet: 'objSkirmish', spriteX: 0, spriteY: 0, width: 5, height: 2, frames: 8, speed: 0.16, isSolid: true, isGround: false, isAnchor: true,
        hitbox: { xOffset: 0, yOffset: 0, w: 5, h: 1 }, interaction: { type: 'ENCOUNTER', id: 'skirmish', triggerRadius: 4 } },
    /* THE PANZERIAN WAR OUTPOST's camp (structures.js PANZERIAN_OUTPOST; art tools/art/outpostArt.py, PixelLab): the soldiers' war tents of black
       canvas and hide on iron poles (the same feet and doorways as the desert fort's, the rooms inside pitched on snow), the command tent at the head
       of the yard (the workshop inside), the horde's war banners; it is lit by standing torches */
    OUTPOST_TENT: { sheet: 'objOutpostTent', spriteX: 0, spriteY: 0, width: 5, height: 4, isSolid: true, isGround: false, isAnchor: true,
        hitboxes: [{ xOffset: 0, yOffset: -1, w: 5, h: 1 }, { xOffset: 0, yOffset: 0, w: 2, h: 1 }, { xOffset: 3, yOffset: 0, w: 2, h: 1 }] },
    OUTPOST_COMMAND_TENT: { sheet: 'objOutpostCommandTent', spriteX: 0, spriteY: 0, width: 7, height: 5, isSolid: true, isGround: false, isAnchor: true, blocksLight: 5,
        hitboxes: [{ xOffset: 1, yOffset: -1, w: 5, h: 1 }, { xOffset: 1, yOffset: 0, w: 2, h: 1 }, { xOffset: 4, yOffset: 0, w: 2, h: 1 }] },
    OUTPOST_TENT_DOOR: { sheet: 'objFortTentDoor', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'TENT_INTERIOR_SNOW', isRepeatable: true, walkIn: true } },
    OUTPOST_COMMAND_TENT_DOOR: { sheet: 'objFortTentDoor', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: false, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        interaction: { type: 'WARP', id: 'procedural_room_trigger', roomType: 'TENT_WORKSHOP_SNOW', isRepeatable: true, walkIn: true } },
    OUTPOST_BANNER: { sheet: 'objOutpostBanner', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    /* the war machines: ballistas (4 x 4), each aiming out over the wall nearest it (1 and 2 aim north, away from the viewer; S at the viewer; E
       and W side-on), and a trebuchet (5 x 6); solid across their bases */
    FORT_BALLISTA_1: { sheet: 'objFortBallista1', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    FORT_BALLISTA_2: { sheet: 'objFortBallista2', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    FORT_BALLISTA_S: { sheet: 'objFortBallistaS', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    FORT_BALLISTA_E: { sheet: 'objFortBallistaE', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    FORT_BALLISTA_W: { sheet: 'objFortBallistaW', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    FORT_TREBUCHET: { sheet: 'objFortTrebuchet', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    /* the battlements at the crossings of the border river between Altus and Panzeria (borderWorks.js): siege weapons wrecked where they stood, both kingdoms' banners in rags, the
       fallen stone of their walls, and their dead */
    BALLISTA_WRECK_N: { sheet: 'objBallistaWreckN', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    BALLISTA_WRECK_S: { sheet: 'objBallistaWreckS', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    BALLISTA_WRECK_E: { sheet: 'objBallistaWreckE', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    BALLISTA_WRECK_W: { sheet: 'objBallistaWreckW', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    WAR_TREBUCHET_N: { sheet: 'objWarTrebuchetN', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    WAR_TREBUCHET_S: { sheet: 'objWarTrebuchetS', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    WAR_TREBUCHET_E: { sheet: 'objWarTrebuchetE', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    WAR_TREBUCHET_W: { sheet: 'objWarTrebuchetW', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    TREBUCHET_WRECK_N: { sheet: 'objTrebuchetWreckN', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    TREBUCHET_WRECK_S: { sheet: 'objTrebuchetWreckS', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    TREBUCHET_WRECK_E: { sheet: 'objTrebuchetWreckE', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    TREBUCHET_WRECK_W: { sheet: 'objTrebuchetWreckW', spriteX: 0, spriteY: 0, width: 4, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 } },
    ...Object.fromEntries([['ALTUS_WAR_BANNER', 'objAltusWarBanner', 3], ['PANZERIAN_WAR_BANNER', 'objPanzerianWarBanner', 3]].map(([id, sheet, height]) => [id, { sheet, spriteX: 0, spriteY: 0, width: 2, height, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } }])),
    ...Object.fromEntries([['LEGIONARY', 'LEGIONARY', 'DOWN'], ['WATCHMAN', 'WATCHMAN', 'LEFT'], ['WARRIOR', 'FROSTBITTEN_WARRIOR', 'DOWN'], ['TRAPPER', 'FROZEN_TRAPPER', 'RIGHT']].map(([name, who, way]) => [`BORDER_DEAD_${name}`, { ...npcBody(who, way, { lying: true }), isSolid: false }])),
    /* ... and those who are at it still, a legionary and a frozen warrior (`spar`: how MapRenderer.drawCharacterObject moves them); walked up to, story/encounters/borderDuel.js */
    ...Object.fromEntries([['LEGIONARY', 'LEGIONARY'], ['WARRIOR', 'FROSTBITTEN_WARRIOR']].flatMap(([name, who]) => ['LEFT', 'RIGHT'].map((way) => [`BORDER_DUEL_${name}_${way}`, { ...npcBody(who, way, { spar: true }), interaction: { type: 'ENCOUNTER', id: 'border_duel' } }]))),
    FORT_WEAPON_RACK: { sheet: 'objFortRack', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    CAVE_EXIT_DOOR: {
        sheet: { default: 'objCaveExit', ICE_CAVE_INTERIOR: 'objCaveExitIce', DESERT_CAVE_INTERIOR: 'objCaveExitDesert', FOREST_CAVE_INTERIOR: 'objCaveExitForest' },
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true }
    },

    /* --- The Panzerian halls (generators/hallsGenerator.js, world/hallsPuzzle.js) --- */
    // the stairway back up from the landing, into the outpost
    HALLS_EXIT: {
        sheet: 'objHallsExit',
        spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: false, isGround: false, isAnchor: true, hitboxes: [{ xOffset: 1, yOffset: 0, w: 1, h: 1 }],
        interaction: { type: 'WARP', id: 'exit_interior', isRepeatable: true, walkIn: true }
    },
    // a block of slag, pushed by walking into it (`pushable`), never out of its room; into the lava of a channel it sinks and cools to a crust
    HALLS_SLAG: { sheet: 'objHallsSlag', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, pushable: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        light: { hasLight: true, radius: 1.6, color: '255, 90, 20', maxAlpha: 0.35, flickerSpeed: 0.04, flickerAmp: 0.2 } },
    SLAG_CRUST: { sheet: 'objSlagCrust', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    // the pressure plate of a plate room, and a block of slag pressing it
    HALLS_PLATE: { sheet: 'objHallsPlate', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: false, isGround: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    HALLS_PLATE_SLAG: { sheet: 'objHallsPlateSlag', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, pushable: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    // an anvil bolted to the floor of a puzzle room: in the way, for good
    HALLS_ANVIL: { sheet: 'objHallsAnvil', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    // a steam valve of the great gate (turned: its gauge by the gate lights), and the gauges themselves
    HALLS_VALVE: { sheet: 'objHallsValve', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SWITCH', isRepeatable: true } },
    HALLS_VALVE_OPEN: { sheet: 'objHallsValveOpen', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    HALLS_GAUGE: { sheet: 'objHallsGauge', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 } },
    HALLS_GAUGE_LIT: { sheet: 'objHallsGaugeLit', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        light: { hasLight: true, radius: 3.5, color: '255, 170, 60', maxAlpha: 0.7, flickerSpeed: 0.08, flickerAmp: 0.3 } },
    // the reset lever at the door of a puzzle room
    HALLS_RESET: { sheet: 'objHallsReset', spriteX: 0, spriteY: 0, width: 1, height: 1, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 }, interaction: { type: 'SWITCH', isRepeatable: true } },
    // the Maulwurf: the Panzerians' digging construct, in the hangar
    MAULWURF: { sheet: 'objMaulwurf', spriteX: 0, spriteY: 0, width: 6, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 6, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'maulwurf', isRepeatable: true } },
    // where it stood, once it has dug its way out (hallsGenerator.js storyObjects)
    MAULWURF_TUNNEL: { sheet: 'objHallsTunnel', spriteX: 0, spriteY: 0, width: 6, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 6, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'maulwurf_tunnel', isRepeatable: true } },
    // the great forge of the foundry and the old cistern of the clan halls: what the Maulwurf's boiler wants (story/encounters/story/maulwurf.js)
    HALLS_FORGE: { sheet: 'objHallsForge', spriteX: 0, spriteY: 0, width: 4, height: 4, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 },
        light: { hasLight: true, radius: 6, color: '255, 110, 35', tint: 0.8, maxAlpha: 0.9, glow: 0.07, flickerSpeed: 0.08, flickerAmp: 0.4 }, interaction: { type: 'ENCOUNTER', id: 'great_forge', isRepeatable: true } },
    HALLS_CISTERN: { sheet: 'objHallsCistern', spriteX: 0, spriteY: 0, width: 4, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 4, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'halls_cistern', isRepeatable: true } },
    // the brothers in the hangar (story/heroes.js hallsPeople)
    // the cage by the barracks' lever on the new road (story/encounters/story/roadNorth.js north_cage; tools/art/hallsCage.py): Nikolai in it, and left open behind him
    NIKOLAI_CAGE: { sheet: 'objHallsCageNikolai', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    HALLS_CAGE_OPEN: { sheet: 'objHallsCageOpen', spriteX: 0, spriteY: 0, width: 3, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 3, h: 2 } },
    JAEGER_HALLS: { ...npcBody('JAEGER'), interaction: { type: 'ENCOUNTER', id: 'jaeger_halls', isRepeatable: true } },
    NIKOLI_HALLS: { ...npcBody('NIKOLI'), interaction: { type: 'ENCOUNTER', id: 'nikoli_halls', isRepeatable: true } },
    // a slab at the foot of the Glass Glacier with the shadows of many hands on it, burnt from within: in its hollows (landPlan.js GLACIER.HOLDS)
    GLASS_HANDS: { sheet: 'objGlassHands', ...SLAB, interaction: { type: 'ENCOUNTER', id: 'glass_hands', isRepeatable: true } },
    // the Maulwurf where the dig came out, in Namuh (world/namuhSites.js): it takes the party back up
    MAULWURF_LANDED: { sheet: 'objMaulwurf', spriteX: 0, spriteY: 0, width: 6, height: 5, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: -1, w: 6, h: 2 },
        interaction: { type: 'ENCOUNTER', id: 'maulwurf_landed', isRepeatable: true } },
    // the city's furniture: an upright boiler, its firebox glowing; a machine of great gears; a tiger in basalt on its plinth
    HALLS_BOILER: { sheet: 'objHallsBoiler', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 },
        light: { hasLight: true, radius: 3, color: '255, 120, 40', maxAlpha: 0.55, flickerSpeed: 0.1, flickerAmp: 0.35 } },
    HALLS_GEARS: { sheet: 'objHallsGears', spriteX: 0, spriteY: 0, width: 2, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
    // a brazier of the Panzerian halls
    HALLS_BRAZIER: { sheet: 'objHallsBrazier', spriteX: 0, spriteY: 0, width: 1, height: 2, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 1, h: 1 },
        light: { hasLight: true, radius: 5.5, color: '255, 120, 40', tint: 0.8, maxAlpha: 0.9, glow: 0.07, flickerSpeed: 0.12, flickerAmp: 0.4 } },
    HALLS_TIGER: { sheet: 'objHallsTiger', spriteX: 0, spriteY: 0, width: 2, height: 3, isSolid: true, isGround: false, isAnchor: true, hitbox: { xOffset: 0, yOffset: 0, w: 2, h: 1 } },
};

// older saves: an outpost's iron braziers are standing torches now
MAP_OBJECTS_DEFINITIONS.OUTPOST_BRAZIER = MAP_OBJECTS_DEFINITIONS.STANDING_TORCH;

/* THE SHADE THINGS STAND IN (MapRenderer.drawShades), given to everything that stands on the ground: a tree in leaf the pool under its boughs
   ('crown'), a piece of a run (a fence, a fort's wall) a straight strip ('strip'), the rest a pool round their foot ('pool').
   None: what is part of the terrain or of a wall (doors, gates, cave mouths, stairs, a castle's and an outpost's own towers), and what lies flat (rugs,
   tracks, tufts of grass, plates, traps), so an object that is ground (isGround) only has one if it is named here. A person or a beast has its own. */
const CROWNS = ['MARIONETTE_TREE', 'AWAKE_MARIONETTE_TREE', 'QUIET_MARIONETTE_TREE', 'CUT_MARIONETTE_TREE', 'PINE_TREE', 'SNOWY_PINE_TREE', 'OAK_TREE_1', 'DEAD_TREE'];
const STRIPS = /^(WOODEN_FENCE_[HVTB]|FORT_PALISADE_|FORT_GATE$|FORT_BARRICADE_)/;
const NO_SHADE = /DOOR|EXIT|_ENTRANCE|GATEWAY|CATACOMB|^CASTLE_(TOWER_|KEEP|GATEHOUSE)|^OUTPOST_(TOWER_|GATE_)|^BOSS_LEVER|^FIREPLACE$|^CAVE_(VINES|WATERFALL)/;
const LOW = ['TULIPS_ORANGE', 'TULIPS_WHITE', 'TULIPS_RED', 'SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3', 'FLINT_ROCK', 'DESERT_SKULL', 'BONE_PILE', 'HEALING_HERB', 'CHOKING_NETTLE', 'ALOE_PLANT',
    'COTTON_PLANT', 'WHEAT_PLANT', 'INVIGORATING_HERB', 'ILLUMINATING_HERB', 'STOOL', 'CHAIR'];
for (const [id, d] of Object.entries(MAP_OBJECTS_DEFINITIONS)) {
    if (d.character || !d.sheet || NO_SHADE.test(id) || (d.isGround && !LOW.includes(id))) continue;
    MAP_OBJECTS_DEFINITIONS[id] = { ...d, shadow: CROWNS.includes(id) ? 'crown' : STRIPS.test(id) ? 'strip' : 'pool' };
}


/* ==========================================
   RESPAWNING: what grows back, and after how many in-game days.
   A tree you cut, a herb you pick, a stick, a flower or a rock you gather comes back this many days later (OverworldController schedules it through
   WorldManager.scheduleRespawn; WorldManager.expireRespawns brings it back). Anything not listed stays gone for good: ore deposits that hold iron,
   bones, chests, searched containers (a container only refills if it is listed in CONTAINER_REFILL_DAYS below) and every story object.
   Only the open world respawns things; houses and caves are built fresh from their seed and keep their own changes.
   ========================================== */
const HERB_DAYS = 7, TREE_DAYS = 7, SCRAP_DAYS = 7, ROCK_DAYS = 14;
export const RESPAWN_DAYS = {
    // trees (the stump goes with the cut tree)
    PINE_TREE: TREE_DAYS, SNOWY_PINE_TREE: TREE_DAYS, OAK_TREE_1: TREE_DAYS, DEAD_TREE: TREE_DAYS,
    // herbs and plants
    HEALING_HERB: HERB_DAYS, CHOKING_NETTLE: HERB_DAYS, ALOE_PLANT: HERB_DAYS, INVIGORATING_HERB: HERB_DAYS, ILLUMINATING_HERB: HERB_DAYS, COTTON_PLANT: HERB_DAYS, WHEAT_PLANT: HERB_DAYS,
    TULIPS_ORANGE: HERB_DAYS, TULIPS_WHITE: HERB_DAYS, TULIPS_RED: HERB_DAYS,
    // things lying on the ground
    STICK: SCRAP_DAYS, FLINT_ROCK: SCRAP_DAYS, SMALL_ROCKS_1: SCRAP_DAYS, SMALL_ROCKS_2: SCRAP_DAYS, SMALL_ROCKS_3: SCRAP_DAYS,
    SAND_DUNE_1: SCRAP_DAYS, SAND_DUNE_2: SCRAP_DAYS, SAND_DUNE_3: SCRAP_DAYS,
    // rock you mine (iron ore deposits are left out on purpose: they stay a finite, hard-won resource)
    BOULDER_1: ROCK_DAYS, BOULDER_2: ROCK_DAYS, SNOWY_BOULDER_1: ROCK_DAYS, SNOWY_BOULDER_2: ROCK_DAYS, SCORCHED_BOULDER_1: ROCK_DAYS, SCORCHED_BOULDER_2: ROCK_DAYS, CRATER_BOULDER_1: ROCK_DAYS, CRATER_BOULDER_2: ROCK_DAYS, WASTES_BOULDER_1: ROCK_DAYS, WASTES_BOULDER_2: ROCK_DAYS, SWAMP_BOULDER_1: ROCK_DAYS, SWAMP_BOULDER_2: ROCK_DAYS,
    COAL_DEPOSIT: ROCK_DAYS, COPPER_ORE_DEPOSIT: ROCK_DAYS, TIN_ORE_DEPOSIT: ROCK_DAYS, SALT_DEPOSIT: ROCK_DAYS
};
/* Containers you search (barrel, crate, wardrobe, sacks) refill after this many days. Left empty: searched containers stay searched. Add e.g. BARREL: 30 to refill them. */
export const CONTAINER_REFILL_DAYS = {};

for (const [id, days] of Object.entries(RESPAWN_DAYS)) {
    if (MAP_OBJECTS_DEFINITIONS[id]?.interaction) MAP_OBJECTS_DEFINITIONS[id].interaction.respawnDays = days;
}
for (const [id, days] of Object.entries(CONTAINER_REFILL_DAYS)) {
    if (MAP_OBJECTS_DEFINITIONS[id]?.interaction) MAP_OBJECTS_DEFINITIONS[id].interaction.refillDays = days;
}
