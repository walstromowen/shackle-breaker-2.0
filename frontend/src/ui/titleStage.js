// frontend/src/ui/titleStage.js
//
// The look the title screen and the screens opened from it share (Settings, Load Game, Multiplayer): the title painting with its smoke and
// embers, a column down the left (a large heading, a line under it, choices as words that slide out and turn to gold), and dark glass on the
// right for what the choice holds. The log in form (auth/authScreen.js) is HTML and copies the same measures in its CSS.
import { UITheme } from './UITheme.js';
import { drawEmbers } from './particles/embers.js';
import { drawSmoke } from './particles/smoke.js';

export const GLASS = 'rgba(8, 10, 14, 0.80)';                     // the side panels: the painting shows through, the words on them stay easy to read
export const COLUMN = { x: 104, w: 480, headY: 136, subY: 188 };   // the left column: where its words start, their room, the heading and the line under it
export const PANEL = { x: 632, y: 48, w: 1240, h: 888, pad: 48 };  // the glass on the right (its foot is level with the other screens' panels)
export const STAGE_FONT = {
    heading: '600 76px "Cormorant Garamond", Georgia, serif',
    word: '600 50px "Cormorant Garamond", Georgia, serif',
    title: '600 46px "Cormorant Garamond", Georgia, serif',
    card: '600 38px "Cormorant Garamond", Georgia, serif',
    kicker: '600 21px "Barlow", system-ui, sans-serif',
    row: '500 28px "Barlow", system-ui, sans-serif',
    text: '400 25px "Barlow", system-ui, sans-serif',
    small: '400 22px "Barlow", system-ui, sans-serif'
};

const C = UITheme.colors;

/** The painting over the whole screen, its smoke and embers, and a shade that fades in from the left. `dim`: how far the rest is darkened. */
export function drawTitleStage(ctx, ui, loader, { width = 1920, height = 1080, dim = 0 } = {}) {
    const bg = loader.getImage ? loader.getImage('title_bg') : loader.get('title_bg');
    const t = Date.now() / 1000;
    if (bg) ctx.drawImage(bg, 0, 0, width, height);
    else ui.clearScreen(width, height, false);   // the smoke is drawn just below
    drawSmoke(ctx, t, width, height);
    if (dim) { ctx.fillStyle = `rgba(4, 5, 8, ${dim})`; ctx.fillRect(0, 0, width, height); }
    drawEmbers(ctx, t, 0, width, height, 1, undefined, 110, 1.7);   // thicker and bigger: the painted background is busy
    const shade = ctx.createLinearGradient(0, 0, 820, 0);
    shade.addColorStop(0, 'rgba(4, 5, 8, 0.90)');
    shade.addColorStop(0.45, 'rgba(4, 5, 8, 0.62)');
    shade.addColorStop(1, 'rgba(4, 5, 8, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 820, height);
}

/** The screen's name, large, at the top of the left column, with a line or two under it. Returns the y under them. */
export function drawStageHeading(ui, title, sub = '', y = COLUMN.headY) {
    const ctx = ui.ctx;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 2;
    ui.drawText(title, COLUMN.x, y, STAGE_FONT.heading, C.textMain, 'left', 'alphabetic', COLUMN.w);
    ctx.restore();
    ui.drawRule(COLUMN.x, y + 26, COLUMN.w, C.borderHighlight, 'left');
    let at = y + (COLUMN.subY - COLUMN.headY) + 22;
    for (const line of sub ? ui.getWrappedLines(sub, COLUMN.w - 20, STAGE_FONT.text) : []) {
        ui.drawText(line, COLUMN.x, at, STAGE_FONT.text, C.textMuted);
        at += 36;
    }
    return at;
}

/** The small gold capitals over a group of things, with a rule under them that fades to the right. */
export function drawKicker(ui, text, x, y, w) {
    ui.drawText(text.toUpperCase(), x, y, STAGE_FONT.kicker, C.textHighlight, 'left', 'alphabetic', undefined, 3);
    ui.drawRule(x, y + 14, w, C.borderHighlight, 'left');
}

/** The box of the nth word of a column of them, to click on. */
export function wordBox(index, y, rowH = 78, w = COLUMN.w + 40) {
    return { x: COLUMN.x - 24, y: y + index * rowH, w, h: rowH };
}

/**
 * A column of choices as words hanging from a hairline. Nothing is boxed: the one the cursor is on slides out, turns to gold and gets a small
 * brass diamond on the line. The open one (`selected`) keeps its diamond, and the ones that are not open are dimmer.
 * @param {{ id: string, text: string, disabled?: boolean, selected?: boolean }[]} items
 * @param {object} glow  how lit each word is (0 to 1), kept by the caller between frames
 */
export function drawStageWords(ui, items, focusId, glow, { y, rowH = 78, font = STAGE_FONT.word, w = COLUMN.w + 40 } = {}) {
    const ctx = ui.ctx, x = COLUMN.x, h = items.length * rowH;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const dt = Math.min(0.1, (now - (glow.at || now)) / 1000);
    glow.at = now;
    const picking = items.some(i => i.selected);

    const line = ctx.createLinearGradient(0, y - 40, 0, y + h + 40);
    line.addColorStop(0, 'rgba(194, 161, 79, 0)');
    line.addColorStop(0.5, 'rgba(194, 161, 79, 0.45)');
    line.addColorStop(1, 'rgba(194, 161, 79, 0)');
    ctx.fillStyle = line;
    ctx.fillRect(x, y - 40, 1.5, h + 80);

    items.forEach((item, index) => {
        const top = y + index * rowH, cy = top + rowH / 2;
        const flags = ui.flags(item.id, focusId, { disabled: !!item.disabled });
        // 0 at rest, 1 with the cursor on it: eased, so moving down the menu flows
        const was = glow[item.id] || 0;
        const k = glow[item.id] = was + ((focusId === item.id ? 1 : 0) - was) * Math.min(1, dt * 14);
        const mark = Math.max(k, item.selected ? 0.9 : 0);

        ctx.save();
        if (k > 0.01) {
            const wash = ctx.createLinearGradient(x, 0, x + w - 24, 0);
            wash.addColorStop(0, `rgba(201, 166, 79, ${0.20 * k})`);
            wash.addColorStop(1, 'rgba(201, 166, 79, 0)');
            ctx.fillStyle = wash;
            ctx.fillRect(x, top + 6, w - 24, rowH - 12);
        }
        if (mark > 0.01) {
            ctx.fillStyle = C.states.highlightText;
            ctx.shadowColor = C.states.highlightGlow;
            ctx.shadowBlur = 14;
            ctx.globalAlpha *= mark;
            ctx.translate(x + 0.75, cy);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-6, -6, 12, 12);
        }
        ctx.restore();

        ctx.save();
        ctx.globalAlpha *= item.disabled ? 0.42 : picking && !item.selected && k < 0.5 ? 0.6 : 1;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 2;
        ui.drawText(item.text, x + 38 + 14 * k, cy + 2, font, item.disabled ? C.textMain : ui.stateTextColor(flags, C.textMain), 'left', 'middle', undefined, 1);
        ctx.restore();
    });
}

/** A card on the glass: a save, a player, a choice. Dark, with a hairline edge, and the shared look for the cursor and the open one. */
export function drawStageCard(ui, box, flags = {}, faint = false) {
    const ctx = ui.ctx;
    ctx.save();
    ui.panelPath(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    ctx.fillStyle = faint ? 'rgba(255, 246, 225, 0.012)' : 'rgba(255, 246, 225, 0.035)';
    ctx.fill();
    ctx.strokeStyle = faint ? 'rgba(226, 218, 200, 0.06)' : 'rgba(226, 218, 200, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ui.drawStateBox(box.x, box.y, box.w, box.h, flags, { inset: true });
}

/** A coloured dot and a word beside it: signed in, connected, ready. */
export function drawDotText(ui, text, x, y, color, font = STAGE_FONT.small, textColor = color) {
    const ctx = ui.ctx;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 5, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ui.drawText(text, x + 24, y + 1, font, textColor, 'left', 'middle');
}

/** The brass diamond that marks a line, a choice or whose turn it is. */
export function drawDiamond(ctx, x, y, r, alpha = 1, color = C.states.highlightText) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = C.states.highlightGlow;
    ctx.shadowBlur = 14;
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
}

/**
 * The dark glass across the foot of an encounter or a battle, for words to lie on: from y down `h`, under a gold hairline with the diamond in the middle.
 * `rise`: how far above the line it starts to darken the ground.
 */
export function drawGlassBand(ui, y, h, w = 1920, { rise = 0 } = {}) {
    const ctx = ui.ctx, at = (py) => Math.max(0, Math.min(1, (py + rise) / (h + rise)));
    const glass = ctx.createLinearGradient(0, y - rise, 0, y + h);
    glass.addColorStop(0, `rgba(8, 10, 14, ${rise ? 0 : 0.62})`);
    glass.addColorStop(at(0), 'rgba(8, 10, 14, 0.62)');
    glass.addColorStop(at(60), 'rgba(8, 10, 14, 0.74)');
    glass.addColorStop(1, 'rgba(6, 7, 10, 0.88)');
    ctx.fillStyle = glass;
    ctx.fillRect(0, y - rise, w, h + rise);
    ui.drawRule(64, y, w - 128, C.textHighlight);
    drawDiamond(ctx, w / 2, y + 1, 6, 0.9);
}

/** ENEMY SLAIN / PARTY SLAIN, across the whole screen: how a battle ends, and an encounter that nobody walked away from. */
export function drawCinematicBanner(ui, text, color, alpha, { CANVAS_WIDTH: W, CANVAS_HEIGHT: H }) {
    if (alpha <= 0.01) return;
    const ctx = ui.ctx, h = 240, y = (H - h) / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(3, 4, 7, 0.45)';
    ctx.fillRect(0, 0, W, H);
    const glass = ctx.createLinearGradient(0, 0, W, 0);
    glass.addColorStop(0, 'rgba(8, 10, 14, 0)');
    glass.addColorStop(0.25, 'rgba(8, 10, 14, 0.86)');
    glass.addColorStop(0.75, 'rgba(8, 10, 14, 0.86)');
    glass.addColorStop(1, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = glass;
    ctx.fillRect(0, y, W, h);
    for (const ly of [y, y + h]) {
        ui.drawRule(W * 0.14, ly, W * 0.72, color);
        drawDiamond(ctx, W / 2, ly + 1, 6, 0.9, color);
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ui.drawText(text, W / 2 + 9, H / 2 + 6, UITheme.fonts.title, color, 'center', 'middle', undefined, 18);
    ctx.restore();
}
