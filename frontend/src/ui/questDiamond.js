/* THE MAIN QUEST'S MARKER (shared/world/questMarkers.js), the same golden diamond everywhere: on the world map, on the minimap's rim and on the overworld. */
const GOLD = '#ffd56a', DARK = 'rgba(12, 10, 6, 0.9)';

/** A diamond with its middle at (x, y), `r` from there to its corners; `angle` (radians, 0 = right): with a point beside it that shows the way. */
export function drawQuestDiamond(ctx, x, y, r, angle = null) {
    ctx.save();
    ctx.lineJoin = 'miter';
    if (angle != null) {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(angle);
        ctx.beginPath(); ctx.moveTo(r * 2.1, 0); ctx.lineTo(r * 1.25, -r * 0.62); ctx.lineTo(r * 1.25, r * 0.62); ctx.closePath();
        ctx.lineWidth = Math.max(2, r * 0.3); ctx.strokeStyle = DARK; ctx.stroke();
        ctx.fillStyle = GOLD; ctx.fill();
        ctx.restore();
    }
    const path = (k) => { ctx.beginPath(); ctx.moveTo(x, y - r * k); ctx.lineTo(x + r * k, y); ctx.lineTo(x, y + r * k); ctx.lineTo(x - r * k, y); ctx.closePath(); };
    path(1); ctx.lineWidth = Math.max(3, r * 0.4); ctx.strokeStyle = DARK; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.fill();
    path(0.62); ctx.fillStyle = '#3a2c12'; ctx.fill();
    path(0.34); ctx.fillStyle = '#fff3cf'; ctx.fill();
    ctx.restore();
}

/** Words in the marker's gold on a dark edge. */
export function drawQuestWords(ctx, text, x, y, font, align = 'center', color = GOLD) {
    ctx.save();
    ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = DARK; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    ctx.restore();
}
