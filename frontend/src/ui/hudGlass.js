import { UITheme } from './UITheme.js';

/* The pieces of what lies over the living world (the overworld's HUD, the world map): dark glass that fades away instead of a box round it, held by gold
 * hairlines, and the key that does a thing drawn as a key. The battle and the encounter screens are held the same way (titleStage.js). */

const DARK = (a) => `rgba(8, 10, 14, ${a})`;
/** What stands on the glass, or on the bare world: a soft shadow so that it reads over anything. */
export const HUD_FONT = {
    name: '600 34px "Cormorant Garamond", Georgia, serif',
    text: '400 24px "Barlow", system-ui, sans-serif',
    strong: '500 26px "Barlow", system-ui, sans-serif',
    small: '400 22px "Barlow", system-ui, sans-serif',
    caps: '600 19px "Barlow", system-ui, sans-serif',
    key: '500 19px "Barlow", system-ui, sans-serif'
};

/** Glass that is darkest at one side ('left', 'right', or 'middle' for both ways out from the centre) and gone at the other; a hairline along its top and,
 *  fainter, its bottom, fading with it. */
export function drawSideGlass(ui, x, y, w, h, side = 'right', strength = 0.8) {
    const ctx = ui.ctx, g = ctx.createLinearGradient(side === 'right' ? x + w : x, 0, side === 'right' ? x : x + w, 0), gold = ctx.createLinearGradient(side === 'right' ? x + w : x, 0, side === 'right' ? x : x + w, 0);
    const line = UITheme.colors.borderHighlight, mid = side === 'middle';
    for (const [at, k] of mid ? [[0, 0], [0.25, 0.9], [0.5, 1], [0.75, 0.9], [1, 0]] : [[0, 1], [0.55, 0.86], [0.8, 0.45], [1, 0]]) {
        g.addColorStop(at, DARK(strength * k));
        gold.addColorStop(at, ui.withAlpha(line, 0.55 * k * k));
    }
    ctx.save();
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = gold; ctx.fillRect(x, y, w, 1.5);
    ctx.globalAlpha *= 0.4; ctx.fillRect(x, y + h - 1, w, 1);
    ctx.restore();
}

/** How wide the key's cap is. */
export function keyCapWidth(ctx, key) {
    ctx.save(); ctx.font = HUD_FONT.key;
    const w = Math.max(30, Math.ceil(ctx.measureText(key).width) + 20);
    ctx.restore();
    return w;
}

/** A key's cap: a thin rounded outline with the key's name in it, its middle at (cx, cy). */
export function drawKeyCap(ui, key, cx, cy, { lit = false } = {}) {
    const ctx = ui.ctx, w = keyCapWidth(ctx, key), h = 30, x = Math.round(cx - w / 2) + 0.5, y = Math.round(cy - h / 2) + 0.5;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w - 1, h - 1, 5);
    ctx.fillStyle = DARK(0.72); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = lit ? UITheme.colors.states.highlightBorder : 'rgba(226, 218, 200, 0.34)'; ctx.stroke();
    ctx.restore();
    ui.drawText(key, cx, cy + 7, HUD_FONT.key, lit ? UITheme.colors.states.highlightText : UITheme.colors.textMain, 'center');
    return w;
}

/** Words over the bare world, on a soft shadow. Same arguments as CanvasUI.drawText. */
export function drawHudText(ui, ...args) {
    const ctx = ui.ctx;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
    ui.drawText(...args);
    ctx.restore();
}

/** A small diamond beside a line: an outline, or full once `done`. */
export function drawBullet(ctx, x, y, done) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.lineWidth = 1.5; ctx.strokeStyle = ctx.fillStyle = UITheme.colors.borderHighlight;
    if (done) ctx.fillRect(-4.5, -4.5, 9, 9); else ctx.strokeRect(-3.5, -3.5, 7, 7);
    ctx.restore();
}
