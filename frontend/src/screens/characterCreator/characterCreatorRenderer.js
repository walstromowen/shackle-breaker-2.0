import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { ATTRIBUTES, drawStatGrid, drawStatRow, formatStat, statName, typeName } from '../../ui/statDisplay.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { drawEmbers } from '../../ui/particles/embers.js';
import { drawStatTooltip, statAt } from '../../ui/statTooltip.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { portraitFrame } from '../../ui/animatedPortrait.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../../../shared/characters/entityDefinitions.js';
import { spellsAt } from '../../../../shared/abilities/insights.js';
import { AbilityDefinitions } from '../../../../shared/abilities/abilityDefinitions.js';

/* The character creator is a stage: the character stands full size in the land their origin comes from (with their companion beside them, once one
   is chosen), their name over them. Down the left, the choices; on the right, what the one under the cursor means, and the numbers it all adds
   up to. The panels are dark glass, so the painting runs behind the whole screen. */

/* The walking figure in the details of LOOK, SEX and COMPANION plays the South-facing animation of the overworld sprite sheet.
   The sheet layout is the one MapRenderer uses: frames of CONFIG.CHARACTER_FRAME (w x h) in a row of 8, and rows in three sets of four
   (idle 0-3, walk 4-7, run 8-11), each set in the order South, East, North, West.
   fps 10 plays a walk cycle in 0.8 s, the same pace as walking in the overworld; scale is a whole-number zoom, so the pixels stay square. */
const PREVIEW_ANIM = { state: 'walk', fps: 10, scale: 2 };

/* The land behind the stage, by origin: the paintings the battles there are fought in front of (key in main.js) */
const HOMELAND = { LANG_ALTERIAN: 'castleGroundsBattleDuskBg', LANG_PANZERIAN: 'snowyMountainsBattleNightBg', LANG_NAMUH: 'namuhWastesBattleBg' };

const M = 48;                                            // the margin round the screen
const PANEL = { y: 48, w: 540, h: 888, pad: 36 };        // both side panels; the corner under the left one belongs to the Back button
const ROW_H = 62, HEAD_H = 54;                           // a choice, and the heading over a group of them
const STAGE = { ground: 556, scale: 2 };                 // where the feet are, over the panel of what they carry, and the zoom of the 128 px figures (whole, so the pixels stay square)
const STATS_H = 338;                                     // the numbers at the foot of the right panel
const GLASS = 'rgba(8, 10, 14, 0.80)';
const GEAR = { y: 588, w: 672, h: 348, pad: 30, icon: 64 };   // what the character sets out with, under the figure, down to where the side panels end: items at their own size
const SLOTS = [['mainHand', 'Weapon'], ['offHand', 'Off hand'], ['head', 'Head'], ['torso', 'Torso'], ['arms', 'Arms'], ['legs', 'Legs'], ['feet', 'Feet'], ['accessory', 'Accessory'], ['accessory2', 'Accessory'], ['ammo', 'Ammo']];

const FONT = {
    kicker: '600 21px "Barlow", system-ui, sans-serif',
    rowLabel: '500 21px "Barlow", system-ui, sans-serif',
    rowValue: '500 28px "Barlow", system-ui, sans-serif',
    name: '600 72px "Cormorant Garamond", Georgia, serif',
    under: '500 25px "Barlow", system-ui, sans-serif',
    detailTitle: '600 50px "Cormorant Garamond", Georgia, serif',
    text: '400 25px "Barlow", system-ui, sans-serif',
    extra: '500 20px "Barlow", system-ui, sans-serif',
    keys: '400 22px "Barlow", system-ui, sans-serif'
};

export class CharacterCreatorRenderer {
    constructor(config, assetLoader) {
        this.config = config;
        this.loader = assetLoader;
        this.hotspots = [];
        this.land = { key: null, from: null, at: 0 };    // the painting on show, the one it is fading in over, and since when
        this.figure = { key: null, at: 0 };              // the look on the stage, and since when (a new one fades in)

        const frame = config.CHARACTER_FRAME || {};
        const ca = config.CHARACTER_ANIM || {}; // optional overrides, read the same way MapRenderer reads them
        const firstRow = { idle: 0, walk: 4, run: 8, ...(ca.firstRow || {}) };
        const south = Math.max(0, (ca.directionOrder || ['DOWN', 'RIGHT', 'UP', 'LEFT']).indexOf('DOWN'));
        this.sprite = {
            frameW: frame.w || config.TILE_SIZE || 32,
            frameH: frame.h || config.TILE_SIZE || 32,
            frames: ca.frames || 8,
            row: (firstRow[PREVIEW_ANIM.state] ?? 0) + south,
            fps: PREVIEW_ANIM.fps,
            scale: PREVIEW_ANIM.scale,
        };
    }

    render(ctx, controllerState) {
        this.hotspots = [];
        if (!controllerState || !controllerState.data || !controllerState.selections) return;

        const ui = new CanvasUI(ctx);
        const { CANVAS_WIDTH: W, CANVAS_HEIGHT: H } = this.config;
        const { data, selections } = controllerState;
        // The one lit element: what the mouse is over, or the keyboard cursor (the controller reports a single focus id)
        const focusId = controllerState.hoveredElement ? controllerState.hoveredElement.id : null;
        const now = Date.now();

        this._drawLand(ui, W, H, data.ORIGINS?.[selections.originIdx]?.tag, now);
        this._drawStage(ui, W, controllerState, now);
        drawEmbers(ctx, now / 1000, 0, W, H, 0.8, undefined, 70, 1.3);   // behind the panels: nothing drifts over what is read
        this._drawName(ui, W, controllerState, focusId, now);
        this._drawChoices(ui, controllerState, focusId, now);
        const itemRects = this._drawGear(ui, W, controllerState);
        const { attrRects, scrollBounds } = this._drawDetails(ui, W, controllerState, focusId, now);
        this._drawFoot(ui, W, H, focusId);

        // What the attribute or the item under the mouse is (the keyboard has no cursor on these rows, so a parked pointer is ignored then)
        const mouse = controllerState.mouse;
        if (mouse && controllerState.inputMode !== 'keyboard') {
            const hit = statAt(attrRects, mouse), item = statAt(itemRects, mouse);
            // beside the panel, over the stage: the numbers themselves stay in view
            if (hit) drawStatTooltip(ui, hit, attrRects[hit], { at: { x: W - M - PANEL.w - 24 - 500, y: 360 }, width: 500,
                rollAttributes: controllerState.previewStats?.attributes || null, difficulty: data.DIFFICULTIES?.[selections.difficultyIdx]?.id || 'normal' });
            if (item) {
                const tips = this.tooltips = this.tooltips || new TooltipSystem(ui, this.loader), r = itemRects[item];   // the same card as in the bag
                tips.ui = ui;
                tips.render({ loader: this.loader, hoveredHitboxId: item, filteredInventory: [{ defId: r.defId }], member: controllerState.previewEntity },
                    [{ x: (W - GEAR.w) / 2, y: r.y, w: GEAR.w, h: r.h, id: item, type: 'inventory', index: 0 }]);   // (beside its panel: the other items stay in view)
            }
        }

        if (controllerState.waiting) this._drawWaiting(ui, W, H, controllerState.waiting);

        if (controllerState.onLayoutUpdate) {
            controllerState.onLayoutUpdate(this.hotspots, scrollBounds);
        }
    }

    // ========================================================
    // THE STAGE
    // ========================================================

    /** The painting of the origin's land over the whole screen, cross-fading when the origin changes, darkened toward the panels. */
    _drawLand(ui, W, H, tag, now) {
        const ctx = ui.ctx, key = HOMELAND[tag] || HOMELAND.LANG_ALTERIAN, land = this.land;
        if (land.key !== key) { land.from = land.key; land.key = key; land.at = land.from ? now : 0; }
        const k = Math.min(1, (now - land.at) / 600);
        const paint = (id, alpha) => {
            const img = id && this.loader.get(id);
            if (!img) return false;
            ctx.save();
            ctx.globalAlpha *= alpha;
            ctx.drawImage(img, 0, 0, W, H);
            ctx.restore();
            return true;
        };
        if (k < 1) paint(land.from, 1);
        if (!paint(land.key, k) && k >= 1) ui.clearScreen(W, H);

        ctx.save();
        ctx.fillStyle = 'rgba(4, 5, 8, 0.30)';
        ctx.fillRect(0, 0, W, H);
        for (const [x0, x1] of [[0, 760], [W, W - 760]]) {
            const g = ctx.createLinearGradient(x0, 0, x1, 0);
            g.addColorStop(0, 'rgba(4, 5, 8, 0.75)');
            g.addColorStop(1, 'rgba(4, 5, 8, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(Math.min(x0, x1), 0, 760, H);
        }
        for (const [y0, y1, a] of [[0, 300, 0.72], [H, H - 260, 0.85]]) {   // under the name, and under the keys at the foot
            const g = ctx.createLinearGradient(0, y0, 0, y1);
            g.addColorStop(0, `rgba(4, 5, 8, ${a})`);
            g.addColorStop(1, 'rgba(4, 5, 8, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
        }
        ctx.restore();
    }

    /** The look in the chosen sex (its female sprites when the SEX row says Female) */
    _look({ data, selections }) {
        const app = data.APPEARANCES?.[selections.appearanceIdx || 0];
        return app && ((data.SEXES?.[selections.sexIdx || 0]?.id === 'female' && app.female) || app);
    }

    /** The chosen companion's sprites, or null for none */
    _companionLook({ data, selections }) {
        const c = data.COMPANIONS?.[selections.companionIdx];
        return c && c.speciesId ? c.appearance || ENTITY_DEFINITIONS[c.speciesId] || null : null;
    }

    _drawStage(ui, W, state, now) {
        const look = this._look(state);
        if (!look) return;
        const mate = this._companionLook(state);
        const key = `${look.spritePortrait}|${mate ? mate.spritePortrait : ''}`;
        if (this.figure.key !== key) this.figure = { key, at: this.figure.key ? now : 0 };
        const fade = 0.25 + 0.75 * Math.min(1, (now - this.figure.at) / 220);
        const cx = W / 2;
        // the companion a step behind and to the left: every figure faces that way, so its head is clear of the hero
        if (mate) this._drawFigure(ui, mate.spritePortrait, cx - 70, STAGE.ground - 17, fade);
        this._drawFigure(ui, look.spritePortrait, mate ? cx + 80 : cx, STAGE.ground, fade);
    }

    /** One figure standing with its feet at (cx, ground), playing the idle loop it has in battle (ui/animatedPortrait.js). */
    _drawFigure(ui, portraitKey, cx, ground, alpha) {
        const ctx = ui.ctx, sheet = this.loader.get(portraitKey), size = 128 * STAGE.scale;
        ctx.save();
        ctx.translate(cx, ground - 14);
        ctx.scale(1, 0.17);
        const g = ctx.createRadialGradient(0, 0, 20, 0, 0, size * 0.46);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (!sheet) return;
        const fr = portraitFrame(sheet, { key: portraitKey });
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.imageSmoothingEnabled = false; // Keeps pixel art crisp when scaled
        ctx.drawImage(sheet, fr.sx, fr.sy, fr.size, fr.size, Math.round(cx - size / 2), ground - size, size, size);
        ctx.restore();
    }

    /** The name over the character: click it (or press Enter on it) to write another. Who they are goes under it. */
    _drawName(ui, W, { selections, data, isEditingName }, focusId, now) {
        const ctx = ui.ctx, cx = W / 2, box = { x: cx - 320, y: 60, w: 640, h: 104 };
        this.hotspots.push({ id: "INPUT_NAME", ...box });
        const lit = isEditingName || focusId === 'INPUT_NAME';   // a box being typed into stays lit even if the mouse wanders off it

        const caret = isEditingName && Math.floor(now / 500) % 2 === 0;
        const empty = !selections.name && !isEditingName;
        const text = empty ? 'Enter a name' : selections.name;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 3;
        ui.drawText(text, cx, box.y + 70, FONT.name, empty ? UITheme.colors.textMuted : lit ? UITheme.colors.states.highlightText : UITheme.colors.textMain, 'center', 'alphabetic', box.w - 40);
        ctx.font = FONT.name;
        const half = Math.min(box.w - 40, ctx.measureText(text).width) / 2;
        ctx.shadowBlur = 0;
        if (caret) ui.drawRect(cx + half + 6, box.y + 22, 3, 56, UITheme.colors.states.highlightText, true);
        ctx.restore();

        // the line under it: a hairline that widens and brightens while the name is the choice
        const w = lit ? 520 : 300;
        ctx.save();
        if (lit) { ctx.shadowColor = UITheme.colors.states.highlightGlow; ctx.shadowBlur = 12; }
        const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
        g.addColorStop(0, 'rgba(201, 166, 79, 0)');
        g.addColorStop(0.5, `rgba(212, 179, 92, ${lit ? 0.95 : 0.55})`);
        g.addColorStop(1, 'rgba(201, 166, 79, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - w / 2, box.y + 96, w, 1.5);
        ctx.restore();

        const bg = data.BACKGROUNDS?.[selections.backgroundIdx], origin = data.ORIGINS?.[selections.originIdx];
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 8;
        ui.drawText(`${origin?.label || ''} ${bg?.label || ''}  ·  Level ${bg?.level || 1}`, cx, box.y + 136, FONT.under, UITheme.colors.textMain, 'center', 'alphabetic', undefined, 1);
        ctx.restore();
    }

    // ========================================================
    // LEFT: THE CHOICES
    // ========================================================
    _drawChoices(ui, controllerState, focusId, now) {
        const { data, selections, isEditingSeed, locked } = controllerState;
        const x = M, innerX = x + PANEL.pad, innerW = PANEL.w - PANEL.pad * 2;
        ui.drawPanel(x, PANEL.y, PANEL.w, PANEL.h, GLASS);

        const labels = {
            background: "BACKGROUND",
            origin: "ORIGIN",
            appearance: "LOOK",
            sex: "SEX",
            keepsake: "KEEPSAKE",
            companion: "COMPANION",
            trait: "TRAIT",
            difficulty: "DIFFICULTY",
            cheats: "CHEATS",
            seed: "WORLD SEED"
        };
        // The Cheats row is only there while the developer console is switched on for this build (data.CHEATS is undefined otherwise)
        const groups = [
            ['Character', ['background', 'origin', 'appearance', 'sex']],
            ['Advantages', ['keepsake', 'companion', 'trait']],
            ['World', ['difficulty', ...(data.CHEATS ? ['cheats'] : []), 'seed']]
        ];
        const rows = groups.reduce((n, g) => n + g[1].length, 0);
        const GROUP_GAP = Math.floor((PANEL.h - 44 - rows * ROW_H - groups.length * HEAD_H) / groups.length);   // what is left is shared out

        let y = PANEL.y + 26;
        for (const [title, steps] of groups) {
            ui.drawText(title.toUpperCase(), innerX, y + 30, FONT.kicker, UITheme.colors.textHighlight, 'left', 'alphabetic', undefined, 3);
            ui.drawRule(innerX, y + 44, innerW, UITheme.colors.borderHighlight, 'left');
            y += HEAD_H;
            for (const key of steps) {
                this._drawChoice(ui, key, labels[key], innerX, y, innerW, { data, selections, isEditingSeed, locked, focusId, now });
                y += ROW_H;
            }
            y += GROUP_GAP;
        }
    }

    /** One choice: its name at the left, its value between two arrows at the right, and, under the cursor, a dot for each value there is. */
    _drawChoice(ui, key, label, x, y, w, { data, selections, isEditingSeed, locked, focusId, now }) {
        const ctx = ui.ctx, cy = y + ROW_H / 2, seed = key === 'seed';
        const rowId = seed ? "INPUT_SEED" : `ROW_${key}`, prevId = `BTN_PREV_${key}`, nextId = `BTN_NEXT_${key}`;
        // The row is lit when it, or one of its arrows, is the focus; a box being typed into stays lit even if the mouse wanders off it
        const rowFocus = focusId === prevId || focusId === nextId || (seed && isEditingSeed) ? rowId : focusId;
        const flags = ui.flags(rowId, rowFocus), lit = rowFocus === rowId;
        const hostSets = !!locked && locked[key] !== undefined;   // a joining player: the world's settings are the host's, shown with no arrows

        this.hotspots.push({ id: rowId, x: x - 16, y, w: w + 32, h: ROW_H });
        ui.drawStateBox(x - 16, y + 2, w + 32, ROW_H - 4, flags);
        ui.drawText(label, x, cy + 7, FONT.rowLabel, lit ? UITheme.colors.textMain : UITheme.colors.textMuted, 'left', 'alphabetic', undefined, 1.5);

        const vx0 = x + 176, vx1 = x + w, vcx = (vx0 + vx1) / 2, room = vx1 - vx0 - 72;
        const base = UITheme.colors.textMain;
        if (hostSets) {
            ui.drawText(locked[key], vcx, cy, FONT.rowValue, UITheme.colors.textMuted, 'center', 'alphabetic', room);
            ui.drawText('Set by the host', vcx, cy + 22, '400 18px "Barlow", system-ui, sans-serif', UITheme.colors.textMuted, 'center');
            return;
        }
        if (seed) {
            const typed = isEditingSeed && Math.floor(now / 500) % 2 === 0 ? `${selections.seed}|` : selections.seed;
            ui.drawRect(vx0, cy + 20, vx1 - vx0, 1.5, lit ? UITheme.colors.states.highlightBorder : 'rgba(226, 218, 200, 0.16)', true);
            const blank = !selections.seed && !isEditingSeed;
            ui.drawText(blank ? 'Random' : typed, vcx, cy + 9, FONT.rowValue, blank ? UITheme.colors.textMuted : ui.stateTextColor(flags, base), 'center', 'alphabetic', vx1 - vx0 - 12);
            return;
        }

        let valStr = "", list = null, idx = 0;
        if (key === 'background') valStr = data.BACKGROUNDS?.[selections.backgroundIdx]?.label;
        else if (key === 'origin') valStr = data.ORIGINS?.[selections.originIdx]?.label;
        else if (key === 'appearance') valStr = data.APPEARANCES?.[selections.appearanceIdx]?.label;
        else if (key === 'sex') valStr = data.SEXES?.[selections.sexIdx || 0]?.label;
        else if (key === 'keepsake') valStr = data.KEEPSAKES?.[selections.keepsakeIdx]?.label;
        else if (key === 'companion') valStr = data.COMPANIONS?.[selections.companionIdx]?.label;
        else if (key === 'trait') valStr = data.TRAITS?.[selections.traitIdx]?.label;
        else if (key === 'difficulty') valStr = data.DIFFICULTIES?.[selections.difficultyIdx]?.label;
        else if (key === 'cheats') valStr = data.CHEATS?.[selections.cheatsIdx]?.label;
        const LISTS = { background: 'BACKGROUNDS', origin: 'ORIGINS', appearance: 'APPEARANCES', sex: 'SEXES', keepsake: 'KEEPSAKES', companion: 'COMPANIONS', trait: 'TRAITS', difficulty: 'DIFFICULTIES', cheats: 'CHEATS' };
        list = data[LISTS[key]] || [];
        idx = selections[`${key}Idx`] || 0;

        ui.drawText(valStr || '', vcx, cy + (lit ? 4 : 9), FONT.rowValue, ui.stateTextColor(flags, key === 'cheats' && data.CHEATS?.[idx]?.id === true ? UITheme.colors.textHighlight : base), 'center', 'alphabetic', room);
        if (lit && list.length > 1) {
            const step = 14, x0 = vcx - ((list.length - 1) * step) / 2;
            for (let i = 0; i < list.length; i++) {
                ctx.fillStyle = i === idx ? UITheme.colors.states.highlightText : 'rgba(226, 218, 200, 0.28)';
                ctx.beginPath();
                ctx.arc(x0 + i * step, cy + 19, i === idx ? 3.5 : 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // each arrow's area is its own row's height and no more, so pointing at the top of a row never changes the row above it
        for (const [id, ax, dir] of [[prevId, vx0 + 14, -1], [nextId, vx1 - 14, 1]]) {
            const on = focusId === id;
            ctx.save();
            ctx.strokeStyle = on ? UITheme.colors.states.highlightText : lit ? UITheme.colors.textMain : UITheme.colors.textMuted;
            ctx.globalAlpha *= on ? 1 : lit ? 0.85 : 0.5;
            ctx.lineWidth = 2.5;
            ctx.lineCap = ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(ax - dir * 4, cy - 9);
            ctx.lineTo(ax + dir * 5, cy);
            ctx.lineTo(ax - dir * 4, cy + 9);
            ctx.stroke();
            ctx.restore();
            this.hotspots.push({ id, x: ax - 30, y, w: 60, h: ROW_H, zIndex: 10, clickSfx: UI_SFX.step });
        }
    }

    // ========================================================
    // RIGHT: WHAT IT MEANS, AND THE NUMBERS
    // ========================================================
    _drawDetails(ui, W, controllerState, focusId, now) {
        const x = W - M - PANEL.w, innerX = x + PANEL.pad, innerW = PANEL.w - PANEL.pad * 2, bottom = PANEL.y + PANEL.h;
        ui.drawPanel(x, PANEL.y, PANEL.w, PANEL.h, GLASS);

        // --- the choice under the cursor ---
        const { kicker, title } = this._subject(controllerState);
        ui.drawText(kicker.toUpperCase(), innerX, PANEL.y + 56, FONT.kicker, UITheme.colors.textHighlight, 'left', 'alphabetic', undefined, 3);
        ui.drawText(title, innerX, PANEL.y + 114, FONT.detailTitle, UITheme.colors.textMain, 'left', 'alphabetic', innerW);
        ui.drawRule(innerX, PANEL.y + 136, innerW, UITheme.colors.borderHighlight, 'left');

        const statsTop = bottom - STATS_H;
        let foot = statsTop - 20;                      // where the words must end: over the walking figure, when there is one
        const step = controllerState.currentStep, look = step === 'companion' ? this._companionLook(controllerState) : step === 'appearance' || step === 'sex' ? this._look(controllerState) : null;
        if (look) foot = this._drawWalker(ui, look.spriteOverworld, innerX, foot, innerW, now) - 18;

        let scrollBounds = null;
        const desc = this.getDescription(controllerState);
        if (desc) {
            const top = PANEL.y + 158, lineHeight = 35, viewH = Math.floor((foot - top) / lineHeight) * lineHeight;   // whole lines: none is cut in half
            const lines = desc.split('\n').reduce((n, p) => n + ui.getWrappedLines(p, innerW, FONT.text).length, 0);
            const maxScroll = Math.max(0, lines * lineHeight - viewH);
            const offset = controllerState.scrollOffsets?.preview || 0;
            scrollBounds = { preview: { bounds: { x: innerX, y: top, w: innerW, h: viewH }, maxScroll, viewportH: viewH } };

            ui.startClip(innerX, top, innerW, viewH);
            ui.drawWrappedText(desc, innerX, top - Math.min(offset, maxScroll), innerW, lineHeight, FONT.text, 'rgba(226, 218, 200, 0.82)');
            ui.endClip();

            if (maxScroll > 0) {
                const trackW = UITheme.scrollbar.width;
                const thumb = ui.drawScrollbar(x + PANEL.w - 10 - trackW, top, trackW, viewH, offset, maxScroll, viewH, ui.flags('SCROLL_THUMB_PREVIEW', focusId));
                if (thumb) this.hotspots.push({ id: 'SCROLL_THUMB_PREVIEW', x: thumb.x - 10, y: thumb.y, w: thumb.w + 20, h: thumb.h, zIndex: 10 });
            }
        }

        // --- the numbers ---
        const attrRects = {}, stats = controllerState.previewStats; // each attribute's row, so hovering it can say what it does
        if (stats) {
            const total = (v) => (v && typeof v === 'object' ? v.total || 0 : v || 0);
            ui.drawRect(innerX, statsTop, innerW, 1, 'rgba(226, 218, 200, 0.12)', true);
            const bonus = stats.bonus || {};   // what the trait, the gear and the magic add to each ("7 +2")
            drawStatGrid(ui, this.loader, [
                { id: 'hp', value: total(stats.maxHp || stats.hp), bonus: bonus.maxHp }, { id: 'stamina', value: total(stats.maxStamina || stats.stamina), bonus: bonus.maxStamina },
                { id: 'insight', value: total(stats.maxInsight || stats.insight), bonus: bonus.maxInsight }
            ], innerX, statsTop + 44, innerW, { cols: 3, gap: 16 });

            const attrs = stats.attributes || stats, ROW = 47;
            ATTRIBUTES.forEach((id, i) => {
                const rowY = statsTop + 94 + i * ROW, value = total(attrs[id]);
                attrRects[id] = { x: innerX - 12, y: rowY - 30, w: innerW + 24, h: ROW };
                drawStatRow(ui, this.loader, id, value, innerX, rowY, innerW, { icon: 30, bonus: bonus[id] });
                // how much of it there is, against 20: enough to tell two backgrounds apart at a glance
                ui.drawRect(innerX + 40, rowY + 11, innerW - 40, 3, 'rgba(226, 218, 200, 0.09)', true);
                ui.drawRect(innerX + 40, rowY + 11, (innerW - 40) * Math.min(1, value / 20), 3, UITheme.colors.borderHighlight, true);
            });
            this._drawExtras(ui, stats.extras || [], innerX, statsTop + 322, innerW);
        }
        return { attrRects, scrollBounds };
    }

    /** What the trait or the magic adds that none of the numbers shows, on one line: "Blunt attack +3   Slash defense -2" (gold; a loss red). */
    _drawExtras(ui, extras, x, y, w) {
        const ctx = ui.ctx, C = UITheme.colors, gap = 22, wide = (t) => ctx.measureText(t).width;
        const parts = extras.map(({ kind, type, value }) => {
            const much = Math.abs(value), num = kind === 'combat' ? formatStat(type, much) : kind === 'resistance' ? `${Math.round(much * 100)}%` : much;
            return { name: `${kind === 'combat' ? statName(type) : `${typeName(type)} ${kind}`} `, num: `${value > 0 ? '+' : '\u2212'}${num}`, color: value > 0 ? C.success : C.failure, of: C.types[type] || C.textMuted };
        });
        ctx.save();
        ctx.font = FONT.extra;
        const widths = parts.map(p => [wide(p.name), wide(p.num)]);
        ctx.restore();
        let px = x + (w - widths.reduce((n, [a, b]) => n + a + b, 0) - gap * (parts.length - 1)) / 2;
        parts.forEach((p, i) => {
            ui.drawText(p.name, px, y, FONT.extra, p.of, 'left');
            ui.drawText(p.num, px + widths[i][0], y, FONT.extra, p.color, 'left');
            px += widths[i][0] + widths[i][1] + gap;
        });
    }

    /** What the right panel is about: the row's name, and the value's */
    _subject({ currentStep: step, selections, data, locked }) {
        const of = (list, idx) => data[list]?.[idx];
        if (locked && locked[step] !== undefined) return { kicker: 'World', title: 'Set by the host' };
        switch (step) {
            case 'background': return { kicker: 'Background', title: of('BACKGROUNDS', selections.backgroundIdx)?.label || '' };
            case 'keepsake': return { kicker: 'Keepsake', title: of('KEEPSAKES', selections.keepsakeIdx)?.label || '' };
            case 'origin': return { kicker: 'Origin', title: of('ORIGINS', selections.originIdx)?.label || '' };
            case 'appearance': return { kicker: 'Look', title: of('APPEARANCES', selections.appearanceIdx)?.label || '' };
            case 'sex': return { kicker: 'Sex', title: of('SEXES', selections.sexIdx || 0)?.label || '' };
            case 'companion': return { kicker: 'Companion', title: of('COMPANIONS', selections.companionIdx)?.label || '' };
            case 'trait': return { kicker: 'Trait', title: of('TRAITS', selections.traitIdx)?.label || '' };
            case 'difficulty': return { kicker: 'Difficulty', title: of('DIFFICULTIES', selections.difficultyIdx)?.label || '' };
            case 'cheats': return { kicker: 'Cheats', title: of('CHEATS', selections.cheatsIdx)?.label || '' };
            case 'seed': return { kicker: 'World seed', title: selections.seed || 'Random' };
            case 'start': return { kicker: 'Ready', title: 'Begin the journey' };
            default: return { kicker: 'Name', title: selections.name || 'Nameless' };
        }
    }

    /** What the character sets out with, whatever the row under the cursor: the background's gear by where it is worn, and under it the keepsake's things in the
     *  bag. Returns each item's place, for its card on hover. */
    _drawGear(ui, W, state) {
        const { data, selections } = state, { y, w, h, pad, icon } = GEAR, x = (W - w) / 2, rects = {}, C = UITheme.colors;
        const worn = data.BACKGROUNDS?.[selections.backgroundIdx]?.equipment || {}, keep = data.KEEPSAKES?.[selections.keepsakeIdx] || {};
        const gear = SLOTS.map(([slot, label]) => ({ def: ItemDefinitions[worn[slot]], label, qty: 1 })).filter(i => i.def);
        const bag = (keep.items || (keep.itemId ? [{ id: keep.itemId, qty: 1 }] : [])).map(i => ({ def: ItemDefinitions[i.id], qty: i.qty || 1 })).filter(i => i.def);
        const gap = 14, perRow = Math.floor((w - pad * 2 + gap) / (icon + gap));
        const HEAD = 56, wornH = icon + 30;
        ui.drawPanel(x, y, w, h, GLASS);
        const head = (text, note, top) => {
            ui.drawText(text, x + pad, top + 34, FONT.kicker, C.textHighlight, 'left', 'alphabetic', undefined, 3);
            if (note) ui.drawText(note, x + w - pad, top + 34, FONT.extra, C.textMuted, 'right');
            ui.drawRule(x + pad, top + 46, w - pad * 2, C.borderHighlight, 'left');
        };
        const none = (text, top) => ui.drawText(text, x + pad, top + 22, FONT.extra, C.textMuted, 'left');

        head('STARTING EQUIPMENT', '', y);
        let top = y + HEAD;
        if (!gear.length) none('Nothing but the clothes on your back', top);
        const step = gear.length > 1 ? Math.min(110, (w - pad * 2 - icon) / (gear.length - 1)) : 0;
        gear.forEach((item, i) => {
            const ix = Math.round(x + pad + i * step);
            this._drawItem(ui, item, ix, top, icon, rects, state);
            ui.drawText(item.label, ix + icon / 2, top + icon + 21, FONT.extra, C.textMuted, 'center');
        });
        top += wornH - 6;
        head('IN THE BAG', bag.length ? keep.label : '', top);
        top += HEAD;
        if (!bag.length) none('Empty: choose a keepsake to set out with more', top);
        bag.forEach((item, i) => this._drawItem(ui, item, x + pad + (i % perRow) * (icon + gap), top + Math.floor(i / perRow) * (icon + 10), icon, rects, state));
        return rects;
    }

    /** One item at its own size, with how many there are; `rects` gets its place. */
    _drawItem(ui, { def, qty }, ix, iy, size, rects, { mouse, inputMode }) {
        ui.drawRect(ix, iy, size, size, 'rgba(0, 0, 0, 0.45)', true);
        ui.drawItemIcon(this.loader, def, ix, iy, size);
        const r = rects[`ITEM_${Object.keys(rects).length}`] = { x: ix, y: iy, w: size, h: size, defId: def.id }, on = inputMode !== 'keyboard' && !!statAt({ r }, mouse);
        ui.drawRect(ix + 0.5, iy + 0.5, size - 1, size - 1, on ? UITheme.colors.states.highlightBorder : 'rgba(226, 218, 200, 0.14)', false);
        if (qty > 1) {
            ui.ctx.save();
            ui.ctx.shadowColor = '#000';
            ui.ctx.shadowBlur = 4;
            ui.drawText(String(qty), ix + size - 4, iy + size - 5, '600 17px "Barlow", system-ui, sans-serif', UITheme.colors.textOnIcon, 'right');
            ui.ctx.restore();
        }
    }

    /** The figure as it walks the world, on a plate ending at y = bottom. Returns where the plate starts. */
    _drawWalker(ui, sheetKey, x, bottom, w, now) {
        const sheet = this.loader.get(sheetKey), { frameW, frameH, frames, row, fps, scale } = this.sprite;
        if (!sheet) return bottom;
        const h = frameH * scale, top = bottom - h;
        ui.drawPanel(x, top, w, h, 'rgba(0, 0, 0, 0.35)');
        ui.drawText('In the world', x + 20, top + 34, '400 21px "Barlow", system-ui, sans-serif', UITheme.colors.textMuted, 'left');
        const f = Math.floor((now / 1000) * fps) % frames, ctx = ui.ctx;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet, f * frameW, row * frameH, frameW, frameH, Math.round(x + w / 2 - (frameW * scale) / 2), top, frameW * scale, h);
        ctx.restore();
        return top;
    }

    // ========================================================
    // THE FOOT OF THE SCREEN
    // ========================================================
    _drawFoot(ui, W, H, focusId) {
        const h = 72, w = 360, x = W - M - w, y = H - M - h + 6;
        this.hotspots.push({ id: "BTN_START", x, y, w, h });
        ui.drawPanel(x, y, w, h, 'rgba(30, 24, 10, 0.85)');
        ui.drawButton(x, y, w, h, "Begin", ui.flags("BTN_START", focusId), { font: UITheme.fonts.medium, color: UITheme.colors.states.highlightText, tracking: 5 });
        ui.drawText('Up / Down  choose      Left / Right  change      Enter  edit', W / 2, y + h / 2 + 8, FONT.keys, UITheme.colors.textMuted, 'center');
    }

    /* A new world started together: this player's character is made, the others are still making theirs. The screen dims and says who is
       left; nothing can be clicked (Esc leaves the world). */
    _drawWaiting(ui, W, H, waiting) {
        this.hotspots = [];
        ui.drawRect(0, 0, W, H, 'rgba(0, 0, 0, 0.78)', true);
        const cy = H / 2;
        ui.drawStyled('title', 'Your character is ready', W / 2, cy - 60);
        const who = waiting.waitingFor && waiting.waitingFor.length ? `Waiting for ${waiting.waitingFor.join(', ')} (${waiting.ready} of ${waiting.total} ready)` : 'Everyone is ready…';
        ui.drawText(who, W / 2, cy + 10, UITheme.fonts.body, UITheme.colors.textMain, 'center');
        ui.drawText('When everyone has made a character, you will all play the prologue together.', W / 2, cy + 64, UITheme.fonts.small, UITheme.colors.textMuted, 'center');
    }

    getDescription({ currentStep, selections, data, isEditingName, isEditingSeed, locked }) {
        if (!data) return "";
        if (locked && locked[currentStep] !== undefined) return "You are joining someone else's world: its difficulty, cheats and seed are the host's, the same for everyone in it.";

        if (currentStep === 'name') return isEditingName ? "Type your name using the keyboard.\nPress Enter to confirm." : "Select to edit your character's name.";
        if (currentStep === 'seed') return isEditingSeed ? "Type a custom world seed.\nPress Enter to confirm." : "Leave blank to spawn in a completely random world, or set a seed to share layouts with friends.";
        if (currentStep === 'start') return "Finalize your choices and venture forth into the unknown.";

        if (currentStep === 'background') {
            const bg = data.BACKGROUNDS?.[selections.backgroundIdx];
            if (!bg) return '';
            const spells = Object.entries(bg.insights || {}).flatMap(([el, rank]) => spellsAt(el, rank)).map(id => AbilityDefinitions[id].name);
            return bg.build ? `Best for: ${bg.build}${spells.length ? `\nKnows: ${spells.join(', ')}` : ''}\n \n${bg.desc}` : bg.desc;
        }
        if (currentStep === 'origin') return data.ORIGINS?.[selections.originIdx]?.label ? data.ORIGINS[selections.originIdx].desc : "";
        if (currentStep === 'appearance') return "Choose the physical form you shall take in this realm.";
        if (currentStep === 'sex') return "Male or female: every look has both.";
        if (currentStep === 'keepsake') return data.KEEPSAKES?.[selections.keepsakeIdx]?.desc;
        if (currentStep === 'companion') return data.COMPANIONS?.[selections.companionIdx]?.desc;
        if (currentStep === 'trait') return data.TRAITS?.[selections.traitIdx]?.desc;
        if (currentStep === 'difficulty') return data.DIFFICULTIES?.[selections.difficultyIdx]?.desc;
        if (currentStep === 'cheats') return data.CHEATS?.[selections.cheatsIdx]?.desc;

        return "";
    }
}
