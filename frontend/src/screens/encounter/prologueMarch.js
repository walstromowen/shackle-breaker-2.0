/* The prologue's own piece of the Blighted March (convoyScene.js walks the convoy through it): a road running south between ledges, dead trees, a graveyard and an
   old battlefield. It is laid out here, the same in every game, and no part of any world; but it is made of the March's own ground and objects (biome
   CAPITAL_BLIGHT) and drawn by the overworld's own renderers (MapRenderer, WeatherRenderer, LightingRenderer), so it looks as the March does, in its storm, at night.
   Cells as everywhere: a tile is 32 px, the road's middle is at column 0, rows grow southwards. After ROWS rows it begins again: the road has no end. */
import { CONFIG } from '../../../../shared/core/constants.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { biomeFactory } from '../../../../shared/world/biomeFactory.js';
import { mapObjectFactory } from '../../../../shared/world/mapObjectsFactory.js';

export const ROWS = 64;
const SIDE = 24;                                         // how far from the road anything stands
const { LAYER_1: DIRT, LAYER_2: GRASS } = CONFIG.TILE_TYPES;

// the ledges, [west, north, east, south], and the ones standing on them; the bare patches, [column, row, half width, half height]
const LEDGES = [[-24, 2, -8, 9], [-24, 10, -12, 14], [9, 18, 24, 26], [12, 27, 24, 31], [-24, 34, -10, 40], [-24, 41, -14, 44], [8, 48, 24, 54], [13, 55, 24, 59]];
const UPPER = [[-24, 4, -13, 7], [14, 20, 24, 24], [-24, 36, -15, 38], [15, 50, 24, 53]];
const BARE = [[8, 12, 3, 2], [-8, 30, 2.6, 2], [9, 35, 3.4, 1.8], [-9, 58, 3, 2.2]];

// what stands there: [id, column, row] (an object's cell is its bottom left one)
const PLACED = [
    ['TOMBSTONE', 7, 4], ['TOMBSTONE', 9, 4], ['TOMBSTONE', 11, 5], ['TOMBSTONE', 8, 7], ['TOMBSTONE', 10, 8], ['BONE_PILE', 8, 5], ['BONE_PILE', 9, 8], ['BONE_PILE', 6, 7], ['BOULDER_2', 12, 8],
    ['AFTERMATH_REMAINS', -8, 51], ['FALLEN_SOLDIER_9', -7, 48], ['FALLEN_SOLDIER_3', -11, 50], ['FALLEN_SOLDIER_12', -12, 54], ['FALLEN_SOLDIER_6', -7, 54], ['BONE_PILE', -9, 53], ['BONE_PILE', -10, 48],
    ['DEAD_TREE', -8, 1], ['DEAD_TREE', -7, 13], ['DEAD_TREE', -10, 17], ['DEAD_TREE', 5, 15], ['DEAD_TREE', 5, 22], ['DEAD_TREE', -8, 21], ['DEAD_TREE', 6, 30], ['DEAD_TREE', -7, 34], ['DEAD_TREE', 5, 44], ['DEAD_TREE', -9, 45], ['DEAD_TREE', 7, 61], ['DEAD_TREE', -7, 61]
];
// and what lies about, as thick as on the map: [share of the cells, ids]
const STREWN = [[0.055, ['DEAD_TREE']], [0.07, ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3']], [0.082, ['STICK']], [0.092, ['BOULDER_1', 'BOULDER_2']], [0.097, ['BONE_PILE']]];

const mod = (n, m) => ((n % m) + m) % m;
const roll = (c, r, k) => { let h = Math.imul(c + 911, 374761393) ^ Math.imul(r + 127, 668265263) ^ Math.imul(k + 13, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };   // (always the same for a cell)
const inside = (boxes, c, r) => boxes.some(([w, n, e, s]) => c >= w && c <= e && r >= n && r <= s);
const about = (spots, c, r) => spots.some(([x, y, w, h]) => ((c - x) / w) ** 2 + ((r - y) / h) ** 2 < 1);

/** The land: what WorldManager answers the renderers, for this place alone. */
export class PrologueMarch {
    constructor() {
        this.seed = 1;
        this.terrain = { overrideVersion: 0, getStairAt: () => null };
        this.biome = biomeFactory.getBiome('CAPITAL_BLIGHT');
        this.laid = this.layOut();
        this.stretches = new Map();                      // each time the road comes round again: its objects
        this.near = []; this.from = null;
    }

    onRoad(c, r) {
        const bend = Math.sin(r / ROWS * Math.PI * 2) * 0.7 + Math.sin(r / ROWS * Math.PI * 6) * 0.4;
        return Math.abs(c + 0.5 - bend) < 4 + (roll(c > 0 ? 1 : 0, r >> 1, 7) - 0.5) * 1.4;
    }
    getTileAt(col, row) {
        const r = mod(row, ROWS);
        if (inside(UPPER, col, r)) return CONFIG.TILE_TYPES.LAYER_4;
        if (inside(LEDGES, col, r)) return CONFIG.TILE_TYPES.LAYER_3;
        return this.onRoad(col, r) || about(BARE, col, r) ? DIRT : GRASS;
    }
    getBiomeAt() { return this.biome; }

    /** where everything stands along one stretch: { id, c, r } */
    layOut() {
        const out = [], taken = new Set(), at = (c, r) => c * 1000 + mod(r, ROWS), level = (c, r) => this.getTileAt(c, r);
        const claim = (c, r, w, h) => { for (let y = r - h + 1; y <= r; y++) for (let x = c; x < c + w; x++) taken.add(at(x, y)); };
        const put = (id, c, r) => { out.push({ id, c, r }); if (id === 'DEAD_TREE') claim(c - 1, r + 1, 5, 4); else claim(c, r, id.startsWith('FALLEN') ? 2 : 1, id.startsWith('FALLEN') ? 2 : 1); };
        for (const p of PLACED) put(...p);
        const flat = (c, r) => level(c, r) >= GRASS && level(c, r - 1) <= level(c, r) && level(c, r + 1) === level(c, r) && level(c - 1, r) === level(c, r) && level(c + 1, r) === level(c, r);
        for (let r = 0; r < ROWS; r++) for (let c = -SIDE; c <= SIDE; c++) {
            const n = roll(c, r, 1), kind = STREWN.find(([share]) => n < share); if (!kind) continue;
            const id = kind[1][Math.floor(roll(c, r, 2) * kind[1].length)], tree = id === 'DEAD_TREE';
            if (tree ? Math.abs(c + 1.5) < 6.5 || !flat(c + 1, r) || taken.has(at(c, r)) || taken.has(at(c + 1, r)) || taken.has(at(c + 2, r)) : !flat(c, r) || taken.has(at(c, r)) || (Math.abs(c + 0.5) < 5)) continue;
            put(id, c, r);
        }
        return out;
    }
    stretch(n) {
        let s = this.stretches.get(n);
        if (!s) {
            s = { list: [], at: new Map() };
            for (const { id, c, r } of this.laid) { const o = mapObjectFactory.create(id, c, r + n * ROWS, this.biome); if (o) { s.list.push(o); s.at.set(c * 1000 + r, o); } }
            if (this.stretches.size > 6) this.stretches.clear();
            this.stretches.set(n, s);
        }
        return s;
    }
    /** the rows in view: only what stands near them is handed to the renderers */
    look(r0, r1) {
        const a = Math.floor((r0 - 10) / ROWS), b = Math.floor((r1 + 10) / ROWS);
        if (this.from === `${a},${b}`) return;
        this.from = `${a},${b}`; this.near = [];
        for (let n = a; n <= b; n++) this.near.push(...this.stretch(n).list);
    }
    getActiveObjects() { return this.near; }
    getObject(col, row) { return this.stretch(Math.floor(row / ROWS)).at.get(col * 1000 + mod(row, ROWS)) || null; }
    getTileData(col, row) { return { id: this.getTileAt(col, row), object: this.getObject(col, row), objectSheetId: this.biome.objectSheetId }; }
    getLightObjects() { return []; }
    passAt() { return null; }
}

const NIGHT = { r: 15, g: 15, b: 20, a: 1 };             // the map's own night (TimeSystem's palette): black, but for the lights that are carried through it
const OVERHEAD = { FIRST: [1.2, 2.5], GAP: [5, 10], FAR: 0.55, LOUD: 1.35 };   // right over them: a strike every few seconds, near, its thunder never long gone
const STORM = { id: 'THUNDERSTORM', visualEffect: 'particle_rain', intensity: 1 };

/** The overworld's picture of it, by renderers of the overworld's own kinds, made for this (SceneManager: `makeRenderers()` gives { config, map, rain, night }, the
 *  config theirs alone). `drawMan(entity)` draws whoever walks there (entity.man), among the trees and behind them. */
export class MarchMap {
    constructor(makeRenderers, drawMan) {
        Object.assign(this, makeRenderers());
        this.march = new PrologueMarch();
        this.map.drawEntity = drawMan;
        this.rain.storm = OVERHEAD;
        this.rain.renderIntensity = 1;                   // (it has been raining for ever)
        this.clock = 0;
    }
    /** what the storm's renderers read off the world, while they work */
    inStorm(work) {
        const w = gameState.world, was = [w.currentWeather, w.isInterior, w.currentBiome];
        w.currentWeather = STORM; w.isInterior = false; w.currentBiome = 'CAPITAL_BLIGHT';
        try { work(); } finally { [w.currentWeather, w.isInterior, w.currentBiome] = was; }
    }
    update(dt, x, y) { this.clock += dt; if (dt > 0) this.inStorm(() => this.rain.update(dt, { x: x * this.map.resScale, y: y * this.map.resScale })); }
    get zoom() { return this.config.GAME_SCALE * this.map.resScale; }
    set zoom(z) { this.config.GAME_SCALE = z / this.map.resScale; }
    /** `view`: the map pixel in the top left corner */
    show(view, walkers) {
        const T = this.config.TILE_SIZE, { map } = this, bounds = map.updateViewBounds(view);
        this.march.look(Math.floor(view.y / T), Math.ceil((view.y + map.canvas.height / this.zoom) / T));
        map.renderTerrainPass(this.march, view, bounds, this.clock);
        map.renderSortedPass(this.march, view, bounds, walkers, this.clock, 1);
        this.inStorm(() => this.rain.render(map.ctx, view, this.clock));
        this.night.flash = map.lightningLight();         // (each strike shows the whole road, and the March round it)
        this.inStorm(() => this.night.render(map.ctx, NIGHT, view, walkers, [], this.march, 1));
        map.drawLightning();
    }
}
