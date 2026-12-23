// ui/headLabel.js: the label over a character's head on the map: another player's name, what they or a patrol are busy with, and the "!" of a
// patrol that has seen the player. One plate for all of them, with a point at the head it belongs to; its edge and icon say what kind it is.
import { UITheme } from './UITheme.js';

export const HEAD_STATUS = {
    battle: { text: 'In battle', color: '#d2574a' },   // crossed blades
    busy:   { text: 'Busy',      color: '#c9a64f' },   // three dots
    alert:  { text: '',          color: '#e2412f' }    // a large "!"
};

/* The words for a status, with whom when it is said of a patrol: "In battle", "In battle with Ana" */
export function headStatusText(status, name = null) {
    const s = HEAD_STATUS[status];
    return s ? (name ? `${s.text} with ${name}` : s.text) : '';
}

const FONT = '600 20px "Barlow", system-ui, sans-serif';
const ALERT_FONT = '700 40px "Barlow", system-ui, sans-serif';
const ROW = 28, PAD = 11, ICON = 16, ICON_GAP = 8, POINT = 7;

function drawIcon(ctx, status, x, cy, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    if (status === 'battle') {
        const h = ICON / 2;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, cy - h); ctx.lineTo(x + ICON, cy + h);
        ctx.moveTo(x + ICON, cy - h); ctx.lineTo(x, cy + h);
        // the two guards
        ctx.moveTo(x + 1, cy + h - 6); ctx.lineTo(x + 6, cy + h - 1);
        ctx.moveTo(x + ICON - 1, cy + h - 6); ctx.lineTo(x + ICON - 6, cy + h - 1);
        ctx.stroke();
    } else {
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 2 + i * 6, cy + 1, 2.2, 0, Math.PI * 2); ctx.fill(); }
    }
}

/* label: { name, status: 'battle' | 'busy' | 'alert', text }. A name has a row of its own, the status one under it; `text` replaces the status's own
   words. (cx, topY) is the top of the head. Returns the plate. */
export function drawHeadLabel(ctx, label, cx, topY) {
    const status = HEAD_STATUS[label.status] ? label.status : null;
    const color = status ? HEAD_STATUS[status].color : UITheme.colors.textHighlight;
    const alert = status === 'alert';
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const rows = [];
    if (label.name) rows.push({ text: label.name, color: UITheme.colors.textHighlight });
    if (status && !alert) rows.push({ text: label.text || headStatusText(status), color: UITheme.colors.textMain, icon: true });
    ctx.font = FONT;
    for (const r of rows) r.w = ctx.measureText(r.text).width + (r.icon ? ICON + ICON_GAP : 0);
    const w = alert ? 36 : Math.round(Math.max(0, ...rows.map(r => r.w)) + PAD * 2);
    const h = alert ? 48 : rows.length * ROW + 4;
    const x = Math.round(cx - w / 2), y = Math.round(topY - 4 - POINT - h), mid = Math.round(cx);

    ctx.beginPath();   // the plate and its point, in one outline
    ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h);
    ctx.lineTo(mid + POINT, y + h); ctx.lineTo(mid, y + h + POINT); ctx.lineTo(mid - POINT, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 11, 14, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();

    if (alert) {
        ctx.font = ALERT_FONT;
        ctx.textAlign = 'center';
        ctx.fillStyle = color;
        ctx.fillText('!', mid, y + h / 2 + 2);
    }
    rows.forEach((r, i) => {
        const cy = y + 2 + ROW * i + ROW / 2;
        let tx = Math.round(cx - r.w / 2);
        if (r.icon) { drawIcon(ctx, status, tx, cy, color); tx += ICON + ICON_GAP; }
        ctx.fillStyle = r.color;
        ctx.fillText(r.text, tx, cy + 1);
    });
    ctx.restore();
    return { x, y, w, h };
}
