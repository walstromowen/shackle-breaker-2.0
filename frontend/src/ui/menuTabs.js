// frontend/src/ui/menuTabs.js
//
// The game menu: one row of tabs along the top of the menu screens (Party, Character, Level Up, Journal, Map, Crafting, System). The overworld's
// Menu button (or Esc) opens it on Party; from there a click on a tab, or Tab / Shift+Tab, goes straight to another menu screen without
// going back to the world. The scene manager draws the row and adds its hitboxes after the screen has drawn (like the shared Back button);
// the screens only keep the space above MENU_BAR.bottom free while the menu is open (menuTop()).
import { UITheme } from './UITheme.js';

export const MENU_TABS = [
    { id: 'party',     label: 'Party',     scene: 'party',             icon: { col: 1, row: 0 } },
    { id: 'character', label: 'Character', scene: 'character_summary', icon: { col: 2, row: 0 } },
    { id: 'levelup',   label: 'Level Up',  scene: 'level_up',          icon: { col: 7, row: 0 } },   // open even with no points to spend
    { id: 'journal',   label: 'Journal',   scene: 'journal',           icon: { col: 3, row: 0 } },
    { id: 'map',       label: 'Map',       scene: 'world_map',         icon: { col: 6, row: 0 } },
    { id: 'crafting',  label: 'Crafting',  scene: 'workshop',          icon: { col: 4, row: 0 } },
    { id: 'system',    label: 'System',    scene: 'saves',             icon: { col: 5, row: 0 } }
];

/* The row of tabs along the top of the screen. A menu screen keeps everything below `bottom` while the menu is open. */
export const MENU_BAR = { y: 10, h: 52, gap: 10, bottom: 80 };

/* The row runs edge to edge with each screen's own panels: [left, right] margins of the tab that is open (the character screen's columns
   reach further right than left: its bag panel stops 16 px from the edge). */
export const MENU_EDGES = {
    party: [36, 36], character: [36, 16], levelup: [48, 48], journal: [48, 48], map: [48, 48], crafting: [32, 32], system: [48, 48]
};

/* A tab with something waiting (a point to spend, a quest to hand in) glows gold, fading slowly in and out over this many seconds. */
export const PULSE_SECONDS = 2.6;

/* Is the game menu open (the player came in through the Menu button or a menu shortcut)? Set by the scene manager. */
export const MenuHub = { active: false };

/** How far down a menu screen starts: below the tab row while the menu is open, otherwise the top of the screen. */
export function menuTop() {
    return MenuHub.active ? MENU_BAR.bottom : 0;
}

/** The tab a scene shows as, or null when that screen is not part of the menu right now (the party screen picking a fighter for a battle,
 *  a workshop at a station, the saves screen from the title). */
export function menuTabFor(scene, info = {}) {
    if (scene === 'party') return info.partyMode && info.partyMode !== 'DEFAULT' ? null : 'party';
    if (scene === 'character_summary') return 'character';
    if (scene === 'level_up') return 'levelup';
    if (scene === 'journal') return 'journal';
    if (scene === 'world_map') return 'map';
    if (scene === 'workshop') return info.station === 'any' ? 'crafting' : null;
    if (scene === 'saves') return info.savesMode === 'game' ? 'system' : null;
    return null;
}

/** The tab `step` places along from `id`, wrapping round (Tab / Shift+Tab). */
export function stepMenuTab(id, step) {
    const i = Math.max(0, MENU_TABS.findIndex(t => t.id === id));
    return MENU_TABS[(i + step + MENU_TABS.length) % MENU_TABS.length].id;
}

/* each tab's icon, and the padding round its icon and label */
export const MENU_ICON = Math.min(48, MENU_BAR.h - 8);
const TAB_PAD = 16, ICON_GAP = 10;

/** The width a tab needs to show its icon and label at full size (`measure(text)`: the label's width in the tab font). */
export function menuTabNeed(tab, measure) {
    return TAB_PAD + MENU_ICON + ICON_GAP + measure(tab.label.toUpperCase()) + TAB_PAD;
}

/** Where each tab is drawn on a canvas `width` wide, the row flush with the open screen's panels: [{ ...tab, x, y, w, h, hitId }].
 *  Every tab gets the width its icon and label need at full size, and the rest of the row is shared out evenly, so no label is squeezed. */
export function menuTabRects(width, active = null, measure = (s) => s.length * 16) {
    const { y, h, gap } = MENU_BAR;
    const [left, right] = MENU_EDGES[active] || [48, 48];
    const n = MENU_TABS.length;
    const avail = width - left - right - gap * (n - 1);
    const need = MENU_TABS.map(t => menuTabNeed(t, measure));
    const spare = Math.max(0, avail - need.reduce((a, b) => a + b, 0)) / n;
    const widths = spare > 0 ? need.map(w => w + spare) : need.map(() => avail / n);
    let at = left;
    return MENU_TABS.map((t, i) => {
        const x = Math.round(at);
        at += widths[i];
        const x2 = i === n - 1 ? width - right : Math.round(at);
        at += gap;
        return { ...t, x, y, w: x2 - x, h, hitId: `menutab_${t.id}` };
    });
}

/** How strong a waiting tab's glow is at time `ms` (0..1): a slow, even swell and fade. */
export function pulseLevel(ms) {
    return 0.5 - 0.5 * Math.cos((ms / 1000) * Math.PI * 2 / PULSE_SECONDS);
}

/**
 * Draws the row: the open screen's tab selected, the one under the mouse highlighted, a tab that cannot be opened here dimmed, and a
 * slow gold glow behind a tab with something waiting (a skill point to spend, a quest to hand in).
 * @param ui CanvasUI   @param iconSheet the ui_icons sheet (64 px cells) or null
 * @param opts { active, focusId, disabled: Set of tab ids, pulse: Set of tab ids, now: ms }
 */
export function drawMenuTabs(ui, iconSheet, opts = {}) {
    const ctx = ui.ctx;
    const { active = null, focusId = null, disabled = new Set(), pulse = new Set() } = opts;
    const now = opts.now ?? performance.now();
    ctx.save();
    ctx.font = UITheme.fonts.body;
    const widthOf = {}, byLabel = {};
    for (const t of MENU_TABS) byLabel[t.label.toUpperCase()] = widthOf[t.id] = ctx.measureText(t.label.toUpperCase()).width;
    ctx.restore();
    const rects = menuTabRects(ctx.canvas.width, active, (s) => byLabel[s]);
    // a band behind the row (filling the gaps), so it reads as one bar over whatever the screen drew underneath
    const first = rects[0], last = rects[rects.length - 1];
    ui.drawRect(first.x, MENU_BAR.y, last.x + last.w - first.x, MENU_BAR.h, 'rgba(10, 11, 14, 0.92)', true);
    const glow = pulseLevel(now);
    const icon = MENU_ICON;
    for (const r of rects) {
        const off = disabled.has(r.id);
        const flags = ui.flags(r.hitId, off ? null : focusId, { selected: r.id === active });
        ui.drawPanel(r.x, r.y, r.w, r.h, r.id === active ? 'rgba(52, 44, 30, 0.9)' : 'rgba(25, 23, 20, 0.7)');
        if (pulse.has(r.id) && !off) ui.drawRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, `rgba(230, 185, 60, ${(0.06 + 0.30 * glow).toFixed(3)})`, true);
        ui.drawStateBox(r.x, r.y, r.w, r.h, flags, { inset: true });
        ctx.save();
        if (off) ctx.globalAlpha = 0.35;
        // the icon and label, at full size, centred together in the tab
        const groupW = icon + ICON_GAP + widthOf[r.id];
        const gx = Math.round(r.x + (r.w - groupW) / 2);
        if (iconSheet) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(iconSheet, r.icon.col * 64, r.icon.row * 64, 64, 64, gx, r.y + (r.h - icon) / 2, icon, icon);
        }
        const color = r.id === active ? UITheme.colors.textHighlight : ui.stateTextColor(flags, UITheme.colors.textMain);
        ui.drawText(r.label.toUpperCase(), gx + icon + ICON_GAP, r.y + r.h / 2 + 7, UITheme.fonts.body, color, 'left', 'alphabetic');
        ctx.restore();
    }
    return rects;
}
