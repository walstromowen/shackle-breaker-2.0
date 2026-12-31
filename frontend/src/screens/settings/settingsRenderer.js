import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { TIPS } from '../../ui/tutorialData.js';
import { measureTip, drawTip } from '../../ui/tutorialOverlay.js';
import { GLASS, STAGE_FONT, drawTitleStage, drawStageHeading, drawStageWords, drawStageCard, drawKicker, drawDotText } from '../../ui/titleStage.js';

const C = UITheme.colors;
const F = UITheme.fonts;

const MODE_LABELS = { auto: 'Auto', full: 'Full', light: 'Light' };
const MODE_HINTS = {
    auto: 'Light graphics only when the browser is drawing without the graphics card.',
    full: 'Every effect: shadows, smoke and embers.',
    light: 'No shadows or smoke and fewer embers, for slower computers.',
};

const TAB_TITLES = { sound: 'Volume', display: 'Graphics', controls: 'Controls' };
const TAB_SUBS = {
    sound: 'How loud each part of the world is.',
    display: 'How much is drawn, and what draws it.',
    controls: 'The keys and clicks of every screen.',
};

const HINTS = {
    master:  'Everything at once',
    music:   'The background score',
    sfx:     'Battle cries, blows and clicks',
    ambient: 'Wind, rain and nature',
    voice:   'The spoken lines of the story'
};

export class SettingsRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
        this.glow = {};   // how lit each word on the left is (ui/titleStage.js)
    }

    render(ctx, state) {
        const ui = new CanvasUI(ctx);
        // The screen is drawn in 1920 x 1080 units whatever the pixel density, so these are not canvas.width
        const w = this.config?.CANVAS_WIDTH || 1920, h = this.config?.CANVAS_HEIGHT || 1080;
        const L = state.layout;
        const focus = state.focusId;

        // From the title, the title's painting; in a game (the menu's System tab), the smoke every other menu screen has
        if (state.from === 'game') ui.clearScreen(w, h);
        else drawTitleStage(ctx, ui, this.loader, { width: w, height: h, dim: 0.45 });

        drawStageHeading(ui, 'Settings', TAB_SUBS[state.tab]);
        drawStageWords(ui, state.tabs.map(t => ({ id: t.id, text: t.label, selected: state.tab === t.tab })), focus, this.glow, { y: L.tabsY, rowH: L.tabH });

        ui.drawPanel(L.panelX, L.panelY, L.panelW, L.panelH, GLASS);
        const x = L.panelX + L.pad, innerW = L.panelW - L.pad * 2;
        drawKicker(ui, TAB_TITLES[state.tab], x, L.panelY + 60, innerW);

        if (state.tab === 'sound') {
            for (const row of state.channels) this._renderSlider(ui, state, row, focus);
        } else if (state.tab === 'display') {
            this._renderDisplay(ui, state, focus, x, innerW);
        } else {
            this._renderControls(ctx, ui, state, focus);
        }

        for (const b of state.buttons) {
            ui.drawButton(b.x, b.y, b.w, b.h, b.label, ui.flags(b.id, focus), { font: F.medium });
        }
    }

    /** Controls: the screens down the panel's left side, the open one's control card (the same rows as its first-visit tip) beside them. */
    _renderControls(ctx, ui, state, focus) {
        const L = state.layout;
        for (const p of state.pages) {
            const flags = ui.flags(p.id, focus, { selected: p.index === state.page });
            ui.drawStateBox(p.x, p.y, p.w, p.h, flags, { inset: true });
            ui.drawText(TIPS[p.sceneId].label, p.x + 20, p.y + p.h / 2 + 1, STAGE_FONT.text, ui.stateTextColor(flags, C.textMuted), 'left', 'middle', p.w - 32);
        }

        const tip = TIPS[state.pageSceneId];
        const x = L.panelX + L.cardX;
        const w = L.cardW;
        ui.drawRect(x - 38, L.cardY, 1, L.panelY + L.panelH - 36 - L.cardY, 'rgba(226, 218, 200, 0.10)', true);
        ui.drawText(tip.title, x, L.cardY + 40, STAGE_FONT.title, C.textMain, 'left', 'alphabetic', w);

        // the card at a size that fits the panel, its notes under the controls (the intro line is left to the first-visit card)
        const key = `${state.pageSceneId}:${w}`;
        if (!this._tipLayouts) this._tipLayouts = new Map();
        let m = this._tipLayouts.get(key);
        if (!m) {
            const room = L.panelY + L.panelH - 36 - (L.cardY + 84);
            for (const [font, lineH, rowGap, capH] of [[25, 32, 16, 40], [24, 30, 12, 36], [23, 28, 10, 34], [22, 27, 7, 32], [21, 26, 4, 30]]) {   // a page with much on it closes up until it fits
                m = measureTip(ui, tip, { width: w, font, lineH, rowGap, capH, capFont: Math.round(capH * 0.55), notes: 'below' });
                if (m.height <= room) break;
            }
            this._tipLayouts.set(key, m);
        }
        drawTip(ctx, ui, m, x, L.cardY + 84);
    }

    /** Display: Graphics (Auto / Full / Light) as three cards saying what each does, and whether the browser is drawing with the graphics card. */
    _renderDisplay(ui, state, focus, x, innerW) {
        const L = state.layout;
        const g = state.graphics;
        for (const m of state.modes) {
            const on = g.mode === m.mode, flags = ui.flags(m.id, focus, { selected: on });
            drawStageCard(ui, m, flags);
            ui.drawText(MODE_LABELS[m.mode], m.x + 28, m.y + 52, STAGE_FONT.card, ui.stateTextColor(flags, C.textMain));
            if (on) drawDotText(ui, 'On', m.x + m.w - 78, m.y + 40, C.textHighlight);
            ui.getWrappedLines(MODE_HINTS[m.mode], m.w - 52, STAGE_FONT.small).forEach((line, i) => ui.drawText(line, m.x + 28, m.y + 90 + i * 28, STAGE_FONT.small, C.textMuted));
        }

        drawKicker(ui, 'Full screen', x, state.screens[0].y - 32, innerW);
        for (const s of state.screens) {
            const on = state.fullscreen.kept === s.kept, flags = ui.flags(s.id, focus, { selected: on });
            drawStageCard(ui, s, flags);
            ui.drawText(s.kept ? 'Locked' : 'Free', s.x + 28, s.y + 52, STAGE_FONT.card, ui.stateTextColor(flags, C.textMain));
            if (on) drawDotText(ui, 'On', s.x + s.w - 78, s.y + 40, C.textHighlight);
            const hint = !s.kept ? 'Escape leaves full screen, and it stays left.'
                : state.fullscreen.holdsEscape ? 'Escape only goes back in the game. To leave, hold it for two seconds; the next click fills the screen again.'
                    : 'This browser always lets Escape leave. The next click or key fills the screen again.';
            ui.getWrappedLines(hint, s.w - 52, STAGE_FONT.small).forEach((line, i) => ui.drawText(line, s.x + 28, s.y + 90 + i * 28, STAGE_FONT.small, C.textMuted));
        }

        let y = state.screens[0].y + state.screens[0].h + 70;
        drawKicker(ui, 'This computer', x, y, innerW);
        const onCard = g.info && g.info.known && !g.info.software;
        const status = !g.info || !g.info.known ? 'Could not tell whether the graphics card is in use'
            : onCard ? 'Your graphics card is in use' : 'Your browser is drawing without the graphics card';
        y += 56;
        drawDotText(ui, status, x, y, onCard ? C.success : (g.info && g.info.known ? C.failure : C.textMuted), STAGE_FONT.row, C.textMain);
        const lines = [['Drawing with', g.info ? g.info.renderer : 'unknown'], ['Light graphics', g.light ? 'On now' : 'Off now']];
        y += 54;
        for (const [label, value] of lines) {
            ui.drawText(label, x, y, STAGE_FONT.text, C.textMuted);
            ui.drawText(value, x + 220, y, STAGE_FONT.text, C.textMain, 'left', 'alphabetic', innerW - 220);
            y += 44;
        }
        if (g.info && g.info.software) {
            y += 20;
            const help = 'Turning on hardware acceleration in your browser and updating the graphics driver usually fixes this.';
            ui.getWrappedLines(help, innerW, STAGE_FONT.text).forEach((line, i) => ui.drawText(line, x, y + i * 36, STAGE_FONT.text, C.textHighlight));
        }
    }

    /** A volume: its name and what it covers, a thin line filled as far as it is turned up, a round handle, and the number. */
    _renderSlider(ui, state, row, focus) {
        const L = state.layout, ctx = ui.ctx;
        const t = row.track;
        const lit = focus === row.id;
        const flags = ui.flags(row.id, focus);
        const labelX = L.panelX + L.pad;
        const midY = t.y + t.h / 2;

        // a soft highlight behind the whole row when it is the one in focus
        if (lit) ui.drawStateBox(L.panelX + 24, t.y - 12, L.panelW - 48, t.h + 24, flags, { inset: true });

        ui.drawText(row.label, labelX, midY - 4, STAGE_FONT.row, ui.stateTextColor(flags, C.textMain));
        ui.drawText(HINTS[row.channel] || '', labelX, midY + 26, STAGE_FONT.small, C.textMuted, 'left', 'alphabetic', t.x - labelX - 40);

        const fillW = Math.round(t.w * row.value), gold = lit ? C.states.highlightText : C.borderHighlight;
        ctx.save();
        ctx.fillStyle = 'rgba(226, 218, 200, 0.16)';
        ctx.beginPath(); ctx.roundRect(t.x, midY - 3, t.w, 6, 3); ctx.fill();
        if (fillW > 0) {
            const g = ctx.createLinearGradient(t.x, 0, t.x + fillW, 0);
            g.addColorStop(0, 'rgba(194, 161, 79, 0.45)');
            g.addColorStop(1, gold);
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(t.x, midY - 3, fillW, 6, 3); ctx.fill();
        }
        if (lit) { ctx.shadowColor = C.states.highlightGlow; ctx.shadowBlur = 16; }
        ctx.fillStyle = '#12151b';
        ctx.strokeStyle = lit ? gold : C.textMain;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(t.x + fillW, midY, lit ? 13 : 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();

        ui.drawText(`${Math.round(row.value * 100)}%`, L.panelX + L.panelW - L.pad, midY + 1, STAGE_FONT.row, ui.stateTextColor(flags, C.textMain), 'right', 'middle');
    }
}
