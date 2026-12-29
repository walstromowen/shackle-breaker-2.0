import { BIOME_DEFINITIONS, riverThrough } from './biomeDefinitions.js';
import { BiomeModel } from './biomeModel.js';

class BiomeFactory {
    constructor() {
        this._biomeCache = new Map();
        this._rivers = new Map();   // a land's biome id -> that biome where a river runs through it
    }

    /** The biome a river's cell is of: the land's it runs through (same id, same name), as it is by the water (biomeDefinitions.js riverThrough). */
    getRiver(landId) {
        let b = this._rivers.get(landId);
        if (!b) this._rivers.set(landId, (b = new BiomeModel(riverThrough(landId))));
        return b;
    }

    /**
     * Retrieves or creates a BiomeModel by its ID.
     */
    getBiome(biomeId) {
        if (this._biomeCache.has(biomeId)) {
            return this._biomeCache.get(biomeId);
        }

        const definition = BIOME_DEFINITIONS[biomeId];
        if (!definition) {
            console.error(`[BiomeFactory] Biome definition '${biomeId}' not found. Falling back to PLAINS.`);
            return this.getBiome('PLAINS');
        }

        const biomeModel = new BiomeModel(definition);
        this._biomeCache.set(biomeId, biomeModel);

        return biomeModel;
    }

    /**
     * Picks the biome of a cell from one smooth noise field per biome: the highest field wins. Each biome therefore covers about a third of
     * the map as broad regions of its own. (Cutting a single field into low / middle / high would make the middle biome a thin band, a ring,
     * around the other two.) A small bonus lets the plains win close calls, since it is the biome the player starts in.
     */
    /* `belt`: where desert and snow would meet (their fields within BELT of each other) it is plains: a strip of milder land runs between the
       two, some thirty to eighty cells across, so sand never lies against snow. */
    determineBiome(snowyField, plainsField, desertField, belt = false) {
        const BELT = 0.06;
        if (belt && Math.abs(snowyField - desertField) < BELT) return this.getBiome('PLAINS');
        const PLAINS_BONUS = 0.04;
        const plains = plainsField + PLAINS_BONUS;
        if (snowyField > plains && snowyField > desertField) return this.getBiome('SNOWY_MOUNTAINS');
        if (desertField > plains) return this.getBiome('DESERT');
        return this.getBiome('PLAINS');
    }
}

// Export as a singleton for easy access
export const biomeFactory = new BiomeFactory();