import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { SCREEN_LAYOUT } from '../../ui/screenLayout.js';
import { WorkshopRecipeRenderer } from './components/workshopRecipeRenderer.js';
import { WorkshopDetailsRenderer } from './components/workshopDetailsRenderer.js';
import { WorkshopInventoryRenderer } from './components/workshopInventoryRenderer.js';
import { menuTop } from '../../ui/menuTabs.js';
import { drawNotice } from '../../ui/notice.js';

/* Every crafting screen, one layout (the Crafting Bag, the Anvil, the Forge, the benches, the Enchanter's Table):
     a header      the station's name and what it is for
     three panels  recipes (tabs by kind) | the chosen item (description, stats, skills; what it costs and the button) | the bag (the shared
                   bag look, ui/bagPanel.js, with the party's currency at its foot)
     a hint line   the keys, under the panels
   The Back button is the standard one in the bottom-left corner (SceneManager draws it), so the recipes panel stops above it. */
export const WORKSHOP_LAYOUT = { ...SCREEN_LAYOUT, leftShare: 0.29, rightShare: 0.29 };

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
        // in the game menu (no header: the Crafting tab names it) the panels span the same height as every menu screen's, y 88 to 936
        const menu = !!menuTop();
        const top = menu ? menuTop() + 8 : L.headerH + 12, bottom = menu ? 936 : h - L.hintH;
        const inner = w - L.margin * 2 - L.gap * 2;
        const leftW = Math.round(inner * L.leftShare), rightW = Math.round(inner * L.rightShare), centerW = inner - leftW - rightW;
        const ph = bottom - top;
        const left = { x: L.margin, y: top, w: leftW, h: menu ? ph : UITheme.backButtonBox().y - 16 - top };   // the Back button sits under it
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
        // what the station is for, beside its name (a smaller hand, then cut short, when it is long)
        if (state.stationBlurb) {
            const bx = L.margin + 8 + tw + 28, room = w - L.margin - 8 - bx;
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
        // in the game menu its Crafting tab names the screen: no header under it
        if (!menuTop()) this._drawHeader(state, w);

        const { left, center, right } = WorkshopRenderer.panels(w, h);

        // 1. Recipes (or the table's steps)
        this.recipeRenderer.render(state, left, hitboxes);

        // 2. The item: a recipe's, a piece of gear's upgrade, or the table's enchanting
        this.detailsRenderer.framePanel(center, state);
        if (state.isEnchanting) {
            this.detailsRenderer.renderEnchantDetails(state, center.x, center.w, h, hitboxes);   // with no weapon yet: what to do first
        } else if (state.isTempering) {
            this.detailsRenderer.renderTemperDetails(state, center.x, center.w, h, hitboxes);
        } else if (state.selectedUpgradeItem) {
            this.detailsRenderer.renderUpgradeDetails(state, center.x, center.w, h, hitboxes);
        } else {
            this.detailsRenderer.renderRecipeDetails(state, center.x, center.w, h, hitboxes);
        }

        // 3. The bag
        this.inventoryRenderer.render(state, right, hitboxes);
        this.inventoryRenderer.drawInputPrompts(state, w, h, hitboxes);

        drawNotice(this.ui, state.notice, w / 2);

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
