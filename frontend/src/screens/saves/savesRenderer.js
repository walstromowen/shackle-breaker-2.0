import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { GLASS, STAGE_FONT, drawTitleStage, drawStageHeading, drawStageWords, drawStageCard, drawKicker } from '../../ui/titleStage.js';
import { AUTOSAVE_SLOT, BACKUP_SLOT } from '../../engine/saveManager.js';

const C = UITheme.colors;
const F = UITheme.fonts;

const when = (iso) => {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

/** What a row is called: the player's name for it, or "Autosave" / "Previous Autosave". */
export function titleOfEntry(entry) {
    const s = (entry && entry.summary) || {};
    if (s.saveName) return s.saveName;
    if (entry.slot === AUTOSAVE_SLOT) return 'Autosave';
    if (entry.slot === BACKUP_SLOT) return 'Previous Autosave';
    return s.name ? `${s.name}'s save` : 'Saved game';
}

/** One line about the game inside: "Shackle Breaker  \u00b7  Level 3  \u00b7  Day 4  \u00b7  Party of 2". */
function describe(summary) {
    const s = summary || {};
    const parts = [];
    if (s.name) parts.push(s.name);
    if (s.level != null) parts.push(`Level ${s.level}`);
    if (s.day != null) parts.push(`Day ${s.day}`);
    if (s.partySize != null) parts.push(s.partySize === 1 ? 'Alone' : `Party of ${s.partySize}`);
    return parts.join('  \u00b7  ');
}

export class SavesRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
        this.glow = {};   // how lit Save Game / Load Game are (ui/titleStage.js)
    }

    render(ctx, state) {
        const ui = new CanvasUI(ctx);
        // The screen is drawn in 1920 x 1080 units whatever the pixel density, so these are not canvas.width
        const w = this.config?.CANVAS_WIDTH || 1920, h = this.config?.CANVAS_HEIGHT || 1080;
        const L = state.layout;
        const focus = state.focusId;

        // Background: from the title, the title's painting; in a game (the menu's System tab) the smoke every other menu screen has
        if (state.mode === 'title') {
            drawTitleStage(ctx, ui, this.loader, { width: w, height: h, dim: 0.45 });
            drawStageHeading(ui, 'Load Game');
        } else {
            ui.clearScreen(w, h);
            drawStageWords(ui, [
                { id: 'tab_save', text: 'Save Game', selected: state.tab === 'save', disabled: !state.canSaveNow },
                { id: 'tab_load', text: 'Load Game', selected: state.tab === 'load' }
            ], focus, this.glow, { y: L.tabY, rowH: L.tabH });
            if (!state.canSaveNow) ui.drawText('You can\'t save right now.', L.colX + 38, L.tabY + L.tabH * 2 + 28, STAGE_FONT.small, C.textMuted);
        }

        ui.drawPanel(L.panelX, L.panelY, L.panelW, L.panelH, GLASS);
        this._renderList(ui, state, focus);
        this._renderFooter(ui, state, focus);
        this._renderDetails(ui, state, focus);
    }

    // ------------------------------------------------------------------------------------------------------------------
    _box(state, id) { return state.hitboxes.find(b => b.id === id); }

    _renderList(ui, state, focus) {
        const L = state.layout;
        const x = L.panelX + L.pad, listW = L.panelW - L.pad * 2;
        drawKicker(ui, state.tab === 'save' ? 'Where to save' : 'Your saves', x, L.panelY + 56, listW);
        if (!state.loading) ui.drawText(`${state.manualCount} of ${state.maxManual} slots used`, x + listW, L.panelY + 56, STAGE_FONT.small, C.textMuted, 'right');

        ui.startClip(x - 6, L.listY - 4, listW + 12, L.listH + 8);
        const empty = state.loading ? 'Loading saves...' : state.rows.length ? '' : state.tab === 'load' ? 'No saved games yet' : 'Nothing to save over yet';
        if (empty) ui.drawText(empty, x, L.listY + 40, STAGE_FONT.row, C.textMuted);

        for (const row of state.rows) {
            const box = this._box(state, row.id);
            if (!box) continue;

            const flags = ui.flags(row.id, focus, { selected: row.id === state.selectedId });
            drawStageCard(ui, box, flags);
            const titleColor = ui.stateTextColor(flags, C.textMain), tx = box.x + 28, right = box.x + box.w - 28;

            if (row.type === 'new') {
                ui.drawText('+', tx, box.y + box.h / 2 + 1, STAGE_FONT.title, ui.stateTextColor(flags, C.textHighlight), 'left', 'middle');
                ui.drawText('New Save', tx + 44, box.y + box.h / 2 + 1, STAGE_FONT.card, ui.stateTextColor(flags, C.textHighlight), 'left', 'middle');
                continue;
            }

            const entry = row.entry;
            ui.drawText(titleOfEntry(entry), tx, box.y + 46, STAGE_FONT.card, titleColor, 'left', 'alphabetic', box.w - 330);
            ui.drawText(describe(entry.summary), tx, box.y + 78, STAGE_FONT.small, C.textMuted, 'left', 'alphabetic', box.w - 330);
            ui.drawText(when(entry.savedAt), right, box.y + 44, STAGE_FONT.small, C.textMuted, 'right');
            const tag = row.type === 'auto' ? 'Auto' : row.type === 'previous' ? 'Backup' : '';
            if (tag) ui.drawText(tag.toUpperCase(), right, box.y + 77, '600 18px "Barlow", system-ui, sans-serif', C.textHighlight, 'right', 'alphabetic', undefined, 2);
        }

        ui.endClip();

        // scrollbar (the same maths as the hitbox the controller registers)
        if (state.totalH > L.listH) {
            const maxScroll = state.totalH - L.listH;
            const dragging = focus === 'SCROLL_THUMB_SAVES';
            ui.drawScrollbar(L.panelX + L.panelW - 24 - 14, L.listY, 14, L.listH, state.scrollOffset, maxScroll, L.listH, { highlighted: dragging });
        }
    }

    _renderFooter(ui, state, focus) {
        const back = this._box(state, 'btn_back');
        if (back) ui.drawButton(back.x, back.y, back.w, back.h, 'Back', ui.flags('btn_back', focus), { font: F.medium });
        const settings = this._box(state, 'btn_settings');
        if (settings) ui.drawButton(settings.x, settings.y, settings.w, settings.h, 'Settings', ui.flags('btn_settings', focus, { disabled: state.busy }), { font: F.medium });
        const quit = this._box(state, 'btn_quit_title');
        if (quit) ui.drawButton(quit.x, quit.y, quit.w, quit.h, 'Quit to Title', ui.flags('btn_quit_title', focus, { disabled: state.busy }), { font: F.medium });
    }

    /** The left column: the save under the cursor, what is in it, and what can be done with it. */
    _renderDetails(ui, state, focus) {
        const L = state.layout;
        const x = L.colX, w = L.colW, right = x + w;
        const shown = state.shown;
        let y = L.detailY;
        const paragraph = (text, at) => ui.getWrappedLines(text, w, STAGE_FONT.text).forEach((line, i) => ui.drawText(line, x, at + i * 36, STAGE_FONT.text, C.textMuted));

        if (!shown) {
            if (!state.loading) paragraph(state.tab === 'load' ? (state.rows.length ? 'Pick a save to load.' : 'Your journey is saved as you play. Start a new game, and it will be here.') : 'Pick New Save, or a save to write over.', y);
        } else if (shown.type === 'new') {
            ui.drawText('New Save', x, y, STAGE_FONT.title, C.textMain);
            ui.drawRule(x, y + 22, w, C.borderHighlight, 'left');
            paragraph('Give this moment a name, then save. You can keep as many as the list allows, and loading one never touches the others.', y + 68);
        } else {
            const entry = shown.entry;
            const s = entry.summary || {};
            ui.drawText(titleOfEntry(entry), x, y, STAGE_FONT.title, C.textMain, 'left', 'alphabetic', w);
            ui.drawRule(x, y + 22, w, C.borderHighlight, 'left');

            const lines = [
                ['Leader', s.name || '-'],
                ['Level', s.level ?? '-'],
                ['Party', s.partySize ?? '-'],
                ['Day', s.day ?? '-'],
                ['Difficulty', cap(s.difficulty) || '-'],
                ['Saved', when(entry.savedAt) || '-']
            ];
            let ly = y + 70;
            for (const [label, value] of lines) {
                ui.drawText(label, x, ly, STAGE_FONT.text, C.textMuted);
                ui.drawText(String(value), right, ly, STAGE_FONT.text, C.textMain, 'right', 'alphabetic', w - 150);
                ly += 44;
            }

            const note = shown.type === 'auto' ? 'Saved for you as you play.'
                : shown.type === 'previous' ? 'What the autosave held before you last started a new game or loaded another save.'
                : '';
            if (note && !state.notice) paragraph(note, ly + 16);
        }

        // the name box (New Save)
        const nb = state.nameBox;
        if (nb) {
            ui.drawText('Save name', nb.x, nb.y - 14, STAGE_FONT.small, C.textMuted);
            ui.drawPanel(nb.x, nb.y, nb.w, nb.h, state.isEditingName ? 'rgba(0, 0, 0, 0.8)' : 'rgba(0, 0, 0, 0.4)');
            ui.drawStateBox(nb.x, nb.y, nb.w, nb.h, ui.flags('input_name', state.isEditingName ? 'input_name' : focus));

            let text = state.nameText;
            let color;
            if (state.isEditingName) {
                if (Math.floor(Date.now() / 500) % 2 === 0) text += '|';
            } else if (!text) {
                text = state.namePlaceholder || 'Name your save...';
                color = C.textMuted;
            }
            ui.startClip(nb.x, nb.y, nb.w, nb.h);
            ui.drawStyled('body', text, nb.x + nb.w / 2, nb.y + nb.h / 2, { color, align: 'center', baseline: 'middle' });
            ui.endClip();
        }

        // a one-line message above the buttons
        if (state.notice) {
            const my = (nb ? nb.y - 56 : L.panelY + L.panelH - L.btnH) - 28;
            const color = { error: C.error, success: C.success }[state.notice.kind] || C.textHighlight;
            const lines = ui.getWrappedLines(state.notice.text, w, STAGE_FONT.text);
            lines.forEach((line, i) => ui.drawText(line, x, my - (lines.length - 1 - i) * 34, STAGE_FONT.text, color));
        }

        // buttons
        for (const b of state.buttons) {
            const isDanger = b.id === 'btn_delete';
            ui.drawButton(b.x, b.y, b.w, b.h, b.label, ui.flags(b.id, focus, { disabled: state.busy }),
                { font: F.medium, color: isDanger ? C.error : undefined });
        }
    }
}
