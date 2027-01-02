import { BaseController } from '../../engine/baseController.js';
import { events } from '../../../../shared/core/eventBus.js';
import { ExploredMap, BLOCK } from '../../../../shared/world/exploredMap.js';
import { BIOME_DEFINITIONS, layerIndex } from '../../../../shared/world/biomeDefinitions.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { asOutside, outsideSpot } from '../../../../shared/world/outside.js';
import { inNamuh } from '../../../../shared/world/namuhSites.js';
import { ActSystem } from '../../../../shared/story/actSystem.js';
import { allWaypoints, findWaypoint, planFastTravel, chargeFastTravel, waypointName, renameWaypoint } from '../../../../shared/world/waypoints.js';
import { markersOn, findMarker, addMarker, removeMarker, cycleMarkerColor, markerColor, renameMarker, MARKER_MAX, MAP_NAME_MAX, MAP_NAME_KEY_PATTERN } from '../../../../shared/world/mapMarkers.js';
import { questTargets } from '../../../../shared/world/questMarkers.js';
import { realmHomes } from '../../../../shared/world/realms.js';
import { TextEntry } from '../../../../shared/core/textEntry.js';
import { menuTop } from '../../ui/menuTabs.js';
import { UITheme } from '../../ui/UITheme.js';
import { makeNotice, noticeView } from '../../ui/notice.js';

/* WorldMapController - the world map screen (opened from the overworld menu, key N): the land the party has SEEN, north up, which can be panned and zoomed.
 * Nothing that has not been seen is on it (shared/world/exploredMap.js decides what has), the party's own spot is.
 *
 * Keys:   arrow keys / W A S D pan (hold Shift to go faster), + / - (also Q / E) or the wheel zoom, F fits everything seen, C or Space centres on the party,
 *         T (or a click on a banner) picks a waypoint, Enter (or the Fast Travel button) pays and goes to it, Esc / N / right-click leaves.
 *         Markers (world/mapMarkers.js): K, or the Add Marker button and then a click on the map, pins the tile under the pointer (with the keys, the middle of
 *         the map); a click on a pin picks it, and its Colour / Remove buttons (or Delete) change or take it away.
 *         Names: R (or the Rename button) names the picked pin or one of your own waypoints; type, Enter keeps it, Esc leaves it as it was, and an
 *         empty name gives it back its own ("Marker 3").
 * Inside: a house or a cave has the same screen with two views, World and Indoors (V, or the buttons under the title). The world's has the party at the door they came
 *         in by, and everything on it but the fast travel, which takes them being outside; the other shows this place, once its map has been read (an Interior Map).
 *         It opens on the world, or on the view last looked at in this very place.
 * While the name box is open it takes every key, so W A S D type instead of panning. The mouse can drag the map, too, and the buttons at the bottom right do the same as the keys.
 * Zoom:   a list of scales (pixels per tile), the world's down to one that shows every continent's name; the picture eases to the chosen one, keeping the point under the mouse (or the middle of the map) where it is.
 *
 * The screen is 1920 x 1080 like the others (the canvas is that size; see UITheme.backButtonBox). VIEW is the map's window. */

export const VIEW = { x: 48, y: 48, w: 1824, h: 876 };
/* The window is the whole panel: the title, the place under the pointer, the scale and the compass lie over the map. While the game menu is open its tabs
   take the top of the screen, and the window spans the same height as every other menu screen's panels (y 88 to 936). */
export function fitView() {
    const menu = !!menuTop();
    VIEW.y = menu ? 88 : 48;
    VIEW.h = (menu ? 936 : 924) - VIEW.y;
}
export const ZOOM_LEVELS = [1, 1.5, 2, 3, 4, 6, 8, 12];   // screen pixels per tile
/* From further off still, out of doors: far enough back that every continent's name is on the map at once (shared/world/realms.js realmHomes). */
export const FAR_LEVELS = [0.17, 0.3, 0.5, 0.75];
export const DEFAULT_ZOOM = 4;
const PAN_SPEED = 640;           // screen pixels per second while an arrow key is held
const PAN_FAST = 2.5;            // times faster with Shift
const EASE = 12;                 // how fast the zoom catches up with its target (per second)
const HOME_ROOM = 500;           // tiles kept in the window to either side of a continent's name, from far off (half of it above and below)
const MARGIN_TILES = 24;         // how far past the seen land the middle of the map may go (indoors)

/* The name an interior's map is shown under: its type in words ("CAVE" -> "Cave", "ABANDONED_HOUSE" -> "Abandoned House"). */
function interiorTitle(type) {
    return String(type || 'Interior').toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/* What the map shows of an interior whose map has been read: all of it. Its floor is found once, round the player (level 0 is the void
   between the rooms), and the map treats every block of that box as seen: the same shape as ExploredMap (has, hasBlock, bounds, version). */
const INTERIOR_SCAN = 140;   // tiles each way round the player: the biggest cave or catacomb fits
function interiorExtent(wm, player) {
    let minCol = Infinity, maxCol = -Infinity, minRow = Infinity, maxRow = -Infinity;
    const pc = Math.round(player.x), pr = Math.round(player.y);
    if (wm && wm.getTileAt) {
        const here = wm.getBiomeAt && wm.getBiomeAt(pc, pr), look = here && BIOME_DEFINITIONS[here.id] && BIOME_DEFINITIONS[here.id].minimap, rock = (look && look.voidFrom) || 99;
        for (let r = pr - INTERIOR_SCAN; r <= pr + INTERIOR_SCAN; r += 2) {
            for (let c = pc - INTERIOR_SCAN; c <= pc + INTERIOR_SCAN; c += 2) {
                let lv;
                try { lv = layerIndex(wm.getTileAt(c, r)); } catch (e) { lv = 0; }
                if (lv === 0 || lv >= rock) continue;   // the void
                if (c < minCol) minCol = c; if (c > maxCol) maxCol = c;
                if (r < minRow) minRow = r; if (r > maxRow) maxRow = r;
            }
        }
    }
    if (!Number.isFinite(minCol)) { minCol = maxCol = pc; minRow = maxRow = pr; }
    const b = { minCol: minCol - 2, maxCol: maxCol + 2, minRow: minRow - 2, maxRow: maxRow + 2 };
    const inBlock = (bx, by) => bx >= Math.floor(b.minCol / BLOCK) && bx <= Math.floor(b.maxCol / BLOCK) && by >= Math.floor(b.minRow / BLOCK) && by <= Math.floor(b.maxRow / BLOCK);
    return {
        version: 1,
        bounds: () => b,
        hasBlock: inBlock,
        has: (col, row) => inBlock(Math.floor(col / BLOCK), Math.floor(row / BLOCK)),
    };
}

const BUTTONS = [
    { id: 'btn_marker', label: 'Add Marker', w: 256 },
    { id: 'btn_zoom_out', label: '−', w: 76 },
    { id: 'btn_zoom_in', label: '+', w: 76 },
    { id: 'btn_center', label: 'Center', w: 190 },
    { id: 'btn_fit', label: 'Fit All', w: 190 }
];

let lastIndoors = null;   // the interior (its id) whose own map was the view last looked at

export class WorldMapController extends BaseController {
    constructor(input) {
        super(input);
        // M (the key that opened it) closes it, like Esc. The zoom and view keys are the screen's own.
        this.extraBindings = {
            KeyM: 'CANCEL',
            Equal: 'ZOOM_IN', NumpadAdd: 'ZOOM_IN', KeyE: 'ZOOM_IN',
            Minus: 'ZOOM_OUT', NumpadSubtract: 'ZOOM_OUT', KeyQ: 'ZOOM_OUT',
            KeyF: 'FIT', KeyC: 'CENTER', Space: 'CENTER', Enter: 'CENTER', KeyT: 'NEXT_WAYPOINT',
            KeyK: 'ADD_MARKER', KeyV: 'VIEW', Delete: 'REMOVE_MARKER', KeyR: 'RENAME'
        };
        this.worldManager = null;
        this.player = { x: 0, y: 0, direction: 'down' };
        this.cx = 0; this.cy = 0;                 // the tile in the middle of the window
        this.scale = DEFAULT_ZOOM;                // pixels per tile now (eases to targetScale)
        this.targetScale = DEFAULT_ZOOM;
        this.anchor = null;                       // { x, y, col, row } screen point the zoom keeps still and the tile that was under it when the zooming began (null = the middle of the window)
        this.drag = null;                         // { x, y } while the mouse drags the map
        this.explored = null;
        this.hitboxes = [];
        this.selectedId = null;                   // the waypoint picked on the map (its id), or null
        this.notice = null;                       // (ui/notice.js) a line the map shows for a moment ("not enough currency")
        this.placing = false;                     // after Add Marker: the next click on the map puts a pin there
        this.markerId = null;                     // the pin picked on the map (its id), or null
        this.naming = null;                       // { kind: 'marker' | 'waypoint', id, input: TextEntry } while a name is being typed
    }

    init(data = {}) {
        fitView();
        const w = gameState.world;
        this.here = { worldManager: data.worldManager || null, player: { x: Number.isFinite(data.x) ? data.x : 0, y: Number.isFinite(data.y) ? data.y : 0, direction: data.direction || 'down' } };
        this.indoors = !!w.isInterior;
        this.outside = data.outside || null;   // the overworld, while the party is inside (SceneManager._worldOutside)
        this.mapped = !!(w.isInterior && w.interiorMapId && w.interiorMapId === w.interiorId);   // the map of this place has been read
        this._show(this.mapped && lastIndoors === w.interiorId);
        this.startInKeyboardMode();
        console.log('[WorldMapController] Initialized');
    }

    /* The view: this place (`interior`: a cave or a house whose map has been read, all of its layout), or the world, from inside with the party at the door they came in by. */
    _show(interior) {
        const door = this.indoors && !interior ? outsideSpot() : null;
        this.interior = interior;
        this.worldManager = this.indoors && !interior ? this.outside : this.here.worldManager;
        this.player = door ? { x: door.col + 0.5, y: door.row + 0.5, direction: 'down' } : this.here.player;
        this.title = interior ? interiorTitle(gameState.world.interiorType) : 'World Map';
        this.explored = this.interior ? interiorExtent(this.worldManager, this.player) : ExploredMap.of();
        this.homes = this.interior || !this.worldManager ? null : asOutside(() => realmHomes(this.worldManager.terrain));   // where every continent's name stands, seen or not
        this.quests = this.interior ? questTargets(this.worldManager) : asOutside(() => questTargets(this.worldManager));
        // where the quests lead (world/questMarkers.js)
        this.scale = this.targetScale = DEFAULT_ZOOM;
        this.anchor = null;
        this.drag = null;
        this.selectedId = null;
        this.notice = null;
        this.placing = false;
        this.markerId = null;
        this.naming = null;
        this.centerOnParty();
    }

    /** V, or the two buttons under the title, inside: from the world to this place and back. */
    toggleView(interior = !this.interior) {
        if (!this.indoors) return false;
        if (interior === this.interior) { this.playNavSound(); return false; }
        if (interior && !this.mapped) { this.playErrorSound(); this.say('You have no map of this place. Read an Interior Map in here first.', 'error'); return false; }
        this.finishRename(true);
        this.playConfirmSound();
        lastIndoors = interior ? gameState.world.interiorId : null;
        this._show(interior);
        return true;
    }

    /** The scales this map can be seen at: the world from much further off than a cave or a house (or a world without its map). */
    zoomLevels() { return this.homes ? [...FAR_LEVELS, ...ZOOM_LEVELS] : ZOOM_LEVELS; }

    // ---- view ----------------------------------------------------------------------------------------------------------------------------------

    centerOnParty() {
        this.cx = this.player.x;
        this.cy = this.player.y;
        this.anchor = null;
        this.targetScale = this.scale = Math.max(this.scale, ZOOM_LEVELS[0]);
        this._clamp();
    }

    /* Zoom and centre so that everything seen fits the window, with a little room round it. */
    fit() {
        const b = this.explored && this.explored.bounds();
        if (!b) { this.centerOnParty(); return; }
        const w = b.maxCol - b.minCol + 1 + 8, h = b.maxRow - b.minRow + 1 + 8;
        const s = Math.min(VIEW.w / w, VIEW.h / h);
        this.cx = (b.minCol + b.maxCol + 1) / 2;
        this.cy = (b.minRow + b.maxRow + 1) / 2;
        this.anchor = null;
        this.targetScale = Math.max(this.zoomLevels()[0] * (this.homes ? 1 : 0.5), Math.min(ZOOM_LEVELS[ZOOM_LEVELS.length - 1], s));
        this._clamp();
    }

    /* One step along ZOOM_LEVELS from the current target; `anchor` is the screen point to keep still (the mouse for the wheel). The tile first
       aimed at is the one it goes to, step after step, until the pointer or the map is moved: from far off the map is held in the window, and slides under the pointer. */
    zoomStep(dir, anchor = null) {
        const cur = this.targetScale, levels = this.zoomLevels();
        let next = cur;
        if (dir > 0) next = levels.find(z => z > cur + 1e-6) ?? levels[levels.length - 1];
        else next = [...levels].reverse().find(z => z < cur - 1e-6) ?? levels[0];
        if (next === cur) return false;
        this.targetScale = next;
        const x = anchor ? anchor.x : VIEW.x + VIEW.w / 2, y = anchor ? anchor.y : VIEW.y + VIEW.h / 2, was = this.anchor;
        if (!was || was.x !== x || was.y !== y) this.anchor = { x, y, ...this.tileAt(x, y) };
        return true;
    }

    _clamp() {
        const b = this.explored && this.explored.bounds();
        let x0 = Math.min(b ? b.minCol : this.player.x, this.player.x) - MARGIN_TILES, x1 = Math.max(b ? b.maxCol : this.player.x, this.player.x) + MARGIN_TILES;
        let y0 = Math.min(b ? b.minRow : this.player.y, this.player.y) - MARGIN_TILES, y1 = Math.max(b ? b.maxRow : this.player.y, this.player.y) + MARGIN_TILES;
        if (this.homes) {
            // the world's map reaches over every continent, seen or not, however near it is looked at; and the further off than a pixel a tile, the less its
            // middle can wander, until the whole of it is in the window
            const far = Math.max(0, Math.min(1, (1 - this.scale) / (1 - FAR_LEVELS[0]))), at = [...this.homes.values()];
            const span = (lo, hi, half) => { const a = lo + half * far, z = hi - half * far; return a < z ? [a, z] : [(lo + hi) / 2, (lo + hi) / 2]; };
            const X = [...at.map(p => p[0] - HOME_ROOM), ...at.map(p => p[0] + HOME_ROOM)], Y = [...at.map(p => p[1] - HOME_ROOM / 2), ...at.map(p => p[1] + HOME_ROOM / 2)];
            [x0, x1] = span(Math.min(x0, ...X), Math.max(x1, ...X), VIEW.w / 2 / this.scale);
            [y0, y1] = span(Math.min(y0, ...Y), Math.max(y1, ...Y), VIEW.h / 2 / this.scale);
        }
        this.cx = Math.max(x0, Math.min(x1, this.cx));
        this.cy = Math.max(y0, Math.min(y1, this.cy));
    }

    /* The tile under a screen point. */
    tileAt(sx, sy) {
        return { col: this.cx + (sx - (VIEW.x + VIEW.w / 2)) / this.scale, row: this.cy + (sy - (VIEW.y + VIEW.h / 2)) / this.scale };
    }

    _held(...codes) {
        if (this.naming) return false;   // typing a name: the keys type, they do not pan
        const keys = this.input && this.input.heldKeys;
        return !!keys && codes.some(c => keys.has(c));
    }

    update(dt) {
        if (!this.explored) return;
        // pan with the arrow keys (or WASD); the same screen distance at every zoom
        let dx = 0, dy = 0;
        if (this._held('ArrowLeft', 'KeyA')) dx -= 1;
        if (this._held('ArrowRight', 'KeyD')) dx += 1;
        if (this._held('ArrowUp', 'KeyW')) dy -= 1;
        if (this._held('ArrowDown', 'KeyS')) dy += 1;
        if (dx || dy) {
            const len = Math.hypot(dx, dy), fast = this._held('ShiftLeft', 'ShiftRight') ? PAN_FAST : 1;
            this.cx += (dx / len) * PAN_SPEED * fast * dt / this.scale;
            this.cy += (dy / len) * PAN_SPEED * fast * dt / this.scale;
            this.anchor = null;
            this.noteKeyboardInput();
        }
        // ease the zoom, keeping the anchor's tile where it is
        if (Math.abs(this.scale - this.targetScale) > 1e-3) {
            const ax = this.anchor ? this.anchor.x : VIEW.x + VIEW.w / 2, ay = this.anchor ? this.anchor.y : VIEW.y + VIEW.h / 2;
            const before = this.anchor || this.tileAt(ax, ay);
            this.scale += (this.targetScale - this.scale) * Math.min(1, dt * EASE);
            if (Math.abs(this.scale - this.targetScale) <= 1e-3) this.scale = this.targetScale;
            const after = this.tileAt(ax, ay);
            this.cx += before.col - after.col;
            this.cy += before.row - after.row;
        }
        this._clamp();
    }

    // ---- input ---------------------------------------------------------------------------------------------------------------------------------

    _inView(x, y) { return x >= VIEW.x && x <= VIEW.x + VIEW.w && y >= VIEW.y && y <= VIEW.y + VIEW.h; }

    handleMouseMove(x, y, isMouseDown, renderer) {
        const px = this.mouse.x, py = this.mouse.y;
        super.handleMouseMove(x, y, isMouseDown, renderer);
        if (!isMouseDown) { this.drag = null; return; }
        if (!this.drag) {
            // a press that starts on the map (not on a button) drags it
            if (!this.hoveredHitboxId && this._inView(px, py)) this.drag = { x: px, y: py };
            else return;
        }
        this.cx -= (x - this.drag.x) / this.scale;
        this.cy -= (y - this.drag.y) / this.scale;
        this.drag = { x, y };
        this.anchor = null;
        this._clamp();
    }

    handleScroll(delta) {
        if (!this._inView(this.mouse.x, this.mouse.y)) return;
        this.claimSfx();
        this.zoomStep(delta < 0 ? 1 : -1, { x: this.mouse.x, y: this.mouse.y });
    }

    // ---- waypoints -----------------------------------------------------------------------------------------------------------------------------

    selectedWaypoint() {
        if (this.interior) return null;   // no waypoints underground or indoors
        return this.selectedId === null || this.selectedId === undefined ? null : findWaypoint(this.selectedId);   // (mine, or a party member's)
    }

    select(id) {
        this.finishRename(true);
        this.selectedId = id;
        this.markerId = null;   // a waypoint or a pin, not both
        const wp = this.selectedWaypoint();
        if (wp) { this.cx = wp.col; this.cy = wp.row; this.anchor = null; this._clamp(); }
    }

    nextWaypoint() {
        const list = this.interior ? [] : allWaypoints();
        if (this.interior) { this.say('There are no waypoints in here.'); return false; }
        if (!list.length) { this.say('You have not planted a waypoint yet.'); return false; }
        const i = list.findIndex((w) => String(w.id) === String(this.selectedId));
        this.select(list[(i + 1) % list.length].id);
        return true;
    }

    // ---- markers -------------------------------------------------------------------------------------------------------------------------------

    /** The map the pins go on: null for the overworld, the interior's id on a cave's or a house's map. */
    mapId() { return this.interior ? (gameState.world.interiorId || null) : null; }

    markers() { return markersOn(this.mapId()); }

    selectedMarker() {
        const m = this.markerId === null ? null : findMarker(this.markerId);
        return m && (m.map || null) === this.mapId() ? m : null;
    }

    /** A pin on the tile (col, row), picked at once. */
    placeMarker(col, row) {
        this.placing = false;
        if ((gameState.world.mapMarkers || []).length >= MARKER_MAX) {
            this.playErrorSound(); this.say(`The map holds ${MARKER_MAX} markers. Remove one first.`, 'error'); return null;
        }
        const m = addMarker(col, row, { mapId: this.mapId() });
        if (!m) { this.playErrorSound(); this.say('There is a marker there already.', 'error'); return null; }
        this.playConfirmSound();
        this.selectedId = null;
        this.markerId = m.id;
        return m;
    }

    /** K: a pin under the pointer (mouse) or in the middle of the map (keys). */
    markHere() {
        const useMouse = this.inputMode === 'mouse' && this._inView(this.mouse.x, this.mouse.y);
        const at = useMouse ? this.tileAt(this.mouse.x, this.mouse.y) : { col: this.cx, row: this.cy };
        return this.placeMarker(at.col, at.row);
    }

    pickMarker(id) {
        this.finishRename(true);
        this.markerId = id;
        this.selectedId = null;
        this.placing = false;
    }

    removePicked() {
        const m = this.selectedMarker();
        if (!m) { this.playErrorSound(); return false; }
        removeMarker(m.id);
        this.markerId = null;
        this.playCancelSound();
        this.say(`${m.label} removed.`);
        return true;
    }

    // ---- names ---------------------------------------------------------------------------------------------------------------------------------

    /** R / Rename: a name box for the picked pin, or for one of my own waypoints, filled with its name now. */
    startRename() {
        const m = this.selectedMarker(), wp = this.selectedWaypoint();
        if (m) this.naming = { kind: 'marker', id: m.id, input: new TextEntry(m.label || '', MAP_NAME_MAX, MAP_NAME_KEY_PATTERN) };
        else if (wp && !wp.owner) this.naming = { kind: 'waypoint', id: wp.id, input: new TextEntry(wp.name || '', MAP_NAME_MAX, MAP_NAME_KEY_PATTERN) };
        else { this.playErrorSound(); this.say(wp ? 'Only your own waypoints can be renamed.' : 'Pick a marker or a waypoint first.', 'error'); return false; }
        this.playConfirmSound();
        return true;
    }

    /** Close the name box: keep what was typed (an empty name gives the place back its own), or leave the name as it was. */
    finishRename(keep) {
        const n = this.naming;
        if (!n) return false;
        this.naming = null;
        if (!keep) { this.playCancelSound(); return false; }
        const done = n.kind === 'marker' ? renameMarker(n.id, n.input.value) : renameWaypoint(n.id, n.input.value);
        if (done) { this.playConfirmSound(); this.say(`Named ${n.kind === 'marker' ? done.label : waypointName(done)}.`, 'success'); }
        return !!done;
    }

    say(text, kind = 'info') { this.notice = makeNotice(text, kind); }

    /* What a fast travel from where the party stands to the picked waypoint takes: { tiles, cost, minutes, affordable }, or null with nothing picked. */
    travelPlan() { return asOutside(() => this._travelPlan()); }
    _travelPlan() {
        const wp = this.selectedWaypoint();
        if (!wp) return null;
        const from = { col: gameState.player.col, row: gameState.player.row }, land = this.worldManager && this.worldManager.terrain;
        const plan = planFastTravel(from, wp, gameState.party.currency || 0);
        // (nobody goes into Namuh, or out of it, past the Glass Glacier: only the Maulwurf does, story/encounters/story/maulwurf.js. `glacier_open` is for a later act)
        plan.walled = !gameState.world.isInterior && !ActSystem.hasMilestone('glacier_open') && inNamuh(land, from.col, from.row) !== inNamuh(land, wp.col, wp.row);
        return plan;
    }

    /* Pay and go: the scene manager puts the party down beside the banner and moves the clock (CHANGE_SCENE's fastTravel). */
    fastTravel() {
        const wp = this.selectedWaypoint();
        const plan = this.travelPlan();
        if (!wp || !plan) { this.playErrorSound(); this.say('Pick a waypoint first.', 'error'); return false; }
        if (this.indoors) { this.playErrorSound(); this.say('Step outside first.', 'error'); return false; }
        if (plan.tiles < 3) { this.playErrorSound(); this.say('You are already there.', 'error'); return false; }
        if (plan.walled) { this.playErrorSound(); this.say('The Glass Glacier stands between. There is no way through it.', 'error'); return false; }
        if (!plan.affordable) { this.playErrorSound(); this.say(`Not enough currency: the trip costs ${plan.cost}.`, 'error'); return false; }
        if (!chargeFastTravel(plan)) { this.playErrorSound(); return false; }
        this.playConfirmSound();
        events.emit('CHANGE_SCENE', { scene: 'overworld', data: { fastTravel: { id: wp.id, minutes: plan.minutes } } });
        return true;
    }

    onClick(hitboxId) {
        if (this.naming) {
            if (hitboxId === 'name_box') return;                      // a click in the box: keep typing
            this.finishRename(hitboxId !== 'btn_rename');             // anywhere else keeps the name (Rename again closes it, as it was)
            if (hitboxId === 'btn_rename') return;
        }
        if (hitboxId && hitboxId.startsWith('mk_')) {
            this.playConfirmSound();
            this.pickMarker(Number(hitboxId.slice(3)));
            return;
        }
        if (!hitboxId && this.placing && this._inView(this.mouse.x, this.mouse.y)) {
            const at = this.tileAt(this.mouse.x, this.mouse.y);
            this.placeMarker(at.col, at.row);
            return;
        }
        if (hitboxId && hitboxId.startsWith('wp_')) {
            this.playConfirmSound();
            const id = hitboxId.slice(3);
            this.select(/^\d+$/.test(id) ? Number(id) : id);   // mine are numbers, a party member's 'owner:n'
            return;
        }
        switch (hitboxId) {
            case 'view_world': this.toggleView(false); break;
            case 'view_inside': this.toggleView(true); break;
            case 'btn_fast_travel': this.fastTravel(); break;
            case 'btn_marker':
                this.placing = !this.placing;
                if (this.placing) { this.playConfirmSound(); this.say('Click the map to place a marker.'); }
                else this.playCancelSound();
                break;
            case 'btn_marker_color': { const m = this.selectedMarker(); if (m) { cycleMarkerColor(m.id); this.playNavSound(); } break; }
            case 'btn_marker_remove': this.removePicked(); break;
            case 'btn_rename': this.startRename(); break;
            case 'btn_zoom_in': if (this.zoomStep(1)) this.playConfirmSound(); else this.playErrorSound(); break;
            case 'btn_zoom_out': if (this.zoomStep(-1)) this.playConfirmSound(); else this.playErrorSound(); break;
            case 'btn_center': this.playConfirmSound(); this.centerOnParty(); break;
            case 'btn_fit': this.playConfirmSound(); this.fit(); break;
            case 'btn_back': this.exit(); break;
            default: this.claimSfx(); break;   // a click on the map itself (a drag ends in one): silent
        }
    }

    onRightClick() {
        if (this.naming) { this.finishRename(false); return; }
        if (this.placing) { this.placing = false; this.playCancelSound(); this.notice = null; return; }   // first, the right button only stops the placing
        this.exit();
    }

    handleKeyDown(code, e) {
        // while the name box is open it takes every key (W A S D type, they do not pan)
        if (this.naming) {
            this.noteKeyboardInput && this.noteKeyboardInput();
            const k = (e && e.code) || code;
            if (k === 'Enter' || k === 'NumpadEnter') this.finishRename(true);
            else if (k === 'Escape') this.finishRename(false);
            else if (e) { if (e.key === ' ' && e.preventDefault) e.preventDefault(); this.naming.input.handleEvent(e); }
            return;
        }
        const intent = this.resolveIntent(code, e);
        switch (intent) {
            case 'CANCEL':
                if (this.placing) { this.placing = false; this.playCancelSound(); this.notice = null; break; }
                this.exit(); break;
            case 'ADD_MARKER': this.markHere(); break;
            case 'REMOVE_MARKER': this.removePicked(); break;
            case 'RENAME': this.startRename(); break;
            case 'VIEW': this.toggleView(); break;
            case 'ZOOM_IN': if (this.zoomStep(1)) this.playNavSound(); break;
            case 'ZOOM_OUT': if (this.zoomStep(-1)) this.playNavSound(); break;
            case 'FIT': this.playConfirmSound(); this.fit(); break;
            case 'CENTER':
                if (e && e.preventDefault) e.preventDefault();
                if ((e && e.code || code) === 'Enter' && this.selectedWaypoint()) { this.fastTravel(); break; }   // Enter goes to the picked waypoint; with none picked it centres, like Space
                this.playConfirmSound(); this.centerOnParty(); break;
            case 'NEXT_WAYPOINT': if (this.nextWaypoint()) this.playNavSound(); else this.playErrorSound(); break;
            default: break;
        }
        // the arrow keys scroll the page in some browsers: never here
        if (e && e.preventDefault && /^Arrow/.test(e.code || code)) e.preventDefault();
    }

    exit() {
        this.playCancelSound();
        events.emit('CHANGE_SCENE', { scene: 'overworld' });
    }

    // ---- state for the renderer ------------------------------------------------------------------------------------------------------------------

    getState() {
        fitView();
        // the buttons sit in a row at the bottom right, level with the Back button
        const hitboxes = [];
        let x = 1920 - 48;
        const { y, h } = UITheme.backButtonBox();
        for (const b of BUTTONS) {
            x -= b.w;
            hitboxes.push({ id: b.id, x, y, w: b.w, h, zIndex: 10, label: b.label });
            x -= 16;
        }
        // inside: the world or this place, under the title
        if (this.indoors) [['view_world', 'World', !this.interior, false], ['view_inside', 'Indoors', this.interior, !this.mapped]].forEach(([id, label, selected, dim], i) =>
            hitboxes.push({ id, label, selected, dim, x: VIEW.x + 36 + i * 216, y: VIEW.y + 88, w: 204, h: 52, zIndex: 10 }));
        // a hitbox on every banner in view, and the Fast Travel button while one is picked
        const sx = (col) => VIEW.x + VIEW.w / 2 + (col - this.cx) * this.scale, sy = (row) => VIEW.y + VIEW.h / 2 + (row - this.cy) * this.scale;
        const banners = [];
        for (const wp of (this.interior ? [] : allWaypoints())) {
            const x = sx(wp.col + 0.5), y = sy(wp.row + 1);
            if (x < VIEW.x - 20 || x > VIEW.x + VIEW.w + 20 || y < VIEW.y || y > VIEW.y + VIEW.h + 50) continue;
            banners.push({ wp, x, y });
            hitboxes.push({ id: 'wp_' + wp.id, x: x - 22, y: y - 64, w: 44, h: 72, zIndex: 5 });
        }
        // the pins in view (over the banners: a pin is small and put down on purpose)
        const pins = [];
        for (const m of this.markers()) {
            const x = sx(m.col + 0.5), y = sy(m.row + 0.5);
            if (x < VIEW.x - 20 || x > VIEW.x + VIEW.w + 20 || y < VIEW.y - 10 || y > VIEW.y + VIEW.h + 40) continue;
            pins.push({ m, x, y, fill: markerColor(m).fill });
            hitboxes.push({ id: 'mk_' + m.id, x: x - 16, y: y - 40, w: 32, h: 44, zIndex: 6 });
        }
        const picked = this.selectedWaypoint();
        const plan = picked ? this.travelPlan() : null;
        const marker = this.selectedMarker();
        // the panel, bottom left of the window: the name and the details on top, a row of buttons the same height as the map's other buttons
        // underneath, sharing the panel's width: Rename (a pin, or one of my own waypoints, not a party member's) and Fast Travel for a waypoint;
        // Rename, Colour and Remove for a pin
        const panel = { x: VIEW.x + 20, y: VIEW.y + VIEW.h - 20 - 206, w: 660, h: 206, rowY: 134 };
        const renamable = marker || (picked && !picked.owner);
        const row = [];
        if (renamable) row.push({ id: 'btn_rename', label: this.naming ? 'Cancel' : 'Rename' });
        if (picked) row.push({ id: 'btn_fast_travel', label: 'Fast Travel' });
        else if (marker) row.push({ id: 'btn_marker_color', label: 'Colour' }, { id: 'btn_marker_remove', label: 'Remove' });
        const gap = 12, bw = row.length ? (panel.w - 40 - gap * (row.length - 1)) / row.length : 0;
        row.forEach((b, i) => hitboxes.push({ ...b, x: Math.round(panel.x + 20 + i * (bw + gap)), y: panel.y + panel.rowY, w: Math.round(bw), h: 56, zIndex: 11 }));
        const nameBox = this.naming ? { x: panel.x + (this.naming.kind === 'marker' ? 56 : 20), y: panel.y + 14, w: panel.w - (this.naming.kind === 'marker' ? 76 : 40), h: 44 } : null;
        if (nameBox) hitboxes.push({ id: 'name_box', ...nameBox, zIndex: 11 });
        const placeBtn = hitboxes.find(h => h.id === 'btn_marker');
        if (placeBtn && this.placing) placeBtn.label = 'Cancel';
        this.hitboxes = hitboxes;
        this.updateHitboxes(hitboxes);

        const hover = this._inView(this.mouse.x, this.mouse.y) && !this.hoveredHitboxId && this.inputMode === 'mouse' ? this.tileAt(this.mouse.x, this.mouse.y) : null;
        return {
            homes: this.homes,
            quests: (this.quests || []).map((q) => ({ ...q, x: sx(q.col + 0.5), y: sy(q.row + 0.5), ...(q.radius ? { r: sx(q.radius) - sx(0) } : {}) })),
            worldManager: this.worldManager,
            explored: this.explored,
            interior: this.interior,
            indoors: this.indoors,
            title: this.title,
            cx: this.cx, cy: this.cy, scale: this.scale,
            player: this.player,
            hover,
            hitboxes: this.getHitboxes(),
            hoveredHitboxId: this.getFocusId(),
            dragging: !!this.drag,
            banners,
            pins,
            placing: this.placing,
            selectedMarker: marker ? { ...marker, fill: markerColor(marker).fill, colorName: markerColor(marker).label, tiles: Math.round(Math.hypot(marker.col - this.player.x, marker.row - this.player.y)) } : null,
            selectedWaypoint: picked ? { ...picked, name: waypointName(picked) } : null,
            naming: this.naming ? { kind: this.naming.kind, id: this.naming.id, text: this.naming.input.value, box: nameBox } : null,
            travelPlan: plan,
            currency: gameState.party.currency || 0,
            panel,
            notice: noticeView(this.notice)
        };
    }
}
