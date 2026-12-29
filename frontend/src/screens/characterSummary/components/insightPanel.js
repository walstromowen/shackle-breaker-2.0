import { UITheme } from '../../../ui/UITheme.js';
import { ItemDefinitions } from '../../../../../shared/items/itemDefinitions.js';
import { AbilityDefinitions } from '../../../../../shared/abilities/abilityDefinitions.js';
import { INSIGHT_ELEMENTS, INSIGHT_ITEMS, rankOf, maxRank, spellsOfRank, attackAt, attackOf, requirementsForRank } from '../../../../../shared/abilities/insights.js';

/*
 * The character sheet's Insight tab: how far the character has read into each kind of magic (shared/abilities/insights.js).
 *
 *   [book]  Fire                          ◆ ◆ ◇ ◇ ◇      one row an element: its Insight's picture, its name, a pip for each rank
 *           +8 fire attack · 2 spells                     what the ranks give (or "Not yet read")
 *
 * The mouse over a row shows what each rank teaches, what reading asks and what it adds (drawHover, called after everything else).
 */
const ROW_H = 72;
const ICON = 64;   // (the pictures' own size)
const PIP = 14;

const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const spellName = (id) => (AbilityDefinitions[id] && AbilityDefinitions[id].name) || id;

export class InsightPanel {
  constructor(ui, loader) {
    this.ui = ui;
    this.loader = loader;
    this.rows = {};   // hitbox id -> { x, y, w, h, element } of the last render
  }

  /** An element's name ("Fire", "Darkness") from its Insight item. */
  static nameOf(el) {
    const def = ItemDefinitions[INSIGHT_ITEMS[el]];
    return def && def.name ? def.name.replace(/^Insight of\s+/i, '') : titleCase(el);
  }

  static colorOf(el) {
    const t = UITheme.colors.types || {};
    return t[el] || t[el === 'dark' ? 'darkness' : el] || UITheme.colors.textHighlight;
  }

  render(member, x, y, w, h, state, hitboxes) {
    this.rows = {};
    if (!member) return;
    const ui = this.ui, ctx = ui.ctx;
    ui.drawStyled('heading', 'Insight', x, y);
    let cy = y + 19;
    ui.drawLineWithGothicFlourish(x, cy, w, UITheme.colors.borderHighlight);
    cy += 16;

    for (const el of INSIGHT_ELEMENTS) {
      if (cy + ROW_H > y + h + 24) break;   // (all nine fit the column; this only guards a short one)
      const rank = rankOf(member, el), max = maxRank(el);
      const id = `INSIGHT_${el.toUpperCase()}`;
      const hovered = state.hoveredHitboxId === id;
      if (hovered) ui.drawRect(x - 8, cy, w + 16, ROW_H - 6, 'rgba(255, 255, 255, 0.04)', true);

      const prevAlpha = ctx.globalAlpha;
      if (!rank) ctx.globalAlpha = 0.45;
      const def = ItemDefinitions[INSIGHT_ITEMS[el]];
      if (def) ui.drawItemIcon(this.loader, def, x, cy + Math.floor((ROW_H - 6 - ICON) / 2), ICON, 64);
      const tx = x + ICON + 16;
      ui.drawText(InsightPanel.nameOf(el), tx, cy + 28, UITheme.fonts.body, rank ? UITheme.colors.textMain : UITheme.colors.textMuted, 'left', 'alphabetic');
      // a pip for each rank, filled in the element's colour up to the rank reached
      const color = InsightPanel.colorOf(el);
      for (let r = 0; r < max; r++) {
        const px = x + w - (max - r) * (PIP + 8), py = cy + 14;
        ctx.save();
        ctx.translate(px + PIP / 2, py + PIP / 2); ctx.rotate(Math.PI / 4);
        if (r < rank) { ctx.fillStyle = color; ctx.fillRect(-PIP / 2.8, -PIP / 2.8, PIP / 1.4, PIP / 1.4); }
        ctx.strokeStyle = r < rank ? color : UITheme.colors.border; ctx.lineWidth = 1.5;
        ctx.strokeRect(-PIP / 2.8, -PIP / 2.8, PIP / 1.4, PIP / 1.4);
        ctx.restore();
      }
      // what the ranks give
      let line = 'Not yet read';
      if (rank) {
        const atk = Object.values(attackOf(member, el)).reduce((a, b) => a + b, 0);
        let spells = 0;
        for (let r = 1; r <= rank; r++) spells += spellsOfRank(el, r).length;
        line = `${atk ? `+${atk} ${el} attack · ` : ''}${spells} spell${spells === 1 ? '' : 's'}`;
      }
      ui.drawText(line, tx, cy + 56, UITheme.fonts.cardSmall, rank ? UITheme.colors.textMuted : UITheme.colors.textMuted, 'left', 'alphabetic');
      ctx.globalAlpha = prevAlpha;

      hitboxes.push({ id, x: x - 8, y: cy, w: w + 16, h: ROW_H - 6, type: 'insight' });
      this.rows[id] = { x: x - 8, y: cy, w: w + 16, h: ROW_H - 6, element: el };
      cy += ROW_H;
    }
  }

  /** The card for the row under the mouse: each rank's spells (the ones known bright), what reading asks, the attack it adds. */
  drawHover(hoverId, member, screenW, screenH) {
    const row = hoverId && this.rows[hoverId];
    if (!row) return false;
    const ui = this.ui, ctx = ui.ctx, el = row.element;
    const rank = rankOf(member, el), max = maxRank(el);
    const color = InsightPanel.colorOf(el);
    const W = 540, PAD = 20, LINE = 30;
    const lines = [];
    for (let r = 1; r <= max; r++) {
      const names = spellsOfRank(el, r).map(spellName).join(', ') || 'Stronger magic';
      lines.push({ text: `Rank ${r}   ${names}`, color: r <= rank ? UITheme.colors.textMain : UITheme.colors.textMuted, known: r <= rank });
    }
    const req = Object.entries(requirementsForRank(el, rank + 1)).map(([a, v]) => `${titleCase(a)} ${v}`).join(', ');
    const atkNow = Object.values(attackOf(member, el)).reduce((a, b) => a + b, 0);
    const next = Math.min(max, rank + 1), atkNext = Object.values(attackAt(el, next)).reduce((a, b) => a + b, 0);
    const foot = [
      atkNow ? `Adds ${atkNow} ${el} attack now` : `Rank ${next} would add ${atkNext} ${el} attack`,
      rank < max ? `Reading asks ${req || 'nothing'}` : 'Fully understood',
    ];
    const H = PAD + 40 + 14 + lines.length * LINE + 14 + foot.length * 28 + PAD + 8;
    let cx = row.x + row.w + 16;
    if (cx + W > screenW - 16) cx = row.x - W - 16;
    const cy = Math.max(16, Math.min(screenH - 16 - H, row.y));

    ui.drawRect(cx, cy, W, H, UITheme.colors.bgScale[0], true);   // (opaque: the card sits over the equipment)
    ui.drawPanel(cx, cy, W, H, UITheme.colors.panelBg);
    ctx.save();
    const wash = ctx.createLinearGradient(cx, cy, cx, cy + H);
    wash.addColorStop(0, `${color}22`); wash.addColorStop(0.45, 'rgba(0,0,0,0)');
    ctx.fillStyle = wash; ctx.fillRect(cx + 2, cy + 2, W - 4, H - 4);
    ctx.restore();
    let y = cy + PAD + 28;
    ui.drawText(`Insight of ${InsightPanel.nameOf(el)}`, cx + PAD, y, UITheme.fonts.cardTitle, UITheme.colors.textHighlight, 'left', 'alphabetic');
    ui.drawText(`Rank ${rank} / ${max}`, cx + W - PAD, y, UITheme.fonts.cardSmall, color, 'right', 'alphabetic');
    y += 12;
    ui.drawLine(cx + PAD, y + 6, cx + W - PAD, y + 6, UITheme.colors.border, 1);
    y += 14;
    for (const l of lines) {
      y += LINE;
      if (l.known) ui.drawRect(cx + PAD, y - 16, 4, 16, color, true);
      ui.drawText(l.text, cx + PAD + 14, y, UITheme.fonts.cardSmall, l.color, 'left', 'alphabetic');
    }
    y += 14;
    ui.drawLine(cx + PAD, y - 4, cx + W - PAD, y - 4, UITheme.colors.border, 1);
    for (const f of foot) {
      y += 28;
      ui.drawText(f, cx + PAD, y, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'left', 'alphabetic');
    }
    return true;
  }
}
