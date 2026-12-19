import { WorkshopBaseRenderer, PANEL_TABS_H } from './workshopBaseRenderer.js';
import { UITheme } from '../../../ui/UITheme.js';
import { ItemDefinitions } from '../../../../../shared/items/itemDefinitions.js';

/* The right panel: the bag, with tabs (All, Gear, Materials, Other; at the Enchanter's Table: All, Weapons, Insights). The gear shown is what
   this station can work, carried or worn (a badge says who wears it); clicking it opens its upgrade (or its enchanting) in the middle. */
export class WorkshopInventoryRenderer extends WorkshopBaseRenderer {

    render(state, panel, hitboxes) {
        const { x, y, w, h } = panel;
        const inv = state.bagItems || state.partyInventory || [];
        const tabs = state.bagTabs || [];
        const openTab = tabs.find(t => t.id === state.bagTab) || tabs[0];
        const note = `${inv.length} ${openTab && openTab.id !== 'all' ? openTab.label.toLowerCase() : (inv.length === 1 ? 'item' : 'items')}`;
        let top = this.drawFramedPanel(x, y, w, h, 'Your Bag', note);
        top = this.drawIconTabs(state, hitboxes, tabs, state.bagTab, 'BAG_', x + 16, top + 10, w - 32, PANEL_TABS_H) + 14;

        // what clicking does here, at the panel's foot
        const footH = 46;
        const hint = state.isEnchanting ? 'Click a weapon, then an Insight.' : 'Click a piece of gear to upgrade it.';
        this.ui.drawLine(x + 16, y + h - footH, x + w - 16, y + h - footH, UITheme.colors.border, 1);
        this.ui.drawText(hint, x + w / 2, y + h - footH / 2, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'center', 'middle');

        // --- The grid ---
        const listY = top;
        const listH = y + h - footH - 10 - listY;
        const SLOT_SIZE = 96;
        const SLOT_GAP = 14;
        const COLS = Math.max(1, Math.floor((w - 40 - UITheme.scrollbar.width + SLOT_GAP) / (SLOT_SIZE + SLOT_GAP)));
        const totalGridW = (COLS * SLOT_SIZE) + ((COLS - 1) * SLOT_GAP);
        const startX = x + Math.floor((w - totalGridW) / 2);

        const rowCount = Math.ceil(inv.length / COLS);
        const contentH = Math.max(0, rowCount * (SLOT_SIZE + SLOT_GAP) - SLOT_GAP);
        const maxScroll = Math.max(0, contentH - listH);
        const scroll = Math.max(0, Math.min(maxScroll, state.partyScrollOffset || 0));

        if (state.layout) {
            state.layout.partyBounds = { x, y: listY, w, h: listH };
            state.layout.partyMaxScroll = maxScroll;
            state.layout.partyViewportH = listH;
            state.layout.partyItemH = SLOT_SIZE + SLOT_GAP;
            state.layout.cols = COLS;
            state.layout.itemHeight = SLOT_SIZE + SLOT_GAP;
        }

        this.ui.ctx.save();
        this.ui.startClip(x, listY, w, listH);

        if (inv.length === 0) {
            this.ui.drawStyled('empty', state.bagTab === 'all' ? 'Empty' : 'None here', x + w / 2, listY + 72);
        } else {
            inv.forEach((item, index) => {
                const def = ItemDefinitions[item.defId || item.id];
                if (!def) return;

                const col = index % COLS;
                const row = Math.floor(index / COLS);
                const itemX = startX + (col * (SLOT_SIZE + SLOT_GAP));
                const itemY = listY + (row * (SLOT_SIZE + SLOT_GAP)) - scroll;

                if (itemY > listY + listH) return;
                if (itemY + SLOT_SIZE < listY) return;

                // Gear entries point at the live item (_ref), so two identical swords - one in the
                // bag and one equipped - never highlight together. Stacked materials fall back to id.
                const selectedItem = state.selectedUpgradeItem;
                const isSelected = (!!selectedItem && (item._ref
                    ? item._ref === selectedItem
                    : (selectedItem.id === item.id && selectedItem.instanceId === item.instanceId)))
                    // at the Enchanter's Table the Insight chosen to spend is marked too
                    || (!!state.selectedEnchantInsight && !item._ref && item.id === state.selectedEnchantInsight);

                // The item chosen for upgrading is "selected" (bar); the slot under the mouse / keyboard cursor is "highlighted"
                const flags = this.ui.flags(`PARTY_ITEM_${index}`, state.hoveredHitboxId, { selected: isSelected });

                const hitTop = Math.max(itemY, listY), hitBottom = Math.min(itemY + SLOT_SIZE, listY + listH);
                hitboxes.push({ id: `PARTY_ITEM_${index}`, x: itemX, y: hitTop, w: SLOT_SIZE, h: hitBottom - hitTop, type: 'inventory', index: index, clickSfx: 'uiClick' });

                this.ui.drawSlot(itemX, itemY, SLOT_SIZE, SLOT_SIZE, UITheme.colors.bgScale[1]);
                this.ui.drawStateBox(itemX, itemY, SLOT_SIZE, SLOT_SIZE, flags);

                const iconOffset = (SLOT_SIZE - 64) / 2;
                this.drawIcon(def, itemX + iconOffset, itemY + iconOffset, 64);

                // gear that can be worked here: its level in the corner; worn gear: who wears it
                if (item._ref && item.level !== undefined) {
                    this.ui.drawText(`Lv${item.level || 0}`, itemX + 6, itemY + SLOT_SIZE - 5, UITheme.fonts.cardMono, UITheme.colors.textMuted, 'left', 'bottom');
                }
                if (item.equippedBy) {
                    this.drawHolderBadge(itemX + 3, itemY + 3, 28, item.equippedBy, item.equippedByIndex);
                }

                if (item.qty > 1) {
                    this.ui.drawText(`${item.qty}`, itemX + SLOT_SIZE - 6, itemY + SLOT_SIZE - 5, UITheme.fonts.small, UITheme.colors.textHighlight, "right");
                }
            });
        }

        this.ui.endClip();
        this.ui.ctx.restore();

        if (maxScroll > 0) {
            const scrollX = x + w - UITheme.scrollbar.width - 12;
            this.drawListScrollbar(scrollX, listY, listH, contentH, scroll, 'PARTY', hitboxes, state.hoveredHitboxId);
        }
    }

    /** The keys, centred under the panels. */
    drawInputPrompts(state, w, h, hitboxes) {
        const id = state.hoveredHitboxId;
        const act = id === 'BTN_CRAFT' ? 'Craft' : id === 'BTN_UPGRADE' ? 'Upgrade' : id === 'BTN_ENCHANT' ? 'Enchant' : 'Select';
        const tabs = !state.isEnchanting && (state.recipeTabs || []).length > 2 ? '      [Q / E] Recipe Tabs' : '';
        this.ui.drawStyled('hint', `[L-Click / Space] ${act}      [WASD] Move${tabs}      [R-Click / Esc] Close`, w / 2, h - 22);
    }
}
