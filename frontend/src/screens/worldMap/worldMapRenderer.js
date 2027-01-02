import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawNotice } from '../../ui/notice.js';
import { drawQuestDiamond, drawQuestRing, drawQuestWords } from '../../ui/questDiamond.js';
import { MinimapRenderer } from '../../ui/minimapRenderer.js';
import { HUD_FONT, drawHudText } from '../../ui/hudGlass.js';
import { BLOCK, REGION } from '../../../../shared/world/exploredMap.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../../../shared/world/mapObjectDefinitions.js';
import { formatDuration, ORIGINS, waypointOrigin } from '../../../../shared/world/waypoints.js';
import { asOutside } from '../../../../shared/world/outside.js';
import { realmOf, realmSpots, realmLabels } from '../../../../shared/world/realms.js';
import { coins } from '../../../../shared/items/shortfall.js';
import { VIEW } from './worldMapController.js';
import { multiplayerSession } from '../../engine/multiplayerSession.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';

/* WorldMapRenderer - draws the world map screen (see worldMapController.js).
 *
 * The land is painted with the minimap's own painter (MinimapRenderer._paint: the same colours for every biome and cliff level), a chunk of 16 x 16 tiles at a time,
 * at PAINT_ZOOM pixels a tile, and only for chunks that hold something the party has seen. Each painted chunk is then copied to a second canvas with every block the
 * party has NOT seen cut out (transparent), so what is not known is not on the map even for a single frame, and a frame is one drawImage per chunk in view. New
 * chunks are painted a few at a time within a time budget, nearest the middle of the window first, so opening the map or zooming out never stalls.
 * The unknown is a dark, faintly gridded ground; the party is a gold arrow with a pulsing ring. The map fills its panel, and everything else lies over it.
 */

const PAINT_ZOOM = 4;          // pixels per tile in the painted chunk canvases
const CHUNK = 16;              // tiles along one side of a painted chunk (the minimap painter's own size)
const BUDGET_MS = 8;           // painting time per frame
const NICE = [5, 10, 20, 50, 100, 200, 500, 1000, 2000];   // lengths (tiles) a scale bar may have

export class WorldMapRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
        this.painter = new MinimapRenderer({ ...config, MINIMAP: { ...(config.MINIMAP || {}), zoom: PAINT_ZOOM, outline: 1 } });
        this.painter.cfg.maxChunks = Infinity;
        this._wm = null;
        this._masked = new Map();   // "cx,cy" -> { cv, ver (the painted version it was made from), xv (the explored version) }
        this._realms = null;        // { explored, version, known, spots, at } the continents' names (see _continents)
        this._houses = null;        // { t, list } the buildings the world has placed, as { x, y, w, h } in tiles (see _buildings)
    }

    _reset(wm) {
        this._wm = wm;
        this.painter._wm = wm;
        this.painter._chunks.clear();
        this.painter._inside = false;
        this._masked.clear();
        this._houses = null;
        this._realms = null;
    }

    /* Every building the world has placed (the village houses, smithies, workshops): a solid object of 6 or more tiles that does nothing when touched, the minimap's own rule. They are
       read from the world's changes, where the villages write them, so a house is on the map when its village was generated, however far away the party has walked since. Cached for a second. */
    _buildings() {
        const now = performance.now();
        if (this._houses && now - this._houses.t < 1000) return this._houses.list;
        const list = [];
        const changes = (gameState.world && gameState.world.changes) || {};
        for (const key in changes) {
            const def = changes[key] && MAP_OBJECTS_DEFINITIONS[changes[key]];
            if (!def || def.isGround || !def.isSolid || def.interaction) continue;
            const w = def.width || 1, h = def.height || 1;
            if (w * h < 6) continue;
            const [col, row] = key.split(',').map(Number);
            list.push({ x: col, y: row - (h - 1), w, h, castle: String(changes[key]).startsWith('CASTLE_') });   // a tall object stands on its row and rises above it
        }
        this._houses = { t: now, list };
        return list;
    }

    /* The painted-and-masked canvas of chunk (cx, cy), or null when nothing there has been seen or it is not painted yet. Paints within `deadline`. */
    _chunk(wm, explored, cx, cy, ver, deadline) {
        const key = cx + ',' + cy;
        // anything seen in it? (a chunk is 4 x 4 blocks)
        const bpc = CHUNK / BLOCK;
        let seen = false;
        for (let by = cy * bpc; by < cy * bpc + bpc && !seen; by++) for (let bx = cx * bpc; bx < cx * bpc + bpc; bx++) if (explored.hasBlock(bx, by)) { seen = true; break; }
        if (!seen) return null;
        let e = this.painter._chunks.get(key);
        if (!e) { e = { cx, cy, cv: null, ctx: null, ver: -1, job: null }; this.painter._chunks.set(key, e); }
        if (e.ver !== ver && performance.now() < deadline) this.painter._paint(e, wm, ver, deadline);
        if (e.ver < 0) return null;   // still waiting for its turn
        let m = this._masked.get(key);
        if (!m) { m = { cv: document.createElement('canvas'), ver: -2, xv: -1 }; m.cv.width = m.cv.height = CHUNK * PAINT_ZOOM; this._masked.set(key, m); }
        if (m.ver !== e.ver || m.xv !== explored.version) {
            const g = m.cv.getContext('2d'), Z = BLOCK * PAINT_ZOOM;
            g.clearRect(0, 0, m.cv.width, m.cv.height);
            g.drawImage(e.cv, 0, 0);
            for (let by = 0; by < bpc; by++) for (let bx = 0; bx < bpc; bx++) {
                if (!explored.hasBlock(cx * bpc + bx, cy * bpc + by)) g.clearRect(bx * Z, by * Z, Z, Z);
            }
            m.ver = e.ver; m.xv = explored.version;
        }
        return m.cv;
    }

    /* (the world looked at from inside a house or a cave is drawn with the world's own seed and coordinates back in place) */
    render(ctx, state) { if (state.indoors && !state.interior) asOutside(() => this._render(ctx, state)); else this._render(ctx, state); }

    _render(ctx, state) {
        const ui = new CanvasUI(ctx);
        const W = ctx.canvas.width, H = ctx.canvas.height;
        ui.clearScreen(W, H);
        const { worldManager: wm, explored, cx, cy, scale, player } = state;

        // the window: the unknown is dark ground with a faint grid, the seen land is drawn over it
        ctx.save();
        ui.panelPath(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
        ctx.clip();
        ctx.fillStyle = '#0b0e13';
        ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
        const mx = VIEW.x + VIEW.w / 2, my = VIEW.y + VIEW.h / 2;
        const sx = (col) => mx + (col - cx) * scale, sy = (row) => my + (row - cy) * scale;
        const left = cx - VIEW.w / 2 / scale, right = cx + VIEW.w / 2 / scale, top = cy - VIEW.h / 2 / scale, bottom = cy + VIEW.h / 2 / scale;
        this._grid(ctx, sx, sy, left, right, top, bottom, scale);

        if (wm && explored) {
            if (wm !== this._wm) this._reset(wm);
            // a cave or a house: painted the way the minimap paints one (its floor and the void round it), never mixed with the world's chunks
            const inside = !!state.interior;
            if (this.painter._inside !== inside) { this.painter._inside = inside; this.painter._chunks.clear(); this._masked.clear(); }
            const ver = (wm.terrain && wm.terrain.overrideVersion) || 0;
            const c0 = Math.floor(left / CHUNK), c1 = Math.floor(right / CHUNK), r0 = Math.floor(top / CHUNK), r1 = Math.floor(bottom / CHUNK);
            const todo = [];
            const add = (c, r) => { if (c >= c0 && c <= c1 && r >= r0 && r <= r1) todo.push([c, r]); };
            // (of the world only the regions something was seen in: from far off the window holds a hundred thousand chunks, nearly all unknown)
            const RC = REGION * BLOCK / CHUNK;
            if (explored.regions) for (const key of explored.regions.keys()) {
                const [rx, ry] = key.split(',').map(Number);
                if (rx * RC > c1 || rx * RC + RC <= c0 || ry * RC > r1 || ry * RC + RC <= r0) continue;
                for (let r = 0; r < RC; r++) for (let c = 0; c < RC; c++) add(rx * RC + c, ry * RC + r);
            } else for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) add(c, r);
            const mcx = cx / CHUNK, mcy = cy / CHUNK;
            todo.sort((a, b) => Math.hypot(a[0] + 0.5 - mcx, a[1] + 0.5 - mcy) - Math.hypot(b[0] + 0.5 - mcx, b[1] + 0.5 - mcy));
            const deadline = performance.now() + BUDGET_MS;
            ctx.imageSmoothingEnabled = scale < PAINT_ZOOM;
            ctx.imageSmoothingQuality = 'high';
            for (const [c, r] of todo) {
                const cv = this._chunk(wm, explored, c, r, ver, deadline);
                if (!cv) continue;
                const x0 = Math.round(sx(c * CHUNK)), y0 = Math.round(sy(r * CHUNK));
                const x1 = Math.round(sx((c + 1) * CHUNK)), y1 = Math.round(sy((r + 1) * CHUNK));
                ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0);
            }
        }

        // the buildings, on the land the party has seen (the world's villages: not on a cave's or a house's map)
        if (wm && explored && !state.interior) {
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.lineWidth = 1;
            for (const b of this._buildings()) {
                if (b.x + b.w < left || b.x > right || b.y + b.h < top || b.y > bottom) continue;
                if (!explored.has(b.x + (b.w >> 1), b.y + (b.h >> 1))) continue;
                const x0 = Math.round(sx(b.x)), y0 = Math.round(sy(b.y));
                const w = Math.max(2, Math.round(sx(b.x + b.w)) - x0), h = Math.max(2, Math.round(sy(b.y + b.h)) - y0);
                ctx.fillStyle = (b.castle && this.painter._pal('CASTLE_GROUNDS').building) || this.painter.cfg.buildings || '#7a5a3c';
                ctx.fillRect(x0, y0, w, h);
                if (w >= 8) ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
            }
        }

        if (wm && explored && !state.interior) this._continents(ctx, wm, explored, sx, sy, scale, { left, right, top, bottom }, state.homes);
        this._banners(ctx, state);
        this._pins(ctx, state, scale);
        if (!state.interior) this._graves(ctx, sx, sy, scale);   // (these two are the overworld's)
        for (const q of [...(state.quests || [])].reverse()) this._quest(ctx, q);   // (the main story's on top)
        if (!state.interior) this._others(ctx, sx, sy, scale);
        this._party(ctx, sx(player.x), sy(player.y), player.direction, scale);
        this._shade(ctx);
        ctx.restore();

        // over the map: what it is, the place under the pointer, the scale and the compass; then the edge every panel has
        this._caption(ctx, ui, state);
        this._scaleBar(ctx, ui, scale);
        this._compass(ctx, ui);
        ui.drawPanel(VIEW.x, VIEW.y, VIEW.w, VIEW.h, null);

        // buttons, and the key help between them and the Back button (the Back button itself is drawn by SceneManager)
        this._travelPanel(ctx, ui, state);
        this._markerPanel(ctx, ui, state);
        for (const b of state.hitboxes) {
            if (!b.label) continue;
            const off = b.dim || (b.id === 'btn_fast_travel' && state.travelPlan && (state.indoors || !state.travelPlan.affordable));
            ui.drawButton(b.x, b.y, b.w, b.h, b.label, ui.flags(b.id, state.hoveredHitboxId, { ...(off ? { disabled: true } : {}), selected: !!b.selected }));
            if (b.selected) { ctx.fillStyle = UITheme.colors.textHighlight; ctx.fillRect(b.x + 1, b.y + b.h - 4, b.w - 2, 3); }   // (the view that is open)
        }
        const hint = state.naming ? 'Type a name  ·  Enter keeps it  ·  Esc leaves it as it was  ·  empty: its own name'
            : state.placing ? 'Click the map to place the marker  ·  Esc or right-click stops'
            : `Arrows pan  ·  Wheel zooms  ·  F fits  ·  C centers  ·  K marks${state.selectedMarker || (state.selectedWaypoint && !state.selectedWaypoint.owner) ? '  ·  R renames' : ''}${state.interior ? '' : '  ·  T waypoints'}${state.indoors ? `  ·  V ${state.interior ? 'world' : 'indoors'}` : ''}`;
        // between the Back button (ends at 348) and the row of buttons (starts at 1020); a long hint takes two lines rather than being squashed
        ctx.font = UITheme.text.hint.font;
        const keys = hint.split('  ·  '), half = Math.ceil(keys.length / 2);
        const lines = ctx.measureText(hint).width > 630 && keys.length > 1 ? [keys.slice(0, half), keys.slice(half)].map(k => k.join('  ·  ')) : [hint];
        lines.forEach((line, i) => ui.drawStyled('hint', line, 684, H - 48 - 28 + (i - (lines.length - 1) / 2) * 30, { maxWidth: 630 }));
    }

    /* The continents' names (world/realms.js) across what the party has seen of them, in wide capitals as on an old chart: plain from far off, gone close to. A
       name keeps to the land in view and glides after it; where two would run into each other the one less seen is left out. A continent the party has not
       been to is named too, at its own place (realms.js realmHomes), more faintly; and from further off than a pixel a tile so are all of them. */
    _continents(ctx, wm, explored, sx, sy, scale, view, homes) {
        const alpha = Math.min(0.78, (8 - scale) / 4);
        if (alpha <= 0 || !wm.terrain || !explored.regions) return;
        let q = this._realms;
        if (!q || q.explored !== explored || q.version !== explored.version) {
            const known = q && q.explored === explored ? q.known : new Map();
            q = this._realms = { explored, version: explored.version, known, spots: realmSpots(wm.terrain, explored, known), at: new Map() };
        }
        const placed = [];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        let list = realmLabels(q.spots, view);
        if (homes) {
            const far = [...homes].map(([realm, [col, row]]) => ({ realm, col, row, half: 0, faint: !q.spots.has(realm) }));
            list = scale < 0.6 ? far : [...list, ...far.filter((f) => (scale < 0.99 || f.faint) && !list.some((l) => l.realm === f.realm))];
        }
        for (const realm of [...q.at.keys()]) if (!list.some((l) => l.realm === realm)) q.at.delete(realm);   // (out of view: next time it is simply there)
        for (const { realm, col, row, half, faint } of list) {
            const at = q.at.get(realm) || { col, row, half };
            for (const [k, v] of [['col', col], ['row', row], ['half', half]]) at[k] += (v - at[k]) * 0.12;
            q.at.set(realm, at);
            const px = Math.round(Math.max(scale < 0.99 ? 30 : 32, Math.min(62, at.half * scale * 0.16))), x = sx(at.col), y = sy(at.row);
            ctx.font = `600 ${px}px "Cormorant Garamond", "Cormorant", Georgia, serif`;
            if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(px * 0.24)}px`;
            const text = realm.name.toUpperCase(), w = ctx.measureText(text).width / 2 + 12, h = px / 2 + 6;
            if (placed.some((p) => Math.abs(p.x - x) < p.w + w && Math.abs(p.y - y) < p.h + h)) continue;
            placed.push({ x, y, w, h });
            ctx.lineWidth = Math.max(5, px * 0.14); ctx.strokeStyle = 'rgba(10, 9, 8, 0.8)'; ctx.fillStyle = '#f2e6c8';
            ctx.globalAlpha = faint ? alpha * 0.55 : alpha;
            ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
        }
        ctx.restore();
    }

    /* The waypoint banners: the banner sprite of the origin that planted it (its first frame) standing on its tile at any zoom; at its own size, or from far off at half of it; the picked one is ringed. */
    _banners(ctx, state) {
        const get = (key) => (this.loader && this.loader.get ? this.loader.get(key) : null);
        for (const { wp, x, y } of state.banners || []) {
            const img = get(ORIGINS[waypointOrigin(wp)].sheet);
            const picked = state.selectedWaypoint && state.selectedWaypoint.id === wp.id;
            const w = picked || state.scale >= 1 ? 32 : 16, h = w * 2;
            ctx.save();
            if (picked) {
                ctx.strokeStyle = `rgba(255, 210, 90, ${0.55 + (Math.sin(performance.now() * 0.005) + 1) * 0.2})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(x, y - 2, 26, 11, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.imageSmoothingEnabled = false;
            if (img && img.width) ctx.drawImage(img, 0, 0, 32, 64, x - w / 2, y - h, w, h);
            else {
                ctx.fillStyle = '#2a5f96';
                ctx.fillRect(x - w / 3, y - h, w * 2 / 3, h * 0.6);
                ctx.fillStyle = '#6a4828';
                ctx.fillRect(x - 1.5, y - h, 3, h);
            }
            if (picked) {   // its name over it, like a picked pin's
                ctx.font = UITheme.font(19, { bold: true }); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.fillStyle = '#ffe9a8';
                ctx.strokeText(state.selectedWaypoint.name, x, y - h - 8); ctx.fillText(state.selectedWaypoint.name, x, y - h - 8);
            }
            ctx.restore();
        }
    }

    /* A quest's place (world/questMarkers.js), on land seen or not: a golden diamond with its words; out of the window, on its edge the way it lies. */
    _quest(ctx, q) {
        const m = 34, x = Math.max(VIEW.x + m, Math.min(VIEW.x + VIEW.w - m, q.x)), onY = Math.max(VIEW.y + m, Math.min(VIEW.y + VIEW.h - m, q.y)), out = x !== q.x || onY !== q.y;
        // (on the edge, up in a corner: under the map's name, or under the place read out there (_caption))
        const y = out && (x < VIEW.x + 480 || x > VIEW.x + VIEW.w - 420) ? Math.max(onY, VIEW.y + 168) : onY;
        if (q.r) { ctx.save(); ctx.beginPath(); ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h); ctx.clip(); drawQuestRing(ctx, q.x, q.y, q.r); ctx.restore(); }   // (somewhere in it)
        if (!q.r || out || q.r < 16) drawQuestDiamond(ctx, x, y, 12 + (out ? 0 : Math.sin(performance.now() * 0.004)), out ? Math.atan2(q.y - y, q.x - x) : null);
        const left = x < VIEW.x + 200, right = x > VIEW.x + VIEW.w - 200;
        drawQuestWords(ctx, q.label, left ? x + 32 : right ? x - 32 : x, left || right ? y : y > VIEW.y + 90 ? y - 34 : y + 36, UITheme.font(20, { bold: true }), left ? 'left' : right ? 'right' : 'center', undefined, left || right ? 0 : y > VIEW.y + 90 ? -1 : 1);
    }

    /* The player's pins (world/mapMarkers.js): a coloured drop standing on its tile, its number on it once the map is near enough; the picked one ringed and named. */
    _pins(ctx, state, scale) {
        const k = Math.max(0.9, Math.min(1.5, 0.7 + scale / 8));
        const sel = state.selectedMarker;
        for (const { m, x, y, fill } of state.pins || []) {
            const picked = sel && sel.id === m.id;
            const r = (picked ? 11 : 9) * k, hy = y - r * 2.1;   // the head of the pin, above its point
            ctx.save();
            if (picked) {
                ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + (Math.sin(performance.now() * 0.005) + 1) * 0.2})`;
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.ellipse(x, y, 16 * k, 6 * k, 0, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - r * 0.8, hy + r * 0.6);
            ctx.arc(x, hy, r, Math.PI * 0.8, Math.PI * 0.2);
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.stroke();
            if (scale >= 2 || picked) {
                ctx.font = UITheme.font(Math.round(12 * k), { bold: true });
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
                ctx.fillText(String(m.id), x, hy + 0.5);
            } else {
                ctx.beginPath(); ctx.arc(x, hy, r * 0.35, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fill();
            }
            if (picked) {
                ctx.font = UITheme.font(19, { bold: true }); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.fillStyle = '#ffffff';
                ctx.strokeText(m.label, x, hy - r - 6); ctx.fillText(m.label, x, hy - r - 6);
            }
            ctx.restore();
        }
    }

    /* Bottom left of the window, while a pin is picked: its name and colour, how far it is, and its Colour / Remove buttons (drawn with the other buttons). */
    _markerPanel(ctx, ui, state) {
        const m = state.selectedMarker, p = state.panel;
        if (!m || state.selectedWaypoint) return;
        this._panelPlate(ctx, ui, p);
        ctx.save();
        ctx.fillStyle = m.fill;
        ctx.beginPath(); ctx.arc(p.x + 36, p.y + 36, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.stroke();
        ctx.restore();
        if (state.naming && state.naming.kind === 'marker') this._nameBox(ctx, ui, state.naming);
        else ui.drawStyled('subtitle', m.label, p.x + 56, p.y + 44, { align: 'left', maxWidth: p.w - 80 });
        ui.drawStyled('label', `${m.tiles} tile${m.tiles === 1 ? '' : 's'} away`, p.x + 24, p.y + 80, { align: 'left' });
        ui.drawStyled('label', `${m.colorName}  ·  ${m.col}, ${m.row}`, p.x + 24, p.y + 112, { align: 'left' });
    }

    /* The graves beaten multiplayer parties left on the overworld (world/graves.js): the cursed grave in a violet glow, mine named. */
    _graves(ctx, sx, sy, scale) {
        const img = this.loader && this.loader.get ? this.loader.get('objCursedGrave') : null;
        const me = multiplayerSocial.me;
        const k = Math.max(1, Math.min(1.6, 0.7 + scale / 8));
        for (const [key, g] of Object.entries(gameState.world.changes || {})) {
            if (!key.startsWith('grave:') || key.startsWith('grave:INT_') || !g) continue;
            const [c, r] = key.slice(6).split(',').map(Number);
            const x = sx(c + 0.5), y = sy(r + 0.5);
            const pulse = (Math.sin(performance.now() * 0.004 + c) + 1) / 2;
            ctx.save();
            const glow = ctx.createRadialGradient(x, y, 0, x, y, 22 * k);
            glow.addColorStop(0, `rgba(160, 70, 255, ${0.45 + pulse * 0.25})`);
            glow.addColorStop(1, 'rgba(160, 70, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(x, y, 22 * k, 0, Math.PI * 2); ctx.fill();
            const s = 26 * k;
            ctx.imageSmoothingEnabled = false;
            if (img && img.width) ctx.drawImage(img, 0, 0, 32, 32, x - s / 2, y - s / 2, s, s);
            else { ctx.fillStyle = '#5a3a7a'; ctx.fillRect(x - s / 4, y - s / 2, s / 2, s); }
            if (g.owner && g.owner === me) {
                ctx.font = UITheme.font(19, { bold: true }); ctx.textAlign = 'center';
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.fillStyle = '#d9b8ff';
                ctx.strokeText('Your grave', x, y - s / 2 - 6); ctx.fillText('Your grave', x, y - s / 2 - 6);
            }
            ctx.restore();
        }
    }

    /* The other players in a multiplayer world, out on the overworld: a blue dot with their name (white-ringed for my party). */
    _others(ctx, sx, sy, scale) {
        const party = multiplayerSocial.myGroup();
        const k = Math.max(1, Math.min(1.6, 0.7 + scale / 8));
        for (const r of multiplayerSession.remotes.values()) {
            if (!r || !r.placed || r.gone || r.map !== 'world') continue;
            const x = sx(r.col + 0.5), y = sy(r.row + 0.5);
            const mine = party && (party.leader === r.id || party.members.includes(r.id));
            ctx.save();
            ctx.beginPath(); ctx.arc(x, y, 9 * k, 0, Math.PI * 2);
            ctx.fillStyle = '#59d4ff'; ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = mine ? '#ffffff' : 'rgba(0, 0, 0, 0.85)'; ctx.stroke();
            ctx.font = UITheme.font(19, { bold: true }); ctx.textAlign = 'center';
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)'; ctx.fillStyle = '#bfefff';
            ctx.strokeText(r.username || 'Player', x, y - 14 * k); ctx.fillText(r.username || 'Player', x, y - 14 * k);
            ctx.restore();
        }
    }

    /* The name being typed for a pin or a waypoint (the controller's naming): a box with a blinking caret, a greyed hint while it is empty. */
    _nameBox(ctx, ui, naming) {
        const b = naming.box;
        if (!b) return;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#e8c04a';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        ctx.restore();
        const blink = Math.floor(performance.now() / 500) % 2 === 0;
        const empty = !naming.text;
        const text = empty ? (blink ? '|' : (naming.kind === 'marker' ? 'Marker name' : 'Waypoint name')) : naming.text + (blink ? '|' : '');
        ui.startClip(b.x, b.y, b.w, b.h);
        ui.drawStyled('body', text, b.x + 14, b.y + b.h / 2, { align: 'left', baseline: 'middle', ...(empty && !blink ? { color: UITheme.colors.textMuted } : {}) });
        ui.endClip();
    }

    /* Bottom left of the window, while a waypoint is picked: where it is, what the trip costs in coins and time, and the Fast Travel button (drawn with the other buttons). */
    _travelPanel(ctx, ui, state) {
        const wp = state.selectedWaypoint, plan = state.travelPlan, p = state.panel;
        drawNotice(ui, state.notice, ctx.canvas.width / 2);
        if (!wp || !plan) return;
        this._panelPlate(ctx, ui, p);
        if (state.naming && state.naming.kind === 'waypoint') this._nameBox(ctx, ui, state.naming);
        else ui.drawStyled('subtitle', wp.name, p.x + 24, p.y + 44, { align: 'left', maxWidth: p.w - 48 });
        ui.drawStyled('label', `${plan.tiles} tiles away  ·  ${formatDuration(plan.minutes)}`, p.x + 24, p.y + 80, { align: 'left' });
        ui.drawStyled('label', `Cost: ${coins(plan.cost)}  (you have ${state.currency})`, p.x + 24, p.y + 112, plan.affordable ? { align: 'left' } : { align: 'left', color: '#e8806a' });
    }

    /* The waypoint and marker panel's plate: the theme's panel, with a fine rule over the row of buttons. */
    _panelPlate(ctx, ui, p) {
        ui.drawPanel(p.x, p.y, p.w, p.h);
        ctx.save();
        ctx.strokeStyle = UITheme.colors.border;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x + 20, p.y + p.rowY - 11.5);
        ctx.lineTo(p.x + p.w - 20, p.y + p.rowY - 11.5);
        ctx.stroke();
        ctx.restore();
    }

    /* The edges of the window sink into the dark, so that what lies over them reads and the map has no hard frame. */
    _shade(ctx) {
        const { x, y, w, h } = VIEW, ink = (a) => `rgba(8, 10, 14, ${a})`;
        const band = (x0, y0, x1, y1, a, bx, by, bw, bh) => {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            g.addColorStop(0, ink(a)); g.addColorStop(0.45, ink(a * 0.55)); g.addColorStop(1, ink(0));
            ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
        };
        band(0, y, 0, y + 170, 0.92, x, y, w, 170);
        band(0, y + h, 0, y + h - 130, 0.86, x, y + h - 130, w, 130);
        band(x, 0, x + 110, 0, 0.6, x, y, 110, h);
        band(x + w, 0, x + w - 110, 0, 0.6, x + w - 110, y, 110, h);
    }

    /* Top left the map's name; top right the place under the pointer (only land that has been seen is named), else the tile in the middle. */
    _caption(ctx, ui, state) {
        const C = UITheme.colors, x = VIEW.x + 36, y = VIEW.y + 54, right = VIEW.x + VIEW.w - 104, at = this._readout(state);
        drawHudText(ui, state.title || 'World Map', x, y, '600 46px "Cormorant Garamond", Georgia, serif', C.textMain, 'left');
        ui.drawRule(x, y + 16, 420, C.textHighlight, 'left');
        if (at.name) drawHudText(ui, at.name, right, y - 4, HUD_FONT.name, at.known ? C.textMain : C.textMuted, 'right');
        drawHudText(ui, at.sub ? `${at.sub}  ·  ${at.place}` : at.place, right, at.name ? y + 26 : y - 4, HUD_FONT.text, C.textMuted, 'right');
    }

    /* { name, sub, place, known }: the biome under the pointer, its continent (unless it goes by the same name), the tile. */
    _readout(state) {
        const { explored, worldManager: wm, hover } = state;
        const col = Math.floor(hover ? hover.col : state.cx), row = Math.floor(hover ? hover.row : state.cy);
        const place = `${col}, ${row}`;
        if (!hover) return { place };
        if (!explored || !explored.has(col, row)) return { name: 'Unexplored', place };
        const biome = wm && wm.getBiomeAt ? wm.getBiomeAt(col, row) : null;
        const id = biome && biome.id;
        const name = id ? biome.name || String(id).toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()) : 'Explored';
        const realm = id && !state.interior ? realmOf(id) : null;
        return { name, known: true, sub: realm && !name.endsWith(realm.name) ? realm.name : '', place };
    }

    /* A faint line every 64 tiles, so panning shows movement even over unknown ground. */
    _grid(ctx, sx, sy, left, right, top, bottom, scale) {
        const step = scale >= 2 ? 64 : scale >= 0.6 ? 256 : 512;
        ctx.save();
        ctx.strokeStyle = 'rgba(160, 178, 205, 0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let c = Math.ceil(left / step) * step; c <= right; c += step) { const x = Math.round(sx(c)) + 0.5; ctx.moveTo(x, VIEW.y); ctx.lineTo(x, VIEW.y + VIEW.h); }
        for (let r = Math.ceil(top / step) * step; r <= bottom; r += step) { const y = Math.round(sy(r)) + 0.5; ctx.moveTo(VIEW.x, y); ctx.lineTo(VIEW.x + VIEW.w, y); }
        ctx.stroke();
        ctx.restore();
    }

    /* The party: an arrow that points the way it faces, in a pulsing gold ring. */
    _party(ctx, x, y, direction, scale) {
        const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
        const d = DIRS[direction] || DIRS.down, p = [-d[1], d[0]];
        const pulse = (Math.sin(performance.now() * 0.004) + 1) / 2;
        const k = Math.max(1, Math.min(1.8, 0.7 + scale / 8));   // the arrow grows a little as the map zooms in
        ctx.save();
        ctx.strokeStyle = `rgba(255, 210, 90, ${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, (16 + pulse * 7) * k, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + d[0] * 13 * k, y + d[1] * 13 * k);
        ctx.lineTo(x - d[0] * 7 * k + p[0] * 9 * k, y - d[1] * 7 * k + p[1] * 9 * k);
        ctx.lineTo(x - d[0] * 3 * k, y - d[1] * 3 * k);
        ctx.lineTo(x - d[0] * 7 * k - p[0] * 9 * k, y - d[1] * 7 * k - p[1] * 9 * k);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    /* Bottom right of the window: a bar of a round number of tiles. */
    _scaleBar(ctx, ui, scale) {
        let tiles = NICE[0];
        for (const n of NICE) { tiles = n; if (n * scale >= 110) break; }
        const w = Math.round(tiles * scale), x1 = VIEW.x + VIEW.w - 36, x0 = x1 - w, y = VIEW.y + VIEW.h - 34;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
        ctx.fillRect(x0 - 1, y - 1, w + 2, 4);
        ctx.fillStyle = UITheme.colors.textMain;
        ctx.fillRect(x0, y, w, 1.5);
        ctx.fillRect(x0, y - 7, 1.5, 8); ctx.fillRect(x1 - 1.5, y - 7, 1.5, 8);
        ctx.restore();
        drawHudText(ui, `${tiles} tiles`, x1, y - 16, HUD_FONT.text, UITheme.colors.textMain, 'right');
    }

    /* Top right of the window: which way is north (the map never turns). */
    _compass(ctx, ui) {
        const x = VIEW.x + VIEW.w - 52, y = VIEW.y + 46;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'; ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(x, y - 24); ctx.lineTo(x, y + 4); ctx.lineTo(x - 9, y + 10); ctx.closePath();
        ctx.fillStyle = UITheme.colors.textHighlight; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x, y - 24); ctx.lineTo(x, y + 4); ctx.lineTo(x + 9, y + 10); ctx.closePath();
        ctx.fillStyle = '#7d6a38'; ctx.fill();
        ctx.restore();
        drawHudText(ui, 'N', x, y + 32, HUD_FONT.caps, UITheme.colors.textMain, 'center');
    }
}
