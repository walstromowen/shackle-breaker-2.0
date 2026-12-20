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

/* The row of tabs: centred along the top of the screen. A menu screen keeps everything below `bottom` while the menu is open. */
export const MENU_BAR = { y: 14, h: 58, tabW: 226, gap: 10, bottom: 88 };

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

/** Where each tab is drawn on a canvas `width` wide: [{ ...tab, x, y, w, h, hitId }]. */
export function menuTabRects(width) {
    const { y, h, tabW, gap } = MENU_BAR;
    const total = MENU_TABS.length * tabW + (MENU_TABS.length - 1) * gap;
    const x0 = Math.round((width - total) / 2);
    return MENU_TABS.map((t, i) => ({ ...t, x: x0 + i * (tabW + gap), y, w: tabW, h, hitId: `menutab_${t.id}` }));
}

/**
 * Draws the row: the open screen's tab selected, the one under the mouse highlighted, a tab that cannot be opened here dimmed, a gold
 * star on a tab with something waiting (a skill point to spend, a quest to hand in).
 * @param ui CanvasUI   @param iconSheet the ui_icons sheet (64 px cells) or null
 * @param opts { active, focusId, disabled: Set of tab ids, badges: Set of tab ids }
 */
export function drawMenuTabs(ui, iconSheet, opts = {}) {
    const ctx = ui.ctx;
    const { active = null, focusId = null, disabled = new Set(), badges = new Set() } = opts;
    const rects = menuTabRects(ctx.canvas.width);
    // a band behind the row, so it reads as one bar over whatever the screen drew underneath
    const first = rects[0], last = rects[rects.length - 1];
    ui.drawPanel(first.x - 12, MENU_BAR.y - 6, last.x + last.w - first.x + 24, MENU_BAR.h + 12, 'rgba(10, 11, 14, 0.92)');
    for (const r of rects) {
        const off = disabled.has(r.id);
        const flags = ui.flags(r.hitId, off ? null : focusId, { selected: r.id === active });
        ui.drawPanel(r.x, r.y, r.w, r.h, r.id === active ? 'rgba(52, 44, 30, 0.9)' : 'rgba(25, 23, 20, 0.7)');
        ui.drawStateBox(r.x, r.y, r.w, r.h, flags, { inset: true });
        ctx.save();
        if (off) ctx.globalAlpha = 0.35;
        if (iconSheet) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(iconSheet, r.icon.col * 64, r.icon.row * 64, 64, 64, r.x + 12, r.y + (r.h - 48) / 2, 48, 48);
        }
        const color = r.id === active ? UITheme.colors.textHighlight : ui.stateTextColor(flags, UITheme.colors.textMain);
        ui.drawText(r.label.toUpperCase(), r.x + 72, r.y + r.h / 2 + 7, UITheme.fonts.body, color, 'left', 'alphabetic', r.w - 84);
        ctx.restore();
        if (badges.has(r.id)) drawStar(ctx, r.x + r.w - 16, r.y + 16);
    }
    return rects;
}

/* A small gold disc with a star (the overworld Menu button's badge), centred on (cx, cy). */
function drawStar(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = '#e6b93c';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1a1710';
    ctx.stroke();
    ctx.fillStyle = '#1a1710';
    ctx.font = 'bold 15px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u2605', cx, cy + 1);
    ctx.restore();
}
