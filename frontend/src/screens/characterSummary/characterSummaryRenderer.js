import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { StatCalculator } from '../../../../shared/characters/statCalculator.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';

// Sub-Components
import { InsightPanel } from './components/insightPanel.js';
import { StatsPanel } from './components/statsPanel.js';
import { EquipmentPanel } from './components/equipmentPanel.js';
import { InventoryPanel } from './components/inventoryPanel.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { drawStatTooltip, statAt } from '../../ui/statTooltip.js';
import { helpOptionsFor } from '../../../../shared/characters/statDescriptions.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { AbilitiesPanel } from './components/abilitiesPanel.js';
import { menuTop } from '../../ui/menuTabs.js';

export class CharacterSummaryRenderer {
  constructor(ctx, loader) {
    this.ctx = ctx;
    this.loader = loader;
    this.ui = new CanvasUI(ctx);

    // --- Component Initialization ---
    this.insightPanel = new InsightPanel(this.ui, loader);
    this.statsPanel = new StatsPanel(this.ui, loader);
    this.abilitiesPanel = new AbilitiesPanel(this.ui, loader);
    this.equipPanel = new EquipmentPanel(this.ui, loader);
    this.invPanel = new InventoryPanel(this.ui, loader);
    this.tooltipSystem = new TooltipSystem(this.ui, loader);

    this.hitboxes = [];
    this.padding = 36;
  }

  render(state) {
    // 1. Reset Frame State
    this.hitboxes = [];

    // --- DESTRUCTURE NAME EDITING STATE HERE ---
    const { member, derivedStats, isEditingName, nameInputValue } = state;
    const w = this.ctx.canvas.width;
    const h = this.ctx.canvas.height;

    this.ui.clearScreen(w, h);

    // 2. Layout Calculations (3-Column Grid)
    const leftW = Math.floor(w * 0.28);
    const centerW = Math.floor(w * 0.44);
    const rightW = w - leftW - centerW;

    // 3. Draw Global Backgrounds & Borders
    this.ui.drawColumn(0, 0, leftW, h, UITheme.colors.bgScale[0]);
    this.ui.drawColumn(leftW, 0, centerW, h, UITheme.colors.bgScale[1]);
    this.ui.drawColumn(leftW + centerW, 0, rightW, h, UITheme.colors.bgScale[0]);

    // Delicate column dividers
    this.ui.drawLine(leftW, 0, leftW, h, UITheme.colors.border, 1);
    this.ui.drawLine(leftW + centerW, 0, leftW + centerW, h, UITheme.colors.border, 1);

    if (!member) return;

    const stats = derivedStats || StatCalculator.calculate(member);
    // the game menu's tabs along the top while it is open: every column starts under them
    const top = menuTop() ? menuTop() - 16 : 0;   // (its bag panel then starts at y 88, like every menu screen's panels)
    this.equipPanel.compact = !!top;

    // --- 4. Render Components ---

    // A. Left Column (Tabbed: Stats / Item Detail / Skills)
    this.renderLeftColumn(state, leftW, h, member, stats, top);

    // B. Center Column (Equipment & Vitals)
    this.equipPanel.render(
      member,
      stats,
      state.slots,
      state.selectedSlotIndex,
      state.isChoosingItem,
      leftW, top, centerW, h - top,
      this.hitboxes,
      state.heldItem,
      state.hoveredHitboxId,
      isEditingName,
      !!state.contextMenu
    );

    // --- ADD NAME EDITING OVERLAY ---
    if (isEditingName) {
      const centerX = leftW + Math.floor(centerW / 2);
      const nameY = top + 24 + 36;

      this.ctx.font = UITheme.fonts.header;
      const textWidth = this.ctx.measureText(nameInputValue).width;
      const boxW = Math.max(250, textWidth + 80);

      this.ui.drawRect(centerX - boxW / 2, nameY - 48, boxW, 72, "#080808", true);
      this.ui.drawRect(centerX - boxW / 2, nameY - 48, boxW, 72, UITheme.colors.borderHighlight, false);

      const cursor = (Math.floor(Date.now() / 500) % 2 === 0) ? "|" : "";
      this.ui.drawStyled('title', nameInputValue + cursor, centerX, nameY, { color: UITheme.colors.textHighlight });
    }

    // C. Right Column (the bag, in the shared bag look, and the hotbar under it)
    const invX = leftW + centerW + 16;
    const invY = 24 + top;
    const invW = rightW - 32;

    this.invPanel.render(
      state.filteredInventory,
      state.inventoryIndex,
      state.isChoosingItem,
      invX, invY, invW, h - invY - 16,
      state,
      this.hitboxes
    );

    // ==========================================
    // REORDERED RENDER CALLS
    // ==========================================

    // D. Input Prompts
    this._drawInputPrompts(state, leftW, centerW, h);

    // E. Held Item (Floating Cursor)
    if (state.heldItem) {
      this._drawHeldItem(state);
    }

    // F. Context Menu
    if (state.notice) this._drawNotice(state.notice, leftW + Math.floor(centerW / 2), h - 160);
    if (state.contextMenu) {
      this._drawContextMenu(state.contextMenu, state.contextMenu.selectedIndex, state.hoveredHitboxId);
    }

    // G. Tooltips (Highest Z-Index)
    if (!state.heldItem && !state.contextMenu && !state.quantity && !state.focusParked) {
      let activeTooltipId = state.hoveredHitboxId;

      // 1. Fallback to keyboard focus if no mouse hover exists
      if (!activeTooltipId) {
        if (state.isChoosingItem && state.inventoryIndex !== undefined && state.inventoryIndex !== null) {
          activeTooltipId = `INV_ITEM_${state.inventoryIndex}`;
        } else if (!state.isChoosingItem && state.slots && state.selectedSlotIndex !== undefined && state.selectedSlotIndex !== null) {
          const slotName = state.slots[state.selectedSlotIndex];
          if (slotName) activeTooltipId = `SLOT_${slotName}`;
        }
      }

      // a skill (Skills tab) or an Insight (Insight tab) under the mouse: its own card beside it
      const W = this.ctx.canvas.width, H = this.ctx.canvas.height;
      if (activeTooltipId && activeTooltipId.startsWith('ABILITY_')) {
        this.abilitiesPanel.drawHover(activeTooltipId, member, stats, W, H);
        activeTooltipId = null;
      } else if (activeTooltipId && activeTooltipId.startsWith('INSIGHT_')) {
        this.insightPanel.drawHover(activeTooltipId, member, W, H);
        activeTooltipId = null;
      }

      if (activeTooltipId) {
        const tooltipState = { ...state, hoveredHitboxId: activeTooltipId };
        const activeHitbox = this.hitboxes.find(h => h.id === activeTooltipId);

        if (activeHitbox) {
          const mx = tooltipState.mouse?.x || 0;
          const my = tooltipState.mouse?.y || 0;
          const isMouseInBox = mx >= activeHitbox.x && mx <= activeHitbox.x + activeHitbox.w &&
                               my >= activeHitbox.y && my <= activeHitbox.y + activeHitbox.h;

          // 2. Snap tooltip anchor to the center of the item if using keyboard
          if (!isMouseInBox) {
            tooltipState.mouse = {
              x: Math.floor(activeHitbox.x + (activeHitbox.w / 2)),
              y: Math.floor(activeHitbox.y + (activeHitbox.h / 2))
            };
          }

          this.tooltipSystem.render(tooltipState, this.hitboxes);
        }
      }
    }

    // H. What the attribute / stat under the mouse does: the Stats tab (attributes, combat stats, the damage table) and the level, vitals and currency
    // in the other two columns. None of them has a keyboard cursor, so a parked pointer is ignored then.
    if (!state.heldItem && !state.contextMenu && !state.quantity && state.mouse && state.inputMode !== 'keyboard') {
      const rects = {
        ...(state.viewMode === 'STATS' ? this.statsPanel.statRects : {}),
        ...this.equipPanel.statRects,
        ...this.invPanel.statRects,
      };
      const hit = statAt(rects, state.mouse);
      // the Stats tab's cells take the card on their right; the level, vitals and currency sit in the middle of their columns, so theirs goes below
      const below = hit in this.equipPanel.statRects || hit in this.invPanel.statRects;
      if (hit) drawStatTooltip(this.ui, hit, rects[hit], { placement: below ? 'below' : 'right', ...helpOptionsFor(member, gameState.difficulty || 'normal') });
    }

    // I. "How many?" slider (Drop Multiple...): over everything, its hitboxes in front of the screen's own
    if (state.quantity) {
      this.hitboxes.push(...state.quantity.render(this.ctx, this.ui, state.hoveredHitboxId));
    }

    // --- 5. Report Hitboxes ---
    if (state.onLayoutUpdate) {
      state.onLayoutUpdate([...this.hitboxes].reverse());
    }
  }

  renderLeftColumn(state, w, h, member, stats, top = 0) {
    const { viewMode, hoveredHitboxId } = state;
    const x = this.padding;
    const y = this.padding + top;
    const contentW = w - (this.padding * 2);

    // --- Tabs --- (a little shorter under the game menu's tabs, so the stats still clear the Back button)
    const tabH = top ? 56 : 67;
    const tabW = contentW / 3;

    // The open tab is "selected" (bar); the one under the mouse / keyboard cursor is "highlighted"
    const drawTab = (label, tx, isActive, id) => {
      this.ui.drawTab(tx, y, tabW, tabH, label, this.ui.flags(id, hoveredHitboxId, { selected: isActive }));

      this.hitboxes.push({
        id,
        x: tx,
        y,
        w: tabW,
        h: tabH,
        type: 'tab'


      });
    };

    drawTab("STATS", x, viewMode === 'STATS', 'TAB_STATS');
    drawTab("INSIGHT", x + tabW, viewMode === 'INSIGHT', 'TAB_INSIGHT');
    drawTab("SKILLS", x + (tabW * 2), viewMode === 'ABILITIES', 'TAB_ABILITIES');

    // --- Panel Content ---
    const contentY = y + tabH + (top ? 40 : 48);
    const contentH = h - contentY - 172;   // the Back button owns the bottom-left corner (y 956 and down)

    if (viewMode === 'STATS') {
      this.statsPanel.render(member, stats, x, contentY, contentW, !!top);
    } else if (viewMode === 'INSIGHT') {
      this.insightPanel.render(member, x, contentY, contentW, contentH, state, this.hitboxes);
    } else if (viewMode === 'ABILITIES') {
      this.abilitiesPanel.render(member, x, contentY, contentW, contentH, state, this.hitboxes);
    }
  }

  _drawHeldItem(state) {
    const { heldItem, mouse } = state;
    if (!heldItem || !heldItem.item) return;

    const item = heldItem.item;
    const def = ItemDefinitions[item.defId];
    if (!def) return;

    const iconSize = 64; // Sprite sheet cell size (upgraded from 32)
    const drawSize = 77;

    const x = mouse.x - (drawSize / 2);
    const y = mouse.y - (drawSize / 2);

    this.ctx.save();
    this.ctx.globalAlpha = 0.85;

    this.ui.drawRect(x, y, drawSize, drawSize, "rgba(0,0,0,0.6)", true);

    if (this.ui.drawItemIcon(this.loader, def, x, y, drawSize, iconSize)) {
      // drawn from the sheet that matches the item's category
    } else {
      this.ctx.fillStyle = UITheme.colors.failure;
      this.ctx.fillRect(x + 10, y + 10, drawSize - 19, drawSize - 19);
    }

    this.ui.drawRect(x, y, drawSize, drawSize, UITheme.colors.borderHighlight, false);
    this.ctx.restore();
  }

  // A short message from the controller ("You light the Torch...", "Healing Herb is on hotbar 3."), centred above the input prompts
  _drawNotice(text, centerX, y) {
    this.ui.drawMessageBox(text, centerX, y + 30, { kind: 'info', maxWidth: 760, bottom: true });   // a long message wraps and grows upward
  }

  _drawContextMenu(menu, selectedIndex = 0, hoveredHitboxId = null) {
    if (!menu || !menu.options) return;

    const btnHeight = 77;
    const padding = 14;
    // as wide as its longest choice needs ("Move on Hotbar (0)...", "Upgrade to Lv. 5"), never narrower than it was
    this.ctx.save();
    this.ctx.font = UITheme.fonts.cardSmall;
    const longest = Math.max(0, ...menu.options.map(o => this.ctx.measureText(String(o.label || '')).width + (o.iconSheet ? 60 : 0)));
    this.ctx.restore();
    const menuW = Math.max(312, Math.ceil(longest) + 64);
    const menuH = (menu.options.length * btnHeight) + (padding * 2);

    const screenW = this.ctx.canvas.width;
    const screenH = this.ctx.canvas.height;

    let x = menu.x;
    let y = menu.y;

    // Clamp to screen boundaries
    if (x + menuW > screenW) x = screenW - menuW - 12;
    if (y + menuH > screenH) y = screenH - menuH - 12;
    if (x < 12) x = 12;
    if (y < 12) y = 12;

    const layout = { x, y, w: menuW, h: menuH };
    const menuConfig = { ...menu, selectedIndex: selectedIndex, btnHeight: btnHeight, padding: padding };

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

  _drawInputPrompts(state, leftW, centerW, h) {
    let lines = [];

    if (state.isEditingName) {
      lines.push("[Enter] Confirm      [ESC] Cancel");
    } else if (state.contextMenu) {
      lines.push("[L-Click/SPC] Select      [R-Click/ESC] Close");
    } else if (state.heldItem) {
      lines.push("[L-Click] Place      [R-Click/ESC] Cancel");
    } else if (state.isChoosingItem) {
      lines.push("[L-Click/SPC] Menu      [Hover/V] View");
    } else {
      const slotName = (state.slots && state.slots[state.selectedSlotIndex]) || null;
      const hasSlotItem = slotName && state.member.equipment[slotName];
      const hasInvItems = state.filteredInventory && state.filteredInventory.length > 0;

      let row1 = ["[L-Click/WASD] Select", "[Q/E] Char"];
      let row2 = ["[Hover/V] View"];

      if (hasSlotItem) {
        row1.push("[L-Click/SPC] Menu");
      } else if (hasInvItems) {
        row1.push("[L-Click/SPC] Equip");
      }

      lines.push(row1.join("    "));
      lines.push(row2.join("    "));
    }

    const centerX = leftW + Math.floor(centerW / 2);

    const flourishW = Math.min(720, centerW - 64);
    this.ui.drawLineWithGothicFlourish(centerX - (flourishW / 2), h - 104, flourishW, UITheme.colors.borderHighlight);

    const startY = h - (lines.length > 1 ? 64 : 44);

    lines.forEach((lineText, index) => {
      this.ui.drawStyled('hint', lineText, centerX, startY + (index * 32), { maxWidth: centerW - 48 });
    });
  }

  getHitZone(x, y) {
    for (let i = this.hitboxes.length - 1; i >= 0; i--) {
      const box = this.hitboxes[i];
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
        if (box.id) return box.id;
      }
    }
    return null;
  }
}