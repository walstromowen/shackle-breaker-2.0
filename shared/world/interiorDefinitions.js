// src/data/interiorDefinitions.js
/* What lies at the bottom of the deepest room of a cave (CaveGenerator._placeDepth). Offsets are from the anchor cell; a multi-cell entry gives
   `w` and `h`, and (dx, dy) is then its bottom-left cell. The cells the cluster spans are kept clear of other objects. */
// an iron chest flanked by a standing torch on each side, two cells away from it
const CHEST_AND_TORCHES = [
    { id: 'IRON_CHEST', dx: 0, dy: 0 },
    { id: 'STANDING_TORCH', dx: -2, dy: 0 },
    { id: 'STANDING_TORCH', dx: 2, dy: 0 }
];
// the mysterious altar (3 x 3, centred on the middle of the square) with a standing torch on each corner of a 5 x 5 square around it
const ALTAR = [
    { id: 'MYSTERIOUS_ALTAR', dx: -1, dy: 1, w: 3, h: 3 },
    { id: 'STANDING_TORCH', dx: -2, dy: -2 },
    { id: 'STANDING_TORCH', dx: 2, dy: -2 },
    { id: 'STANDING_TORCH', dx: -2, dy: 2 },
    { id: 'STANDING_TORCH', dx: 2, dy: 2 },
    // the skeletons of those who came before, lying about it (`loose`: laid down after the rest, each only if there is open floor for it)
    { id: 'SKELETON_REMAINS_1', dx: -4, dy: 0, w: 2, loose: true },
    { id: 'SKELETON_REMAINS_2', dx: 3, dy: -1, w: 2, loose: true },
    { id: 'SKELETON_REMAINS_3', dx: 3, dy: 3, w: 2, loose: true },
    { id: 'SKELETON_REMAINS_4', dx: -4, dy: 3, w: 2, loose: true },
    { id: 'SKELETON_REMAINS_2', dx: -2, dy: 5, w: 2, loose: true },
    { id: 'SKELETON_REMAINS_1', dx: 2, dy: 5, w: 2, loose: true }
];
// the bones of someone who came down here long ago, two cells long; searched, they give up an insight of the cave's own element (ANCIENT_SKELETON)
const ANCIENT_SKELETON = [{ id: 'ANCIENT_SKELETON', dx: 0, dy: 0, w: 2, h: 1 }];
/* `depthAlternatives`: each cave rolls once per entry, from its own seed (so a cave is always the same), and the first that hits replaces
   `depthObjects`. The ancient skeleton lies at the bottom of four caves in five; the iron chest is the rarer find. */
const SKELETON_MOSTLY = { chance: 0.8, objects: ANCIENT_SKELETON };

export const INTERIOR_DEFINITIONS = {
    // The plain house door (HOUSE_DOOR_WOODEN) and the warp's own default both ask for HOUSE_INTERIOR:
    HOUSE_INTERIOR: {
        generatorType: 'HOUSE',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        dead: true,   // (the mad lie dead in some of them: houseGenerator.js _layDead)
        lurkers: 0.45,   // (and in this share of them somebody waits in the corners: _hideLurkers)
        doorObject: 'HOUSE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    // the mead hall of a Panzerian village (MEAD_HALL_DOOR): one long room, everything ready for the winter, and nobody came in
    MEAD_HALL_INTERIOR: {
        generatorType: 'MEAD_HALL',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        doorObject: 'HOUSE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    // a house of Vicus Paludis searched for survivors (PALUDIS_HOUSE_DOOR): nobody is at home, and nothing to take but a letter
    PALUDIS_HOUSE: {
        generatorType: 'QUIET_HOUSE',
        biome: 'PALUDIS_HOUSE_INTERIOR',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        lurkers: 0.5,
        doorObject: 'HOUSE_EXIT_DOOR'
    },
    // any other house there (PALUDIS_CELLAR_HOUSE_DOOR, PALUDIS_BIG_HOUSE_DOOR): as those, but with a rug in the back room instead of a letter, and under one of them the mansion's cellar
    PALUDIS_CELLAR_HOUSE: {
        generatorType: 'QUIET_HOUSE',
        biome: 'PALUDIS_HOUSE_INTERIOR',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        flagstoneRooms: false,   // (the hole is sawn in planks)
        rug: 'PALUDIS_RUG',
        lurkers: 0.5,
        doorObject: 'HOUSE_EXIT_DOOR'
    },
    ABANDONED_HOUSE: {
        generatorType: 'HOUSE',
        floorTile: 'LAYER_2', // Wooden floor
        wallTile: 'LAYER_3',  // Wooden wall
        dead: true,   // (the mad lie dead in some of them: houseGenerator.js _layDead)
        lurkers: 0.45,
        doorObject: 'HOUSE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    // the Crazed Shopkeeper's house (SHOPKEEPER_HOUSE_DOOR, one per village): a house whose front room is his shop (`shopfront`: generators/houseGenerator.js _furnishShop),
    // with him behind his counter in it, and no chest to rob
    SHOPKEEPER_HOUSE: {
        generatorType: 'HOUSE',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        doorObject: 'HOUSE_EXIT_DOOR',
        shopfront: true,
        resident: 'CRAZED_SHOPKEEPER_NPC'
    },
    // Inside a village's blacksmith house (SMITHY_DOOR, WORKSHOP_DOOR): every crafting station stands in a row against the north wall, in this order (left to right).
    // The Hooded Stranger lives in the first one the player walks into. The door opens on the shop (`shop`); the workshop itself, and he, are in the room behind it:
    // a whole party of players can come in before anyone goes through to him.
    ABANDONED_WORKSHOP: {
        generatorType: 'CRAFTING_HOUSE',
        shop: true,
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        doorObject: 'HOUSE_EXIT_DOOR',
        craftingStations: ['ANVIL', 'FORGE', 'CARPENTERS_BENCH', 'STONE_BANKER', 'TAILORS_BENCH', 'ENCHANTERS_TABLE']
    },
    /* A desert fort's tents (world/fortPlanner.js), canvas inside (biome TENT_INTERIOR), and grim: a very small, dim room with a bedroll or two, one
       guttering lantern, a soldier's stores, bones in the dirt and, one tent in three, a chest (generators/tentGenerator.js) ... */
    TENT_INTERIOR: {
        generatorType: 'TENT',
        biome: 'TENT_INTERIOR',
        floorTile: 'LAYER_2',   // the straw mat
        wallTile: 'LAYER_3',    // canvas
        exitObject: 'TENT_EXIT_DOOR', exitDx: -1,   // (the way out is three cells wide, its middle the doorway)
        lootObject: 'WOODEN_CHEST',
        lootChance: 0.35,
        lamp: 'TENT_LANTERN'
    },
    /* ... and its crafting tent: the desert's workshop, every crafting station in a row, canvas inside. The Hooded Stranger moves into the first one
       entered in act 2 (InteriorFactory.workshopResident; its door's biome is the desert). */
    TENT_WORKSHOP: {
        generatorType: 'CRAFTING_HOUSE',
        biome: 'TENT_INTERIOR',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        exitObject: 'TENT_EXIT_DOOR', exitDx: -1,   // (the way out is three cells wide, its middle the doorway)
        craftingStations: ['ANVIL', 'FORGE', 'CARPENTERS_BENCH', 'STONE_BANKER', 'TAILORS_BENCH', 'ENCHANTERS_TABLE'],
        wallProps: [],                                                   // (no shelves against canvas)
        ringProps: ['RUINED_BARREL', 'CRATE', 'SACKS', 'CRATE_SACK', 'BARREL', 'SACKS'],
        rugs: [], doormat: false, lamp: 'TENT_LANTERN', litter: ['BONE_PILE', 'DESERT_SKULL']   // bare, grim, and dim
    },
    /* the Panzerian outposts' tents (generators as above), on snow: biome TENT_INTERIOR_SNOW */
    TENT_INTERIOR_SNOW: {
        generatorType: 'TENT',
        biome: 'TENT_INTERIOR_SNOW',
        floorTile: 'LAYER_2',   // snow
        wallTile: 'LAYER_3',    // canvas
        exitObject: 'TENT_EXIT_DOOR', exitDx: -1,   // (the way out is three cells wide, its middle the doorway)
        lootObject: 'WOODEN_CHEST',
        lootChance: 0.35,
        lamp: 'TENT_LANTERN',
        skull: false            // (bones in the snow, no desert skulls)
    },
    TENT_WORKSHOP_SNOW: {
        generatorType: 'CRAFTING_HOUSE',
        biome: 'TENT_INTERIOR_SNOW',
        floorTile: 'LAYER_2',
        wallTile: 'LAYER_3',
        exitObject: 'TENT_EXIT_DOOR', exitDx: -1,   // (the way out is three cells wide, its middle the doorway)
        craftingStations: ['ANVIL', 'FORGE', 'CARPENTERS_BENCH', 'STONE_BANKER', 'TAILORS_BENCH', 'ENCHANTERS_TABLE'],
        wallProps: [],                                                   // (no shelves against canvas)
        ringProps: ['RUINED_BARREL', 'CRATE', 'SACKS', 'CRATE_SACK', 'BARREL', 'SACKS'],
        rugs: [], doormat: false, lamp: 'TENT_LANTERN', litter: ['BONE_PILE']   // bare, grim, and dim
    },
    // the hooded man's tent by Vicus Paludis (paludis.js), on the Marionette Forest's mud: biome TENT_INTERIOR_MARSH
    TENT_WORKSHOP_MARSH: {
        generatorType: 'CRAFTING_HOUSE',
        biome: 'TENT_INTERIOR_MARSH',
        floorTile: 'LAYER_1',
        wallTile: 'LAYER_3',
        exitObject: 'TENT_EXIT_DOOR', exitDx: -1,
        craftingStations: ['ANVIL', 'FORGE', 'CARPENTERS_BENCH', 'STONE_BANKER', 'TAILORS_BENCH', 'ENCHANTERS_TABLE'],
        wallProps: [],
        ringProps: ['RUINED_BARREL', 'CRATE', 'SACKS', 'CRATE_SACK', 'BARREL', 'SACKS'],
        rugs: [], doormat: false, lamp: 'TENT_LANTERN', litter: ['BONE_PILE']
    },
    CAVE: {
        generatorType: 'CAVE',
        floorTile: 'LAYER_1', // Dirt floor
        wallTile: 'LAYER_5',  // Stone wall
        roughness: 0.45,      // For future cellular automata tuning
        doorObject: 'CAVE_EXIT_DOOR',

        // Objects on the open ground of the cave (see CaveGenerator._scatter). Each rule has its own chance per cell (0.01 = 1 %). The first rule that hits a cell wins.
        // `ground: true` = drawn on the floor, never blocks a step, so it may lie anywhere the player can walk; anything else is solid and
        // only goes where every neighbouring cell is open and no other solid object is next to it. `pool` picks one of the ids at random.
        scatter: [
            { id: 'WOODEN_CHEST', chance: 0.0015 },                                              // rare: about 1 or 2 per cave
            // ORE (solid, mined with a pickaxe). `above` = levels above the cave floor: iron only on the floor and the first ledge, the others anywhere
            { id: 'IRON_ORE_DEPOSIT', chance: 0.004, above: { max: 1 } },                         // the rarest: only deep down
            { id: 'COPPER_ORE_DEPOSIT', chance: 0.006 },
            { id: 'COAL_DEPOSIT', chance: 0.010 },                                                // the most common
            { pool: ['BOULDER_1', 'BOULDER_2'], chance: 0.012 },                                  // solid grey boulders, about 12 per cave
            { id: 'BONE_PILE', chance: 0.012, ground: true },                                     // about 30 per cave
            { pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'], chance: 0.04, ground: true }  // loose stones (pick-up), about 80 per cave
        ],

        // The bottom of the deepest room: the ancient skeleton, or (one cave in five) the iron chest between its torches. The mysterious altar
        // is never rolled (chance 0): there is one in the world, over the catacombs, in the cave InteriorFactory.altarCave says.
        depthObjects: CHEST_AND_TORCHES,
        depthAlternatives: [{ chance: 0, objects: ALTAR }, SKELETON_MOSTLY]
    },
    /* The caves of the snowy mountains and of the desert: the same cave system (generators/caveGenerator.js), each of a different make and in its
       own stone (biomes ICE_CAVE_INTERIOR and DESERT_CAVE_INTERIOR in biomeDefinitions.js). A cave mouth leads into the kind of its biome
       (CAVE_ENTRANCE's `roomTypes`). At the bottom of the deepest room: the ancient skeleton or, one cave in five, the iron chest between its
       torches (never the altar: that is the plains' caves' alone).

       ICE_CAVE: round domes of glacier ice (roomShape 2), the main dome wider than a cave's; its floor a sheet of clear ice that you slide across
       (iceFloor); crevasses (long, narrow chutes that drop nearly to the floor) cut back into the ice from its ledges; snow drifted onto the ledges.
       In one ice cave in two, in the main dome's lake rises an island, a ragged crag one cliff high with the prize on top; its one way up is a
       flight of stairs whose foot is on the ice, and only the right slides, in the right order, past the boulders on the ice, stop you there
       (icePuzzle, generators/icePuzzle.js). In the others the bottom of the lake holds nothing but ore (icePuzzle.otherwise). */
    ICE_CAVE: {
        generatorType: 'CAVE',
        biome: 'ICE_CAVE_INTERIOR',
        floorTile: 'LAYER_1', // the ice sheet
        wallTile: 'LAYER_5',  // glacier ice
        doorObject: 'CAVE_EXIT_DOOR',
        size: { min: 40, max: 50 },        // bigger than a cave: room for the lake
        roomShape: 2,
        roomStretch: { min: 0.95, max: 1.2 },
        mainFloor: { min: 13, max: 16 },   // the lake
        iceFloor: true,
        icePuzzle: {
            chance: 0.5,
            rocks: ['ICE_BOULDER_1', 'ICE_BOULDER_2'],
            // no island: at the bottom, iron and coal frozen into the floor
            otherwise: [
                { id: 'IRON_ORE_DEPOSIT', dx: -2, dy: 0 },
                { id: 'COAL_DEPOSIT', dx: 0, dy: 0 },
                { id: 'IRON_ORE_DEPOSIT', dx: 2, dy: 0 },
                { id: 'COAL_DEPOSIT', dx: -1, dy: -2 },
                { id: 'IRON_ORE_DEPOSIT', dx: 1, dy: -2 }
            ]
        },
        canyons: { min: 0, max: 1 },
        chutes: { min: 3, max: 6, width: 1.6, length: { min: 16, max: 26 }, drop: { min: 3, max: 4 } },
        scatter: [
            { id: 'WOODEN_CHEST', chance: 0.0015 },
            { id: 'IRON_ORE_DEPOSIT', chance: 0.005, above: { max: 1 } },                         // the ice has kept more of it
            { id: 'COAL_DEPOSIT', chance: 0.006 },
            { pool: ['SNOWY_BOULDER_1', 'SNOWY_BOULDER_2'], chance: 0.014 },
            { id: 'BONE_PILE', chance: 0.008, ground: true },                                     // what froze down here
            { id: 'FLINT_ROCK', chance: 0.006, ground: true },
            { pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'], chance: 0.03, ground: true }
        ],
        depthObjects: CHEST_AND_TORCHES,
        depthAlternatives: [SKELETON_MOSTLY]
    },
    /* DESERT_CAVE: square sandstone halls (roomShape 5), drawn out wide; buttes of sandstone left standing on their floors (mesas); more canyons,
       and wider, than a cave, and hardly a chute; the floor deep in blown sand, more of it drifted onto the ledges. */
    DESERT_CAVE: {
        generatorType: 'CAVE',
        biome: 'DESERT_CAVE_INTERIOR',
        floorTile: 'LAYER_1', // blown sand
        wallTile: 'LAYER_5',  // sandstone
        doorObject: 'CAVE_EXIT_DOOR',
        roomShape: 5,
        roomStretch: { min: 0.9, max: 1.6 },
        mainFloor: { min: 11, max: 14 },   // a wide hall, room for the buttes on its floor
        canyons: { min: 1, max: 3, width: { min: 4.5, max: 5.5 } },
        chutes: { min: 0, max: 1 },
        mesas: { min: 2, max: 4, radius: { min: 3, max: 4.5 }, height: 2, step: 2.5 },
        scatter: [
            { id: 'WOODEN_CHEST', chance: 0.0015 },
            { id: 'COPPER_ORE_DEPOSIT', chance: 0.006 },
            { id: 'TIN_ORE_DEPOSIT', chance: 0.005 },
            { id: 'SALT_DEPOSIT', chance: 0.008 },
            { pool: ['BOULDER_1', 'BOULDER_2'], chance: 0.008 },
            { id: 'DESERT_SKULL', chance: 0.008, ground: true },
            { id: 'BONE_PILE', chance: 0.006, ground: true },
            { pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'], chance: 0.03, ground: true }
        ],
        depthObjects: CHEST_AND_TORCHES,
        depthAlternatives: [SKELETON_MOSTLY]
    },
    /* FOREST_CAVE: the overgrown cave at the end of the headhunter's trail (world/headhunter.js; there is one of it, laid out by hand: generators/overgrownCaveGenerator.js): the
       Marionette Forest gone underground round a stream, vines down its walls, ferns, and mushrooms of every size that give the only light. At the bottom of it, where a cave's chest would be, the nest of the
       Poacher's Nightmare; InteriorFactory.create puts the beast in it, or what is left of it. */
    FOREST_CAVE: {
        generatorType: 'OVERGROWN_CAVE',
        biome: 'FOREST_CAVE_INTERIOR',
        floorTile: 'LAYER_1',   // mud
        wallTile: 'LAYER_5',
        doorObject: 'CAVE_EXIT_DOOR',
        mossTile: 'LAYER_2',
        roomShape: 2.2,
        size: { min: 52, max: 52 },
        scatter: [
            { id: 'WOODEN_CHEST', chance: 0.0025 },
            { pool: ['GLOWSHROOM_M1', 'GLOWSHROOM_M2', 'GLOWSHROOM_M3'], chance: 0.01 },
            { pool: ['CAVE_ROOTS_1', 'CAVE_ROOTS_2', 'CAVE_ROOTS_3'], chance: 0.014 },
            { pool: ['MOSSY_LOG_1', 'MOSSY_LOG_2'], chance: 0.006 },
            { pool: ['SWAMP_BOULDER_1', 'SWAMP_BOULDER_2'], chance: 0.008 },
            { pool: ['GLOWSHROOM_S1', 'GLOWSHROOM_S2', 'GLOWSHROOM_S3'], chance: 0.022, ground: true },
            { pool: ['IVY_PATCH_1', 'IVY_PATCH_2', 'IVY_PATCH_3', 'IVY_PATCH_4'], chance: 0.05, ground: true },
            { pool: ['CAVE_PLANT_1', 'CAVE_PLANT_2', 'CAVE_PLANT_3', 'CAVE_PLANT_4'], chance: 0.055, ground: true },
            { pool: ['CAVE_FERN_1', 'CAVE_FERN_2', 'CAVE_FERN_3'], chance: 0.075, ground: true },
            { pool: ['CAVE_BLOOMS_1', 'CAVE_BLOOMS_2', 'CAVE_BLOOMS_3'], chance: 0.03, ground: true },
            { id: 'BONE_PILE', chance: 0.014, ground: true },
            { pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'], chance: 0.02, ground: true },
            { id: 'STICK', chance: 0.012, ground: true }
        ],
        depthObjects: [
            { id: 'NIGHTMARE_NEST', dx: -2, dy: 0, w: 4, h: 2 },
            { id: 'GLOWSHROOM_M1', dx: -4, dy: -1 }, { id: 'GLOWSHROOM_M2', dx: 4, dy: -1 }
        ]
    },
    /* Inside a ruined castle's keep and its armory (generators/castleInteriorGenerator.js), through their doors (CASTLE_KEEP_DOOR, CASTLE_ARMORY_DOOR):
       stone rooms in the castle's own tiles (biome CASTLE_INTERIOR), the floor cobbled throughout (LAYER_1, the castle's cobbles), its walls the castle's.
       The keep: a pillared great hall and two wings (its treasury's iron chests the best of it); the armory: a hall of counters and lockers, a smithy
       (forge and anvil) and a storeroom. Out through the iron door (CASTLE_EXIT_DOOR); chests roll the castle's loot (biome CASTLE_INTERIOR: 'castle'). */
    KEEP_INTERIOR: {
        generatorType: 'KEEP',
        biome: 'CASTLE_INTERIOR',
        floorTile: 'LAYER_1',
        wallTile: 'LAYER_3',
        exitObject: 'CASTLE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    /* Darius's mansion in Vicus Paludis (world/paludis.js): a royal house; at the head of its hall the king's empty throne, and him before it (config.darius: InteriorFactory.create) */
    MANSION_INTERIOR: {
        generatorType: 'MANSION',
        biome: 'MANSION_INTERIOR',
        floorTile: 'LAYER_1',
        wallTile: 'LAYER_3',
        exitObject: 'HOUSE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    // the old cellar from under one of Vicus Paludis's houses to that mansion (generators/cellarGenerator.js): down by PALUDIS_CELLAR, up by PALUDIS_CELLAR_STAIRS
    PALUDIS_CELLAR_TUNNEL: {
        generatorType: 'CELLAR',
        biome: 'PALUDIS_CELLAR_INTERIOR',
        floorTile: 'LAYER_1',
        wallTile: 'LAYER_3',
        lootObject: 'WOODEN_CHEST'
    },
    ARMORY_INTERIOR: {
        generatorType: 'ARMORY',
        biome: 'CASTLE_INTERIOR',
        floorTile: 'LAYER_1',
        wallTile: 'LAYER_3',
        exitObject: 'CASTLE_EXIT_DOOR',
        lootObject: 'WOODEN_CHEST'
    },
    /* The catacombs under a mysterious altar: only reached from inside a cave of the plains (InteriorFactory.altarCave), down the hidden staircase
       (CATACOMBS_STAIRS) that the altar gives way to once the skull on it has been touched. A dungeon (generators/catacombGenerator.js): built rooms of stone brick and natural caverns joined by halls and tunnels, and a
       main chamber at the far end behind a gate that only opens once a lever has been pulled in each of the dungeon's farthest rooms (world/catacombPuzzle.js);
       past that gate a dark round hall where the Infernus Sentinel (the catacombs' boss, a living statue guarding the doorway to the Infernus kingdom) guards the
       lever of a second gate into the main chamber; and somewhere
       off the halls a vault of chests and crates behind a door that a small iron key opens (story/encounters/catacombDepths.js).
       Like a cave it is the same every time and keeps what was done in it (its changes are keyed INT_<cave id>_<stair col>_<stair row>_...). */
    /* Inside the Sand Castle (through its gateway, SAND_CASTLE_GATEWAY): a castle's halls (generators/sandCastleGenerator.js): long passages, a
       pillared great hall, two wings with block-and-plate puzzles, gates that levers and plates raise (world/sandCastlePuzzle.js), and the throne
       room where the Sand King sits (story/encounters/sandCastle.js). In sandstone (biome SAND_CASTLE_INTERIOR). Out again by its stairway up
       (SAND_CASTLE_EXIT), into the desert, whatever the weather. The same castle is the same every time, and keeps what was done in it. */
    SAND_CASTLE: {
        generatorType: 'SAND_CASTLE',
        biome: 'SAND_CASTLE_INTERIOR',
        floorTile: 'LAYER_6',
        wallTile: 'LAYER_7',
        doorObject: 'SAND_CASTLE_EXIT'
    },
    CATACOMBS: {
        generatorType: 'CATACOMBS',
        biome: 'CATACOMBS_INTERIOR',
        floorTile: 'LAYER_6',   // one flat floor ...
        wallTile: 'LAYER_7',    // ... cut out of rock whose top is void (CATACOMBS_INTERIOR voidFromLayer 7)
        doorObject: 'CATACOMBS_EXIT',
        size: { min: 46, max: 56 },   // half-width of the square map: about 100 x 100 cells
        rooms: { min: 11, max: 15 },  // besides the entrance, the antechamber and the main chamber
        levers: { min: 3, max: 4 }
    },
    /* The Panzerian halls, down through the hatch in the outpost (HALLS_HATCH_OPEN): a sealed city of the Panzerians over a sea of lava
       (generators/hallsGenerator.js): castles of basalt joined by walled bridges, the great hall of pillars, the foundry's and the clan halls'
       slag yards, the works' plate room, three valves that open the great gate, and the hangar where the Maulwurf stands. Its puzzles are
       world/hallsPuzzle.js. Out again by the stairway up from the landing (HALLS_EXIT), into the outpost. */
    PANZERIAN_HALLS: {
        generatorType: 'PANZERIAN_HALLS',
        biome: 'PANZERIAN_HALLS_INTERIOR',
        floorTile: 'LAYER_3',   // every floor: a floor's edge over the lava is a lip
        wallTile: 'LAYER_4',    // every wall: its top void (PANZERIAN_HALLS_INTERIOR voidFromLayer 4)
        doorObject: 'HALLS_EXIT'
    }
};