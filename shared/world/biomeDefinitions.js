import { CONFIG } from '../core/constants.js';
/* Terrain levels (kept in this file so there is one file less to copy; used by terrainGenerator.js and worldManager.js). LAYER_0 water, LAYER_1 dirt, LAYER_2 ground, LAYER_3 .. LAYER_<TOP_LAYER> the plateau (cliff) levels, one above the other.
   Change TOP_LAYER to make hills taller or shorter (the renderer, the stairs and the walk rules all follow it).
   LAYER_6 / LAYER_7 are added to CONFIG here when constants.js does not list them yet; if you register them there yourself, keep the ids
   consecutive (LAYER_n = LAYER_0 + n; the stair and slope code does `id - 1`) and give each a TILE_DEPTH one higher than the layer below. */
export const TOP_LAYER = 7;
export const FIRST_PLATEAU = 3;
for (let i = 0; i <= TOP_LAYER; i++) {
    const k = 'LAYER_' + i;
    if (CONFIG.TILE_TYPES[k] === undefined) {
        // not listed in constants.js: the id right after the layer below (and a depth one higher)
        const below = CONFIG.TILE_TYPES['LAYER_' + (i - 1)];
        const id = below + 1;
        if (Object.values(CONFIG.TILE_TYPES).includes(id)) console.error(`terrainLevels: ${k} needs id ${id}, which another TILE_TYPES entry already uses. Add LAYER_6 and LAYER_7 to TILE_TYPES / TILE_DEPTH in constants.js with free, consecutive ids.`);
        CONFIG.TILE_TYPES[k] = id;
        CONFIG.TILE_DEPTH[id] = (CONFIG.TILE_DEPTH[below] !== undefined ? CONFIG.TILE_DEPTH[below] : i - 1) + 1;
    } else if (CONFIG.TILE_DEPTH[CONFIG.TILE_TYPES[k]] === undefined) CONFIG.TILE_DEPTH[CONFIG.TILE_TYPES[k]] = i;
}
const _index = new Map();
for (let i = 0; i <= TOP_LAYER; i++) _index.set(CONFIG.TILE_TYPES['LAYER_' + i], i);
/** 0..TOP_LAYER for a LAYER_n tile id, -1 for anything else. */
export const layerIndex = (id) => { const v = _index.get(id); return v === undefined ? -1 : v; };
/** True for the plateau levels (LAYER_3 and up): the tiles that have a rock face and a top. */
export const isPlateau = (id) => { const v = _index.get(id); return v !== undefined && v >= FIRST_PLATEAU; };
/** How many cliff levels the tile is on: 0 for ground, water and dirt, 1 for LAYER_3 ... TOP_LAYER - 2 for the top level. */
export const cliffLevel = (id) => { const v = _index.get(id); return v !== undefined && v >= FIRST_PLATEAU ? v - FIRST_PLATEAU + 1 : 0; };
export const CLIFF_LEVELS = TOP_LAYER - FIRST_PLATEAU + 1;
/* Hill shaping (see TerrainGenerator.getHillValue). `hill` is a smooth, low-frequency value in about [-1, 1] (above 0.2 for ~30% of the map,
   above 0.7 for ~5%, above 1.0 almost never). Each tier is a smooth step on that value that lifts the land by one level, so the outline of a hill
   follows a contour of the hill field: big, curving, natural. Ponds are filled in on and around a hill (a cliff never drops straight into a pond). */
const _step = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Canyon: `c` is the distance to the winding canyon line (0 on it, ~0.025 per cell). Walls: cut the hill away where c < 0.07 (a gorge ~6 cells
   wide); floor: a dirt bed along the middle (c < 0.025), only where there is a hill for it to run through. */
const _cut = (c) => 1 - _step(c, 0.06, 0.075);
const _bed = (c, hill) => (1 - _step(c, 0.028, 0.04)) * _step(hill, 0.0, 0.3);
/* Every biome below now reads the massif field (the snowy mountains' broad domes, about [-1.3, 1.3] with a few percent beyond: 36% of the land is above 0.3,
   12% above 0.9, 6% above 1.2), each with its own tiers: plains 5 (LAYER_3 .. LAYER_7), desert 4 (LAYER_3 .. LAYER_6), snowy 5. With the route
   network (`routes`) the field is held up to routes.upHill and lifted by up to routes.rise more in broad knolls, so the high ground climbs in
   terraces above its first two levels. */
const HILL_TIERS = { plains: [0.3, 0.8, 1.1, 1.35, 1.6], desert: [0.3, 0.85, 1.15, 1.45], snowy: [-0.25, 0.0, 0.24, 0.46, 0.66] };
/* Snowy mountains: 5 tiers, one per plateau level (LAYER_3 .. LAYER_7), each lifting the land by a quarter of the elevation scale so the tiers land
   in the middle of the GLOBAL_ELEVATION_MAP bands. The tiers are read on the massif field (TerrainGenerator.getMassifValue, about [-1.3, 1.3]),
   not the ridge-and-ring hill field. Move a tier down to make that level more common, up to make it rarer. */
const _lift = (hill, tiers, k = 0.27, w = 0.06) => tiers.reduce((sum, t) => sum + k * _step(hill, t, t + w), 0);
/* `_ANYWHERE` (WorldManager._getRawProceduralId): objects that may stand on any open ground or plateau top of a biome, before the ordinary lists.
   A rule is { id, chance } (its own roll per cell), or { id, region, chance }: the world is cut into region x region squares, each has one cell
   picked for it (away from its edges), and that cell holds the object with `chance` if the ground there has room. So two are never closer than
   half a region.
   The strange obelisks: anywhere in any exterior biome, super rare (about one per 50,000 cells), and never bunched (at least 24 cells apart). They
   used to stand only on the top layer, where the small summits bunched them together. */
const OBELISKS = [{ id: 'STRANGE_OBELISK', region: 48, chance: 0.1 }];

export const BIOME_DEFINITIONS = {
    PLAINS: {
        id: 'PLAINS',
        name: 'The Altus Plains' /* shown on the overworld's status plaque */,
        plateauWidth: 4 /* as in the snowy mountains: every step of a hill is at least 4 cells wide (default 2) */,
        hillField: 'massif' /* broad domes (see TerrainGenerator.getMassifValue) instead of the ridge-and-ring hill field */,
        stairChance: 1.0 /* chance that a 32 x 32 block gets stairs (the default is 0.35) ... */,
        stairsPerBlock: 2 /* ... and how many at most (default 1): there are three levels to climb */,
        stairMargin: 4 /* cells kept free at the block edge (default 6) */,
        straight: { colW: 8, colA: 1, rowW: 6, rowA: 1 } /* long straight cliffs, as in the snowy mountains */,
        massifStretch: [1.6, 1.0] /* hills (and the canyon line) a little longer east-west */,
        gorge: 0.04 /* ravines cut cell by cell through the hills (narrower than the desert's) */,
        routes: { upHill: 0.9, rise: 1.2, trail: 1.2, clearing: 0.05 } /* high ground everywhere (two levels up, knolls to five) but the valleys and basins of the route network (TerrainGenerator._applyRoutes) */,
        features: {
            rings: { chance: 0.3, wall: 1.4 } /* a few donut hills */,
            ridge: { wall: 0.8 } /* winding ridges */,
            crevice: { width: 0.06, freq: 0.03, warp: 12, maskLow: 0.15 } /* the odd crack */,
        } /* see TerrainGenerator._applyFeatures */,
        defaultLootTable: 'plains',
        blobTileset: {
            groundTex: { primary: 'plainsMatGrass', secondary: 'plainsMatDirt' } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer) */,
            primaryFloor: 'plainsPrimaryFloor',
            secondaryFloor: 'plainsSecondaryFloor',
            secondaryOnLevel: 'plainsSecondaryOnLevel',
            cliffFloor: 'plainsCliffFloor',
            cliffWall: 'plainsCliffWall',
            cliffDress: { sheet: 'cliffDressPlains', hang: 0.62, grow: 0.16 },
            cliffExt: 'plainsCliffExt',
            cliffExtStep: 'plainsCliffExtStep' /* two-tall walls (bridgeSites.js) */,
            stackShadows: true,
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'plainsCliffStairs',
            waterAnim: 'plainsWaterAnim',
            waterInterior: 'plainsWaterInterior',
            levelDirt: null /* dirt only generates on the lower (ground) level, never on the tops of cliffs */,
            /* floor litter over the grass and the dirt (BlobTerrainRenderer._drawLitter; tools: scratch litter generator, the sheet's layout there) */
            litter: { sheet: 'plainsLitter', grass: 24, dirt: 20, patches: { grass: [0, 1, 2], dirt: [3, 4, 5] }, chance: { grass: 0.3, dirt: 0.6 }, patchChance: 0.06 },
        },
        minimap: { grass: '#5b9448', dirt: '#8c6c47', water: '#3b73a6', rock: '#8f8b82', stair: '#f2e27a' } /* colours of the minimap (see MinimapRenderer): ground, dirt, water, the rock that the cliff levels turn into, and the walkable part of a stair */,
        allowedWeather: ['rain', 'thunderstorm', 'fog'],
        music: { day: 'plainsBgmDay', night: 'plainsBgmNight', battle: 'plainsBattleBgm' },
        nightAmbience: 'forestNight' /* crickets in the grass at night (the same loop as the night encounters: the Wild Hunt, the Suspicious Merchant...), under the weather's own sound (but not in rain or a storm): BiomeModel.getNightAmbience */,
        battleBackgrounds: { day: 'plainsBattleDayBg', dusk: 'plainsBattleDuskBg', night: 'plainsBattleNightBg' },
        shapeElevation: (noise, hill = 0, c = 1) => {
            /* Plains: like the snowy mountains the ground is nearly flat and the massif field carries it up in tiers, but there are five of them
               (LAYER_3 .. LAYER_7) and they start higher; with the route network the high ground stands two levels up and its knolls climb the rest. Lakes keep their shape on the low ground and are filled in
               where a hill stands, so a cliff never drops straight into a pond. No gorges: every terrace stays whole. */
            const t0 = HILL_TIERS.plains[0];
            let ground = noise < 0 ? noise * (1 - _step(hill, t0 - 0.12, t0 + 0.02)) : Math.min(noise, 0.5) * 0.4;
            ground += (-0.22 - ground) * _bed(c, hill - (t0 - 0.35)) * 0.8; /* dry ravine floor */
            return ground + _lift(hill - 3 * _cut(c), HILL_TIERS.plains);
        },
        structures: { rate: 0.1, pools: [{ chance: 1.0, id: 'ABANDONED_VILLAGE' }] },
        landmarks: { rate: 0.14, pools: [{ chance: 0.43, id: 'GRAVEYARD' }, { chance: 0.57, id: 'BATTLEFIELD' }] } /* 14% of the chunks that have no village: a graveyard in 6% of them (as before), an old battlefield (the Aftermath) in 8% (was 6%) with the Aftermath at its heart (GRAVEYARD / BATTLEFIELD in structures.js) */,
        mapObjects: {
            [CONFIG.TILE_TYPES.LAYER_3]: [
                { chance: 0.003, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            ],
            [CONFIG.TILE_TYPES.LAYER_2]: [
                { chance: 0.004, pool: ['HEALING_HERB', 'INVIGORATING_HERB', 'ILLUMINATING_HERB'] },
                { chance: 0.014, id: 'OAK_TREE_1', footprint: 2 },
                { chance: 0.044, id: 'PINE_TREE' },
                { chance: 0.008, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.012, id: 'STICK' } /* a little more common than before (was 0.008): 1.2% of the ground, and of every plateau top (this list is copied to them as _WALLS, see the loop at the bottom) */,
                { chance: 0.2, rangeStart: 0.128, pool: ['TULIPS_RED', 'TULIPS_WHITE', 'TULIPS_ORANGE'] },
                { chance: 0.206, rangeStart: 0.2, pool: ['BOULDER_1', 'BOULDER_2'] } /* grey boulders, 0.6% of the ground: their own band [0.2, 0.206), in the free gap between the tulips and the grass, so no other rule's share moves */,
                { chance: 0.25012, rangeStart: 0.25, id: 'SHADY_MERCHANT_NPC' } /* the shady merchant, 0.012% of the ground (a third of what it was, 0.035%) (one in ~2850 cells; was 0.05%): his own band [0.25, 0.25035), in the free gap between the tin and the grass. He used to be a random encounter; now he is found standing in the world */,
                { chance: 0.21515, rangeStart: 0.215, id: 'DEER' } /* a wild deer grazing, 0.015% of the ground: its own band [0.215, 0.21515), in the free gap after the tin. Coming within 5 tiles of it, all the way round, starts the Wild Hunt (story/encounters/wildHunt.js) */,
                { chance: 0.211, rangeStart: 0.206, id: 'TIN_ORE_DEPOSIT' } /* tin: 0.5% of the ground, its own band [0.206, 0.211) in the same gap. Mined with a pickaxe */,
                { chance: 0.22012, rangeStart: 0.22, id: 'DOG_NPC' } /* a wounded dog lying by the road, 0.012% of the ground (a third of what it was, 0.035%) (was 0.05%): its own band [0.22, 0.22035), in the free gap between the tin and the grass. It used to be the "wounded mutt" random encounter; now it is found in the world (mapObjectDefinitions.js NPCS) */,
                { chance: 0.23035, rangeStart: 0.23, id: 'MADMAN_NPC' } /* a madman standing in the grass, 0.035% of the ground (was 0.05%): band [0.23, 0.23035). Coming within 2 tiles of him starts "A Disturbing Sight" (it used to be a random encounter) */,
                { chance: 0.294, rangeStart: 0.29, id: 'DEAD_TREE' } /* a dead tree, 0.4% of the ground: its own band [0.29, 0.294), in the free gap before the grass, so no other rule's share moves */,
                { chance: 0.28008, rangeStart: 0.28, id: 'BEAR_PATROL' } /* a grizzly keeping to its patch, rare: 0.008% of the ground (two thirds as common as the Arc Knights), its own band [0.28, 0.28008) (story/encounters/bearPatrol.js) */,
                { chance: 0.27012, rangeStart: 0.27, id: 'ARC_KNIGHT_PATROL', minAct: 2 } /* act 2 (after Darius): an Arc Knight on patrol, rare (0.012% of the ground, a third as common as a madman): its own band [0.27, 0.27012), from act 2 on (story/encounters/story/arcKnight.js) */,
                { chance: 0.244, rangeStart: 0.24, id: 'COTTON_PLANT' } /* wild cotton, 0.4% of the ground (as common as a herb): its own band [0.24, 0.244), in the free gap between the madman and the shady merchant. Walk over it to pick it up, like the cotton of the village fields */,
                { chance: 0.8, rangeStart: 0.3, pool: ['GRASS_COVERAGE_1', 'GRASS_COVERAGE_2', 'GRASS_COVERAGE_3'] } /* tufts over half the ground (was 40%), as thick as the blight's withered ones */,
                { chance: 0.1, id: 'CAVE_ENTRANCE' } /* a cave mouth painted into a straight south-facing cliff: the share of fitting cliff faces that get one (WorldManager._isCaveMouth). Keep this rule LAST in the LAYER_2 list */,
            ],
            /* `_ALTITUDE` (see the snowy mountains below): ore lies bare on the higher terraces of the plains (LAYER_4 and LAYER_5), the hills being low.
               Coal is the commoner (0.8% of those cells), copper very rare (0.2%). Mined with a pickaxe. */
            _ALTITUDE: [
                { id: 'COAL_DEPOSIT', chance: 0.008, minLevel: 4 },
                { id: 'COPPER_ORE_DEPOSIT', chance: 0.002, minLevel: 4 },
            ],
            _ANYWHERE: OBELISKS,
            [CONFIG.TILE_TYPES.LAYER_1]: [
                { chance: 0.01, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.04, rangeStart: 0.01, id: 'FLINT_ROCK' } /* flint: 3% of the dirt (the shores and the dry ravine floors), its own band [0.01, 0.04) so the rocks' share does not move. Walk over it to pick it up */,
            ],
        },
        encounters: {
            rate: 0.0033,
            type: 'time_weighted',
            // nothing is met by chance on the plains any more: the wounded mutt, the disturbing sight, the suspicious merchant and the aftermath are things standing in the world
            // (DOG_NPC, MADMAN_NPC, SHADY_MERCHANT_NPC in mapObjects above; the aftermath is the heart of a BATTLEFIELD landmark). The rate stays so the Shackling can still find a party with a shackled member (BiomeModel.getEncounter);
            // it is 0.0033 because that was how often the Shackling came up here when it shared the pool with the two old encounters (0.005 x 80 / (80 + 40)), so it is no more and no less likely than before.
            pools: [],
        },
        battles: { rate: 0.01, tables: { day: 'plains_battles_day', dusk: 'plains_battles_day', night: 'plains_battles_night', bloodMoon: 'plains_battles_blood_moon' } },
    },
    /* The ruined castles of the plains (world/castleSites.js): the cells inside a castle's walls, on its great plateau, take this biome so they are drawn
       with the castle's own tile set (walls, battlements, cobbled yards) and grow nothing of the plains'. It is never chosen by the biome fields: the
       world sets it over a castle's footprint. Its sounds, weather, battles and battle grounds are the plains' (a castle stands in them). */
    /* The castle grounds: the wards and courtyards of a ruined castle, its walls and yards (castleSites.js marks its cells; a castle's interiors
       will be a biome of their own). Its own foes (spawnTableDefinitions castle_grounds_battles_*): what is left of the garrison and the cursed townsfolk. */
    CASTLE_GROUNDS: {
        id: 'CASTLE_GROUNDS',
        name: 'The Capital',
        castleOnly: true,         // never laid by the biome map: only a castle's own cells (castleSites.js) are this biome
        defaultLootTable: 'plains',
        blobTileset: {
            primaryFloor: 'castlePrimaryFloor',
            secondaryFloor: 'castleSecondaryFloor',
            secondaryOnLevel: 'castleSecondaryOnLevel',
            cliffFloor: 'castleCliffFloor',
            cliffWall: 'castleCliffWall',
            cliffExt: 'castleCliffExt',
            cliffShadow: 'castleCliffShadow',
            cliffStairs: 'castleCliffStairs',
            waterAnim: 'castleWaterAnim',
            waterInterior: 'castleWaterInterior',
            cliffFront: 'castleCliffFront' /* battlements in front of whoever walks a wall (BlobTerrainRenderer.frontPieces) */,
            cliffExtStep: 'castleCliffExtStep' /* a wall standing on a one-row step: its face runs on down (one taller wall) */,
            levelDirt: null,
            fullCliffFloor: true /* a wall-walk is flagstones right across */,
            hashVariants: true /* the cracked and decorated wall pieces fall anywhere, not on a beat */,
            plainVariants: 12 /* the first 12 variants are plain stone (then cracked, then decorated): the only ones drawn round a gatehouse (terrain.plainWallAt) */,
            stackShadows: true /* a two-tall wall throws one shadow */,
            stairRects: { C: [[0, 0, 64, 96], [64, 0, 64, 96]] } /* the castle's own stone flights (kind 'C') */,
        },
        minimap: { grass: '#5f584b', dirt: '#4c4840', water: '#3b73a6', rock: '#c4bba6', stair: '#f2e27a', building: '#3d4354' } /* cobbled wards, pale stone walls, slate roofs */,
        allowedWeather: ['thunderstorm'],
        permanentWeather: 'thunderstorm' /* the Blighted March's, round it */,
        music: { day: 'castleGroundsBgm', night: 'castleGroundsBgm', battle: 'capitalBattleBgm' } /* Abandoned Town, at every hour */,
        battleBackgrounds: { day: 'castleGroundsBattleDayBg', dusk: 'castleGroundsBattleDuskBg', night: 'castleGroundsBattleNightBg' } /* its courtyard */,
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] } /* the castle's plan places everything in it */,
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.01, tables: { day: 'castle_grounds_battles_day', dusk: 'castle_grounds_battles_day', night: 'castle_grounds_battles_night', bloodMoon: 'castle_grounds_battles_blood_moon' } },
    },
    /* A Panzerian war outpost's walls and yard (world/outpostSites.js): the castle's tile set's shapes in the outpost's black basalt and iron
       (tools/art/outpostArt.py), its wall-walks walked as a castle's (its stone flights the castle's kind 'C'), its yard the mountains' own snow, its
       cobbled way dark cobbles; only an outpost's own cells are this biome. Its weather, music and fights are the mountains'. */
    OUTPOST_GROUNDS: {
        id: 'OUTPOST_GROUNDS',
        name: 'Panzerian War Outpost' /* shown on the overworld's status plaque */,
        castleOnly: true,
        defaultLootTable: 'plains',
        blobTileset: {
            primaryFloor: 'outpostPrimaryFloor',
            secondaryFloor: 'outpostSecondaryFloor',
            secondaryOnLevel: 'outpostSecondaryOnLevel',
            cliffFloor: 'outpostCliffFloor',
            cliffWall: 'outpostCliffWall',
            cliffExt: 'outpostCliffExt',
            cliffShadow: 'outpostCliffShadow',
            cliffStairs: 'outpostCliffStairs',
            waterAnim: 'snowyMountainsWaterAnim',
            waterInterior: 'snowyMountainsWaterInterior',
            cliffFront: 'outpostCliffFront' /* spiked battlements in front of whoever walks a wall */,
            cliffExtStep: 'outpostCliffExtStep',
            levelDirt: null,
            fullCliffFloor: true /* a wall-walk is flagstones right across */,
            hashVariants: true,
            plainVariants: 12,
            stackShadows: true,
            stairRects: { C: [[0, 0, 64, 96], [64, 0, 64, 96]] } /* the stone flights up onto the walls (kind 'C', as a castle's) */,
        },
        minimap: { grass: '#e6eef3', dirt: '#3c3f47', water: '#4a86b5', rock: '#2a2c33', stair: '#e0a030' },
        allowedWeather: ['fog', 'blizzard'],
        music: { day: 'snowyMountainsBgm', night: 'snowyMountainsBgm', battle: 'snowyMountainsBattleBgm' },
        battleBackgrounds: { day: 'snowyMountainsBattleDayBg', dusk: 'snowyMountainsBattleDuskBg', night: 'snowyMountainsBattleNightBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] } /* the outpost's plan places everything in it */,
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.005, tables: { day: 'snowy_mountains_battles_day', dusk: 'snowy_mountains_battles_day', night: 'snowy_mountains_battles_night', bloodMoon: 'snowy_mountains_battles_blood_moon' } },
    },
    DESERT: {
        id: 'DESERT',
        name: 'The Shifting Sands' /* shown on the overworld's status plaque */,
        plateauWidth: 4 /* as in the snowy mountains: every step is at least 4 cells wide, so the canyon walls come in broad terraces (default 2) */,
        hillField: 'massif' /* broad domes (see TerrainGenerator.getMassifValue) instead of the ridge-and-ring hill field */,
        massifStretch: [2.2, 1.0] /* the domes (and the canyon line) are stretched along x: the mesas are long, east-west */,
        gorge: 0.065 /* the canyon is cut cell by cell through the plateaus, so it stays one piece (see TerrainGenerator._getRawElevationLevel) */,
        routes: { upHill: 0.95, rise: 1.1, trail: 1.2, clearing: -0.2, water: false } /* mesa country (two levels up, buttes to four) between broad open flats, cut by the canyons and basins of the route network (TerrainGenerator._applyRoutes) */,
        features: {
            rings: { chance: 0.6, wall: 1.4 } /* donuts: a rock wall round a sunken basin, one gap */,
            ridge: { wall: 0.72 } /* winding ridges that bend back on themselves */,
            crevice: { width: 0.07, freq: 0.03, warp: 12, maskLow: 0.02 } /* narrow twisting cracks through the mesas */,
        } /* see TerrainGenerator._applyFeatures */,
        stairChance: 1.0 /* chance that a 32 x 32 block gets stairs (the default is 0.35) ... */,
        stairsPerBlock: 2 /* ... and how many at most (default 1) */,
        stairMargin: 4 /* cells kept free at the block edge (default 6) */,
        straight: { colW: 10, colA: 2, rowW: 6, rowA: 1 } /* long straight cliffs: the mesas have long, level edges */,
        defaultLootTable: 'desert',
        blobTileset: {
            groundTex: { primary: 'desertMatSand', secondary: 'desertMatPan', softEdge: 2 } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer); the pan fades into the sand, no rim */,
            primaryFloor: 'desertPrimaryFloor',
            secondaryFloor: 'desertSecondaryFloor',
            secondaryOnLevel: 'desertSecondaryOnLevel',
            cliffFloor: 'desertCliffFloor',
            cliffWall: 'desertCliffWall',
            cliffDress: { sheet: 'cliffDressDesert', hang: 0.5, grow: 0.16 },
            cliffExt: 'desertCliffExt',
            cliffExtStep: 'desertCliffExtStep' /* two-tall walls (bridgeSites.js) */,
            stackShadows: true,
            cliffShadow: 'desertCliffShadow',
            cliffStairs: 'desertCliffStairs',
            waterAnim: 'desertWaterAnim',
            waterInterior: 'desertWaterInterior',
            levelDirt: null /* dirt only generates on the lower (ground) level, never on the tops of cliffs */,
        },
        minimap: { grass: '#d9bf7c', dirt: '#b4935a', water: '#3b8aa6', rock: '#9a7648', stair: '#c4562e' } /* colours of the minimap (see MinimapRenderer): ground, dirt, water, the rock that the cliff levels turn into, and the walkable part of a stair */,
        allowedWeather: ['sandstorm'],
        music: { day: 'desertBgmDay', night: 'desertBgmNight', battle: 'desertBattleBgm' },
        battleBackgrounds: { day: 'desertBattleDayBg', dusk: 'desertBattleDuskBg', night: 'desertBattleNightBg' },
        shapeElevation: (noise, hill = 0, c = 1) => {
            /* Desert: flat sand with large, long, low mesas. The massif field (stretched along x, see massifStretch) carries the land up in four tiers
               (LAYER_3 .. LAYER_6). No water at all: where an oasis would lie the ground is a dry pan of baked earth (dirt), filled in where a mesa stands. With the route network the
               mesa country stands two levels up all over, its buttes climb the rest, and the network's canyons are cut through it; without it a winding
               canyon cuts through the mesas (gorge walls, see `gorge`) and runs on across the flats as a dry bed of dirt. */
            const t0 = HILL_TIERS.desert[0];
            const s = _step(hill, t0 - 0.12, t0 + 0.02);
            let ground = noise < -0.2 ? Math.max(-0.28, noise * (1 - s) + 0.05 * s) : 0.05 + noise * 0.1;   /* (no oases: where one would lie, a pan of dry baked earth) */
            ground += (-0.22 - ground) * _bed(c, hill - (t0 - 0.35));
            return ground + _lift(hill - 4 * _cut(c), HILL_TIERS.desert);
        },
        structures: { rate: 0.4, pools: [{ chance: 1.0, id: 'DESERT_FORT' }] },   // the desert's wooden forts (structures.js DESERT_FORT); a fort is big and needs flat sand (and keeps apart from the next), so only a few rolls in twenty find room for one
        landmarks: { rate: 0.08, pools: [{ chance: 1.0, id: 'GRAVEYARD_DESERT' }] },
        mapObjects: {
            /* the Sand Castle: one picked spot in every 160 x 160 cells of desert, kept in 7 regions in 10 where the sand is flat enough for it
               (WorldManager.isFootprintValid over its whole footprint and the step before its door); it stands there only while a sandstorm blows */
            _ANYWHERE: [...OBELISKS, { id: 'SAND_CASTLE', region: 160, chance: 0.7 }, { id: 'GREAT_SKELETON', region: 96, chance: 0.5 }],
            [CONFIG.TILE_TYPES.LAYER_3]: [{ chance: 0.01, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] }],
            [CONFIG.TILE_TYPES.LAYER_2]: [
                { chance: 0.001, id: 'DESERT_SKULL' },
                { chance: 0.04, id: 'MEDIUM_CACTUS_1' },
                { chance: 0.05, id: 'SMALL_CACTUS_1' },
                { chance: 0.02, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.258, rangeStart: 0.25, pool: ['BOULDER_1', 'BOULDER_2'] } /* grey boulders, 0.8% of the ground: band [0.25, 0.258), in the free gap before the dunes */,
                { chance: 0.29012, rangeStart: 0.29, id: 'SHADY_MERCHANT_NPC' } /* the shady merchant, 0.012% of the ground (a third of what it was, 0.035%) (was 0.05%): his own band [0.29, 0.29035), in the free gap between the aloe and the dunes */,
                { chance: 0.274, rangeStart: 0.27, id: 'ALOE_PLANT' } /* aloe: 0.4% of the ground (the same as a herb on the plains), its own band [0.27, 0.274), in the free gap between the salt and the dunes. Walk over it to pick it up: it cures burns */,
                { chance: 0.262, rangeStart: 0.26, id: 'SALT_DEPOSIT' } /* salt: 0.2% of the ground (was 0.5%), its own band [0.26, 0.262), in the free gap before the dunes. Mined with a pickaxe */,
                { chance: 0.244, rangeStart: 0.24, id: 'BONE_PILE' } /* a pile of bones, 0.4% of the ground: walk over it or interact to pick up a bone. Its own band [0.24, 0.244), in the free gap between the cave mouths and the dunes, so no other rule's share moves */,
                { chance: 0.36, rangeStart: 0.3, pool: ['SAND_DUNE_1', 'SAND_DUNE_2', 'SAND_DUNE_3'] } /* dunes: 6% of the ground (was 20%, band [0.3, 0.5)); the rest of that band is now empty */,
                { chance: 0.1, id: 'CAVE_ENTRANCE' } /* a cave mouth painted into a straight south-facing cliff: the share of fitting cliff faces that get one (WorldManager._isCaveMouth). Keep this rule LAST in the LAYER_2 list */,
            ],
            [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.02, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] }],
        },
        encounters: { rate: 0.005, type: 'time_weighted', pools: [
            { id: 'quicksand', weight: 3 },
            { id: 'cyclone', weight: 4, weather: ['SANDSTORM'] }   /* only in a sandstorm (BiomeModel.getEncounter) */
        ] } /* the desert's hazards (story/encounters/desertHazards.js). The shady merchant is no longer a random encounter: he stands in the world (SHADY_MERCHANT_NPC) */,
        battles: { rate: 0.01, tables: { day: 'desert_battles_day', dusk: 'desert_battles_day', night: 'desert_battles_night', bloodMoon: 'desert_battles_blood_moon' } },
    },
    SNOWY_MOUNTAINS: {
        id: 'SNOWY_MOUNTAINS',
        name: 'Panzeria' /* shown on the overworld's status plaque */,
        plateauWidth: 4 /* every step of a mountain is at least 4 cells wide (default 2): a ledge can be walked and a stair fits on it */,
        hillField: 'massif' /* broad domes (see TerrainGenerator.getMassifValue) instead of the ridge-and-ring hill field */,
        stairChance: 1.0 /* chance that a 32 x 32 block gets stairs (the default is 0.35) ... */,
        stairsPerBlock: 3 /* ... and how many at most (default 1): there are five levels to climb */,
        stairMargin: 4 /* cells kept free at the block edge (default 6): the pieces of two blocks stay 2 cells apart */,
        straight: { colW: 8, colA: 1, rowW: 6, rowA: 1 } /* longer straight cliffs than the default 5/2/4/1, so stairs fit on more edges */,
        routes: { upHill: 0.3, rise: 0.5, trail: 1.2, clearing: 0.15 } /* mountains everywhere (three levels up and more) but the passes and basins of the route network (TerrainGenerator._applyRoutes) */,
        defaultLootTable: 'plains',
        blobTileset: {
            groundTex: { primary: 'snowMatSnow', secondary: 'snowMatFrozen' } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer) */,
            primaryFloor: 'snowyMountainsPrimaryFloor',
            secondaryFloor: 'snowyMountainsSecondaryFloor',
            secondaryOnLevel: 'snowyMountainsSecondaryOnLevel',
            cliffFloor: 'snowyMountainsCliffFloor',
            cliffWall: 'snowyMountainsCliffWall',
            cliffDress: { sheet: 'cliffDressSnow', hang: 0.66, grow: 0.14 },
            cliffExt: 'snowyMountainsCliffExt',
            cliffExtStep: 'snowyMountainsCliffExtStep' /* two-tall walls (bridgeSites.js) */,
            stackShadows: true,
            cliffShadow: 'snowyMountainsCliffShadow',
            cliffStairs: 'snowyMountainsCliffStairs',
            waterAnim: 'snowyMountainsWaterAnim',
            waterInterior: 'snowyMountainsWaterInterior',
            levelDirt: null /* frozen dirt only on the lowest ground, never on the tops of the cliffs */,
        },
        minimap: { grass: '#e6eef3', dirt: '#9fa9b0', water: '#4a86b5', rock: '#8c969f', stair: '#e0a030' } /* colours of the minimap (see MinimapRenderer): ground, dirt, water, the rock that the cliff levels turn into, and the walkable part of a stair */,
        allowedWeather: ['fog', 'blizzard'],
        music: { day: 'snowyMountainsBgm', night: 'snowyMountainsBgm', battle: 'snowyMountainsBattleBgm' } /* Frozen Wasteland, at every hour */,
        battleBackgrounds: { day: 'snowyMountainsBattleDayBg', dusk: 'snowyMountainsBattleDuskBg', night: 'snowyMountainsBattleNightBg' },
        shapeElevation: (noise, hill = 0, c = 1) => {
            /* Snowy mountains: frozen lakes keep their shape on the low ground; everywhere else the ground is nearly flat and the massif field
               carries it up through five tiers (LAYER_3 .. LAYER_7). Tall hills are frequent and very broad. */
            const H = hill; /* the massif field, see hillField below */
            let ground = noise < 0 ? noise * (1 - _step(H, -0.2, -0.05)) : 0.1 + Math.min(noise, 0.5) * 0.14;
            return ground + _lift(H, HILL_TIERS.snowy, 0.25, 0.07); /* no gorges: every terrace stays whole, so the mountain can be climbed */
        },
        // (the Panzerian outposts are not rolled per chunk: they stand where world/outpostSites.js puts them)
        structures: { rate: 0.08, pools: [{ chance: 1.0, id: 'ABANDONED_VILLAGE_SNOWY' }] },
        landmarks: { rate: 0.08, pools: [{ chance: 1.0, id: 'GRAVEYARD_SNOWY' }] },
        mapObjects: {
            [CONFIG.TILE_TYPES.LAYER_2]: [
                { chance: 0.05, id: 'SNOWY_PINE_TREE' },
                { chance: 0.01, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.02, pool: ['SNOWY_BOULDER_1', 'SNOWY_BOULDER_2'] },
                { chance: 0.01, id: 'STICK' } /* 1% of the ground and of every plateau top (this list is copied to them as _WALLS). Same sprite as the plains' stick */,
                { chance: 0.40012, rangeStart: 0.4, id: 'SHADY_MERCHANT_NPC' } /* the shady merchant, 0.012% of the ground (a third of what it was, 0.035%) (was 0.05%): his own band [0.4, 0.40035), in the free gap below the tracks */,
                { chance: 0.60008, rangeStart: 0.6, id: 'BEAR_PATROL' } /* a grizzly keeping to its patch, rare: 0.008% of the ground, its own band [0.6, 0.60008) (story/encounters/bearPatrol.js) */,
                { chance: 0.7004, rangeStart: 0.7, id: 'FROZEN_TRAPPER_PATROL' } /* a frozen trapper walking his trapline, 0.04% of the ground (a little more often than a madman on the plains): its own band [0.7, 0.7004), in a free gap so no other rule's share moves (story/encounters/frozenTrapperPatrol.js) */,
                { chance: 0.501, rangeStart: 0.5, id: 'ANIMAL_TRACKS' } /* rare: 0.1% of the ground (about one per chunk), its own band [0.5, 0.501), in a free gap so no other rule's share moves. Walk over it (or face it and interact) to start the Tracks In The Snow encounter */,
                { chance: 0.04, id: 'CAVE_ENTRANCE' } /* a cave mouth painted into a straight south-facing cliff: the share of fitting cliff faces that get one (WorldManager._isCaveMouth). Keep this rule LAST in the LAYER_2 list */,
            ],
            [CONFIG.TILE_TYPES.LAYER_1]: [
                { chance: 0.012, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.042, rangeStart: 0.012, id: 'FLINT_ROCK' } /* flint: 3% of the frozen dirt, its own band [0.012, 0.042). Walk over it to pick it up */,
            ],
            /* `_ALTITUDE`: rules for the plateau levels only (WorldManager._getRawProceduralId). Each rule has its OWN roll per cell and wins before the
               ordinary `_WALLS` list: { id, chance, minLevel, maxLevel } with the level a LAYER_n number (3 = the first cliff level, 7 = the summit).
               Iron lies bare on the high slopes. Keep new rules AFTER the existing ones: each rule's roll depends on its position in this list, so
               inserting one above would re-roll where the iron lies. */
            _ALTITUDE: [
                { id: 'IRON_ORE_DEPOSIT', chance: 0.01, minLevel: 5 },
            ],
            _ANYWHERE: OBELISKS,
            [CONFIG.TILE_TYPES.LAYER_3]: [
                { chance: 0.008, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.012, pool: ['SNOWY_BOULDER_1', 'SNOWY_BOULDER_2'] },
            ],
        },
        battles: { rate: 0.005, tables: { day: 'snowy_mountains_battles_day', dusk: 'snowy_mountains_battles_day', night: 'snowy_mountains_battles_night', bloodMoon: 'snowy_mountains_battles_blood_moon' } } /* half the plains' / desert's 0.01 */,
        encounters: { rate: 0.0035, type: 'time_weighted', pools: [
            // a step in 285 or so (story/encounters/snowAndCaves.js). Their weights are small beside the Shackling's own (CORRUPTION.BETRAYAL_WEIGHT), so a party
            // with a shackled member meets that about as often as when nothing else was met here (0.0025)
            { weight: 10, id: 'hermits_fire', allowedTimes: ['dusk', 'night'] },
            { weight: 10, id: 'iced_patrol', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 10, id: 'under_the_ice', allowedTimes: ['day', 'dusk', 'night'] },
        ] },
    },
    HOUSE_INTERIOR: {
        id: 'HOUSE_INTERIOR',
        name: 'Indoors' /* shown on the overworld's status plaque */,
        defaultLootTable: 'house',
        blobTileset: {
            primaryFloor: 'houseInteriorPrimaryFloor',
            secondaryFloor: 'houseInteriorSecondaryFloor',
            secondaryOnLevel: 'houseInteriorSecondaryOnLevel',
            cliffFloor: 'houseInteriorCliffFloor',
            cliffWall: 'houseInteriorCliffWall',
            cliffExt: 'houseInteriorCliffExt',
            cliffShadow: 'houseInteriorCliffShadow',
            /* Interiors: no water (LAYER_0 is void), and the top of a wall (LAYER_3..5) is void too, so only the wall face shows. */
            water: false,
            shadows: true, /* the house tileset has the overworld's shadow layout (cliff_blob47_shadow.png), so walls cast a soft shadow on the floor */
            voidColor: '#07080a',
            levelTop: 'void',
        },
        /* Dim indoor light (see CAVE_INTERIOR below for how ambientLight works): fireplaces, candelabras and candles cut through it. a: 0 = daylight .. 1 = pitch black. */
        ambientLight: { r: 14, g: 8, b: 18, a: 0.55 },
        allowedWeather: [],
        music: { day: 'plainsBgmDay', night: 'plainsBgmNight', battle: 'plainsBattleBgm' } /* indoors the plains' own tracks play, day, night and in a fight (they carry on unbroken when a plains player walks in) */,
        battleBackgrounds: { day: 'houseInteriorBg', dusk: 'houseInteriorBg', night: 'houseInteriorBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0, tables: null },
    },
    /* Inside a desert fort's tents (interiorDefinitions TENT_INTERIOR, TENT_WORKSHOP): old stained canvas hung in the shape of a castle's inner walls,
       on a filthy mat, dirt underfoot where the mat ends (tools/art/tentInterior.py, from the castle's and the house's sheets); gloomy and dark, lit by a guttering lantern; the desert's music. */
    TENT_INTERIOR: {
        id: 'TENT_INTERIOR',
        name: 'A Tent',
        defaultLootTable: 'desert',
        blobTileset: {
            primaryFloor: 'tentInteriorPrimaryFloor',
            secondaryFloor: 'tentInteriorSecondaryFloor',
            secondaryOnLevel: 'tentInteriorSecondaryOnLevel',
            cliffFloor: 'tentInteriorCliffFloor',
            cliffWall: 'tentInteriorCliffWall',
            cliffExt: 'tentInteriorCliffExt',
            cliffShadow: 'tentInteriorCliffShadow',
            water: false,
            shadows: true,
            voidColor: '#0c0805',
            levelTop: 'void',
            hashVariants: true,   // (the walls' eight looks, a castle's shapes in canvas, picked by the cell)
        },
        ambientLight: { r: 8, g: 6, b: 10, a: 0.68 },   // gloomy: darker than a house, the lanterns the only warmth
        allowedWeather: [],
        music: { day: 'desertBgmDay', night: 'desertBgmNight', battle: 'desertBattleBgm' },
        battleBackgrounds: { day: 'tentInteriorBattleBg', dusk: 'tentInteriorBattleBg', night: 'tentInteriorBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0, tables: null },
    },    // ... and the Panzerian outposts': the same canvas pitched on snow, the snowy mountains' music
    TENT_INTERIOR_SNOW: {
        id: 'TENT_INTERIOR_SNOW',
        name: 'A Tent',
        defaultLootTable: 'desert',
        blobTileset: {
            primaryFloor: 'tentInteriorSnowPrimaryFloor',
            secondaryFloor: 'tentInteriorSnowSecondaryFloor',
            secondaryOnLevel: 'tentInteriorSnowSecondaryOnLevel',
            cliffFloor: 'tentInteriorSnowCliffFloor',
            cliffWall: 'tentInteriorSnowCliffWall',
            cliffExt: 'tentInteriorSnowCliffExt',
            cliffShadow: 'tentInteriorSnowCliffShadow',
            water: false,
            shadows: true,
            voidColor: '#0c0805',
            levelTop: 'void',
            hashVariants: true,   // (the walls' eight looks, a castle's shapes in canvas, picked by the cell)
        },
        ambientLight: { r: 8, g: 6, b: 10, a: 0.68 },   // gloomy: darker than a house, the lanterns the only warmth
        allowedWeather: [],
        music: { day: 'snowyMountainsBgm', night: 'snowyMountainsBgm', battle: 'snowyMountainsBattleBgm' },
        battleBackgrounds: { day: 'tentInteriorSnowBattleBg', dusk: 'tentInteriorSnowBattleBg', night: 'tentInteriorSnowBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0, tables: null },
    },
    /* Inside a ruined castle (interiorDefinitions KEEP_INTERIOR, ARMORY_INTERIOR): the castle's own tiles, its cobbles for the floor (LAYER_1) and its walls
       (LAYER_3, their tops void as in a house), cracked and decorated stones anywhere along them; dim, the torches and braziers its light; the castle grounds'
       music carrying on from outside (Abandoned Town); now and then what is left of the garrison (the castle grounds' tables, less often than outside). */
    CASTLE_INTERIOR: {
        id: 'CASTLE_INTERIOR',
        name: 'The Ruined Castle',
        defaultLootTable: 'castle',
        blobTileset: {
            primaryFloor: 'castleSecondaryFloor',
            secondaryFloor: 'castleSecondaryFloor',
            secondaryOnLevel: 'castleSecondaryOnLevel',
            cliffFloor: 'castleCliffFloor',
            cliffWall: 'castleCliffWall',
            cliffExt: 'castleCliffExt',
            cliffShadow: 'castleCliffShadow',
            water: false,
            shadows: true,
            voidColor: '#07080a',
            levelTop: 'void',
            hashVariants: true,
            plainVariants: 12,
        },
        ambientLight: { r: 10, g: 8, b: 16, a: 0.62 },
        allowedWeather: [],
        music: { day: 'castleGroundsBgm', night: 'castleGroundsBgm', battle: 'capitalBattleBgm' },
        battleBackgrounds: { day: 'castleInteriorBattleBg', dusk: 'castleInteriorBattleBg', night: 'castleInteriorBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_1]: [], [CONFIG.TILE_TYPES.LAYER_2]: [], _WALLS: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.006, tables: { day: 'castle_grounds_battles_day', dusk: 'castle_grounds_battles_day', night: 'castle_grounds_battles_night', bloodMoon: 'castle_grounds_battles_blood_moon' } },
    },
    CAVE_INTERIOR: {
        id: 'CAVE_INTERIOR',
        name: 'The Caves' /* shown on the overworld's status plaque */,
        defaultLootTable: 'cave' /* a loot table named 'cave', or change to 'house' / 'plains' if you have none yet */,
        blobTileset: {
            groundTex: { primary: 'caveMatStone', secondary: 'caveMatEarth' } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer) */,
            primaryFloor: 'caveInteriorPrimaryFloor',
            secondaryFloor: 'caveInteriorSecondaryFloor',
            secondaryOnLevel: 'caveInteriorSecondaryOnLevel',
            cliffFloor: 'caveInteriorCliffFloor',
            cliffWall: 'caveInteriorCliffWall',
            cliffDress: { sheet: 'cliffDressCave', hang: 0.55, grow: 0.14 },
            cliffExt: 'caveInteriorCliffExt',
            cliffExtStep: 'caveInteriorCliffExtStep' /* two-tall cliffs (generators/caveHeights.js) */,
            stackShadows: true,
            cliffShadow: 'plainsCliffShadow' /* the overworld's own shadow sheet, so cave shadows are always identical to the overworld's */,
            cliffStairs: 'caveInteriorCliffStairs',
            /* Caves: no water (LAYER_0 is void). Only the rim (LAYER_7) has a void top, so the ledges below it (LAYER_6 .. LAYER_3) show floor and a rock face,
               and every level further down is a little darker (depthShade). */
            water: false,
            voidColor: '#050407',
            voidFromLayer: 7,
            levelDirt: { scale: 7, threshold: 0.68 } /* patches of brown earth on the ledges */,
            depthShade: { from: 6, step: 0.1, max: 0.42, color: '2,1,10' },
        },
        /* Natural darkness: the biome is always at least this dark, whatever the time of day (see MapRenderer.naturalAmbient). r, g, b = the colour the dark
           takes (0..255; 0, 0, 0 is black, a cold blue is "night"), a = how dark (0 = none, 1 = pitch black, nothing is seen without a light; the day / night cycle is used instead whenever IT is darker).
           Lights (torches, a campfire, anything with a `light`) still cut through it. Leave `ambientLight` out for a biome that follows the clock. */
        ambientLight: { r: 0, g: 0, b: 0, a: 1 } /* pitch black: only lights show anything (try a: 0.85 and r, g, b: 6, 10, 28 for a dim blue dark) */,
        allowedWeather: [],
        music: { day: 'caveBgm', night: 'caveBgm', battle: 'caveBattleBgm' } /* the overworld tracks are still the house's placeholders; the battle track is the cave's own (caveBattleBgm, registered in main.js) */,
        battleBackgrounds: { day: 'caveBattleBg', dusk: 'caveBattleBg', night: 'caveBattleBg' } /* the same background at every hour: a cave has no daylight */,
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] } /* the CaveGenerator places the rocks itself (see `scatter` in interiorDefinitions.js) */,
        encounters: { rate: 0.0025, type: 'time_weighted', pools: [
            { weight: 40, id: 'cave_in', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'lamp_in_the_dark', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'webbed_chest', allowedTimes: ['day', 'dusk', 'night'] },
        ] } /* RARE: a step in 400 or so (the cave-in a step in a thousand, as it always was nearly); a cave has no daylight, so every hour counts */,
        battles: { rate: 0.0125, tables: { day: 'cave_battles', dusk: 'cave_battles', night: 'cave_battles' } } /* a step in 80: a little more often than anywhere outside (1 in 200 by day, 1 in 100 at night); same table at every hour */,
    },
    /* The ice caves under the snowy mountains (interiorDefinitions.js ICE_CAVE): a cave in glacier ice (assets/tilesets/ice_cave_interior: blue ice
       walls with glints and frozen streaks, frosted rock ledges, a floor of clear ice, snow drifted onto the ledges). The ice gives back a little
       light, so it is never quite pitch black: a dim cold blue. What lives here is what lives in the snow above, and the cave's spiders. */
    ICE_CAVE_INTERIOR: {
        id: 'ICE_CAVE_INTERIOR',
        name: 'The Ice Caves',
        defaultLootTable: 'cave',
        blobTileset: {
            groundTex: { primary: 'iceCaveMatRock', secondary: 'iceCaveMatIce' } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer) */,
            primaryFloor: 'iceCavePrimaryFloor',
            secondaryFloor: 'iceCaveSecondaryFloor',
            secondaryOnLevel: 'iceCaveSecondaryOnLevel',
            cliffFloor: 'iceCaveCliffFloor',
            cliffWall: 'iceCaveCliffWall',
            cliffDress: { sheet: 'cliffDressIce', hang: 0.66, grow: 0.16 },
            cliffExt: 'iceCaveCliffExt',
            cliffExtStep: 'iceCaveCliffExtStep' /* two-tall cliffs (generators/caveHeights.js) */,
            stackShadows: true,
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'iceCaveCliffStairs',
            water: false,
            voidColor: '#04070d',
            voidFromLayer: 7,
            levelDirt: { scale: 6, threshold: 0.6 } /* snow drifts on the ledges */,
            depthShade: { from: 6, step: 0.08, max: 0.36, color: '2,8,22' },
        },
        ambientLight: { r: 6, g: 14, b: 30, a: 0.92 } /* the ice glows faintly: shapes can just be made out without a light */,
        allowedWeather: [],
        music: { day: 'caveBgm', night: 'caveBgm', battle: 'caveBattleBgm' },
        battleBackgrounds: { day: 'iceCaveBattleBg', dusk: 'iceCaveBattleBg', night: 'iceCaveBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] },
        encounters: { rate: 0.0025, type: 'time_weighted', pools: [
            { weight: 40, id: 'cave_in', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'lamp_in_the_dark', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'webbed_chest', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'under_the_ice', allowedTimes: ['day', 'dusk', 'night'] },
        ] },
        battles: { rate: 0.0125, tables: { day: 'ice_cave_battles', dusk: 'ice_cave_battles', night: 'ice_cave_battles' } },
    },
    /* The sandstone caves under the desert (interiorDefinitions.js DESERT_CAVE): halls cut through layered sandstone (assets/tilesets/desert_cave_interior:
       banded ochre walls, ledges of packed grit, a floor of blown sand that drifts up onto the ledges). Pitch black like any cave, a warmer dark.
       The desert's own shackled shelter here from the sun, with the spiders. */
    DESERT_CAVE_INTERIOR: {
        id: 'DESERT_CAVE_INTERIOR',
        name: 'The Sandstone Caves',
        defaultLootTable: 'cave',
        blobTileset: {
            groundTex: { primary: 'desertCaveMatGrit', secondary: 'desertCaveMatSand' } /* the ground's grass and dirt from seamless world-space textures (BlobTerrainRenderer) */,
            primaryFloor: 'desertCavePrimaryFloor',
            secondaryFloor: 'desertCaveSecondaryFloor',
            secondaryOnLevel: 'desertCaveSecondaryOnLevel',
            cliffFloor: 'desertCaveCliffFloor',
            cliffWall: 'desertCaveCliffWall',
            cliffDress: { sheet: 'cliffDressSandcave', hang: 0.5, grow: 0.14 },
            cliffExt: 'desertCaveCliffExt',
            cliffExtStep: 'desertCaveCliffExtStep' /* two-tall cliffs (generators/caveHeights.js) */,
            stackShadows: true,
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'desertCaveCliffStairs',
            water: false,
            voidColor: '#0a0603',
            voidFromLayer: 7,
            levelDirt: { scale: 9, threshold: 0.45 } /* sand blown up onto the ledges: more of it, in broader drifts, than a cave's earth */,
            depthShade: { from: 6, step: 0.1, max: 0.42, color: '14,6,2' },
        },
        ambientLight: { r: 0, g: 0, b: 0, a: 1 },
        allowedWeather: [],
        music: { day: 'caveBgm', night: 'caveBgm', battle: 'caveBattleBgm' },
        battleBackgrounds: { day: 'desertCaveBattleBg', dusk: 'desertCaveBattleBg', night: 'desertCaveBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] },
        encounters: { rate: 0.0025, type: 'time_weighted', pools: [
            { weight: 40, id: 'cave_in', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'lamp_in_the_dark', allowedTimes: ['day', 'dusk', 'night'] },
            { weight: 28, id: 'webbed_chest', allowedTimes: ['day', 'dusk', 'night'] },
        ] },
        battles: { rate: 0.0125, tables: { day: 'desert_cave_battles', dusk: 'desert_cave_battles', night: 'desert_cave_battles' } },
    },
    /* The dungeon under the Sand Castle (interiorDefinitions.js SAND_CASTLE): the catacombs' halls and caverns in sandstone (assets/tilesets/
       sand_castle_interior, tools/art/sandCastle.py), dark as any dungeon, its fights the desert's own and harder: the sand-bound dead of the keep. */
    SAND_CASTLE_INTERIOR: {
        id: 'SAND_CASTLE_INTERIOR',
        name: 'The Sand Castle',
        defaultLootTable: 'desert',
        blobTileset: {
            primaryFloor: 'sandCastlePrimaryFloor',
            secondaryFloor: 'sandCastleSecondaryFloor',
            secondaryOnLevel: 'sandCastleSecondaryOnLevel',
            cliffFloor: 'sandCastleCliffFloor',
            cliffWall: 'sandCastleCliffWall',
            cliffExt: 'sandCastleCliffExt',
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'sandCastleCliffStairs',
            cliffVoid: 'sandCastleCliffVoid',
            water: false,
            voidColor: '#0a0603',
            voidFromLayer: 7,
            depthShade: { from: 6, step: 0.1, max: 0.42, color: '14,6,2' },
        },
        ambientLight: { r: 0, g: 0, b: 0, a: 1 },
        allowedWeather: [],
        music: { day: 'caveBgm', night: 'caveBgm', battle: 'desertBattleBgm' },
        battleBackgrounds: { day: 'sandCastleBattleBg', dusk: 'sandCastleBattleBg', night: 'sandCastleBattleBg' } /* its great hall, the empty throne at the far end */,
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.015, tables: { day: 'sand_castle_battles', dusk: 'sand_castle_battles', night: 'sand_castle_battles' } } /* as often as the catacombs */,
    },
    /* The catacombs (interiorDefinitions.js CATACOMBS): a cave the dead were laid in, under the mysterious altar. Like CAVE_INTERIOR, but darker and colder:
       crypt-stone tiles (assets/tilesets/catacombs_interior: bricked walls, flagstones, bones, grave soil), every ledge further down sinks deeper into a green-black
       dark, a carried light falls a little short (lightScale), and what walks here is mostly the dead. */
    CATACOMBS_INTERIOR: {
        id: 'CATACOMBS_INTERIOR',
        name: 'The Catacombs',
        defaultLootTable: 'cave',
        blobTileset: {
            primaryFloor: 'catacombsPrimaryFloor',
            secondaryFloor: 'catacombsSecondaryFloor',
            secondaryOnLevel: 'catacombsSecondaryOnLevel',
            cliffFloor: 'catacombsCliffFloor',
            cliffWall: 'catacombsCliffWall',
            cliffExt: 'catacombsCliffExt',
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'catacombsCliffStairs',
            water: false,
            voidColor: '#030404',
            voidFromLayer: 7,
            depthShade: { from: 6, step: 0.1, max: 0.46, color: '1,6,4' },   /* a shade deeper than the cave's 0.42, and colder */
        },
        ambientLight: { r: 0, g: 0, b: 0, a: 1 },
        lightScale: 0.9 /* the dark here swallows light: carried lights (the player's, the party's) reach 90% as far (LightingRenderer) */,
        allowedWeather: [],
        music: { day: 'catacombsBgm', night: 'catacombsBgm', battle: 'caveBattleBgm' },
        battleBackgrounds: { day: 'catacombsBattleBg', dusk: 'catacombsBattleBg', night: 'catacombsBattleBg' },
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.015, tables: { day: 'catacombs_battles', dusk: 'catacombs_battles', night: 'catacombs_battles' } } /* a step in 67: more often than a cave (1 in 80), and than anywhere outside: the dead do not sleep */,
    },
    /* The Panzerian halls (interiorDefinitions.js PANZERIAN_HALLS): a city of basalt over lava (assets/tilesets/panzerian_halls, tools/art/panzerianHalls.py).
       The lava is the pack's water, animated; its glow lights the dark about it (HallsGenerator.lightsIn). A warm, smoky dark, not a black one. */
    PANZERIAN_HALLS_INTERIOR: {
        id: 'PANZERIAN_HALLS_INTERIOR',
        name: 'The Panzerian Halls',
        defaultLootTable: 'cave',
        blobTileset: {
            primaryFloor: 'hallsPrimaryFloor',
            secondaryFloor: 'hallsSecondaryFloor',
            secondaryOnLevel: 'hallsSecondaryOnLevel',
            cliffFloor: 'hallsCliffFloor',
            cliffWall: 'hallsCliffWall',
            cliffExt: 'hallsCliffExt',
            cliffShadow: 'plainsCliffShadow',
            cliffStairs: 'hallsCliffStairs',
            cliffVoid: 'hallsCliffVoid',
            waterAnim: 'hallsLavaAnim',
            waterInterior: 'hallsLavaInterior',
            // the lava flows as one sea: a field 8 tiles square on a loop of its own (tools/art/hallsLava.py, BlobTerrainRenderer), its rocky rim over it
            waterField: { sheet: 'hallsLavaField', rim: 'hallsLavaRim', tiles: 8, frames: 32, seconds: 0.12 },
            voidColor: '#080505',
            voidFromLayer: 4,
        },
        ambientLight: { r: 26, g: 8, b: 4, a: 0.6 },
        allowedWeather: [],
        music: { day: 'caveBgm', night: 'caveBgm', battle: 'caveBattleBgm' },
        battleBackgrounds: { day: 'panzerianHallsBattleBg', dusk: 'panzerianHallsBattleBg', night: 'panzerianHallsBattleBg' } /* the great hall, the lava glowing between its pillars */,
        shapeElevation: (noise) => noise,
        structures: { rate: 0, pools: [] },
        mapObjects: { [CONFIG.TILE_TYPES.LAYER_2]: [] },
        encounters: { rate: 0, pools: [] },
        battles: { rate: 0.012, tables: { day: 'halls_battles', dusk: 'halls_battles', night: 'halls_battles' } },
    },
};

/* The blight round the capital (the ruined castle, world/castleSites.js): the plains land round a castle, out to a ragged edge (TerrainGenerator.getBiomeAt),
   and its great plateau. The land itself is the plains' (the terrain reads it as plains: no border strip or river where it meets them); its grass is
   withered (tools/art/blightTileset.py), dead trees stand thick, withered tufts cover the ground, and nothing green or living is met there. No village is
   built in it; the plains' graveyards and old battlefields are. Its sounds and fights are the plains'; over it a thunderstorm never ends. */
BIOME_DEFINITIONS.CAPITAL_BLIGHT = {
    ...BIOME_DEFINITIONS.PLAINS,
    id: 'CAPITAL_BLIGHT',
    name: 'The Blighted March',
    terrainAs: 'PLAINS' /* (TerrainGenerator._landBiomeAt) */,
    battleBackgrounds: { day: 'blightedMarchBattleDayBg', dusk: 'blightedMarchBattleDuskBg', night: 'blightedMarchBattleNightBg' } /* the night one is the prologue's place too */,
    blobTileset: {
        ...BIOME_DEFINITIONS.PLAINS.blobTileset,
        groundTex: { primary: 'blightMatGrass', secondary: 'blightMatAsh' } /* the plains' own ground, dead and dark (tools/art/blightGround.py) */,
        primaryFloor: 'blightPrimaryFloor', secondaryFloor: 'blightSecondaryFloor', secondaryOnLevel: 'blightSecondaryOnLevel',
        cliffFloor: 'blightCliffFloor', cliffWall: 'blightCliffWall', cliffDress: { sheet: 'cliffDressMarch', hang: 0.58, grow: 0.16 }, cliffExt: 'blightCliffExt', cliffExtStep: 'blightCliffExtStep', cliffShadow: 'blightCliffShadow', cliffStairs: 'blightCliffStairs',
        litter: { ...BIOME_DEFINITIONS.PLAINS.blobTileset.litter, sheet: 'blightLitter' },
    },
    allowedWeather: ['thunderstorm'],
    permanentWeather: 'thunderstorm' /* a storm that never ends (TimeSystem.permanentWeatherFor) */,
    music: { day: 'blightedMarchBgm', night: 'blightedMarchBgm', battle: 'capitalBattleBgm' } /* Sunken Imperial Majesty, at every hour */,
    minimap: { grass: '#615b46', dirt: '#4e433e', water: '#3b73a6', rock: '#8f8b82', stair: '#f2e27a' },
    structures: { rate: 0, pools: [] },
    mapObjects: {
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.05, id: 'DEAD_TREE' } /* dead trees, thick: 5% of the ground (the plains have 0.4%) */,
            { chance: 0.012, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            { chance: 0.016, id: 'STICK' },
            { chance: 0.206, rangeStart: 0.2, pool: ['BOULDER_1', 'BOULDER_2'] },
            { chance: 0.244, rangeStart: 0.24, id: 'BONE_PILE' } /* the bones of the capital's dead: 0.4% of the ground */,
            { chance: 0.85, rangeStart: 0.3, pool: ['BLIGHT_GRASS_1', 'BLIGHT_GRASS_2', 'BLIGHT_GRASS_3'] } /* withered tufts over 55% of the ground */,
            { chance: 0.1, id: 'CAVE_ENTRANCE' } /* keep LAST (see the plains) */,
        ],
        [CONFIG.TILE_TYPES.LAYER_3]: [{ chance: 0.003, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] }],
        _ALTITUDE: BIOME_DEFINITIONS.PLAINS.mapObjects._ALTITUDE,
        _ANYWHERE: OBELISKS,
        [CONFIG.TILE_TYPES.LAYER_1]: BIOME_DEFINITIONS.PLAINS.mapObjects[CONFIG.TILE_TYPES.LAYER_1],
    },
};

/* The Glass Glacier (world/glassSites.js): rare ragged stretches where desert meets snow, cold grey sand and dark rock under a dry thunderstorm that never
   ends, caked with the glass its lightning makes of the sand. A skin over the land it lies on (the terrain reads that land as the desert's and the
   mountains', so nothing changes shape); every lake, river and dry strip in it is a sheet of fused glass (its dirt). Its tile set is the desert's,
   recoloured (tools/art/glassTileset.py). On the world map it is no flat sheet but a wall, as high as the land goes, all round the Namuh Wastes, with no way
   through it (landPlan.js GLACIER), its face one picture (`sheer`). Nobody has ever built here: no village, fort or graveyard. */
BIOME_DEFINITIONS.SEA_OF_GLASS = {
    ...BIOME_DEFINITIONS.DESERT,
    id: 'SEA_OF_GLASS',
    name: 'The Glass Glacier',
    blobTileset: {
        ...BIOME_DEFINITIONS.DESERT.blobTileset,
        groundTex: { primary: 'glassMatGlass', secondary: 'glassMatSand', softEdge: 1 } /* glass at every height; sand only in patches */,
        primaryFloor: 'glassPrimaryFloor', secondaryFloor: 'glassSecondaryFloor', secondaryOnLevel: 'glassSecondaryOnLevel',
        cliffFloor: 'glassCliffFloor', cliffWall: 'glassCliffWall', cliffDress: { sheet: 'cliffDressGlass', hang: 0.5, grow: 0.16 }, cliffExt: 'glassCliffExt', cliffExtStep: 'glassCliffExt', cliffShadow: 'desertCliffShadow', cliffStairs: 'glassCliffStairs',
        stackShadows: true,
        sheer: { tex: 'glassWall', gloom: '3,10,18', top: 'rgba(196,240,244,0.16)' } /* the Glass Glacier's walls: BlobTerrainRenderer */,
    },
    minimap: { grass: '#4f8f97', dirt: '#85868d', water: '#4f8f97', rock: '#2c3a44', stair: '#c9e8e6' },
    allowedWeather: ['dry_thunderstorm'],
    permanentWeather: 'dry_thunderstorm' /* and its lightning strikes the ground (frontend groundLightning.js) */,
    groundLightning: true,
    battleBackgrounds: { day: 'seaOfGlassBattleBg', dusk: 'seaOfGlassBattleBg', night: 'seaOfGlassBattleBg' } /* the storm's dark, at every hour */,
    structures: { rate: 0, pools: [] },
    landmarks: null,
    mapObjects: {
        _ANYWHERE: [...OBELISKS] /* (no great skeletons: the first one the party meets is Kagerou's, and he sits in the desert) */,
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.022, pool: ['GLASS_SPIKES_1', 'GLASS_SPIKES_2'] } /* jagged spikes of glass, 2.2% of the ground */,
            { chance: 0.016, pool: ['FULGURITE_1', 'FULGURITE_2'] } /* branching tubes of glass where lightning went into the sand, 1.6% */,
            { chance: 0.014, pool: ['SCORCHED_BOULDER_1', 'SCORCHED_BOULDER_2'] },
            { chance: 0.05, pool: ['GLASS_SHARDS_1', 'GLASS_SHARDS_2', 'GLASS_SHARDS_3'] } /* splinters lying about, 5% */,
            { chance: 0.244, rangeStart: 0.24, id: 'BONES_IN_GLASS' } /* 0.4% */,
        ],
        [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.018, pool: ['GLASS_SPIKES_1', 'GLASS_SPIKES_2'] }, { chance: 0.02, pool: ['GLASS_SHARDS_1', 'GLASS_SHARDS_2', 'GLASS_SHARDS_3'] }],
    },
    encounters: { rate: 0.0025, type: 'time_weighted', pools: [] } /* (the rate stays for the Shackling, as in the mountains) */,
    battles: { rate: 0.01, tables: { day: 'sea_of_glass_battles_day', dusk: 'sea_of_glass_battles_day', night: 'sea_of_glass_battles_night', bloodMoon: 'sea_of_glass_battles_blood_moon' } },
};

/* The Craters (world/worldMap.js; world/landPlan.js CRATER): where the stones came down. High burnt rock with bowls sunk in it, each round a pool gone sour,
   and the canyons between them run under one natural arch after another, so that it is like a cave with the sky for a roof: its cliffs are the caves' own
   (tools/art/craterTileset.py), it is dim at every hour, and its pools give off a light (TerrainGenerator.lightsIn). Nobody has built here. */
BIOME_DEFINITIONS.CRATERS = {
    ...BIOME_DEFINITIONS.PLAINS,
    id: 'CRATERS',
    name: 'The Craters',
    blobTileset: {
        groundTex: { primary: 'craterMatAsh', secondary: 'craterMatScorch' },
        primaryFloor: 'craterPrimaryFloor', secondaryFloor: 'craterSecondaryFloor', secondaryOnLevel: 'craterSecondaryOnLevel',
        cliffFloor: 'craterCliffFloor', cliffWall: 'craterCliffWall', cliffDress: { sheet: 'cliffDressCrater', hang: 0.5, grow: 0.16 }, cliffExt: 'craterCliffExt', cliffExtStep: 'craterCliffExtStep', cliffShadow: 'plainsCliffShadow', cliffStairs: 'craterCliffStairs',
        stackShadows: true,
        waterAnim: 'craterWaterAnim', waterInterior: 'craterWaterInterior',
    },
    minimap: { grass: '#6e6860', dirt: '#4a4038', water: '#7c8e24', rock: '#3a2a28', stair: '#d8b89c' },
    ambientLight: { r: 14, g: 20, b: 16, a: 0.36 },
    allowedWeather: ['fog'],
    music: { day: 'blightedMarchBgm', night: 'blightedMarchBgm', battle: 'caveBattleBgm' },
    battleBackgrounds: { day: 'cratersBattleBg', dusk: 'cratersBattleBg', night: 'cratersBattleBg' },
    structures: { rate: 0, pools: [] },
    landmarks: null,
    mapObjects: {
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.02, id: 'DEAD_TREE' } /* 2% of the ground, besides those round the pools */,
            { chance: 0.05, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            { chance: 0.062, id: 'STICK' },
            { chance: 0.115, rangeStart: 0.1, pool: ['CRATER_BOULDER_1', 'CRATER_BOULDER_2'] },
            { chance: 0.206, rangeStart: 0.2, id: 'BONE_PILE' },
            { chance: 0.302, rangeStart: 0.3, id: 'METEORITE_ROCK_2' } /* splinters of the stones: 0.2% */,
            { chance: 0.31, rangeStart: 0.305, id: 'COAL_DEPOSIT' },
            { chance: 0.1, id: 'CAVE_ENTRANCE' } /* keep LAST (see the plains) */,
        ],
        [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.02, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] }],
    },
    encounters: { rate: 0.0025, type: 'time_weighted', pools: [] } /* (the rate stays for the Shackling, as in the mountains) */,
    battles: { rate: 0, tables: null } /* nobody to fight and nothing to come upon here yet */,
};

/* a pool in the Craters (TerrainGenerator._poolAt): the same land, with the acid drawn by SeaRenderer, its edge one wades in and its middle too deep */
BIOME_DEFINITIONS.CRATER_POOL = {
    ...BIOME_DEFINITIONS.CRATERS,
    id: 'CRATER_POOL',
    blobTileset: {
        ...BIOME_DEFINITIONS.CRATERS.blobTileset,
        groundTex: { primary: 'craterMatScorch', secondary: 'craterMatScorch' },
        primaryFloor: 'craterSecondaryFloor',
        sea: { shallow: 'craterPoolShallow', deep: 'craterPoolDeep', look: 'acid' },
    },
    minimap: { ...BIOME_DEFINITIONS.CRATERS.minimap, grass: '#4a4038', dirt: '#a8ac40', water: '#7c8e24' },
    mapObjects: { _WALLS: [] },
};

/* The Namuh Wastes (world/worldMap.js; world/landPlan.js RAVINE): the land between the desert and the ocean, where nothing has stood upright since but dead
   trees. Flat, open and dim at every hour, and split by ravines with no bottom to be seen (NAMUH_RAVINE), which are crossed only where the ground still
   spans them. The Glass Glacier walls it off. Its art: tools/art/wastesTileset.py. Nobody has built here. */
BIOME_DEFINITIONS.NAMUH_WASTES = {
    ...BIOME_DEFINITIONS.PLAINS,
    id: 'NAMUH_WASTES',
    name: 'The Namuh Wastes',
    blobTileset: {
        groundTex: { primary: 'wastesMatGround', secondary: 'wastesMatPan' },
        primaryFloor: 'wastesPrimaryFloor', secondaryFloor: 'wastesSecondaryFloor', secondaryOnLevel: 'wastesSecondaryOnLevel',
        cliffFloor: 'wastesCliffFloor', cliffWall: 'wastesCliffWall', cliffDress: { sheet: 'cliffDressWastes', hang: 0.5, grow: 0.14 }, cliffExt: 'wastesCliffExt', cliffExtStep: 'wastesCliffExtStep', cliffShadow: 'plainsCliffShadow', cliffStairs: 'wastesCliffStairs',
        stackShadows: true,
        waterAnim: 'plainsWaterAnim', waterInterior: 'plainsWaterInterior',
        litter: { ...BIOME_DEFINITIONS.PLAINS.blobTileset.litter, sheet: 'wastesLitter' },
    },
    minimap: { grass: '#57506a', dirt: '#3e384c', water: '#3b73a6', rock: '#2a2436', stair: '#c8bce0' },
    ambientLight: { r: 12, g: 8, b: 30, a: 0.4 },
    allowedWeather: ['fog'],
    music: { day: 'blightedMarchBgm', night: 'blightedMarchBgm', battle: 'capitalBattleBgm' },
    battleBackgrounds: { day: 'namuhWastesBattleBg', dusk: 'namuhWastesBattleBg', night: 'namuhWastesBattleBg' },
    structures: { rate: 0, pools: [] },
    landmarks: null,
    mapObjects: {
        _ANYWHERE: OBELISKS,
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.022, id: 'DEAD_TREE' } /* 2.2% of the ground: far apart, but never out of sight */,
            { chance: 0.034, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            { chance: 0.05, id: 'STICK' },
            { chance: 0.108, rangeStart: 0.1, pool: ['WASTES_BOULDER_1', 'WASTES_BOULDER_2'] },
            { chance: 0.204, rangeStart: 0.2, id: 'BONE_PILE' },
        ],
        [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.012, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] }],
    },
    encounters: { rate: 0.0025, type: 'time_weighted', pools: [] } /* (the rate stays for the Shackling, as in the mountains) */,
    battles: { rate: 0.01, tables: { day: 'namuh_wastes_battles' } },
};

/* a ravine in the Wastes (LandPlan.ravineAt): the same land, fallen away; SeaRenderer draws the rock going down into the dark (`look: 'chasm'`), and nobody crosses it */
BIOME_DEFINITIONS.NAMUH_RAVINE = {
    ...BIOME_DEFINITIONS.NAMUH_WASTES,
    id: 'NAMUH_RAVINE',
    blobTileset: { ...BIOME_DEFINITIONS.NAMUH_WASTES.blobTileset, sea: { shallow: 'wastesRavineWall', deep: 'wastesRavineWall', look: 'chasm' } },
    minimap: { ...BIOME_DEFINITIONS.NAMUH_WASTES.minimap, grass: '#120e1a', dirt: '#120e1a', water: '#120e1a' },
    mapObjects: { _ANYWHERE: OBELISKS, _WALLS: [] },
};

/* The Marionette Forest (world/worldMap.js; world/landPlan.js MIRE): the swamp under the Blighted March, where it never stops raining. Thick with trees, its paths
   churned to mud, bogs between them (MARIONETTE_BOG); and in the trees hang the shackled whom Altus put to death here in its last years, sewn into sacks
   (MARIONETTE_TREE), and not all of them dead (AWAKE_MARIONETTE_TREE, HANGING_SHROUD). Its art:
   tools/art/marionetteTileset.py. Nobody has built here. */
BIOME_DEFINITIONS.MARIONETTE_FOREST = {
    ...BIOME_DEFINITIONS.PLAINS,
    id: 'MARIONETTE_FOREST',
    name: 'The Marionette Forest',
    blobTileset: {
        groundTex: { primary: 'swampMatMoss', secondary: 'swampMatMud' },
        primaryFloor: 'swampPrimaryFloor', secondaryFloor: 'swampSecondaryFloor', secondaryOnLevel: 'swampSecondaryOnLevel',
        cliffFloor: 'swampCliffFloor', cliffWall: 'swampCliffWall', cliffDress: { sheet: 'cliffDressSwamp', hang: 0.66, grow: 0.18 }, cliffExt: 'swampCliffExt', cliffExtStep: 'swampCliffExtStep', cliffShadow: 'plainsCliffShadow', cliffStairs: 'swampCliffStairs',
        stackShadows: true,
        waterAnim: 'plainsWaterAnim', waterInterior: 'plainsWaterInterior',
        litter: { ...BIOME_DEFINITIONS.PLAINS.blobTileset.litter, sheet: 'swampLitter' },
    },
    minimap: { grass: '#36402a', dirt: '#4e3a2c', water: '#3b73a6', rock: '#22281f', stair: '#c8c8a0' },
    ambientLight: { r: 8, g: 16, b: 14, a: 0.24 },
    allowedWeather: ['rain'],
    permanentWeather: 'rain' /* it never stops (TimeSystem.permanentWeatherFor) */,
    music: { day: 'blightedMarchBgm', night: 'blightedMarchBgm', battle: 'capitalBattleBgm' },
    battleBackgrounds: { day: 'marionetteForestBattleBg', dusk: 'marionetteForestBattleBg', night: 'marionetteForestBattleBg' },
    structures: { rate: 0, pools: [] },
    landmarks: null,
    mapObjects: {
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.012, id: 'DEAD_TREE' } /* (nearly all its trees are LandPlan's) */,
            { chance: 0.024, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            { chance: 0.056, id: 'STICK' },
            { chance: 0.105, rangeStart: 0.1, pool: ['SWAMP_BOULDER_1', 'SWAMP_BOULDER_2'] },
            { chance: 0.203, rangeStart: 0.2, id: 'BONE_PILE' },
            { chance: 0.36, rangeStart: 0.3, pool: ['SWAMP_REEDS_1', 'SWAMP_REEDS_2', 'SWAMP_REEDS_3'] },
        ],
        [CONFIG.TILE_TYPES.LAYER_1]: [
            { chance: 0.05, pool: ['SWAMP_REEDS_1', 'SWAMP_REEDS_2', 'SWAMP_REEDS_3'] },
            { chance: 0.06, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
        ],
    },
    encounters: { rate: 0.0025, type: 'time_weighted', pools: [] } /* (the rate stays for the Shackling, as in the mountains) */,
    battles: { rate: 0.01, tables: { day: 'marionette_forest_battles' } },
};

/* the overgrown cave at the end of the headhunter's trail (interiorDefinitions.js FOREST_CAVE): a cave in the forest's own ground and rock, a green dark with mushrooms for lamps.
   What lives there: its spiders, the hanged who have crawled in out of the rain, and the rotten */
BIOME_DEFINITIONS.FOREST_CAVE_INTERIOR = {
    ...BIOME_DEFINITIONS.CAVE_INTERIOR, id: 'FOREST_CAVE_INTERIOR', name: 'The Overgrown Cave',
    blobTileset: {
        ...BIOME_DEFINITIONS.CAVE_INTERIOR.blobTileset,
        groundTex: { primary: 'swampMatMoss', secondary: 'swampMatMud' },
        primaryFloor: 'swampPrimaryFloor', secondaryFloor: 'swampSecondaryFloor', secondaryOnLevel: 'swampSecondaryOnLevel',
        cliffFloor: 'swampCliffFloor', cliffWall: 'swampCliffWall', cliffDress: { sheet: 'cliffDressSwamp', hang: 0, grow: 0.2 } /* (its vines are map objects) */, cliffExt: 'swampCliffExt', cliffExtStep: 'swampCliffExtStep', cliffStairs: 'swampCliffStairs',
        water: true, waterAnim: 'plainsWaterAnim', waterInterior: 'plainsWaterInterior',   // (so its mud and the mud of the stream's banks, FOREST_CAVE_WATER_INTERIOR, run into each other as lands do outdoors)
        voidColor: '#030604', voidFromLayer: 5, depthShade: { from: 4, step: 0.07, max: 0.2, color: '2,10,6' }
    },
    minimap: { grass: '#36402a', dirt: '#4e3a2c', water: '#1c4f5c', rock: '#3a4434', stair: '#c8c8a0', voidFrom: 5 },
    ambientLight: { r: 5, g: 20, b: 16, a: 0.74 },
    battleBackgrounds: { day: 'forestCaveBattleBg', dusk: 'forestCaveBattleBg', night: 'forestCaveBattleBg' },
    encounters: { ...BIOME_DEFINITIONS.CAVE_INTERIOR.encounters, pools: [] },
    battles: { ...BIOME_DEFINITIONS.CAVE_INTERIOR.battles, tables: { day: 'forest_cave_battles', dusk: 'forest_cave_battles', night: 'forest_cave_battles' } }
};

/* the stream through it and its banks (generators/overgrownCaveGenerator.js, as MARIONETTE_BOG is to the forest): waded through, but for the deep of its lake. Mud along it, and water
   clear and cold out of the rock (`look: 'spring'`) */
BIOME_DEFINITIONS.FOREST_CAVE_WATER_INTERIOR = {
    ...BIOME_DEFINITIONS.FOREST_CAVE_INTERIOR, id: 'FOREST_CAVE_WATER_INTERIOR',
    minimap: { ...BIOME_DEFINITIONS.FOREST_CAVE_INTERIOR.minimap, grass: '#4e3a2c', dirt: '#3f8a84', water: '#1c4f5c' },
    blobTileset: { ...BIOME_DEFINITIONS.FOREST_CAVE_INTERIOR.blobTileset, groundTex: { primary: 'swampMatMud', secondary: 'swampMatMud' }, primaryFloor: 'swampSecondaryFloor', sea: { shallow: 'swampBogShallow', deep: 'swampBogDeep', look: 'spring' } }
};

/* the governor's mansion in Vicus Paludis (paludis.js): a castle's rooms, in walnut and crimson damask over an oak parquet (tools/art/mansionInterior.py), by candlelight */
BIOME_DEFINITIONS.MANSION_INTERIOR = {
    ...BIOME_DEFINITIONS.CASTLE_INTERIOR, id: 'MANSION_INTERIOR', name: "The Governor's Mansion",
    blobTileset: {
        primaryFloor: 'mansionPrimaryFloor', secondaryFloor: 'mansionSecondaryFloor', secondaryOnLevel: 'mansionSecondaryOnLevel', cliffFloor: 'mansionCliffFloor', cliffWall: 'mansionCliffWall',
        cliffExt: 'mansionCliffExt', cliffShadow: 'mansionCliffShadow', water: false, shadows: true, voidColor: '#0a0605', levelTop: 'void', hashVariants: true
    },
    ambientLight: { r: 3, g: 10, b: 13, a: 0.84 },   // the green dark of a drowned house
    battleBackgrounds: { day: 'mansionBattleBg', dusk: 'mansionBattleBg', night: 'mansionBattleBg' }
};

/* the cellar beneath its square, from one of the houses to the mansion (generators/cellarGenerator.js): a castle's stone, all but black, and nobody left in it to fight */
BIOME_DEFINITIONS.PALUDIS_CELLAR_INTERIOR = {
    ...BIOME_DEFINITIONS.CASTLE_INTERIOR, id: 'PALUDIS_CELLAR_INTERIOR', name: 'Beneath the Square',
    ambientLight: { r: 2, g: 5, b: 7, a: 0.93 },
    music: { ...BIOME_DEFINITIONS.CASTLE_INTERIOR.music, day: 'catacombsBgm', night: 'catacombsBgm' },
    battles: { rate: 0, tables: null }
};

/* a house of the town that is searched for survivors (generators/quietHouseGenerator.js): a house's rooms, nearly dark, by a few cold candles, the forest's music outside */
BIOME_DEFINITIONS.PALUDIS_HOUSE_INTERIOR = {
    ...BIOME_DEFINITIONS.HOUSE_INTERIOR, id: 'PALUDIS_HOUSE_INTERIOR', name: 'A Quiet House',
    ambientLight: { r: 4, g: 9, b: 14, a: 0.8 },
    music: BIOME_DEFINITIONS.MARIONETTE_FOREST.music
};

/* the hooded man's tent there, by Vicus Paludis (paludis.js): a desert fort's canvas on the forest's mud, the forest's music outside */
BIOME_DEFINITIONS.TENT_INTERIOR_MARSH = {
    ...BIOME_DEFINITIONS.TENT_INTERIOR,
    id: 'TENT_INTERIOR_MARSH',
    defaultLootTable: BIOME_DEFINITIONS.MARIONETTE_FOREST.defaultLootTable,
    blobTileset: { ...BIOME_DEFINITIONS.TENT_INTERIOR.blobTileset, primaryFloor: 'tentInteriorMarshPrimaryFloor', secondaryFloor: 'tentInteriorMarshSecondaryFloor', secondaryOnLevel: 'tentInteriorMarshSecondaryOnLevel' },
    music: BIOME_DEFINITIONS.MARIONETTE_FOREST.music,
};

/* a bog in it (LandPlan.bogAt): the same land under still brown water (SeaRenderer, `look: 'bog'`), waded through at its edges, too deep in its middle */
BIOME_DEFINITIONS.MARIONETTE_BOG = {
    ...BIOME_DEFINITIONS.MARIONETTE_FOREST,
    id: 'MARIONETTE_BOG',
    blobTileset: { ...BIOME_DEFINITIONS.MARIONETTE_FOREST.blobTileset, groundTex: { primary: 'swampMatMud', secondary: 'swampMatMud' }, primaryFloor: 'swampSecondaryFloor', sea: { shallow: 'swampBogShallow', deep: 'swampBogDeep', look: 'bog' } },
    minimap: { ...BIOME_DEFINITIONS.MARIONETTE_FOREST.minimap, grass: '#4e3a2c', dirt: '#4a4a32', water: '#2c3324' },
    mapObjects: { _WALLS: [], [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.09, pool: ['SWAMP_REEDS_1', 'SWAMP_REEDS_2', 'SWAMP_REEDS_3'] }] },
};

/* The ocean (world/ocean.js): beaches, the shallows one wades through (its LAYER_1), the deep nobody crosses (LAYER_0), islands and sandbars. All its dry
   ground is beach sand; the water over it is drawn by SeaRenderer (`sea`), not from the tile sheets. An island's middle is the plains' or the desert's. */
BIOME_DEFINITIONS.OCEAN = {
    ...BIOME_DEFINITIONS.DESERT,
    id: 'OCEAN',
    name: 'The Milky Sea',
    blobTileset: {
        ...BIOME_DEFINITIONS.DESERT.blobTileset,
        groundTex: { primary: 'oceanMatSand', secondary: 'oceanMatSand', softEdge: 2 },
        primaryFloor: 'oceanPrimaryFloor', secondaryFloor: 'oceanPrimaryFloor',
        sea: { shallow: 'oceanShallowWaves', deep: 'oceanDeepWaves' },
    },
    minimap: { grass: '#d8c896', dirt: '#5fa9ad', water: '#2a5a80', rock: '#9a7648', stair: '#c4562e' },
    allowedWeather: ['rain', 'thunderstorm', 'fog'],
    music: BIOME_DEFINITIONS.PLAINS.music,
    battleBackgrounds: { day: 'oceanBattleDayBg', dusk: 'oceanBattleDuskBg', night: 'oceanBattleNightBg' },
    structures: { rate: 0, pools: [] },
    landmarks: null,
    mapObjects: {
        _ANYWHERE: OBELISKS,
        [CONFIG.TILE_TYPES.LAYER_2]: [
            { chance: 0.012, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
            { chance: 0.022, id: 'STICK' } /* driftwood, 1% */,
            { chance: 0.107, rangeStart: 0.1, pool: ['BOULDER_1', 'BOULDER_2'] },
            { chance: 0.2035, rangeStart: 0.2, id: 'SALT_DEPOSIT' } /* salt, left where pools have dried: 0.35% (the desert's 0.2%) */,
            { chance: 0.303, rangeStart: 0.3, id: 'BONE_PILE' },
        ],
        [CONFIG.TILE_TYPES.LAYER_1]: [{ chance: 0.004, pool: ['BOULDER_1', 'BOULDER_2'] }] /* rocks standing in the shallows */,
        _WALLS: [],
    },
    encounters: { rate: 0.0033, type: 'time_weighted', pools: [] } /* (the rate stays for the Shackling, as on the plains) */,
    battles: { rate: 0.008, tables: { day: 'ocean_battles_day', dusk: 'ocean_battles_day', night: 'ocean_battles_night', bloodMoon: 'ocean_battles_blood_moon' } },
};

/* The tops of the cliff levels (LAYER_3 and up) spawn exactly the map objects the ground level (LAYER_2) does, in every biome: the `_WALLS` category the
   world manager asks for on a plateau is the biome's LAYER_2 list. To give a biome different objects on its plateaus, write its own `_WALLS` list
   in its mapObjects and this loop leaves it alone. */
for (const def of Object.values(BIOME_DEFINITIONS)) {
    const mo = def.mapObjects;
    if (mo && mo._WALLS === undefined) mo._WALLS = mo[CONFIG.TILE_TYPES.LAYER_2] || [];
}

/* A river (world/rivers.js) is no land of its own: it belongs to whatever biome it runs through, with that land's name, music, weather and fights. What is about
   the water itself differs: banks of the land's bare earth instead of its grass or snow, the ocean's water in it, stones and driftwood, and nothing built.
   biomeFactory.getRiver(landId) is that biome where a river runs (`river: true`; its id is the land's). */
export function riverThrough(landId) {
    const land = BIOME_DEFINITIONS[landId], tiles = land.blobTileset, map = land.minimap || {};
    return {
        ...land,
        river: true,
        blobTileset: {
            ...tiles,
            groundTex: tiles.groundTex && { ...tiles.groundTex, primary: tiles.groundTex.secondary },
            primaryFloor: tiles.secondaryFloor,
            sea: BIOME_DEFINITIONS.OCEAN.blobTileset.sea,
        },
        minimap: { ...map, grass: map.dirt, dirt: '#5fa9ad', water: '#2a5a80' },
        structures: { rate: 0, pools: [] },
        landmarks: null,
        mapObjects: {
            _ANYWHERE: OBELISKS,
            [CONFIG.TILE_TYPES.LAYER_2]: [
                { chance: 0.03, pool: ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'] },
                { chance: 0.055, id: 'STICK' },
            ],
            [CONFIG.TILE_TYPES.LAYER_1]: [],
            _WALLS: [],
        },
    };
}
