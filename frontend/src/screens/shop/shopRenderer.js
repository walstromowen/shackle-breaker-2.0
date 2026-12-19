import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { drawBagPanel } from '../../ui/bagPanel.js';
import { SCREEN_LAYOUT } from '../../ui/screenLayout.js';

export class ShopRenderer {
    constructor(ctx, loader) {
        this.ctx = ctx;
        this.loader = loader;
        this.ui = new CanvasUI(ctx);
        this.tooltipSystem = new TooltipSystem(this.ui, loader);
        this.hitboxes = [];
        this.padding = 36;

        // Source cell size (px) of the item icon sheets
        this.ICON_SRC_SIZE = 64;
    }

    render(state) {
        this.hitboxes = [];
        if (!state) return;

        const w = this.ctx.canvas.width;
        const h = this.ctx.canvas.height;

        // The crafting screens' layout (ui/screenLayout.js): a header, framed panels (the shared bag look, ui/bagPanel.js), the keys under
        // them, and the standard Back button in the bottom-left corner (SceneManager draws it), under the merchant's panel.
        this.ui.clearScreen(w, h);
        this.ui.drawColumn(0, 0, w, h, UITheme.colors.bgScale[0]);
        const L = SCREEN_LAYOUT;
        this.ui.drawText(state.shopName || 'Merchant', L.margin + 8, 84, UITheme.fonts.header, UITheme.colors.textHighlight, 'left', 'alphabetic');
        this.ctx.save(); this.ctx.font = UITheme.fonts.header; const tw = this.ctx.measureText(state.shopName || 'Merchant').width; this.ctx.restore();
        this.ui.drawText('Drag an item across to buy or sell it, or click it for more.', L.margin + 8 + tw + 28, 76, UITheme.fonts.italic, UITheme.colors.textMuted, 'left', 'alphabetic', w - L.margin * 2 - tw - 60);
        this.ui.drawLineWithGothicFlourish(L.margin, L.headerH - 6, w - L.margin * 2, UITheme.colors.borderHighlight);

        const top = L.headerH + 12;
        const panelW = Math.floor((w - L.margin * 2 - L.gap) / 2);
        const vendor = { x: L.margin, y: top, w: panelW, h: UITheme.backButtonBox().y - 16 - top };
        const party = { x: L.margin + panelW + L.gap, y: top, w: panelW, h: h - L.hintH - top };

        this.hitboxes.push({ id: 'PANEL_VENDOR', x: 0, y: 0, w: party.x - L.gap / 2, h: h, type: 'panel' });
        this.hitboxes.push({ id: 'PANEL_PARTY', x: party.x - L.gap / 2, y: 0, w: w - party.x + L.gap / 2, h: h, type: 'panel' });

        this._drawShopPanel(state.vendorWares || [], "Merchant's Wares", 'VENDOR', state, vendor);
        this._drawShopPanel(state.partyInventory || [], 'Your Bag', 'PARTY', state, party);

        this._drawInputPrompts(state, w, h);

        if (state.heldItem) {
            this._drawHeldItem(state);
        }

        if (state.contextMenu) {
            this._drawContextMenu(
                state.contextMenu,
                state.contextMenu.selectedIndex,
                state.hoveredHitboxId
            );
        }

        // "How many?" slider: on top of everything, its hitboxes in front of the screen's own
        if (state.quantity) {
            this.hitboxes.push(...state.quantity.render(this.ctx, this.ui, state.hoveredHitboxId));
        }

        // Report the hitboxes first: the tooltip below can return early (hovering the empty part of a panel, a scrollbar ...),
        // and the controller must still get this frame's layout.
        if (state.onLayoutUpdate) {
            state.onLayoutUpdate([...this.hitboxes].reverse());
        }

        if (!state.heldItem && !state.contextMenu && !state.quantity && state.hoveredHitboxId) {
            const tooltipState = { ...state };

            if (state.hoveredHitboxId.startsWith('VENDOR_ITEM_')) {
                tooltipState.filteredInventory = state.vendorWares || [];
            } else if (state.hoveredHitboxId.startsWith('PARTY_ITEM_')) {
                tooltipState.filteredInventory = state.partyInventory || [];
            } else {
                return;
            }

            if (!tooltipState.member) {
                tooltipState.member = { equipment: {}, stats: {} };
            }

            const activeHitbox = this.hitboxes.find(h => h.id === state.hoveredHitboxId);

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
            } else {
                return;
            }

            this.tooltipSystem.render(tooltipState, this.hitboxes);
        }
    }

    _drawShopPanel(inventory, title, prefix, state, panel) {
        const isVendor = prefix === 'VENDOR';
        const def = (item) => ItemDefinitions[item.defId || item.id] || {};
        const isCursorSlot = (i) => state.activePanel === prefix.toLowerCase() && i === (isVendor ? state.vendorIndex : state.partyIndex);
        const B = drawBagPanel(this.ui, this.loader, {
            ...panel, hitboxes: this.hitboxes, focusId: state.hoveredHitboxId,
            title,
            tabs: isVendor ? state.vendorTabs : state.partyTabs, activeTab: isVendor ? state.vendorTab : state.partyTab,
            tabPrefix: isVendor ? 'WARES_' : 'BAG_',
            items: inventory,
            slotPrefix: `${prefix}_ITEM_`,
            // highlighted = the focused slot. While a menu is open or an item is being carried the focus belongs to the menu / the drop target,
            // so no slot is highlighted; the slot the menu was opened on stays "selected".
            noFocus: !!(state.contextMenu || state.heldItem),
            selected: (item, i) => !!state.contextMenu && isCursorSlot(i),
            hidden: (item) => !!(state.heldItem && state.heldItem.item === item),
            price: (item) => (isVendor ? (item.cost || def(item).cost || def(item).value || 10) : (state.sellPrice ? state.sellPrice(item) : Math.floor((def(item).cost || def(item).value || 10) / 2))),
            scroll: isVendor ? state.vendorScrollOffset : state.partyScrollOffset, scrollId: `SCROLLBAR_THUMB_${prefix}`,
            emptyText: isVendor ? 'Sold out' : undefined,
            ...(isVendor ? { hint: 'Prices are fixed' } : { currency: state.partyCurrency || 0, hint: 'Sells for the price shown' }),
            // A carried item is bought / sold by dropping it on the OTHER side: mark that whole side as the landing spot
            dropTarget: !!(state.heldItem && state.dropTarget && state.heldItem.source !== prefix.toLowerCase() && String(state.dropTarget).includes(prefix)),
        });

        if (state.layout) {
            const bounds = { x: panel.x, y: B.listY, w: panel.w, h: B.listH };
            if (isVendor) { state.layout.vendorBounds = bounds; state.layout.vendorMaxScroll = B.maxScroll; }
            else { state.layout.partyBounds = bounds; state.layout.partyMaxScroll = B.maxScroll; }
            state.layout.viewportH = B.listH;
            state.layout.cols = B.cols;
            state.layout.itemHeight = B.itemH;
        }
    }

    _drawScrollBar(x, y, viewportH, contentH, scrollOffset, prefix, focusId = null) {
        const width = UITheme.scrollbar.width;
        const id = `SCROLLBAR_THUMB_${prefix}`;

        const thumb = this.ui.drawScrollbar(x, y, width, viewportH, scrollOffset, contentH - viewportH, viewportH,
            this.ui.flags(id, focusId));
        if (!thumb) return;

        this.hitboxes.push({
            id,
            x: x - 5,
            y: thumb.y,
            w: width + 10,
            h: thumb.h,
            type: 'scrollbar_thumb'
        });
    }

    _drawIcon(def, x, y) {
        if (!def) return;

        // Picks the right sprite sheet for the item's category (weapons, armor, consumables,
        // materials ...) - see CanvasUI.drawItemIcon. 64x64 source drawn at 64x64 (exact 1x).
        this.ui.drawItemIcon(this.loader, def, x, y, 64, this.ICON_SRC_SIZE);
    }

    _drawHeldItem(state) {
        const { heldItem, mouse } = state;
        if (!heldItem || !heldItem.item) return;

        const item = heldItem.item;
        const def = ItemDefinitions[item.defId || item.id];
        if (!def) return;

        const drawSize = 77;
        const x = mouse.x - (drawSize / 2);
        const y = mouse.y - (drawSize / 2);

        this.ctx.save();
        this.ctx.globalAlpha = 0.85;

        this.ui.drawRect(x, y, drawSize, drawSize, "rgba(0,0,0,0.6)", true);
        this._drawIcon(def, x + 6, y + 6);
        this.ui.drawRect(x, y, drawSize, drawSize, UITheme.colors.borderHighlight, false);

        this.ctx.restore();
    }

    _drawContextMenu(menu, selectedIndex = 0, hoveredHitboxId = null) {
        if (!menu || !menu.options) return;

        const btnHeight = 77;
        const padding = 14;
        const menuW = 312;
        const menuH = (menu.options.length * btnHeight) + (padding * 2);

        const screenW = this.ctx.canvas.width;
        const screenH = this.ctx.canvas.height;

        let x = menu.x;
        let y = menu.y;

        if (x + menuW > screenW) x = screenW - menuW - 12;
        if (y + menuH > screenH) y = screenH - menuH - 12;
        if (x < 12) x = 12;
        if (y < 12) y = 12;

        const layout = { x, y, w: menuW, h: menuH };

        const menuConfig = {
            ...menu,
            selectedIndex: selectedIndex,
            btnHeight: btnHeight,
            padding: padding
        };

        let menuHoverId = null;
        if (hoveredHitboxId && hoveredHitboxId.startsWith('CTX_OPT_')) {
            menuHoverId = hoveredHitboxId.replace('CTX_OPT_', 'MENU_OPT_');
        } else if (hoveredHitboxId === 'MENU_BG') {
            menuHoverId = 'MENU_BG';
        }

        const menuHitboxes = [];
        this.ui.drawContextMenu(menuConfig, layout, menuHitboxes, menuHoverId, this.loader);

        menuHitboxes.forEach(box => {
            if (box.id && box.id.startsWith('MENU_OPT_')) {
                box.id = box.id.replace('MENU_OPT_', 'CTX_OPT_');
            }
        });

        this.hitboxes.push(...menuHitboxes.reverse());
    }

    _drawInputPrompts(state, w, h) {
        // one line of keys under the panels, as on the crafting screens
        let line = '';
        if (state.quantity) line = '';
        else if (state.contextMenu) line = '[L-Click / Space] Select      [R-Click / Esc] Close';
        else if (state.heldItem) line = '[L-Click] Place      [R-Click / Esc] Cancel';
        else line = '[L-Click / Space] Options      [Drag] Buy / Sell      [WASD] Move      [Q / E] Tabs      [R-Click / Esc] Leave';
        if (line) this.ui.drawStyled('hint', line, w / 2, h - 22);
    }
}
