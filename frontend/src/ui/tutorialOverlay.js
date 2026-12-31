import { TIPS } from './tutorialData.js';
import { UITheme } from './UITheme.js';
import { CanvasUI } from './canvasUI.js';
import { drawInterfaceIcon } from './statIcons.js';
import { STAGE_FONT, drawKicker, drawDiamond } from './titleStage.js';

const STORAGE_KEY = 'shackle-breaker:tips';
// How the card arrives and leaves. The screen is seen first, then the card eases in; closing it eases out before the screen takes over.
const SHOW_DELAY_SECONDS = 0.45;    // after the screen is fully visible (any scene transition finished)
const FADE_IN_SECONDS = 0.6;
const FADE_OUT_SECONDS = 0.35;
const IGNORE_INPUT_SECONDS = 0.8;   // counted from the start of the fade-in: a key still held from the last screen (or a double click) must not skip a card unread
const RISE_PIXELS = 36;             // the card drifts up this far as it fades in (and back down as it fades out)
const CARD_GLASS = 'rgba(8, 10, 14, 0.94)';
const NAME_FONT = '600 60px "Cormorant Garamond", Georgia, serif';
const PLAIN_TOKENS = new Set(['-', '/', 'or']);   // drawn as text between key caps, not as a key cap

/**
 * Which tip cards the player has already seen. Kept in the browser (localStorage), like the audio settings, so a card is shown once
 * per browser rather than once per save. Where storage is unavailable (private window, blocked site data) it still works for the
 * rest of the session, it just forgets on reload.
 */
export class TipStore {
    constructor(storage) {
        this.storage = storage === undefined ? TipStore.defaultStorage() : storage;
        this.seen = new Set();
        try {
            const raw = this.storage ? this.storage.getItem(STORAGE_KEY) : null;
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) list.forEach(id => { if (typeof id === 'string') this.seen.add(id); });
        } catch (e) { /* unreadable: start with none seen */ }
    }

    static defaultStorage() {
        try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    hasSeen(id) { return this.seen.has(id); }

    markSeen(id) {
        this.seen.add(id);
        this._save();
    }

    /** Forget every card, so each one shows again the next time its screen opens. */
    reset() {
        this.seen.clear();
        this._save();
    }

    _save() {
        try { if (this.storage) this.storage.setItem(STORAGE_KEY, JSON.stringify([...this.seen])); } catch (e) { /* kept in memory only */ }
    }
}

/** The one store the game uses; Settings > Replay Tips resets it. */
export const tipStore = new TipStore();

/** Easing: quick start, soft landing (arrivals), and the reverse (departures). */
const easeOut = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const easeIn = (t) => Math.pow(Math.max(0, Math.min(1, t)), 2);

// ============================================================
// THE CARD'S CONTENT: shared by the pop-up card and the Controls pages in Settings
// ============================================================

/** The sizes the pop-up card uses. Settings passes smaller ones to fit a page. */
export const TIP_DEFAULTS = Object.freeze({
    width: 640,             // one column: the controls, or the notes
    font: 27,               // the text
    lineH: 35,
    rowGap: 20,
    capH: 42,               // the key caps
    capFont: 23,
    notes: 'beside',        // the notes: in a column of their own to the right ('beside'), or under the controls ('below')
    columnGap: 88
});
const KICKER_H = 54;        // the small gold capitals over a group, and the air under them

/** Works out where everything goes, so the caller can size a panel around it before drawing. Returns { height, width, ... } for drawTip. */
export function measureTip(ui, tip, options = {}) {
    const o = { ...TIP_DEFAULTS, ...options };
    // the key column is as wide as the widest row of caps (plus a gutter): the text sits close to its keys, not across the card
    o.keyColW = Math.round(Math.max(0, ...tip.rows.map(r => keysWidth(ui.ctx, r.keys, o))) + 28);
    const font = UITheme.font(o.font), head = UITheme.font(o.font, { bold: true });
    const rows = tip.rows.map(row => {
        const lines = ui.getWrappedLines(row.text, o.width - o.keyColW, font);
        return { row, lines, h: Math.max(o.capH, lines.length * o.lineH) };
    });
    const notes = (tip.notes || []).map(note => {
        const lines = ui.getWrappedLines(note.text, o.width - 34, font);
        return { note, lines, h: (lines.length + 1) * o.lineH };
    });
    const sum = (list, gap) => list.reduce((n, r) => n + r.h, 0) + gap * Math.max(0, list.length - 1);
    const rowsH = KICKER_H + sum(rows, o.rowGap), notesH = notes.length ? KICKER_H + sum(notes, o.rowGap) : 0, beside = o.notes === 'beside';
    return { tip, o, rows, notes, font, head, rowsH, notesH,
        width: beside && notes.length ? o.width * 2 + o.columnGap : o.width,
        height: beside ? Math.max(rowsH, notesH) : rowsH + (notesH ? o.rowGap + 16 + notesH : 0) };
}

/** Draws a measured tip with its top-left corner at (x, y): the controls, and the notes beside or under them. */
export function drawTip(ctx, ui, m, x, y) {
    const { o } = m, C = UITheme.colors, base = Math.round(o.lineH * 0.76);
    drawKicker(ui, 'Controls', x, y + 18, o.width);
    let cy = y + KICKER_H;
    for (const { row, lines, h } of m.rows) {
        drawKeys(ctx, ui, row.keys, x, cy, o);
        const top = cy + Math.max(0, Math.round((o.capH - lines.length * o.lineH) / 2));   // (one line: level with its keys)
        lines.forEach((line, i) => ui.drawText(line, x + o.keyColW, top + base + i * o.lineH, m.font, C.textMain, 'left'));
        cy += h + o.rowGap;
    }
    if (!m.notes.length) return;
    const beside = o.notes === 'beside', nx = beside ? x + o.width + o.columnGap : x;
    let ny = beside ? y : y + m.rowsH + o.rowGap + 16;
    drawKicker(ui, 'Good to know', nx, ny + 18, o.width);
    ny += KICKER_H;
    for (const { note, lines, h } of m.notes) {
        drawDiamond(ctx, nx + 9, ny + Math.round(o.lineH * 0.52), 6, 0.9);
        ui.drawText(note.title, nx + 34, ny + base, m.head, C.textHighlight, 'left');
        lines.forEach((line, i) => ui.drawText(line, nx + 34, ny + base + (i + 1) * o.lineH, m.font, C.textMain, 'left'));
        ny += h + o.rowGap;
    }
}

const CAP_GAP = 8;
const capWidth = (ctx, key, o) => { const tw = ctx.measureText(key).width; return PLAIN_TOKENS.has(key) ? tw + 6 : Math.max(o.capH, tw + Math.round(o.capH * 0.36) * 2); };

/** How wide a row of key caps is drawn (the same arithmetic as drawKeys). */
function keysWidth(ctx, keys, o) {
    ctx.save();
    ctx.font = UITheme.font(o.capFont, { bold: true });
    const w = keys.reduce((sum, key) => sum + capWidth(ctx, key, o) + CAP_GAP, -CAP_GAP);
    ctx.restore();
    return Math.max(0, w);
}

/** One row's keys as small rounded caps (the HUD's, ui/hudGlass.js), left to right from (x, y), the cap tops at y. */
function drawKeys(ctx, ui, keys, x, y, o) {
    const h = o.capH, font = UITheme.font(o.capFont, { bold: true });
    let cx = x;
    for (const key of keys) {
        ctx.save();
        ctx.font = font;
        const w = capWidth(ctx, key, o), plain = PLAIN_TOKENS.has(key);
        if (!plain) {
            ctx.beginPath();
            ctx.roundRect(cx + 0.5, y + 0.5, w - 1, h - 1, 7);
            ctx.fillStyle = 'rgba(226, 218, 200, 0.06)';
            ctx.fill();
            ctx.lineWidth = 1;
            ctx.strokeStyle = 'rgba(226, 218, 200, 0.38)';
            ctx.stroke();
        }
        ctx.restore();
        ui.drawText(key === '-' ? '\u2013' : key, cx + w / 2, y + Math.round(h * 0.5 + o.capFont * 0.35), font, plain ? UITheme.colors.textMuted : UITheme.colors.textMain, 'center');
        cx += w + CAP_GAP;
    }
}

/**
 * The card that explains a screen's controls the first time it opens. It waits for the screen to be fully visible, eases in, and
 * while it is up the screen underneath is paused: SceneManager hands it every key and click, and any of them (after a short delay)
 * eases it out again.
 *
 *   phase:  null -> 'wait' -> 'in' -> 'open' -> 'out' -> null
 *   active    a card is pending or showing (any phase)
 *   blocking  the card is on screen ('in', 'open', 'out'): the screen underneath is paused and the input is the card's
 */
export class TutorialOverlay {
    constructor(store = tipStore) {
        this.store = store;
        this.sceneId = null;
        this.phase = null;
        this.age = 0;       // seconds since the fade-in began
        this.phaseTime = 0; // seconds in the current phase
    }

    get active() { return this.sceneId !== null; }

    get blocking() { return this.phase === 'in' || this.phase === 'open' || this.phase === 'out'; }

    get canDismiss() { return (this.phase === 'in' || this.phase === 'open') && this.age >= IGNORE_INPUT_SECONDS; }

    /** 0 (not there) to 1 (fully in), eased: how much of the card is showing. */
    get visibility() {
        if (this.phase === 'in') return easeOut(this.phaseTime / FADE_IN_SECONDS);
        if (this.phase === 'open') return 1;
        if (this.phase === 'out') return 1 - easeIn(this.phaseTime / FADE_OUT_SECONDS);
        return 0;
    }

    _enter(phase) { this.phase = phase; this.phaseTime = 0; }

    /** Queues the card for a screen unless there is none or it was seen already. Returns true when it was queued. */
    show(sceneId) {
        if (!TIPS[sceneId] || this.store.hasSeen(sceneId)) return false;
        this.sceneId = sceneId;
        this.age = 0;
        this._enter('wait');
        return true;
    }

    /** Starts closing the card and remembers it as seen. Returns false when there is nothing to close (or it is already closing). */
    dismiss() {
        if (!this.active || this.phase === 'out') return false;
        this.store.markSeen(this.sceneId);
        if (this.phase === 'wait') { this.cancel(); return true; }
        this._enter('out');
        return true;
    }

    /** Closes the card at once without remembering it (the scene changed before it was read). */
    cancel() {
        this.sceneId = null;
        this.phase = null;
        this.age = 0;
        this.phaseTime = 0;
    }

    /** @param {number} dt  @param {{ sceneBusy?: boolean }} [opts]  sceneBusy: a scene transition is still running, so the card keeps waiting */
    update(dt, { sceneBusy = false } = {}) {
        if (!this.active) return;
        if (this.phase === 'wait') {
            if (!sceneBusy) this.phaseTime += dt;
            if (this.phaseTime >= SHOW_DELAY_SECONDS) { this._enter('in'); this.age = 0; }
            return;
        }
        this.phaseTime += dt;
        if (this.phase === 'in' || this.phase === 'open') {
            this.age += dt;
            if (this.phase === 'in' && this.phaseTime >= FADE_IN_SECONDS) this._enter('open');
        } else if (this.phase === 'out' && this.phaseTime >= FADE_OUT_SECONDS) {
            this.cancel();
        }
    }

    /** `loader`: for the screen's own icon beside its name. */
    render(ctx, loader = null) {
        if (!this.blocking) return;
        const tip = TIPS[this.sceneId];
        const ui = new CanvasUI(ctx);
        const C = UITheme.colors, W = ctx.canvas.width, H = ctx.canvas.height, v = this.visibility;

        const pad = 72, headH = 168, footH = 92;
        const m = measureTip(ui, tip);
        const w = m.width + pad * 2, h = headH + m.height + footH;
        const x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);

        ctx.save();
        ctx.fillStyle = `rgba(4, 5, 8, ${(0.7 * v).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);

        // the card drifts up into place as it fades in
        ctx.globalAlpha = v;
        ctx.translate(0, Math.round((1 - v) * RISE_PIXELS));
        ui.drawPanel(x, y, w, h, CARD_GLASS);

        // the screen's name, with its icon in the game's menu, and a line of the road under it
        const icon = tip.icon && loader, tx = x + pad + (icon ? 60 : 0);
        if (icon) drawInterfaceIcon(ctx, loader, tip.icon, x + pad, y + 46, 40);
        ui.drawText(tip.title, tx, y + 82, NAME_FONT, C.textMain, 'left');
        ui.drawText(tip.intro, x + pad, y + 126, UITheme.font(26, { italic: true }), C.textMuted, 'left', 'alphabetic', w - pad * 2);
        drawTip(ctx, ui, m, x + pad, y + headH);

        // the foot: where to find the card again, and, once a key press would actually count, how to go on
        const fy = y + h - 36;
        ui.drawText('Kept under Settings, Controls', x + pad, fy, STAGE_FONT.small, C.textMuted, 'left');
        const ready = this.canDismiss ? Math.min(1, (this.age - IGNORE_INPUT_SECONDS) / 0.4) : 0;
        if (ready > 0) {
            ctx.globalAlpha = v * ready;
            ui.drawText('Press any key to go on', x + w - pad, fy, STAGE_FONT.small, C.textHighlight, 'right');
        }
        ctx.restore();
    }
}
