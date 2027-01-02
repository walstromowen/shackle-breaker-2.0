// ui/rewardsBar.js: everything a fight or an encounter's choice earned, at once, in a message bar across the foot of the screen: the XP and coin on
// the left, the party in the middle (each one's XP, level up, new traits, statuses, covenant rank), the items on the right; for an encounter,
// beside its words where its choices will be (drawRewardsPanel). What does not fit in words is told when the mouse is on it. The data is
// BattleRewardSystem's `summary`, or an encounter's (encounterGains.js); both screens keep it up until the player goes on
// (BattleController._advance, EncounterController._dismissGains).
import { UITheme } from './UITheme.js';
import { drawGlassBand } from './titleStage.js';
import { drawInterfaceIcon } from './statIcons.js';
import { portraitFrame } from './animatedPortrait.js';
import { isCursed, drawCursedPortrait } from './curseOverlay.js';
import { ItemDefinitions } from '../../../shared/items/itemDefinitions.js';
import { TRAIT_DEFINITIONS } from '../../../shared/abilities/traitDefinitions.js';
import { coins } from '../../../shared/items/shortfall.js';

export const REWARDS_BAR_H = 216;   // the message bar's own height
export const REWARDS_MIN_SECONDS = 0.35;    // how long it takes no input for: a click meant for what came before does not close it unread
export const REWARDS_SHARED_SECONDS = 8;    // how long it stays by itself when other players are waiting
const PAD_X = 48, TOP = 18, BODY_H = 180, GAP = 36;
const LEFT_W = 236, ITEMS_W = 560, PROMPT_H = 34;
const F = { name: UITheme.fonts.cardTitle, small: UITheme.fonts.cardSmall, note: UITheme.fonts.cardItalic };

/* in the panel beside an encounter's words: its heading's line, and the height of a member's row, small or large */
const HEAD_H = 50, ROW = { small: 86, big: 178 };

const traitName = (id) => TRAIT_DEFINITIONS[id]?.name || id.replace(/_/g, ' ');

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
        ...(m.extra || []),
        ...(m.rank ? [{ mark: 'rank', text: m.rank.rank, about: `Now ${m.rank.rank} of ${m.rank.covenant}` }] : [])
    ];
}

/* The whole of a member's part in words, for the plate shown when the mouse is on them */
function aboutMember(m) {
    const lines = [`${m.combatant.name}${m.fallen ? ': fallen, no XP' : m.xp ? `: +${m.xp} XP` : ''}`];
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

    // the name and the level (gold, with the level-up shield, when it rose); a big card has the height to give the name a line of its own
    const tx = x + p + 14, tw = w - p - 14;
    const level = `Lv ${m.level}`, levelW = width(ctx, level, F.small), icon = rose ? 28 : 0;
    const ly = big ? y + 54 : y + 22, lx = big ? tx + icon + (icon && 4) : tx + tw - levelW;
    ui.drawText(cut(ctx, m.combatant.name, F.name, big ? tw : tw - levelW - icon - 12), tx, y + 23, F.name, C.textMain);
    ui.drawText(level, lx, ly, F.small, rose ? C.textHighlight : C.textMuted);
    if (rose) drawInterfaceIcon(ctx, loader, 'levelup', lx - icon - 2, ly - 23, 28);

    // the XP bar: what was there before the fight dim, what the fight gave bright (all of it, past a level up)
    let gain = m.fallen ? 'Fallen' : m.xp ? `+${m.xp} XP` : '', gainW = width(ctx, gain, F.small);
    if (big && m.xp && !m.fallen && lx + levelW + 12 + gainW > tx + tw) {   // (thousands of XP beside a high level: "+12.5k")
        gain = m.xp >= 10000 ? `+${(m.xp / 1000).toFixed(1)}k` : `+${m.xp}`;
        gainW = width(ctx, gain, F.small);
    }
    const by = y + (big ? 66 : 34), bw = big ? tw : Math.max(30, tw - gainW - (gain ? 12 : 0));
    ui.drawBar(tx, by, bw, 10, m.xpNow, m.xpMax, C.xp);
    if (!rose && m.xpBefore > 0) { ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'; ctx.fillRect(tx, by, bw * Math.min(1, m.xpBefore / Math.max(1, m.xpMax)), 10); }
    ui.drawText(gain, tx + tw, big ? ly : by + 13, F.small, m.fallen ? C.error : C.xp, 'right');

    // new traits, scars and a covenant's rank: beside the picture, as many as there is room for
    const gains = gainsOf(m);
    if (gains.length) {
        const line = 28, rows = big ? 3 : 1, gy = y + (big ? 106 : 70);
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

/* The items: their pictures and amounts, smaller when there are very many. What each is, its card tells on hover (drawRewardsBar). */
function drawItems(ui, loader, s, x, y, w, h, hits, hovered) {
    const ctx = ui.ctx, C = UITheme.colors;
    const items = s.items.map(it => ({ ...it, def: ItemDefinitions[it.id] })).filter(it => it.def);
    if (!items.length && s.kind === 'victory') ui.drawText('The enemies left nothing useful behind.', x, y + 24, F.note, C.textMuted);
    // under them, a line each: a quest begun or done, someone who joined, what went to other players
    const notes = [...(s.notes || [])];
    if (s.given > 0) notes.push({ text: s.given === 1 ? '1 item went to another player' : `${s.given} items went to the other players` });
    const room = h - notes.length * 32, gap = 8;
    const perRow = (size) => Math.floor((w + gap) / (size + gap));
    const size = [64, 32].find(z => items.length <= perRow(z) * Math.floor((room + gap) / (z + gap))) || 32;   // (the pictures' own size, or half of it)
    items.forEach((it, i) => {
        const ix = x + (i % perRow(size)) * (size + gap), iy = y + Math.floor(i / perRow(size)) * (size + gap), id = `REWARD_ITEM_${i}`;
        ui.drawPanel(ix, iy, size, size, 'rgba(25, 23, 20, 0.8)', 'slot');
        ctx.imageSmoothingEnabled = false;
        ui.drawItemIcon(loader, it.def, ix, iy, size);
        if (hovered === id) ui.drawRect(ix, iy, size, size, C.borderHighlight, false);
        if (it.qty > 1) {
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
        hits.push({ id, x: ix, y: iy, w: size, h: size, item: it.item || { defId: it.id } });
    });
    const under = y + (items.length ? Math.ceil(items.length / perRow(size)) * (size + gap) : s.kind === 'victory' ? 36 : 0);
    notes.forEach((n, i) => {
        const ny = under + i * 32 + 24;
        const quest = !!n.quest;
        if (quest) drawInterfaceIcon(ctx, loader, 'journal', x, ny - 23, 28);
        ui.drawText(cut(ctx, n.text, F.small, w - (quest ? 38 : 0)), x + (quest ? 38 : 0), ny, F.small, n.quest ? C.textHighlight : C.textMuted);
    });
}

/** The dark bar across the foot of the screen that messages are in. */
export function drawMessageBar(ui, x, y, w, h, rise = 0) {
    drawGlassBand(ui, y, h, w, { rise });
}

const HEADINGS = { victory: 'Victory', escape: 'Escaped', gained: 'Gained', harm: 'Outcome' };

/** Draws the summary `s` in the message bar's box (x, y, w, h), and adds what the mouse can be on to `hitboxes`. `tooltips` (ui/tooltipSystem.js) draws
    the card of the item under the mouse: the same one as in the character menu. */
export function drawRewardsBar(ui, loader, s, { x, y, w, h }, hitboxes, hovered, tooltips) {
    const ctx = ui.ctx, C = UITheme.colors, hits = [];
    const left = x + PAD_X, top = y + TOP, right = x + w - PAD_X;

    // the totals
    ui.drawText(HEADINGS[s.kind] || HEADINGS.gained, left, top + 32, UITheme.fonts.sectionHeading, C.textHighlight);
    const total = (mark, text, note, ty) => {
        drawMark(ctx, mark, left + 14, ty - 10, 13);
        ui.drawText(text, left + 38, ty, F.name, C.textMain);
        if (note) ui.drawText(note, left + 38, ty + 26, F.note, C.textMuted);
    };
    const hasXp = s.xp > 0 || s.kind === 'victory' || s.kind === 'escape';
    if (hasXp) total('xp', `${s.xp} XP`, null, top + 80);
    if (s.currency > 0 || s.found > 0) total('coin', coins(s.currency), s.found > 0 ? `of ${s.found} found` : null, top + (hasXp ? 122 : 80));

    // the party: one row of up to three, or two rows of smaller ones; without loot (a retreat) they have the items' room too,
    // and with nobody in it (an encounter that gave only things) the items have theirs
    const n = s.members.length, two = n > 3;
    const mx = left + LEFT_W + GAP;
    const loot = s.kind === 'victory' || s.items.length || s.given || (s.notes && s.notes.length);
    const itemsW = !loot ? 0 : !n ? right - mx : two ? ITEMS_W - 130 : ITEMS_W;
    const mw = right - mx - (itemsW ? itemsW + GAP : 0);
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
    if (itemsW && n) ctx.fillRect(right - itemsW - GAP / 2, top, 1, BODY_H);

    drawAbout(ui, loader, s, hits, hovered, tooltips, { x, y, w });
    hitboxes.push(...hits.map(({ id, x: hx, y: hy, w: hw, h: hh }) => ({ id, x: hx, y: hy, w: hw, h: hh })));
}

/** The same in a box of about half the width (an encounter's, beside its words): the totals along the top, then who got something, then the items. */
export function drawRewardsPanel(ui, loader, s, { x, y, w, h }, hitboxes, hovered, tooltips) {
    const ctx = ui.ctx, C = UITheme.colors, hits = [], n = s.members.length, gap = 28;
    ui.drawText(HEADINGS[s.kind] || HEADINGS.gained, x, y + 32, UITheme.fonts.sectionHeading, C.textHighlight);
    let right = x + w;
    for (const [mark, text] of [s.currency > 0 && ['coin', coins(s.currency)], s.xp > 0 && ['xp', `${s.xp} XP`]].filter(Boolean)) {
        ui.drawText(text, right, y + 32, F.name, C.textMain, 'right');
        right -= width(ctx, text, F.name) + 26;
        drawMark(ctx, mark, right, y + 22, 13);
        right -= 40;
    }

    // up to two of them large, where the items leave the room for it; more of them small, three to a row
    const under = (s.items.length ? 72 : 0) + (s.notes || []).length * 32, room = h - HEAD_H - PROMPT_H;
    const cols = n > 2 ? 3 : Math.max(1, n), rows = Math.ceil(n / cols), rowH = rows === 1 && n <= 2 && ROW.big + 8 + under <= room ? ROW.big : ROW.small;
    const cellW = Math.min(420, (w - (cols - 1) * gap) / cols);
    s.members.forEach((m, i) => {
        const cx = x + (i % cols) * (cellW + gap), cy = y + HEAD_H + Math.floor(i / cols) * (rowH + 8);
        drawMember(ui, loader, m, cx, cy, cellW, rowH);
        hits.push({ id: `REWARD_MEMBER_${i}`, x: cx, y: cy, w: cellW, h: rowH, about: aboutMember(m) });
    });
    const top = HEAD_H + rows * (rowH + 8);
    drawItems(ui, loader, s, x, y + top, w, h - top - PROMPT_H, hits, hovered);

    ctx.save();
    ctx.globalAlpha *= 0.65 + 0.35 * Math.sin(performance.now() / 350);
    ui.drawText('Click or press Space to continue', x + w, y + h - 4, F.note, C.textHighlight, 'right');
    ctx.restore();

    drawAbout(ui, loader, s, hits, hovered, tooltips, { x, y, w });
    hitboxes.push(...hits.map(({ id, x: hx, y: hy, w: hw, h: hh }) => ({ id, x: hx, y: hy, w: hw, h: hh })));
}

/* What the mouse is on, over the box: an item's card, or the whole of what a member got */
function drawAbout(ui, loader, s, hits, hovered, tooltips, { x, y, w }) {
    const on = hits.find(b => b.id === hovered);
    if (on && on.item) {
        const card = { ...on, type: 'inventory', index: 0, cardAbove: y - 12 };
        tooltips.render({ loader, hoveredHitboxId: on.id, filteredInventory: [on.item], member: s.members[0] && s.members[0].combatant.originalEntity }, [card]);
    } else if (on) ui.drawMessageBox(on.about, Math.max(x + 380, Math.min(x + w - 380, on.x + on.w / 2)), y - 12, { bottom: true, maxWidth: 720, maxLines: 10 });
}
