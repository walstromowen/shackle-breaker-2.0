/* A QUEST'S MARKER (shared/world/questMarkers.js), the same golden diamond everywhere: on the world map, on the minimap's rim and on the overworld. */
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

/** A place that is only known roughly (a quest target's `radius`): a ring of ground round (x, y), `r` pixels across to its edge, in a faint gold */
export function drawQuestRing(ctx, x, y, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 213, 106, 0.2)'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = DARK; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
    ctx.restore();
}

/** Words in the marker's gold on a dark edge, broken onto more lines where they are long. (x, y): the first line's middle, further lines going down (`way` 1) or, over
    a diamond, up (-1: y is then the last line's); 0: all of them about y. Returns how many lines there are. */
const WIDE = 330, LINE = 24;
export function drawQuestWords(ctx, text, x, y, font, align = 'center', color = GOLD, way = 1) {
    ctx.save();
    ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = DARK;
    const all = ctx.measureText(text).width, n = Math.ceil(all / WIDE), room = n > 1 ? all / n + 40 : Infinity, lines = [''];   // (lines about as long as each other)
    for (const w of String(text).split(' ')) {
        const at = lines.length - 1, more = lines[at] ? lines[at] + ' ' + w : w;
        if (lines[at] && ctx.measureText(more).width > room) lines.push(w); else lines[at] = more;
    }
    const top = y - (way < 0 ? lines.length - 1 : way ? 0 : (lines.length - 1) / 2) * LINE;
    lines.forEach((l, i) => ctx.strokeText(l, x, top + i * LINE));
    ctx.fillStyle = color;
    lines.forEach((l, i) => ctx.fillText(l, x, top + i * LINE));
    ctx.restore();
    return lines.length;
}
