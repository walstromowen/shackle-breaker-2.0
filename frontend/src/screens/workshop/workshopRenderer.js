import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { WorkshopRecipeRenderer } from './components/workshopRecipeRenderer.js';
import { WorkshopDetailsRenderer } from './components/workshopDetailsRenderer.js';
import { WorkshopInventoryRenderer } from './components/workshopInventoryRenderer.js';

/* Every crafting screen, one layout (the Crafting Bag, the Anvil, the Forge, the benches, the Enchanter's Table):
     a header      the station's name, what it is for, the party's currency, and the Back button (SceneManager draws it at WORKSHOP_BACK)
     three panels  recipes (tabs by kind) | the chosen item (description, stats, skills; what it costs and the button) | the bag (tabs)
     a hint line   the keys, under the panels */
export const WORKSHOP_LAYOUT = { margin: 32, headerH: 120, gap: 24, hintH: 56, leftShare: 0.29, rightShare: 0.29 };
/** Where the shared Back button goes on these screens: the header's right end (SceneManager SHARED_BACK_BUTTON). */
export const WORKSHOP_BACK = { x: 1920 - WORKSHOP_LAYOUT.margin - UITheme.backButton.w, y: Math.round((WORKSHOP_LAYOUT.headerH - UITheme.backButton.h) / 2) };

export class WorkshopRenderer {
    constructor(ctx, loader) {
        this.ctx = ctx;
        this.loader = loader;
        this.ui = new CanvasUI(ctx);
        this.tooltipSystem = new TooltipSystem(this.ui, loader);

        // Initialize column sub-renderers
        this.recipeRenderer = new WorkshopRecipeRenderer(this.ui, loader);
        this.detailsRenderer = new WorkshopDetailsRenderer(this.ui, loader);
        this.inventoryRenderer = new WorkshopInventoryRenderer(this.ui, loader);
    }

    /** The three panels' boxes for a screen of w x h. */
    static panels(w, h) {
        const L = WORKSHOP_LAYOUT;
        const top = L.headerH + 12, bottom = h - L.hintH;
        const inner = w - L.margin * 2 - L.gap * 2;
        const leftW = Math.round(inner * L.leftShare), rightW = Math.round(inner * L.rightShare), centerW = inner - leftW - rightW;
        const ph = bottom - top;
        const left = { x: L.margin, y: top, w: leftW, h: ph };
        const center = { x: left.x + leftW + L.gap, y: top, w: centerW, h: ph };
        const right = { x: center.x + centerW + L.gap, y: top, w: rightW, h: ph };
        return { left, center, right };
    }

    _drawHeader(state, w) {
        const L = WORKSHOP_LAYOUT, ctx = this.ctx;
        const title = state.stationTitle || 'Workshop';
        const baseY = 84;
        this.ui.drawText(title, L.margin + 8, baseY, UITheme.fonts.header, UITheme.colors.textHighlight, 'left', 'alphabetic');
        ctx.save(); ctx.font = UITheme.fonts.header; const tw = ctx.measureText(title).width; ctx.restore();
        // the party's currency, left of the Back button
        const coins = String(state.partyCurrency ?? 0);
        const rx = WORKSHOP_BACK.x - 36;
        this.ui.drawText(coins, rx, baseY - 10, UITheme.fonts.mono, UITheme.colors.textHighlight, 'right', 'alphabetic');
        ctx.save(); ctx.font = UITheme.fonts.mono; const cw = ctx.measureText(coins).width; ctx.font = UITheme.fonts.cardSmall; const lw = ctx.measureText('Currency').width; ctx.restore();
        this.ui.drawText('Currency', rx - cw - 14, baseY - 10, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'right', 'alphabetic');
        // what the station is for, beside its name: in the room left before the currency (a smaller hand, then cut short, when it is long)
        if (state.stationBlurb) {
            const bx = L.margin + 8 + tw + 28, room = rx - cw - 14 - lw - 40 - bx;
            let font = UITheme.fonts.italic, text = state.stationBlurb;
            ctx.save();
            ctx.font = font;
            if (ctx.measureText(text).width > room) { font = UITheme.fonts.cardItalic; ctx.font = font; }
            while (text.length > 8 && ctx.measureText(text).width > room) text = text.slice(0, -2).trimEnd() + '\u2026';
            ctx.restore();
            if (room > 120) this.ui.drawText(text, bx, baseY - 8, font, UITheme.colors.textMuted, 'left', 'alphabetic');
        }
        this.ui.drawLineWithGothicFlourish(L.margin, L.headerH - 6, w - L.margin * 2, UITheme.colors.borderHighlight);
    }

    render(state) {
        const hitboxes = [];
        if (!state) return hitboxes;

        const w = this.ctx.canvas.width;
        const h = this.ctx.canvas.height;

        this.ui.clearScreen(w, h);
        this.ui.drawColumn(0, 0, w, h, UITheme.colors.bgScale[0]);
        this._drawHeader(state, w);

        const { left, center, right } = WorkshopRenderer.panels(w, h);

        // 1. Recipes (or the table's steps)
        this.recipeRenderer.render(state, left, hitboxes);

        // 2. The item: a recipe's, a piece of gear's upgrade, or the table's enchanting
        this.detailsRenderer.framePanel(center, state);
        if (state.isEnchanting) {
            this.detailsRenderer.renderEnchantDetails(state, center.x, center.w, h, hitboxes);   // with no weapon yet: what to do first
        } else if (state.selectedUpgradeItem) {
            this.detailsRenderer.renderUpgradeDetails(state, center.x, center.w, h, hitboxes);
        } else {
            this.detailsRenderer.renderRecipeDetails(state, center.x, center.w, h, hitboxes);
        }

        // 3. The bag
        this.inventoryRenderer.render(state, right, hitboxes);
        this.inventoryRenderer.drawInputPrompts(state, w, h, hitboxes);

        // --- Tooltip Rendering ---
        if (state.hoveredHitboxId && state.hoveredHitboxId.startsWith('PARTY_ITEM_')) {
            const tooltipState = { ...state };
            tooltipState.filteredInventory = state.bagItems || state.partyInventory || [];

            if (!tooltipState.member) {
                tooltipState.member = { equipment: {}, stats: {} };
            }

            const activeHitbox = hitboxes.find(hb => hb.id === state.hoveredHitboxId);

            if (activeHitbox) {
                const mx = tooltipState.mouse?.x || 0;
                const my = tooltipState.mouse?.y || 0;

                const isMouseInBox = mx >= activeHitbox.x && mx <= activeHitbox.x + activeHitbox.w &&
                                     my >= activeHitbox.y && my <= activeHitbox.y + activeHitbox.h;

                if (!isMouseInBox) {
                    tooltipState.mouse = {
                        x: Math.floor(activeHitbox.x + (activeHitbox.w / 2)),
                        y: Math.floor(activeHitbox.y + (activeHitbox.h / 2))
                    };
                }

                this.tooltipSystem.render(tooltipState, hitboxes);
            }
        }

        if (state.onLayoutUpdate) {
            state.onLayoutUpdate([...hitboxes].reverse());
        }

        return hitboxes;
    }
}
