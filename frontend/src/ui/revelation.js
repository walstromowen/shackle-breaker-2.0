// ui/revelation.js: an Insight is not handed over, it is revealed. Whenever one comes to the player (INSIGHT_GAINED, InventorySystem.addItem) the world
// goes dark, a sky that is not ours opens with the element in it, something whispers, and one truth nobody was meant to know is told (shared/abilities/forbiddenTruths.js).
// And when one is let in (INSIGHT_LEARNED, AbilitySystem) what calls is heard: its element's incantation, under it the next line of the true story (THE_TRUTH:
// always in the same order, whichever Insight it is), and last what it taught.
// SceneManager owns it as it does the tip cards: while `blocking`, the screen underneath waits and the input is the revelation's.
import { events } from '../../../shared/core/eventBus.js';
import { ItemDefinitions } from '../../../shared/items/itemDefinitions.js';
import { truthOf, incantationOf } from '../../../shared/abilities/forbiddenTruths.js';
import { UITheme } from './UITheme.js';

export const REVELATION = {
    DARK: 0.6,        // seconds: the world goes dark
    OPEN: 0.5,        // the sky begins to open
    OPENING: 1.1,     // how long it takes
    WORDS: 1.7,       // the truth begins
    WORD: 0.13,       // from one word of it to the next
    CHANT: 1.0,       // ... of an incantation: as slow as it is spoken
    AFTER: 0.9,       // from the end of the calling to the truth under it
    NAME: 0.7,        // after the last word: what it is called
    STAYS: 5,         // after the name: it goes by itself
    OUT: 0.7,
    LEAST: 0.9        // no press counts before this (it was meant for what came before)
};
/** Where one may be shown: not over a fight (it waits for the end of it), nor before the game has begun */
const SCENES = new Set(['overworld', 'encounter', 'shop', 'journal', 'workshop', 'character_summary', 'party', 'trade']);
const COLORS = { fire: '255, 122, 40', water: '70, 160, 215', earth: '140, 176, 84', lightning: '255, 214, 64', ice: '140, 226, 250', wind: '176, 226, 214', arcane: '174, 84, 255', light: '255, 226, 160', dark: '176, 160, 200' };
const SIZE = 64, SCALE = 6, MID_Y = 400, STARS = 190;

const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/* a fixed "random" number for the n-th glyph's part k */
const roll = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/* A letter of no alphabet: a few strokes between the points of a small grid */
function glyph(ctx, n, x, y, s) {
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
        ctx.moveTo(x + (Math.floor(roll(n, k * 4) * 3) - 1) * s, y + (Math.floor(roll(n, k * 4 + 1) * 3) - 1) * s);
        ctx.lineTo(x + (Math.floor(roll(n, k * 4 + 2) * 3) - 1) * s, y + (Math.floor(roll(n, k * 4 + 3) * 3) - 1) * s);
    }
    ctx.stroke();
}

export class Revelation {
    constructor() {
        this.queue = [];
        this.now = null;   // { item, element, words, pace, title, note, t, out }
        events.on('INSIGHT_GAINED', ({ itemId }) => this.add(itemId));
        events.on('INSIGHT_LEARNED', (learned) => this.add(learned.itemId, learned));
    }

    get blocking() { return !!this.now; }
    get canDismiss() { return !!this.now && this.now.t >= REVELATION.LEAST; }

    /** An Insight came: it is shown as soon as the screen is free (several of a kind at once: once). */
    add(itemId, learned = null) {
        if (!ItemDefinitions[itemId]?.insight) return;
        if (learned || !this.queue.some((q) => q.itemId === itemId && !q.learned)) this.queue.push({ itemId, learned });
    }

    clear() { this.queue = []; this.now = null; }

    /** When the sky, the words and the name are all there */
    _told() { return this._truthAt() + (this.now.truth.length * REVELATION.WORD) + REVELATION.NAME; }
    /** When the line of the true story begins (at the end of the words, when there is none) */
    _truthAt() { return REVELATION.WORDS + this.now.words.length * this.now.pace + (this.now.truth.length ? REVELATION.AFTER : 0); }

    update(dt, { scene, busy = false } = {}) {
        if (!this.now) {
            if (!this.queue.length || busy || !SCENES.has(scene)) return;
            const { itemId, learned } = this.queue.shift(), item = ItemDefinitions[itemId], element = item.insight.element;
            this.now = {
                item, element, t: 0, out: null,
                words: (learned ? incantationOf(element) : truthOf(element)).split(' '), pace: learned ? REVELATION.CHANT : REVELATION.WORD,
                truth: learned && learned.truth ? learned.truth.split(' ') : [],
                title: learned ? `${item.name}, rank ${learned.rank}` : item.name,
                note: !learned ? null : learned.spells.length ? `${learned.name} learns ${learned.spells.join(' and ')}` : `${learned.name}'s understanding deepens`
            };
            if (learned) events.emit('PLAY_SFX', { id: `incantation_${element}`, volume: 1 });
            else {
                events.emit('PLAY_SFX', { id: `whisper${1 + Math.floor(Math.random() * 6)}`, volume: 0.9 });
                events.emit('PLAY_SFX', { id: 'heartbeat', volume: 0.5 });
            }
            return;
        }
        const n = this.now;
        n.t += dt;
        if (n.out === null && n.t >= this._told() + REVELATION.STAYS) n.out = n.t;
        if (n.out !== null && n.t - n.out >= REVELATION.OUT) this.now = null;
    }

    /** A press: first the rest of it is told at once, then it goes. */
    press() {
        const n = this.now;
        if (!n || n.out !== null || !this.canDismiss) return;
        if (n.t < this._told()) n.t = this._told(); else n.out = n.t;
    }

    render(ctx, loader) {
        const n = this.now;
        if (!n) return;
        const W = ctx.canvas.width, H = ctx.canvas.height, cx = W / 2, rgb = COLORS[n.element] || COLORS.dark;
        const away = n.out === null ? 1 : 1 - ease((n.t - n.out) / REVELATION.OUT), open = ease((n.t - REVELATION.OPEN) / REVELATION.OPENING) * away;
        ctx.save();
        ctx.globalAlpha = ease(n.t / REVELATION.DARK) * away;
        ctx.fillStyle = 'rgba(3, 2, 7, 0.96)';
        ctx.fillRect(0, 0, W, H);

        // a sky that is not ours: shadowy clouds, and stars that drift outward as if one were falling into it
        const all = ctx.globalAlpha;
        for (const [x, y, r, c, a] of [[-330, 60, 620, '58, 32, 104', 0.5], [380, -90, 680, '30, 36, 96', 0.45], [40, 190, 760, '44, 20, 74', 0.4]]) {
            const sway = Math.sin(n.t * 0.3 + x) * 24, gx = cx + x + sway, gy = MID_Y + y, cloud = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
            cloud.addColorStop(0, `rgba(${c}, ${a * open})`);
            cloud.addColorStop(1, `rgba(${c}, 0)`);
            ctx.fillStyle = cloud;
            ctx.fillRect(0, 0, W, H);
        }
        for (let i = 0; i < STARS; i++) {
            const far = (roll(i, 60) + n.t * (0.012 + roll(i, 61) * 0.02)) % 1, a = roll(i, 62) * Math.PI * 2, d = 120 + far * 1050 * (0.35 + 0.65 * open);
            const s = roll(i, 63) < 0.12 ? 4 : 2;
            ctx.globalAlpha = all * open * Math.min(1, far * 4) * (0.35 + 0.5 * roll(i, 64) + 0.15 * Math.sin(n.t * 2.3 + i));
            ctx.fillStyle = roll(i, 65) < 0.3 ? `rgb(${rgb})` : 'rgb(214, 210, 240)';
            ctx.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(MID_Y + Math.sin(a) * d * 0.72), s, s);
        }
        ctx.globalAlpha = all;

        // its light, breathing
        const breath = 1 + Math.sin(n.t * 1.7) * 0.06, glow = ctx.createRadialGradient(cx, MID_Y, 20, cx, MID_Y, 560 * breath);
        glow.addColorStop(0, `rgba(${rgb}, ${0.34 * open})`);
        glow.addColorStop(0.4, `rgba(${rgb}, ${0.1 * open})`);
        glow.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        // letters of no alphabet, turning slowly about it, and some of them falling in
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgb(${rgb})`;
        for (let i = 0; i < 46; i++) {
            const ring = i < 30, a = (ring ? i / 30 : roll(i, 50)) * Math.PI * 2 + n.t * (ring ? 0.06 : -0.12);
            const fall = ring ? 0 : (roll(i, 51) + n.t * 0.11) % 1, r = ring ? 288 : 620 - fall * 430;
            ctx.globalAlpha = all * open * (ring ? 0.3 + 0.2 * Math.sin(n.t * 1.3 + i * 2.1) : 0.5 * Math.sin(fall * Math.PI));
            const gy = MID_Y + Math.sin(a) * r * (ring ? 1 : 0.8);
            if (gy < 705) glyph(ctx, i + 1, cx + Math.cos(a) * r, gy, ring ? 7 : 5);   // (not over the words)
        }
        ctx.globalAlpha = all;

        // the element, coming out of the dark (drifting a little: nothing holds it up)
        const sheet = loader.get(n.item.iconSheet);
        if (sheet && open > 0) {
            const w = SIZE * SCALE, y = Math.round(MID_Y - w / 2 + Math.sin(n.t * 1.1) * 8 + (1 - open) * 40);
            ctx.globalAlpha = all * open;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(sheet, n.item.icon.col * SIZE, n.item.icon.row * SIZE, SIZE, SIZE, Math.round(cx - w / 2), y, w, w);
            ctx.imageSmoothingEnabled = true;
            ctx.globalAlpha = all;
        }

        if (n.truth.length) {   // the calling above, smaller; what it says below
            this._words(ctx, n.words, cx, 742, W - 260, all, { at: REVELATION.WORDS, pace: n.pace, size: 34, color: `rgb(${rgb})` });
            this._words(ctx, n.truth, cx, 822, W - 260, all, { at: this._truthAt(), pace: REVELATION.WORD, size: 50, color: UITheme.colors.textMain });
        } else this._words(ctx, n.words, cx, 770, W - 260, all, { at: REVELATION.WORDS, pace: n.pace, size: 50, color: UITheme.colors.textMain });
        const told = this._told(), named = ease((n.t - told + REVELATION.NAME) / REVELATION.NAME);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.globalAlpha = all * named;
        ctx.font = UITheme.fonts.sectionHeading;
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.fillText(n.title, cx, n.note ? 900 : 930);
        if (n.note) {
            ctx.font = UITheme.fonts.small;
            ctx.fillStyle = UITheme.colors.textMain;
            ctx.fillText(n.note, cx, 944);
        }
        ctx.globalAlpha = all * ease((n.t - told - 0.5) / 0.6) * (0.55 + 0.25 * Math.sin(n.t * 2.8));
        ctx.font = UITheme.fonts.cardItalic;
        ctx.fillStyle = UITheme.colors.textMuted;
        ctx.fillText('Click or press Space to continue', cx, 1010);
        ctx.restore();
    }

    /* Words told one by one from the time `at`, on as many lines as they need, about (cx, y) */
    _words(ctx, words, cx, y, max, all, { at, pace, size, color }) {
        ctx.font = `italic 500 ${size}px "Cormorant Garamond", Georgia, serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const space = ctx.measureText(' ').width, lines = [[]];
        let w = 0;
        words.forEach((word, i) => {
            const ww = ctx.measureText(word).width;
            if (w && w + space + ww > max) { lines.push([]); w = 0; }
            lines[lines.length - 1].push({ word, i, x: w ? w + space : 0 });
            w = (w ? w + space : 0) + ww;
            lines[lines.length - 1].w = w;
        });
        ctx.fillStyle = color;
        lines.forEach((line, l) => line.forEach(({ word, i, x }) => {
            ctx.globalAlpha = all * ease((this.now.t - at - i * pace) / Math.max(0.5, pace));
            ctx.fillText(word, cx - line.w / 2 + x, y + (l - (lines.length - 1) / 2) * size * 1.2);
        }));
    }
}
