import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { MapObjectModel } from './mapObjectModel.js';
import { BIOME_ART, FLAT_ART } from './biomeArt.js';

/*
 * A definition names its own sheet (a key of ASSET_MANIFEST):
 *     OAK_TREE_1: { sheet: 'objOakTree1', spriteX..., width: 3, height: 3, ... }
 * or, when the art differs per biome, a map keyed by biome id:
 *     SMALL_ROCKS_1: { sheet: { default: 'objSmallRocks1', DESERT: 'objSmallRocks1Desert' }, ... }
 * The factory resolves that to a single loader key and hands it to the model as `sheet`.
 * A biome may have its own drawing of that sheet (biomeArt.js: the plains redrawn in one style and scale); the model then gets that key and
 * `art` set: it is drawn at its image's own size (a frame is the image's width / frames by its height, standing on the object's cells and
 * centred on them, so a tree may rise and spread past them) with the standard cast shadow (MapRenderer.drawCastShadow).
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
        let own = biome && sheet && BIOME_ART[biome.id]?.[sheet];
        // several drawings of it (a tree's three): each cell always gets the same one
        if (Array.isArray(own)) own = own[(((Math.imul(col, 73856093) ^ Math.imul(row, 19349663)) >>> 0) % own.length)];
        const model = new MapObjectModel(instanceId, col, row, definition, typeId, own || sheet);
        if (own) model.art = FLAT_ART.has(own) ? 'flat' : true;   // a flat thing (grass, pebbles) throws no shadow
        return model;
    }
}

export const mapObjectFactory = new MapObjectFactory();