/**
 * Pictures drawn straight onto a scene, with no box behind them: most are cut out all round, but some are scenes or close-ups that run out of
 * their cell (shackled hands, tracks in the snow) and end in a hard straight line. Those sides, and only those, fade out; a whole scene that
 * fills its cell fades to an oval instead, so that no box shows. The fade is a pixel dither, like the rest of the art, not a blur.
 */
const NEAR = 2;       // a picture reaching this close to its cell's edge may be cut off there (feet that only stand near it are not)
const CUT = 24;       // ... and is, when this many of 128 pixels lie along that side
const FADE = 10;      // how far in the fade reaches (art pixels, of 128)
const FULL = 0.75;    // a cell this full, cut on three sides or more, is a whole scene

/** Which sides of an n x n cell are cut off straight, and whether it is a whole scene: { top, right, bottom, left, scene }. alphaAt(x, y) is 0..255. */
export function cutSides(alphaAt, n) {
    const near = Math.max(1, Math.round(NEAR * n / 128)), need = CUT * n / 128;
    const cut = (at) => {
        for (let d = 0; d < near; d++) {
            let c = 0;
            for (let i = 0; i < n; i++) if (at(d, i) > 128) c++;
            if (c >= need) return true;
        }
        return false;
    };
    const s = {
        top: cut((d, i) => alphaAt(i, d)), right: cut((d, i) => alphaAt(n - 1 - d, i)),
        bottom: cut((d, i) => alphaAt(i, n - 1 - d)), left: cut((d, i) => alphaAt(d, i)), scene: false,
    };
    if (s.top + s.right + s.bottom + s.left >= 3) {
        let c = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (alphaAt(x, y) > 128) c++;
        s.scene = c > FULL * n * n;
    }
    return s;
}

/** How much of the pixel at (x, y) is left (0..1) once the cut sides fade. */
export function fadeAt(sides, x, y, n) {
    const reach = FADE * n / 128, ease = (d) => { const t = Math.min(1, Math.max(0, d / reach)); return t * t * (3 - 2 * t); };
    if (sides.scene) {
        const c = (n - 1) / 2, r = Math.hypot((x - c) / c, (y - c) / c);
        return ease((1 - r) / 0.34 * reach);
    }
    return (sides.left ? ease(x) : 1) * (sides.right ? ease(n - 1 - x) : 1) * (sides.top ? ease(y) : 1) * (sides.bottom ? ease(n - 1 - y) : 1);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Whether the pixel at (x, y) is kept where a share `f` (0..1) of them is. */
export const kept = (f, x, y) => f > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const _soft = new WeakMap();   // image -> Map("sx,sy,n" -> canvas, or null: nothing to fade)

/** The cell (sx, sy, n x n) of img with its cut sides faded, as a canvas; null when it has none (draw the sheet itself). Worked out once per cell. */
export function softCell(img, sx, sy, n) {
    let cells = _soft.get(img);
    if (!cells) _soft.set(img, cells = new Map());
    const key = `${sx},${sy},${n}`;
    if (cells.has(key)) return cells.get(key);
    let out = null;
    try {
        const c = document.createElement('canvas'); c.width = c.height = n;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, sx, sy, n, n, 0, 0, n, n);
        const px = g.getImageData(0, 0, n, n), d = px.data, sides = cutSides((x, y) => d[(y * n + x) * 4 + 3], n);
        if (sides.top || sides.right || sides.bottom || sides.left) {
            for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!kept(fadeAt(sides, x, y, n), x, y)) d[(y * n + x) * 4 + 3] = 0;
            g.putImageData(px, 0, 0);
            out = c;
        }
    } catch (e) { out = null; }   // (an image that cannot be read is drawn as it is)
    cells.set(key, out);
    return out;
}

const _box = new WeakMap();   // image -> Map("sx,sy,n" -> its figure's place)

/** Where the figure in the cell (sx, sy, n x n) of img is: { top, foot, headX }, its first row, the row under its last, and the middle of its top 24 rows.
    Worked out once per cell. */
export function figureBox(img, sx, sy, n) {
    let cells = _box.get(img);
    if (!cells) _box.set(img, cells = new Map());
    const key = `${sx},${sy},${n}`;
    if (cells.has(key)) return cells.get(key);
    const box = { top: 0, foot: n, headX: n / 2 };
    try {
        const c = document.createElement('canvas'); c.width = c.height = n;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, sx, sy, n, n, 0, 0, n, n);
        const d = g.getImageData(0, 0, n, n).data;
        Object.assign(box, boxOf((x, y) => d[(y * n + x) * 4 + 3], n));
    } catch (e) { /* (an image that cannot be read: the whole cell) */ }
    cells.set(key, box);
    return box;
}

export function boxOf(alphaAt, n) {
    let top = -1, foot = n, count = 0, sum = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (alphaAt(x, y) <= 128) continue;
        if (top < 0) top = y;
        foot = y + 1;
        if (y < top + 24) { sum += x; count++; }
    }
    return top < 0 ? {} : { top, foot, headX: Math.round(sum / count) };
}
