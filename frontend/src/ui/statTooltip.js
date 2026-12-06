import { UITheme } from './UITheme.js';
import { getStatDescription } from '../../../shared/characters/statDescriptions.js';

// The "what does this do" card, shared by every screen that shows attributes or stats (level-up, character creator,
// character summary, encounters). A screen works out which attribute is under the mouse / selected and where its row is,
// then calls drawStatTooltip LAST in its render so the card sits on top. The text comes from shared/characters/statDescriptions.js.

const WIDTH = 500;
const MAX_WIDTH = 720;   // the most a card widens to fit a long row
const ROW_GAP = 28;      // the least room between a row's label and its value
const PADDING = 26;
const GAP = 16;
const HEADER_H = 84;      // the banner (name on the left, what kind of stat it is on the right) and the rule under it
const LINE_H = 29;
const SECTION_GAP = 12;
const DETAIL_GAP = 12;    // between the description and the numbers, and between the numbers and the notes under them
const FLAVOR_GAP = 20;    // above the story line, which sits under a hairline at the foot of the card

// What kind of stat a card is about, shown quietly on the right of the banner so the name stays short
const KIND = {
    level: 'Progress', xp: 'Progress', currency: 'Progress', skillPoints: 'Progress',
    maxHp: 'Resource', maxStamina: 'Resource', maxInsight: 'Resource',
    hpRecovery: 'Recovery', staminaRecovery: 'Recovery', insightRecovery: 'Recovery',
    speed: 'Combat', accuracy: 'Combat', evasion: 'Combat', critChance: 'Combat', critMultiplier: 'Combat',
    corruption: 'Curse', attack: 'Attack', defense: 'Defense', resistance: 'Resistance'
};
const kindOf = (desc) => { const k = String(desc.key).split(':')[0]; return k in KIND ? KIND[k] : 'Attribute'; };

/** Which of `rects` ({ id: {x,y,w,h} }) the point is inside, or null. Screens use it to find the stat under the mouse. */
export function statAt(rects, point) {
    if (!point || !rects) return null;
    return Object.keys(rects).find(k => {
        const r = rects[k];
        return point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h;
    }) || null;
}

/**
 * Works out the card's size and which line goes where. Pure measuring: draws nothing visible (it only sets the font to measure).
 * @returns {{ w:number, h:number, desc:object, descLines:string[], detailLines:string[], noteLines:string[], flavorLines:string[] } | null}
 */
export function layoutStatTooltip(ui, attr, opts = {}) {
    let desc = getStatDescription(attr, opts);
    if (!desc) return null;
    // compact: no skill-check rows either (the level-up screen shows the roll in a column of its own)
    if (opts.compact) desc = { ...desc, rows: desc.rows.filter(r => r.kind !== 'check') };
    // wide enough for its widest row, label and value side by side with a gap ("Light / Dark / Arcane defense   +1 per 2 points" ran together)
    const ctx = ui.ctx;
    ctx.save();
    ctx.font = UITheme.fonts.cardSmall;
    const rowW = desc.rows.reduce((m, r) => Math.max(m, ctx.measureText(String(r.label)).width + ctx.measureText(String(r.value)).width + ROW_GAP), 0);
    ctx.restore();
    const w = Math.max(opts.width || WIDTH, Math.min(MAX_WIDTH, Math.ceil(rowW) + PADDING * 2));
    const textW = w - PADDING * 2;
    // compact (opts.compact): only what it is, in its first sentence, and the numbers; no detail, notes or story line (the level-up screen, where the
    // card must leave the numbers it changes in view)
    const description = opts.compact && desc.description ? (desc.description.match(/^.*?[.!?](\s|$)/) || [desc.description])[0].trim() : desc.description;
    const descLines = description ? ui.getWrappedLines(description, textW, UITheme.fonts.cardSmall) : [];
    const detailLines = desc.detail && !opts.compact ? ui.getWrappedLines(desc.detail, textW, UITheme.fonts.cardItalic) : [];
    const noteLines = desc.note && !opts.compact ? ui.getWrappedLines(desc.note, textW, UITheme.fonts.cardSmall) : [];
    const flavorLines = desc.flavor && !opts.compact ? ui.getWrappedLines(desc.flavor, textW, UITheme.fonts.cardItalic) : [];

    let h = HEADER_H + SECTION_GAP;
    h += descLines.length * LINE_H;
    if (descLines.length && desc.rows.length) h += DETAIL_GAP;
    h += desc.rows.length * LINE_H;
    if (detailLines.length) h += DETAIL_GAP + detailLines.length * LINE_H;
    if (noteLines.length) h += SECTION_GAP + noteLines.length * LINE_H;
    if (flavorLines.length) h += FLAVOR_GAP + flavorLines.length * LINE_H;
    h += PADDING - 2;
    return { w, h, desc, descLines, detailLines, noteLines, flavorLines };
}

/**
 * Where the card goes. placement: 'right' (default; flips to the left when there is no room), 'left', 'above', 'below'.
 * Always kept fully on the canvas.
 */
export function placeStatTooltip(anchor, size, canvasW, canvasH, placement = 'right', at = null, gap = GAP) {
    let x, y;
    if (at) {
        x = at.x;
        y = at.y;
    } else if (placement === 'above' || placement === 'below') {
        x = anchor.x + anchor.w / 2 - size.w / 2;
        y = placement === 'above' ? anchor.y - size.h - gap : anchor.y + anchor.h + gap;
        if (placement === 'above' && y < 24) y = anchor.y + anchor.h + gap;
    } else {
        const wantLeft = placement === 'left';
        x = wantLeft ? anchor.x - size.w - gap : anchor.x + anchor.w + gap;
        if (!wantLeft && x + size.w > canvasW - 24) x = anchor.x - size.w - gap;
        if (wantLeft && x < 24) x = anchor.x + anchor.w + gap;
        y = anchor.y;
    }
    x = Math.max(24, Math.min(x, canvasW - size.w - 24));
    y = Math.max(24, Math.min(y, canvasH - size.h - 24));
    return { x, y };
}

/**
 * Draws the card for one attribute next to `anchor` ({ x, y, w, h }: the row it explains).
 * @param {CanvasUI} ui
 * @param {string} attr  an attribute ('vigor', 'strength', ...) or a stat ('level', 'maxHp', 'speed', 'attack:blunt', ...); see getStatDescription (anything else draws nothing)
 * @param {{x:number,y:number,w:number,h:number}} anchor
 * @param {object} [opts]  placement; gap (distance from the anchor); at ({x,y}: draw exactly there instead of next to the anchor); width; skillChecks; multipliers (see getStatDescription);
 *                         compact (only the first sentence and what a point is worth, no skill-check rows); plateAlpha (how solid the card's plate is: 0.98 unless given, lower lets what is under it show)
 * @returns {{x:number,y:number,w:number,h:number} | null} where it was drawn
 */
export function drawStatTooltip(ui, attr, anchor, opts = {}) {
    const lay = layoutStatTooltip(ui, attr, opts);
    if (!lay) return null;
    const ctx = ui.ctx;
    const { w, h, desc, descLines, detailLines, noteLines, flavorLines } = lay;
    const { x, y } = placeStatTooltip(anchor, lay, ctx.canvas.width, ctx.canvas.height, opts.placement, opts.at, opts.gap);
    const color = UITheme.colors.textHighlight;

    // Plate
    ctx.save();
    const plate = opts.plateAlpha ?? 0.98;
    ctx.shadowColor = `rgba(0, 0, 0, ${0.8 * plate})`;
    ctx.shadowBlur = 29;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 10;
    ui.drawPanel(x, y, w, h, `rgba(15, 15, 18, ${plate})`);
    ctx.restore();

    // Banner
    const inset = 10;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(x + inset + 2, y + inset + 2, w - inset * 2 - 4, 58);
    ctx.restore();
    ui.drawText(desc.name, x + PADDING, y + 46, UITheme.fonts.cardTitle, color, 'left');
    ui.drawText(kindOf(desc), x + w - PADDING, y + 46, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'right');
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(x + inset + 2, y + 70);
    ctx.lineTo(x + w - inset - 2, y + 70);
    ctx.stroke();
    ctx.restore();

    // What it is, in the game's own words
    let curY = y + HEADER_H + SECTION_GAP + 14;
    for (const line of descLines) {
        ui.drawText(line, x + PADDING, curY, UITheme.fonts.cardSmall, UITheme.colors.textMain, 'left');
        curY += LINE_H;
    }
    if (descLines.length && desc.rows.length) curY += DETAIL_GAP;

    // Rows: what a point is worth (a faint rule above, so the numbers read as their own block)
    if (desc.rows.length) {
        ctx.save();
        ctx.strokeStyle = UITheme.colors.textMuted;
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.moveTo(x + PADDING, Math.round(curY - LINE_H + 8) + 0.5);
        ctx.lineTo(x + w - PADDING, Math.round(curY - LINE_H + 8) + 0.5);
        ctx.stroke();
        ctx.restore();
    }
    for (const row of desc.rows) {
        ui.drawText(row.label, x + PADDING, curY, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'left');
        ui.drawText(row.value, x + w - PADDING, curY, UITheme.fonts.cardSmall, row.kind === 'cap' ? UITheme.colors.textHighlight : UITheme.colors.textMain, 'right');   // (the soft caps in brass)
        curY += LINE_H;
    }
    if (detailLines.length) curY += DETAIL_GAP;
    for (const line of detailLines) {
        ui.drawText(line, x + PADDING, curY, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'left');
        curY += LINE_H;
    }
    if (noteLines.length) {
        curY += SECTION_GAP;
        for (const line of noteLines) {
            ui.drawText(line, x + PADDING, curY, UITheme.fonts.cardSmall, UITheme.colors.textMain, 'left');
            curY += LINE_H;
        }
    }
    if (flavorLines.length) {
        // a hairline, then the story line: the last thing on the card, and the quietest
        curY += FLAVOR_GAP - 8;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.moveTo(x + PADDING, curY - 18);
        ctx.lineTo(x + w - PADDING, curY - 18);
        ctx.stroke();
        ctx.restore();
        for (const line of flavorLines) {
            curY += LINE_H;
            ui.drawText(line, x + PADDING, curY - 8, UITheme.fonts.cardItalic, UITheme.colors.textMuted, 'left');
        }
    }
    return { x, y, w, h };
}
