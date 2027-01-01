export class MapObjectModel {
    constructor(id, col, row, definition, typeId = definition.id, sheet = null) {
        this.instanceId = id;
        this.id = typeId;
        this.type = typeId;
        this.col = col;
        this.row = row;

        // Visual/Rendering Properties
        this.w = definition.width || 1;
        this.h = definition.height || 1;
        this.spriteX = definition.spriteX || 0;
        this.spriteY = definition.spriteY || 0;
        this.frames = definition.frames || 1;
        if (definition.frame !== undefined) this.currentFrame = definition.frame;   // a fixed frame of a sheet of several (a castle tower's way of meeting its walls)
        if (definition.rootBand) this.rootBand = definition.rootBand;   // a tree's lowest art px, its roots: drawn under whoever walks beside it (MapRenderer.renderSortedPass)
        this.spriteDx = definition.spriteDx || 0;   // ... and this many further right (a fern's drawing is wider than the cell it grows on)
        this.spriteDy = definition.spriteDy || 0;   // drawn this many pixels lower than its cell's bottom edge (a castle tower's foot hangs into the row below)
        this.speed = definition.speed || 0.2;
        if (definition.offbeat) this.offbeat = true;   // two of them do not move in step (MapRenderer)
        this.sheet = sheet; // resolved loader key (string), never the per-biome map
        this.character = definition.character || null; // an NPC drawn from a character sheet's idle row: { sheet, facing } (see MapRenderer.drawCharacterObject)
        this.castleGate = definition.castleGate || null; // a castle's gatehouse ('outer' / 'inner'): shown closed (frame 1) while that gate is shut (WorldManager.castleGatesShut)
        this.shadow = definition.shadow || null;     // the shade it stands in: 'crown', 'pool' or 'strip' (MapRenderer.drawShades), or none
        this.connects = definition.connects || null; // objects of the same kind next to each other join up (the fence): the renderer picks the frame
        this.isAnchor = definition.isAnchor !== undefined ? definition.isAnchor : true;

        // Logical/Game Properties
        this.isSolid = definition.isSolid || false;
        this.isGround = definition.isGround || false;
        this.underlay = definition.underlay || false;   // a ground object that lies under the other ground objects (a rug under a chair: MapRenderer.renderTerrainPass)
        this.across = definition.across || false;       // a counter: who stands behind it is spoken to over it (OverworldController.getFacedObject)
        this.standsFor = definition.standsFor || null;  // part of a greater thing: whoever faces it faces that (Darius before the throne: the same)
        this.isStairs = definition.isStairs || false;
        this.allowedDirections = definition.allowedDirections || null;
        this.interaction = definition.interaction || null;
        this.wander = definition.wander || null;
        this.weather = definition.weather || null;   // there only in this weather ('SANDSTORM': the sand castle); otherwise WorldManager hides it (shown, solid, interacted with: none of it)   // it walks about its home cell (WorldManager.tickWanderers): { radius, stepMs, pauseChance, pauseMs, straight }

        /* Lighting (see LightingRenderer).
           light: this object gives off light: { hasLight, radius (tiles), maxAlpha (strength 0..1), color: '255, 120, 50', flickerAmp, flickerSpeed }.
           blocksLight: this object dims light that passes through it, on the tiles of its hitboxes (the same shape as its collision), or on its whole
                        w x h when it has no hitboxes. true = the default absorption (CONFIG.LIGHT_WALL_ABSORB), a number = that many tiles of light
                        swallowed per tile (a thin fence 1, a house 6). Leave it out for objects light passes through (trees, flowers, furniture). */
        this.light = definition.light || null;
        this.lights = definition.lights || null;   // several lights at points of the object: [{ ...a light, dx, dy }] (tiles from its top-left)
        this.blocksLight = definition.blocksLight || false;

        // --- HYBRID HITBOX RESOLUTION ---
        if (definition.hitboxes && Array.isArray(definition.hitboxes)) {
            this.hitboxes = definition.hitboxes;
        } else if (definition.hitbox) {
            this.hitboxes = [definition.hitbox];
        } else {
            this.hitboxes = [{ xOffset: 0, yOffset: 0, w: this.w, h: this.h }];
        }

        // Retain standard pointer for single-box lookup compatibility if needed elsewhere
        this.hitbox = this.hitboxes[0];
    }

    // Retained for legacy API consistency—returns bounds of primary/first hitbox block
    getCollisionBounds() {
        return {
            left: this.col + this.hitbox.xOffset,
            right: this.col + this.hitbox.xOffset + this.hitbox.w,
            top: this.row + this.hitbox.yOffset,
            bottom: this.row + this.hitbox.yOffset + this.hitbox.h
        };
    }

    collidesWith(col, row) {
        if (!this.isSolid) return false;
        // Evaluates collision check across all allocated shapes
        return this.hitboxes.some(hb => {
            const left = this.col + hb.xOffset;
            const right = left + hb.w;
            const top = this.row + hb.yOffset;
            const bottom = top + hb.h;
            return (col >= left && col < right && row >= top && row < bottom);
        });
    }
}