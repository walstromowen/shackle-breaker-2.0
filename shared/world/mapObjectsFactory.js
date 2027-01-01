import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { MapObjectModel } from './mapObjectModel.js';
import { TREE_ART } from './treeArt.js';

/*
 * A definition names its own sheet (a key of ASSET_MANIFEST):
 *     OAK_TREE_1: { sheet: 'objOakTree1', spriteX..., width: 3, height: 3, ... }
 * or, when the art differs per biome, a map keyed by biome id:
 *     SMALL_ROCKS_1: { sheet: { default: 'objSmallRocks1', DESERT: 'objSmallRocks1Desert' }, ... }
 * The factory resolves that to a single loader key and hands it to the model as `sheet`.
 */
class MapObjectFactory {
    resolveSheet(definition, biome) {
        if (definition.character) return definition.character.sheet || null; // an NPC: the character sheet itself
        const s = definition.sheet;
        if (!s) return null;
        if (typeof s === 'string') return s;
        return (biome && s[biome.id]) || s.default || null;
    }

    create(typeId, col, row, biome) {
        const definition = MAP_OBJECTS_DEFINITIONS[typeId];
        if (!definition) return null;
        const instanceId = `proc_${col}_${row}`;
        // typeId is passed in, so the shared definition object is never written to.
        const sheet = this.resolveSheet(definition, biome);
        // a tree drawn to the heroes' scale in this biome (treeArt.js): several drawings of it, each cell always the same one
        let art = sheet && biome && TREE_ART[biome.id] && TREE_ART[biome.id][sheet];
        if (Array.isArray(art)) art = art[(((Math.imul(col, 73856093) ^ Math.imul(row, 19349663)) >>> 0) % art.length)];
        const model = new MapObjectModel(instanceId, col, row, definition, typeId, art || sheet);
        if (art) model.art = true;
        if (biome && definition.heightIn && definition.heightIn[biome.id]) model.h = definition.heightIn[biome.id];   // (its drawing for this biome is taller)
        return model;
    }
}

export const mapObjectFactory = new MapObjectFactory();