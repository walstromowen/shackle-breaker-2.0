import { CONFIG } from '../../../../shared/core/constants.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { BlobTerrainRenderer } from './blobTerrainRenderer.js';
import { fenceFrame } from '../../../../shared/world/fenceConnections.js';
import { PartyFollowers } from './partyFollowers.js';
import { events } from '../../../../shared/core/eventBus.js';

/* A change of weather has no flash: the old weather fades out and the new one fades in (WeatherRenderer). Only lightning flashes. */
/* Lightning (WeatherRenderer.updateLightning): no bolt is seen, only its light: a fast, hard white flash and a quick flicker after it, all over in a third of a
   second; the nearer the strike, the brighter. */
const LIGHTNING_FLASH = [[0, 0.05, 0.72], [0.08, 0.04, 0.4], [0.14, 0.16, 0.14]];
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
export class MapRenderer {
    constructor(canvas, loader, config) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.loader = loader;
        this.config = config || CONFIG;
        this.ctx.imageSmoothingEnabled = false;
        this.resScale = this.config.WORLD_ZOOM;   // (whole: every art pixel the same square, see CONFIG.WORLD_ZOOM)
        this.renderList = [];
        this._cachedBounds = {};
        this.blobTerrain = new BlobTerrainRenderer(this.loader, this.config);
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
        const renderCamera = { x: interpCamX - centerOffsetX, y: interpCamY - centerOffsetY };
        /* A biome with `ambientLight` (a cave) is dark whatever the clock says: blended into the day / night colour before the lighting pass. */
        ambientData = this.naturalAmbient(worldManager, interpCamX, interpCamY, ambientData, totalTime);
        /* Who is on the map: the party's first three members who are on their feet. The first is the player, the next two follow (PartyFollowers). */
        this.lineup = PartyFollowers.lineup(gameState.party && gameState.party.members, (key) => !!this.loader.get(key));
        const bounds = this.updateViewBounds(renderCamera);
        /* Pass 1: Flat Terrain & Ground Objects */
        this.renderTerrainPass(worldManager, renderCamera, bounds, totalTime);
        /* Pass 2: Vertical/Sorted Elements (Entities, Trees, Walls) */
        this.renderSortedPass(worldManager, renderCamera, bounds, entities, totalTime, interpolationFactor);
        /* ==========================================  Pass 2.5: WEATHER (Rendered before lighting so it gets tinted!)  ========================================== */
        if (weatherRenderer) {
            weatherRenderer.render(this.ctx, renderCamera, totalTime);
        }
        /* ==========================================  Pass 3: LIGHTING  ========================================== */
        if (lightingRenderer && ambientData) {
            const lightObjects = worldManager.getLightObjects(camera, this.canvas.width, this.canvas.height);
            lightingRenderer.render(this.ctx, ambientData, renderCamera, entities, lightObjects, worldManager, interpolationFactor);
        }
        /* Pass 4: lightning */
        if (lightning && !gameState.world.isInterior) this.drawLightning();
    }
    drawLightning() {
        const t = (performance.now() - lightning.at) / 1000;
        const a = lightningAlpha(t, lightning.strength);
        if (a <= 0 && t > 0.5) { lightning = null; return; }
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
        /* Ground objects (flowers, grass tufts, stairs...) go on top of the terrain. */
        const groundObjectsQueue = [];
        for (let row = bounds.startRow; row < bounds.endRow; row++) {
            for (let col = bounds.startCol; col < bounds.endCol; col++) {
                const tileData = worldManager.getTileData(col, row);
                if (tileData.object && tileData.object.isGround) {
                    const dx = Math.floor((col * TILE_SIZE - camX) * scale);
                    const dy = Math.floor((row * TILE_SIZE - camY) * scale);
                    groundObjectsQueue.push({ obj: tileData.object, dx: dx, dy: dy, sheetId: tileData.objectSheetId });
                }
            }
        }
        for (let i = 0; i < groundObjectsQueue.length; i++) {
            const item = groundObjectsQueue[i];
            this.drawObject(item.obj, item.dx, item.dy, totalTime, item.sheetId);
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
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (obj.isGround || !obj.isAnchor) continue;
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
                if (obj.art === true) {   // under everything the sorted pass draws, in the shade of the ground it stands on (cached on the object)
                    if (obj._shadeOf === undefined) {
                        const b = worldManager.getBiomeAt ? worldManager.getBiomeAt(obj.col, obj.row) : null;
                        const m = b && b.blobTileset && b.blobTileset.material;
                        obj._shadeOf = (m && m.shadow) || null;
                    }
                    this.drawCastShadow(obj, item.x, item.dy, obj._shadeOf);
                }
            }
        }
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
            if (entity.entering && entity.entering.above) item.y += TILE_SIZE * scale;   // stepping through a door: in front of it
            item.type = 'ENTITY';
            item.data = entity;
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
                this.drawObject(item.data, item.x, item.dy, totalTime, item.objectSheetId);
            } else if (item.type === 'ENTITY') {
                this.drawEntity(item.data, camera, interpolationFactor);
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
    drawObject(obj, dx, dy, totalTime = 0) {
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
                // a fire (a lit object: torches, campfires, braziers) starts its loop at a frame of its own, so fires side by side do not
                // flicker in step
                const phase = obj.light?.hasLight ? ((Math.imul(obj.col | 0, 73856093) ^ Math.imul(obj.row | 0, 19349663)) >>> 0) % obj.frames : 0;
                frameOffset = (((totalTime / speed) | 0) + phase) % obj.frames;
            }
        }
        // frames sit side by side in the object's own image, one object width apart
        const sx = frameOffset * fw;

        const prevAlpha = this.ctx.globalAlpha;
        if (obj.alpha !== undefined) {
            this.ctx.globalAlpha = Math.max(0, Math.min(1, obj.alpha));
        }
        if (obj.shadow && !obj.art) this.drawContactShadow(obj, imageSource, frameOffset, fw, fh, dx, drawY, dW / fw);
        if (obj.art === true && obj.isGround) this._drawCast(imageSource, frameOffset, fw, fh, dx, drawY, scale);   // (a standing thing's is drawn before the sorted pass: drawCastShadow)
        this.ctx.drawImage(obj.grounded ? this._groundedOf(imageSource, fw, fh, obj.frames || 1) : imageSource, sx, 0, fw, fh, dx, drawY, dW, dH);
        // where the art actually is on screen (every frame of it), for the interaction outline (OverworldUIRenderer.drawInteractionBrackets)
        obj._screenRect = this.screenRectOf(this.opaqueBounds(imageSource, fw, fh, Math.max(1, obj.frames || 1), 1), dx, drawY, dW / fw, dH / fh, dW, dH);
        if (obj.alpha !== undefined) {
            this.ctx.globalAlpha = prevAlpha;
        }
    }
    /* The frame of an object's image: the definition's w x h cells, or, for art drawn to the one scale (obj.art, biomeArt.js), the image's own
       size (its width / frames by its height), standing on the bottom of the object's cells and centred across them (ox: how far its left edge
       is from theirs, in art pixels). */
    _frameOf(obj, image) {
        const S = this.config.OBJECT_SIZE, w = (obj.w || 1) * S;
        if (!obj.art) return { fw: w, fh: (obj.h || 1) * S, ox: 0 };
        const fw = Math.floor((image.naturalWidth || image.width) / Math.max(1, obj.frames || 1));
        return { fw, fh: image.naturalHeight || image.height, ox: Math.round((w - fw) / 2) };
    }
    /* The standard shadow (the same for every object drawn to the one scale; tools/art/sources/style_pilot/objfx.py cast_shadow): light from the
       upper left, so the object throws its own silhouette down and to the right onto the ground, squashed flat, in one see-through shade, with a
       darker band where it stands. Drawn for every standing object before the sorted pass, so it lies under whoever walks past. */
    drawCastShadow(obj, dx, dy, tint = null) {
        const image = obj.sheet ? this.loader.get(obj.sheet) : null;
        if (!image || obj.character) return;
        const scale = this.config.GAME_SCALE * this.resScale, S = this.config.OBJECT_SIZE;
        const { fw, fh, ox } = this._frameOf(obj, image);
        const frame = obj.currentFrame !== undefined ? obj.currentFrame : 0;
        const prev = this.ctx.globalAlpha;
        if (obj.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, obj.alpha));
        // a piece that joins its neighbours (a fence) stands on one ground line in every frame: its lowest post's foot. (A piece joined to the
        // one south of it draws its rail on down to the cell's bottom; taken as its foot, that made its post's shadow start lower and run longer
        // than its neighbours', so a run's shadow did not line up with each other's or with the other objects'.)
        const ground = obj.connects ? this._groundOf(image, fw, fh, obj.frames || 1) : undefined;
        this._drawCast(image, frame, fw, fh, Math.floor(dx + ox * scale), Math.floor(dy - (fh - S) * scale + (obj.spriteDy || 0) * scale), scale, ground, tint);
        this.ctx.globalAlpha = prev;
    }
    /* A small thing lying on the ground (obj.grounded: a bone, a pebble, a stick, a flower) throws no shadow; instead the bottom of it is drawn
       darker, as if the ground shaded it: in each column of each frame, the lowest 4 of its pixels, the lowest darkest. A copy of the image (cached). */
    _groundedOf(image, fw, fh, frames) {
        if (!this._groundeds) this._groundeds = new WeakMap();
        let per = this._groundeds.get(image);
        if (!per) { per = new Map(); this._groundeds.set(image, per); }
        const key = `${fw}x${fh}:${frames}`;
        if (per.has(key)) return per.get(key);
        let out = image;
        const px = this._pixelsOf(image);
        if (px) {
            const SHADE = [0.6, 0.7, 0.8, 0.9];
            const cv = document.createElement('canvas'); cv.width = px.w; cv.height = px.h;
            const cx = cv.getContext('2d'), img = cx.createImageData(px.w, px.h), d = img.data;
            d.set(px.data);
            for (let f = 0; f < frames; f++) for (let x = f * fw; x < Math.min((f + 1) * fw, px.w); x++) {
                let y = Math.min(fh, px.h) - 1;
                while (y >= 0 && px.data[(y * px.w + x) * 4 + 3] <= 24) y--;
                for (let k = 0; k < SHADE.length && y - k >= 0; k++) {
                    const o = ((y - k) * px.w + x) * 4;
                    if (px.data[o + 3] <= 24) break;
                    d[o] = d[o] * SHADE[k]; d[o + 1] = d[o + 1] * SHADE[k]; d[o + 2] = d[o + 2] * SHADE[k];
                }
            }
            cx.putImageData(img, 0, 0);
            out = cv;
        }
        per.set(key, out);
        return out;
    }
    /* the highest of the frames' feet (their lowest opaque rows): the ground line of a sheet of joining pieces (cached) */
    _groundOf(image, fw, fh, frames) {
        if (!this._grounds) this._grounds = new WeakMap();
        const key = `${fw}x${fh}:${frames}`;
        let per = this._grounds.get(image);
        if (!per) { per = new Map(); this._grounds.set(image, per); }
        if (per.has(key)) return per.get(key);
        let g;
        const px = this._pixelsOf(image);
        if (px) for (let f = 0; f < frames; f++) {
            let foot = -1;
            for (let y = Math.min(fh, px.h) - 1; y >= 0 && foot < 0; y--) for (let x = 0; x < fw && f * fw + x < px.w; x++) if (px.data[(y * px.w + f * fw + x) * 4 + 3] > 24) { foot = y; break; }
            if (foot >= 0 && (g === undefined || foot < g)) g = foot;
        }
        per.set(key, g);
        return g;
    }
    _drawCast(image, frame, fw, fh, x, y, scale, ground, tint) {
        const sh = this._castOf(image, frame, fw, fh, ground, tint);
        if (sh) this.ctx.drawImage(sh, x, y, Math.ceil(sh.width * scale), Math.ceil(sh.height * scale));
    }
    /* the cast shadow of frame `frame` of an image, a canvas whose top-left is the frame's (cached); `ground`: the row it stands on, when it
       is not the frame's own lowest row (what is drawn below it throws no shadow) */
    /* (tint: the ground's own shadow, a material's { col, k } (MaterialTerrain): its colour, lifted as the terrain's are, k as strong; so a
       tree's shadow on the snow is the same cool blue as the cliffs') */
    _castOf(image, frame, fw, fh, ground, tint) {
        if (!this._casts) this._casts = new WeakMap();
        let per = this._casts.get(image);
        if (!per) { per = new Map(); this._casts.set(image, per); }
        const key = `${frame}:${fw}x${fh}:${ground ?? ''}${tint ? ':' + tint.col.join(',') + '/' + tint.k : ''}`;
        if (per.has(key)) return per.get(key);
        let out = null;
        const px = this._pixelsOf(image);
        if (px) {
            const SQUASH = 0.32, SHEAR = 0.55, SHADE = tint ? tint.col.map((v) => Math.round(v * 1.3 + 8)) : [10, 12, 18];
            const CAST = Math.round(110 * (tint ? tint.k : 1)), CONTACT = Math.round(150 * (tint ? tint.k : 1));
            const x0 = frame * fw, A = (x, y) => x >= 0 && x < fw && y >= 0 && y < fh && x0 + x < px.w && px.data[(y * px.w + x0 + x) * 4 + 3] > 24;
            let top = -1, foot = -1;
            for (let y = 0; y < Math.min(fh, px.h); y++) for (let x = 0; x < fw; x++) if (A(x, y)) { if (top < 0) top = y; foot = y; break; }
            if (ground !== undefined && foot > ground) foot = ground;
            if (foot >= 0) {
                const L = Math.ceil((foot - top + 1) * SQUASH) + 2, R = Math.ceil(L * SHEAR) + 2;
                const W = fw + R, H = foot + 1 + L;
                const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
                const cx = cv.getContext('2d'), img = cx.createImageData(W, H), d = img.data;
                const put = (x, y, a) => { const o = (y * W + x) * 4; d[o] = SHADE[0]; d[o + 1] = SHADE[1]; d[o + 2] = SHADE[2]; d[o + 3] = a; };
                for (let sy = foot; sy <= foot + L && sy < H; sy++)
                    for (let sx = 0; sx < W; sx++)
                        if (A(Math.round(sx - (sy - foot) * SHEAR), Math.round(foot - (sy - foot) / SQUASH))) put(sx, sy, CAST);
                // where it stands: 2 px under its foot and 1 into it, a pixel wider on the ground
                const stand = [];
                for (let x = 0; x < fw; x++) stand[x] = A(x, foot) || A(x, foot - 1) || A(x, foot - 2) || A(x, foot - 3);
                for (let x = 0; x < fw; x++) {
                    for (const dy of [-1, 0, 1, 2]) if (stand[x] && foot + dy < H) put(x, foot + dy, CONTACT);
                    if ((stand[x] || stand[x - 1] || stand[x + 1]) && foot + 1 < H) put(x, foot + 1, CONTACT);
                }
                cx.putImageData(img, 0, 0);
                out = cv;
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
        const walking = glideT < 1;
        const frame = walking ? Math.floor(totalTime * (A.walkFps || A.idleFps * 2)) % A.frames : (Math.floor(totalTime * A.idleFps) + phase) % A.frames;
        const sx = frame * FW;
        const sy = ((walking ? A.firstRow.walk : A.firstRow.idle) + dirIndex) * FH;
        const offX = Math.floor(((FW - TILE_SIZE) / 2 - shiftX) * scale);
        const dW = Math.ceil(FW * scale), dH = Math.ceil(FH * scale);
        const tileBottom = dy + Math.ceil(TILE_SIZE * scale);
        const prevAlpha = this.ctx.globalAlpha;
        if (obj.alpha !== undefined) this.ctx.globalAlpha = Math.max(0, Math.min(1, obj.alpha));
        this.ctx.drawImage(sprite, sx, sy, FW, FH, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW, dH);
        if (obj.alpha !== undefined) this.ctx.globalAlpha = prevAlpha;
        obj._screenRect = this.screenRectOf(this.characterBounds(sprite, FW, FH), dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW / FW, dH / FH, dW, dH);
    }

    /* The box around what is drawn of a sheet, in a frame's own pixels: { x0, y0, x1, y1 } over every frame (so the outline does not jump as
       it animates), from the sheet's pixels; null when they cannot be read. `cols` x `rows` frames of fw x fh, laid out from the top left. */
    opaqueBounds(image, fw, fh, cols = 1, rows = 1) {
        if (!this._bounds) this._bounds = new WeakMap();
        let perImage = this._bounds.get(image);
        if (!perImage) { perImage = new Map(); this._bounds.set(image, perImage); }
        const key = `${fw}x${fh}:${cols}x${rows}`;
        if (perImage.has(key)) return perImage.get(key);
        let b = null;
        try {
            const px = this._pixelsOf(image);
            if (px) {
                let x0 = fw, y0 = fh, x1 = -1, y1 = -1;
                for (let fy = 0; fy < rows; fy++) for (let fx = 0; fx < cols; fx++) {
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

    /* A soft contact shadow under a map object whose art has none of its own (definition `shadow`), drawn just before it, so it lies under the
       object and spreads a few pixels in front of its foot, onto the ground of the row below (which is drawn before it; whatever stands in that row
       is drawn after it, over the shadow). Found from the frame's own pixels: its foot is the lowest row of its art, and the columns that come down
       to within a few pixels of it are what stands on the ground.
         'ellipse'  a soft oval under the foot, a little wider than it (most things)
         'band'     an even band under the standing columns, flat across, so pieces side by side (a wall's stakes, a fence) cast one unbroken shadow */
    drawContactShadow(obj, image, frame, fw, fh, dx, drawY, s) {
        const base = this._footOf(image, frame, fw, fh);
        if (!base) return;
        const tex = this._shadowTexture(obj.shadow === 'band');
        const ctx = this.ctx, prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * 0.5;
        const footY = drawY + (base.y + 1) * s;
        if (obj.shadow === 'band') {
            const ry = 4 * s;
            ctx.drawImage(tex, dx + (base.x0 - 2) * s, footY - ry, (base.x1 - base.x0 + 5) * s, ry * 2);
        } else {
            const rx = ((base.x1 - base.x0) / 2 + 3) * s, ry = Math.max(3, Math.min(7, rx / s * 0.28)) * s;
            ctx.drawImage(tex, dx + ((base.x0 + base.x1) / 2) * s - rx, footY - ry * 0.9, rx * 2, ry * 2);
        }
        ctx.globalAlpha = prev;
    }
    /* the foot of frame `frame` of a sheet: { x0, x1, y } in the frame's pixels (cached) */
    _footOf(image, frame, fw, fh) {
        if (!this._feet) this._feet = new WeakMap();
        let per = this._feet.get(image);
        if (!per) { per = new Map(); this._feet.set(image, per); }
        const key = `${frame}:${fw}x${fh}`;
        if (per.has(key)) return per.get(key);
        let foot = null;
        try {
            const px = this._pixelsOf(image);
            if (px) {
                const ox = frame * fw, A = (x, y) => px.data[(y * px.w + ox + x) * 4 + 3];
                let yb = -1;
                for (let y = Math.min(fh, px.h) - 1; y >= 0 && yb < 0; y--) for (let x = 0; x < fw && ox + x < px.w; x++) if (A(x, y) > 24) { yb = y; break; }
                if (yb >= 0) {
                    const depth = Math.max(3, Math.min(8, Math.round(fh * 0.12)));
                    let x0 = fw, x1 = -1;
                    for (let y = Math.max(0, yb - depth); y <= yb; y++) for (let x = 0; x < fw && ox + x < px.w; x++) if (A(x, y) > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
                    if (x1 >= 0) foot = { x0, x1, y: yb };
                }
            }
        } catch (e) { foot = null; }
        per.set(key, foot);
        return foot;
    }
    /* the soft shape a contact shadow is drawn with, made once: an oval fading out from its middle, or a band fading out above and below */
    _shadowTexture(band) {
        const k = band ? '_shadowBand' : '_shadowOval';
        if (this[k]) return this[k];
        // (a circle or a strip; drawImage stretches it to the oval or the band it is wanted as)
        const c = document.createElement('canvas'); c.width = 64; c.height = band ? 32 : 64;
        const g = c.getContext('2d');
        const grad = band ? g.createLinearGradient(0, 0, 0, 32) : g.createRadialGradient(32, 32, 0, 32, 32, 32);
        if (band) { grad.addColorStop(0, 'rgba(18,12,8,0)'); grad.addColorStop(0.5, 'rgba(18,12,8,0.85)'); grad.addColorStop(1, 'rgba(18,12,8,0)'); }
        else { grad.addColorStop(0, 'rgba(18,12,8,0.9)'); grad.addColorStop(0.55, 'rgba(18,12,8,0.5)'); grad.addColorStop(1, 'rgba(18,12,8,0)'); }
        g.fillStyle = grad;
        g.fillRect(0, 0, c.width, c.height);
        this[k] = c;
        return c;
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
    drawEntity(entity, camera, interpolationFactor = 1) {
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
            ? Math.floor((entity.idleTimer || 0) * A.idleFps) % A.frames
            : Math.floor((entity.animPhase || 0) * A.frames) % A.frames;
        const sx = frame * FW;
        const sy = (A.firstRow[state] + dirIndex) * FH;
        const offX = Math.floor(((FW - TILE_SIZE) / 2 - shiftX) * scale);
        const dW = Math.ceil(FW * scale), dH = Math.ceil(FH * scale);
        // going through a door or into a cave (OverworldController._startEntering): a little further up into the opening, standing in it, in its shadow
        const ent = entity.entering;
        const shiftY = ent ? Math.floor((ent.oy || 0) * scale) : 0;
        if (ent) dx += Math.floor((ent.ox || 0) * scale);
        const tileBottom = dy + Math.ceil(TILE_SIZE * scale) + shiftY; // the same screen line drawObject puts the bottom of a 1-tile object on, at any scale
        if (ent && ent.fade > 0) {
            this.ctx.save();
            this.ctx.filter = `brightness(${Math.max(0.3, 1 - ent.fade * 0.7)})`;   // in the doorway's shadow, still there
            this.ctx.drawImage(sprite, sx, sy, FW, FH, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW, dH);
            this.ctx.restore();
            entity._screenRect = null;
            return;
        }
        this.ctx.drawImage(sprite, sx, sy, FW, FH, dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW, dH);
        entity._screenRect = this.screenRectOf(this.characterBounds(sprite, FW, FH), dx - offX, tileBottom - dH + Math.floor(feetPad * dH / FH), dW / FW, dH / FH, dW, dH);
        if (entity.label) this.drawNameTag(entity, dx + Math.floor(TILE_SIZE * scale / 2), tileBottom - dH + Math.floor(feetPad * dH / FH));
    }

    /* Another player's name over their head (and "In battle" under it while they fight), so friends can find each other on the map. */
    drawNameTag(entity, cx, topY) {
        const ctx = this.ctx;
        ctx.save();
        ctx.font = '600 22px "Barlow", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const w = ctx.measureText(entity.label).width + 18;
        const y = topY - 4;
        ctx.fillStyle = 'rgba(8, 9, 12, 0.72)';
        ctx.fillRect(Math.round(cx - w / 2), y - 28, Math.round(w), 28);
        ctx.fillStyle = '#c9a64f';
        ctx.fillText(entity.label, cx, y - 3);
        if (entity.busy) {
            ctx.font = 'italic 400 18px "Barlow", system-ui, sans-serif';
            ctx.fillStyle = '#e2dac8';
            ctx.fillText(entity.busy, cx, y - 32);
        }
        ctx.restore();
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
