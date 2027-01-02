import { CONFIG, BITMASK } from '../core/constants.js';
import { movedNorth, newRoad, roadNorth, oldRoad, heroesOutcome, has as storyHas } from '../story/heroes.js';
import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';
import { isPlateau, layerIndex } from './biomeDefinitions.js';
import { gameState } from '../core/gameState.js';
import { miragewrightDead, krakenSpot, noteOutpostGate, noteOutpostRect, noteOutpostGarrison, siegeOn } from '../story/storyAmbush.js';
import { isPatrol } from './patrols.js';
import { noteDesertFortRect } from '../story/hunts.js';
import { mapObjectFactory } from './mapObjectsFactory.js';
import { WeatherFactory } from './weatherFactory.js';
import { TerrainGenerator } from './terrainGenerator.js';
import { biomeFactory } from './biomeFactory.js';
/* --- NEW: Import the Factory instead of the old Generator --- */
import { InteriorFactory } from './interiorFactory.js';
import { VillagePlanner } from './villagePlanner.js';
import { StructureSpawner } from './structureSpawner.js';
import { FortPlanner } from './fortPlanner.js';
/* Multiplayer: every change a player makes to the map (an object taken away or put down, a container searched, a regrowth scheduled) is
   reported through worldSync.onLocalChange(key, value) so it can be sent to the others; a change that arrives from another player is put in
   with WorldManager.applyRemoteChange, which is not reported again. Null when nobody is listening (single player). Generated structures
   are not reported: every player's browser builds the same villages from the same seed. */
export { worldSync } from '../core/worldSync.js';   // (it lives in core so the story can use it: shared/story/worldStory.js)
import { worldSync } from '../core/worldSync.js';
import { ActSystem } from '../story/actSystem.js';
import { QuestModel } from '../story/questModel.js';
import { CASTLE_SITES } from './castleSites.js';
import { OUTPOST_SITES } from './outpostSites.js';
import { namuhLanding } from './namuhSites.js';
import { LAND } from './landPlan.js';
import { PALUDIS, PALUDIS_LETTERS, paludisPlan, paludisObjectAt, paludisSeal, inPaludis, paludisMode, unsearchedHouses } from './paludis.js';
import { frozenTownObjects, pickTowns, roadEnd, townsKnown, FROZEN_QUEST } from './frozenTowns.js';
import { nikolaiCampObjects, pickCamp, campNear, CAMP_QUEST, NIKOLAI_AT_HOME } from './nikolaiCamp.js';
import { headhunterObjects, pickTrail, plot, trailIn, trailPlan, CAMP_PLOT } from './headhunter.js';
import { addMarker, getMarkers, removeMarker } from './mapMarkers.js';
const reportChange = (key, value) => { if (worldSync.onLocalChange) worldSync.onLocalChange(key, value); };

const MASK_DIRECTIONS = [
    { c: 0, r: -1, bit: BITMASK.TOP },
    { c: 1, r: -1, bit: BITMASK.TOP_RIGHT },
    { c: 1, r: 0, bit: BITMASK.RIGHT },
    { c: 1, r: 1, bit: BITMASK.BOTTOM_RIGHT },
    { c: 0, r: 1, bit: BITMASK.BOTTOM },
    { c: -1, r: 1, bit: BITMASK.BOTTOM_LEFT },
    { c: -1, r: 0, bit: BITMASK.LEFT },
    { c: -1, r: -1, bit: BITMASK.TOP_LEFT },
];
/* How near the player must come to a snowy-mountain campfire for it to become Nikolai's camp: just beyond the edge of the screen (60 x 34 tiles
   of 32 px on the 1920 x 1080 canvas: 30 to either side, 17 above and below), so the scene is in place, Nikolai at his fire and the cats
   5 tiles north of it, a little before it scrolls into view, and he never pops in where the player can see. */
export const NIKOLI_CAMP_SIGHT = { cols: 30 + 6, rows: 17 + 6 + 5 };
/* Surgeon Garrick's graveyard (pickAmputatorQuarry): the nearest other small graveyard at least MIN cells from Osric's, looked for within CHUNKS chunks */
export const GARRICK_GRAVEYARD = { MIN: 40, CHUNKS: 10, PLANNED: 18 };   // (PLANNED: how far to look where the land is planned (landPlan.js): fewer graveyards, each on a path)

/* The Amputators (story/encounters/story/amputators.js): Senior Surgeon Osric on his seat among the graves (world.amputatorGraveyard), once claimed, for
   good; Surgeon Garrick where Osric sent you (world.amputatorQuarry), until he has been put to rest. */
function amputatorObjects(out) {
    const w = gameState.world;
    const cell = (s) => { const [c, r] = String(s || '').split(',').map(Number); return Number.isFinite(c) && Number.isFinite(r) ? `${c},${r}` : null; };
    const seat = cell(w.amputatorGraveyard);
    if (seat) out.set(seat, 'OSRIC_NPC');
    const quarry = cell(w.amputatorQuarry);
    if (quarry && !storyHas('garrick_slain')) out.set(quarry, 'GARRICK_NPC');
}

/* The madwoman near where a new game begins (story/encounters/weepingWoman.js; world.weepingWoman, "col,row"), and what is left of her. */
function weepingWomanObjects(out) {
    const [c, r] = String(gameState.world.weepingWoman || '').split(',').map(Number);
    if (Number.isFinite(c) && Number.isFinite(r)) out.set(`${c},${r}`, storyHas('weeping_woman_done') ? 'WEEPING_WOMAN_DEAD' : 'WEEPING_WOMAN_NPC');
}

/* Kagerou (story/encounters/story/kagerou.js): on his seat before his great bones in the desert (world.kagerouBones), once claimed, for good. */
function kagerouObjects(out) {
    const [c, r] = String(gameState.world.kagerouBones || '').split(',').map(Number);
    if (Number.isFinite(c) && Number.isFinite(r)) out.set(`${c},${r}`, 'KAGEROU_NPC');
}

/* An Arc Knight (story/encounters/story/arcKnight.js): once the orders (shackled3) are shown to him (world flag arc_knight_roused; an older save: the quest done),
   he stands in the gate of the Hooded Stranger's yard, facing the house, until he is put down (arc_knight_slain): the only way out, and coming near
   him is the meeting. The workshop's yard (structures.js, a compact smithy yard) is a 7 x 7 fence ring round the door: the door in the middle of the
   house's bottom row, the footpath on the row below it, and ONE gate: south of the door in the bottom fence, or in the east or west fence on the
   footpath's row (the footpath's dirt tells which). While he waits the fence is whole again: a piece the years knocked out (wear) is mended. */
function arcKnightRoused() {
    if (storyHas('arc_knight_slain')) return false;
    const q = gameState.quests, done = q && Array.isArray(q.completed) && (q.completed.includes('shackled7') || (q.completed.includes('shackled3') && !(q.active && q.active.shackled7)));
    return !!(gameState.world.strangerHome && (storyHas('arc_knight_roused') || done));
}
export function strangerYardGate(dc, dr) {
    const w = gameState.world;
    const isPath = (c, r) => (w.terrainOverrides || {})[`${c},${r}`] === 1 || !!(w.levelPaths || {})[`${c},${r}`];
    if (isPath(dc + 2, dr + 1)) return { col: dc + 3, row: dr + 1, facing: 'LEFT' };
    if (isPath(dc - 2, dr + 1)) return { col: dc - 3, row: dr + 1, facing: 'RIGHT' };
    return { col: dc, row: dr + 3, facing: 'UP' };
}
function arcKnightObjects(out) {
    if (!arcKnightRoused()) return;
    const [dc, dr] = String(gameState.world.strangerHome).split(/[_,]/).map(Number);
    if (!Number.isFinite(dc) || !Number.isFinite(dr)) return;
    const gate = strangerYardGate(dc, dr);
    out.set(`${gate.col},${gate.row}`, { UP: 'ARC_KNIGHT_NPC', LEFT: 'ARC_KNIGHT_NPC_LEFT', RIGHT: 'ARC_KNIGHT_NPC_RIGHT' }[gate.facing]);
    // the fence mended where it is broken (never the gate: he is the gate now)
    const changes = gameState.world.changes || {};
    const mend = (c, r, id) => { if (!(c === gate.col && r === gate.row) && changes[`${c},${r}`] === null) out.set(`${c},${r}`, id); };
    for (let c = dc - 2; c <= dc + 2; c++) { mend(c, dr - 3, 'WOODEN_FENCE_H'); mend(c, dr + 3, 'WOODEN_FENCE_H'); }
    for (let r = dr - 2; r <= dr + 2; r++) { mend(dc - 3, r, 'WOODEN_FENCE_V'); mend(dc + 3, r, 'WOODEN_FENCE_V'); }
}

/* The Hooded Stranger's stone (quest shackled7, story/encounters/story/hoodedStranger.js): he buried it under an old gravestone, out where nobody walks
   (world.strangerGrave, picked once: WorldManager.noticeStrangerGrave), and the rumor marks two more old graves with it (world.strangerGraveDecoys):
   three alike on the map. The graves stand there on the map of a player who has the quest, until the stone is dug up (milestone stranger_stone_dug);
   a decoy, until it is dug. */
function strangerGraveObjects(out) {
    const q = gameState.quests || {};
    if (!(q.active && q.active.shackled7) || storyHas('stranger_stone_dug')) return;
    const put = (at, id) => { const [c, r] = String(at || '').split(',').map(Number); if (Number.isFinite(c) && Number.isFinite(r)) out.set(`${c},${r}`, id); };
    put(gameState.world.strangerGrave, 'STRANGER_GRAVE');
    for (const at of gameState.world.strangerGraveDecoys || []) put(at, 'STRANGER_GRAVE_DECOY');
}

/* Codey's boot prints across the sand (quest codey_cape), while the quest is under way: `tracks` as WorldManager.noticeCodeyTracks laid them. */
function codeyTrackObjects(out, tracks) {
    const q = gameState.quests || {};
    if (!(q.active && q.active.codey_cape) || !tracks) return;
    for (const [c, r, dir] of tracks.prints) if (!out.has(`${c},${r}`)) out.set(`${c},${r}`, `SAND_TRACKS_${dir}`);
}

/* Mentoras's camp (act 3, world.mentorasCamp: its tent door, "col,row"; WorldManager.noticeMentorasCamp): a crafting tent (OUTPOST_COMMAND_TENT, its
   door three cells in from its left edge) and a burning campfire before it, two cells right of the door and two down. The ground round them (campRect)
   is cleared of the trees and rocks the world puts there: a null story object is a cell kept empty. */
export const CAMP = { TENT_DX: -3, FIRE: [2, 2], LABEL: "Mentoras's camp", GATE_LABEL: 'Storm the outpost', HATCH_LABEL: 'The hatch' };
/** the camp's ground for its door (c, r): [x0, y0, x1, y1], the tent, the fire and a cell all round */
export const campRect = (c, r) => [c + CAMP.TENT_DX - 1, r - 5, c + CAMP.TENT_DX + 7, r + CAMP.FIRE[1] + 1];
function mentorasCampObjects(out) {
    const at = gameState.world.mentorasCamp;
    if (!at) return;
    const [c, r] = String(at).split(',').map(Number);
    if (!Number.isFinite(c) || !Number.isFinite(r)) return;
    const [x0, y0, x1, y1] = campRect(c, r);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(`${x},${y}`, null);
    out.set(`${c + CAMP.TENT_DX},${r}`, 'OUTPOST_COMMAND_TENT');
    out.set(`${c},${r}`, 'OUTPOST_COMMAND_TENT_DOOR');
    out.set(`${c + CAMP.FIRE[0]},${r + CAMP.FIRE[1]}`, 'CAMPFIRE');
}

/* The hatch into the Panzerian halls (act III, world.outpostHatch: its anchor, "col,row"; WorldManager.noticeCampOutpost): in the yard of the outpost
   by Mentoras's camp, from the council on (stepped onto: halls_hatch, which keeps it shut until the outpost is taken). */
function hallsHatchObjects(out) {
    const at = gameState.world.outpostHatch;
    if (!at || !(storyHas('council_held') || roadNorth())) return;
    const [c, r] = String(at).split(',').map(Number);
    if (Number.isFinite(c) && Number.isFinite(r)) out.set(`${c},${r}`, storyHas('hatch_open') ? 'HALLS_HATCH_OPEN' : 'HALLS_HATCH');
}

/* Wanderers: map objects whose definition has `wander` (the madmen, the act 2 Arc Knights on patrol) walk about their home cell, never leaving its
   chunk (the chunk is made and unmade with them). Every player sees them in the same place: each walks a round of its own, worked out from the
   world's seed and its home (a few waypoints near home, the paths between them, pauses on the way), and where it is on that round is the clock's
   (Date.now, a step every stepMs). wander: { radius, stepMs: [min, max] (the mean is its step), pauseChance (a pause at a step of the way),
   pauseMs: [min, max], straight: 0..1, how far its waypoints lie (a patrol walks long stretches), waypoints,
   turns: how likely it is to turn at each step of a pause (0.5) }. */
const WANDER_DIRS = { DOWN: [0, 1], RIGHT: [1, 0], UP: [0, -1], LEFT: [-1, 0] };
/* a seeded 0..1 generator (mulberry32) from a few integers: the same numbers on every player's screen */
function seededRng(...ints) {
    let h = 2166136261 >>> 0;
    for (const n of ints) { h ^= (n | 0); h = Math.imul(h, 16777619) >>> 0; }
    return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* In Namuh (world/namuhSites.js): the Maulwurf where the dig came out, from then on. */
function namuhObjects(out, terrain) {
    const at = storyHas('namuh_reached') ? namuhLanding(terrain) : null;
    if (at) for (const [k, id] of at.objects) out.set(k, id);
}

const LAND_SITES = { SAND_CASTLE: 'RUIN', GREAT_SKELETON: 'BONES' };   // the kinds of place (landPlan.js) they stand at
export class WorldManager {
    constructor() {
        if (!gameState.seed) gameState.seed = Math.floor(Math.random() * 1000000);
        if (!gameState.world.changes) gameState.world.changes = {};
        if (!gameState.world.terrainOverrides) gameState.world.terrainOverrides = {};
        if (!gameState.world.villageStairs) gameState.world.villageStairs = [];
        if (!gameState.world.levelPaths) gameState.world.levelPaths = {};
        if (!gameState.world.waypoints) gameState.world.waypoints = [];
        if (!gameState.world.currentWeather) {
            gameState.world.currentWeather = WeatherFactory.createWeather('CLEAR');
            gameState.world.currentWeather.intensity = 1.0;
        }
        this.seed = gameState.seed;
        this.TILES = CONFIG.TILE_TYPES;
        this.CHUNK_SIZE = 16;
        /* --- MEMORY --- */
        this.chunks = new Map();
        this.objects = new Map();
        this._collisionMap = new Map();
        this._structureSpawnedChunks = new Set();
        /* Overworld map objects (trees, flowers, rocks, stairs...) and structures are not generated while this is false. Objects placed by the
           player or by a saved change (gameState.world.changes) and interiors are not affected. Set it to true to bring generation back. */
        this.GENERATE_MAP_OBJECTS = true;
        /* --- SYSTEMS --- */
        if (gameState.world.isInterior) {
            console.log(`%c[WorldManager] Interior Mode: ${gameState.world.interiorType}`, 'color: #00ffaa; font-weight: bold;');
            /* --- NEW: Use the Factory to generate the layout based on the ID --- */
            this.terrain = InteriorFactory.create(this.seed, gameState.world.interiorType, gameState.world.interiorId);
            // (an interior with something to do on the way in: the sand castle sets back a puzzle left unsolved)
            if (this.terrain.onEnter) this.terrain.onEnter(this);
            // Mentoras's camp reached (act 3: the quest "Look for the Fire", mentoras_camp)
            const camp = gameState.world.mentorasCamp;
            if (camp && movedNorth() && String(camp).replace(',', '_') === gameState.world.interiorId) {
                if (!ActSystem.hasMilestone('camp_reached')) ActSystem.grantMilestone('camp_reached');
                QuestModel.noteMilestone(gameState, 'camp_reached');
            }
        } else {
            console.log(`%c[WorldManager] Seed: ${this.seed} (Chunked Mode)`, 'color: #00ff00; font-weight: bold;');
            this.terrain = new TerrainGenerator(this.seed);
            this._paludisSeal = paludisSeal(); this._hunterRock = gameState.world.headhunterCamp || null;
        }
    }
    _k(col, row) {
        return ((col & 0xffff) << 16) | (row & 0xffff);
    }
    _s(col, row, explicitMapId = null) {
        if (explicitMapId === 'overworld') {
            return `${col},${row}`;
        } else if (explicitMapId) {
            return `INT_${explicitMapId}_${col},${row}`;
        }
        if (gameState.world.isInterior && gameState.world.interiorId) {
            return `INT_${gameState.world.interiorId}_${col},${row}`;
        }
        return `${col},${row}`;
    }
    getTileAt(col, row) {
        return this.terrain.getTileAt(col, row);
    }
    getBiomeAt(col, row) {
        // inside a ruined castle (castleSites.js) the cells are the castle's own biome: drawn with its tile set, growing nothing of the plains'
        const castles = this.terrain.castles;
        const grounds = castles && castles.groundsBiomeAt(col, row);   // (a Panzerian outpost's walls and yard: OUTPOST_GROUNDS)
        if (grounds) return biomeFactory.getBiome(grounds);
        return this.terrain.getBiomeAt(col, row);
    }
    ensureChunkLoaded(col, row) {
        const cx = Math.floor(col / this.CHUNK_SIZE);
        const cy = Math.floor(row / this.CHUNK_SIZE);
        const chunkKey = `${cx},${cy}`;
        if (this.chunks.has(chunkKey)) return;
        this.generateChunk(cx, cy, chunkKey);
    }
    generateChunk(cx, cy, chunkKey) {
        const startCol = cx * this.CHUNK_SIZE;
        const startRow = cy * this.CHUNK_SIZE;
        const endCol = startCol + this.CHUNK_SIZE;
        const endRow = startRow + this.CHUNK_SIZE;
        const chunk = { cx, cy, keys: [] };
        if (!gameState.world.isInterior && this.GENERATE_MAP_OBJECTS) {
            const STRUCTURE_CHECK_RADIUS = 2;
            for (let nx = cx - STRUCTURE_CHECK_RADIUS; nx <= cx + STRUCTURE_CHECK_RADIUS; nx++) {
                for (let ny = cy - STRUCTURE_CHECK_RADIUS; ny <= cy + STRUCTURE_CHECK_RADIUS; ny++) {
                    this._ensureStructuresSpawned(nx, ny);
                }
            }
        }
        /* Phase 1: Pre-calculate Tiles */
        for (let r = startRow; r < endRow; r++) {
            for (let c = startCol; c < endCol; c++) {
                const key = this._s(c, r);
                chunk.keys.push(key);
                this.getBiomeAt(c, r);
                this.getTileAt(c, r);
            }
        }
        /* Phase 2: Object Population */
        const storyObjects = this._storyObjects();
        for (let r = startRow; r < endRow; r++) {
            for (let c = startCol; c < endCol; c++) {
                const key = this._s(c, r);
                if (this._collisionMap.has(key)) continue;
                // a story character standing here because of this player's story (Nikolai by his campfire): before anything the map would put there
                const story = storyObjects.get(`${c},${r}`);
                if (story) { this._placeStory(c, r, story); continue; }
                if (story === null) continue;   // (kept empty: the ground of Mentoras's camp)
                const forcedObjId = gameState.world.changes?.[key];
                if (forcedObjId !== undefined) {
                    /* nothing is ever placed on open water; a saved object there is left over from another world (see resetWorldForNewGame) */
                    if (forcedObjId !== null && (gameState.world.isInterior || this.getTileAt(c, r) !== this.TILES.LAYER_0)) {
                        this._placeObject(c, r, forcedObjId);
                    }
                    continue;
                }
                let objId = null;
                if (gameState.world.isInterior) {
                    if (typeof this.terrain.getObjectIdAt === 'function') {
                        objId = this.terrain.getObjectIdAt(c, r);
                        if (objId && typeof objId !== 'string') {
                            // a generator handed back something that is not an object id: say which one (once) instead of crashing
                            if (!this._warnedBadObjId) {
                                this._warnedBadObjId = true;
                                console.error(`[WorldManager] ${gameState.world.interiorType} (${this.terrain && this.terrain.constructor && this.terrain.constructor.name}) returned a non-string object id at ${c},${r}:`, objId, '- check that the generator file matches interiorDefinitions.js');
                            }
                            objId = null;
                        }
                        if (objId && !objId.includes('DOOR') && !MAP_OBJECTS_DEFINITIONS[objId]?.onWall) {   // (a banner hangs on the wall's face, where nothing may stand)
                            const tileId = this.getTileAt(c, r);
                            const isWallTile = typeof this.terrain.isWallCell === 'function' ? this.terrain.isWallCell(c, r) : isPlateau(tileId);
                            if (isWallTile || this.isBlockedByFace(c, r) || this.isCliffFace(c, r)) {
                                objId = null;
                            }
                        }
                    }
                } else {
                    objId = this._getRawProceduralId(c, r);
                }
                if (objId) {
                    this._placeObject(c, r, objId);
                }
            }
        }
        this.chunks.set(chunkKey, chunk);
    }
    /* forget one loaded chunk (its objects, collision cells and cached terrain); it is generated afresh the next time something asks for it */
    _unloadChunk(chunkKey) {
        const chunk = this.chunks.get(chunkKey);
        if (!chunk) return;
        this.terrain.clearCacheForKeys(chunk.keys);
        for (const key of chunk.keys) {
            if (this._wanderedFrom) this._wanderedFrom.delete(key);
            if (this.objects.has(key)) this.objects.delete(key);
            if (this._collisionMap.has(key)) this._collisionMap.delete(key);
        }
        this.chunks.delete(chunkKey);
    }
    prune(cameraX, cameraY) {
        const TILE_SIZE = CONFIG.TILE_SIZE;
        const SAFE_DISTANCE = 3200;   // (further than the corners of what is kept generated about the player: StructureSpawner PREGEN_RADIUS)
        const distSq = SAFE_DISTANCE * SAFE_DISTANCE;
        for (const [chunkKey, chunk] of this.chunks) {
            const chunkPixelX = (chunk.cx * this.CHUNK_SIZE + this.CHUNK_SIZE / 2) * TILE_SIZE;
            const chunkPixelY = (chunk.cy * this.CHUNK_SIZE + this.CHUNK_SIZE / 2) * TILE_SIZE;
            const dx = chunkPixelX - cameraX;
            const dy = chunkPixelY - cameraY;
            if (dx * dx + dy * dy > distSq) this._unloadChunk(chunkKey);
        }
    }
    getTileData(col, row) {
        this.ensureChunkLoaded(col, row);
        const tileId = this.getTileAt(col, row);
        const biome = this.getBiomeAt(col, row);
        const isBlob = CONFIG.BLOB_TILES?.includes(tileId);
        let occupyingObject = this.getObjectAt(col, row);
        if (occupyingObject && this.isBlockedByFace(col, row)) {
            occupyingObject = null;
        }
        return {
            id: tileId,
            mask: isBlob ? this.getSpecificMask(col, row, tileId) : 0,
            isBlob: isBlob,
            isWall: isPlateau(tileId),
            object: this.getObject(col, row),
            occupyingObject: occupyingObject,
            biomeId: biome.id,
            objectSheetId: biome.objectSheetId,
        };
    }
    getSpecificMask(col, row, targetId) {
        let mask = 0;
        for (const d of MASK_DIRECTIONS) {
            const nCol = col + d.c;
            const nRow = row + d.r;
            const nId = this.getTileAt(nCol, nRow);
            const targetDepth = CONFIG.TILE_DEPTH[targetId] || 0;
            const neighborDepth = CONFIG.TILE_DEPTH[nId] || 0;
            const isStructuralLayer = targetId !== this.TILES.LAYER_2;
            const isConnectingUpward = neighborDepth > targetDepth;
            const isSameDepth = neighborDepth === targetDepth;
            if (isStructuralLayer || isSameDepth || isConnectingUpward) {
                if (targetId === nId || neighborDepth >= targetDepth) mask |= d.bit;
            }
        }
        return mask;
    }
    getActiveObjects() {
        const all = Array.from(this.objects.values());
        return all.some((o) => o.weather) ? all.filter((o) => !this._hiddenByWeather(o)) : all;
    }
    /* An object that is there only in some weather (`weather` on its definition: the sand castle in a sandstorm): in any other weather, or inside,
       it is not drawn, not solid, and cannot be used. Its cells stay its own, so nothing else grows there in the meantime. */
    _hiddenByWeather(obj) {
        if (!obj || !obj.weather) return false;
        const w = gameState.world.currentWeather;
        return String((w && w.id) || 'CLEAR').toUpperCase() !== obj.weather;
    }
    getVisibleObjects(camera, canvasWidth, canvasHeight) {
        const TILE_SIZE = CONFIG.TILE_SIZE;
        const scale = CONFIG.GAME_SCALE || 1;
        const startCol = Math.floor(camera.x / TILE_SIZE) - 2;
        const endCol = startCol + Math.ceil(canvasWidth / scale / TILE_SIZE) + 4;
        const startRow = Math.floor(camera.y / TILE_SIZE) - 2;
        const endRow = startRow + Math.ceil(canvasHeight / scale / TILE_SIZE) + 4;
        const visible = [];
        for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
                const obj = this.getObject(c, r);
                if (obj) visible.push(obj);
            }
        }
        return visible;
    }
    getObject(col, row) {
        const key = this._s(col, row);
        if (!this.objects.has(key) && !(this._wanderedFrom && this._wanderedFrom.has(key))) {
            const forcedObjId = gameState.world.changes?.[key];
            if (forcedObjId) {
                this._placeObject(col, row, forcedObjId);
            }
        }
        const obj = this.objects.get(key) || null;
        return obj && this._hiddenByWeather(obj) ? null : obj;
    }
    _placeObject(col, row, id) {
        const newObj = this.createObjectInstance(col, row, id);
        if (!newObj) return;
        this.objects.set(this._s(col, row), newObj);
        if (newObj.wander) { newObj._home = [col, row]; (this._wanderers ||= new Set()).add(newObj); }   // (a step to another cell keeps the first home: _moveWanderer)
        if (id === 'CAMPFIRE') this._campfirePlaced(col, row);
        else if (id === 'TOMBSTONE' || id === 'OLD_GRAVESTONE') this._gravestonePlaced(col, row);
        else if (id === 'GREAT_SKELETON' && !gameState.world.isInterior && !gameState.world.kagerouBones) (this._greatSkeletons ||= new Set()).add(`${col},${row}`);
        let activeHitboxes = [];
        if (newObj.hitboxes && Array.isArray(newObj.hitboxes)) {
            activeHitboxes = newObj.hitboxes;
        } else if (newObj.hitbox) {
            activeHitboxes = [newObj.hitbox];
        } else {
            return;
        }
        for (const hb of activeHitboxes) {
            for (let hr = 0; hr < hb.h; hr++) {
                for (let hc = 0; hc < hb.w; hc++) {
                    const targetKey = this._s(col + hb.xOffset + hc, row + hb.yOffset + hr);
                    this._collisionMap.set(targetKey, newObj);
                }
            }
        }
    }
    /* ---- story characters on the map ----
       Nikolai makes camp beside the first campfire of the snowy mountains the world puts down near the player (claimed for the world:
       InteriorFactory.claimHome 'nikoliCampfire'). Until this player has met him, the scene of the meeting stands there: Nikolai just north of the
       fire facing up, and three snow leopards further north stalking down toward him (both start the meeting when the player comes near). Once met,
       the cats are gone and he stands there facing the player, until this player's story sends him on (act 2, once told where to look: then he is in
       the Hooded Stranger's old workshop, InteriorFactory.workshopResident). None of it is written into the world's changes: each player sees the
       scene where their own story has it, and refreshStoryObjects brings the loaded world up to date (SceneManager, on every return to the overworld). */
    _storyObjects() {
        const out = new Map();
        const w = gameState.world;
        if (w.isInterior) return this.terrain && this.terrain.storyObjects ? this.terrain.storyObjects() : out;   // (the Panzerian halls' hangar)
        amputatorObjects(out);
        kagerouObjects(out);
        headhunterObjects(out, this.terrain);
        weepingWomanObjects(out);
        arcKnightObjects(out);
        strangerGraveObjects(out);
        codeyTrackObjects(out, this._codeyTracks);
        mentorasCampObjects(out);
        hallsHatchObjects(out);
        namuhObjects(out, this.terrain);
        nikolaiCampObjects(out);
        frozenTownObjects(out, this);
        // (by a campfire of the road: only in a save from before he had a camp of his own (world/nikolaiCamp.js), and there, too, he is gone once Darius is dead, unless it goes on with the old road)
        if (!w.nikoliCampfire || (storyHas('darius_slain') && !oldRoad())) return out;
        // the story's flags belong to the world (story/worldStory.js): everyone in it sees the same scene
        const ms = { includes: (id) => storyHas(id) };
        if (ms.includes('darius_slain') && ms.includes('nikoli_told')) return out;
        const [c, r] = String(w.nikoliCampfire).split(',').map(Number);
        if (!Number.isFinite(c) || !Number.isFinite(r)) return out;
        // act 3: he has found Mentoras's camp, told or not (story/heroes.js "friends"); only in "pursuer" does he still wait by his own fire,
        // until Mentoras is freed (he followed his brother's trail to the camp)
        if (movedNorth() && (heroesOutcome() !== 'pursuer' || storyHas('pursuer_done'))) return out;
        // (the cats on the village's north road, the hub's road cells, which hold no objects)
        for (const [dc, dr, id] of NIKOLAI_AT_HOME()) out.set(`${c + dc},${r + dr}`, id);
        return out;
    }
    /* A gravestone was put down. Before Darius falls (acts 1 and 2), before Osric has a seat, each one outside a castle is a candidate graveyard; noticeAmputatorGraveyard claims
       the first the player comes near (as with Nikolai's campfire: the world makes the land well beyond the screen). */
    _gravestonePlaced(col, row) {
        const w = gameState.world;
        if (w.isInterior || w.amputatorGraveyard || ActSystem.getAct() >= 2) return;
        if (this.terrain && this.terrain.castles && this.terrain.castles.isCastleCell(col, row)) return;
        (this._graveCandidates ||= new Set()).add(`${col},${row}`);
    }
    /** Called as each step ends, before Darius falls: the nearest graveyard within NIKOLI_CAMP_SIGHT of the player (just beyond the screen) becomes Osric of the
     *  Saw's, if he has none yet: he sits on a free cell beside its stones. */
    noticeAmputatorGraveyard(col, row) {
        const w = gameState.world;
        if (w.amputatorGraveyard || w.isInterior || !this._graveCandidates || !this._graveCandidates.size || ActSystem.getAct() >= 2) return false;
        // a graveyard is 3 to 5 stones in one 7 x 7 plot (structures.js GRAVEYARD); the lone stones on a village's verge (9 or more steps apart) are not one
        const all = [...this._graveCandidates].map(k => k.split(',').map(Number));
        const inPlot = (c, r) => all.filter(([c2, r2]) => Math.abs(c2 - c) <= 6 && Math.abs(r2 - r) <= 6).length;
        let best = null, bestD = Infinity;
        for (const [c, r] of all) {
            const dc = Math.abs(c - col), dr = Math.abs(r - row);
            if (dc > NIKOLI_CAMP_SIGHT.cols || dr > NIKOLI_CAMP_SIGHT.rows) continue;
            const d = dc * dc + dr * dr;
            if (d < bestD && inPlot(c, r) >= 3) { best = [c, r]; bestD = d; }
        }
        if (!best) return false;
        // the graveyard: the stones within its 7 x 7 box of the nearest; Osric sits on the free cell nearest their middle that can be walked up to
        const stones = all.filter(([c, r]) => Math.abs(c - best[0]) <= 6 && Math.abs(r - best[1]) <= 6);
        const mc = Math.round(stones.reduce((s, p) => s + p[0], 0) / stones.length), mr = Math.round(stones.reduce((s, p) => s + p[1], 0) / stones.length);
        const seat = this._freeNear(mc, mr, 5);
        if (!seat) { for (const [c, r] of stones) this._graveCandidates.delete(`${c},${r}`); return false; }
        InteriorFactory.claimHome('amputatorGraveyard', `${seat[0]},${seat[1]}`);
        this._graveCandidates.clear();
        this.refreshStoryObjects();
        return true;
    }
    /** Called as each step ends: the nearest great skeleton of the desert within NIKOLI_CAMP_SIGHT of the player (just beyond the screen) becomes
     *  Kagerou's, if he has none yet (a great skeleton was put down: _placeObject keeps it as a candidate). He sits in front of it, on the open sand
     *  its clearance keeps (GREAT_SKELETON: two cells right of its anchor, one row below), facing the player as they come. */
    noticeKagerouBones(col, row) {
        const w = gameState.world;
        if (w.kagerouBones || w.isInterior || !this._greatSkeletons || !this._greatSkeletons.size) return false;
        let best = null, bestD = Infinity;
        for (const key of this._greatSkeletons) {
            const [c, r] = key.split(',').map(Number);
            const dc = Math.abs(c - col), dr = Math.abs(r - row);
            if (dc > NIKOLI_CAMP_SIGHT.cols || dr > NIKOLI_CAMP_SIGHT.rows) continue;
            const d = dc * dc + dr * dr;
            if (d < bestD) { best = [c, r]; bestD = d; }
        }
        if (!best) return false;
        InteriorFactory.claimHome('kagerouBones', `${best[0] + 2},${best[1] + 1}`);
        this._greatSkeletons.clear();
        this.refreshStoryObjects();
        return true;
    }
    /** "An Old Acquaintance" (quest nikolai_camp, given as Mentoras parts ways: story/encounters/story/actTwo.js): the camp Nikolai left, if the world has none yet: open ground in the
     *  clearing of the snow nearest the hooded man's workshop (world/nikolaiCamp.js pickCamp). Called every frame on the map, and looked for a few milliseconds at a time, from the quest
     *  before it on (Darius), so that it is known by the time he asks. True when this call picked it. */
    noticeNikolaiCamp(ms = gameState.quests?.active?.[CAMP_QUEST] ? 10 : 4) {
        const w = gameState.world, q = gameState.quests || {};
        if (w.isInterior || w.nikolaiCamp || !q.active || !(q.active[CAMP_QUEST] || q.active.shackled8) || !this.terrain || !this.terrain.land) return false;
        const home = w.nikoliCampfire ? String(w.nikoliCampfire).split(',').map(Number) : String(w.strangerHome || '').split('_').map(Number);
        const spot = pickCamp(this.terrain, home.length === 2 && home.every(Number.isFinite) ? home : [0, 0], ms);
        if (!spot || !q.active[CAMP_QUEST] || !InteriorFactory.claimHome('nikolaiCamp', spot.join(','))) return false;
        this.refreshStoryObjects();
        return true;
    }
    /** "Nobody Goes Inside" (quest frozen_towns): the three towns Nikolai was dragged through, picked from his camp on (world/frozenTowns.js pickTowns; looked for a little at a time, from the
     *  quest before it on), and each made over as soon as it has been built near the player. Called every frame on the map. True when the map changed. */
    noticeFrozenTowns(ms = gameState.quests?.active?.[FROZEN_QUEST] ? 8 : 3) {
        const w = gameState.world, q = (gameState.quests || {}).active;
        if (w.isInterior || !q || !this.terrain || !this.terrain.land) return false;
        if (w.frozenTowns) {
            if ((this._townWait = (this._townWait || 0) + 1) % 20 && ms !== Infinity) return false;   // (a town takes a while to be built: looked at now and then)
            const had = this._townsPlaced || 0, now = townsKnown(this);
            if (now === had) return false;
            this._townsPlaced = now; this.refreshStoryObjects();
            return now > had;
        }
        if (!w.nikolaiCamp || !(q[FROZEN_QUEST] || q[CAMP_QUEST])) return false;
        const towns = pickTowns(this, w.nikolaiCamp.split(',').map(Number), ms);
        if (!towns || !q[FROZEN_QUEST] || !InteriorFactory.claimHome('frozenTowns', towns.map((t) => t.join(',')).join('|'))) return false;
        this.refreshStoryObjects();
        return true;
    }
    /** Called as each step ends, until Darius is dead: the first clearing of the snow the player comes near becomes Nikolai's camp, out of sight, if the world has none yet
     *  (world/nikolaiCamp.js campNear). True when this call picked it. */
    noticeNikolaiFire(col, row, ms = 3) {
        const w = gameState.world;
        if (w.isInterior || w.nikolaiCamp || w.nikoliCampfire || storyHas('darius_slain') || !this.terrain || !this.terrain.land) return false;
        const spot = campNear(this.terrain, col, row, ms);
        if (!spot || !InteriorFactory.claimHome('nikolaiCamp', spot.join(','))) return false;
        this.refreshStoryObjects();
        return true;
    }
    /** Called as each step ends, in the Marionette Forest: the first clearing of it the player comes near (its camp just beyond the screen) that a long enough trail leads on
     *  from becomes the headhunter's, if he has none yet (world/headhunter.js). */
    noticeHeadhunter(col, row) {
        const w = gameState.world, land = this.terrain && this.terrain.land;
        this._settleHunterRock();
        if (w.headhunterCamp || w.isInterior || !land || (col + row) % 3 || this.getBiomeAt(col, row).id.indexOf('MARIONETTE') !== 0) return false;
        const gx = Math.floor(col / LAND.CELL), gy = Math.floor(row / LAND.CELL), kept = (this._hunterPlaces ||= new Map());
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
            const n = land.node(x, y), key = `${x},${y}`;
            if (n.kind !== 'MIRE' || Math.abs(n.x - col) > 52 || Math.abs(n.y - row) > 42) continue;
            if (!kept.has(key)) {
                const trail = pickTrail(this.terrain, x, y), at = trail && plot(this.terrain, Math.round(n.x), Math.round(n.y), ...CAMP_PLOT);
                kept.set(key, at ? { npc: [at[0] + 2, at[1] - 2], trail } : null);
            }
            const spot = kept.get(key);
            if (!spot) continue;
            const [dc, dr] = [Math.abs(spot.npc[0] - col), Math.abs(spot.npc[1] - row)];
            if (dc > NIKOLI_CAMP_SIGHT.cols + 6 || dr > NIKOLI_CAMP_SIGHT.rows || (dc <= 32 && dr <= 20)) continue;
            InteriorFactory.claimHome('headhunterCamp', [spot.npc, ...spot.trail].map((p) => p.join(',')).join('|'));
            this._settleHunterRock();
            this.refreshStoryObjects();
            return true;
        }
        return false;
    }
    /* the ground made again where the rock of the Nightmare's cave stands, once the world has one (headhunter.js hillLevel) */
    _settleHunterRock() {
        const now = gameState.world.headhunterCamp || null;
        if (this._hunterRock === now || gameState.world.isInterior) return;
        this._hunterRock = now;
        const p = now && trailPlan(this.terrain), C = this.CHUNK_SIZE;
        if (!p) return;
        const [x0, y0, x1, y1] = p.rock;
        for (let r = y0 - 3; r <= y1 + 3; r++) for (let c = x0 - 3; c <= x1 + 3; c++) this.terrain.invalidateTile(this._s(c, r));
        for (const [key, chunk] of [...this.chunks]) if (chunk.cx * C <= x1 + C && chunk.cx * C + C > x0 - C && chunk.cy * C <= y1 + C && chunk.cy * C + C > y0 - C) this._unloadChunk(key);
    }
    /** Called every frame on the map: the wanderers near the player go to where the clock has them on their round (see `wander` above).
     *  `now`: the clock (ms), the same on every player's screen. Returns how many moved. `wanderersStirred` is left true when one moved or
     *  turned this tick (a patrol's eyes may have come onto the player: OverworldController checks its sight then). */
    tickWanderers(now = Date.now()) {
        this.wanderersStirred = false;
        if (gameState.world.isInterior || !this._wanderers || !this._wanderers.size) return 0;
        const p = gameState.player || {};
        let moved = 0, turned = 0;
        for (const obj of [...this._wanderers]) {
            if (this.objects.get(this._s(obj.col, obj.row)) !== obj) { this._wanderers.delete(obj); continue; }   // gone (its chunk unmade, or taken away)
            if (!obj.wander || obj.isFading || obj._held || obj._claimed || Math.abs(obj.col - (p.col || 0)) > 24 || Math.abs(obj.row - (p.row || 0)) > 24) continue;
            const round = this._wanderRound(obj);
            if (!round) continue;
            const i = ((Math.floor(now / round.stepMs) + round.phase) % round.cells.length + round.cells.length) % round.cells.length;
            const [tc, tr] = round.cells[i];
            if (tc === obj.col && tr === obj.row) { if (obj._facing !== round.facing[i]) turned++; obj._facing = round.facing[i]; continue; }   // a pause
            const there = this.objects.get(this._s(tc, tr));
            if (there && there !== obj && !(there.isGround && !there.isSolid)) continue;   // another wanderer in the way: it waits
            if (tc === p.col && tr === p.row) continue;   // not onto the player
            if (this._moveWanderer(obj, tc, tr, round.facing[i], round.stepMs)) moved++;
        }
        this.wanderersStirred = moved + turned > 0;
        return moved;
    }
    /** A wanderer's round: { cells: [[col, row], ...], facing: [...], stepMs, phase }, the same for everyone (the world's seed, its home, the land);
     *  worked out once per home. Other wanderers do not count as in the way (where they stand right now is not the land's). */
    _wanderRound(obj) {
        const w = obj.wander, home = obj._home || [obj.col, obj.row];
        const key = `${obj.id}@${home[0]},${home[1]}`;
        if (!this._wanderRounds) this._wanderRounds = new Map();
        if (this._wanderRounds.has(key)) return this._wanderRounds.get(key);
        const rng = seededRng(gameState.seed || 0, home[0], home[1]);
        const C = this.CHUNK_SIZE, R = w.radius || 3;
        const k = (c, r) => `${c},${r}`;
        // the wanderers' own collision is set aside while the land is read
        const stash = [];
        for (const o of this._wanderers || []) { const ck = this._s(o.col, o.row); if (this._collisionMap.get(ck) === o) { stash.push([ck, o]); this._collisionMap.delete(ck); } }
        const free = (c, r) => { const o = this.objects.get(this._s(c, r)); return (!o || o.wander || (o.isGround && !o.isSolid)) && !this._storyObjectAt(c, r); };
        const reach = new Map([[k(...home), null]]), order = [home];
        try {
            for (let q = 0; q < order.length; q++) {
                const [c, r] = order[q];
                for (const [dir, [ox, oy]] of Object.entries(WANDER_DIRS)) {
                    const nc = c + ox, nr = r + oy, nk = k(nc, nr);
                    if (reach.has(nk) || Math.max(Math.abs(nc - home[0]), Math.abs(nr - home[1])) > R) continue;
                    if (Math.floor(nc / C) !== Math.floor(home[0] / C) || Math.floor(nr / C) !== Math.floor(home[1] / C)) continue;
                    if (!free(nc, nr) || !this.canMove(c, r, nc, nr, dir)) continue;
                    reach.set(nk, k(c, r)); order.push([nc, nr]);
                }
            }
        } finally {
            for (const [ck, o] of stash) this._collisionMap.set(ck, o);
        }
        const stepMs = ((w.stepMs || [1200, 2400])[0] + (w.stepMs || [1200, 2400])[1]) / 2;
        if (order.length < 2) { const round = { cells: [home], facing: [obj.character ? obj.character.facing : 'DOWN'], stepMs, phase: 0 }; this._wanderRounds.set(key, round); return round; }
        // the shortest way from a to b among the cells it can reach
        const pathBetween = (a, b) => {
            const prev = new Map([[k(...a), null]]), qq = [a];
            for (let q = 0; q < qq.length; q++) {
                const [c, r] = qq[q];
                if (c === b[0] && r === b[1]) break;
                for (const [ox, oy] of Object.values(WANDER_DIRS)) {
                    const nk = k(c + ox, r + oy);
                    if (!reach.has(nk) || prev.has(nk)) continue;
                    prev.set(nk, k(c, r)); qq.push([c + ox, r + oy]);
                }
            }
            const out = [];
            for (let at = k(...b); at && at !== k(...a); at = prev.get(at)) out.unshift(at.split(',').map(Number));
            return out;
        };
        // its waypoints: far ones for a patrol (straight), near or far for the rest
        const others = order.slice(1);
        const dist = (c) => Math.abs(c[0] - home[0]) + Math.abs(c[1] - home[1]);
        if (w.straight) others.sort((a, b) => dist(b) - dist(a));
        const pool = w.straight ? others.slice(0, Math.max(2, Math.ceil(others.length * (1 - w.straight)))) : others;
        const wps = [];
        for (let n = 0; n < (w.waypoints || 4); n++) wps.push(pool[Math.floor(rng() * pool.length)]);
        const pauseSteps = () => Math.max(1, Math.round(((w.pauseMs || [1500, 4000])[0] + rng() * ((w.pauseMs || [1500, 4000])[1] - (w.pauseMs || [1500, 4000])[0])) / stepMs));
        const cells = [home], facing = [obj.character ? obj.character.facing : 'DOWN'];
        const dirOf = (a, b) => Object.entries(WANDER_DIRS).find(([, [ox, oy]]) => b[0] - a[0] === ox && b[1] - a[1] === oy)?.[0] || facing[facing.length - 1];
        // a stop: it stands a moment and looks about, turning once or twice before it goes on
        const DIRS = Object.keys(WANDER_DIRS);
        const stop = (c) => {
            let f = facing[facing.length - 1];
            const n = pauseSteps() + 1;
            for (let t = 0; t < n; t++) {
                if (t > 0 && rng() < (w.turns ?? 0.5)) { const turn = DIRS.filter(d => d !== f); f = turn[Math.floor(rng() * turn.length)]; }
                cells.push(c); facing.push(f);
            }
        };
        let at = home;
        for (const wp of [...wps, home]) {
            for (const c of pathBetween(at, wp)) {
                facing.push(dirOf(cells[cells.length - 1], c)); cells.push(c);
                if (rng() < (w.pauseChance || 0) * 0.5) stop(c);   // stops on the way
            }
            at = wp;
            stop(at);   // and at each waypoint
        }
        const round = { cells, facing, stepMs, phase: Math.floor(rng() * cells.length) };
        this._wanderRounds.set(key, round);
        return round;
    }
    /** The wanderer whose home is (col, row) (and whose id is `id`, when given), wherever it stands now on this map, or null. */
    wandererFrom(col, row, id = null) {
        for (const o of this._wanderers || []) {
            if (!o || !o._home || o._home[0] !== col || o._home[1] !== row || (id && o.id !== id)) continue;
            if (this.objects.get(this._s(o.col, o.row)) === o) return o;
        }
        return null;
    }
    /** A wanderer in an encounter (a patrol that saw the player, or was walked up to): it stops where it is until the player is back on the map
     *  (releaseWanderers), so the cell the encounter was started with is still where it stands when the encounter takes it away. */
    holdWanderer(obj) { if (obj && obj.wander) obj._held = true; }
    releaseWanderers() { for (const o of this._wanderers || []) if (o) o._held = false; }
    /* a wanderer off the map where it stands now, what it stood on (grass) put back; nothing is written into the world */
    _liftWanderer(o) {
        const key = this._s(o.col, o.row);
        if (this.objects.get(key) === o) {
            this._unplaceObject(o.col, o.row);
            if (o._under) this.objects.set(key, o._under);
        }
        if (this._wanderers) this._wanderers.delete(o);
    }
    /** A wanderer gone for good (a patrol killed or sent off): off the map wherever it walks now, and its home emptied in the world's changes
     *  (sent to the other players: the home's chunk, which a wanderer never leaves, is made again without it on their screens). */
    takeWanderer(o, mapId = null) {
        if (!o || !o._home) return;
        const [hc, hr] = o._home;
        this._liftWanderer(o);
        if (this._wanderedFrom) this._wanderedFrom.delete(this._s(hc, hr));
        // (another wanderer passing over that home cell stays where it is: only the change is written)
        const there = this.objects.get(this._s(hc, hr));
        if (there && there.wander) this.setChange(this._s(hc, hr, mapId), null);
        else this.modifyWorld(hc, hr, null, mapId);
    }
    /** One step of a patrol walking up to the player it has seen (OverworldController), into the cell (nc, nr) beside it: the moved object, or null. */
    stepWanderer(obj, nc, nr, dir, dur) {
        const moved = this._moveWanderer(obj, nc, nr, dir, dur);
        if (!moved) return null;
        moved._held = true;
        if (moved._glide) moved._glide.dur = dur;
        return moved;
    }
    /* a wanderer to (nc, nr): the object moves (its collision with it, nothing written into the world), facing `dir`, gliding from where it was
       when the step is to a cell beside it (a round met part way, after its chunk was made, is a jump) */
    _moveWanderer(obj, nc, nr, dir, stepMs) {
        const from = [obj.col, obj.row];
        const fromKey = this._s(obj.col, obj.row), toKey = this._s(nc, nr);
        const under = this.objects.get(toKey);   // grass or flowers it steps onto: kept, and put back when it moves on
        this._unplaceObject(obj.col, obj.row);
        if (obj._under) this.objects.set(fromKey, obj._under);   // what it stood on, back
        if (under) this.objects.delete(toKey);
        this._placeObject(nc, nr, obj.id);
        const moved = this.objects.get(toKey);
        if (!moved) { if (under) this.objects.set(toKey, under); return null; }
        moved._under = under || null;
        moved._home = obj._home || from;
        moved._facing = dir;
        if (Math.abs(nc - from[0]) + Math.abs(nr - from[1]) === 1) {
            moved._glide = { fromCol: from[0], fromRow: from[1], start: (typeof performance !== 'undefined' ? performance.now() : Date.now()), dur: Math.min(700, stepMs * 0.7) };
        }
        // its home cell, if the world remembers an object there (a village's madman, world.changes), is not made again while it is away
        const homeKey = this._s(moved._home[0], moved._home[1]);
        if (!this._wanderedFrom) this._wanderedFrom = new Set();
        if (nc === moved._home[0] && nr === moved._home[1]) this._wanderedFrom.delete(homeKey);
        else this._wanderedFrom.add(homeKey);
        return moved;
    }
    /* a cell near (col, row), within `radius`, with nothing on it that can be stepped onto from beside it (nearest first), or null */
    _freeNear(col, row, radius) {
        for (let rad = 0; rad <= radius; rad++) {
            for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
                if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue;
                const c = col + dc, r = row + dr;
                if (this._standable(c, r)) return [c, r];
            }
        }
        return null;
    }
    _standable(c, r) {
        if (this.getObjectAt(c, r) || this._storyObjectAt(c, r)) return false;
        if (this.terrain && this.terrain.castles && this.terrain.castles.levelAt(c, r) >= 0) return false;
        const D = [[0, 1, 'UP'], [0, -1, 'DOWN'], [1, 0, 'LEFT'], [-1, 0, 'RIGHT']];
        return D.some(([dc, dr, dir]) => this.canMove(c + dc, r + dr, c, r, dir));
    }
    /** Where the madwoman kneels (world.weepingWoman, the world's, picked once, as a player on the first step of the story, shackled_stranger, first stands on the map: the start of
     *  a new game). No quest leads to her and nothing marks her, so she is close by and in sight from there, in the open: level grass, no road or yard, nothing solid all round and no tree before her so that she can be walked
     *  about, and nobody else near her to be met first. The nearest to 7 steps; with no such spot in sight, further out. [col, row], or null. */
    noticeWeepingWoman() {
        const w = gameState.world, q = gameState.quests && gameState.quests.active && gameState.quests.active.shackled_stranger, p = gameState.player;
        if (w.isInterior || w.weepingWoman || !q || !p) return null;
        for (let r = -32; r <= 32; r += 16) for (let c = -32; c <= 32; c += 16) this.ensureChunkLoaded(p.col + c, p.row + r);
        const D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']], seen = new Map([[`${p.col},${p.row}`, 0]]), todo = [[p.col, p.row]], REACH = 28;
        for (let i = 0; i < todo.length; i++) {
            const [c, r] = todo[i], far = seen.get(`${c},${r}`);
            if (far >= REACH) continue;
            for (const [dc, dr, dir] of D) if (!seen.has(`${c + dc},${r + dr}`) && this.canMove(c, r, c + dc, r + dr, dir)) { seen.set(`${c + dc},${r + dr}`, far + 1); todo.push([c + dc, r + dr]); }
        }
        const others = [...this.objects.values()].filter((o) => o && o.interaction && (o.interaction.type === 'ENCOUNTER' || o._home));
        const tall = [...this.objects.values()].filter((o) => o && (o.h || 1) >= 3);   // (a tree, a house: whoever is behind one is not seen)
        const open = (c, r, near = 9, hides = 1) => {   // `near`, how far off anybody else is; `hides`, how wide of a tree in front of her she keeps
            const high = this.getElevation(c, r);
            if (this.getObjectAt(c, r) || (w.changes || {})[`${c},${r}`] !== undefined || this._storyObjectAt(c, r)) return false;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                const x = c + dc, y = r + dr;
                if (!seen.has(`${x},${y}`) || this.getElevation(x, y) !== high || !this.isTileFree(x, y)) return false;
            }
            const biome = this.getBiomeAt(c, r);
            return !!biome && biome.id === 'PLAINS' && !tall.some((o) => o.row > r && o.row - r <= o.h + hides && c >= o.col - 1 - hides && c <= o.col + (o.w || 1) + hides) && !others.some((o) => Math.hypot(o.col - c, o.row - r) < near);
        };
        const inSight = (c, r) => Math.abs(c - p.col) <= 10 && r - p.row >= -5 && r - p.row <= 4;   // (well inside the screen, and not under the hotbar)
        const spots = todo.filter(([c, r]) => Math.hypot(c - p.col, r - p.row) >= 5).map(([c, r]) => [c, r, Math.abs(seen.get(`${c},${r}`) - 7) + (inSight(c, r) ? 0 : 100)]).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
        // in sight, in the open; in sight, if only just; only just out of it; and otherwise wherever the first open ground is
        const close = spots.filter(([c, r]) => inSight(c, r)), good = [close.filter(([c, r]) => open(c, r)), close.filter(([c, r]) => open(c, r, 4, 0)), spots.filter(([c, r]) => Math.hypot(c - p.col, r - p.row) < 12 && open(c, r, 4, 0)), spots.filter(([c, r]) => open(c, r))].find((l) => l.length) || [], at = good.find(([c, r]) => !this.getObjectAt(c, r - 1)) || good[0];   // (best with nothing lying behind her head)
        if (!at) return null;
        InteriorFactory.claimHome('weepingWoman', `${at[0]},${at[1]}`);
        this.refreshStoryObjects();
        return [at[0], at[1]];
    }
    /** Where Surgeon Garrick is (world.amputatorQuarry, the world's, picked once when Osric's quest starts): beside the stones of the nearest OTHER small
     *  graveyard at least GARRICK_GRAVEYARD.MIN cells from Osric's (_farGraveyardSpot); with none within GARRICK_GRAVEYARD.CHUNKS chunks, a free cell out
     *  of sight of Osric's graveyard (18 to 30 cells from it) that can be walked to from where the player stands, picked from the world's seed.
     *  [col, row], or null. */
    pickAmputatorQuarry() {
        const w = gameState.world;
        const parse = (s) => { const [c, r] = String(s || '').split(',').map(Number); return Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
        const have = parse(w.amputatorQuarry);
        if (have) return have;
        const seat = parse(w.amputatorGraveyard) || [gameState.player.col, gameState.player.row];
        const far = this._farGraveyardSpot(seat);
        if (far) {
            InteriorFactory.claimHome('amputatorQuarry', `${far[0]},${far[1]}`);
            return parse(w.amputatorQuarry) || far;
        }
        const start = [gameState.player.col, gameState.player.row];
        const seen = new Map([[`${start[0]},${start[1]}`, 0]]), q = [start], cands = [];
        const D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
        for (let i = 0; i < q.length && i < 20000; i++) {
            const [c, r] = q[i], d = seen.get(`${c},${r}`);
            const fromSeat = Math.hypot(c - seat[0], r - seat[1]);
            if (fromSeat >= 18 && fromSeat <= 30 && !this.getObjectAt(c, r) && !this._storyObjectAt(c, r)) cands.push([c, r]);
            if (d >= 70) continue;
            for (const [dc, dr, dir] of D) {
                const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
                if (seen.has(k) || Math.hypot(nc - seat[0], nr - seat[1]) > 32) continue;
                if (this.terrain && this.terrain.castles && this.terrain.castles.levelAt(nc, nr) >= 0) continue;
                if (!this.canMove(c, r, nc, nr, dir)) continue;
                seen.set(k, d + 1); q.push([nc, nr]);
            }
        }
        // open ground around him (all four neighbours walkable), so the party can come at him from any side
        const open = cands.filter(([c, r]) => D.every(([dc, dr]) => !this.getObjectAt(c + dc, r + dr) && seen.has(`${c + dc},${r + dr}`)));
        const pool = open.length ? open : cands;
        if (!pool.length) return null;
        const pick = pool[Math.floor(this.pseudoRandom(seat[0] * 7 + 911, seat[1] * 13 + 377) * pool.length) % pool.length];
        InteriorFactory.claimHome('amputatorQuarry', `${pick[0]},${pick[1]}`);
        return parse(w.amputatorQuarry) || pick;
    }
    /* The nearest small graveyard (structures.js GRAVEYARD*) at least GARRICK_GRAVEYARD.MIN cells from `from`, within GARRICK_GRAVEYARD.CHUNKS chunks:
       a free cell beside its stones, or null. The chunks whose seeded roll gives a graveyard are looked at nearest first, and each one's structure is
       built now if the world has not built it yet (the same, once-only step the world takes when the player walks up to it), so its stones are where
       they will always be. */
    _farGraveyardSpot(from, { min = GARRICK_GRAVEYARD.MIN, chunks = this.terrain && this.terrain.land ? GARRICK_GRAVEYARD.PLANNED : GARRICK_GRAVEYARD.CHUNKS } = {}) {
        const CS = this.CHUNK_SIZE, fx = Math.floor(from[0] / CS), fy = Math.floor(from[1] / CS);
        const castles = this.terrain && this.terrain.castles;
        const cands = [];
        for (let dy = -chunks; dy <= chunks; dy++) for (let dx = -chunks; dx <= chunks; dx++) {
            const cx = fx + dx, cy = fy + dy;
            const d = Math.hypot(cx * CS + CS / 2 - from[0], cy * CS + CS / 2 - from[1]);
            if (d < min - CS || d > (chunks + 0.5) * CS) continue;
            cands.push({ cx, cy, d });
        }
        cands.sort((a, b) => a.d - b.d);
        for (const { cx, cy } of cands) {   // (each asked only once the nearer ones have none)
            if (castles && castles.sitesIn(cx * CS, cy * CS, cx * CS + CS - 1, cy * CS + CS - 1).length) continue;
            if (!/^GRAVEYARD/.test(this._chunkStructureId(cx, cy) || '')) continue;
            this._ensureStructuresSpawned(cx, cy);
            const stones = this._graveyardStonesIn(cx, cy);
            if (stones.length < 3) continue;   // its roll found no flat, free ground in the chunk
            const mc = Math.round(stones.reduce((t, p) => t + p[0], 0) / stones.length), mr = Math.round(stones.reduce((t, p) => t + p[1], 0) / stones.length);
            if (Math.hypot(mc - from[0], mr - from[1]) < min) continue;
            const spot = this._freeNear(mc, mr, 5);
            if (spot) return spot;
        }
        return null;
    }
    /** The grave the Hooded Stranger buried his stone under (world.strangerGrave, the world's, picked once), and the two other old graves the rumor
     *  marks with it (world.strangerGraveDecoys): asked on every return to the overworld while a player has his quest (shackled7). Free cells of open
     *  country, away from every village and road (no structure wrote there), 18 to 32 cells from his workshop door, reachable from it on foot and at
     *  least 8 cells from one another; which of the three holds the stone is the world's seed's. Puts a gold pin on each (not yet dug) on this
     *  player's map. [col, row] of the stone's grave, or null. */
    noticeStrangerGrave() {
        const w = gameState.world;
        const q = gameState.quests || {};
        if (w.isInterior || !(q.active && q.active.shackled7) || storyHas('stranger_stone_dug')) return null;
        const parse = (s) => { const [c, r] = String(s || '').split(/[_,]/).map(Number); return Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
        let at = parse(w.strangerGrave);
        if (!at || !Array.isArray(w.strangerGraveDecoys)) {
            const door = parse(w.strangerHome);
            if (!door) return null;
            const pool = this._strangerGravePool(door);
            const rnd = (k) => this.pseudoRandom(door[0] * 11 + 431 + k * 97, door[1] * 17 + 59 + k * 13);
            const picks = at ? [at] : [];
            for (let k = 0; picks.length < 3 && pool.length && k < 64; k++) {
                const p = pool[Math.floor(rnd(k) * pool.length) % pool.length];
                if (picks.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) >= 8)) picks.push(p);
            }
            if (!picks.length) return null;
            if (!at) {
                // the stone lies under one of the three, the same one for every player
                const stone = picks.splice(Math.floor(rnd(99) * picks.length) % picks.length, 1)[0];
                InteriorFactory.claimHome('strangerGrave', `${stone[0]},${stone[1]}`);
                at = parse(w.strangerGrave) || stone;
            } else picks.shift();
            w.strangerGraveDecoys = picks.map(p => `${p[0]},${p[1]}`);
        }
        for (const g of [at, ...(w.strangerGraveDecoys || []).map(parse).filter(Boolean)]) {
            if (!getMarkers().some(m => m.col === g[0] && m.row === g[1] && !m.map)) {
                const m = addMarker(g[0], g[1], { color: 'gold' });
                if (m) m.label = 'An old grave';
            }
        }
        this.refreshStoryObjects();
        return at;
    }
    /** "Sparks of the Mad" (shackled3): the cave of the altar, where two of Darius's followers meet (world.strangerAltarCave, its mouth's anchor "col_row": InteriorFactory.altarCave):
     *  the nearest cave of the plains to the hooded man's workshop that the player has not been at work in. Asked every frame on the map (SceneManager): it is looked for a few
     *  milliseconds at a time, from the quest before on, and is the world's once he has told of it. Its doorway [col, row], or null while there is none. */
    noticeAltarCave(ms = 6) {
        const w = gameState.world, on = (gameState.quests && gameState.quests.active) || {};
        if (w.isInterior) return null;
        const parse = (s) => { const [c, r] = String(s || '').split(/[_,]/).map(Number); return s && Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
        if (!w.strangerAltarCave) {
            const land = this.terrain && this.terrain.land, home = parse(w.strangerHome);
            if (!land || !land.caveSteps || !home || !(on.shackled1 || on.shackled_return || on.shackled3)) return null;   // (a world with no plan: the first plains cave walked into is it)
            const key = `${gameState.seed}|${w.strangerHome}`;
            if (!this._altarSeek || this._altarSeek.key !== key) {
                const worked = new Set(Object.keys(w.changes || {}).map((k) => (/^INT_(-?\d+_-?\d+)_/.exec(k) || [])[1]));
                this._altarSeek = { key, at: null, steps: land.caveSteps(home[0], home[1], (c, r) => !worked.has(`${c}_${r}`) && this._isCaveMouth(c, r) && this.getBiomeAt(c, r).id === 'PLAINS') };
            }
            const seek = this._altarSeek;
            for (const t0 = performance.now(); seek.steps && performance.now() - t0 < ms;) { const s = seek.steps.next(); if (s.done) { seek.steps = null; seek.at = s.value; } }
            if (!seek.at || !on.shackled3) return null;
            const id = seek.at.join('_');
            if (Object.keys(w.changes || {}).some((k) => k.startsWith(`INT_${id}_`))) { this._altarSeek = null; return null; }   // (been at work in since: another)
            InteriorFactory.claimHome('strangerAltarCave', id);
        }
        const at = parse(w.strangerAltarCave);
        return at && [at[0] + 1, at[1]];
    }
    /** "Our Neighbors" (shackled1): the shopkeeper lives next door to the workshop that is the Stranger's, and two more neighbours in the two houses nearest to it after his
     *  (world.neighborHouse1, 2: InteriorFactory.neighborsIn). Asked about once a second on the map while a player is to visit them.
     *  A village is built so (villagePlanner.js), but the Stranger may live in another of its smithies (the first one walked into is his), and an older
     *  world's shopkeeper lives anywhere, or nowhere: then he moves in where he should be, once. Where an older village has only one more house both are in it,
     *  and where it has none, the nearest house built anywhere is theirs (looked for again until there is one): all three have to be met, there is no way past them. */
    noticeNeighbors() {
        const w = gameState.world, q = gameState.quests && gameState.quests.active && gameState.quests.active.shackled1;
        if (w.isInterior || !q || (q.nextDoor && w.neighborHouse1 && w.neighborHouse2)) return;
        const home = String(w.strangerHome || '').split(/[_,]/).map(Number), p = gameState.player;
        if (home.length !== 2 || !home.every(Number.isFinite) || Math.hypot(home[0] - p.col, home[1] - p.row) > 20) return;
        const far = (at) => Math.hypot(at[0] - home[0], at[1] - home[1]), put = (at, id) => { this.modifyWorld(at[0], at[1], id); this._placeObject(at[0], at[1], id); };
        // the doors of the village, nearest first: those on the map, and those of the houses built further off (a structure is written into the world's changes)
        const doors = (id, reach = 110) => {
            const found = new Map();
            for (const o of this.objects.values()) if (o && o.id === id) found.set(`${o.col},${o.row}`, [o.col, o.row]);
            for (const [key, v] of Object.entries(w.changes || {})) if (v === id) { const at = key.split(',').map(Number); if (at.length === 2 && at.every(Number.isFinite)) found.set(key, at); }
            return [...found.values()].filter((at) => { const f = far(at); return f > 0.5 && f < reach; }).sort((a, b) => far(a) - far(b));
        };
        if (!q.nextDoor) {
            const now = doors('SHOPKEEPER_HOUSE_DOOR')[0], to = doors('HOUSE_DOOR_WOODEN')[0] || (now ? null : doors('SMITHY_DOOR')[0]);
            q.nextDoor = true;
            if (to && (!now || far(to) < far(now) - 4)) { if (now) put(now, 'HOUSE_DOOR_WOODEN'); put(to, 'SHOPKEEPER_HOUSE_DOOR'); }
        }
        const near = doors('HOUSE_DOOR_WOODEN'), houses = (near.length ? near : doors('HOUSE_DOOR_WOODEN', Infinity)).slice(0, 2).map((at) => `${at[0]}_${at[1]}`);
        if (houses.length < 2 && (this._neighborsAsked = (this._neighborsAsked || 0) + 1) < 8) return;   // (the village may still be building)
        if (!houses.length) return;
        InteriorFactory.claimHome('neighborHouse1', houses[0]);
        InteriorFactory.claimHome('neighborHouse2', houses[1] || houses[0]);
    }
    /** Vicus Paludis (world/paludis.js), and the hooded man's camp in the wood south of it: from the Arc Knight's death (stranger_to_altar) the world has one.
     *  Claimed once for the world (world.paludis, its middle "col,row"), the same place whoever asks: the place of the Marionette Forest nearest the hooded
     *  man's workshop with nothing but forest all round it, whose own paths then lead to the town; in a world without the planned land, the flattest ground
     *  near him. Its plan, or null. */
    claimPaludis() {
        const w = gameState.world;
        if (w.isInterior) return null;
        if (!w.paludis) {
            if (!storyHas('stranger_to_altar') || storyHas('darius_slain') || this._paludisSearched) return null;
            this._paludisSearched = true;
            const [hc, hr] = String(w.strangerHome || '').split(/[_,]/).map(Number), p = gameState.player || {};
            const at = this._paludisSite(Number.isFinite(hc) ? hc : p.col | 0, Number.isFinite(hr) ? hr : p.row | 0);
            if (!at) return null;
            InteriorFactory.claimHome('paludis', `${at[0]},${at[1]}`);
        }
        this._settlePaludis();
        return paludisPlan();
    }
    _paludisSite(col, row) {
        const { WALL: B, STRIP, CAMP } = PALUDIS, box = [B.x0 - STRIP - 4, B.y0 - STRIP - 4, B.x1 + STRIP + 4, CAMP.y + 10];
        const land = this.terrain.land, changes = Object.keys(gameState.world.changes || {}).filter((key) => /^-?\d+,-?\d+$/.test(key)).map((key) => key.split(',').map(Number));
        const untouched = (c, r) => !changes.some(([x, y]) => x >= c + box[0] && x <= c + box[2] && y >= r + box[1] && y <= r + box[3]) && !trailIn(this.terrain, c + box[0], r + box[1], c + box[2], r + box[3]);
        const wood = (c, r) => this.terrain._naturalBiomeAt(c, r).id === 'MARIONETTE_FOREST'   /* (its bogs are of it) */ && !(this.terrain.ocean && this.terrain.ocean.river(c, r));
        /* the share of its ground that is good: the forest (or, with no forest about, any level ground) */
        const good = (c, r, ok) => { let n = 0, all = 0; for (let y = box[1]; y <= box[3]; y += 8) for (let x = box[0]; x <= box[2]; x += 8) { all++; if (ok(c + x, r + y)) n++; else if (ok === wood) return 0; } return n / all; };
        if (land) {
            const C = LAND.CELL, gx = Math.floor(col / C), gy = Math.floor(row / C), found = [];
            for (let k = 0, left = -1; k <= 60 && left !== 0; k++) {
                for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
                    if (this.terrain._naturalBiomeAt((gx + x + 0.5) * C | 0, (gy + y + 0.5) * C | 0).id !== 'MARIONETTE_FOREST') continue;
                    const n = land.node(gx + x, gy + y), c = Math.round(n.x), r = Math.round(n.y);
                    if (n.kind === 'MIRE') found.push([c, r, Math.hypot(c - col, r - row)]);
                }
                found.sort((a, b) => a[2] - b[2]);
                while (found.length && (found[0][2] <= k * C || left === 1)) { const [c, r] = found.shift(); if (good(c, r, wood) === 1 && untouched(c, r)) return [c, r]; }
                if (left > 0) left--;
            }
        }
        // no such forest: level ground as near as can be, with no water in it
        let best = null;
        const level = (c, r) => this.terrain.naturalLevelAt(c, r) === 2 && !/OCEAN/.test(this.terrain.getBiomeAt(c, r).id);
        for (let k = 3; k <= 14; k++) {
            for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k ? 1 : 2 * k) {
                const c = col + x * 40, r = row + y * 40, s = good(c, r, level);
                if ((!best || s > best[2]) && untouched(c, r)) best = [c, r, s];
            }
            if (best && best[2] > 0.9) break;
        }
        return best;
    }
    /* the ground of the town made again when it has just been founded, or things there stand differently (paludis.js paludisMode) */
    _settlePaludis() {
        const now = paludisSeal();
        if (this._paludisSeal === now) return;
        const founded = !this._paludisSeal;
        this._paludisSeal = now;
        const town = paludisPlan();
        if (!town) return;
        const [x0, y0, x1, y1] = town.box;
        const M = founded ? 52 : 0, Z = this.CHUNK_SIZE, C = Z + M;   // (M: the forest's low hills that reach into it are gone, all of each: LandPlan.resettle)
        if (founded && this.terrain.land) this.terrain.land.resettle();
        if (founded) for (let r = y0 - M; r <= y1 + M; r++) for (let c = x0 - M; c <= x1 + M; c++) this.terrain.invalidateTile(this._s(c, r));
        for (const [key, chunk] of [...this.chunks]) if (chunk.cx * Z <= x1 + C && chunk.cx * Z + Z > x0 - C && chunk.cy * Z <= y1 + C && chunk.cy * Z + Z > y0 - C) this._unloadChunk(key);
        this._wanderRounds = null;
    }
    /** Called on every return to the overworld (SceneManager): founds the town when it is time, keeps it as the story has it, and pins the camp and the town on
     *  the map in gold until Darius is dead. The plan, or null. */
    noticePaludis() {
        const town = this.claimPaludis();
        if (!town) return null;
        const pin = (at, label, on) => {
            const there = getMarkers().find((m) => !m.map && m.label === label);
            if (there && (!on || there.col !== at[0] || there.row !== at[1])) removeMarker(there.id);
            if (on && !getMarkers().some((m) => !m.map && m.label === label)) { const m = addMarker(at[0], at[1], { color: 'gold' }); if (m) m.label = label; }
        };
        const q = gameState.quests || {}, sent = !!(q.active && (q.active.shackled_altar || q.active.paludis_survivors || q.active.shackled8)) && !storyHas('darius_slain');
        // (two players of a party who read at the same moment in two houses have read the same letter: every house searched, none is missing)
        if (paludisMode() === 'search' && !unsearchedHouses().length) for (let n = 1; n <= PALUDIS_LETTERS; n++) if (!storyHas(`paludis_letter_${n}`)) { ActSystem.grantMilestone(`paludis_letter_${n}`); QuestModel.noteMilestone(gameState, `paludis_letter_${n}`); }
        pin(town.tentDoor, "The hooded man's camp", sent);
        pin([town.gateway[0], town.gateway[1] + 1], 'Vicus Paludis', sent && !q.active.shackled_altar);
        const old = getMarkers().find((m) => !m.map && m.label === 'Meet him here');   // (an older save: the cave he used to mark)
        if (old) removeMarker(old.id);
        return town;
    }
    /** "Tracks in the Sand" (quest codey_cape, story/encounters/story/hoodedStranger.js): a young Namuh's boot prints from the gate of the desert
     *  fort the hooded man waits in (world.strangerDesertHome, its crafting tent's door "col_row") across the sand to the nearest desert cave
     *  mouth that can be walked to (world.codeyCave, the mouth's anchor: claimed once for the world), where a strip of his cape lies
     *  (InteriorFactory.codeyCapeLies). The way is worked out here, the same for every player from the same world, and kept for the session;
     *  the prints are story objects (never written into the world's changes), there while the quest is under way. Asked on every return
     *  to the overworld. [col, row] of the cave's doorway, or null. */
    noticeCodeyTracks() {
        const w = gameState.world;
        const q = gameState.quests || {};
        if (w.isInterior || !(q.active && q.active.codey_cape)) return null;
        const parse = (s) => { const [c, r] = String(s || '').split(/[_,]/).map(Number); return Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
        const door = parse(w.strangerDesertHome);
        if (!door) return null;
        const key = `${w.strangerDesertHome}|${w.codeyCave || ''}`;
        if (this._codeyTracksFor !== key) {
            this._codeyTracksFor = key;
            this._codeyTracks = this._layCodeyTracks(door, parse(w.codeyCave));
            if (this._codeyTracks && !w.codeyCave) {
                InteriorFactory.claimHome('codeyCave', this._codeyTracks.cave);
                this._codeyTracksFor = `${w.strangerDesertHome}|${w.codeyCave || ''}`;
            }
            this.refreshStoryObjects();
        }
        const at = parse(w.codeyCave);
        return at ? [at[0] + 1, at[1]] : null;
    }
    /** "Unwelcome Company" (quest stranger_fort, story/hunts.js desert_fort): while it is under way, the walls of the desert fort the hooded man
     *  waits in (world.strangerDesertHome, its crafting tent's door "col_row") are noted for the hunt, and the hostiles whose home is inside them
     *  counted: none left grants desert_fort_cleared (the quest's objective). Asked on every return to the overworld, after the patrols of an
     *  earlier act are back (world/patrols.js). The fort's walls [c0, r0, c1, r1], or null. */
    noticeDesertFort() {
        const w = gameState.world;
        if (w.isInterior) return null;
        const q = gameState.quests || {};
        if (!(q.active && q.active.stranger_fort)) { noteDesertFortRect(null); return null; }
        const [c, r] = String(w.strangerDesertHome || '').split(/[_,]/).map(Number);
        const rect = Number.isFinite(c) && Number.isFinite(r) ? this.fortWalls(c, r) : null;
        noteDesertFortRect(rect);
        if (rect && this.fortHostiles(rect).length === 0 && ActSystem.grantMilestone('desert_fort_cleared')) QuestModel.noteMilestone(gameState, 'desert_fort_cleared');
        return rect;
    }
    /** The walls of the desert fort round (col, row) (a cell inside it: its crafting tent's door), [c0, r0, c1, r1]: every piece of its ring (the
     *  palisade, the towers, the gate), followed round from the first one straight above or below that cell. Null when there is none. */
    fortWalls(col, row) {
        const key = `${col},${row}`;
        if (this._fortWallsAt && this._fortWallsAt.key === key) return this._fortWallsAt.rect;
        const changes = gameState.world.changes || {};
        const isWall = (c, r) => { const id = changes[this._s(c, r)]; return typeof id === 'string' && /^FORT_(PALISADE_|TOWER|GATE)/.test(id); };
        let start = null;
        for (let d = 1; d <= 30 && !start; d++) for (const rr of [row - d, row + d]) if (!start && isWall(col, rr)) start = [col, rr];
        let rect = null;
        if (start) {
            // the ring: a step of up to 6 cells from piece to piece (a tower or the gate is one object over several cells); forts stand 10 apart
            const seen = new Set([`${start[0]},${start[1]}`]), todo = [start];
            rect = [start[0], start[1], start[0], start[1]];
            while (todo.length) {
                const [x, y] = todo.pop();
                for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
                    const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
                    if (seen.has(k) || Math.abs(nx - col) > 40 || Math.abs(ny - row) > 40 || !isWall(nx, ny)) continue;
                    seen.add(k); todo.push([nx, ny]);
                    rect = [Math.min(rect[0], nx), Math.min(rect[1], ny), Math.max(rect[2], nx), Math.max(rect[3], ny)];
                }
            }
        }
        this._fortWallsAt = { key, rect };
        return rect;
    }
    /** The patrols whose home is inside these walls ([c0, r0, c1, r1]), still on the map: ["col,row", id] of each. */
    fortHostiles(rect) {
        const out = [];
        for (const [key, id] of Object.entries(gameState.world.changes || {})) {
            const m = /^(-?\d+),(-?\d+)$/.exec(key);
            if (m && isPatrol(id) && +m[1] >= rect[0] && +m[1] <= rect[2] && +m[2] >= rect[1] && +m[2] <= rect[3]) out.push([key, id]);
        }
        return out;
    }
    /* The way from the fort's gate to a cave: { cave: "col_row" (the mouth's anchor), prints: [[col, row, dir]] }, or null. `cave` [col, row]
       when the world has one already; else the desert cave mouths nearest the gate are tried in turn. */
    _layCodeyTracks(door, cave) {
        // the gate: the fort's FORT_GATE, straight down the path from the tent's door (its open middle is the door's column and the one left
        // of it, the gate's anchor three to the left); the prints start on the sand just outside it
        let start = null;
        for (let r = door[1] + 1; r <= door[1] + 40 && !start; r++) {
            const o = this.getObjectAt(door[0] - 3, r);
            if (o && o.id === 'FORT_GATE') start = [door[0], r + 1];
        }
        if (!start) start = [door[0], door[1] + 12];   // (no gate found: a dozen cells down the path from the door)
        const isDoorway = (c, r) => ((c - 1) & 3) === 0 && this._isCaveMouth(c - 1, r);
        let goals;
        if (cave) goals = [[cave[0], cave[1]]];
        else {
            const R = 160, cands = [];
            for (let r = start[1] - R; r <= start[1] + R; r++)
                for (let c = (start[0] - R) & ~3; c <= start[0] + R; c += 4) {
                    const d = Math.hypot(c + 1 - start[0], r - start[1]);
                    if (d <= R) cands.push([c, r, d]);
                }
            cands.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
            goals = [];
            for (const [c, r] of cands) {
                if (goals.length >= 5) break;
                if (!this._isCaveMouth(c, r)) continue;
                const biome = this.getBiomeAt(c, r);
                if (biome && biome.id === 'DESERT') goals.push([c, r]);
            }
        }
        const D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
        for (const [ac, ar] of goals) {
            const goal = [ac + 1, ar];   // its doorway
            const h = (c, r) => Math.abs(c - goal[0]) + Math.abs(r - goal[1]);
            // A* over the cells the player can walk (canMove), to a cell beside the doorway
            const sk = `${start[0]},${start[1]}`;
            const g = new Map([[sk, 0]]), from = new Map();
            const open = [[h(start[0], start[1]), 0, start[0], start[1]]];
            let end = null;
            for (let n = 0; open.length && n < 40000; n++) {
                let bi = 0;
                for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
                const [, gc, c, r] = open[bi];
                open[bi] = open[open.length - 1]; open.pop();
                if (gc > g.get(`${c},${r}`)) continue;
                if (D.some(([dc, dr]) => c + dc === goal[0] && r + dr === goal[1])) { end = [c, r]; break; }
                for (const [dc, dr, dir] of D) {
                    const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
                    if (isDoorway(nc, nr) || !this.canMove(c, r, nc, nr, dir)) continue;
                    const ng = gc + 1;
                    if (g.has(k) && g.get(k) <= ng) continue;
                    g.set(k, ng); from.set(k, `${c},${r}`);
                    open.push([ng + h(nc, nr), ng, nc, nr]);
                }
            }
            if (!end) continue;
            const path = [goal, end];
            for (let k = `${end[0]},${end[1]}`; from.has(k); ) { k = from.get(k); path.push(k.split(',').map(Number)); }
            path.reverse();   // gate .. doorway
            const prints = [];
            // a print faces the way the walker was heading over the next few cells (a slant across the sand reads as one heading, not a zig-zag)
            const dirOf = (a, b) => {
                const dx = b[0] - a[0], dy = b[1] - a[1];
                return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP');
            };
            // every other cell, and only on bare sand: never over a dune, a rock or anything a player put down
            for (let i = 0; i < path.length - 1; i += 2) {
                const [c, r] = path[i];
                if (this.objects.get(this._s(c, r))) continue;
                prints.push([c, r, dirOf(path[i], path[Math.min(i + 4, path.length - 1)])]);
            }
            return { cave: `${ac}_${ar}`, prints };
        }
        return null;
    }
    /** "Behind the Mirage" (codey3): once the player has seen the miragewright burst into sand (milestone mirage_vortex), the place its sand
     *  gathered: an open stretch of desert (a 7 x 7 of bare, level sand; failing that a 3 x 3) some 18 to 60 steps' walk from where the player
     *  stands, kept on the quest (`krakenAt`, this player's) and pinned on the map. The Dry Kraken rises there (story/storyAmbush.js). The pin
     *  comes off once the kraken is dead. Asked on every return to the overworld. [col, row] of the spot, or null. */
    noticeKrakenSand() {
        const w = gameState.world;
        if (w.isInterior) return null;
        const LABEL = 'The sand gathers here';
        const q = gameState.quests && gameState.quests.active && gameState.quests.active.codey3;
        const seen = Array.isArray(gameState.milestones) && gameState.milestones.includes('mirage_vortex');
        if (!q || !seen || !miragewrightDead()) {
            for (const m of getMarkers().filter(m => !m.map && m.label === LABEL)) removeMarker(m.id);
            return null;
        }
        let at = krakenSpot();
        if (!at) {
            const p = gameState.player;
            if (!p || this._krakenSearchedAt === `${p.col},${p.row}`) return null;   // nothing found from here: not again until the player has moved
            this._krakenSearchedAt = `${p.col},${p.row}`;
            at = this._openSandNear(p.col, p.row);
            if (!at) return null;
            q.krakenAt = `${at[0]},${at[1]}`;
        }
        if (!getMarkers().some(m => m.col === at[0] && m.row === at[1] && !m.map)) {
            const m = addMarker(at[0], at[1], { color: 'gold' });
            if (m) m.label = LABEL;
        }
        return at;
    }
    /* an open stretch of desert a walk away from (col, row): [col, row] of its middle, or null */
    _openSandNear(col, row) {
        const D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
        const seen = new Map([[`${col},${row}`, 0]]), queue = [[col, row]], cands = [];
        for (let i = 0; i < queue.length && i < 30000; i++) {
            const [c, r] = queue[i], d = seen.get(`${c},${r}`);
            if (d >= 18) cands.push([c, r, d]);
            if (d >= 60) continue;
            for (const [dc, dr, dir] of D) {
                const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
                if (seen.has(k) || !this.canMove(c, r, nc, nr, dir)) continue;
                seen.set(k, d + 1); queue.push([nc, nr]);
            }
        }
        const castle = (c, r) => !!(this.terrain && this.terrain.castles && this.terrain.castles.levelAt(c, r) >= 0);
        const bare = (c, r, elev) => {
            const biome = this.getBiomeAt(c, r);
            return !!biome && biome.id === 'DESERT' && !castle(c, r) && this.getElevation(c, r) === elev && this.getTileAt(c, r) !== this.TILES.LAYER_0 &&
                !this.objects.get(this._s(c, r)) && !this.getObjectAt(c, r) && (gameState.world.changes || {})[this._s(c, r)] == null;
        };
        const open = (c, r, rad) => {
            const elev = this.getElevation(c, r);
            for (let y = r - rad; y <= r + rad; y++) for (let x = c - rad; x <= c + rad; x++) if (!bare(x, y, elev)) return false;
            return true;
        };
        // the farther the better (the sand "gathers in the distance"), the same pick for the same place
        cands.sort((a, b) => b[2] - a[2] || a[1] - b[1] || a[0] - b[0]);
        for (const rad of [3, 1]) {
            const fits = [];
            for (const [c, r] of cands) {
                if (open(c, r, rad)) fits.push([c, r]);
                if (fits.length >= 12) break;
            }
            if (fits.length) return fits[Math.floor(this.pseudoRandom(col * 7 + 13, row * 11 + 5) * fits.length) % fits.length];
        }
        return null;
    }
    /** On the new road (story/heroes.js roadNorth), from the last of the three frozen towns on: his tent and his fire by the Panzerian outpost nearest that town, where the road ends.
     *  Act 3 of the old one (movedNorth: Codey brought back): Mentoras's camp, if the world has none yet. At the reunion he tells the player to meet
     *  him at a tent outside a Panzerian outpost: the outpost nearest his desert tent (or the player), and on its flat ground outside the walls,
     *  near the way out of its gate, a clear patch of snow for the tent and its campfire (claimed for the world: world.mentorasCamp, the tent
     *  door "col,row"; the tent and the fire are story objects, nothing is written into the world's changes). Pinned on the map, in gold.
     *  Called on every return to the overworld (SceneManager). The door, or null. */
    noticeMentorasCamp() {
        const w = gameState.world;
        if (w.isInterior || !(movedNorth() || roadNorth())) return null;
        if (!w.mentorasCamp) {
            if (this._campSearched) return null;   // (nowhere fit: not again this session)
            this._campSearched = true;
            const at = this._mentorasCampSite();
            if (!at) return null;
            InteriorFactory.claimHome('mentorasCamp', `${at[0]},${at[1]}`);
            if (!w.mentorasCamp) return null;
            this.refreshStoryObjects();
        }
        const [c, r] = String(w.mentorasCamp).split(',').map(Number);
        if (!getMarkers().some(m => !m.map && m.label === CAMP.LABEL)) {
            const m = addMarker(c, r + 1, { color: 'gold' });
            if (m) m.label = CAMP.LABEL;
        }
        return [c, r];
    }
    /** Act 4 (the council held, council_held): the Panzerian outpost by Mentoras's camp is the one to storm. Called on every return to the overworld
     *  (SceneManager), after noticeMentorasCamp:
     *    - its gate (the forecourt cell before the gateway's left cell) is noted for story/storyAmbush.js, where walking up to it starts the storming
     *      (outpost_storm, while "Storm the Outpost" is under way), and pinned on the map in gold until the outpost is taken;
     *    - the hatch into the Panzerian halls (HALLS_HATCH, 2 x 2) lies in its yard beside the cobbled way: a free spot claimed for the world once
     *      (world.outpostHatch, its anchor "col,row"; a story object, hallsHatchObjects), pinned once the outpost is taken;
     *    - once it is taken (outpost_stormed), its garrison is gone from the map for good: every patrol of its box (written into the world's changes,
     *      walking about, or waiting to come back with a new act, world/patrols.js) is cleared.
     *  Returns { gate, hatch } ([col, row] each, hatch null until claimed), or null. */
    noticeCampOutpost() {
        const w = gameState.world;
        if (w.isInterior || !w.mentorasCamp || !(storyHas('council_held') || roadNorth())) { if (!w.isInterior) { noteOutpostGate(null); noteOutpostRect(null); noteOutpostGarrison(null); } return null; }
        const at = this._campOutpost();
        if (!at) { noteOutpostGate(null); noteOutpostRect(null); noteOutpostGarrison(null); return null; }
        const { site, plan, ox, oy } = at;
        const gate = this.campOutpostGate(at);
        noteOutpostGate(gate);
        // the siege (story/storyAmbush.js): its walls, and how many of its garrison still stand (the war beast comes when none do)
        noteOutpostRect([ox, oy, ox + plan.w - 1, oy + plan.h - 1]);
        noteOutpostGarrison(siegeOn() ? this.outpostGarrison(at).length : null);
        // on the new road Mentoras lies in wait before this one: no legion is trying its walls (fortPlanner.js: the Skirmish)
        if (roadNorth() && !this._gateQuiet) {
            this._gateQuiet = true;
            const c = ox + (plan.w >> 1) - 2, r = oy + plan.h + 11;
            this.ensureChunkLoaded(c, r);
            const o = this.getObject(c, r);
            if (o && o.id === 'SKIRMISH') this.modifyWorld(o.col, o.row, null);
        }
        if (!w.outpostHatch) {
            const spot = this._hatchSpot(at);
            if (spot && InteriorFactory.claimHome('outpostHatch', `${spot[0]},${spot[1]}`)) this.refreshStoryObjects();
        }
        const hatch = w.outpostHatch ? String(w.outpostHatch).split(',').map(Number) : null;
        const stormed = storyHas('outpost_stormed');
        const pins = getMarkers().filter((m) => !m.map && (m.label === CAMP.GATE_LABEL || m.label === CAMP.HATCH_LABEL));
        for (const m of pins) if (m.label === (stormed ? CAMP.GATE_LABEL : CAMP.HATCH_LABEL) || (m.label === CAMP.HATCH_LABEL && storyHas('halls_entered'))) removeMarker(m.id);
        const pin = (c, r, label) => { if (!getMarkers().some((m) => !m.map && m.label === label)) { const m = addMarker(c, r, { color: 'gold' }); if (m) m.label = label; } };
        if (!stormed) pin(gate[0], gate[1], CAMP.GATE_LABEL);
        else if (hatch && !storyHas('halls_entered')) pin(hatch[0], hatch[1], CAMP.HATCH_LABEL);
        if (stormed && !this._garrisonCleared) { this._garrisonCleared = true; this._clearGarrison(site); }
        return { gate, hatch: hatch && hatch.every(Number.isFinite) ? hatch : null };
    }
    /** The gate of that outpost: [col, row] of the forecourt cell before it, or null (world/questMarkers.js too). */
    campOutpostGate(at = this._campOutpost()) { return at ? [at.ox + (at.plan.w >> 1) - 1, at.oy + at.plan.h] : null; }
    /** Where a story's TRAVEL puts the party down (EncounterLogic, SceneManager): 'NAMUH', by the Maulwurf where the dig came out, or 'OUTPOST', before the
     *  gate of the outpost over the Panzerian halls. [col, row] on the overworld, or null. */
    travelSpot(to) {
        if (to === 'NAMUH') { const at = namuhLanding(this.terrain); return at && at.land; }
        return to === 'OUTPOST' ? this.campOutpostGate() : null;
    }
    /** The patrols of the camp's outpost still on the map (its garrison, those whose home is inside its walls): the map objects, every chunk of
     *  the outpost made first so none is missed (a patrol beaten in the siege is gone from the world's changes for good). */
    outpostGarrison(at = this._campOutpost()) {
        if (!at) return [];
        const { plan, ox, oy } = at, x1 = ox + plan.w - 1, y1 = oy + plan.h - 1;
        for (let y = oy; y <= y1 + this.CHUNK_SIZE; y += this.CHUNK_SIZE) for (let x = ox; x <= x1 + this.CHUNK_SIZE; x += this.CHUNK_SIZE) this.ensureChunkLoaded(Math.min(x, x1), Math.min(y, y1));
        const inside = (c, r) => c >= ox && c <= x1 && r >= oy && r <= y1;
        for (const [key, id] of Object.entries(gameState.world.changes || {})) {
            const m = /^(-?\d+),(-?\d+)$/.exec(key);
            if (m && isPatrol(id) && inside(+m[1], +m[2])) this.getObject(+m[1], +m[2]);   // (made, if it has not been yet)
        }
        const out = new Set();
        for (const o of this.objects.values()) {
            if (!o || !isPatrol(o.id)) continue;
            const home = o._home || [o.col, o.row];
            if (inside(home[0], home[1])) out.add(o);
        }
        return [...out];
    }
    /* the outpost whose box holds Mentoras's camp: { site, plan, ox, oy }, or null */
    _campOutpost() {
        const sites = this.terrain && this.terrain.castles && this.terrain.castles.outposts;
        const [c, r] = String(gameState.world.mentorasCamp || '').split(',').map(Number);
        if (!sites || !Number.isFinite(c) || !Number.isFinite(r)) return null;
        const B = OUTPOST_SITES.BOX;
        const site = sites.sitesIn(c, r, c, r).find((s) => c >= s.bx && c < s.bx + B && r >= s.by && r < s.by + B);
        if (!site) return null;
        const { plan, ox, oy } = sites._data(site);
        return { site, plan, ox, oy };
    }
    /* a free 2 x 2 spot for the hatch in the outpost's yard, beside the cobbled way below the command tent: [col, row] of its anchor (its bottom
       left cell; it covers that row and the one above), or null. Every cell the yard's own level, off the walls and the way, with nothing standing
       on it (the outpost's tents, stores and war machines are made first: getObjectAt makes their chunks). */
    _hatchSpot({ plan, ox, oy }) {
        const mid = plan.w >> 1, changes = gameState.world.changes || {};
        const free = (x, y) => plan.level(x, y) === OUTPOST_SITES.GROUND && !plan.isWall(x, y) && !plan.pathSet.has(x + ',' + y)
            && !this.getObjectAt(ox + x, oy + y) && changes[this._s(ox + x, oy + y)] == null && !this._storyObjectAt(ox + x, oy + y);
        const cands = [];
        for (let y = plan.craftDoor + 4; y < plan.h - OUTPOST_SITES.THICK - 1; y++)
            for (const [x, side] of [[mid + 1, 0], [mid - 3, 0], [mid + 2, 1], [mid - 4, 1], [mid + 3, 2], [mid - 5, 2]]) cands.push([x, y, side * 100 + y]);
        cands.sort((a, b) => a[2] - b[2]);
        for (const [x, y] of cands) if (free(x, y) && free(x + 1, y) && free(x, y - 1) && free(x + 1, y - 1)) return [ox + x, oy + y];
        return null;
    }
    /* the garrison of the outpost `site` taken off the map for good (it fell to the storming): its patrols in the world's changes, those walking
       about now, and any waiting to come back with a new act */
    _clearGarrison(site) {
        const B = OUTPOST_SITES.BOX, w = gameState.world;
        const inBox = (c, r) => c >= site.bx && c < site.bx + B && r >= site.by && r < site.by + B;
        for (const o of [...this.objects.values()]) {
            if (!o || !o.wander || !isPatrol(o.id)) continue;
            const home = o._home || [o.col, o.row];
            if (!inBox(home[0], home[1])) continue;
            this.modifyWorld(o.col, o.row, null);
            if (home[0] !== o.col || home[1] !== o.row) this.modifyWorld(home[0], home[1], null);
        }
        for (const [key, id] of Object.entries(w.changes || {})) {
            const m = /^(-?\d+),(-?\d+)$/.exec(key);
            if (m && isPatrol(id) && inBox(+m[1], +m[2])) this.modifyWorld(+m[1], +m[2], null);
        }
        for (const [key, f] of Object.entries(w.fallenPatrols || {})) if (f && !f.mapId && inBox(f.col, f.row)) delete w.fallenPatrols[key];
    }
    /* the tent door of a camp outside the Panzerian outpost nearest the desert tent (or the player), [col, row], or null */
    _mentorasCampSite() {
        const sites = this.terrain && this.terrain.castles && this.terrain.castles.outposts;
        if (!sites) return null;
        const w = gameState.world, p = gameState.player || {};
        const home = newRoad() ? roadEnd(this) : w.strangerDesertHome ? String(w.strangerDesertHome).split('_').map(Number) : null;
        const [fc, fr] = home && home.every(Number.isFinite) ? home : [p.col | 0, p.row | 0];
        const R = OUTPOST_SITES.REGION, B = OUTPOST_SITES.BOX;
        const dist = (s) => Math.hypot(s.bx + B / 2 - fc, s.by + B / 2 - fr);
        let found = [];
        // rings outward until there are outposts, then one ring more (one just past the first ring's corner can be nearer)
        for (let k = 1, extra = -1; k <= 16 && extra !== 0; k++) {
            found = sites.sitesIn(fc - k * R, fr - k * R, fc + k * R, fr + k * R);
            if (found.length) extra = extra < 0 ? 1 : extra - 1;
        }
        found.sort((a, b) => dist(a) - dist(b));
        for (const site of found.slice(0, 4)) {
            const at = this._campOutside(sites, site);
            if (at) return at;
        }
        return null;
    }
    /* the door of a camp on the outpost `site`'s flat ground outside its walls: the tent (7 x 5 above the door's row) and the fire, with a clear
       cell all round, on bare snow of one height; the nearest such place to the end of the road out of its gate, never on the road */
    _campOutside(sites, site) {
        const { plan, ox, oy } = sites._data(site);
        const B = OUTPOST_SITES.BOX;
        // the road out of the gate: where it ends, in the world
        let ex = 0, ey = -Infinity;
        for (const k of plan.pathSet) { const [x, y] = k.split(',').map(Number); if (y > ey || (y === ey && x < ex)) { ex = x; ey = y; } }
        ex += ox; ey += oy + 1;
        const inBox = (c, r) => c >= site.bx && c < site.bx + B && r >= site.by && r < site.by + B;
        const changes = gameState.world.changes || {};
        // the wild's own small things (a tree, a boulder, a stick: nothing to open or meet, no structure): cleared for the camp when they stand
        // wholly on the camp's ground
        const decor = (o) => { const d = MAP_OBJECTS_DEFINITIONS[o.id] || {}; const t = d.interaction && d.interaction.type;
            return (!t || t === 'HARVEST' || t === 'PICKUP') && !o.wander && (d.width || 1) <= 2 && (d.height || 1) <= 3; };
        const fits = (dc, dr) => {
            const elev = this.getElevation(dc, dr);
            const [x0, y0, x1, y1] = campRect(dc, dr);
            // clear of the road and its end by two cells
            if (ex >= x0 - 2 && ex <= x1 + 2 && ey >= y0 - 2 && ey <= y1 + 2) return false;
            const inside = new Set();
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                if (!inBox(x, y) || sites.isCastleCell(x, y) || this.getElevation(x, y) !== elev || this.getTileAt(x, y) === this.TILES.LAYER_0) return false;
                if (changes[this._s(x, y)] != null || this._storyObjectAt(x, y)) return false;
                this.getObjectAt(x, y);   // (its chunk made)
                const o = this.objects.get(this._s(x, y));
                if (o) { if (!decor(o)) return false; inside.add(o); }
            }
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = this.getObjectAt(x, y); if (o && !inside.has(o)) return false; }
            return true;
        };
        const cands = [];
        for (let r = site.by + 6; r < site.by + B - 4; r++) for (let c = site.bx + 4; c < site.bx + B - 4; c++) {
            const d = Math.hypot(c - ex, r - ey);
            if (d >= 6 && d <= 24) cands.push([c, r, d]);
        }
        cands.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
        for (const [c, r] of cands) if (fits(c, r)) return [c, r];
        return null;
    }
    /** Where an old grave of the Stranger's quest can be: open country 18 to 32 cells from his door, walked up to from a side. */
    _strangerGravePool(door, near = 18, wide = 32) {
        const w = gameState.world;
        const start = [door[0], door[1] + 1];
        const seen = new Map([[`${start[0]},${start[1]}`, 0]]), queue = [start], cands = [];
        const D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
        const wild = (c, r) => (w.changes || {})[`${c},${r}`] === undefined && !this.getObjectAt(c, r) && !this._storyObjectAt(c, r);
        const castle = (c, r) => !!(this.terrain && this.terrain.castles && this.terrain.castles.levelAt(c, r) >= 0);
        for (let i = 0; i < queue.length && i < 30000; i++) {
            const [c, r] = queue[i], d = seen.get(`${c},${r}`);
            const far = Math.hypot(c - door[0], r - door[1]);
            if (far >= near && far <= wide && wild(c, r) && !castle(c, r)) cands.push([c, r]);
            if (d >= 80) continue;
            for (const [dc, dr, dir] of D) {
                const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
                if (seen.has(k) || Math.hypot(nc - door[0], nr - door[1]) > wide + 2) continue;
                if (!this.canMove(c, r, nc, nr, dir)) continue;
                seen.set(k, d + 1); queue.push([nc, nr]);
            }
        }
        // somewhere the grave can be walked up to from a side
        let pool = cands.filter(([c, r]) => D.some(([dc, dr]) => seen.has(`${c + dc},${r + dr}`) && !this.getObjectAt(c + dc, r + dr)));
        // the yard shut in (something standing in its gate): any open spot in the ring with open ground beside it, so the quest never stalls
        if (!pool.length) {
            const back = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
            for (let r = door[1] - wide; r <= door[1] + wide; r++) for (let c = door[0] - wide; c <= door[0] + wide; c++) {
                const far = Math.hypot(c - door[0], r - door[1]);
                if (far < near || far > wide || !wild(c, r) || castle(c, r)) continue;
                if (D.some(([dc, dr, dir]) => this.canMove(c + dc, r + dr, c, r, back[dir]))) pool.push([c, r]);
            }
        }
        return pool;
    }
    _storyObjectAt(col, row) {
        return this._storyObjects().get(`${col},${row}`) || null;
    }
    _placeStory(col, row, id) {
        if (!this._storyPlaced) this._storyPlaced = new Map();
        this._storyPlaced.set(`${col},${row}`, id);
        this._placeObject(col, row, id);
    }
    /* takes an object off the loaded map (and its collision cells), without writing anything into the world's changes */
    _unplaceObject(col, row) {
        const key = this._s(col, row);
        const obj = this.objects.get(key);
        if (!obj) return;
        const boxes = obj.hitboxes && Array.isArray(obj.hitboxes) ? obj.hitboxes : (obj.hitbox ? [obj.hitbox] : []);
        for (const hb of boxes) for (let hr = 0; hr < hb.h; hr++) for (let hc = 0; hc < hb.w; hc++) {
            const k = this._s(col + hb.xOffset + hc, row + hb.yOffset + hr);
            if (this._collisionMap.get(k) === obj) this._collisionMap.delete(k);
        }
        this.objects.delete(key);
    }
    /* The story characters as this player's story has them now: what changed since they were put down (met, told, act 2) is swapped in place. */
    refreshStoryObjects() {
        if (gameState.world.isInterior && !(this.terrain && this.terrain.storyObjects)) return;
        const want = this._storyObjects();
        const had = this._storyPlaced || new Map();
        for (const [key, id] of [...had]) {
            if (want.get(key) === id) continue;
            const [c, r] = key.split(',').map(Number);
            this._unplaceObject(c, r);
            had.delete(key);
        }
        for (const [key, id] of want) {
            if (had.get(key) === id) continue;
            const [c, r] = key.split(',').map(Number);
            if (id === null) { this._unplaceObject(c, r); had.set(key, null); continue; }   // (a cell kept empty: what the world put there goes)
            this._unplaceObject(c, r);   // (the Maulwurf gives way to its tunnel; a house of Aschfeld to what is left of it)
            this._placeStory(c, r, id);
        }
    }
    /* A campfire was put down. Nikolai's camp is the first snowy-mountain campfire the PLAYER comes upon, not the first the world happens to make:
       the world makes the land well beyond the screen, so the first one made was often one the player never saw. So a snowy campfire is only a
       candidate here; noticeNikoliCampfire() claims the first the player walks within NIKOLI_CAMP_SIGHT of. Once claimed, the meeting's scene
       stands there whenever its chunk is made again. */
    _campfirePlaced(col, row) {
        const w = gameState.world;
        if (w.isInterior) return;
        if (!w.nikoliCampfire) {
            // (the fire of Mentoras's camp is never Nikolai's)
            if (w.mentorasCamp && w.mentorasCamp === `${col - CAMP.FIRE[0]},${row - CAMP.FIRE[1]}`) return;
            const biome = this.getBiomeAt(col, row);
            if (biome && biome.id === 'SNOWY_MOUNTAINS') (this._snowyCampfires ||= new Set()).add(`${col},${row}`);
            return;
        }
        if (w.nikoliCampfire !== `${col},${row}`) return;
        for (const [key, id] of this._storyObjects()) {
            if (!id) continue;
            const [c, r] = key.split(',').map(Number);
            this._placeStory(c, r, id);
        }
    }

    /** Called as each step ends: the nearest snowy campfire within NIKOLI_CAMP_SIGHT of the player (just beyond the screen) becomes Nikolai's
     *  camp, if he has none yet. */
    noticeNikoliCampfire(col, row) {
        const w = gameState.world;
        if (w.nikoliCampfire || w.isInterior || !oldRoad() || !this._snowyCampfires || !this._snowyCampfires.size) return false;
        let best = null, bestD = Infinity;
        for (const key of this._snowyCampfires) {
            const [c, r] = key.split(',').map(Number);
            const dc = Math.abs(c - col), dr = Math.abs(r - row);
            if (dc > NIKOLI_CAMP_SIGHT.cols || dr > NIKOLI_CAMP_SIGHT.rows) continue;
            const d = dc * dc + dr * dr;
            if (d < bestD) { best = key; bestD = d; }
        }
        if (!best) return false;
        InteriorFactory.claimHome('nikoliCampfire', best);
        this._snowyCampfires.clear();
        const [c, r] = best.split(',').map(Number);
        this._campfirePlaced(c, r);
        return true;
    }
    // what a cell of a stair piece is: { st, t } with t = 'W' walkway, 'F' / 'G' / 'T' open ground, 'R' rock (see STAIR_MASK in terrainGenerator.js);
    // null for a cell that is in no stair piece
    _stairCell(col, row) {
        const st = this.terrain && this.terrain.getStairAt ? this.terrain.getStairAt(col, row) : null;
        if (!st) return null;
        const line = st.mask && st.mask[row - st.oy];
        const t = line ? line[col - st.ox] : (this._inWalk(st, col, row) ? 'W' : 'R');
        return { st, t };
    }
    _inWalk(st, col, row) {
        const w = st.walk;
        return !w || (col >= w[0] && col < w[0] + w[2] && row >= w[1] && row < w[1] + w[3]);
    }
    // the stair whose WALKWAY cell this is
    _stairAt(col, row) {
        const c = this._stairCell(col, row);
        return c && c.t === 'W' ? c.st : null;
    }
    // a cell of a stair piece that is solid rock: not walkable
    _stairWallAt(col, row) {
        const c = this._stairCell(col, row);
        return !!c && c.t === 'R';
    }
    // a cell of a village street on a cliff level: drawn as dirt (it cannot be a dirt tile there, a dirt tile is the low ground); see VillagePlanner._paveRoads
    isLevelPath(col, row) {
        const p = gameState.world.levelPaths;
        if (p && p[this._s(col, row)] === 1) return true;
        const castles = this.terrain.castles;   // a castle's cobbled yards, on the plateau's level and the inner ward's
        if (castles && castles.levelPathAt(col, row)) return true;
        if (this.terrain.land && this.terrain.land.pathAt(col, row)) return true;   // a route over high ground (landPlan.js)
        // the sand blown in over the Sand Castle's flagstones (generators/sandCastleGenerator.js): drawn the same way, so its edges blend
        return !!(this.terrain.isSandAt && this.terrain.isSandAt(col, row));
    }
    _nearStair(col, row) {
        if (!this.terrain || !this.terrain.getStairAt) return false;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (this.terrain.getStairAt(col + dc, row + dr)) return true;
        return false;
    }
    _getRawProceduralId(col, row) {
        const forcedObjId = gameState.world.changes?.[this._s(col, row)];
        if (forcedObjId !== undefined) {
            if (forcedObjId === null) return null;
            if (!MAP_OBJECTS_DEFINITIONS[forcedObjId]) return null; // e.g. a removed object type still stored in an old save
            if (this.isBlockedByFace(col, row)) return null;
            return forcedObjId;
        }
        if (!this.GENERATE_MAP_OBJECTS) return null;
        const town = paludisObjectAt(col, row);   // Vicus Paludis, and the camp by it (paludis.js)
        if (town !== undefined) return town;
        const works = this.terrain.castles && this.terrain.castles.works;   // the battlements at a crossing of the border river (borderWorks.js), and the bare ground about them
        if (works && !this._onWorks) {
            const thing = works.objectAt(col, row);
            if (thing !== undefined) return thing;
            if (works.clearAt(col, row)) {   // (grass and flowers are all that grows there)
                this._onWorks = true;
                try { const id = this._getRawProceduralId(col, row), d = id && MAP_OBJECTS_DEFINITIONS[id]; return d && d.isGround && !d.isSolid ? id : null; } finally { this._onWorks = false; }
            }
        }
        // a big object that keeps its ground clear (`clearance`: the sand castle): its own cell, its companions' (its door), and nothing else round it
        const site = this._clearedSiteAt(col, row);
        if (site !== undefined) return site;
        if (this._onLakeIce(col, row)) return this.terrain.frozen.rockAt(col, row);
        if (this._isCaveMouth(col, row)) return this.terrain.tallTerrain === false ? 'CAVE_ENTRANCE' : 'CAVE_ENTRANCE_TALL';
        if (this._nearCaveMouth(col, row)) return null;
        if (this._nearStair(col, row)) return null;
        if (this._bridgeClear(col, row)) return null;
        const myTileId = this.getTileAt(col, row);
        if (this.isBlockedByFace(col, row) || this.isCliffFace(col, row)) return null;
        const seam = this.isBiomeEdge(col, row) || this.getSpecificMask(col, row, myTileId) !== 255, mire = seam && !!this.terrain.land && this.terrain.land.mireAt(col, row);   // (in the swamp mud and moss run into each other: a tree stands on the seam as well)
        if (seam && !mire) return null;
        const biome = this.getBiomeAt(col, row);
        const land = this.terrain.land;   // what the lay of the land sets here: the things a place is there for, the woods, and nothing in the way of a path
        if (land) {
            const thing = land.thingAt(col, row, biome.id);
            if (thing !== undefined) {
                const d = thing && MAP_OBJECTS_DEFINITIONS[thing];
                const top = row + Math.min(0, (d && d.hitbox && d.hitbox.yOffset) || 0), w = (d && d.width) || 1, h = (d && d.hitbox && d.hitbox.h) || 1;
                if (d && /_TREE/.test(thing) && land.mireAt(col, row)) return this._mireFits(col, top, w, h) ? thing : null;
                return d && !mire && this.isFootprintValid(col, top, w, h) ? thing : null;
            }
            if (mire) return null;
        }
        const objRng = this.pseudoRandom(col + 100, row + 100);
        let spawnCategory = myTileId;
        if (isPlateau(myTileId)) {
            spawnCategory = '_WALLS';
        }
        /* altitude rules (a biome's `mapObjects._ALTITUDE`: { id, chance, minLevel, maxLevel }): objects that only lie on the higher plateau levels, such as the iron of
           the snowy mountains. Each rule rolls for itself and wins over the ordinary list. */
        const altRules = isPlateau(myTileId) && biome.mapObjects && biome.mapObjects._ALTITUDE;
        if (altRules) {
            const lvl = layerIndex(myTileId);
            for (let i = 0; i < altRules.length; i++) {
                const rule = altRules[i];
                if (lvl < (rule.minLevel ?? 0) || lvl > (rule.maxLevel ?? 99)) continue;
                if (this.pseudoRandom(col * 31 + i * 7 + 500, row * 37 + i * 11 + 500) >= rule.chance) continue;
                const adef = MAP_OBJECTS_DEFINITIONS[rule.id];
                if (!adef || !this.isFootprintValid(col, row, adef.w || adef.width || 1, adef.h || adef.height || 1)) continue;
                return rule.id;
            }
        }
        /* `_ANYWHERE` rules (biomeDefinitions.js): on any open ground or plateau top, each with its own roll (the strange obelisks) */
        const anyRules = biome.mapObjects && biome.mapObjects._ANYWHERE;
        if (anyRules && (myTileId === CONFIG.TILE_TYPES.LAYER_2 || isPlateau(myTileId))) {
            for (let i = 0; i < anyRules.length; i++) {
                const rule = anyRules[i];
                if (rule.region && land) continue;   // (a place of its own: LandPlan)
                if (rule.region) {
                    // one picked cell per region, in its middle half: only that cell can hold it
                    const S = rule.region, m = Math.floor(S / 4), span = S - 2 * m;
                    const rx = Math.floor(col / S), ry = Math.floor(row / S);
                    const pc = rx * S + m + Math.floor(this.pseudoRandom(rx * 71 + i * 3 + 1300, ry * 73 + 1300) * span);
                    const pr = ry * S + m + Math.floor(this.pseudoRandom(rx * 79 + 1400, ry * 83 + i * 5 + 1400) * span);
                    if (col !== pc || row !== pr || this.pseudoRandom(rx * 89 + 1500, ry * 97 + i * 7 + 1500) >= rule.chance) continue;
                } else if (this.pseudoRandom(col * 53 + i * 13 + 900, row * 59 + i * 17 + 900) >= rule.chance) continue;
                const adef = MAP_OBJECTS_DEFINITIONS[rule.id];
                if (adef && adef.clearance) continue;   // (placed by _clearedSiteAt, where its whole ground was checked)
                if (!adef || !this.isFootprintValid(col, row, adef.w || adef.width || 1, adef.h || adef.height || 1)) continue;
                return rule.id;
            }
        }
        const spawnData = biome.getSpawnId(spawnCategory, objRng, false);
        if (!spawnData) return null;
        if (land && /TREE/.test(spawnData.id) && land.woodAt(col, row)) return null;   // (a wood's trees are the land plan's)
        if (spawnData.id === 'CAVE_ENTRANCE') return null; // only _isCaveMouth places one, where a cliff face has room for it
        const def = MAP_OBJECTS_DEFINITIONS[spawnData.id] || {};
        if (land && def.isSolid && !def.patrol && land.byPath(col, row)) return null;
        const w = def.w || def.width || 1;
        const h = def.h || def.height || 1;
        // an object that stands UP from its anchor (a hitbox with a negative yOffset: the ruined carriage, 2 x 3) is checked where it really stands,
        // and the rows above its anchor (generated before it) must hold nothing standing (ground cover is fine)
        const up = Math.min(0, (def.hitbox && def.hitbox.yOffset) || 0);
        if (!this.isFootprintValid(col, row + up, w, h)) return null;
        if (up < 0 && !this._probingAbove) {
            this._probingAbove = true;
            try {
                for (let r = row + up; r < row; r++) for (let c = col; c < col + w; c++) {
                    const above = this._getRawProceduralId(c, r);
                    if (above && !(MAP_OBJECTS_DEFINITIONS[above] && MAP_OBJECTS_DEFINITIONS[above].isGround)) return null;   // (grass and flowers lie under it)
                }
            } finally { this._probingAbove = false; }
        }
        return spawnData.id;
    }
    /* The sand castle and its like: an `_ANYWHERE` rule with a `region` whose object has a `clearance` ({ left, right, up, down }: the cells round its
       anchor that it keeps clear: its picture, and the step before its door). The region's one picked cell holds it if the chance says so and the ground
       under its footprint (the rows its hitboxes stand on, down to the clearance's bottom) is level, open and all the one biome. Then, for every cell of
       its clearance: its id on its anchor, a companion's id on a companion's cell (`companions`: [{ id, dx, dy }], the castle's door), and null on the
       rest. undefined: no such site here. The answer for a region is worked out once. */
    _clearedSiteAt(col, row) {
        if (gameState.world.isInterior) return undefined;
        const biome = this.getBiomeAt(col, row);
        if (biome && biome.id === 'SEA_OF_GLASS' && this.terrain.glass) { const crag = this.terrain.glass.cragAt(col, row); if (crag !== undefined) return crag; }
        if (biome && biome.id === 'CRATERS' && this.terrain.land) {
            const crag = this.terrain.land.cragAt(col, row, (id) => [MAP_OBJECTS_DEFINITIONS[id].width, MAP_OBJECTS_DEFINITIONS[id].height]);
            if (crag !== undefined) return crag;
        }
        const rules = biome && biome.mapObjects && biome.mapObjects._ANYWHERE;
        if (!rules) return undefined;
        for (let i = 0; i < rules.length; i++) {
            const rule = rules[i];
            const def = rule.region && MAP_OBJECTS_DEFINITIONS[rule.id];
            if (!def || !def.clearance) continue;
            const S = rule.region, cl = def.clearance;
            // the clearance can reach into the next region's cells only from a site near the edge; the site is kept to the middle half, so its own region is enough
            const at = this.terrain.land ? this._landSiteNear(rule, col, row, biome.id) : this._regionSite(rule, i, Math.floor(col / S), Math.floor(row / S), biome.id);
            if (!at) continue;
            const [pc, pr] = at;
            if (col < pc - cl.left || col > pc + cl.right || row < pr - cl.up || row > pr + cl.down) continue;
            if (col === pc && row === pr) return rule.id;
            for (const cp of def.companions || []) if (col === pc + cp.dx && row === pr + cp.dy) return cp.id;
            return null;
        }
        return undefined;
    }
    /* the same where the land is planned (landPlan.js): the anchor in the middle of the place whose ground the cell lies on, or null */
    _landSiteNear(rule, col, row, biomeId) {
        const R = 13, key = `${rule.id}@${col >> 3},${row >> 3}`;   // (asked for every cell: the places near an 8 x 8 square are remembered)
        this._landNear = this._landNear || new Map();
        let near = this._landNear.get(key);
        if (!near) this._landNear.set(key, (near = this.terrain.land.placesIn(LAND_SITES[rule.id], ((col >> 3) << 3) - R, ((row >> 3) << 3) - R, ((col >> 3) << 3) + 7 + R, ((row >> 3) << 3) + 7 + R)));
        for (const n of near) if (Math.abs(col - n.x) <= R && Math.abs(row - n.y) <= R && n.biome === biomeId) return this._landSite(rule, n);
        return null;
    }
    _landSite(rule, n) {
        if (n.site === undefined) {
            n.site = null;   // (asked again while its ground is looked at)
            const def = MAP_OBJECTS_DEFINITIONS[rule.id], cl = def.clearance, top = Math.min(0, ...(def.hitboxes || [def.hitbox || { yOffset: 0 }]).map((h) => h.yOffset || 0));
            const c0 = n.x - ((cl.right - cl.left) >> 1), r0 = n.y + ((cl.up - cl.down) >> 1);
            for (const [dx, dy] of [[0, 0], [0, 2], [0, -2], [-3, 0], [3, 0], [0, 4], [0, -4], [-3, 3], [3, 3]]) {
                const c = c0 + dx, r = r0 + dy;
                if (this.getTileAt(c, r) === CONFIG.TILE_TYPES.LAYER_2 && this.isFootprintValid(c - cl.left, r + top, cl.left + cl.right + 1, cl.down - top + 1)) { n.site = [c, r]; break; }
            }
        }
        return n.site;
    }
    /* the anchor of a region's cleared site ([col, row]) or null: the cell `_ANYWHERE`'s region rules pick (or, where its ground is not level, the
       first of up to 24 others round it in the region's middle half that is), if the region's chance says so */
    _regionSite(rule, i, rx, ry, biomeId) {
        if (this.terrain.land) {
            const S = rule.region, n = this.terrain.land.placesIn(LAND_SITES[rule.id], rx * S, ry * S, rx * S + S - 1, ry * S + S - 1).find((p) => p.biome === biomeId && this._landSite(rule, p));
            return n ? n.site : null;
        }
        const key = `${rule.id}:${rx},${ry}`;
        if (!this._sites) this._sites = new Map();
        if (this._sites.has(key)) return this._sites.get(key);
        const S = rule.region, m = Math.floor(S / 4), span = S - 2 * m;
        const pc = rx * S + m + Math.floor(this.pseudoRandom(rx * 71 + i * 3 + 1300, ry * 73 + 1300) * span);
        const pr = ry * S + m + Math.floor(this.pseudoRandom(rx * 79 + 1400, ry * 83 + i * 5 + 1400) * span);
        let site = null;
        if (this.pseudoRandom(rx * 89 + 1500, ry * 97 + i * 7 + 1500) < rule.chance) {
            const def = MAP_OBJECTS_DEFINITIONS[rule.id], cl = def.clearance;
            const top = Math.min(0, ...(def.hitboxes || [def.hitbox || { yOffset: 0 }]).map((h) => h.yOffset || 0));
            const fits = (c, r) => this.getBiomeAt(c, r).id === biomeId && this.getTileAt(c, r) === CONFIG.TILE_TYPES.LAYER_2
                && this.isFootprintValid(c - cl.left, r + top, cl.left + cl.right + 1, cl.down - top + 1);
            // the picked cell, else the first of a ring of others round it (a big footprint seldom finds level ground at one given cell), all in the middle half
            const step = Math.max(8, Math.floor(span / 6));
            const tries = [[0, 0]];
            for (let d = 1; d <= 2; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d) tries.push([dx * step, dy * step]);
            for (const [dx, dy] of tries) {
                const c = pc + dx, r = pr + dy;
                if (c < rx * S + m || c >= rx * S + S - m || r < ry * S + m || r >= ry * S + S - m) continue;
                if (fits(c, r)) { site = [c, r]; break; }
            }
        }
        this._sites.set(key, site);
        return site;
    }
    /* Cave mouths: a CAVE_ENTRANCE (3 x 3 cells) is painted into a straight, south-facing cliff face. `col, row` is its anchor, the left cell of the ground row
       in front of the face, and the doorway is the middle cell (col + 1, row). The face is two cells tall, so that the whole mouth is in the rock: only a bluff's
       (bluffs.js) will do. Above the ground lie the foot of the face, the one-row step it runs down over and the bluff's last row. (A world begun before there
       were bluffs keeps its caves, in faces one cell tall.) The biome decides how often through a spawn rule at the end of its LAYER_2 list ({ chance: 0.5, id: 'CAVE_ENTRANCE' }: the share of fitting cliff faces that get a mouth).
       Only every 4th column can be an anchor, so two mouths never overlap. */
    _isCaveMouth(col, row) {
        if (gameState.world.isInterior || (col & 3) !== 0) return false;
        const key = this._s(col, row);
        this._mouthCache = this._mouthCache || new Map();
        if (this._mouthCache.has(key)) return this._mouthCache.get(key);
        const ok = this._caveMouthOk(col, row);
        this._mouthCache.set(key, ok);
        return ok;
    }
    _caveMouthOk(col, row) {
        const L2 = this.TILES.LAYER_2;
        const tile = this.getTileAt(col, row);
        const g = this.getElevation(col, row);
        const tall = this.terrain.tallTerrain !== false;
        if (tall && !(this.terrain.land || this.terrain.bluffs).caveAt(col, row)) return false;
        if (g < 2 || (tile !== L2 && !isPlateau(tile))) return false; // the ground, or the top of a lower cliff level (not dirt, water or void)
        for (let dc = 0; dc < 3; dc++) {
            const c = col + dc;
            // rows from the plateau down: plateau, plateau edge (the face hangs under it), face, ground in front, one more row of ground
            if (this.getElevation(c, row - 1) !== g || this.getElevation(c, row - 2) !== g + 1 || this.getElevation(c, row - 3) !== (tall ? g + 2 : g + 1) || (tall && this.getElevation(c, row - 4) !== g + 2) || this.getElevation(c, row + 1) !== g) return false;
            if (this.getTileAt(c, row) !== tile || this.getTileAt(c, row - 1) !== tile || this.getTileAt(c, row + 1) !== tile) return false;
        }
        const biome = this.getBiomeAt(col, row);
        const rule = (biome.mapObjects && biome.mapObjects[L2] || []).find((r) => r.id === 'CAVE_ENTRANCE');
        if (!rule || !tall && this.pseudoRandom(col * 3 + 7, row * 5 + 11) >= rule.chance) return false; // the biome's `chance` is the share of fitting cliff faces that get a mouth
        for (let dc = 0; dc < 3; dc++) {
            const c = col + dc;
            if (this.getBiomeAt(c, row).id !== biome.id) return false;
            if (!this.isBlockedByFace(c, row - 1) || !this.isCliffFace(c, row - 2) || this.isBlockedByFace(c, row) || this.isCliffFace(c, row)) return false;
            if (this.isBiomeEdge(c, row) || this.isBiomeEdge(c, row + 1)) return false;
            for (let r = row - 3; r <= row + 1; r++) {
                if (this._nearStair(c, r)) return false;
                if (this.terrain.castles && this.terrain.castles.isCastleCell(c, r)) return false;   // never painted into a castle's walls
                if (gameState.world.changes && gameState.world.changes[this._s(c, r)] !== undefined) return false;
            }
        }
        return true;
    }
    /* a cell where another object would stand in front of a cave mouth or hide it: next to the mouth, or on the three rows in front of it */
    _nearCaveMouth(col, row) {
        for (let dr = 0; dr <= 2; dr++)
            for (let a = (col - 2) & ~3; a <= col + 2; a += 4)
                if (a >= col - 2 && this._isCaveMouth(a, row - dr)) return true;
        return false;
    }
    createObjectInstance(col, row, id) {
        const biome = this.getBiomeAt(col, row);
        return mapObjectFactory.create(id, col, row, biome);
    }
    /* Containers you search (crate, wardrobe, sacks) stay where they are; the search is remembered in gameState.world.changes (so it is saved)
       under "searched:<cell key>", the cell key being the same one the object's own changes use (interiors included). */
    isSearched(col, row) {
        return gameState.world.changes?.['searched:' + this._s(col, row)] === true;
    }
    markSearched(col, row) {
        if (!gameState.world.changes) gameState.world.changes = {};
        gameState.world.changes['searched:' + this._s(col, row)] = true;
        reportChange('searched:' + this._s(col, row), true);
    }
    /* Respawning: a tree you cut, a herb you picked... is remembered in gameState.world.changes like any other change, and `scheduleRespawn` writes beside it
       "respawn:<the same key>" = the in-game day it comes back (the day counter is saved with the world, so this is saved too). `expireRespawns` forgets every
       change whose day has come, so the world generates that cell as it first did, and unloads the chunks that held them so the change shows up at once.
       Only the open world respawns (the keys of a house or cave start with INT_). */
    scheduleRespawn(col, row, days, prefix = '') {
        if (gameState.world.isInterior || !(days > 0)) return;
        if (!gameState.world.changes) gameState.world.changes = {};
        const cellKey = prefix + this._s(col, row);
        gameState.world.changes['respawn:' + cellKey] = (gameState.world.day || 1) + days;
        reportChange('respawn:' + cellKey, gameState.world.changes['respawn:' + cellKey]);
    }

    /**
     * A change another player made (worldSync): written into gameState.world.changes (value undefined = the change is gone), and the chunk
     * that holds the cell is dropped so it is built again with the change in it, if that chunk is part of the map this player is on.
     */
    applyRemoteChange(key, value) {
        if (typeof key !== 'string' || !key) return;
        if (!gameState.world.changes) gameState.world.changes = {};
        if (value === undefined || value === '__deleted__') delete gameState.world.changes[key];
        else gameState.world.changes[key] = value;
        const cell = key.replace(/^(searched|respawn):/, '');
        const m = /^(?:INT_(.+)_)?(-?\d+),(-?\d+)$/.exec(cell);
        if (!m) return;
        const interiorId = m[1] || null;
        const here = gameState.world.isInterior ? String(gameState.world.interiorId || '') : null;
        if ((interiorId === null && here === null) || (interiorId !== null && here === interiorId)) {
            this._unloadChunk(Math.floor(+m[2] / this.CHUNK_SIZE) + ',' + Math.floor(+m[3] / this.CHUNK_SIZE));
        }
    }
    expireRespawns() {
        if (gameState.world.isInterior) return 0;
        const changes = gameState.world.changes;
        if (!changes) return 0;
        const today = gameState.world.day || 1;
        let expired = 0;
        const reload = new Set();
        for (const key of Object.keys(changes)) {
            if (!key.startsWith('respawn:')) continue;
            if (changes[key] > today) continue;
            const cellKey = key.slice('respawn:'.length);
            delete changes[key];
            delete changes[cellKey];
            expired++;
            const m = /(-?\d+),(-?\d+)$/.exec(cellKey);
            if (m && !cellKey.startsWith('INT_')) reload.add(Math.floor(+m[1] / this.CHUNK_SIZE) + ',' + Math.floor(+m[2] / this.CHUNK_SIZE));
        }
        for (const chunkKey of reload) this._unloadChunk(chunkKey);
        return expired;
    }
    /** A change that is not an object on a cell (what a grave holds, see world/graves.js): kept in the world's changes and sent to the other players.
     *  undefined removes it. */
    setChange(key, value) {
        if (!gameState.world.changes) gameState.world.changes = {};
        if (value === undefined) delete gameState.world.changes[key]; else gameState.world.changes[key] = value;
        reportChange(key, value === undefined ? '__deleted__' : value);
    }

    modifyWorld(col, row, newValue, explicitMapId = null) {
        this._writeGenerated(col, row, newValue, explicitMapId);
        reportChange(this._s(col, row, explicitMapId), newValue === undefined ? '__deleted__' : newValue);
    }
    /** What the world's own building writes (a village, a fort, a castle): the same as modifyWorld, but not sent to the other players, whose browsers
     *  build the very same thing from the same seed. (Sent, one village was some 6,700 messages, and it emptied cells of the others' own copy.) */
    _writeGenerated(col, row, newValue, explicitMapId = null) {
        const key = this._s(col, row, explicitMapId);
        gameState.world.changes[key] = newValue;
        if (this.objects.has(key)) {
            const oldObj = this.objects.get(key);
            let activeHitboxes = [];
            if (oldObj.hitboxes && Array.isArray(oldObj.hitboxes)) {
                activeHitboxes = oldObj.hitboxes;
            } else if (oldObj.hitbox) {
                activeHitboxes = [oldObj.hitbox];
            }
            for (const hb of activeHitboxes) {
                for (let hr = 0; hr < hb.h; hr++) {
                    for (let hc = 0; hc < hb.w; hc++) {
                        const targetKey = this._s(col + hb.xOffset + hc, row + hb.yOffset + hr, explicitMapId);
                        this._collisionMap.delete(targetKey);
                    }
                }
            }
            this.objects.delete(key);
        }
    }
    getObjectAt(col, row) {
        this.ensureChunkLoaded(col, row);
        this.ensureChunkLoaded(col - 2, row); // an object anchored in the chunk to the left (a cave mouth's doorway is one cell right of its anchor)
        const obj = this._collisionMap.get(this._s(col, row)) || null;
        return obj && this._hiddenByWeather(obj) ? null : obj;
    }
    getSolidObjectAt(col, row) {
        let obj = this.getObjectAt(col, row);
        if (!obj && this.terrain.land && !inPaludis(col, row)) {   // a wood is shut: between two of its rows of trees, under the boughs of the one in front
            const a = this.terrain.land.boughAt(col, row);
            if (a) { obj = this.getObjectAt(a[0], a[1]); if (obj && obj.isGround) obj = null; }
        }
        return obj && obj.isSolid !== false && !obj._away ? obj : null;   // (_away: walked off, or dead, in the encounter that is on: screens/encounter/mapScene.js)
    }
    /* Whether a castle's gate is shut (its gatehouse showing the portcullis down, the way through barred). 'outer': every way into a castle, shut
       before act CASTLE_SITES.OPEN_ACT when GATES_SHUT; 'inner': the inner ward's gate at (col, row), shut when INNER_SHUT until openInnerGate.
       Both open for now (act 3 is not in the game yet). */
    castleGatesShut(kind = 'outer', col = 0, row = 0) {
        if (kind === 'inner') return CASTLE_SITES.INNER_SHUT && !this._innerOpened(col, row);
        return CASTLE_SITES.GATES_SHUT && ActSystem.getAct() < CASTLE_SITES.OPEN_ACT;
    }
    _innerOpened(col, row) {
        const site = this.terrain.castles && this.terrain.castles.siteAt(col, row);
        return !!site && !!(gameState.world.castleGatesOpened || {})[site.id];
    }
    /* Opens the inner gate of the castle at (col, row) for good (an encounter at the gate calls this). */
    openInnerGate(col, row) {
        const site = this.terrain.castles && this.terrain.castles.siteAt(col, row);
        if (!site) return false;
        if (!gameState.world.castleGatesOpened) gameState.world.castleGatesOpened = {};
        gameState.world.castleGatesOpened[site.id] = true;
        return true;
    }
    /* ---- natural bridges (bridgeSites.js) -------------------------------------------------------------------------------------
       A pass is walked beneath its deck. `under` is whose level the walker is on there; a caller that does not say (a wanderer) never goes under. */
    _bridges() {
        const t = this.terrain;
        return (t && (t.bridges || (t.castles && t.castles.bridges))) || null;   // (a cave has its own: caveHeights.js)
    }
    passAt(col, row) {
        const b = this._bridges();
        return b ? b.passAt(col, row) : null;
    }
    /* ground a natural bridge keeps bare (nothing grows there) */
    _bridgeClear(col, row) {
        const b = this._bridges();
        return !!b && b.clearAt(col, row);
    }
    /* is the walker beneath the deck once they have stepped from one cell to the next? */
    underAfter(fromCol, fromRow, toCol, toRow, under) {
        const to = this.passAt(toCol, toRow);
        if (!to) return false;
        return this.passAt(fromCol, fromRow) === to ? !!under : this.getElevation(fromCol, fromRow) <= CONFIG.TILE_DEPTH[this.TILES.LAYER_2];
    }
    /* the level a walker stands on */
    levelOf(col, row, under) {
        return under && this.passAt(col, row) ? CONFIG.TILE_DEPTH[this.TILES.LAYER_2] : this.getElevation(col, row);
    }
    /* a step beneath a deck, into it or out of it: true / false, or null when it is none of these (the usual rules) */
    _passMove(fromCol, fromRow, toCol, toRow, direction, under) {
        if (under === undefined) return null;
        const from = this.passAt(fromCol, fromRow), to = this.passAt(toCol, toRow);
        const isUnder = !!from && under;
        if (!isUnder && (!to || !this.underAfter(fromCol, fromRow, toCol, toRow, under))) return null;
        if (from === to) return true;
        // in and out only at its two ends: north and south, or under a deck that runs that way itself, west and east
        const along = direction === 'LEFT' || direction === 'RIGHT';
        if (along !== ((to || from).dir === 'NS')) return false;
        if (to) return !from;
        return this.getElevation(toCol, toRow) > 0 && this.getElevation(toCol, toRow) <= CONFIG.TILE_DEPTH[this.TILES.LAYER_2]
            && !this.isBlockedByFace(toCol, toRow) && !this.getSolidObjectAt(toCol, toRow);
    }
    canMove(fromCol, fromRow, toCol, toRow, direction, under = undefined) {
        const below = this._passMove(fromCol, fromRow, toCol, toRow, direction, under);
        if (below !== null) return below;
        const gateKind = this.terrain.castles ? this.terrain.castles.gateKindAt(toCol, toRow) : null;
        if (gateKind && this.castleGatesShut(gateKind, toCol, toRow)) return false;   // a castle's gate, its portcullis down
        const fromElev = this.getElevation(fromCol, fromRow);
        const toElev = this.getElevation(toCol, toRow);
        if (toElev === -999) return false;
        const land = this.terrain.land;
        if (land && land.bluffBars(fromCol, fromRow, toCol, toRow)) return false;   // up or down a bluff over water
        // terrain stairs / ramps (terrain.getStairAt): a move along the stair's axis that starts or ends on one of its cells is allowed
        const fromCell = this._stairCell(fromCol, fromRow);
        const toCell = this._stairCell(toCol, toRow);
        const fromStair = fromCell && fromCell.t === 'W' ? fromCell.st : null;
        const toStair = toCell && toCell.t === 'W' ? toCell.st : null;
        if (toCell && toCell.t === 'R') return false;
        if (fromCell && toCell && fromCell.st === toCell.st) {
            const a = fromCell.t, b = toCell.t;
            // inside one stair: the walkway connects to its neighbours (side to side too), to the open ground F beside it and to the low ground G of the
            // notch; G and T are cut off from each other, and T (the plateau strip under the notch) from the walkway
            if (a === 'W' || b === 'W') return a === 'T' || b === 'T' ? false : !this.getSolidObjectAt(toCol, toRow);
            if ((a === 'G') !== (b === 'G')) {
                // the one exception: the plateau cell at the head of the side-view stair (the top corner of the piece, drawn as the first pillar) leads straight down into
                // the upper notch row below it, and back up
                const tCell = a === 'T' ? fromCell : toCell, tc = a === 'T' ? fromCol : toCol, tr = a === 'T' ? fromRow : toRow;
                return (a === 'T' || b === 'T') && fromCol === toCol && tr === tCell.st.oy && tc === tCell.st.ox + tCell.st.mask[0].indexOf('T') && !this.getSolidObjectAt(toCol, toRow);
            }
        }
        // the G cell in the head column of a side-view stair (the column drawn as the first pillar, the one next to the plateau) is level with the plateau
        // beside it: it is entered from, and left to, that plateau cell in the same row (the stair's other G cells stay cut off from the plateau)
        if (toCell && toCell.t === 'G' && !fromCell && fromRow === toRow && fromElev === toElev && toCol === toCell.st.ox + toCell.st.mask[0].indexOf('T') && Math.abs(fromCol - toCol) === 1 && fromCol !== toCol + (toCell.st.mask[0].indexOf('T') === 0 ? 1 : -1))
            return !this.isBlockedByFace(fromCol, fromRow) && !this.isCliffFace(fromCol, fromRow) && !this.getSolidObjectAt(toCol, toRow);
        if (fromCell && fromCell.t === 'G' && !toCell && fromRow === toRow && fromElev === toElev && fromCol === fromCell.st.ox + fromCell.st.mask[0].indexOf('T') && Math.abs(fromCol - toCol) === 1 && toCol !== fromCol + (fromCell.st.mask[0].indexOf('T') === 0 ? 1 : -1))
            return !this.isBlockedByFace(toCol, toRow) && !this.isCliffFace(toCol, toRow) && !this.getSolidObjectAt(toCol, toRow);
        // low ground G inside a notch: entered from, and left to, the lower ground in front of the notch only (never the plateau)
        if (toCell && toCell.t === 'G' && !(fromCell && fromCell.st === toCell.st)) return fromElev > 0 && fromElev < toElev && !fromCell && !this.getSolidObjectAt(toCol, toRow);
        if (fromCell && fromCell.t === 'G' && !(toCell && toCell.st === fromCell.st)) return !toCell && toElev > 0 && toElev < fromElev && !this.getSolidObjectAt(toCol, toRow);
        // the stair is walled in on both sides: from outside, or off the stair, only its own axis can be used
        if ((toStair && !toStair.dirs.includes(direction)) || (fromStair && !fromStair.dirs.includes(direction))) return false;
        if ((fromStair && fromStair.dirs.includes(direction)) || (toStair && toStair.dirs.includes(direction))) {
            return !this.getSolidObjectAt(toCol, toRow);
        }
        const depthL1 = CONFIG.TILE_DEPTH[this.TILES.LAYER_1] || 1;
        const depthL2 = CONFIG.TILE_DEPTH[this.TILES.LAYER_2] || 2;
        const isDirtToGrass = (fromElev === depthL1 && toElev === depthL2) || (fromElev === depthL2 && toElev === depthL1);
        if (fromElev !== toElev && !isDirtToGrass) return false;
        if (this.isBlockedByFace(toCol, toRow)) return false;
        // the lip of a south-facing cliff (the last row of a plateau, whose rock face is drawn in it) is not ground to stand on
        if (this.isCliffFace(toCol, toRow)) return false;
        if (this.getSolidObjectAt(toCol, toRow)) return false;
        return true;
    }
    findSpawnPoint() {
        if (gameState.world.isInterior) {
            if (this.terrain.getEntrySpawnPoint) {
                return this.terrain.getEntrySpawnPoint();
            }
            for (let r = 2; r < 20; r++) {
                for (let c = 2; c < 20; c++) {
                    if (this.isTileFree(c, r)) return { col: c, row: r };
                }
            }
            return { col: 4, row: 4 };
        }
        // every game starts in the plains, well inside them: the nearest such spot to the middle of the world, then the nearest free flat tile to it
        const centre = this._plainsHeart();
        let radius = 0;
        while (radius < 500) {
            for (let r = -radius; r <= radius; r++) {
                for (let c = -radius; c <= radius; c++) {
                    if (Math.abs(r) !== radius && Math.abs(c) !== radius) continue;
                    const col = centre.col + c, row = centre.row + r;
                    if (this.isTileFree(col, row) && this.getElevation(col, row) === 1) {
                        return { col, row };
                    }
                }
            }
            radius++;
        }
        return { col: centre.col, row: centre.row };
    }

    /* The spot nearest the middle of the world (0, 0) that is plains and still plains 90 tiles away in every direction: the
       middle of a stretch of plains, so a new game never opens on the edge of the desert or the snow. Searched in rings 16 tiles apart. */
    _plainsHeart() {
        const DEPTH = 90, STEP = 16, MAX = 4000;
        const plains = (c, r) => { const b = this.terrain.getBiomeAt(c, r); return !!b && b.id === 'PLAINS'; };
        const deep = (c, r) => {
            if (!plains(c, r)) return false;
            for (const dist of [DEPTH / 2, DEPTH]) {
                for (let a = 0; a < 16; a++) {
                    const ang = a * Math.PI / 8;
                    if (!plains(c + Math.round(Math.cos(ang) * dist), r + Math.round(Math.sin(ang) * dist))) return false;
                }
            }
            return true;
        };
        for (let ring = 0; ring <= MAX; ring += STEP) {
            for (let r = -ring; r <= ring; r += STEP) {
                for (let c = -ring; c <= ring; c += STEP) {
                    if (Math.abs(r) !== ring && Math.abs(c) !== ring) continue;
                    if (deep(c, r)) return { col: c, row: r };
                }
            }
        }
        return { col: 0, row: 0 };
    }
    isTileFree(col, row) {
        const tileId = this.getTileAt(col, row);
        if (tileId === this.TILES.LAYER_0) return false;
        if (isPlateau(tileId) || this._onLakeIce(col, row)) return false;
        if (this.isBlockedByFace(col, row) || this.isBiomeEdge(col, row)) return false;
        if (this.getSolidObjectAt(col, row)) return false;
        return true;
    }
    /* the same for a tree in the Marionette Forest's swamp, where moss and mud are one ground */
    _mireFits(col, row, w, h) {
        for (let r = row; r < row + h; r++) for (let c = col; c < col + w; c++) if (gameState.world.changes[this._s(c, r)] !== undefined || !this.terrain.land.mireAt(c, r)
            || this._nearStair(c, r) || this.isBlockedByFace(c, r)) return false;
        return true;
    }
    isFootprintValid(col, row, w, h) {
        const elev = this.getElevation(col, row);
        if (elev <= 0) return false;
        for (let r = row; r < row + h; r++) {
            for (let c = col; c < col + w; c++) {
                const key = this._s(c, r);
                if (gameState.world.changes[key] !== undefined) return false;
                if (this._nearStair(c, r) || this._onLakeIce(c, r) || this._bridgeClear(c, r)) return false;
                if (c === col && r === row) continue;
                if (this.getElevation(c, r) !== elev) return false;
                if (this.isBlockedByFace(c, r)) return false;
                if (this.isCliffFace(c, r)) return false;
                if (this.isBiomeEdge(c, r)) return false;
            }
        }
        return true;
    }
    getLightObjects(camera, canvasWidth, canvasHeight) {
        const TILE_SIZE = CONFIG.TILE_SIZE;
        const scale = CONFIG.GAME_SCALE || 1;
        const LIGHT_PAD = 15;
        const startCol = Math.floor(camera.x / TILE_SIZE) - LIGHT_PAD;
        const endCol = startCol + Math.ceil(canvasWidth / scale / TILE_SIZE) + LIGHT_PAD * 2;
        const startRow = Math.floor(camera.y / TILE_SIZE) - LIGHT_PAD;
        const endRow = startRow + Math.ceil(canvasHeight / scale / TILE_SIZE) + LIGHT_PAD * 2;
        const lightObjects = [];
        for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
                const obj = this.getObject(c, r);
                if (obj && ((obj.light && obj.light.hasLight) || obj.lights)) lightObjects.push(obj);   // `lights`: a lit window, a chimney (the workshop)
            }
        }
        return lightObjects;
    }
    getElevation(col, row) {
        const id = this.getTileAt(col, row);
        if (id === this.TILES.LAYER_0) return -999;
        return CONFIG.TILE_DEPTH[id] || 0;
    }
    /* How many tiles below a cliff-level tile its rock face hangs (the generated cliff tilesets draw a 1-tile face). */
    getWallFaceDepth(tileId) {
        return isPlateau(tileId) ? 1 : 0;
    }
    /* Ice underfoot (the ice caves' floor, CaveGenerator.isIce; a frozen lake, TerrainGenerator.isIce): a step onto it slides on (OverworldController.continueSlide). */
    isIce(col, row) {
        return !!(this.terrain && this.terrain.isIce && this.terrain.isIce(col, row));
    }
    /* The shallows of the sea, a river, a bog or a crater's pool: walked through, legs in the water (BlobTerrainRenderer.wading draws it) */
    isWater(col, row) {
        const biome = this.getBiomeAt(col, row), T = this.TILES;
        if (!(biome && biome.blobTileset && biome.blobTileset.sea) || this.isIce(col, row)) return false;
        const id = this.getTileAt(col, row);
        return id === T.LAYER_1 || id === T.LAYER_0;
    }
    /* the ice of a frozen lake outdoors (frozenLakes.js): nothing is put down there */
    _onLakeIce(col, row) {
        return !!(this.terrain && this.terrain.frozen) && this.terrain.isIce(col, row);
    }
    isBlockedByFace(col, row) {
        if (this.terrain && this.terrain.isDoorway && this.terrain.isDoorway(col, row)) return false; // the doorway of a cave mouth in an interior's rim
        const myElev = this.getElevation(col, row);
        const check = (rOffset, depthReq) => {
            const nTile = this.getTileAt(col, row - rOffset);
            return this.getElevation(col, row - rOffset) > myElev && this.getWallFaceDepth(nTile) >= depthReq;
        };
        return check(1, 1) || check(2, 2);
    }
    isCliffFace(col, row) {
        const elev = this.getElevation(col, row);
        if (elev <= 0) return false;
        if (this.terrain.land && this.terrain.land.bluffFace(col, row)) return true;   // (a bluff over water)
        const depth = this.getWallFaceDepth(this.getTileAt(col, row));
        for (let i = 1; i <= depth; i++) {
            if (this.getElevation(col, row + i) < elev) return true;
        }
        return false;
    }
    isBiomeEdge(col, row) {
        const myBiomeId = this.getBiomeAt(col, row).id;
        const myD = CONFIG.TILE_DEPTH[this.getTileAt(col, row)] || 0;
        const check = (c, r) => {
            return (CONFIG.TILE_DEPTH[this.getTileAt(c, r)] || 0) < myD || this.getBiomeAt(c, r).id !== myBiomeId;
        };
        return check(col, row - 1) || check(col + 1, row) || check(col, row + 1) || check(col - 1, row);
    }
    pseudoRandom(col, row) {
        const dot = col * 12.9898 + row * 78.233 + this.seed;
        const sin = Math.sin(dot) * 43758.5453;
        return sin - Math.floor(sin);
    }
}


/* The village planner, the fort planner and the structure spawner are methods of the WorldManager that live in files of their own (see their headers). */
for (const part of [VillagePlanner, StructureSpawner, FortPlanner]) {
    for (const name of Object.getOwnPropertyNames(part.prototype)) {
        if (name !== 'constructor') Object.defineProperty(WorldManager.prototype, name, Object.getOwnPropertyDescriptor(part.prototype, name));
    }
}
