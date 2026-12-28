import { UITheme } from '../../../ui/UITheme.js';
import { AbilityDefinitions } from '../../../../../shared/abilities/abilityDefinitions.js';
import { fieldEntry, placesOf } from '../../../../../shared/abilities/abilityUses.js';
import { drawAbilityCard, layoutAbilityCard, abilityTheme } from '../../../ui/abilityCard.js';
import { BAG_SLOT, BAG_GAP } from '../../../ui/bagPanel.js';

/*
 * The character sheet's Skills tab: every skill the character can use, as a grid of icons in the bag's slots (96 px, the same frame and
 * hover look), for every place, for a fight, or for the map. One with a use on the map goes on the hotbar from here: dragged there, or
 * with a click's menu; its corner shows the key it is on. A thin line along the foot of a slot is the skill's damage type colour. The mouse over a skill shows its full card
 * (ui/abilityCard.js) beside it: drawHover, called by the renderer after everything else so the card sits on top.
 */
export class AbilitiesPanel {
  constructor(ui, loader) {
    this.ui = ui;
    this.loader = loader;

    this.SCROLLBAR_WIDTH = 10;
    this.ICON = 64;          // the sheet's cells are 64 px: drawn 1:1
    this.SRC = 64;
    this.totalContentHeight = 0;
    this.slots = {};         // hitbox id -> { x, y, w, h, ability, abilityObj } of the last render (for the hover card)
  }

  render(member, x, y, w, h, state, hitboxes) {
    this.slots = {};
    if (!member) return;
    const list = (state.abilities || []).filter(a => AbilityDefinitions[a.id]);

    // --- one list, by where a skill is of use (abilities/abilityUses.js) ---
    const TABS = [['all', 'All'], ['battle', 'Battle'], ['field', 'Map']], tabW = Math.floor(w / TABS.length);
    TABS.forEach(([place, label], i) => {
      const id = `SKILLS_${place}`, tx = x + i * tabW;
      this.ui.drawTab(tx, y, tabW, 44, label, this.ui.flags(id, state.hoveredHitboxId, { selected: (state.skillFilter || 'all') === place }));
      hitboxes.push({ id, x: tx, y, w: tabW, h: 44, type: 'tab' });
    });
    y += 44 + 20;
    h -= 44 + 20;

    if (list.length === 0) {
      this.ui.drawStyled('cardNote', "No abilities for this.", x + w / 2, y + 120, { align: 'center' });
      return;
    }

    // --- the grid: as many columns as fit beside the scrollbar, centred ---
    const S = BAG_SLOT, G = BAG_GAP;
    const cols = Math.max(1, Math.floor((w - 24 + G) / (S + G)));
    const gridW = cols * S + (cols - 1) * G;
    const startX = x + Math.floor((w - 24 - gridW) / 2);
    const rows = Math.ceil(list.length / cols);
    this.totalContentHeight = rows * (S + G) - G;

    const maxScroll = Math.max(0, this.totalContentHeight - h);
    if (state.layout) {
      state.layout.abilitiesBounds = { x, y, w: w + 48, h };
      state.layout.abilitiesMaxScroll = maxScroll;
      state.layout.abilitiesViewportH = h;
    }
    const scroll = Math.max(0, Math.min(maxScroll, state.scrollOffset || 0));

    const ctx = this.ui.ctx;
    const sheet = this.loader && (this.loader.get('abilities') || this.loader.get('items'));
    ctx.save();
    this.ui.startClip(x - 4, y - 4, w + 8, h + 8);
    list.forEach((abilityObj, i) => {
      const ab = AbilityDefinitions[abilityObj.id];
      const sx = startX + (i % cols) * (S + G);
      const sy = y + Math.floor(i / cols) * (S + G) - scroll;
      if (sy + S < y || sy > y + h) return;   // scrolled out of sight
      const id = `ABILITY_${i}`;
      this.ui.drawSlot(sx, sy, S, S, UITheme.colors.bgScale[1]);
      this.ui.drawStateBox(sx, sy, S, S, this.ui.flags(id, state.hoveredHitboxId));
      if (sheet) {
        const ic = ab.icon || { col: 0, row: 0 };
        ctx.imageSmoothingEnabled = false;
        this.ui.drawSprite(sheet, ic.col * this.SRC, ic.row * this.SRC, this.SRC, this.SRC, sx + (S - this.ICON) / 2, sy + (S - this.ICON) / 2, this.ICON, this.ICON);
      }
      // the damage type's colour along the foot of the slot
      this.ui.drawRect(sx + 6, sy + S - 6, S - 12, 3, abilityTheme(ab).color);
      // of use on the map: its hotbar key, or an empty box for one
      if (placesOf(ab).field) {
        const on = (state.hotbar || []).find(e => e.defId === fieldEntry(ab.id));
        if (on) this.ui.drawRect(sx + 7, sy + 7, 25, 25, 'rgba(8,8,10,0.8)', true);
        if (on) this.ui.drawText(on.key, sx + 14, sy + 26, UITheme.fonts.cardSmall, UITheme.colors.textHighlight, 'left');
        else this.ui.drawRect(sx + 10, sy + 10, 10, 10, UITheme.colors.borderHighlight, false);
      }
      // only the part of a slot that shows can be hovered
      const vy = Math.max(sy, y), vy2 = Math.min(sy + S, y + h);
      if (vy2 > vy) {
        hitboxes.push({ id, x: sx, y: vy, w: S, h: vy2 - vy, type: 'ability', abilityId: ab.id });
        this.slots[id] = { x: sx, y: sy, w: S, h: S, ability: ab, abilityObj };
      }
    });
    this.ui.endClip();
    ctx.restore();

    if (this.totalContentHeight > h) {
      this.drawScrollBar(x + w + 14, y, h, this.totalContentHeight, scroll, hitboxes);
    }
  }

  /** The full card of the skill under the mouse, beside its slot (on the right, or the left when there is no room), kept on the screen. */
  drawHover(hoverId, member, derivedStats, screenW, screenH) {
    const slot = hoverId && this.slots[hoverId];
    if (!slot) return false;
    const { ability, abilityObj } = slot;
    const isEquip = abilityObj.isEquipment || (abilityObj.source && abilityObj.source !== 'Innate');
    const opts = { member, derivedStats, places: true, name: abilityObj.name || ability.name || abilityObj.id, source: isEquip ? (abilityObj.source || 'Equip') : (abilityObj.source || 'Innate') };
    const lay = layoutAbilityCard(this.ui, ability, 480, opts);
    let cx = slot.x + slot.w + 16;
    if (cx + lay.cardW > screenW - 16) cx = slot.x - 16 - lay.cardW;
    const cy = Math.max(16, Math.min(screenH - 16 - lay.h, slot.y));
    this.ui.drawRect(cx, cy, lay.cardW, lay.h, UITheme.colors.bgScale[0], true);   // (opaque: the card sits over the equipment)
    drawAbilityCard(this.ui, this.loader, ability, { ...opts, x: cx, y: cy, w: 480 });
    return true;
  }

  drawScrollBar(x, y, viewportH, contentH, scrollOffset, hitboxes) {
    this.ui.drawRect(x, y, this.SCROLLBAR_WIDTH, viewportH, UITheme.colors.scrollTrack || "rgba(0,0,0,0.5)");

    const viewRatio = viewportH / contentH;
    let thumbH = Math.max(48, viewportH * viewRatio);
    const maxScroll = contentH - viewportH;
    const scrollRatio = maxScroll > 0 ? (scrollOffset / maxScroll) : 0;
    const trackSpace = viewportH - thumbH;
    const thumbY = y + (scrollRatio * trackSpace);

    this.ui.drawRect(x, thumbY, this.SCROLLBAR_WIDTH, thumbH, UITheme.colors.scrollThumb || UITheme.colors.borderHighlight);

    if (hitboxes) {
      hitboxes.push({
        id: 'SCROLLBAR_THUMB',
        type: 'ui',
        x: x - 10,
        y: y,
        w: this.SCROLLBAR_WIDTH + 19,
        h: viewportH,
        hoverSfx: 'hoverTick'
      });
    }
  }
}
