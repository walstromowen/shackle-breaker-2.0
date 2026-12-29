import { WorkshopBaseRenderer } from './workshopBaseRenderer.js';
import { drawBagPanel } from '../../../ui/bagPanel.js';
import { menuTop } from '../../../ui/menuTabs.js';

/* The right panel: the bag (the shared bag look, ui/bagPanel.js), with tabs (All, Gear, Materials, Other; at the Enchanter's Table: All,
   Weapons, Insights). The gear shown is what this station can work, carried or worn (a badge says who wears it); clicking it opens its
   upgrade (or its enchanting) in the middle. */
export class WorkshopInventoryRenderer extends WorkshopBaseRenderer {

    render(state, panel, hitboxes) {
        const { x, y, w, h } = panel;
        const inv = state.bagItems || state.partyInventory || [];
        const selectedItem = state.selectedUpgradeItem;

        const L = drawBagPanel(this.ui, this.loader, {
            x, y, w, h, hitboxes, focusId: state.hoveredHitboxId,
            tabs: state.bagTabs || null, activeTab: state.bagTab, tabPrefix: 'BAG_',
            items: inv,
            slotPrefix: 'PARTY_ITEM_',
            hitboxExtra: () => ({ clickSfx: 'uiClick' }),
            // Gear entries point at the live item (_ref), so two identical swords - one in the bag and one equipped - never highlight together.
            // Stacked materials fall back to id. At the Enchanter's Table the Insight chosen to spend is marked too.
            selected: (item) => (!!selectedItem && (item._ref
                ? item._ref === selectedItem
                : (selectedItem.id === item.id && selectedItem.instanceId === item.instanceId)))
                || (!!state.selectedEnchantInsight && !item._ref && item.id === state.selectedEnchantInsight),
            holder: (item) => (item.equippedBy ? { name: item.equippedBy, index: item.equippedByIndex } : null),
            level: (item) => (item._ref && item.level !== undefined ? item.level : null),
            scroll: state.partyScrollOffset || 0, scrollId: 'SCROLLBAR_THUMB_PARTY',
            currency: state.partyCurrency || 0,
            hint: state.isEnchanting ? 'Weapon, then Insight' : state.isTempering ? 'Click a weapon' : 'Click gear to upgrade',
        });

        if (state.layout) {
            state.layout.partyBounds = { x, y: L.listY, w, h: L.listH };
            state.layout.partyMaxScroll = L.maxScroll;
            state.layout.partyViewportH = L.listH;
            state.layout.partyItemH = L.itemH;
            state.layout.cols = L.cols;
            state.layout.itemHeight = L.itemH;
        }
    }

    /** The keys, centred under the panels. */
    drawInputPrompts(state, w, h, hitboxes) {
        const id = state.hoveredHitboxId;
        const act = id === 'BTN_CRAFT' ? 'Craft' : id === 'BTN_UPGRADE' ? 'Upgrade' : id === 'BTN_ENCHANT' ? 'Enchant' : id === 'BTN_TEMPER' ? 'Reroll' : 'Select';
        const tabs = !state.isEnchanting && (state.recipeTabs || []).length > 2 ? '      [Q / E] Recipe Tabs' : '';
        this.ui.drawStyled('hint', `[L-Click / Space] ${act}      [WASD] Move${tabs}      [R-Click / Esc] Close`, w / 2, menuTop() ? h - 72 : h - 22);   // (in the game menu level with Back, as on every tab)
    }
}
