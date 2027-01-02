export const gameState = {
    seed: null,
    mode: "overworld",
    difficulty: "normal",
    cheats: false,        // chosen when the game is created: may the developer console be used in this game (see engine/sceneManager.js)
    
    // Milestones the player has reached ('act2', ...). The current act comes from them: see story/actSystem.js and story/actDefinitions.js
    milestones: [],

    // what has been met and killed (story/bestiary.js): { entityId: { seen, kills } }
    bestiary: {},

    // how much of the true story this player has been told, a line for every Insight let in (abilities/forbiddenTruths.js THE_TRUTH)
    truths: 0,

    // <-- NEW: Quest Tracker
    quests: {
        active: {},       // Keyed by questId, stores current progress
        completed: [],    // Array of completed questIds
        trackedIds: []    // Array of questIds currently tracked on the HUD
    },
    
    player: {
        col: 0,
        row: 0,
        direction: 'down'
    },
    
    world: {
        currentBiomeId: null,
        isInterior: false,
        interiorType: null,
        time: 0,
        day: 1,
        changes: {},
        terrainOverrides: {},
        villageStairs: [],   // stairs cut by villages (terrainGenerator.addVillageStair)
        levelPaths: {},      // cells of village streets on a cliff level, drawn as dirt (visual only; see blobTerrainRenderer)
        discoveredChunks: [],
        waypoints: [],       // the banners the party has planted: { id, col, row, biome } (shared/world/waypoints.js)
        structureChunks: {}, // chunks ('cx,cy') whose village / graveyard has been generated, so a reload never builds them again (structureSpawner.js)
        castlesBuilt: {},    // the ruined castles ('rx,ry' of their region) whose objects have been written into the world (castleSites.js)
        warBanks: true,      // the banks at the crossings of the border river are kept free for the battlements there (world/borderWorks.js); false in a world begun before they were
        meadowBelt: true,    // the plains run between desert and snow (TerrainGenerator.meadowBelt); false in a world begun before they did
        guided: true,        // the land is places joined by routes (landPlan.js); false in a world begun before it was
        tallTerrain: true,   // cliffs two levels tall: bluffs over the caves and mesas with natural bridges (bluffs.js, bridgeSites.js); false in a world begun before them
        castleGatesOpened: {},   // the castles whose inner gate has been opened (WorldManager.openInnerGate; it is only shut when CASTLE_SITES.INNER_SHUT)
        currentWeather: null,
        biomeWeather: {},      // the weather each biome was left with (TimeSystem.syncBiomeWeather)
        weatherBiome: null     // the biome the current weather belongs to
    },
    
    party: {
        inventory: [],
        currency: 0,
        unlockedCraftingRecipes: [],
        temperOffers: {},   // recipe id -> the tempers offered for the next weapon made from it (items/tempering.js)
        covenantPurchases: {},   // insights bought of each covenant's face (story/covenants.js): { covenantId: { itemId: n } }
        members: []
    },
    
    encounter: {
        activeData: null,
        currentStageId: null,
        history: [],
        context: {
            col: null,
            row: null,
            objectId: null
        }
    },
    
    battle: {
        isActive: false,
        enemies: [],
        turnQueue: [],
        roundNumber: 1
    },
    
    ui: {
        selectedDecisionIndex: 0,
        isMenuOpen: false
    }
};

/**
 * Clears everything a world has written into gameState.world, for a New Game. The world is stored as changes on top of the seed (objects,
 * roads, stairs, level paths, keyed by cell), so anything left over from the last game in this session would be laid over the new world's terrain:
 * graves in its rivers, roads up its cliffs, plains trees in its deserts.
 */
export function resetWorldForNewGame() {
    const w = gameState.world;
    w.isInterior = false;
    w.interiorType = null;
    w.interiorId = null;
    w.interiorMapId = null;
    w.savedOverworld = null;
    w.interiorStack = [];   // interiors entered from inside another (the catacombs under a cave): what to climb back into (SceneManager)
    w.currentBiomeId = null;
    w.currentBiome = null;
    w.day = 1;
    w.changes = {};
    w.terrainOverrides = {};
    w.villageStairs = [];
    w.levelPaths = {};
    w.discoveredChunks = [];
    w.waypoints = [];
    w.mapMarkers = [];   // the player's own pins on the map (world/mapMarkers.js)
    w.strangerHome = null;   // a new world: the Hooded Stranger has not chosen his workshop yet
    w.strangerDesertHome = null;   // nor where he goes in act 2
    w.nikoliCampfire = null;       // and Nikolai has not made camp
    w.frozenTowns = null;          // nor the three towns he was dragged through (world/frozenTowns.js)
    w.nikolaiCamp = null;          // nor has the camp he left been picked (world/nikolaiCamp.js)
    w.jaegerCatacomb = null;       // nor has Jaeger found his catacombs
    w.strangerSnowHome = null;     // (old saves: the snowy house act 3 used before Mentoras's camp)
    w.amputatorGraveyard = null;   // nor has Senior Surgeon Osric sat down among the graves (the Amputators)
    w.amputatorQuarry = null;      // nor has Surgeon Garrick been found
    w.neighborHouse1 = null; w.neighborHouse2 = null;   // nor which houses the hooded man's other neighbours are in
    w.weepingWoman = null;         // nor where the madwoman weeps, near the beginning
    w.strangerGrave = null;        // nor where the Stranger buried his stone
    w.strangerGraveDecoys = null;  // nor the two other old graves marked with it
    w.strangerAltarCave = null;    // (old saves: the cave with the altar he used to send you to after the Arc Knight)
    w.paludis = null;              // nor has anyone come to Vicus Paludis (world/paludis.js)
    w.kagerouBones = null;         // nor has Kagerou sat down by his great bones in the desert
    w.headhunterCamp = null;       // nor has the headhunter made camp in the Marionette Forest (world/headhunter.js)
    w.codeyCave = null;            // nor the sand cave Codey's tracks lead to
    w.mentorasCamp = null;         // nor Mentoras's camp by a Panzerian outpost (act 3)
    w.outpostHatch = null;         // nor the hatch into the Panzerian halls in that outpost's yard (act III)
    w.structureChunks = {};
    w.castlesBuilt = {};
    w.meadowBelt = true;
    w.warBanks = true;
    w.tallTerrain = true;
    w.guided = true;
    w.castleGatesOpened = {};
    w.currentWeather = null;
    w.biomeWeather = {};
    w.weatherBiome = null;
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    gameState.bestiary = {};
    gameState.truths = 0;
    gameState.multiplayer = { guests: {} };   // a new world has had no visitors
    // the spot the last game ended on means nothing in the new world (0, 0 = "find a spawn point", see OverworldController.createPlayerEntity)
    gameState.player.col = 0;
    gameState.player.row = 0;
    gameState.player.direction = 'down';
}
