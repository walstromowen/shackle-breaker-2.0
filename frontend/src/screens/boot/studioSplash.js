/*
 * screens/boot/studioSplash.js: the studio's screen, once per launch between the login and the title (screens/boot/bootController.js).
 *
 * Out of the dark the old monkey sits with his eyes shut; a gong is struck, he opens them, and the studio's name comes up under him; then it all
 * goes dark again. The game goes on downloading behind it. Any key or click ends it.
 */
import { UITheme } from '../../ui/UITheme.js';

export const STUDIO = { name: 'MONKEY MASTER', sub: 'GAMES', picture: 'studio_logo', gong: 'studioGong' };

/** Seconds: he is there, the gong (and his eyes), the name in full, it begins to go, it is gone. */
export const STUDIO_TIMES = { IN: 0.9, GONG: 1.2, NAME: 2.1, OUT: 4.0, END: 4.8 };

const CELL = 128, SCALE = 4;                    // the picture: two cells, his eyes shut and open
const EYES = [[55, 57], [74, 57]];              // where they are in it
const NAME_FONT = '600 84px "Cormorant Garamond", Georgia, serif';
const SUB_FONT = '500 32px "Barlow", system-ui, sans-serif';

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };

/** What shows at `t` seconds, each from 0 to 1: { alpha (everything), figure, eyes (open), name, ring (how far the gong's ring has gone), glow }. */
export function studioFrame(t) {
    const T = STUDIO_TIMES, since = t - T.GONG;
    return {
        alpha: 1 - ease((t - T.OUT) / (T.END - T.OUT)),
        figure: ease(t / T.IN),
        eyes: clamp(since / 0.14),
        name: ease((since - 0.15) / (T.NAME - T.GONG - 0.15)),
        ring: clamp(since / 1.6),
        glow: since < 0 ? 0 : clamp(since / 0.1) * (0.4 + 0.6 * Math.exp(-since * 1.6)),
    };
}

/* Words with air between the letters, centred on x (ctx.letterSpacing is not in every browser) */
function drawSpaced(ctx, text, x, y, gap) {
    const widths = [...text].map((c) => ctx.measureText(c).width);
    let at = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
    const left = at;
    ctx.textAlign = 'left';
    [...text].forEach((c, i) => { ctx.fillText(c, at, y); at += widths[i] + gap; });
    return { left, right: at - gap };
}

export function drawStudioSplash(ctx, { W, H, t, picture }) {
    const f = studioFrame(t), C = UITheme.colors, size = CELL * SCALE;
    const x = Math.round((W - size) / 2), y = Math.round(H * 0.12), cx = W / 2, cy = y + size * 0.5;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, W, H);

    // the light behind him
    const warm = ctx.createRadialGradient(cx, cy, 40, cx, cy, 620);
    warm.addColorStop(0, 'rgba(201,140,60,0.34)');
    warm.addColorStop(0.5, 'rgba(150,80,40,0.10)');
    warm.addColorStop(1, 'rgba(120,60,30,0)');
    ctx.globalAlpha = f.alpha * Math.max(f.figure * 0.3, f.glow);
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, H);

    // the gong's ring going out
    if (f.ring > 0 && f.ring < 1) {
        const out = 1 - (1 - f.ring) ** 3;
        ctx.globalAlpha = f.alpha * (1 - f.ring) ** 1.5 * 0.6;
        ctx.strokeStyle = C.textHighlight;
        ctx.lineWidth = 1 + 4 * (1 - f.ring);
        ctx.beginPath();
        ctx.arc(cx, cy, 200 + out * 700, 0, Math.PI * 2);
        ctx.stroke();
    }

    if (picture) {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = f.alpha * f.figure;
        ctx.drawImage(picture, 0, 0, CELL, CELL, x, y, size, size);
        if (f.eyes > 0) {
            ctx.globalAlpha = f.alpha * f.figure * f.eyes;
            ctx.drawImage(picture, CELL, 0, CELL, CELL, x, y, size, size);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = f.alpha * f.glow * 0.8;
            for (const [ex, ey] of EYES) {
                const px = x + (ex + 0.5) * SCALE, py = y + (ey + 0.5) * SCALE, g = ctx.createRadialGradient(px, py, 0, px, py, 44);
                g.addColorStop(0, 'rgba(255,190,80,0.75)');
                g.addColorStop(1, 'rgba(255,150,40,0)');
                ctx.fillStyle = g;
                ctx.fillRect(px - 44, py - 44, 88, 88);
            }
            ctx.globalCompositeOperation = 'source-over';
        }
    }

    // the name
    if (f.name > 0) {
        const ny = y + size + 118;
        ctx.globalAlpha = f.alpha * f.name;
        ctx.textBaseline = 'middle';
        ctx.font = NAME_FONT;
        ctx.fillStyle = C.textMain;
        const line = drawSpaced(ctx, STUDIO.name, cx, ny, 8 + 6 * f.name);
        ctx.font = SUB_FONT;
        ctx.fillStyle = C.textHighlight;
        const sub = drawSpaced(ctx, STUDIO.sub, cx, ny + 76, 16);
        const reach = (sub.left - 28 - line.left) * f.name;
        ctx.globalAlpha = f.alpha * f.name * 0.6;
        ctx.fillRect(sub.left - 28 - reach, ny + 74, reach, 2);
        ctx.fillRect(sub.right + 28, ny + 74, reach, 2);
    }
    ctx.restore();
}
