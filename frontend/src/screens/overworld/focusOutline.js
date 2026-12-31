// frontend/src/screens/overworld/focusOutline.js: what the player can use lights up along its own edge: a line of brass, one art pixel wide, drawn round the
// picture itself, with a gleam that runs across it as on polished metal. MapRenderer notes what it drew and where (obj._drawn).
const SOLID = 170;                      // (of 255) fainter than this is a shadow on the ground, not the thing
const BRASS = '194, 161, 79', GLEAM = '255, 240, 196';
const RUN = 2600, WIDE = 0.2;           // ms from one gleam to the next; how much of the picture it covers

const edges = new WeakMap();            // image -> Map(the frame -> its edge, or null where the pixels cannot be read)

/** The cells round the outside of a picture (`solid(x, y)`, w x h): Uint8Array of (w + 2) x (h + 2), 1 on the edge. Holes in it are left alone. */
export function outerEdge(solid, w, h) {
    const W = w + 2, H = h + 2, out = new Uint8Array(W * H), seen = new Uint8Array(W * H), todo = [0];
    const at = (x, y) => x > 0 && y > 0 && x <= w && y <= h && solid(x - 1, y - 1);
    seen[0] = 1;
    while (todo.length) {
        const i = todo.pop(), x = i % W, y = (i / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            if (at(nx, ny)) { out[i] = 1; continue; }
            const n = ny * W + nx; if (!seen[n]) { seen[n] = 1; todo.push(n); }
        }
    }
    return out;
}

function edgeOf({ image, sx, sy, fw, fh, frames = 1 }) {
    let per = edges.get(image); if (!per) edges.set(image, per = new Map());
    const key = `${sx},${sy},${fw},${fh},${frames}`;
    if (per.has(key)) return per.get(key);
    let edge = null;
    try {
        const cv = document.createElement('canvas'); cv.width = fw; cv.height = fh;
        const g = cv.getContext('2d', { willReadFrequently: true }), on = new Uint8Array(fw * fh);
        for (let f = 0; f < frames; f++) {                      // (a thing that moves, a fire: round every frame of it, so the line keeps still)
            g.clearRect(0, 0, fw, fh); g.drawImage(image, sx + f * fw, sy, fw, fh, 0, 0, fw, fh);
            const px = g.getImageData(0, 0, fw, fh).data;
            for (let i = 0; i < on.length; i++) if (px[i * 4 + 3] >= SOLID) on[i] = 1;
        }
        const line = outerEdge((x, y) => on[y * fw + x], fw, fh);
        edge = document.createElement('canvas'); edge.width = fw + 2; edge.height = fh + 2;
        const e = edge.getContext('2d'); e.fillStyle = '#fff';
        line.forEach((v, i) => { if (v) e.fillRect(i % (fw + 2), (i / (fw + 2)) | 0, 1, 1); });
    } catch (err) { edge = null; }
    per.set(key, edge);
    return edge;
}

let sheet = null;
/** `d`: { image, sx, sy, fw, fh, frames, x, y, kx, ky }: the frame, where it is on the screen, and screen px to one of its own. False when it cannot be done. */
export function drawFocusOutline(ctx, d, now = performance.now()) {
    const edge = d && d.image && edgeOf(d); if (!edge) return false;
    const w = edge.width, h = edge.height;
    sheet = sheet || document.createElement('canvas');
    if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    const g = sheet.getContext('2d');
    g.globalCompositeOperation = 'copy'; g.drawImage(edge, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const at = ((now % RUN) / RUN) * (1 + 4 * WIDE) - 2 * WIDE, stop = (p) => Math.max(0, Math.min(1, p)), light = g.createLinearGradient(0, h, w, 0);
    light.addColorStop(0, `rgba(${BRASS}, 0.85)`);
    light.addColorStop(stop(at - WIDE), `rgba(${BRASS}, 0.85)`);
    light.addColorStop(stop(at), `rgba(${at > 0 && at < 1 ? GLEAM : BRASS}, ${at > 0 && at < 1 ? 1 : 0.85})`);
    light.addColorStop(stop(at + WIDE), `rgba(${BRASS}, 0.85)`);
    light.addColorStop(1, `rgba(${BRASS}, 0.85)`);
    g.fillStyle = light; g.fillRect(0, 0, w, h);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.shadowColor = `rgba(${BRASS}, 0.9)`; ctx.shadowBlur = 12;
    ctx.drawImage(sheet, Math.round(d.x - d.kx), Math.round(d.y - d.ky), Math.round(w * d.kx), Math.round(h * d.ky));
    ctx.restore();
    return true;
}
