/**
 * frontend/src/ui/bagPanel.js
 *
 * The ONE look of a bag on every screen that shows one (the character sheet, the shop, the crafting screens, trading):
 *
 *   +- Your Bag ------------------- 9 items -+   a framed panel: its name, a note on the right (how many, the open tab)
 *   | < [ALL 9] [sword 2] [shirt 4] [ring 1] > |   icon tabs (All, Weapons, Armor, Accessories, Ammo, Remedies, Tools, Insights,
 *   |                                        |     Recipes, Materials), each with how many it holds; the row scrolls sideways when they do not all fit
 *   | [96px] [96px] [96px] [96px]            |   a grid of 96px slots, as many columns as fit, centred, scrolled
 *   | ...                                    |     in a slot: the stack size bottom right, a piece of gear's level bottom
 *   |                                        |     left, a price or who wears it top left
 *   |----------------------------------------|
 *   | Currency 100        Click gear to ...  |   a foot: the purse on the left, what clicking does on the right
 *   +----------------------------------------+
 *
 * The screens' controllers filter by tab with filterBag / bagTabs, so the n-th slot drawn is the n-th item of the open tab; bagLayout gives
 * the grid's geometry (a controller that lays out its own hitboxes, like trading, uses it too).
 */
import { UITheme } from './UITheme.js';
import { ItemDefinitions } from '../../../shared/items/itemDefinitions.js';

export const PANEL_TITLE_H = 72;   // the panel's name and the line under it
export const PANEL_TABS_H = 60;    // a row of icon tabs under it
export const BAG_SLOT = 96;
export const BAG_GAP = 14;
export const BAG_FOOT_H = 46;

/** [id, label, icon item] of the bag's tabs on every screen. */
export const BAG_TABS = [
    ['all', 'All', null],
    ['weapons', 'Weapons', 'shortsword'],
    ['armor', 'Armor', 'tattered_shirt'],
    ['accessories', 'Accessories', 'nobles_ring'],
    ['ammo', 'Ammo', 'hunting_arrows'],
    ['remedies', 'Remedies', 'healing_tonic'],
    ['tools', 'Tools', 'torch'],
    ['insights', 'Insights', 'insight_of_fire'],
    ['recipes', 'Recipes', 'recipe_shortsword'],
    ['materials', 'Materials', 'leather'],
];

const GEAR_TYPES = new Set(['weapon', 'armor', 'shield', 'accessory']);
/* a tab's name for one thing ("1 remedy" in the panel's note) */
const ONE_OF = { weapons: 'weapon', accessories: 'accessory', remedies: 'remedy', tools: 'tool', insights: 'insight', recipes: 'recipe', materials: 'material' };
/* what heals or cures: herbs, tonics, brews and draughts, bandages, antidotes, aloe */
const REMEDY = /herb|tonic|brew|draught|bandage|antidote|aloe/;

export function defOf(item) {
    return item ? ItemDefinitions[item.defId || item.id] || item.definition || null : null;
}

/** Which bag tab an item goes under (BAG_TABS): weapons (and shields), armor, accessories, ammo, remedies, Insights, materials, or tools
 *  (everything else that is used: keys, torches, traps, throwing knives...). */
export function bagCategory(item) {
    if (!item) return 'tools';
    const def = defOf(item) || defOf(item._ref) || {};
    const type = (def.type || item.type || (item._ref && item._ref.type) || '').toLowerCase();
    const id = String(item.defId || item.id || def.id || '');
    if (type === 'weapon' || type === 'shield') return 'weapons';
    if (type === 'armor') return 'armor';
    if (type === 'accessory') return 'accessories';
    if (type === 'ammo') return 'ammo';
    if (type === 'material') return 'materials';
    if (id.startsWith('insight_of_')) return 'insights';
    if (id.startsWith('recipe_')) return 'recipes';
    if (REMEDY.test(id)) return 'remedies';
    if (item._ref) return 'weapons';   // a piece of gear with no definition to go by
    return 'tools';
}

/** The items under one tab ('all' = every one). */
export function filterBag(items, tab, categoryOf = bagCategory) {
    const list = (items || []).filter(Boolean);
    return !tab || tab === 'all' ? list : list.filter(i => categoryOf(i) === tab);
}

/** The tabs as drawn: [{ id, label, icon, count }]. */
export function bagTabs(items, tabs = BAG_TABS, categoryOf = bagCategory) {
    const list = (items || []).filter(Boolean);
    return tabs.map(([id, label, icon]) => ({ id, label, icon, count: id === 'all' ? list.length : list.filter(i => categoryOf(i) === id).length }));
}

/** The tab to the left (step -1) or right (+1) of the open one, wrapping round. */
export function stepTab(tabs, current, step) {
    const ids = tabs.map(t => (Array.isArray(t) ? t[0] : t.id));
    const i = Math.max(0, ids.indexOf(current));
    return ids[(i + step + ids.length) % ids.length];
}

/** The level a piece of gear shows in its slot (null for anything that has no level). */
export function levelOf(item) {
    if (!item) return null;
    if (item.level === undefined || item.level === null) return null;
    return item._ref || GEAR_TYPES.has(((defOf(item) || {}).type || '').toLowerCase()) ? item.level : null;
}

/** The grid's geometry inside a bag panel at x, y, w, h. */
export function bagLayout(x, y, w, h, { tabs = true, foot = true } = {}) {
    const listY = y + PANEL_TITLE_H + (tabs ? 10 + PANEL_TABS_H + 14 : 12);
    const footH = foot ? BAG_FOOT_H : 0;
    const listH = y + h - footH - 10 - listY;
    const cols = Math.max(1, Math.floor((w - 40 - UITheme.scrollbar.width + BAG_GAP) / (BAG_SLOT + BAG_GAP)));
    const gridW = cols * BAG_SLOT + (cols - 1) * BAG_GAP;
    const startX = x + Math.floor((w - UITheme.scrollbar.width / 2 - gridW) / 2);
    return { x, y, w, h, listY, listH, cols, startX, itemH: BAG_SLOT + BAG_GAP, footH, tabsY: y + PANEL_TITLE_H + 10 };
}

/** Where the index-th slot is (before clipping) with the grid scrolled by scroll. */
export function bagSlotRect(L, index, scroll = 0) {
    const col = index % L.cols, row = Math.floor(index / L.cols);
    return { x: L.startX + col * L.itemH, y: L.listY + row * L.itemH - scroll, w: BAG_SLOT, h: BAG_SLOT };
}

/** How far the grid can scroll for count items. */
export function bagMaxScroll(L, count) {
    const rows = Math.ceil(count / L.cols);
    return Math.max(0, rows * L.itemH - BAG_GAP - L.listH);
}

/** A framed panel with its name in the top left and a note (a count, the open tab) on the right, a line under them. Returns the content top. */
export function drawFramedPanel(ui, x, y, w, h, title, note = '') {
    ui.drawPanel(x, y, w, h, UITheme.colors.panelBg);
    ui.drawText(title, x + 24, y + 50, UITheme.fonts.sectionHeading, UITheme.colors.textHighlight, 'left', 'alphabetic', w - 48);
    if (note) {
        ui.ctx.save();
        ui.ctx.font = UITheme.fonts.sectionHeading; const titleW = ui.ctx.measureText(title).width;
        ui.ctx.restore();
        ui.drawText(note, x + w - 24, y + 46, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'right', 'alphabetic', Math.max(60, w - 72 - titleW));
    }
    ui.drawLine(x + 16, y + PANEL_TITLE_H - 6, x + w - 16, y + PANEL_TITLE_H - 6, UITheme.colors.border, 1);
    return y + PANEL_TITLE_H;
}

/**
 * A row of tabs drawn as item pictures (a sword for gear, a tonic for the rest...), "ALL" in words, each with how many it holds beside it.
 * tabs: [{ id, label, icon, count }]; the hitbox of each is prefix + id ("BAG_GEAR"). Empty tabs are dimmed. Returns the y under the row.
 */
export const TAB_ICON = 64;      // an icon tab's picture, pixel for pixel (its cell on the item sheets)
const ICON_ROOM = 52;            // the room it is given: a picture does not reach the edges of its cell
export const TAB_ARROW_W = 30;   // the scroll arrows at the ends of a row that does not fit
const TAB_GAP = 6, TAB_PAD = 8, COUNT_GAP = 6;

/* how far each row of icon tabs is scrolled, by hitbox prefix: { offset, active } (the open tab is scrolled into view when it changes) */
const TAB_SCROLL = {};

/** The width every tab gets in a row w wide: [widths], and whether the row scrolls. Each tab needs room for its picture (or label) and
 *  its count at full size; when they all fit the spare room is shared out evenly, otherwise every tab is as wide as the widest needs and
 *  the row scrolls between two arrows. `need` is each tab's own need. */
export function iconTabWidths(need, w) {
    const n = need.length;
    const total = need.reduce((a, b) => a + b, 0) + TAB_GAP * (n - 1);
    if (total <= w) {
        const spare = (w - total) / n;
        return { widths: need.map(v => v + spare), scrolls: false };
    }
    const tw = Math.max(...need);
    return { widths: need.map(() => tw), scrolls: true };
}

/** How far a row of tabs lefts[i]..lefts[i]+widths[i] wide must be scrolled so tab i shows in full in a strip stripW wide. */
export function scrollTabIntoView(offset, left, width, stripW) {
    if (left < offset) return left;
    if (left + width > offset + stripW) return left + width - stripW;
    return offset;
}

/**
 * A row of tabs drawn as item pictures (a sword for weapons, a tonic for remedies...), "ALL" in words, each with how many it holds beside it,
 * all at full size. When the row is too long for w it scrolls sideways: arrows at both ends (hitboxes prefix + "SCROLL_L" / "SCROLL_R",
 * which scroll it themselves), the open tab always scrolled into view (Q / E). tabs: [{ id, label, icon, count }]; the hitbox of each is
 * prefix + id ("BAG_WEAPONS"). Empty tabs are dimmed. Returns the y under the row.
 */
export function drawIconTabs(ui, loader, focusId, hitboxes, tabs, activeId, prefix, x, y, w, h = PANEL_TABS_H) {
    if (!tabs || !tabs.length) return y;
    const ctx = ui.ctx;
    // what each tab holds and the room it needs at full size
    ctx.save();
    ctx.font = UITheme.fonts.cardMono; const twoDigits = ctx.measureText('00').width;
    const parts = tabs.map(t => {
        const def = t.icon && ItemDefinitions[t.icon];
        const count = String(t.count || 0);
        ctx.font = UITheme.fonts.cardTitle; const labelW = def ? ICON_ROOM : ctx.measureText(t.label.toUpperCase()).width + 8;
        ctx.font = UITheme.fonts.cardMono; const countW = ctx.measureText(count).width;
        return { def, count, labelW, countW, need: Math.ceil(TAB_PAD + labelW + COUNT_GAP + Math.max(countW, twoDigits) + TAB_PAD) };
    });
    ctx.restore();

    let { widths, scrolls } = iconTabWidths(parts.map(p => p.need), w);
    const stripX = scrolls ? x + TAB_ARROW_W + TAB_GAP : x;
    const stripW = scrolls ? w - 2 * (TAB_ARROW_W + TAB_GAP) : w;
    // a scrolling row shows a whole number of tabs, so none is ever cut in half beside an arrow
    if (scrolls) {
        const shown = Math.max(1, Math.floor((stripW + TAB_GAP) / (widths[0] + TAB_GAP)));
        widths = widths.map(() => (stripW - TAB_GAP * (shown - 1)) / shown);
    }
    const lefts = [];
    widths.reduce((at, tw) => { lefts.push(at); return at + tw + TAB_GAP; }, 0);
    const content = lefts[lefts.length - 1] + widths[widths.length - 1];
    const maxOffset = Math.max(0, content - stripW);

    const st = TAB_SCROLL[prefix] || (TAB_SCROLL[prefix] = { offset: 0, active: null });
    const ai = tabs.findIndex(t => t.id === activeId);
    if (st.active !== activeId && ai >= 0) { st.offset = scrollTabIntoView(st.offset, lefts[ai], widths[ai], stripW); st.active = activeId; }
    st.offset = scrolls ? Math.max(0, Math.min(maxOffset, st.offset)) : 0;

    ctx.save();
    ctx.beginPath(); ctx.rect(stripX, y - 2, stripW, h + 4); ctx.clip();
    tabs.forEach((t, i) => {
        const tw = Math.round(widths[i]);
        const tx = Math.round(stripX + lefts[i] - st.offset);
        if (tx + tw <= stripX + 2 || tx >= stripX + stripW - 2) return;   // scrolled out of sight
        const p = parts[i];
        const id = `${prefix}${t.id.toUpperCase()}`;
        const active = t.id === activeId;
        ui.drawTab(tx, y, tw, h, '', ui.flags(id, focusId, { selected: active }));
        const prevAlpha = ctx.globalAlpha;
        if (!t.count && !active) ctx.globalAlpha = 0.4;
        // the picture (or ALL) and the count side by side, centred in the tab
        const gx = tx + Math.floor((tw - (p.labelW + COUNT_GAP + p.countW)) / 2), my = y + h / 2;
        if (p.def) ui.drawItemIcon(loader, p.def, gx - (TAB_ICON - ICON_ROOM) / 2, Math.floor(my - TAB_ICON / 2), TAB_ICON, TAB_ICON);
        else ui.drawText(t.label.toUpperCase(), gx, my + 1, UITheme.fonts.cardTitle, active ? UITheme.colors.textHighlight : UITheme.colors.textMain, 'left', 'middle');
        ui.drawText(p.count, gx + p.labelW + COUNT_GAP, my + 2, UITheme.fonts.cardMono, active ? UITheme.colors.textHighlight : UITheme.colors.textMuted, 'left', 'middle');
        ctx.globalAlpha = prevAlpha;
        if (active) ui.drawRect(tx + 4, y + h - 3, tw - 8, 3, UITheme.colors.textHighlight);
        // only the part of a tab that shows can be clicked
        const vx = Math.max(tx, stripX), vx2 = Math.min(tx + tw, stripX + stripW);
        hitboxes.push({ id, x: vx, y, w: vx2 - vx, h, type: 'tab' });
    });
    ctx.restore();

    if (scrolls) {
        const step = widths[0] + TAB_GAP;
        const arrow = (side) => {
            const left = side === 'L';
            const ax = left ? x : x + w - TAB_ARROW_W;
            const id = `${prefix}SCROLL_${side}`;
            const can = left ? st.offset > 0.5 : st.offset < maxOffset - 0.5;
            ui.drawTab(ax, y, TAB_ARROW_W, h, '', ui.flags(id, can ? focusId : null, {}));
            const prevAlpha = ctx.globalAlpha;
            if (!can) ctx.globalAlpha = 0.3;
            // a small chevron
            const cx = ax + TAB_ARROW_W / 2, cy = y + h / 2, s = 7;
            ctx.save();
            ctx.strokeStyle = UITheme.colors.textHighlight; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx + (left ? s / 2 : -s / 2), cy - s); ctx.lineTo(cx + (left ? -s / 2 : s / 2), cy); ctx.lineTo(cx + (left ? s / 2 : -s / 2), cy + s);
            ctx.stroke();
            ctx.restore();
            ctx.globalAlpha = prevAlpha;
            hitboxes.push({
                id, x: ax, y, w: TAB_ARROW_W, h, type: 'tab',
                // scrolls the row a tab along, snapping to the tabs' edges (a click with nowhere to go is silent)
                sharedAction: () => {
                    if (!can) return false;
                    const at = Math.round(st.offset / step) + (left ? -1 : 1);
                    st.offset = Math.max(0, Math.min(maxOffset, at * step));
                    return true;
                }
            });
        };
        arrow('L'); arrow('R');
    }
    return y + h;
}

/** One stable colour per party slot so members with the same initial can still be told apart. */
export function holderColor(memberIndex) {
    const palette = ['#c9a227', '#4f8fc0', '#b5525c', '#5fa86b', '#9a6bc2', '#d1823b'];
    return palette[(memberIndex || 0) % palette.length];
}

/** A small square with the wearer's initial, tinted by party slot, on top of a slot. */
export function drawHolderBadge(ui, x, y, size, name, memberIndex) {
    const color = holderColor(memberIndex);
    const initial = (name || '?').trim().charAt(0).toUpperCase();
    ui.drawRect(x, y, size, size, 'rgba(0, 0, 0, 0.85)');
    ui.drawRect(x, y, size, size, color, false);
    ui.drawText(initial, x + Math.floor(size / 2), y + Math.floor(size / 2) + 1, UITheme.fonts.cardTitle, color, 'center', 'middle');
}

/** One bag slot: the frame, its state (focused / chosen), the picture and its badges. */
export function drawBagSlot(ui, loader, item, x, y, flags, { hidden = false, dim = false, price = null, level = null, holder = null } = {}) {
    const S = BAG_SLOT;
    ui.drawSlot(x, y, S, S, UITheme.colors.bgScale[1]);
    ui.drawStateBox(x, y, S, S, flags);
    if (hidden) return;
    const def = defOf(item);
    if (!def) {
        ui.drawText('?', x + S / 2, y + S / 2, UITheme.fonts.header, UITheme.colors.textMuted, 'center', 'middle');
        return;
    }
    const prevAlpha = ui.ctx.globalAlpha;
    if (dim) ui.ctx.globalAlpha = 0.35;
    ui.drawItemIcon(loader, def, x + (S - 64) / 2, y + (S - 64) / 2, 64, 64);
    ui.ctx.globalAlpha = prevAlpha;

    if (level !== null && level !== undefined) {
        ui.drawText(`Lv${level || 0}`, x + 7, y + S - 5, UITheme.fonts.cardMono, UITheme.colors.textMuted, 'left', 'bottom');
    }
    if (holder) drawHolderBadge(ui, x + 4, y + 4, 28, holder.name, holder.index);
    else if (price !== null && price !== undefined) {
        ui.drawText(String(price), x + 8, y + 6, UITheme.fonts.cardMono, UITheme.colors.textHighlight, 'left', 'top');
    }
    if ((item.qty || 1) > 1) {
        ui.drawText(`${item.qty}`, x + S - 7, y + S - 5, UITheme.fonts.small, UITheme.colors.textHighlight, 'right', 'bottom');
    }
}

/**
 * Draws a whole bag panel and registers its hitboxes (tabs, slots, scrollbar thumb). Returns the layout (bagLayout) plus
 * { maxScroll, scroll, contentH }.
 *
 * opts:
 *   x, y, w, h, hitboxes, focusId     where, the list hitboxes go into, the focused hitbox (mouse hover or keyboard cursor)
 *   title ('Your Bag'), note          the panel's name; the note on the right (default: how many items, or of what)
 *   tabs, activeTab, tabPrefix        [{ id, label, icon, count }] (bagTabs), the open one, the hitbox prefix ('BAG_'); no tabs: null
 *   items                             what the open tab shows, in order
 *   slotId(item, i)                   the slot's hitbox id (default `${slotPrefix}${i}`), slotPrefix default 'BAG_ITEM_'
 *   hitboxExtra(item, i)              more fields for a slot's hitbox
 *   selected(item, i), hidden(item, i), dim(item, i), price(item), holder(item), level(item)
 *   noFocus                           no slot is "highlighted" (a menu is open / something is being carried)
 *   scroll, scrollId                  the scroll offset; the scrollbar thumb's hitbox id
 *   emptyText                         shown when there is nothing ('Empty' / 'None here')
 *   currency | footLabel, footValue   the foot's left side ("Currency 100"); hint: its right side
 *   dropTarget                        mark the whole grid as where a carried item lands
 */
export function drawBagPanel(ui, loader, opts) {
    const { x, y, w, h, hitboxes = [], focusId = null, items = [], tabs = null } = opts;
    const hasFoot = opts.currency !== undefined || opts.footValue !== undefined || !!opts.hint;
    const L = bagLayout(x, y, w, h, { tabs: !!(tabs && tabs.length), foot: hasFoot });

    const openTab = tabs && tabs.find(t => t.id === opts.activeTab);
    const note = opts.note !== undefined ? opts.note
        : `${items.length} ${openTab && openTab.id !== 'all' ? (items.length === 1 && ONE_OF[openTab.id]) || openTab.label.toLowerCase() : (items.length === 1 ? 'item' : 'items')}`;
    drawFramedPanel(ui, x, y, w, h, opts.title || 'Your Bag', note);
    if (tabs && tabs.length) drawIconTabs(ui, loader, focusId, hitboxes, tabs, opts.activeTab, opts.tabPrefix || 'BAG_', x + 16, L.tabsY, w - 32, PANEL_TABS_H);

    if (hasFoot) _drawFoot(ui, x, y + h - L.footH, w, L.footH, opts);

    // --- the grid ---
    const maxScroll = bagMaxScroll(L, items.length);
    const scroll = Math.max(0, Math.min(maxScroll, opts.scroll || 0));
    const slotId = opts.slotId || ((_, i) => `${opts.slotPrefix || 'BAG_ITEM_'}${i}`);
    const slotFocus = opts.noFocus ? null : focusId;

    ui.ctx.save();
    ui.startClip(x, L.listY - 2, w, L.listH + 4);
    if (!items.length) {
        ui.drawStyled('empty', opts.emptyText || (opts.activeTab && opts.activeTab !== 'all' ? 'None here' : 'Empty'), x + w / 2, L.listY + 72);
    }
    items.forEach((item, i) => {
        const r = bagSlotRect(L, i, scroll);
        if (r.y > L.listY + L.listH || r.y + r.h < L.listY) return;
        const id = slotId(item, i);
        const flags = ui.flags(id, slotFocus, { selected: !!(opts.selected && opts.selected(item, i)) });
        const top = Math.max(r.y, L.listY), bottom = Math.min(r.y + r.h, L.listY + L.listH);
        if (bottom > top) hitboxes.push({ id, x: r.x, y: top, w: r.w, h: bottom - top, type: 'inventory', index: i, ...(opts.hitboxExtra ? opts.hitboxExtra(item, i) : {}) });
        drawBagSlot(ui, loader, item, r.x, r.y, flags, {
            hidden: !!(opts.hidden && opts.hidden(item, i)),
            dim: !!(opts.dim && opts.dim(item, i)),
            price: opts.price ? opts.price(item) : null,
            holder: opts.holder ? opts.holder(item) : null,
            level: opts.level ? opts.level(item) : levelOf(item),
        });
    });
    ui.endClip();
    ui.ctx.restore();

    if (opts.dropTarget) ui.drawDropTarget(x + 8, L.listY - 6, w - 16, L.listH + 12, true);

    const contentH = maxScroll + L.listH;
    if (maxScroll > 0) {
        const sx = x + w - UITheme.scrollbar.width - 12;
        const id = opts.scrollId || 'SCROLLBAR_THUMB_BAG';
        const thumb = ui.drawScrollbar(sx, L.listY, UITheme.scrollbar.width, L.listH, scroll, maxScroll, L.listH, ui.flags(id, focusId));
        if (thumb) hitboxes.push({ id, x: sx - 5, y: thumb.y, w: UITheme.scrollbar.width + 10, h: thumb.h, type: 'scrollbar_thumb' });
    }
    return { ...L, maxScroll, scroll, contentH };
}

function _drawFoot(ui, x, y, w, h, opts) {
    ui.drawLine(x + 16, y, x + w - 16, y, UITheme.colors.border, 1);
    const my = y + h / 2 + 1;
    let left = x + 24;
    const label = opts.currency !== undefined ? 'Currency' : opts.footLabel;
    const value = opts.currency !== undefined ? opts.currency : opts.footValue;
    if (value !== undefined) {
        ui.drawText(label || '', left, my, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'left', 'middle');
        ui.ctx.save(); ui.ctx.font = UITheme.fonts.cardSmall; left += ui.ctx.measureText(label || '').width + 10; ui.ctx.restore();
        ui.drawText(String(value), left, my, UITheme.fonts.cardTitle, UITheme.colors.textHighlight, 'left', 'middle');
        ui.ctx.save(); ui.ctx.font = UITheme.fonts.cardTitle; left += ui.ctx.measureText(String(value)).width + 24; ui.ctx.restore();
    }
    if (opts.hint) {
        const room = x + w - 24 - left;
        if (room > 60) ui.drawText(opts.hint, x + w - 24, my, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'right', 'middle', room);
    }
}
