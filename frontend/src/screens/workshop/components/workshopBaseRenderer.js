import { UITheme } from '../../../ui/UITheme.js';
import { ItemDefinitions } from '../../../../../shared/items/itemDefinitions.js';

/* The one look of every crafting screen (the Crafting Bag, the Anvil, the benches, the Enchanter's Table): a header across the top, then three
   framed panels (recipes, the item, the bag). WorkshopRenderer lays them out; each panel draws its frame and its tabs with these. */
export const PANEL_TITLE_H = 72;   // the panel's name and the line under it
export const PANEL_TABS_H = 60;    // a row of icon tabs under it

export class WorkshopBaseRenderer {
    constructor(ui, loader) {
        this.ui = ui;
        this.ctx = ui.ctx;
        this.loader = loader;
        this.padding = 36;

        // Source cell size (px) of every icon sheet read by the workshop renderers.
        // Subclasses (recipe, details, inventory) inherit this.
        this.ICON_SRC_SIZE = 64;
    }

    formatValue(val, forceSign = false) {
        if (typeof val !== 'number') return val;
        let isDecimal = val % 1 !== 0;
        let displayVal = isDecimal ? +(val * 100).toFixed(1) : val;
        let str = '';
        if (forceSign && displayVal > 0) str += '+';
        str += displayVal;
        if (isDecimal) str += '%';
        return str;
    }

    getStatColor(rawKey) {
        if (!rawKey) return UITheme.colors.textMain;
        const k = rawKey.toLowerCase();
        if (UITheme.colors[k]) return UITheme.colors[k];
        if (UITheme.colors.types && UITheme.colors.types[k]) return UITheme.colors.types[k];
        if (k.includes('hp') || k.includes('health')) return UITheme.colors.hp || "#8c1c1c";
        if (k.includes('stm') || k.includes('stamina')) return UITheme.colors.stm || "#4a5d4e";
        if (k.includes('ins') || k.includes('insight')) return UITheme.colors.ins || "#4a5b70";
        if (k.includes('atk') || k.includes('attack') || k.includes('damage')) return UITheme.colors.attack || "#9e1a1a";
        if (k.includes('def') || k.includes('block')) return UITheme.colors.defense || "#3b4e60";
        return UITheme.colors.textMain;
    }

    drawIcon(def, x, y, size = 64) {
        if (!def) return;

        // Picks the right sprite sheet for the item's category (weapons, armor, consumables,
        // materials ...) - see CanvasUI.drawItemIcon
        this.ui.drawItemIcon(this.loader, def, x, y, size, this.ICON_SRC_SIZE);
    }

    /**
     * A tab in the shared state look: the open tab is "selected" (bar), the one under the mouse / keyboard cursor is
     * "highlighted". Registers the tab's hitbox.
     */
    drawTab(state, hitboxes, label, x, y, w, h, isActive, id) {
        this.ui.drawTab(x, y, w, h, label, this.ui.flags(id, state.hoveredHitboxId, { selected: isActive }));

        hitboxes.push({ id, x, y, w, h, type: 'tab' });
    }

    /**
     * A framed panel with its name in the top left and a note (a count, the open tab) on the right, a line under them.
     * Returns the y the panel's content starts at.
     */
    drawFramedPanel(x, y, w, h, title, note = '') {
        this.ui.drawPanel(x, y, w, h, UITheme.colors.panelBg);
        this.ui.drawText(title, x + 24, y + 50, UITheme.fonts.sectionHeading, UITheme.colors.textHighlight, 'left', 'alphabetic');
        if (note) this.ui.drawText(note, x + w - 24, y + 46, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'right', 'alphabetic');
        this.ui.drawLine(x + 16, y + PANEL_TITLE_H - 6, x + w - 16, y + PANEL_TITLE_H - 6, UITheme.colors.border, 1);
        return y + PANEL_TITLE_H;
    }

    /**
     * A row of tabs drawn as item pictures (a sword for weapons, a tonic for supplies...), "ALL" in words, each with how many it holds in its
     * corner. tabs: [{ id, label, icon, count }]; the hitbox of each is prefix + id ("CAT_WEAPONS"). Empty tabs are dimmed.
     */
    drawIconTabs(state, hitboxes, tabs, activeId, prefix, x, y, w, h = PANEL_TABS_H) {
        if (!tabs || !tabs.length) return y;
        const gap = 6;
        const tw = Math.floor((w - gap * (tabs.length - 1)) / tabs.length);
        tabs.forEach((t, i) => {
            const tx = x + i * (tw + gap);
            const id = `${prefix}${t.id.toUpperCase()}`;
            const active = t.id === activeId;
            this.ui.drawTab(tx, y, tw, h, '', this.ui.flags(id, state.hoveredHitboxId, { selected: active }));
            const prevAlpha = this.ctx.globalAlpha;
            if (!t.count && !active) this.ctx.globalAlpha = 0.4;
            // the picture (or ALL) and the count side by side, centred in the tab
            const def = t.icon && ItemDefinitions[t.icon];
            const count = String(t.count || 0), ICON = 42;
            this.ctx.save();
            this.ctx.font = UITheme.fonts.cardTitle; const labelW = def ? ICON : this.ctx.measureText(t.label.toUpperCase()).width;
            this.ctx.font = UITheme.fonts.cardMono; const countW = this.ctx.measureText(count).width;
            this.ctx.restore();
            const gx = tx + Math.floor((tw - (labelW + 8 + countW)) / 2), my = y + h / 2;
            if (def) this.drawIcon(def, gx, Math.floor(my - ICON / 2), ICON);
            else this.ui.drawText(t.label.toUpperCase(), gx, my + 1, UITheme.fonts.cardTitle, active ? UITheme.colors.textHighlight : UITheme.colors.textMain, 'left', 'middle');
            this.ui.drawText(count, gx + labelW + 8, my + 2, UITheme.fonts.cardMono, active ? UITheme.colors.textHighlight : UITheme.colors.textMuted, 'left', 'middle');
            this.ctx.globalAlpha = prevAlpha;
            if (active) this.ui.drawRect(tx + 4, y + h - 3, tw - 8, 3, UITheme.colors.textHighlight);
            hitboxes.push({ id, x: tx, y, w: tw, h, type: 'tab' });
        });
        return y + h;
    }

    /** The list scrollbar (shared look). Registers the thumb as a drag hitbox. */
    drawListScrollbar(x, y, viewportH, contentH, scrollOffset, prefix, hitboxes, focusId = null) {
        const width = UITheme.scrollbar.width;
        const id = `SCROLLBAR_THUMB_${prefix}`;
        const thumb = this.ui.drawScrollbar(x, y, width, viewportH, scrollOffset, contentH - viewportH, viewportH,
            this.ui.flags(id, focusId));
        if (!thumb) return;
        hitboxes.push({ id, x: x - 5, y: thumb.y, w: width + 10, h: thumb.h, type: 'scrollbar_thumb' });
    }

    // --- Equipped-gear holder helpers (shared by the inventory grid and the details panel) ---

    /** One stable colour per party slot so members with the same initial can still be told apart. */
    getHolderColor(memberIndex) {
        const palette = ['#c9a227', '#4f8fc0', '#b5525c', '#5fa86b', '#9a6bc2', '#d1823b'];
        return palette[(memberIndex || 0) % palette.length];
    }

    /** "mainHand" / "main_hand" -> "Main Hand" */
    formatSlotName(slot) {
        if (!slot) return '';
        return String(slot)
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/[_-]+/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase());
    }

    /**
     * Small square badge with the holder's initial, tinted by party slot.
     * Drawn on top of an item slot so you can see at a glance who is wearing it.
     */
    drawHolderBadge(x, y, size, name, memberIndex) {
        const color = this.getHolderColor(memberIndex);
        const initial = (name || '?').trim().charAt(0).toUpperCase();

        this.ui.drawRect(x, y, size, size, 'rgba(0, 0, 0, 0.85)');
        this.ui.drawRect(x, y, size, size, color, false);
        this.ui.drawText(initial, x + Math.floor(size / 2), y + Math.floor(size / 2) + 1, UITheme.fonts.cardTitle, color, 'center', 'middle');
    }

    getRarityColor(rarity) {
        if (!rarity) return UITheme.colors.textMain;

        const rarityColors = {
            common: UITheme.colors.textMain || '#ffffff',
            uncommon: UITheme.colors.success || '#4caf50',
            rare: UITheme.colors.insight || '#2196f3',
            epic: UITheme.colors.corruption || '#9c27b0',
            legendary: UITheme.colors.textHighlight || '#ffeb3b',
        };

        return rarityColors[rarity.toLowerCase()] || UITheme.colors.textMain;
    }
}
