import { UITheme } from '../../../ui/UITheme.js';
import { FIELD_ABILITIES, fieldEntry, hotbarDef } from '../../../../../shared/abilities/fieldAbilities.js';
import { gameState } from '../../../../../shared/core/gameState.js';
import { drawBagPanel } from '../../../ui/bagPanel.js';

export class InventoryPanel {
  constructor(ui, loader) {
    this.ui = ui;
    this.loader = loader;

    this.statRects = {};   // stat id -> rect of the currency text, from the last render (hover explains it)

    // Hotbar block under the grid (two rows of five; the slot order is the key order 1 2 3 4 5 / 6 7 8 9 0)
    this.HOTBAR_COLS = 5;
    this.HOTBAR_GAP = 10;
    this.HOTBAR_MAX_SLOT = 80;
    this.HOTBAR_TOP = 56;       // room for the title above the slots
    this.HOTBAR_BOTTOM = 24;
    this.FIELD_H = 134;         // the field abilities above it: their title and one row of them
    this.FIELD_SLOT = 72;
    this.HOTBAR_KEY_FONT = '500 21px "Barlow", system-ui, sans-serif';   // the key number and the stack count inside a slot

    this.totalContentHeight = 0;
  }

  _hotbarMetrics(w, count) {
    const cols = this.HOTBAR_COLS;
    const gap = this.HOTBAR_GAP;
    const slot = Math.min(this.HOTBAR_MAX_SLOT, Math.floor((w - (cols - 1) * gap) / cols));
    const rows = Math.ceil(count / cols);
    const height = this.FIELD_H + this.HOTBAR_TOP + rows * slot + (rows - 1) * gap + this.HOTBAR_BOTTOM;
    return { cols, gap, slot, rows, height };
  }

  render(inventory, inventoryIndex, isChoosingItem, x, y, w, h, state, hitboxes) {
    // The hotbar block under the bag (none in a battle / read-only: the bag keeps the whole column)
    const hotbar = state.hotbar || null;
    const bar = hotbar && hotbar.length ? this._hotbarMetrics(w, hotbar.length) : null;
    const bagH = h - (bar ? bar.height + 12 : 0);

    // --- The bag: the shared look (ui/bagPanel.js), as in the shop, the crafting screens and trading ---
    const menuOpen = !!state.contextMenu;
    const L = drawBagPanel(this.ui, this.loader, {
      x, y, w, h: bagH, hitboxes, focusId: state.hoveredHitboxId,
      tabs: state.bagTabs || null, activeTab: state.bagTab || 'all', tabPrefix: 'BAG_',
      items: inventory || [],
      slotPrefix: 'INV_ITEM_',
      // highlighted = the focused slot (mouse hover or keyboard cursor). While a menu is open the menu owns the focus and the slot it
      // was opened on stays "selected".
      noFocus: menuOpen,
      selected: (item, i) => menuOpen && state.hoveredHitboxId === `INV_ITEM_${i}`,
      hidden: (item) => !!(state.heldItem && state.heldItem.item === item),
      scroll: state.inventoryScrollOffset || 0, scrollId: 'INV_SCROLLBAR_THUMB',
      currency: gameState.party.currency || 0,
    });

    // the purse in the foot explains itself on hover (statRects: stat id -> rect)
    this.statRects = { currency: { x: x + 16, y: y + bagH - L.footH, w: 220, h: L.footH } };

    // Update layout state for the Controller
    if (state.layout) {
      state.layout.inventoryBounds = { x, y: L.listY, w, h: L.listH };
      state.layout.inventoryMaxScroll = L.maxScroll;
      state.layout.inventoryViewportH = L.listH;
      state.layout.isGrid = true;
      state.layout.cols = L.cols;
      state.layout.itemHeight = L.itemH;
    }
    this.totalContentHeight = L.contentH;

    // --- Hotbar (drag a consumable or a field ability here; drag a slot to move it or off the bar to clear it) ---
    if (bar) {
      this._drawFieldAbilities(state, x, y + bagH + 12, w, hitboxes);
      this._drawHotbar(hotbar, bar, state, x, y + bagH + 12 + this.FIELD_H, w, hitboxes);
    }
  }

  /* What the party can do to the world (shared/abilities/fieldAbilities.js), to be put on the hotbar: dragged there, or with a click's menu.
     One that is on it already is marked with its key. */
  _drawFieldAbilities(state, x, y, w, hitboxes) {
    const all = Object.values(FIELD_ABILITIES), size = this.FIELD_SLOT, gap = 14;
    this.ui.drawLineWithGothicFlourish(x + w * 0.1, y + 6, w * 0.8, UITheme.colors.borderHighlight);
    this.ui.drawStyled('heading', 'Field Abilities', Math.floor(x + w / 2), y + 40, { align: 'center' });
    const x0 = x + Math.floor((w - all.length * size - (all.length - 1) * gap) / 2), sy = y + 56;
    all.forEach((ab, i) => {
      const id = `FIELD_${ab.id}`, defId = fieldEntry(ab.id), sx = x0 + i * (size + gap);
      const held = !!(state.heldItem && state.heldItem.source === 'field' && state.heldItem.originSlot === ab.id);
      hitboxes.push({ id, x: sx, y: sy, w: size, h: size, type: 'hotbar', defId });
      this.ui.drawSlot(sx, sy, size, size, UITheme.colors.bgScale[1]);
      this.ui.drawStateBox(sx, sy, size, size, this.ui.flags(id, state.hoveredHitboxId), { inset: true });
      if (!held) this.ui.drawItemIcon(this.loader, hotbarDef(defId), sx + (size - 64) / 2, sy + (size - 64) / 2, 64, 64);
      const on = (state.hotbar || []).find(e => e.defId === defId);
      if (on) this.ui.drawText(on.key, sx + 10, sy + 23, this.HOTBAR_KEY_FONT, UITheme.colors.textHighlight, 'left');
    });
  }

  _drawHotbar(slots, bar, state, x, y, w, hitboxes) {
    const centerX = Math.floor(x + (w / 2));

    // (the grid above is clipped at its own bottom edge, so nothing bleeds into the hotbar and there is nothing to cover)
    this.ui.drawLineWithGothicFlourish(x + (w - w * 0.8) / 2, y + 6, w * 0.8, UITheme.colors.borderHighlight);
    this.ui.drawStyled('heading', 'Hotbar', centerX, y + 40, { align: 'center' });

    const gridW = bar.cols * bar.slot + (bar.cols - 1) * bar.gap;
    const startX = x + Math.floor((w - gridW) / 2);
    const startY = y + this.HOTBAR_TOP;
    const held = state.heldItem;
    const dragging = !!held;

    slots.forEach((entry, i) => {
      const col = i % bar.cols;
      const row = Math.floor(i / bar.cols);
      const sx = startX + col * (bar.slot + bar.gap);
      const sy = startY + row * (bar.slot + bar.gap);

      const id = `HOTBAR_${i}`;
      const flags = this.ui.flags(id, state.hoveredHitboxId);
      const isOrigin = !!(held && held.source === 'hotbar' && held.originSlot === i);
      const canDrop = dragging && state.heldHotbarOk;

      hitboxes.push({
        id, x: sx, y: sy, w: bar.slot, h: bar.slot,
        type: 'hotbar', index: i, defId: entry.defId
      });

      this.ui.drawSlot(sx, sy, bar.slot, bar.slot, UITheme.colors.bgScale[1]);

      // While something is carried every slot that would take it is marked; the one under the mouse that would NOT take it shows red
      if (canDrop) this.ui.drawDropTarget(sx, sy, bar.slot, bar.slot, true);
      else if (dragging && flags.highlighted) this.ui.drawDropTarget(sx, sy, bar.slot, bar.slot, false);

      // The slots sit close together, so the brackets are drawn inside
      this.ui.drawStateBox(sx, sy, bar.slot, bar.slot, flags, { inset: true });

      // key label, top left: small enough (and set in from the cut corner) that it sits wholly inside the box
      this.ui.drawText(entry.key, sx + 14, sy + 26, this.HOTBAR_KEY_FONT, UITheme.colors.textMuted, "left");

      if (entry.defId && !isOrigin) {
        const def = hotbarDef(entry.defId);
        const out = entry.qty !== null && entry.qty <= 0;   // (null: an ability that uses nothing up)
        const offset = Math.floor((bar.slot - 64) / 2);
        if (def) {
          this.ui.ctx.save();
          this.ui.ctx.globalAlpha = out ? 0.3 : 1;
          this.ui.drawItemIcon(this.loader, def, sx + offset, sy + offset, 64, 64);
          this.ui.ctx.restore();
        }
        if (entry.qty !== null) this.ui.drawText(
          `${entry.qty}`, sx + bar.slot - 12, sy + bar.slot - 11, this.HOTBAR_KEY_FONT,
          out ? UITheme.colors.failure : UITheme.colors.textHighlight, "right"
        );
      }
    });
  }
}
