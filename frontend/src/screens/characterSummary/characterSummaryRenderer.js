import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawNotice } from '../../ui/notice.js';
import { StatCalculator } from '../../../../shared/characters/statCalculator.js';
import { hotbarDef } from '../../../../shared/abilities/abilityUses.js';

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
import { SCREEN_FRAME } from '../../ui/screenLayout.js';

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
    this.padding = 20;   // inside the left panel
  }

  render(state) {
    // 1. Reset Frame State
    this.hitboxes = [];

    // --- DESTRUCTURE NAME EDITING STATE HERE ---
    const { member, derivedStats, isEditingName, nameInputValue } = state;
    const w = this.ctx.canvas.width;
    const h = this.ctx.canvas.height;

    this.ui.clearScreen(w, h);

    // 2. Three panels side by side in the frame every menu screen fills (ui/screenLayout.js): what they can do | what they wear | the bag, and
    // the hotbar under it. Out of the menu there is no row of tabs above them: the frame starts higher.
    const F = SCREEN_FRAME, GAP = 16;
    const top = menuTop() ? F.top : 48, panelH = F.bottom - top;
    const leftW = 488, rightW = 488, centerW = F.w - leftW - rightW - GAP * 2;
    const leftX = F.x, centerX0 = leftX + leftW + GAP, rightX = F.right - rightW;
    this.ui.drawPanel(leftX, top, leftW, panelH);
    this.ui.drawPanel(centerX0, top, centerW, panelH);

    if (!member) return;

    const stats = derivedStats || StatCalculator.calculate(member);

    // --- 4. Render Components ---

    // A. Left Column (Tabbed: Stats / Item Detail / Skills)
    this.renderLeftColumn(state, leftX, top, leftW, panelH, member, stats);

    // B. Center Column (Equipment & Vitals)
    this.equipPanel.render(
      member,
      stats,
      state.slots,
      state.selectedSlotIndex,
      state.isChoosingItem,
      centerX0, top, centerW, panelH,
      this.hitboxes,
      state.heldItem,
      state.hoveredHitboxId,
      isEditingName,
      !!state.contextMenu
    );

    // --- ADD NAME EDITING OVERLAY ---
    if (isEditingName) {
      const centerX = centerX0 + Math.floor(centerW / 2);
      const nameY = top + 12 + 36;

      this.ctx.font = UITheme.fonts.header;
      const textWidth = this.ctx.measureText(nameInputValue).width;
      const boxW = Math.max(250, textWidth + 80);

      this.ui.drawRect(centerX - boxW / 2, nameY - 48, boxW, 72, "#080808", true);
      this.ui.drawRect(centerX - boxW / 2, nameY - 48, boxW, 72, UITheme.colors.borderHighlight, false);

      const cursor = (Math.floor(Date.now() / 500) % 2 === 0) ? "|" : "";
      this.ui.drawStyled('title', nameInputValue + cursor, centerX, nameY, { color: UITheme.colors.textHighlight });
    }

    // C. Right Column (the bag, in the shared bag look, and the hotbar under it)
    this.invPanel.render(
      state.filteredInventory,
      state.inventoryIndex,
      state.isChoosingItem,
      rightX, top, rightW, panelH,
      state,
      this.hitboxes
    );

    // ==========================================
    // REORDERED RENDER CALLS
    // ==========================================

    // D. Input Prompts
    this._drawInputPrompts(state, centerX0 + Math.floor(centerW / 2), h);

    // E. Held Item (Floating Cursor)
    if (state.heldItem) {
      this._drawHeldItem(state);
    }

    // F. Context Menu
    drawNotice(this.ui, state.notice, w / 2);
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

  /** The left panel: its tabs (Stats, Insight, Skills) and the open one's content, inside the box x, top, w, h. */
  renderLeftColumn(state, left, top, w, h, member, stats) {
    const { viewMode, hoveredHitboxId } = state;
    const x = left + this.padding;
    const y = top + this.padding;
    const contentW = w - (this.padding * 2);

    const tabH = 56;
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
    const contentY = y + tabH + 40;
    const contentH = top + h - contentY - this.padding;

    if (viewMode === 'STATS') {
      this.statsPanel.render(member, stats, x, contentY, contentW, true);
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
    const def = hotbarDef(item.defId);
    if (!def) return;

    const iconSize = 64; // Sprite sheet cell size (upgraded from 32)
    const drawSize = 64;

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

  _drawInputPrompts(state, centerX, h) {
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

    const startY = h - (lines.length > 1 ? 88 : 72);   // under the panels, level with the Back button

    lines.forEach((lineText, index) => {
      this.ui.drawStyled('hint', lineText, centerX, startY + (index * 32), { maxWidth: 1100 });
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