import { CONFIG } from '../../../../shared/core/constants.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { BlobTerrainRenderer } from './blobTerrainRenderer.js';
import { BridgeRenderer } from './bridgeRenderer.js';
import { fenceFrame } from '../../../../shared/world/fenceConnections.js';
import { PartyFollowers } from './partyFollowers.js';
import { groundLightning } from './groundLightning.js';
import { drawHeadLabel } from '../../ui/headLabel.js';
import { events } from '../../../../shared/core/eventBus.js';
import { DEATH } from '../../../../shared/story/staging/staging.js';

/* A change of weather has no flash: the old weather fades out and the new one fades in (WeatherRenderer). Only lightning flashes. */
/* Lightning (WeatherRenderer.updateLightning): no bolt is seen, only its light: a fast white flash and a quick flicker after it, all over in a third of a
   second; and for about a second the dark itself is lifted off the land (lightningLight, LightingRenderer.flash), so that all of it is seen, however black the
   night. The nearer the strike, the brighter. */
const LIGHTNING_FLASH = [[0, 0.05, 0.4], [0.08, 0.04, 0.26], [0.14, 0.16, 0.1]];
const LIGHTNING_LIFT = { PEAK: 0.95, HOLD: 0.3, FADE: 0.8, DIP: [0.05, 0.1, 0.45] };   // (DIP: from, to (seconds), how much is left of it between the two flashes)
let lightning = null;
events.on('LIGHTNING_STRIKE', ({ distance = 0.5 } = {}) => {
    lightning = { at: performance.now(), strength: 1 - distance * 0.7 };
});
export function lightningAlpha(seconds, strength) {
    let a = 0;
    for (const [start, len, peak] of LIGHTNING_FLASH) {
        const t = seconds - start;
        if (t >= 0 && t < len) a = Math.max(a, peak * strength * (1 - t / len));
    }
    return a;
}
/** how much of the night a strike takes away, `seconds` after it: 0 (none) .. PEAK */
export function lightningLight(seconds, strength) {
    const L = LIGHTNING_LIFT;
    if (!(seconds >= 0) || seconds >= L.HOLD + L.FADE) return 0;
    const left = seconds < L.HOLD ? 1 : 1 - (seconds - L.HOLD) / L.FADE;
    return Math.min(1, 0.35 + strength * 0.75) * L.PEAK * left * left * (seconds >= L.DIP[0] && seconds < L.DIP[1] ? L.DIP[2] : 1);
}
// the shade things stand in (MapRenderer.drawShades): its colour, and how much of the ground it covers
const SHADE = { INK: [10, 12, 18], ALPHA: 0.42 };

export class MapRenderer {
    constructor(canvas, loader, config) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.loader = loader;
        this.config = config || CONFIG;
        this.ctx.imageSmoothingEnabled = false;
        this.baseWidth = 800;
        this.resScale = this.canvas.width / this.baseWidth;
        this.renderList = [];
        this._cachedBounds = {};
        this.blobTerrain = new BlobTerrainRenderer(this.loader, this.config);
        this.bridges = new BridgeRenderer(this.blobTerrain);
        /* Character sheet layout: 8 frames across, 12 rows down in three sets of four (idle rows 0-3, walk rows 4-7, run rows 8-11); inside a set the rows
           are South, East, North, West. CONFIG.CHARACTER_ANIM can override any of it. The controller only says WHICH animation plays (entity.animState) and
           how far through it the entity is (entity.animPhase while walking / running, entity.idleTimer while idle); the frame is worked out here. */
        const ca = this.config.CHARACTER_ANIM || {};
        this.charAnim = {
            frames: 8,
            directionOrder: ['DOWN', 'RIGHT', 'UP', 'LEFT'], // South, East, North, West
            idleFps: 6,
            ...ca,
            firstRow: { idle: 0, walk: 4, run: 8, ...(ca.firstRow || {}) },
        };
    }
    /* ==========================================  1. MAIN RENDER PIPELINE  ========================================== */
    renderMap(
        worldManager,
        camera,
        entities = [],
        interpolationFactor = 1,
        totalTime = 0,
        lightingRenderer = null,
        ambientData = null,
        weatherRenderer = null,
    ) {
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        const { GAME_SCALE, TILE_SIZE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const centerOffsetX = this.canvas.width / 2 / scale - TILE_SIZE / 2;
        const centerOffsetY = this.canvas.height / 2 / scale - TILE_SIZE / 2;
        const interpCamX = camera.prevX !== undefined ? camera.prevX + (camera.x - camera.prevX) * interpolationFactor : camera.x;
        const interpCamY = camera.prevY !== undefined ? camera.prevY + (camera.y - camera.prevY) * interpolationFactor : camera.y;
        const renderCamera = this.seen = { x: interpCamX - centerOffsetX, y: interpCamY - centerOffsetY };
        /* A biome with `ambientLight` (a cave) is dark whatever the clock says: blended into the day / night colour before the lighting pass. */
        ambientData = this.naturalAmbient(worldManager, interpCamX, interpCamY, ambientData, totalTime);
        /* Who is on the map: the party's first three members who are on their feet. The first is the player, the next two follow (PartyFollowers). */
        this.lineup = PartyFollowers.lineup(gameState.party && gameState.party.members, (key) => !!this.loader.get(key));
        const bounds = this.updateViewBounds(renderCamera);
        /* Pass 1: Flat Terrain & Ground Objects */
        this.renderTerrainPass(worldManager, renderCamera, bounds, totalTime);
        const bolts = !gameState.world.isInterior;   // (the Glass Glacier: groundLightning.js)
        if (bolts) groundLightning.drawGround(this.ctx, renderCamera.x, renderCamera.y, scale, TILE_SIZE);
        /* Pass 2: Vertical/Sorted Elements (Entities, Trees, Walls) */
        this.renderSortedPass(worldManager, renderCamera, bounds, entities, totalTime, interpolationFactor);
        /* ==========================================  Pass 2.5: WEATHER (Rendered before lighting so it gets tinted!)  ========================================== */
        if (weatherRenderer) {
            weatherRenderer.render(this.ctx, renderCamera, totalTime);
        }
        /* ==========================================  Pass 3: LIGHTING  ========================================== */
        if (lightingRenderer && ambientData) {
            const lightObjects = worldManager.getLightObjects(camera, this.canvas.width, this.canvas.height).concat(bolts ? groundLightning.lights() : []);
            lightingRenderer.flash = bolts ? this.lightningLight() : 0;
            lightingRenderer.render(this.ctx, ambientData, renderCamera, entities, lightObjects, worldManager, interpolationFactor);
        }
        /* Pass 4: lightning */
        if (bolts) groundLightning.drawBolts(this.ctx, renderCamera.x, renderCamera.y, scale, TILE_SIZE);
        if (lightning && !gameState.world.isInterior) this.drawLightning();
        /* Pass 5: the labels over heads */
        this.drawHeadLabels();
    }
    /** the light of the last strike on the land now (0: none) */
    lightningLight() { return lightning ? lightningLight((performance.now() - lightning.at) / 1000, lightning.strength) : 0; }
    drawLightning() {
        if (!lightning) return;
        const t = (performance.now() - lightning.at) / 1000;
        const a = lightningAlpha(t, lightning.strength);
        if (a <= 0 && t > 1.5) { lightning = null; return; }
        if (a <= 0) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(215, 225, 255, ${a.toFixed(3)})`;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.restore();
    }
    /* Natural darkness. The biome under the camera may carry `ambientLight: { r, g, b, a }` (biomeDefinitions.js). The result is the darker of that and the
       day / night colour (alpha = the larger of the two, colour = the two weighted by their alphas), so a cave is as dark as night by day and no darker than the
       night outside by night. The strength fades in and out over FADE seconds (walking from one biome into a darker one, or a new map); a new world manager
       starts at full strength at once. `ambientData` may be null (full day): the result is then the natural darkness alone, or null if there is none. */
    naturalAmbient(worldManager, camX, camY, ambientData, totalTime) {
        const FADE = 0.6;
        const T = this.config.TILE_SIZE;
        const biome = worldManager && worldManager.getBiomeAt ? worldManager.getBiomeAt(Math.floor((camX + T / 2) / T), Math.floor((camY + T / 2) / T)) : null;
        const want = biome && biome.ambientLight ? biome.ambientLight : null;
        let st = this._natural;
        if (!st || st.wm !== worldManager) {
            st = this._natural = { wm: worldManager, t: totalTime, r: want ? want.r : 0, g: want ? want.g : 0, b: want ? want.b : 0, a: want ? want.a : 0 };
        }
        const dt = Math.max(0, Math.min(0.25, totalTime - st.t));
        st.t = totalTime;
        const k = Math.min(1, dt / FADE);
        if (want) {                                        // colour follows the biome; strength moves towards it
            st.r += (want.r - st.r) * k; st.g += (want.g - st.g) * k; st.b += (want.b - st.b) * k;
            st.a += (want.a - st.a) * k;
        } else {                                           // no darkness here: fade out, keeping the last colour so it does not shift while fading
            st.a = Math.max(0, st.a - k * Math.max(st.a, 0.5));
        }
        if (st.a < 0.002) return ambientData;
        if (!ambientData || !(ambientData.a > 0)) return { r: st.r, g: st.g, b: st.b, a: st.a };
        const w = Math.min(1, st.a / ambientData.a);       // the darker one gives the colour; below that the two mix
        return {
            r: ambientData.r + (st.r - ambientData.r) * w,
            g: ambientData.g + (st.g - ambientData.g) * w,
            b: ambientData.b + (st.b - ambientData.b) * w,
            a: Math.max(st.a, ambientData.a),
        };
    }
    /* ==========================================  2. PASS: TERRAIN (Unsorted / Flat)  ========================================== */
    renderTerrainPass(worldManager, camera, bounds, totalTime) {
        const { TILE_SIZE, GAME_SCALE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const camX = camera.x;
        const camY = camera.y;
        /* Ground, water, cliff levels and their faces are drawn from the biome's generated tilesets (see blobTerrainRenderer.js). */
        this.blobTerrain.render(this.ctx, worldManager, bounds, camX, camY, scale, totalTime);
        this._passes = this.bridges.visible(worldManager, bounds);   // natural bridges
        this.bridges.drawOpenings(this.ctx, worldManager, this._passes, camX, camY, scale);
        /* Ground objects (flowers, grass tufts, stairs, stools and chairs...) go on top of the terrain; rugs and doormats (underlay) first, so a rug
           never covers the chair standing on it, whichever cell either is anchored on. */
        const groundObjectsQueue = [];
        for (let row = bounds.startRow; row < bounds.endRow; row++) {
            for (let col = bounds.startCol; col < bounds.endCol; col++) {
                const tileData = worldManager.getTileData(col, row);
                const ground = tileData.object && (tileData.object.isGround ? tileData.object : tileData.object._over);   // (`_over`: the rug a body lies on, mapScene.js)
                if (ground) {
                    const dx = Math.floor((col * TILE_SIZE - camX) * scale);
                    const dy = Math.floor((row * TILE_SIZE - camY) * scale);
                    groundObjectsQueue.push({ obj: ground, dx: dx, dy: dy, sheetId: tileData.objectSheetId });
                }
            }
        }
        for (const under of [true, false]) {
            // what stands on the ground (a flower, a stool, a loose rock) has its own small pool of shade, over the rugs
            if (!under) for (const item of groundObjectsQueue) if (item.obj.shadow) this.drawShade(this.ctx, item.obj, item.dx, item.dy, SHADE.ALPHA);
            for (let i = 0; i < groundObjectsQueue.length; i++) {
                const item = groundObjectsQueue[i];
                if (!!item.obj.underlay === under) this.drawObject(item.obj, item.dx, item.dy, totalTime, item.sheetId);
            }
        }
    }
    /* ==========================================  3. PASS: SORTED (Vertical Elements)  ========================================== */
    renderSortedPass(worldManager, camera, bounds, entities, totalTime, interpolationFactor) {
        let renderIdx = 0;
        const { TILE_SIZE, GAME_SCALE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const camX = camera.x;
        const camY = camera.y;
        const objects = worldManager.getActiveObjects ? worldManager.getActiveObjects() : [];
        const roots = this._roots || (this._roots = []);
        roots.length = 0;
        const shades = this._shades || (this._shades = []);
        shades.length = 0;
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (obj.isGround || !obj.isAnchor || obj._staged) continue;   // (_staged: acted by the encounter that is on, screens/encounter/mapScene.js)
            // a big object (a castle's keep, a tower) is drawn while any of it is in view, not only its cell
            if (this.isInBounds(obj.col, obj.row, bounds) || ((obj.w > 3 || obj.h > 6) && obj.col + obj.w > bounds.objStartCol && obj.col <= bounds.objEndCol && obj.row >= bounds.objStartRow && obj.row - obj.h < bounds.objEndRow)) {
                const tileData = worldManager.getTileData(obj.col, obj.row);
                if (obj.connects) obj.currentFrame = this.connectedFrame(obj, worldManager);
                if (obj.castleGate) obj.currentFrame = worldManager.castleGatesShut && worldManager.castleGatesShut(obj.castleGate, obj.col, obj.row) ? 1 : 0;   // its portcullis down while that gate is shut
                const visualBottomOffset = 1;
                if (!this.renderList[renderIdx]) this.renderList[renderIdx] = {};
                const item = this.renderList[renderIdx++];
                item.y = (obj.row + visualBottomOffset) * TILE_SIZE * scale + 0.1;
                item.type = 'OBJECT';
                item.data = obj;
                item.x = Math.floor((obj.col * TILE_SIZE - camX) * scale);
                item.dy = Math.floor((obj.row * TILE_SIZE - camY) * scale);
                item.objectSheetId = tileData.objectSheetId;
                item.part = obj.art && obj.rootBand ? 'top' : undefined;   // (its roots drawn before the sorted pass: below)
                if (item.part) roots.push(item);
                if (obj.shadow) shades.push(item);
            }
        }
        this.drawShades(shades);   // under everything this pass draws
        // a tree's spreading roots (obj.rootBand: its lowest art px, lying flat on the ground) go under whoever walks beside it: drawn now,
        // over the shadows and before anything sorted; the rest of the tree is sorted as usual
        for (let i = 0; i < roots.length; i++) this.drawObject(roots[i].data, roots[i].x, roots[i].dy, totalTime, roots[i].objectSheetId, 'roots');
        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];
            const renderY = entity.prevY !== undefined ? entity.prevY + (entity.y - entity.prevY) * interpolationFactor : entity.y;
            let entityHitboxBottom = 1;
            if (entity.hitbox) {
                const yOff = entity.hitbox.yOffset !== undefined ? entity.hitbox.yOffset : entity.hitbox.y || 0;
                entityHitboxBottom = yOff + (entity.hitbox.h || 1);
            }
            if (!this.renderList[renderIdx]) this.renderList[renderIdx] = {};
            const item = this.renderList[renderIdx++];
            item.y = (renderY + entityHitboxBottom * TILE_SIZE) * scale;
            if (entity.entering) item.y += TILE_SIZE * scale;   // going in at a door: over its picture, but only where it is open (drawEntity)
            item.type = 'ENTITY';
            item.data = entity;
            // beneath a natural bridge: before its deck, in their own order
            const pass = this.bridges.passOf(worldManager, entity);
            if (pass) item.y = (pass.top ?? pass.r0) * TILE_SIZE * scale - 1 + (renderY / TILE_SIZE - pass.r0) * 0.005;
        }
        for (const pass of this._passes || []) {
            if (!this.renderList[renderIdx]) this.renderList[renderIdx] = {};
            const item = this.renderList[renderIdx++];
            item.y = (pass.top ?? pass.r0) * TILE_SIZE * scale - 0.5;
            item.type = 'DECK';
            item.data = pass;
        }
        // a castle's battlements (BlobTerrainRenderer.frontPieces): sorted by the bottom of their cell, just after whatever stands in that row,
        // so they hide the legs of whoever walks the wall behind them and are hidden by whoever stands south of the wall
        this._fronts = this.blobTerrain.frontPieces(worldManager, bounds, this._fronts ? (this._fronts.length = 0, this._fronts) : []);
        for (let i = 0; i < this._fronts.length; i++) {
            const piece = this._fronts[i];
            if (!this.renderList[renderIdx]) this.renderList[renderIdx] = {};
            const item = this.renderList[renderIdx++];
            item.y = (piece.r + 1) * TILE_SIZE * scale + 0.2;
            item.type = 'FRONT';
            item.data = piece;
        }
        this.renderList.length = renderIdx;
        this.renderList.sort((a, b) => a.y - b.y);
        for (let i = 0; i < renderIdx; i++) {
            const item = this.renderList[i];
            if (item.type === 'OBJECT') {
                this.drawObject(item.data, item.x, item.dy, totalTime, item.objectSheetId, item.part);
            } else if (item.type === 'ENTITY') {
                const { alpha } = item.data, whole = this.ctx.globalAlpha;   // (hidden: half seen, OverworldController.hiddenFor)
                if (alpha !== undefined) this.ctx.globalAlpha = whole * alpha;
                this.drawEntity(item.data, camera, interpolationFactor, totalTime);
                this.ctx.globalAlpha = whole;
            } else if (item.type === 'DECK') {
                this.bridges.drawDeck(this.ctx, worldManager, item.data, entities.find((e) => e.isPlayer), camX, camY, scale);
            } else if (item.type === 'FRONT') {
                this.blobTerrain.drawFront(this.ctx, item.data, camX, camY, scale);
            }
        }
    }
    /* The frame for an object that joins up with its neighbours (the wooden fence): one post, with rails towards every neighbouring fence. */
    connectedFrame(obj, worldManager) {
        if (!this._joinsWith) this._joinsWith = (c, r) => { const o = this._joinWorld.getObject(c, r); return !!o && o.connects === this._joinKind; };
        this._joinWorld = worldManager; // read by _joinsWith: one function for every fence piece, so nothing is allocated per frame
        this._joinKind = obj.connects;
        return fenceFrame(obj.col, obj.row, this._joinsWith);
    }
    /* ==========================================  4. DRAWING PRIMITIVES  ========================================== */
    /* `part`: 'roots' only the object's lowest obj.rootBand art px, 'top' all but them (a tree whose roots lie under the walkers: renderSortedPass);
       otherwise the whole of it */
    drawObject(obj, dx, dy, totalTime = 0, sheetId = undefined, part = undefined) {
        const imageSource = obj.sheet ? this.loader.get(obj.sheet) : null;
        if (!imageSource) return;
        if (obj.character) return this.drawCharacterObject(obj, imageSource, dx, dy, totalTime);
        const { OBJECT_SIZE, GAME_SCALE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const { fw, fh, ox } = this._frameOf(obj, imageSource);
        const dW = Math.ceil(fw * scale);
        const dH = Math.ceil(fh * scale);
        dx = Math.floor(dx + ox * scale);
        const drawY = Math.floor(dy - (fh - OBJECT_SIZE) * scale + (obj.spriteDy || 0) * scale);

        let frameOffset = 0;
        if (obj.frames > 1) {
            if (obj.currentFrame !== undefined) {
                frameOffset = obj.currentFrame;
            } else if (obj.interaction?.type === 'WARP') {
                frameOffset = 0;
            } else {
                const speed = obj.speed || 0.2;
                frameOffset = ((totalTime / speed + (obj.offbeat ? ((obj.col * 7 + obj.row * 13) % obj.frames + obj.frames) % obj.frames : 0)) | 0) % obj.frames;
            }
        }
        // frames sit side by side in the object's own image, one object width apart
        const sx = frameOffset * fw;

        const prevAlpha = this.ctx.globalAlpha;
        if (obj.alpha !== undefined) {
            this.ctx.globalAlpha = Math.max(0, Math.min(1, obj.alpha));
        }
        if (obj._veil < 1) this.ctx.globalAlpha *= obj._veil;   // (an encounter acted out behind it: encounter/mapScene.js)
        if (part === 'roots' || part === 'top') {
            const band = Math.min(fh, obj.rootBand), split = drawY + Math.round((fh - band) * scale);
            if (part === 'roots') {
                this.ctx.drawImage(imageSource, sx, fh - band, fw, band, dx, split, dW, drawY + dH - split);
                this.ctx.globalAlpha = prevAlpha;
                return;
            }
            this.ctx.drawImage(imageSource, sx, 0, fw, fh - band, dx, drawY, dW, split - drawY);
        } else {
            this.ctx.drawImage(imageSource, sx, 0, fw, fh, dx, drawY, dW, dH);
        }
        // what was drawn, and where on screen, for the outline of what the player faces (OverworldUIRenderer.drawInteractionBrackets, focusOutline.js)
        obj._drawn = { image: imageSource, sx: 0, sy: 0, fw, fh, frames: Math.max(1, obj.frames || 1), x: dx, y: drawY, kx: dW / fw, ky: dH / fh };
        obj._screenRect = this.screenRectOf(this.opaqueBounds(imageSource, fw, fh, Math.max(1, obj.frames || 1), 1), dx, drawY, dW / fw, dH / fh, dW, dH);
        this.ctx.globalAlpha = prevAlpha;
    }
    /* The frame of an object's image: the definition's w x h cells, or, for a drawing to the heroes' scale (obj.art, treeArt.js), the image's
       own size (its width / frames by its height), standing on the bottom of the object's cells and centred across them (ox: how far its left
       edge is from theirs, in art pixels). */
    _frameOf(obj, image) {
        const S = this.config.OBJECT_SIZE, w = (obj.w || 1) * S;
        if (!obj.art) return { fw: w, fh: (obj.h || 1) * S, ox: obj.spriteDx || 0 };
        const fw = Math.floor((image.naturalWidth || image.width) / Math.max(1, obj.frames || 1));
        return { fw, fh: image.naturalHeight || image.height, ox: Math.round((w - fw) / 2) };
    }
    /* SHADES: what stands on the ground stands in a pool of shade (definition `shadow`, mapObjectDefinitions.js), one flat see-through tone with a clean edge,
       that reaches a little down and to the right of it (the light comes from the upper left):
         'crown'  a tree in leaf: the pool under its boughs, as wide as they are, its edge leafy
         'pool'   anything else: round its foot (the part of it that comes down to the ground), an oval for a barrel or a boulder, squarer
                  for a wide straight foot, so a house stands in a strip of shade with rounded corners
         'strip'  a piece of a run (a fence, a palisade): a straight strip, so that the pieces beside it carry it on
       The shades of all that stands are drawn as one shape and laid down once, so where two meet they join, and never darken each other. */
    drawShades(items) {
        const ctx = this.ctx, W = ctx.canvas && ctx.canvas.width, H = ctx.canvas && ctx.canvas.height;
        if (!items.length || !W) return;
        let cv = this._shadeLayer;
        if (!cv) { cv = this._shadeLayer = document.createElement('canvas'); }
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        const g = cv.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        const m = ctx.getTransform();
        g.setTransform(m);
        g.imageSmoothingEnabled = false;
        for (const item of items) this.drawShade(g, item.data, item.x, item.dy, 1);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha *= SHADE.ALPHA;
        ctx.drawImage(cv, 0, 0);
        ctx.restore();
    }
    drawShade(ctx, obj, dx, dy, alpha) {
        const image = obj.sheet ? this.loader.get(obj.sheet) : null;
        if (!image || obj.character) return;
        const scale = this.config.GAME_SCALE * this.resScale, S = this.config.OBJECT_SIZE;
        const { fw, fh, ox } = this._frameOf(obj, image);
        const sh = this._shadeOf(image, obj.frames > 1 && obj.currentFrame !== undefined ? obj.currentFrame : 0, fw, fh, obj.shadow);
        if (!sh) return;
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * alpha * (obj.alpha !== undefined ? Math.max(0, Math.min(1, obj.alpha)) : 1);
        ctx.drawImage(sh.cv, Math.floor(dx + (ox + sh.x) * scale), Math.floor(dy - (fh - S) * scale + ((obj.spriteDy || 0) + sh.y) * scale), Math.ceil(sh.cv.width * scale), Math.ceil(sh.cv.height * scale));
        ctx.globalAlpha = prev;
    }
    /* the shade of frame `frame` of an image: { cv, x, y } (its canvas, and where its corner is from the frame's, in art pixels), or null (cached) */
    _shadeOf(image, frame, fw, fh, kind) {
        if (!this._shadeCache) this._shadeCache = new WeakMap();
        let per = this._shadeCache.get(image);
        if (!per) { per = new Map(); this._shadeCache.set(image, per); }
        const key = `${frame}:${fw}x${fh}:${kind}`;
        if (per.has(key)) return per.get(key);
        let out = null;
        const px = this._pixelsOf(image);
        if (px) {
            // (only what is solid counts: some drawings have a faint shadow of their own at the foot)
            const x0 = frame * fw, h = Math.min(fh, px.h), A = (x, y) => x0 + x < px.w && px.data[(y * px.w + x0 + x) * 4 + 3] > 150;
            let top = -1, foot = -1, l = fw, r = -1;
            for (let y = 0; y < h; y++) for (let x = 0; x < fw; x++) if (A(x, y)) { if (top < 0) top = y; foot = y; break; }
            if (foot >= 0) {
                const tall = foot - top + 1, from = kind === 'crown' ? top : foot - Math.max(3, Math.min(14, Math.round(tall * 0.3)));
                let tl = fw, tr = -1;   // (a tree's trunk: its shade lies about that)
                for (let y = Math.max(0, from); y <= foot; y++) for (let x = 0; x < fw; x++) if (A(x, y)) { if (x < l) l = x; if (x > r) r = x; if (y > foot - 4) { if (x < tl) tl = x; if (x > tr) tr = x; } }
                const w = r - l + 1;
                let rx, ry, mx, my, inside;
                if (kind === 'strip') {
                    // to the edge of its cell where the piece itself reaches it, else rounded off a little past its last post
                    const a = l <= 1 ? -1 : l - 1, b = r >= fw - 2 ? fw : r + 3;
                    rx = (b - a + 1) / 2; mx = (a + b) / 2; my = foot + 0.5; ry = 4;
                    if (foot === h - 1 && w <= 14) {   // a run going on toward the viewer: along its lee side
                        rx = (w + 3) / 2; mx = l + rx - 0.5; ry = (h - top) / 2; my = (h + top - 1) / 2;
                        inside = (u, v) => Math.abs(u) <= 1 && Math.abs(v) <= 1;
                    } else inside = (u, v) => Math.abs(v) <= 1 && (Math.abs(u) < 1 - 1.5 / rx || Math.abs(v) < 0.6 || (u < 0 ? l <= 1 : r >= fw - 2));
                } else if (kind === 'crown') {
                    rx = w * 0.5; ry = rx * 0.4; mx = (tl + tr) / 2 + rx * 0.14; my = foot + ry * 0.12;
                    inside = (u, v) => { const a = Math.atan2(v, u); return Math.hypot(u, v) < 0.93 + 0.05 * Math.sin(a * 7 + 1) + 0.04 * Math.sin(a * 17 + rx); };
                } else {
                    rx = w / 2 + Math.min(3, 1 + w * 0.05); ry = Math.max(2, Math.min(13, rx * 0.42, tall * 0.55 + 1));
                    mx = (l + r) / 2 + Math.min(4, 0.5 + rx * 0.1); my = foot - ry * 0.3;
                    // squarer the wider it is, if its foot is a wall's: straight along the ground (not legs, steps or bones)
                    let on = 0;
                    for (let x = l; x <= r; x++) if (A(x, foot) || A(x, foot - 1) || A(x, foot - 2) || A(x, foot - 3)) on++;
                    const n = 2 + 4 * Math.max(0, Math.min(1, (w - 34) / 40)) * Math.max(0, Math.min(1, (on / w - 0.6) / 0.2));
                    inside = (u, v) => Math.pow(Math.abs(u), n) + Math.pow(Math.abs(v), n) < 1;
                }
                const X = Math.floor(mx - rx * 1.05) - 1, Y = Math.floor(my - ry * 1.05) - 1, W = Math.ceil(mx + rx * 1.05) + 2 - X, H = Math.ceil(my + ry * 1.05) + 2 - Y;
                const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
                const cx = cv.getContext('2d'), img = cx.createImageData(W, H), d = img.data;
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside((X + x - mx) / rx, (Y + y - my) / ry)) {
                    const o = (y * W + x) * 4; d[o] = SHADE.INK[0]; d[o + 1] = SHADE.INK[1]; d[o + 2] = SHADE.INK[2]; d[o + 3] = 255;
                }
                cx.putImageData(img, 0, 0);
                out = { cv, x: X, y: Y };
            }
        }
        per.set(key, out);
        return out;
    }
    /* A map object that is a person or an animal (an NPC standing in the world): it is drawn straight from a character sheet, with one of that sheet's
       idle rows, the same way drawEntity draws the party leader. definition.character = { entity, sheet, facing, row } (see npcBody in mapObjectDefinitions.js), facing being South / East / North / West
       as 'DOWN' / 'RIGHT' / 'UP' / 'LEFT' (default 'DOWN'). The frame is centred on the tile and stands on the bottom edge of it, so the sheet's shadow
       sits exactly where the shadow of every other character sits. */
    drawCharacterObject(obj, sprite, dx, dy, totalTime = 0) {
        const lain = obj.character.lying && this.loader.get(`${obj.sheet}Death`);
        const { TILE_SIZE, GAME_SCALE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const fr = obj.character.frame || this.config.CHARACTER_FRAME || {};
        const FW = fr.w || TILE_SIZE, FH = fr.h || TILE_SIZE;
        const shiftX = fr.shiftX || 0;
        let feetPad = fr.feetPad;
        if (typeof feetPad !== 'number') feetPad = this.characterFeetPad(sprite, FH) ?? 0;
        const A = this.charAnim;
        // a wanderer faces the way it last walked (obj._facing); otherwise the row the definition names, else by its facing
        const dirIndex = obj._facing ? Math.max(0, A.directionOrder.indexOf(obj._facing))
            : Number.isInteger(obj.character.row) ? obj.character.row : Math.max(0, A.directionOrder.indexOf(obj.character.facing || 'DOWN'));
        const phase = Math.abs((obj.col || 0) * 7 + (obj.row || 0) * 13) % A.frames; // two of them side by side do not breathe in step
        // a wandering NPC stepping to its cell (obj._glide, WorldManager.tickWanderers): drawn sliding from the cell it left, on its walk rows
        let glideT = 1;
        if (obj._glide) {
            glideT = Math.min(1, (performance.now() - obj._glide.start) / obj._glide.dur);
            if (glideT >= 1) obj._glide = null;
            else {
                const tile = TILE_SIZE * scale;
                dx += Math.round((obj._glide.fromCol - obj.col) * tile * (1 - glideT));
                dy += Math.round((obj._glide.fromRow - obj.row) * tile * (1 - glideT));
            }
        }
        // one of two who fight each other for ever (borderWorks.js): he throws himself at the other, they take it in turns
        const beat = obj.character.spar ? (totalTime / 1.5 + (obj.character.facing === 'LEFT' ? 0.5 : 0) + (obj.row || 0) * 0.37) % 1 : 1, lunging = beat < 0.34;
        if (lunging) dx += Math.round(Math.sin(beat / 0.34 * Math.PI) * 9 * scale) * (obj.character.facing === 'LEFT' ? -1 : 1);
        else if (beat > 0.55 && beat < 0.68) dx += Math.round(3 * scale) * (obj.character.facing === 'LEFT' ? 1 : -1);   // (and is struck)
        const walking = glideT < 1 || lunging;
        if (lain) sprite = lain;   // it lies there, on its side: how its fall ends (the last frame of its death sheet, tools/art/deaths.py)
        if (walking) obj._stoodAt = totalTime;
        const idle = obj.character.idle;   // (the order its standing pictures come in, from the moment it stops: the deer)
        const frame = lain ? DEATH.frames - 1 : walking ? Math.floor(totalTime * (A.walkFps || A.idleFps * 2)) % A.frames
            : idle ? idle[(Math.floor((totalTime - (obj._stoodAt || 0)) * A.idleFps) + (obj._stoodAt === undefined ? phase * 7 : 0)) % idle.length]
            : (Math.floor(totalTime * A.idleFps) + phase) % A.frames;
        const sx = frame * FW;
        const sy = ((lain ? 0 : walking ? A.firstRow.walk : A.firstRow.idle) + dirIndex) * FH;
        const offX = Math.floor(((FW - TILE_SIZE) / 2 - shiftX) * scale);
        const dW = Math.ceil(FW * scale), dH = Math.ceil(FH * scale);
        const tileBottom = dy + Math.ceil(TILE_SIZE * scale);
        const prevAlpha = this.ctx.globalAlpha;
        if (obj.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, obj.alpha));
        this.ctx.drawImage(sprite, sx, sy, FW, FH, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW, dH);
        if (obj.alpha !== undefined) this.ctx.globalAlpha = prevAlpha;
        obj._drawn = { image: sprite, sx, sy, fw: FW, fh: FH, x: dx - offX, y: tileBottom - dH + Math.floor(feetPad * dH / FH), kx: dW / FW, ky: dH / FH };
        const box = lain ? this.opaqueBounds(sprite, FW, FH, 1, 1, frame, dirIndex) : this.characterBounds(sprite, FW, FH);
        obj._screenRect = this.screenRectOf(box, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW / FW, dH / FH, dW, dH);
        // over its head: whom another player is fighting or talking to (OverworldController.markClaimedObjects), or the "!" of a patrol that has seen the player (OverworldController.startApproach)
        const status = obj._busyNote ? obj._busyStatus || 'busy' : obj._alert ? 'alert' : null;
        if (status) this.addHeadLabel({ status, text: obj._busyNote || '' }, dx + Math.floor(TILE_SIZE * scale / 2), tileBottom - dH + Math.floor(feetPad * dH / FH) + this._topPad(sprite, FW, FH, dH));
    }
    /* A label over a character's head (ui/headLabel.js). They are drawn last, over trees and the dark of night, so they can always be read. */
    addHeadLabel(label, cx, topY) { (this._headLabels ||= []).push({ label, cx, topY }); }
    drawHeadLabels() {
        for (const l of this._headLabels || []) drawHeadLabel(this.ctx, l.label, l.cx, l.topY);
        this._headLabels = [];
    }
    /* how far below the frame's top the art begins (the head), in drawn pixels */
    _topPad(sprite, FW, FH, dH) {
        const b = this.characterBounds(sprite, FW, FH);
        return b ? Math.floor(b.y0 * dH / FH) : 0;
    }

    /* The box around what is drawn of a sheet, in a frame's own pixels: { x0, y0, x1, y1 } over every frame (so the outline does not jump as
       it animates), from the sheet's pixels; null when they cannot be read. `cols` x `rows` frames of fw x fh, laid out from the top left
       (from the frame in column c0, row r0). */
    opaqueBounds(image, fw, fh, cols = 1, rows = 1, c0 = 0, r0 = 0) {
        if (!this._bounds) this._bounds = new WeakMap();
        let perImage = this._bounds.get(image);
        if (!perImage) { perImage = new Map(); this._bounds.set(image, perImage); }
        const key = `${fw}x${fh}:${cols}x${rows}+${c0},${r0}`;
        if (perImage.has(key)) return perImage.get(key);
        let b = null;
        try {
            const px = this._pixelsOf(image);
            if (px) {
                let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
                for (let fy = r0; fy < r0 + rows; fy++) for (let fx = c0; fx < c0 + cols; fx++) {
                    for (let y = 0; y < fh; y++) {
                        const gy = fy * fh + y;
                        if (gy >= px.h) break;
                        for (let x = 0; x < fw; x++) {
                            const gx = fx * fw + x;
                            if (gx >= px.w) break;
                            if (px.data[(gy * px.w + gx) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
                        }
                    }
                }
                if (x1 >= 0) b = { x0, y0, x1, y1 };
            }
        } catch (e) { b = null; }
        perImage.set(key, b);
        return b;
    }

    /* A character sheet's box: every frame of every row (walk, run, idle in all directions). */
    characterBounds(sprite, FW, FH) {
        const w = sprite.naturalWidth || sprite.width, h = sprite.naturalHeight || sprite.height;
        return this.opaqueBounds(sprite, FW, FH, Math.max(1, Math.floor(w / FW)), Math.max(1, Math.floor(h / FH)));
    }

    /* A sheet's pixels, read once. */
    _pixelsOf(image) {
        if (!this._pixels) this._pixels = new WeakMap();
        if (this._pixels.has(image)) return this._pixels.get(image);
        let out = null;
        const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
        if (w > 0 && h > 0 && typeof document !== 'undefined') {
            const cv = document.createElement('canvas');
            cv.width = w; cv.height = h;
            const cx = cv.getContext('2d', { willReadFrequently: true });
            cx.drawImage(image, 0, 0);
            out = { w, h, data: cx.getImageData(0, 0, w, h).data };
        }
        this._pixels.set(image, out);
        return out;
    }

    /* The on-screen box of a frame drawn at (x, y) scaled by (kx, ky); the whole frame (w x h) when its pixels could not be read. */
    screenRectOf(b, x, y, kx, ky, w, h) {
        if (!b) return { x, y, w, h };
        return { x: x + b.x0 * kx, y: y + b.y0 * ky, w: (b.x1 - b.x0 + 1) * kx, h: (b.y1 - b.y0 + 1) * ky };
    }
    /* Number of empty rows between the lowest drawn pixel and the bottom of a character frame, read from the sheet's own pixels: the lowest opaque row
       of any frame in the sheet (so a lifted foot does not drag the ground line up). Found once per sheet and remembered. Returns null when the pixels
       cannot be read (no document, a sheet from another origin, ...), and the caller then falls back to the configured number. */
    characterFeetPad(sprite, FH) {
        if (!this._feetPads) this._feetPads = new WeakMap();
        if (this._feetPads.has(sprite)) return this._feetPads.get(sprite);
        let pad = null;
        try {
            const w = sprite.naturalWidth || sprite.width, h = sprite.naturalHeight || sprite.height;
            if (w > 0 && h > 0 && typeof document !== 'undefined') {
                const cv = document.createElement('canvas');
                cv.width = w;
                cv.height = h;
                const cx = cv.getContext('2d', { willReadFrequently: true });
                cx.drawImage(sprite, 0, 0);
                const px = cx.getImageData(0, 0, w, h).data;
                let lowest = -1;
                for (let y = 0; y < h; y++) {
                    const row = y % FH; // the row inside its frame
                    if (row <= lowest) continue; // cannot raise the maximum
                    for (let x = 0; x < w; x++) {
                        if (px[(y * w + x) * 4 + 3] > 0) { lowest = row; break; }
                    }
                }
                if (lowest >= 0) pad = FH - 1 - lowest;
            }
        } catch (e) {
            pad = null;
        }
        this._feetPads.set(sprite, pad); // a failure is remembered too, so the sheet is not scanned again every frame
        return pad;
    }
    drawEntity(entity, camera, interpolationFactor = 1, totalTime = 0) {
        // someone in an encounter who is not just standing or walking (a thing, one who falls: screens/encounter/mapScene.js)
        if (entity.draw) { const k = this.config.GAME_SCALE * this.resScale; entity.draw(this, Math.floor((entity.x - camera.x) * k), Math.floor((entity.y - camera.y) * k), totalTime); return; }
        // The party leader walks the map: the first member on their feet who has a sheet (this.lineup, worked out once a frame). A recruited creature has no walking sheet
        // (the snow leopard and wolf point at a sheet that does not exist), so it is skipped and the next member is drawn instead of the player vanishing. The two after the leader are the followers.
        const lineup = this.lineup || PartyFollowers.lineup(gameState.party.members, (key) => !!this.loader.get(key));
        // another player in a multiplayer world (engine/multiplayerSession.js) walks with their own leader's sheet
        const walker = entity.remote ? null : lineup[entity.followerSlot || 0];
        const sprite = entity.remote ? (entity.spriteKey ? this.loader.get(entity.spriteKey) : null) : (walker ? this.loader.get(walker.spriteOverworld) : null);
        if (!sprite) return;
        const { TILE_SIZE, GAME_SCALE } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const renderX = entity.prevX !== undefined ? entity.prevX + (entity.x - entity.prevX) * interpolationFactor : entity.x;
        const renderY = entity.prevY !== undefined ? entity.prevY + (entity.y - entity.prevY) * interpolationFactor : entity.y;
        let dx = Math.floor((renderX - camera.x) * scale);
        const dy = Math.floor((renderY - camera.y) * scale);
        /* A character frame can be bigger than a tile (e.g. 64 x 64). entity.x / y stay the tile the character stands on, so collision, the hitbox and
           the depth sort do not change; the frame is only DRAWN around that tile: centred sideways, with the lowest drawn pixel of the sprite on the
           bottom edge of the tile (exactly the line the bottom of a 1-tile map object sits on, see drawObject), so nothing is drawn over the tile
           below. A 64 x 64 frame with its feet on the last row rises 32 px above the tile.
           CONFIG.CHARACTER_FRAME = { w, h, feetPad, shiftX } (an entity may carry its own `frame`):
             w, h     size of one frame in the sheet (default: one tile, the old behaviour)
             feetPad  'auto' (default): the empty rows under the feet are read from the sheet's pixels, so the feet are flush whatever the art
                      looks like. A number overrides that: the empty rows between the feet and the bottom of the frame (0 = feet on the last row)
             shiftX   pixels to move the frame sideways when the figure is not centred in it (positive = right) */
        const fr = entity.frame || this.config.CHARACTER_FRAME || {};
        const FW = fr.w || TILE_SIZE, FH = fr.h || TILE_SIZE;
        const shiftX = fr.shiftX || 0;
        let feetPad = fr.feetPad;
        if (typeof feetPad !== 'number') feetPad = this.characterFeetPad(sprite, FH) ?? 0; // 'auto' or not set
        const A = this.charAnim;
        const state = A.firstRow[entity.animState] !== undefined ? entity.animState : 'idle'; // an entity without an animState shows its idle pose
        const dirIndex = Math.max(0, A.directionOrder.indexOf(entity.direction));
        const frame = state === 'idle'
            ? entity.stand ?? Math.floor((entity.idleTimer || 0) * A.idleFps) % A.frames
            : Math.floor((entity.animPhase || 0) * A.frames) % A.frames;
        const sx = frame * FW;
        const sy = (A.firstRow[state] + dirIndex) * FH;
        const offX = Math.floor(((FW - TILE_SIZE) / 2 - shiftX) * scale);
        const dW = Math.ceil(FW * scale), dH = Math.ceil(FH * scale);
        // going in at a door or a cave mouth (OverworldController._startEntering, doorways.js): on into the opening, and seen only through it
        const ent = entity.entering;
        const shiftY = ent ? Math.floor((ent.oy || 0) * scale) : 0;
        if (ent) dx += Math.floor((ent.ox || 0) * scale);
        const tileBottom = dy + Math.ceil(TILE_SIZE * scale) + shiftY - Math.floor((entity.jump || 0) * scale); // the same screen line drawObject puts the bottom of a 1-tile object on, at any scale
        if (ent) {
            const seen = Math.max(0, Math.min(FH, FH - feetPad - Math.floor(ent.sunk))), whole = ent.sunk > 0 ? seen : FH;   // (down a hole: less and less of them over its rim)
            this.ctx.save();
            if (ent.clip) this.clipToDoorway(ent.clip, camera, scale);
            this.ctx.globalAlpha *= ent.alpha;
            if (whole > 0) this.ctx.drawImage(sprite, sx, sy, FW, whole, dx - offX, tileBottom - (ent.sunk > 0 ? Math.floor(whole * dH / FH) : dH - Math.floor(feetPad * dH / FH)), dW, Math.floor(whole * dH / FH));
            this.ctx.restore();
            entity._screenRect = entity._drawn = null;
            return;
        }
        const wade = this.blobTerrain.wading(renderX / TILE_SIZE, renderY / TILE_SIZE);   // art px of them under the water
        if (wade > 0 || entity.sunk > 0) {   // (sunk: in quicksand, in a pit, in a scene)
            const seen = Math.max(1, FH - feetPad - Math.max(wade, Math.floor(entity.sunk || 0))), line = tileBottom - Math.floor(2 * dH / FH);
            this.ctx.drawImage(sprite, sx, sy, FW, seen, dx - offX, line - Math.floor(seen * dH / FH), dW, Math.floor(seen * dH / FH));
            if (wade > 0) this.drawRipples(dx + Math.floor(TILE_SIZE * scale / 2), line, scale, wade, state !== 'idle');
        } else this.ctx.drawImage(sprite, sx, sy, FW, FH, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW, dH);
        entity._drawn = { image: sprite, sx, sy, fw: FW, fh: FH, x: dx - offX, y: tileBottom - dH + Math.floor(feetPad * dH / FH), kx: dW / FW, ky: dH / FH };
        entity._screenRect = this.screenRectOf(this.characterBounds(sprite, FW, FH), dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW / FW, dH / FH, dW, dH);
        // another player: their name, and what they are busy with, so friends can find each other on the map
        if (entity.label) this.addHeadLabel({ name: entity.label, status: entity.busy }, dx + Math.floor(TILE_SIZE * scale / 2), tileBottom - dH + Math.floor(feetPad * dH / FH) + this._topPad(sprite, FW, FH, dH));
    }

    /* What is drawn next shows only through a doorway (doorways.js `clip`, in the map's art px): in its opening and on the ground before it, or, on
       the way out through a south wall, down to its sill. */
    clipToDoorway(c, camera, scale) {
        const g = this.ctx, X = (x) => Math.floor((x - camera.x) * scale), Y = (y) => Math.floor((y - camera.y) * scale), W = this.canvas.width, H = this.canvas.height;
        g.beginPath();
        if (c.sill !== undefined) g.rect(0, -H, W, Y(c.sill) + H);
        else {
            const l = X(c.l), r = X(c.r), t = Y(c.top), f = Y(c.floor), a = Math.floor(c.arch * scale), d = Math.floor(c.drape * scale), m = (l + r) / 2;
            if (d) { g.moveTo(l, f); g.lineTo(l, t + d); g.quadraticCurveTo((l + m) / 2, t + d * 0.9, m, t); g.quadraticCurveTo((r + m) / 2, t + d * 0.9, r, t + d); g.lineTo(r, f); g.closePath(); }
            else { g.moveTo(l, f); g.lineTo(l, t + a); g.quadraticCurveTo(l, t, l + a, t); g.lineTo(r - a, t); g.quadraticCurveTo(r, t, r, t + a); g.lineTo(r, f); g.closePath(); }
            g.rect(0, f, W, H * 2);
        }
        g.clip();
    }

    /* the water about the legs of someone wading: a line of foam, and rings going out from it, quicker on the move */
    drawRipples(cx, y, scale, wade, moving) {
        const g = this.ctx, px = Math.max(1, Math.floor(scale)), k = Math.min(1, wade / 6), t = performance.now() / (moving ? 520 : 1300);
        const row = (w, dy, a, gap = 0) => {
            g.fillStyle = `rgba(226,242,236,${a * k})`;
            if (!gap) { g.fillRect(cx - Math.round(w / 2) * px, y + dy * px, Math.round(w / 2) * 2 * px, px); return; }
            g.fillRect(cx - Math.round(w / 2) * px, y + dy * px, Math.round((w - gap) / 2) * px, px);
            g.fillRect(cx + Math.round(gap / 2) * px, y + dy * px, Math.round((w - gap) / 2) * px, px);
        };
        row(12, -1, 0.75);
        for (let i = 0; i < 2; i++) {
            const u = (t + i / 2) % 1, w = 14 + 12 * u, a = 0.55 * (1 - u);
            row(w, -1, a, w - 4);                       // its sides, and its front, bowed down
            row(w - 3, Math.round(3 * u), a, w - 9);
            row(w - 8, 1 + Math.round(3 * u), a);
        }
    }

    updateViewBounds(camera) {
        const { TILE_SIZE, GAME_SCALE, WALL_HEIGHT } = this.config;
        const scale = GAME_SCALE * this.resScale;
        const drawSize = TILE_SIZE * scale;
        const VIEW_PAD = 2;
        const OBJ_PAD = 8;
        const h = WALL_HEIGHT || 2;
        const tilesX = Math.ceil(this.canvas.width / drawSize) + VIEW_PAD * 2;
        const tilesY = Math.ceil(this.canvas.height / drawSize) + VIEW_PAD * 2 + h;
        const startCol = ((camera.x / TILE_SIZE) | 0) - VIEW_PAD;
        const startRow = ((camera.y / TILE_SIZE) | 0) - VIEW_PAD - h;
        this._cachedBounds.startCol = startCol;
        this._cachedBounds.startRow = startRow;
        this._cachedBounds.endCol = startCol + tilesX;
        this._cachedBounds.endRow = startRow + tilesY;
        this._cachedBounds.objStartCol = startCol - (OBJ_PAD - VIEW_PAD);
        this._cachedBounds.objEndCol = startCol + tilesX + (OBJ_PAD - VIEW_PAD);
        this._cachedBounds.objStartRow = startRow - (OBJ_PAD - VIEW_PAD);
        this._cachedBounds.objEndRow = startRow + tilesY + (OBJ_PAD - VIEW_PAD);
        return this._cachedBounds;
    }
    isInBounds(col, row, bounds) {
        return col >= bounds.objStartCol && col <= bounds.objEndCol && row >= bounds.objStartRow && row <= bounds.objEndRow;
    }
}
