/**
 * frontend/src/screens/trade/tradeRenderer.js
 *
 * Draws the trade screen (tradeController.js builds the state): the header the shop and the crafting screens have, then three panels in the
 * shared bag look (ui/bagPanel.js) - your bag, what you offer, what they offer - with the coin buttons and each side's "yes" under the offers,
 * Accept in the middle of the bottom row and Cancel in the standard Back corner. Hands every hitbox back to the controller.
 */
import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawBagPanel } from '../../ui/bagPanel.js';

const C = UITheme.colors;
const F = UITheme.fonts;

export class TradeRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
    }

    render(ctx, state) {
        const ui = new CanvasUI(ctx);
        const w = ctx.canvas.width;
        const L = state.layout;
        const focus = state.focusId;
        const hitboxes = [];
        ui.clearScreen(w, ctx.canvas.height);
        ui.drawColumn(0, 0, w, ctx.canvas.height, C.bgScale[0]);

        // header
        const title = `Trade with ${state.partnerName}`;
        ui.drawText(title, 40, 84, F.header, C.textHighlight, 'left', 'alphabetic');
        ctx.save(); ctx.font = F.header; const tw = ctx.measureText(title).width; ctx.restore();
        ui.drawText('Any change by either of you takes back both yeses.', 40 + tw + 28, 76, F.italic, C.textMuted, 'left', 'alphabetic', w - tw - 120);
        ui.drawLineWithGothicFlourish(32, 114, w - 64, C.borderHighlight);

        const bag = drawBagPanel(ui, this.loader, {
            ...L.bag, hitboxes, focusId: focus,
            tabs: state.bagTabs, activeTab: state.bagTab, tabPrefix: 'BAG_',
            items: state.bag, slotId: (r) => `bag_${r.iid}`, hitboxExtra: () => ({ zIndex: 10 }),
            scroll: state.bagScroll, scrollId: 'SCROLLBAR_THUMB_TRADE',
            emptyText: 'Nothing left to offer',
            currency: state.purse, hint: 'Click to offer',
        });
        drawBagPanel(ui, this.loader, {
            ...L.mine, hitboxes, focusId: focus,
            title: 'You Offer', items: state.mine, slotId: (o) => `mine_${o.iid}`, hitboxExtra: () => ({ zIndex: 10 }),
            emptyText: 'Click an item in your bag',
            footLabel: 'Coins', footValue: state.myGold, hint: 'Click to take back',
        });
        drawBagPanel(ui, this.loader, {
            ...L.theirs, hitboxes: [], focusId: null,
            title: `${state.partnerName} Offers`, items: state.theirs,
            emptyText: 'Nothing yet',
            footLabel: 'Coins', footValue: state.theirGold,
        });

        // who has said yes
        const yesY = L.belowY + 120;
        const yes = (ok, who) => `${who} ${ok ? 'accepted' : 'not yet accepted'}`;
        ui.drawText(yes(state.iAccept, 'You:'), L.mine.x + 8, yesY, F.body, state.iAccept ? C.success : C.textMuted, 'left');
        ui.drawText(yes(state.theyAccept, `${state.partnerName}:`), L.theirs.x + 8, yesY, F.body, state.theyAccept ? C.success : C.textMuted, 'left', 'alphabetic', L.theirs.w - 16);

        for (const b of state.buttons) {
            ui.drawButton(b.x, b.y, b.w, b.h, b.label, ui.flags(b.id, focus, { selected: !!b.lit }), { font: F.medium });
            hitboxes.push({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, zIndex: b.zIndex || 10 });
        }

        if (state.onLayoutUpdate) state.onLayoutUpdate(hitboxes, bag.maxScroll);
    }
}
