/*
 * screens/boot/studioSplash.js: the studio's screen, once per launch between the login and the title (screens/boot/bootController.js).
 *
 * The monkey sits cross-legged in the dark, meditating, a shape under a straw hat; a gong is struck, its light comes up behind him, and he stands out against it, black, with
 * only a thin line of it along his edge; the studio's name comes up under him, and with it the title's music, which goes on into the title; then it all goes
 * dark again. The game goes on downloading behind it. Any key or click ends it.
 */
import { UITheme } from '../../ui/UITheme.js';

export const STUDIO = { name: 'MONKEY MASTER', sub: 'GAMES', picture: 'studio_logo', gong: 'studioGong', music: 'shackle_breaker_theme_1' };

/** Seconds: he is there, the gong (and the light behind him), the name begins to show (and the music starts), the name in full, it begins to go, it is gone. */
export const STUDIO_TIMES = { IN: 0.9, GONG: 1.2, WORDS: 1.35, NAME: 2.1, OUT: 4.0, END: 4.8 };

export const CELL = 1024;
const SIZE = 512;                  // the picture: two cells, his shape in the dark and against the light, smooth-edged (tools/art/studioLogo.py), and how big he is shown
const NAME_FONT = '600 84px "Cormorant Garamond", Georgia, serif';
const SUB_FONT = '500 32px "Barlow", system-ui, sans-serif';

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };

/** What shows at `t` seconds, each from 0 to 1: { alpha (everything), figure, lit (the light on his edge), name, ring (how far the gong's ring has gone), glow }. */
export function studioFrame(t) {
    const T = STUDIO_TIMES, since = t - T.GONG;
    return {
        alpha: 1 - ease((t - T.OUT) / (T.END - T.OUT)),
        figure: ease(t / T.IN),
        lit: ease(since / 0.22),
        name: ease((t - T.WORDS) / (T.NAME - T.WORDS)),
        ring: clamp(since / 1.6),
        glow: since < 0 ? 0 : clamp(since / 0.1) * (0.55 + 0.45 * Math.exp(-since * 1.6)),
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
    const f = studioFrame(t), C = UITheme.colors, size = SIZE;
    const x = Math.round((W - size) / 2), y = Math.round(H * 0.12), cx = W / 2, cy = y + size * 0.5;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, W, H);

    // the light behind him
    const warm = ctx.createRadialGradient(cx, cy, 40, cx, cy, 620);
    warm.addColorStop(0, 'rgba(236,170,84,0.95)');
    warm.addColorStop(0.22, 'rgba(212,132,58,0.72)');
    warm.addColorStop(0.5, 'rgba(150,76,38,0.26)');
    warm.addColorStop(1, 'rgba(120,60,30,0)');
    ctx.globalAlpha = f.alpha * Math.max(f.figure * 0.12, f.glow);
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
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.globalAlpha = f.alpha * f.figure;
        ctx.drawImage(picture, 0, 0, CELL, CELL, x, y, size, size);
        if (f.lit > 0) {
            ctx.globalAlpha = f.alpha * f.figure * f.lit;
            ctx.drawImage(picture, CELL, 0, CELL, CELL, x, y, size, size);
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
