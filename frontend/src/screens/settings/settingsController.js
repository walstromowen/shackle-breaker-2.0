/**
 * frontend/src/screens/settings/settingsController.js
 *
 * The Settings screen, in two tabs:
 *   Sound     one slider each for Master, Music, Effects and Ambience volume.
 *             - the sliders change the sound at once (AudioManager.setVolume) and are remembered in this browser
 *             - Test Sound plays a battle cry through the Effects slider, so the player can balance it against the music
 *   Display   Graphics: Auto / Full / Light (engine/graphics.js), and whether the browser is drawing with the graphics card at all.
 *   Controls  one page per screen of the game (the same cards the first-visit tips show, from ui/tutorialData.js), so the controls
 *             can be looked up at any time. The pages are tabs down the left; Replay Tips forgets which cards have been seen, so each
 *             shows again the next time its screen opens.
 *
 * Opened from the title screen (data.from = 'title') or from the in-game System screen (data.from = 'game').
 *
 * Mouse: click a tab, click a bar to jump there, or hold and drag. Keyboard: Q / E switch tab; Up / Down choose a row (a page, in
 * Controls); Left / Right move a slider by 5%.
 */
import { BaseController } from '../../engine/baseController.js';
import { events } from '../../../../shared/core/eventBus.js';
import { audioManager, AUDIO_CHANNELS } from '../../engine/audioManager.js';
import { tipStore } from '../../ui/tutorialOverlay.js';
import { TIP_SCENES } from '../../ui/tutorialData.js';
import { graphics, GRAPHICS_MODES } from '../../engine/graphics.js';
import { fullscreen } from '../../engine/fullscreen.js';
import { UITheme } from '../../ui/UITheme.js';
import { PANEL, wordBox } from '../../ui/titleStage.js';

const CHANNEL_ORDER = ['master', 'music', 'sfx', 'ambient', 'voice'];
const TABS = ['sound', 'display', 'controls'];
const TAB_LABELS = { sound: 'Sound', display: 'Display', controls: 'Controls' };
const STEP = 0.05;
const TEST_SOUNDS = ['wolfCry', 'legionaryCry', 'madmanCry', 'dogCry'];

export class SettingsController extends BaseController {
    constructor(input) {
        super(input);

        this.extraBindings = { KeyQ: 'PREV_TAB', KeyE: 'NEXT_TAB' };

        // the tabs are words down the left (ui/titleStage.js); what the open one holds is on the glass on the right (panel*: its box)
        this.layout = {
            panelX: PANEL.x, panelY: PANEL.y, panelW: PANEL.w, panelH: PANEL.h, pad: PANEL.pad,
            tabsY: 330, tabH: 78,
            rowsY: 176, rowH: 112,       // five sliders (master, music, sfx, ambient, voice) clear of the Test / Reset buttons below
            trackX: 420, trackW: 620,
            modesY: 176, modeH: 172, modeGap: 24,
            pagesY: 160, pageW: 248, pageH: 50, pageGap: 6,     // Controls: the pages down the panel's left side, the card beside them
            cardX: 356, cardY: 160, cardW: 836,
            btnW: 280, btnH: 64
        };

        this.active = false;
        this.from = 'title';
        this.tab = 'sound';
        this.page = 0;            // index into TIP_SCENES: the Controls page that is showing
        this.kbFocus = 'slider_master';
        this.draggingChannel = null;
        this.tipsReset = false;
        this.testIndex = 0;
        this.lastPreviewAt = 0;
        this.updateHitboxes([]);
    }

    /** Called by SceneManager each time the screen opens. data: { from: 'game' | 'title', tab?: 'sound' | 'controls' } */
    init(data = {}) {
        this.active = true;
        this.from = data.from === 'game' ? 'game' : 'title';
        this.tab = TABS.includes(data.tab) ? data.tab : 'sound';
        this.page = 0;
        this.kbFocus = this.tab === 'sound' ? 'slider_master' : this.tab === 'display' ? `gfx_${graphics.mode}` : 'page_0';
        this.draggingChannel = null;
        this.tipsReset = false;
        this.hoveredHitboxId = null;
        this.startInKeyboardMode();
    }

    // ========================================================
    // FOCUS
    // ========================================================
    getKeyboardFocusId() { return this.kbFocus; }
    setFocusFromPointer(hitboxId) { this.kbFocus = hitboxId; }

    /** What the open tab holds, as rows of ids: the arrows move over them as they stand on the panel. */
    _contentRows() {
        if (this.tab === 'controls') return [...TIP_SCENES.map((_, i) => [`page_${i}`]), ['btn_tips']];
        if (this.tab === 'display') return [GRAPHICS_MODES.map(m => `gfx_${m}`), ['full_kept', 'full_free']];
        return [...CHANNEL_ORDER.map(c => [`slider_${c}`]), ['btn_test', 'btn_reset']];
    }

    /** Where the cursor lands when it goes from the tabs into the panel: the page or mode that is on, or the first row. */
    _contentStart() {
        if (this.tab === 'controls') return `page_${this.page}`;
        return this.tab === 'display' ? `gfx_${graphics.mode}` : 'slider_master';
    }

    // ========================================================
    // TABS AND PAGES
    // ========================================================
    _setTab(tab) {
        if (!TABS.includes(tab) || tab === this.tab) return false;
        this.tab = tab;
        this.draggingChannel = null;
        this.kbFocus = `tab_${tab}`;
        return true;
    }

    _pageOf(hitboxId) {
        if (!hitboxId || !hitboxId.startsWith('page_')) return -1;
        const i = parseInt(hitboxId.slice('page_'.length), 10);
        return i >= 0 && i < TIP_SCENES.length ? i : -1;
    }

    // ========================================================
    // VOLUME
    // ========================================================
    _channelOf(hitboxId) {
        if (!hitboxId || !hitboxId.startsWith('slider_')) return null;
        const channel = hitboxId.slice('slider_'.length);
        return AUDIO_CHANNELS[channel] ? channel : null;
    }

    _trackBox(channel) {
        const L = this.layout;
        const index = CHANNEL_ORDER.indexOf(channel);
        return { x: L.panelX + L.trackX, y: L.rowsY + index * L.rowH + 12, w: L.trackW, h: 64 };
    }

    /** Where the pointer is right now (this.mouse only catches up a frame later, which matters for a tap that arrives with no prior move). */
    _pointerX() {
        const p = this.input && this.input.getMousePosition ? this.input.getMousePosition() : null;
        return p && Number.isFinite(p.x) ? p.x : this.mouse.x;
    }

    _setFromMouse(channel, mouseX) {
        const box = this._trackBox(channel);
        let v = (mouseX - box.x) / box.w;
        v = Math.max(0, Math.min(1, v));
        v = Math.round(v * 100) / 100;
        if (v < 0.02) v = 0;
        if (v > 0.98) v = 1;
        audioManager.setVolume(channel, v);
    }

    /** A short sound after a change, so the player hears the new level (not for Music and Ambience: those are already playing). */
    _preview(channel) {
        const now = performance.now();
        if (now - this.lastPreviewAt < 140) return;
        this.lastPreviewAt = now;
        if (channel === 'sfx') this._playTest();
        else if (channel === 'master') this.playSfx('cinematicBoom', 0.5);
    }

    _playTest() {
        this.playSfx(TEST_SOUNDS[this.testIndex % TEST_SOUNDS.length], 0.8);
        this.testIndex++;
    }

    // ========================================================
    // INPUT
    // ========================================================
    onClick(hitboxId) {
        if (!hitboxId) return;
        this.kbFocus = hitboxId;
        const channel = this._channelOf(hitboxId);
        const page = this._pageOf(hitboxId);
        if (hitboxId.startsWith('tab_')) {
            if (!this._setTab(hitboxId.slice('tab_'.length))) return false; // already open: nothing happened
        } else if (page >= 0) {
            if (page === this.page) return false;
            this.page = page;
        } else if (channel) {
            this.claimSfx();
            this._setFromMouse(channel, this._pointerX());
            this._preview(channel);
        } else if (hitboxId.startsWith('gfx_')) {
            const mode = hitboxId.slice('gfx_'.length);
            if (mode === graphics.mode) return false;
            graphics.setMode(mode);
            this.playConfirmSound();
        } else if (hitboxId === 'full_kept' || hitboxId === 'full_free') {
            const kept = hitboxId === 'full_kept';
            if (kept === fullscreen.kept) return false;
            fullscreen.setKept(kept);
            this.playConfirmSound();
        } else if (hitboxId === 'btn_test') {
            this.claimSfx();
            this._playTest();
        } else if (hitboxId === 'btn_reset') {
            audioManager.resetVolumes();
            this.playConfirmSound();
        } else if (hitboxId === 'btn_tips') {
            tipStore.reset();
            this.tipsReset = true;
            this.playConfirmSound();
        } else if (hitboxId === 'btn_done') {
            this.playCancelSound();
            this._exit();
        }
    }

    onRightClick() {
        this.playCancelSound();
        this._exit();
    }

    onDragStart(hitboxId) {
        const channel = this._channelOf(hitboxId);
        if (!channel) return;
        this.draggingChannel = channel;
        this.kbFocus = hitboxId;
        this._setFromMouse(channel, this._pointerX());
    }

    onDragMove(x) {
        if (this.draggingChannel) this._setFromMouse(this.draggingChannel, x);
    }

    onDrop() {
        if (!this.draggingChannel) return;
        const channel = this.draggingChannel;
        this.draggingChannel = null;
        this._preview(channel);
    }

    handleKeyDown(code, e) {
        const intent = this.resolveIntent(code, e);
        if (!intent) return;
        if (intent === 'CANCEL') { this.playCancelSound(); this._exit(); return; }

        if (intent === 'PREV_TAB' || intent === 'NEXT_TAB') {
            const at = TABS.indexOf(this.tab);
            const next = TABS[(at + (intent === 'NEXT_TAB' ? 1 : TABS.length - 1)) % TABS.length];
            if (this._setTab(next)) this.playNavSound();
            return;
        }

        const move = (id) => { if (id && id !== this.kbFocus) { this._moveFocus(id); this.playNavSound(); } };
        const rows = this._contentRows();
        const row = rows.findIndex(r => r.includes(this.kbFocus));
        const channel = this._channelOf(this.kbFocus);

        // the column on the left: the tabs, then Back. Right (or Enter) goes into the panel
        if (row < 0) {
            const column = [...TABS.map(t => `tab_${t}`), 'btn_done'];
            const at = Math.max(0, column.indexOf(this.kbFocus));
            if (intent === 'UP' || intent === 'DOWN') move(column[(at + (intent === 'DOWN' ? 1 : column.length - 1)) % column.length]);
            else if (column[at] === 'btn_done') { if (intent === 'CONFIRM') this.onClick('btn_done'); }
            else if (intent === 'RIGHT' || intent === 'CONFIRM') move(this._contentStart());
            return;
        }

        // the panel: off its top or left side, back to the open tab; off its foot, to Back
        const col = rows[row].indexOf(this.kbFocus);
        if (intent === 'UP') move(row === 0 ? `tab_${this.tab}` : rows[row - 1][Math.min(col, rows[row - 1].length - 1)]);
        else if (intent === 'DOWN') move(row === rows.length - 1 ? 'btn_done' : rows[row + 1][0]);
        else if ((intent === 'LEFT' || intent === 'RIGHT') && channel) {
            const next = audioManager.getVolume(channel) + (intent === 'RIGHT' ? STEP : -STEP);
            audioManager.setVolume(channel, Math.round(Math.max(0, Math.min(1, next)) * 100) / 100);
            this.claimSfx();
            this._preview(channel);
        } else if (intent === 'LEFT') move(col === 0 ? `tab_${this.tab}` : rows[row][col - 1]);
        else if (intent === 'RIGHT') move(rows[row][col + 1]);
        else if (intent === 'CONFIRM') {
            if (channel) { this.claimSfx(); this._preview(channel); }
            else this.onClick(this.kbFocus);
        }
    }

    /** Puts the keyboard cursor on a row. A tab opens as soon as the cursor lands on it, and so does a page. */
    _moveFocus(id) {
        if (id.startsWith('tab_')) this._setTab(id.slice('tab_'.length));
        this.kbFocus = id;
        const page = this._pageOf(id);
        if (page >= 0) this.page = page;
    }

    _exit() {
        this.active = false;
        this.draggingChannel = null;
        events.emit('CHANGE_SCENE', this.from === 'game'
            ? { scene: 'saves', data: { mode: 'game' } }
            : { scene: 'title' });
    }

    // ========================================================
    // STATE for the renderer (also builds the hitboxes)
    // ========================================================
    getState() {
        const L = this.layout;
        const hitboxes = [];

        // the tabs: words down the left
        const tabs = TABS.map((id, i) => {
            const box = { id: `tab_${id}`, tab: id, label: TAB_LABELS[id], ...wordBox(i, L.tabsY, L.tabH) };
            hitboxes.push({ id: box.id, x: box.x, y: box.y, w: box.w, h: box.h, zIndex: 10 });
            return box;
        });
        const x0 = L.panelX + L.pad, innerW = L.panelW - L.pad * 2;

        let channels = [];
        let pages = [];
        let modes = [];
        let screens = [];   // Display: whether fullscreen is kept (engine/fullscreen.js)
        if (this.tab === 'display') {
            const mw = (innerW - L.modeGap * (GRAPHICS_MODES.length - 1)) / GRAPHICS_MODES.length;
            modes = GRAPHICS_MODES.map((mode, i) => {
                const box = { id: `gfx_${mode}`, mode, x: x0 + i * (mw + L.modeGap), y: L.modesY, w: mw, h: L.modeH };
                hitboxes.push({ id: box.id, x: box.x, y: box.y, w: box.w, h: box.h, zIndex: 10 });
                return box;
            });
            const fw = (innerW - L.modeGap) / 2;
            screens = ['full_kept', 'full_free'].map((id, i) => {
                const box = { id, kept: i === 0, x: x0 + i * (fw + L.modeGap), y: L.modesY + L.modeH + 108, w: fw, h: L.modeH - 30 };
                hitboxes.push({ id, x: box.x, y: box.y, w: box.w, h: box.h, zIndex: 10 });
                return box;
            });
        } else if (this.tab === 'sound') {
            channels = CHANNEL_ORDER.map((channel) => {
                const box = this._trackBox(channel);
                hitboxes.push({ id: `slider_${channel}`, x: box.x - 20, y: box.y, w: box.w + 40, h: box.h, zIndex: 10 });
                return {
                    id: `slider_${channel}`,
                    channel,
                    label: AUDIO_CHANNELS[channel].label,
                    value: audioManager.getVolume(channel),
                    track: box
                };
            });
        } else {
            pages = TIP_SCENES.map((sceneId, i) => {
                const box = {
                    id: `page_${i}`, sceneId, index: i,
                    x: x0, y: L.pagesY + i * (L.pageH + L.pageGap), w: L.pageW, h: L.pageH
                };
                hitboxes.push({ id: box.id, x: box.x, y: box.y, w: box.w, h: box.h, zIndex: 10 });
                return box;
            });
        }

        const footerY = L.panelY + L.panelH - 36 - L.btnH;
        const buttons = this.tab === 'display' ? [] : this.tab === 'sound'
            ? [
                { id: 'btn_test',  label: 'Test Sound', x: x0,               y: footerY, w: L.btnW, h: L.btnH },
                { id: 'btn_reset', label: 'Reset',      x: x0 + L.btnW + 24, y: footerY, w: L.btnW, h: L.btnH }
            ]
            : [
                { id: 'btn_tips',  label: this.tipsReset ? 'Tips Reset' : 'Replay Tips', x: x0, y: footerY, w: L.pageW, h: L.btnH }
            ];
        buttons.push({ id: 'btn_done', label: 'Back', ...UITheme.backButtonBox() });   // the standard Back corner, as on every screen
        buttons.forEach(b => hitboxes.push({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, zIndex: 10 }));

        this.updateHitboxes(hitboxes);

        return {
            layout: L,
            tab: this.tab,
            tabs,
            channels,
            pages,
            modes,
            screens,
            fullscreen: { kept: fullscreen.kept, holdsEscape: fullscreen.holdsEscape },
            graphics: { mode: graphics.mode, light: graphics.light, info: graphics.detect() },
            page: this.page,
            pageSceneId: TIP_SCENES[this.page],
            buttons,
            dragging: this.draggingChannel,
            from: this.from,
            focusId: this.draggingChannel ? `slider_${this.draggingChannel}` : this.getFocusId(),
            hitboxes
        };
    }
}
