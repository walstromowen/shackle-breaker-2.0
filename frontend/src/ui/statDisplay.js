// frontend/src/ui/statDisplay.js
/*
 * The ONE way a character's numbers are shown, on every screen: the character screen, Level Up, the party cards, an encounter, a battle's cards, the
 * character creator, the workshop, the bestiary and the item cards all draw with these, so a stat has the same name, picture, colour and
 * number format wherever it is read.
 *
 *   drawStatRow     icon, name, and the value at the right end ("Strength ... 13", or "13 > 15" while a change is previewed)
 *   drawStatGrid    several of them in columns, a faint line under each row
 *   drawVital       HP / STM / INS / XP: icon, label, bar, "39/65"
 *   drawDamageTable type / attack / defense / resistance
 *   drawSection     a heading with its rule
 */
import { UITheme } from './UITheme.js';
import { STAT_ICONS, TYPE_ICONS, HEADER_ICONS, ATTRIBUTE_ICONS, drawCellIcon } from './statIcons.js';

const C = UITheme.colors;
const F = { label: UITheme.fonts.statLabel, value: UITheme.fonts.statValue, head: UITheme.fonts.statHead };

const plain = (v) => `${+(+v || 0).toFixed(2)}`;
const percent = (v) => `${plain(v)}%`;               // already a percentage (accuracy 100, corruption 12)
const fraction = (v) => `${Math.round((+v || 0) * 100)}%`;   // a share of one (a 0.05 chance, a 1.5 multiplier)

/** Every stat by id: the name it goes by, its picture, and how its number is written. */
export const STATS = {
    vigor: { name: 'Vigor', icon: ATTRIBUTE_ICONS.vigor }, strength: { name: 'Strength', icon: ATTRIBUTE_ICONS.strength },
    dexterity: { name: 'Dexterity', icon: ATTRIBUTE_ICONS.dexterity }, intelligence: { name: 'Intelligence', icon: ATTRIBUTE_ICONS.intelligence },
    attunement: { name: 'Attunement', icon: ATTRIBUTE_ICONS.attunement },
    hp: { name: 'HP', icon: STAT_ICONS.hp, color: C.hp, dim: C.hpDim }, stamina: { name: 'STM', icon: STAT_ICONS.stamina, color: C.stm, dim: C.stmDim },
    insight: { name: 'INS', icon: STAT_ICONS.insight, color: C.ins, dim: C.insDim }, xp: { name: 'XP', color: C.xp, dim: C.xpDim },
    maxHp: { name: 'Max HP', icon: STAT_ICONS.hp }, maxStamina: { name: 'Max STM', icon: STAT_ICONS.stamina }, maxInsight: { name: 'Max INS', icon: STAT_ICONS.insight },
    speed: { name: 'Speed', icon: STAT_ICONS.speed },
    accuracy: { name: 'Accuracy', icon: STAT_ICONS.accuracy, format: percent }, evasion: { name: 'Evasion', icon: STAT_ICONS.evasion, format: percent },
    critChance: { name: 'Crit chance', icon: STAT_ICONS.critical, format: fraction }, critMultiplier: { name: 'Crit damage', icon: STAT_ICONS.critical, format: fraction },
    hpRecovery: { name: 'HP recovery', icon: STAT_ICONS.hp }, staminaRecovery: { name: 'STM recovery', icon: STAT_ICONS.stamina },
    insightRecovery: { name: 'INS recovery', icon: STAT_ICONS.insight },
    corruption: { name: 'Corruption', icon: TYPE_ICONS.dark, format: percent }
};
STATS.critical = STATS.critChance;   // (the bestiary's name for it)

export const ATTRIBUTES = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
/** The combat stats in the order they are listed, two to a row. */
export const COMBAT_STATS = ['speed', 'critChance', 'accuracy', 'critMultiplier', 'evasion', 'hpRecovery', 'staminaRecovery', 'insightRecovery', 'corruption'];
export const DAMAGE_TYPES = ['blunt', 'slash', 'pierce', 'fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark', 'arcane'];

export const statName = (id) => (STATS[id] && STATS[id].name) || typeName(id);
export const typeName = (type) => String(type).charAt(0).toUpperCase() + String(type).slice(1);
export const formatStat = (id, value) => ((STATS[id] && STATS[id].format) || plain)(value);

function textWidth(ui, text, font) {
    const ctx = ui.ctx;
    ctx.save();
    ctx.font = font;
    const w = ctx.measureText(text).width;
    ctx.restore();
    return w;
}

/* The font made smaller until the text fits (never under 70%) */
function fit(ui, text, font, room) {
    const w = textWidth(ui, text, font), m = /(\d+(?:\.\d+)?)px/.exec(font);
    if (!(w > room) || !m) return font;
    return font.replace(m[0], `${Math.floor(parseFloat(m[1]) * Math.max(0.7, room / w) * 10) / 10}px`);
}

/** A stat's picture, `size` px square with its middle at cy. XP has none on the sheets: it is the gold star the gains bar uses. */
export function drawStatIcon(ui, loader, id, x, cy, size) {
    if (id === 'xp') {
        const ctx = ui.ctx, r = size * 0.42, cx = x + size / 2;
        ctx.save();
        ctx.fillStyle = C.xp;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, d = i % 2 ? r * 0.42 : r; ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        return;
    }
    const icon = STATS[id] ? STATS[id].icon : TYPE_ICONS[id];
    if (icon) drawCellIcon(ui, loader, icon, x, cy - size / 2, size);
}

/** `now`, or "now > next" when next is another number: gold when it rises, red when it falls. x is the left, middle or right of the whole. */
export function drawChange(ui, now, next, nowText, nextText, x, y, align = 'right', color = C.textMain, font = F.value) {
    const a = 6, gap = 9, changed = next !== undefined && next !== null && nextText !== nowText;
    const w1 = textWidth(ui, nowText, font), w2 = changed ? textWidth(ui, nextText, font) : 0;
    const total = changed ? w1 + gap + a * 2 + gap + w2 : w1;
    const left = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    ui.drawText(nowText, left, y, font, changed ? C.textMuted : color, 'left');
    if (changed) {
        const c = next > now ? C.success : C.failure;
        ui.drawArrow(left + w1 + gap + a, y - 9, a, 'right', c);
        ui.drawText(nextText, left + total - w2, y, font, c, 'left');
    }
    return total;
}

/**
 * One stat on the baseline y, across w: its icon, its name, its value at the right end.
 * opts: next (the value after a previewed change), base (the value without gear: gold above it, red below), text / nextText (the values
 *       already written out), bonus (how much of the value is added by a trait or gear: "7 +2" instead of 9), color, name, icon (its size, 24; 0 for none)
 * Returns the rectangle it takes, to hit-test.
 */
export function drawStatRow(ui, loader, id, value, x, y, w, opts = {}) {
    const size = opts.icon ?? 24;
    if (size) drawStatIcon(ui, loader, id, x, y - 9, size);
    const now = opts.text ?? formatStat(id, value), next = opts.nextText ?? (opts.next === undefined ? undefined : formatStat(id, opts.next));
    const color = opts.color || (opts.base === undefined || value === opts.base ? C.textMain : value > opts.base ? C.success : C.failure);
    let used;
    if (opts.bonus) {
        const more = `${opts.bonus > 0 ? '+' : '\u2212'}${formatStat(id, Math.abs(opts.bonus))}`, w2 = textWidth(ui, more, F.value);
        ui.drawText(more, x + w, y, F.value, opts.bonus > 0 ? C.success : C.failure, 'right');
        used = w2 + 7 + drawChange(ui, value, undefined, formatStat(id, value - opts.bonus), undefined, x + w - w2 - 7, y, 'right', opts.color || C.textMain);
    } else used = drawChange(ui, value, opts.next, now, next, x + w, y, 'right', color);
    const tx = x + (size ? size + 10 : 0), name = opts.name || statName(id);
    ui.drawText(name, tx, y, fit(ui, name, F.label, x + w - used - 10 - tx), C.textMuted, 'left');
    return { x: x - 8, y: y - 25, w: w + 16, h: 34 };
}

const CHOICE_TAGS = { VIG: 'vigor', STR: 'strength', DEX: 'dexterity', INT: 'intelligence', ATN: 'attunement', ATT: 'attunement' };

/** An encounter's choice as it is shown: "[DEX] Pick the lock." -> { attribute: 'dexterity', text: "Dexterity: Pick the lock." }. Other tags stay as written. */
export function choiceLabel(text, way = null) {
    // made with an ability or an item (`way`, abilities/abilityUses.js): "[Fireball] Burn the web." -> { lead: 'Fireball:', text: 'Fireball: Burn the web.' }
    if (way) {
        const rest = choiceLabel(String(text).replace(`[${way.label}] `, '')), name = rest.attribute && `${statName(rest.attribute)}: `;
        const lead = name ? `${way.label} (${statName(rest.attribute)}):` : `${way.label}:`;
        return { attribute: rest.attribute, lead, text: `${lead} ${name ? rest.text.slice(name.length) : rest.text}` };
    }
    const m = /^\[([A-Z]{3})\]\s*/.exec(text || ''), attribute = m ? CHOICE_TAGS[m[1]] || null : null;
    return attribute ? { attribute, text: `${statName(attribute)}: ${text.slice(m[0].length)}` } : { attribute: null, text };
}

/** The faint line under a row of numbers. */
export function drawRowLine(ui, x, y, w) { ui.drawRect(x, Math.round(y), w, 1, C.rowLine, true); }

/**
 * Stats in columns: entries are { id, value, ...opts of drawStatRow }. y is the first baseline.
 * opts: cols (2), rowH (32), gap (28, between columns), rects (each stat's rectangle is put here under its id)
 * Returns the baseline a next row would have.
 */
export function drawStatGrid(ui, loader, entries, x, y, w, opts = {}) {
    const { cols = 2, rowH = 32, gap = 28, rects = null } = opts;
    const cw = (w - gap * (cols - 1)) / cols;
    entries.forEach((e, i) => {
        const cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * rowH;
        const r = drawStatRow(ui, loader, e.id, e.value, cx, cy, cw, e);
        if (rects) rects[e.id] = { ...r, h: rowH };
        if (opts.lines !== false && i + cols < entries.length) drawRowLine(ui, cx, cy + rowH - 23, cw);
    });
    return y + Math.ceil(entries.length / cols) * rowH;
}

/**
 * HP, STM, INS or XP on one line whose bar has its top at y: icon, label, bar, "39/65".
 * opts: label (true), icon (22), bar (its height, 10), num (the room for the numbers, 91), gap (between the bar and the numbers, 12),
 *       color (the label's)
 */
export function drawVital(ui, loader, id, current, max, x, y, w, opts = {}) {
    const s = STATS[id], { label = true, icon = 22, bar = 10, num = 91, gap = 12, color = C.textMuted } = opts;
    const cy = y + bar / 2, bx = x + icon + 8 + (label ? 48 : 0);
    drawStatIcon(ui, loader, id, x, cy, icon);
    if (label) ui.drawText(s.name, x + icon + 6, cy + 1, UITheme.fonts.cardSmall, color, 'left', 'middle', 40);
    const bw = x + w - num - bx;
    ui.drawBar(bx, y, bw, bar, current, max, s.color, s.dim);
    const f = ui.fitFraction(current, max, num - gap, UITheme.fonts.cardMono);
    ui.drawText(f.text, x + w, cy + 1, f.font, C.textMain, 'right', 'middle');
}

/** The same four, side by side: the icon, label and numbers over a thin bar. y is the text's baseline. */
export function drawVitalBlock(ui, loader, id, current, max, x, y, w) {
    const s = STATS[id];
    drawStatIcon(ui, loader, id, x, y - 8, 24);
    ui.drawText(s.name, x + 31, y, F.label, C.textMuted, 'left');
    const used = 31 + textWidth(ui, s.name, F.label) + 12;
    const f = ui.fitFraction(current, max, w - used, F.value);
    ui.drawText(f.text, x + w, y, f.font, C.textMain, 'right');
    ui.drawBar(x, y + 11, w, 7, current, max, s.color, s.dim);
    return { x: x - 6, y: y - 26, w: w + 12, h: 48 };
}

/** The rows of the damage table from a character's (or an item's) stats: only the types with something in them. `next`: the same after a change. */
export function damageRows(stats, next = null) {
    const at = (s, k, t) => (s && s[k] && s[k][t]) || 0;
    const pct = (v) => Math.round(v * 100);
    return DAMAGE_TYPES.map(type => {
        const row = { type, atk: at(stats, 'attack', type), def: at(stats, 'defense', type), res: pct(at(stats, 'resistance', type)) };
        if (next) row.next = { atk: at(next, 'attack', type), def: at(next, 'defense', type), res: pct(at(next, 'resistance', type)) };
        return row;
    }).filter(r => r.atk || r.def || r.res || (r.next && (r.next.atk || r.next.def || r.next.res)));
}

const COLUMNS = [['atk', 'ATK', 'attack'], ['def', 'DEF', 'defense'], ['res', 'RES', 'resistance']];

/**
 * TYPE / ATK / DEF / RES. y is the header's baseline. A cell is a number, a list of them ("4/6/8", the bestiary's levels) or null (not learnt: "?"); nothing is "-".
 * opts: rowH (30), at (where the three columns' middles are, as shares of w), rects (each figure's rectangle under 'attack:fire'...), only (the columns to show)
 * Returns the baseline a next row would have.
 */
export function drawDamageTable(ui, loader, rows, x, y, w, opts = {}) {
    const { rowH = 30, at = [0.51, 0.71, 0.91], rects = null, only = null } = opts;
    const cols = COLUMNS.map(([key, label, long], i) => ({ key, label, long, cx: x + w * at[i] })).filter(c => !only || only.includes(c.key));
    ui.drawText('TYPE', x, y, F.head, C.textMuted, 'left', 'alphabetic', undefined, 1.5);
    for (const c of cols) {
        const tw = textWidth(ui, c.label, F.head), left = c.cx - (tw + 26) / 2;
        if (loader) drawCellIcon(ui, loader, HEADER_ICONS[c.key], left, y - 19, 22);
        ui.drawText(c.label, left + 26, y, F.head, C[c.long], 'left');
    }
    ui.drawRule(x, y + 12, w, C.borderHighlight, 'left');
    let cy = y + 12 + rowH;
    rows.forEach((r, i) => {
        drawStatIcon(ui, loader, r.type, x, cy - 9, 24);
        ui.drawText(typeName(r.type), x + 34, cy, F.label, C.textMuted, 'left');
        for (const c of cols) {
            const v = r[c.key], unit = c.key === 'res' ? '%' : '';
            const next = r.next ? r.next[c.key] : undefined;
            if (typeof v === 'string') ui.drawText(v, c.cx, cy, F.value, C.textMain, 'center');   // (already written out: the item cards)
            else if (v === null) ui.drawText('?', c.cx, cy, F.value, C.textMuted, 'center');
            else if (Array.isArray(v)) ui.drawText(v.some(Boolean) ? v.join('/') : '-', c.cx, cy, F.value, v.some(Boolean) ? C.textMain : C.textMuted, 'center');
            else if (!v && !next) ui.drawText('-', c.cx, cy, F.value, C.textMuted, 'center');
            else drawChange(ui, v || 0, next, `${v || 0}${unit}`, `${next}${unit}`, c.cx, cy, 'center', v < 0 ? C.failure : C.textMain);   // (below zero: a weakness)
            if (rects) rects[`${c.long}:${r.type}`] = { x: c.cx - w * 0.1, y: cy - 22, w: w * 0.2, h: rowH };
        }
        if (i < rows.length - 1) drawRowLine(ui, x, cy + rowH - 22, w);
        cy += rowH;
    });
    return cy;
}

/** A section's heading on the baseline y with its rule under it. Returns the first baseline of what follows. */
export function drawSection(ui, title, x, y, w, rowH = 32) {
    ui.drawStyled('heading', title, x, y);
    ui.drawRule(x, y + 14, w, C.borderHighlight, 'left');
    return y + 14 + rowH;
}
