// screens/battle/battleRewardsBar.js: everything a fight earned, at once, in the battle's message bar: the XP and coin on the left, the party in the
// middle (each one's XP, level up, new traits, covenant rank), the items on the right. What does not fit in words is told when the mouse is on it.
// The data is BattleRewardSystem's `summary`; the battle waits on it until the player goes on (BattleController._advance).
import { UITheme } from '../../ui/UITheme.js';
import { portraitFrame } from '../../ui/animatedPortrait.js';
import { isCursed, drawCursedPortrait } from '../../ui/curseOverlay.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { TRAIT_DEFINITIONS } from '../../../../shared/abilities/traitDefinitions.js';

export const REWARDS_BAR_H = 216;   // the message bar's own height
const PAD_X = 48, TOP = 18, BODY_H = 180, GAP = 36;
const LEFT_W = 236, ITEMS_W = 560, PROMPT_H = 34;
const F = { name: UITheme.fonts.cardTitle, small: UITheme.fonts.cardSmall, note: UITheme.fonts.cardItalic };
const LEVEL_ICON = { col: 7, row: 0 };   // the Level Up tab's, on the ui_icons sheet

const traitName = (id) => TRAIT_DEFINITIONS[id]?.name || id.replace(/_/g, ' ');
const itemName = (it) => it.name || ItemDefinitions[it.id]?.name || it.id.replace(/_/g, ' ');

function width(ctx, text, font) {
    ctx.save();
    ctx.font = font;
    const w = ctx.measureText(text).width;
    ctx.restore();
    return w;
}

function cut(ctx, text, font, max) {
    let s = text;
    while (s.length > 1 && width(ctx, s, font) > max) s = s.slice(0, -2).trimEnd() + '\u2026';
    return s;
}

/* An XP star or a coin, or the mark of a gain: an arrow up (good), an arrow down (a scar) or a crown (a covenant's rank) */
function drawMark(ctx, kind, cx, cy, r) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (kind === 'xp') {
        for (let i = 0; i < 8; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 4, d = i % 2 ? r * 0.42 : r;
            ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
        }
        ctx.closePath();
        ctx.fillStyle = UITheme.colors.xp;
        ctx.fill();
    } else if (kind === 'coin') {
        ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
        ctx.fillStyle = '#c9a64f';
        ctx.fill();
        ctx.strokeStyle = '#6f5620';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
        ctx.stroke();
    } else if (kind === 'rank') {
        ctx.moveTo(cx - r, cy + r * 0.7); ctx.lineTo(cx - r, cy - r * 0.6); ctx.lineTo(cx - r * 0.4, cy);
        ctx.lineTo(cx, cy - r); ctx.lineTo(cx + r * 0.4, cy); ctx.lineTo(cx + r, cy - r * 0.6); ctx.lineTo(cx + r, cy + r * 0.7);
        ctx.closePath();
        ctx.fillStyle = UITheme.colors.textHighlight;
        ctx.fill();
    } else {
        const d = kind === 'bad' ? -1 : 1;
        ctx.moveTo(cx, cy - r * d); ctx.lineTo(cx + r, cy + r * 0.7 * d); ctx.lineTo(cx - r, cy + r * 0.7 * d);
        ctx.closePath();
        ctx.fillStyle = kind === 'bad' ? UITheme.colors.error : '#8fb573';
        ctx.fill();
    }
    ctx.restore();
}

/* What a member got besides XP and levels: [{ mark, text, about }] */
export function gainsOf(m) {
    return [
        ...m.traits.map(t => ({ mark: t.bad ? 'bad' : 'good', text: traitName(t.id), about: `${t.bad ? 'New scar' : 'New trait'}, ${traitName(t.id)}: ${TRAIT_DEFINITIONS[t.id]?.description || ''}` })),
        ...(m.rank ? [{ mark: 'rank', text: m.rank.rank, about: `Now ${m.rank.rank} of ${m.rank.covenant}` }] : [])
    ];
}

/* The whole of a member's part in words, for the plate shown when the mouse is on them */
function aboutMember(m) {
    const lines = [`${m.combatant.name}: ${m.fallen ? 'fallen, no XP' : `+${m.xp} XP`}`];
    if (m.level > m.levelBefore) lines.push(`Level ${m.levelBefore} to ${m.level}`);
    return [...lines, ...gainsOf(m).map(g => g.about)].join('\n');
}

/* Flows chips ({ w }) into rows of at most `max`; null when they need more than `rows` rows */
export function flow(chips, max, rows, gap) {
    const out = [[]];
    let x = 0;
    for (const c of chips) {
        const last = out[out.length - 1];
        if (last.length && x + c.w > max) { out.push([]); x = 0; }
        out[out.length - 1].push({ ...c, x });
        x += c.w + gap;
    }
    return out.length > rows ? null : out;
}

function drawMember(ui, loader, m, x, y, w, h) {
    const ctx = ui.ctx, C = UITheme.colors, big = h > 100;
    const p = big ? 112 : 76, entity = m.combatant.originalEntity;
    ctx.save();
    if (m.fallen) ctx.globalAlpha *= 0.55;
    ui.drawRect(x, y, p, p, 'rgba(0, 0, 0, 0.5)', true);
    const sheet = loader && loader.get && loader.get(entity.spritePortrait);
    if (sheet) {
        const { sx, sy, size } = portraitFrame(sheet, entity);
        if (isCursed(entity)) drawCursedPortrait(ctx, sheet, sx, sy, size, size, x, y, p, p);
        else ctx.drawImage(sheet, sx, sy, size, size, x, y, p, p);
    }
    const rose = m.level > m.levelBefore;
    ui.drawRect(x, y, p, p, rose ? C.borderHighlight : C.border, false);

    // the name and the level (gold, with the level-up shield, when it rose)
    const tx = x + p + 14, tw = w - p - 14;
    const level = `Lv ${m.level}`, levelW = width(ctx, level, F.small), icon = rose ? 28 : 0;
    ui.drawText(cut(ctx, m.combatant.name, F.name, tw - levelW - icon - 12), tx, y + 23, F.name, C.textMain);
    ui.drawText(level, tx + tw, y + 22, F.small, rose ? C.textHighlight : C.textMuted, 'right');
    const ui_icons = rose && loader && loader.get && loader.get('ui_icons');
    if (ui_icons) ctx.drawImage(ui_icons, LEVEL_ICON.col * 64, LEVEL_ICON.row * 64, 64, 64, tx + tw - levelW - icon - 2, y - 1, 28, 28);

    // the XP bar: what was there before the fight dim, what the fight gave bright (all of it, past a level up)
    const gain = m.fallen ? 'Fallen' : `+${m.xp} XP`, gainW = width(ctx, gain, F.small);
    const by = y + (big ? 42 : 34), bw = Math.max(30, tw - gainW - 12);
    ui.drawBar(tx, by, bw, 10, m.xpNow, m.xpMax, C.xp);
    if (!rose && m.xpBefore > 0) { ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'; ctx.fillRect(tx, by, bw * Math.min(1, m.xpBefore / Math.max(1, m.xpMax)), 10); }
    ui.drawText(gain, tx + tw, by + 13, F.small, m.fallen ? C.error : C.xp, 'right');

    // new traits, scars and a covenant's rank: beside the picture, as many as there is room for
    const gains = gainsOf(m);
    if (gains.length) {
        const line = 28, rows = big ? 4 : 1, gy = y + (big ? 84 : 70);
        let shown = gains.length, laid = null;
        for (; shown > 0 && !laid; shown--) {
            const chips = gains.slice(0, shown).map(g => ({ ...g, text: cut(ctx, g.text, F.small, tw - 24) })).map(g => ({ ...g, w: 24 + width(ctx, g.text, F.small) }));
            if (shown < gains.length) chips.push({ text: `+${gains.length - shown}`, w: width(ctx, `+${gains.length - shown}`, F.small) });
            laid = flow(chips, tw, rows, 14);
        }
        (laid || []).forEach((row, r) => row.forEach(g => {
            const cy = gy + r * line;
            if (g.mark) drawMark(ctx, g.mark, tx + g.x + 8, cy - 8, 7);
            ui.drawText(g.text, tx + g.x + (g.mark ? 22 : 0), cy, F.small, g.mark === 'bad' ? C.error : g.mark ? C.textMain : C.textMuted);
        }));
    }
    ctx.restore();
}

/* The items: each with its name when they all fit so; else only a weapon with a level or enchantment of its own is named, or, with very many, none:
   their pictures and amounts */
function drawItems(ui, loader, s, x, y, w, h, hits, hovered) {
    const ctx = ui.ctx, C = UITheme.colors;
    const items = s.items.map((it, i) => ({ ...it, i, def: ItemDefinitions[it.id] })).filter(it => it.def);
    if (!items.length) {
        if (s.kind === 'victory') ui.drawText('The enemies left nothing useful behind.', x, y + 24, F.note, C.textMuted);
        return;
    }
    const note = s.given > 0 ? (s.given === 1 ? '1 item went to another player' : `${s.given} items went to the other players`) : '';
    const room = h - (note ? 28 : 0);
    const text = (it) => `${itemName(it)}${it.qty > 1 ? ` x${it.qty}` : ''}`;
    const fit = (size, named) => {
        const chips = items.map(it => {
            const label = named(it) ? cut(ctx, text(it), F.small, w - size - 16) : '';   // (a very long name is cut short; the mouse on it tells it all)
            return { ...it, label, w: size + (label ? 16 + width(ctx, label, F.small) : 0) };
        });
        const rows = flow(chips, w, Math.floor((room + 6) / (size + 6)), 10);
        return rows && { rows, size };
    };
    let laid = fit(44, () => true);
    for (const size of [64, 56, 44]) laid ||= fit(size, it => !!it.name);
    for (const size of [64, 56, 44, 32, 24]) laid ||= fit(size, () => false);
    const { rows, size } = laid || { rows: [], size: 0 };
    rows.forEach((row, r) => row.forEach(it => {
        const ix = x + it.x, iy = y + r * (size + 6), id = `REWARD_ITEM_${it.i}`;
        ui.drawPanel(ix, iy, size, size, 'rgba(25, 23, 20, 0.8)', 'slot');
        if (hovered === id) ui.drawRect(ix, iy, size, size, C.borderHighlight, false);
        ctx.imageSmoothingEnabled = false;
        ui.drawItemIcon(loader, it.def, ix, iy, size);
        if (it.label) ui.drawText(it.label, ix + size + 8, iy + size / 2 + 8, F.small, it.name ? C.textHighlight : C.textMain);
        else if (it.qty > 1) {
            ctx.save();
            ctx.font = F.small;
            ctx.textAlign = 'right';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 5;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
            ctx.strokeText(String(it.qty), ix + size - 3, iy + size - 4);
            ctx.fillStyle = C.textHighlight;
            ctx.fillText(String(it.qty), ix + size - 3, iy + size - 4);
            ctx.restore();
        }
        hits.push({ id, x: ix, y: iy, w: it.w, h: size, about: text(it) });
    }));
    if (note) ui.drawText(note, x, y + h - 4, F.note, C.textMuted);
}

/** Draws the summary `s` in the message bar's box (x, y, w, h), and adds what the mouse can be on to `hitboxes`. */
export function drawRewardsBar(ui, loader, s, { x, y, w, h }, hitboxes, hovered) {
    const ctx = ui.ctx, C = UITheme.colors, hits = [];
    const left = x + PAD_X, top = y + TOP, right = x + w - PAD_X;

    // the totals
    ui.drawText(s.kind === 'escape' ? 'Escaped' : 'Victory', left, top + 32, UITheme.fonts.sectionHeading, C.textHighlight);
    const total = (mark, text, note, ty) => {
        drawMark(ctx, mark, left + 14, ty - 10, 13);
        ui.drawText(text, left + 38, ty, F.name, C.textMain);
        if (note) ui.drawText(note, left + 38, ty + 26, F.note, C.textMuted);
    };
    total('xp', `${s.xp} XP`, null, top + 80);
    if (s.currency > 0 || s.found > 0) total('coin', `${s.currency} coin`, s.found > 0 ? `of ${s.found} found` : null, top + 122);

    // the party: one row of up to three, or two rows of smaller ones; without loot (a retreat) they have the items' room too
    const n = s.members.length, two = n > 3;
    const itemsW = s.kind === 'escape' ? 0 : two ? ITEMS_W - 130 : ITEMS_W;
    const mx = left + LEFT_W + GAP, mw = right - mx - (itemsW ? itemsW + GAP : 0);
    const cols = two ? 3 : Math.max(1, n), rowH = two ? 86 : BODY_H;
    const cellW = Math.min(420, (mw - (cols - 1) * 28) / cols);
    s.members.forEach((m, i) => {
        const cx = mx + (i % cols) * (cellW + 28), cy = top + Math.floor(i / cols) * (rowH + 8);
        drawMember(ui, loader, m, cx, cy, cellW, rowH);
        hits.push({ id: `REWARD_MEMBER_${i}`, x: cx, y: cy, w: cellW, h: rowH, about: aboutMember(m) });
    });

    if (itemsW) drawItems(ui, loader, s, right - itemsW, top, itemsW, BODY_H - PROMPT_H, hits, hovered);

    // the way on, breathing slowly
    ctx.save();
    ctx.globalAlpha *= 0.65 + 0.35 * Math.sin(performance.now() / 350);
    ui.drawText('Click or press Space to continue', right, y + h - 16, F.note, C.textHighlight, 'right');
    ctx.restore();

    // thin lines between the three parts
    ctx.fillStyle = 'rgba(184, 173, 150, 0.16)';
    ctx.fillRect(mx - GAP / 2, top, 1, BODY_H);
    if (itemsW) ctx.fillRect(right - itemsW - GAP / 2, top, 1, BODY_H);

    const on = hits.find(b => b.id === hovered);
    if (on) ui.drawMessageBox(on.about, Math.max(x + 380, Math.min(x + w - 380, on.x + on.w / 2)), y - 12, { bottom: true, maxWidth: 720, maxLines: 10 });
    hitboxes.push(...hits.map(({ id, x: hx, y: hy, w: hw, h: hh }) => ({ id, x: hx, y: hy, w: hw, h: hh })));
}
