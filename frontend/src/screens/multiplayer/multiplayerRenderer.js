/**
 * frontend/src/screens/multiplayer/multiplayerRenderer.js
 *
 * Draws the Multiplayer screen (multiplayerController.js builds the state and the hitboxes) in the title screen's look (ui/titleStage.js): the
 * heading and the first choices down the left over the painting, and glass on the right for picking a world, the code and the lobby. The code is
 * set large, letter by letter, so it can be read out to a friend.
 */
import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { GLASS, COLUMN, STAGE_FONT, drawTitleStage, drawStageHeading, drawStageWords, drawStageCard, drawKicker, drawDotText } from '../../ui/titleStage.js';

const C = UITheme.colors;
const F = UITheme.fonts;
const CODE_FONT = '600 76px "DM Mono", ui-monospace, monospace';
const STATUS_TEXT = { offline: 'Offline', connecting: 'Connecting…', online: 'Connected' };
const HEADINGS = {
    menu: ['Multiplayer', 'Play with up to two friends in one world. The host opens one of their saves; friends join with its code.'],
    pick: ['Host a World', 'Friends join with a code. Their characters are kept in your world.'],
    join: ['Join a World', 'Type the code your host gave you. It is shown in their lobby.'],
    lobby: ['The Lobby', '']
};

export class MultiplayerRenderer {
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
        const x = L.panelX + L.pad, innerW = L.panelW - L.pad * 2;
        const focus = state.focusId, menu = state.view === 'menu';

        drawTitleStage(ctx, ui, this.loader, { width: w, height: h, dim: menu ? 0 : 0.45 });
        const [title, sub] = HEADINGS[state.view];
        const world = state.view === 'lobby' && state.room && state.room.world;
        drawStageHeading(ui, title, world ? (world.isNew ? 'A new world: everyone plays the prologue together.' : `${world.name}'s world, day ${world.day}.`) : sub);

        if (menu) drawStageWords(ui, state.words, focus, this.glow, { y: L.wordsY, rowH: L.wordH });
        else {
            ui.drawPanel(L.panelX, L.panelY, L.panelW, L.panelH, GLASS);
            if (state.view === 'pick') this._pick(ui, state, x, innerW, focus);
            else if (state.view === 'join') this._join(ui, state, x, innerW, focus);
            else this._lobby(ui, state, x, innerW);
        }

        for (const b of state.buttons) {
            ui.drawButton(b.x, b.y, b.w, b.h, b.label, ui.flags(b.id, focus, { disabled: !!b.disabled || !!b.dim }), { font: F.medium });
        }

        // what just happened: under the choices, in the left column
        if (state.message) {
            const color = { error: C.error, success: C.success }[state.message.kind] || C.textHighlight;
            const top = menu ? L.wordsY + 2 * L.wordH + 64 : 344;
            ui.getWrappedLines(state.message.text, COLUMN.w - 20, STAGE_FONT.text).forEach((line, i) => ui.drawText(line, COLUMN.x, top + i * 36, STAGE_FONT.text, color));
        }
        // connection status, at the foot of the left column
        if (!menu || state.status !== 'offline') {
            const color = state.status === 'online' ? C.success : state.status === 'connecting' ? C.textHighlight : C.textMuted;
            drawDotText(ui, STATUS_TEXT[state.status] || state.status, COLUMN.x, 916, color);
        }
    }

    _pick(ui, state, x, innerW, focus) {
        const L = state.layout;
        drawKicker(ui, 'Which world', x, L.panelY + 60, innerW);

        const n = state.newWorld, nf = ui.flags(n.id, focus), gold = ui.stateTextColor(nf, C.textHighlight);
        drawStageCard(ui, n, nf);
        ui.drawText('+', n.x + 28, n.y + n.h / 2 + 1, STAGE_FONT.title, gold, 'left', 'middle');
        ui.drawText('New World', n.x + 72, n.y + 46, STAGE_FONT.card, gold);
        ui.drawText('Everyone makes a character and plays the prologue together', n.x + 72, n.y + 78, STAGE_FONT.small, C.textMuted);

        const say = state.loading ? 'Reading your saves...' : state.savesError || (state.rows.length ? '' : 'No saves to open yet');
        if (say) { ui.getWrappedLines(say, innerW, STAGE_FONT.row).forEach((line, i) => ui.drawText(line, x, L.panelY + 270 + i * 40, STAGE_FONT.row, C.textMuted)); return; }
        for (const r of state.rows) {
            const flags = ui.flags(r.id, focus);
            drawStageCard(ui, r, flags);
            ui.drawText(r.name, r.x + 28, r.y + 43, STAGE_FONT.card, ui.stateTextColor(flags, C.textMain), 'left', 'alphabetic', r.w - 360);
            ui.drawText(r.detail, r.x + 28, r.y + 73, STAGE_FONT.small, C.textMuted, 'left', 'alphabetic', r.w - 360);
            ui.drawText(r.savedAt, r.x + r.w - 28, r.y + 42, STAGE_FONT.small, C.textMuted, 'right');
        }
    }

    _join(ui, state, x, innerW, focus) {
        const L = state.layout, inp = state.input;
        drawKicker(ui, 'World code', x, L.panelY + 60, innerW);
        ui.drawText('Five letters and numbers.', x, L.panelY + 130, STAGE_FONT.text, C.textMuted);
        drawStageCard(ui, inp, ui.flags(inp.id, inp.editing ? inp.id : focus));
        this._codeCells(ui, inp.value, inp.length, inp.x + 34, inp.y + inp.h / 2, inp.editing);
    }

    /** The code, one cell per character: typed ones in bone, the next one with a blinking caret, the rest as brass dashes. */
    _codeCells(ui, value, length, x0, midY, caret) {
        const cell = 110;
        for (let i = 0; i < length; i++) {
            const x = x0 + i * cell + cell / 2;
            const ch = value[i], next = i === value.length && caret && Math.floor(Date.now() / 500) % 2 === 0;
            if (ch) ui.drawText(ch, x, midY + 22, CODE_FONT, C.textMain, 'center');
            ui.drawLine(x - 38, midY + 44, x + 38, midY + 44, next ? C.textHighlight : ch ? C.borderHighlight : C.border, 3);
        }
    }

    _lobby(ui, state, x, innerW) {
        const L = state.layout;
        const room = state.room;
        if (!room) { ui.drawText('Opening the world...', x, L.panelY + 130, STAGE_FONT.row, C.textMuted); return; }
        drawKicker(ui, state.isHost ? 'Share this code with your friends' : 'World code', x, L.panelY + 60, innerW);
        this._codeCells(ui, room.code, room.code.length, x - 17, L.panelY + 164, false);

        drawKicker(ui, 'Who is here', x, L.panelY + 324, innerW);
        for (const s of state.slots) {
            const p = s.player;
            drawStageCard(ui, s, {}, !p);
            if (!p) {
                ui.drawText('An empty place', s.x + 28, s.y + s.h / 2 + 1, STAGE_FONT.text, C.textMuted, 'left', 'middle');
                continue;
            }
            const you = p.id === state.youId;
            ui.drawText(`${p.username}${you ? '  (you)' : ''}`, s.x + 28, s.y + 48, STAGE_FONT.card, you ? C.textHighlight : C.textMain, 'left', 'alphabetic', s.w - 320);
            const note = !p.connected ? 'Connection lost: holding their place'
                : p.isHost ? 'Host' : p.ready ? 'Ready' : 'Not ready';
            const color = !p.connected ? C.error : p.isHost ? C.textHighlight : p.ready ? C.success : C.textMuted;
            drawDotText(ui, note, s.x + 28, s.y + 76, color);
        }
        if (room.state === 'playing' && state.isHost) {
            const b = state.buttons.find(k => k.id === 'btn_start');
            ui.getWrappedLines('Your world is open. Enter it again whenever you are ready.', b.x - x - 32, STAGE_FONT.text)
                .forEach((line, i) => ui.drawText(line, x, b.y + 32 + i * 34, STAGE_FONT.text, C.textMuted));
        }
    }
}
