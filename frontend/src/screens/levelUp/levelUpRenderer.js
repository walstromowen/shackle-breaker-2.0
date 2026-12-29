import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawStatTooltip, layoutStatTooltip, statAt } from '../../ui/statTooltip.js';
import { helpOptionsFor, getStatDescription, trimNumber } from '../../../../shared/characters/statDescriptions.js';
import { rollModifier, formatModifier } from '../../../../shared/story/encounterRolls.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { COMBAT_STATS, damageRows, drawDamageTable, drawRowLine, drawSection, drawStatGrid, drawStatIcon, statName } from '../../ui/statDisplay.js';
import { isCursed, drawCursedPortrait } from '../../ui/curseOverlay.js';
import { CorruptionSystem } from '../../../../shared/characters/corruptionSystem.js';
import { nextPointRate } from '../../../../shared/characters/attributeCaps.js';
import { menuTop } from '../../ui/menuTabs.js';

const NAME_FONT = '600 56px "Cormorant Garamond", Georgia, serif', POINTS_FONT = '600 44px "Barlow", system-ui, sans-serif';

export class LevelUpRenderer {
    constructor(ctx, config, loader) {
        this.ctx = ctx;
        this.config = config;
        this.loader = loader;
        this.ui = new CanvasUI(ctx);
        this.hitboxes = [];

        this.layout = {
            p: 48, startY: 48, titleOffsetY: 64, contentOffsetY: 72,
            portraitSize: 224, attrRowHeight: 50, attrBlockWidth: 800,
            btnWidth: 216, btnHeight: 60, btnSpacing: 36
        };
    }

    render(state) {
        this.hitboxes = [];
        const { member, availablePoints, pendingAllocations, currentStats, previewStats, hoveredElement, selectedElementId } = state;

        if (!member) return;

        const w = this.ctx.canvas.width;
        const h = this.ctx.canvas.height;
        this.ui.clearScreen(w, h);
        // The one lit element: the controller gives the mouse hover in mouse mode and the keyboard cursor in keyboard mode,
        // so only one of them is ever set
        const hoveredId = (hoveredElement ? hoveredElement.id : null) || selectedElementId || null;

        // below the game menu's tabs while it is open (the panels' bottom edge stays put; the portrait is a little smaller to make room)
        this.layout.startY = Math.max(48, menuTop() + 8);
        // under the game menu's tabs the portrait keeps its full size (the same 256 px sprite as the character screen's);
        // the attribute rows give up the room instead
        this.layout.attrRowHeight = menuTop() ? 44 : 50;
        const { p, startY } = this.layout;
        const panelHeight = h - startY - 144;   // the bottom-left corner under the panels belongs to the Back button
        const halfW = Math.floor(w / 2);
        const colW = halfW - (p * 1.5);
        const leftColX = p;
        const rightColX = halfW + (p * 0.5);

        this.ui.drawPanel(leftColX, startY, colW, panelHeight, UITheme.colors.bgScale[0]);
        this.ui.drawPanel(rightColX, startY, colW, panelHeight, UITheme.colors.bgScale[1]);
        this._rightCol = { x: rightColX, y: startY, w: colW, h: panelHeight };

        this._renderCharacterColumn(
            member, availablePoints, pendingAllocations, hoveredId, selectedElementId, leftColX, startY, colW, panelHeight
        );
        this._renderStatsColumn(
            currentStats, previewStats, rightColX, startY, colW, panelHeight
        );
        this._drawActionButtons(
            availablePoints, pendingAllocations, hoveredId, selectedElementId, leftColX, startY + panelHeight, colW, this._attrRowsEndY
        );

        this._drawStatHelp(state, hoveredId);

        // Q / E: the other party members (beside the Back button)
        if (state.canSwitch) {
            const bb = UITheme.backButtonBox();
            this.ui.drawStyled('hint', 'Q / E: Previous / next character', bb.x + bb.w + 32, bb.y + bb.h / 2 + 6, { align: 'left' });
        }

        if (state.onLayoutUpdate) {
            state.onLayoutUpdate(this.hitboxes);
        }
    }

    // The card that says what the attribute under the mouse / the keyboard cursor does. The ADD_/SUB_ buttons name their attribute;
    // the rest of a row is found with the mouse position (keyboard mode has no mouse hover, so a stale pointer is ignored).
    _drawStatHelp(state, focusId) {
        let attr = null;
        const m = /^(?:ADD|SUB)_([A-Z]+)$/.exec(focusId || '');
        if (m) {
            attr = m[1].toLowerCase();
        } else if (!state.selectedElementId && state.mouse) {
            attr = Object.keys(this._attrRects || {}).find(k => {
                const r = this._attrRects[k];
                return state.mouse.x >= r.x && state.mouse.x <= r.x + r.w && state.mouse.y >= r.y && state.mouse.y <= r.y + r.h;
            }) || null;
        }
        const rect = attr && this._attrRects ? this._attrRects[attr] : null;
        if (!rect) {
            // not an attribute: one of the projected stats on the right (the card goes to its left, over the character column)
            const stat = !state.selectedElementId ? statAt(this._statRects, state.mouse) : null;
            if (stat) drawStatTooltip(this.ui, stat, this._statRects[stat], { placement: 'left', ...helpOptionsFor(state.member, gameState.difficulty || 'normal') });
            return;
        }
        // a compact card (what it is and what a point is worth: no notes or story line), a little see-through, over the portrait just above the
        // attribute rows: the one thing on this screen that does not change, so it hides neither the projected stats (which move as the points go
        // in) nor the + / - buttons and Reset / Confirm
        const block = this._attrBlock;
        const help = helpOptionsFor(state.member, gameState.difficulty || 'normal');
        const opts = { width: block.w, compact: true, plateAlpha: 0.86, ...help };
        const lay = layoutStatTooltip(this.ui, attr, opts);
        if (!lay) return;
        const top = this._portraitTop ?? (block.y - lay.h - 30);
        drawStatTooltip(this.ui, attr, block, { ...opts, at: { x: block.x, y: Math.max(top, Math.min(block.y - lay.h - 56, top + 20)) } });   // (above the points left and the columns' names)
    }

    _renderCharacterColumn(member, availablePoints, pendingAllocations, hoveredId, selectedId, x, y, w, h) {
        const TITLE_Y = y + this.layout.titleOffsetY;
        const CONTENT_START_Y = TITLE_Y + this.layout.contentOffsetY;
        const centerX = x + (w / 2);

        // who it is: the name, and under it the level and class, in the middle of the panel
        this.ui.drawText(member.name || 'Level Up', centerX, TITLE_Y, NAME_FONT, UITheme.colors.textMain, 'center', 'alphabetic', w - 96);
        this.ui.drawStyled('subtitle', [`Level ${member.level || 1}`, member.class].filter(Boolean).join('  \u00b7  '), centerX, TITLE_Y + 38);
        this.ui.drawLineWithGothicFlourish(centerX - 140, TITLE_Y + 62, 280, UITheme.colors.borderHighlight);
        let currentY = CONTENT_START_Y + 14;

        const pSize = this.layout.portraitSize;
        const portraitX = Math.floor(centerX - (pSize / 2));
        this._portraitTop = currentY - 18;   // (the attribute help card may sit from here down to the rows: see _drawStatHelp)
        const img = this.loader.get(member.spritePortrait);

        if (img) {
            const scaledSize = Math.round(pSize * 256 / 224);   // 128 px drawn at 2x in the full-size frame
            const centeredX = portraitX + (pSize / 2) - (scaledSize / 2);
            const centeredY = currentY + ((pSize * 1.25) / 2) - (scaledSize / 2);
            if (isCursed(member)) drawCursedPortrait(this.ui.ctx, img, 0, 0, 128, 128, centeredX, centeredY, scaledSize, scaledSize);
            else this.ui.drawSprite(img, 0, 0, 128, 128, centeredX, centeredY, scaledSize, scaledSize);
        } else {
            this.ui.drawText("?", centerX, currentY + (pSize * 0.7), UITheme.fonts.header, UITheme.colors.textMuted, "center");
        }

        currentY += (pSize * 1.25) + 46;

        const attributes = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
        const startX = centerX - (this.layout.attrBlockWidth / 2);
        this._attrRects = {};
        // all five rows as one block (the help card for them sits over the Projected Stats panel: see _drawStatHelp)
        this._attrBlock = { x: startX - 24, y: currentY, w: this.layout.attrBlockWidth + 48, h: attributes.length * this.layout.attrRowHeight };

        // The ROLL column: what each attribute adds to an encounter's d20 skill check on this difficulty (shared/story/encounterRolls.js), and what
        // it will add with the points being spent (rolls use the character's own points, which is what this screen raises)
        const difficulty = gameState.difficulty || 'normal';
        const ROLL_X = startX + 618;
        // what is left to spend, over the rows it is spent on, on the line of the columns' names
        const left = availablePoints > 0, pc = left ? UITheme.colors.textHighlight : UITheme.colors.textMuted;
        this.ui.drawText(`${availablePoints}`, startX - 8, currentY - 6, POINTS_FONT, pc, 'left');
        this.ctx.font = POINTS_FONT;
        this.ui.drawText(availablePoints === 1 ? 'point to spend' : 'points to spend', startX + 4 + this.ctx.measureText(`${availablePoints}`).width, currentY - 8, UITheme.fonts.small, left ? UITheme.colors.textMain : UITheme.colors.textMuted, 'left');
        this.ui.drawText('ROLL', ROLL_X, currentY - 8, UITheme.fonts.small, UITheme.colors.textMuted, 'center');
        // The PER POINT column: what the next point in each attribute adds to the stats (after the points already being added, and the soft caps:
        // see _pointGains). It changes as points go in, so it shows where a point now does the most.
        const GAIN_X = startX + 316;
        this.ui.drawText('PER POINT', GAIN_X, currentY - 8, UITheme.fonts.small, UITheme.colors.textMuted, 'left');
        const help = helpOptionsFor(member, difficulty);

        attributes.forEach((attr, index) => {
            const rowY = currentY + (index * this.layout.attrRowHeight);
            const textY = rowY + 32;
            // The whole row (name, number and both buttons) explains itself: see _drawStatHelp
            this._attrRects[attr] = { x: startX - 24, y: rowY, w: this.layout.attrBlockWidth + 48, h: this.layout.attrRowHeight };

            if (index < attributes.length - 1) {
                drawRowLine(this.ui, startX - 8, rowY + this.layout.attrRowHeight, this.layout.attrBlockWidth + 16);
            }

            drawStatIcon(this.ui, this.loader, attr, startX - 8, textY - 10, 34);
            this.ui.drawText(statName(attr), startX + 38, textY, UITheme.fonts.small, UITheme.colors.textMain);

            const currentVal = member.attributes?.[attr] || 0;
            const pendingVal = pendingAllocations[attr];

            this.ui.drawStyled('value', currentVal.toString(), startX + 224, textY, { align: 'center' });

            if (pendingVal > 0) {
                this.ui.drawText(`+${pendingVal}`, startX + 258, textY, UITheme.fonts.mono, UITheme.colors.success, "left");
            }

            // what the next point adds (after the points already being added)
            const gains = this._pointGains(attr, currentVal + (pendingVal || 0), help);
            this.ui.drawText(gains.text, GAIN_X, textY, UITheme.fonts.small, gains.max ? UITheme.colors.error : UITheme.colors.textMain, 'left');

            // encounter roll: now, and (when the pending points change it) after
            const rollNow = rollModifier(currentVal, difficulty), rollThen = rollModifier(currentVal + (pendingVal || 0), difficulty);
            if (rollThen === rollNow) {
                this.ui.drawText(formatModifier(rollNow), ROLL_X, textY, UITheme.fonts.mono, UITheme.colors.textMain, 'center');
            } else {
                const a = formatModifier(rollNow), b = formatModifier(rollThen);
                this.ctx.font = UITheme.fonts.mono;
                const aw = this.ctx.measureText(a).width, bw = this.ctx.measureText(b).width, gapW = 22;
                const x0 = ROLL_X - (aw + gapW + bw) / 2;
                this.ui.drawText(a, x0, textY, UITheme.fonts.mono, UITheme.colors.textMain, 'left');
                this.ui.drawArrow(x0 + aw + gapW / 2, textY - 8, 5, 'right', rollThen > rollNow ? UITheme.colors.success : UITheme.colors.failure);
                this.ui.drawText(b, x0 + aw + gapW, textY, UITheme.fonts.mono, rollThen > rollNow ? UITheme.colors.success : UITheme.colors.failure, 'left');
            }

            // --- SUB BUTTON (-) ---
            const canSub = pendingVal > 0;
            const subId = `SUB_${attr.toUpperCase()}`;
            this.ui.drawButton(startX + 676, rowY + 5, 40, 40, "-",
                this.ui.flags(subId, hoveredId, { disabled: !canSub }),
                { font: UITheme.fonts.bold, bg: "rgba(0,0,0,0.4)", color: UITheme.colors.textMain, inset: true });

            const subBox = { id: subId, x: startX + 676, y: rowY + 5, w: 40, h: 40 };
            if (!canSub) subBox.hoverSfx = 'none'; // no hover sound when it can't be used
            this.hitboxes.push(subBox);

            // --- ADD BUTTON (+) ---
            const canAdd = availablePoints > 0 && !gains.max;   // (not past the hard cap)
            const addId = `ADD_${attr.toUpperCase()}`;
            this.ui.drawButton(startX + 760, rowY + 5, 40, 40, "+",
                this.ui.flags(addId, hoveredId, { disabled: !canAdd }),
                { font: UITheme.fonts.bold, bg: "rgba(0,0,0,0.4)", color: UITheme.colors.success, inset: true });

            const addBox = { id: addId, x: startX + 760, y: rowY + 5, w: 40, h: 40 };
            if (!canAdd) addBox.hoverSfx = 'none'; // no hover sound when it can't be used
            this.hitboxes.push(addBox);
        });

        // where the attribute rows end: the Reset / Confirm buttons sit below this, inside the panel
        this._attrRowsEndY = currentY + attributes.length * this.layout.attrRowHeight;
    }

    /* What one more point in an attribute adds, from the attribute's own card rows (the same per-point numbers the calculator uses: statDescriptions.js)
       times what the next point is worth past the soft caps (attributeCaps.js; a beast is not capped): "+3 HP", "+1 ATK  +2 STM". MAX at the
       hard cap. Defense and recovery are left out to keep it to one short line; the Projected Stats panel shows them as the points go in. */
    _pointGains(attr, points, help) {
        const rate = help.enemyRules ? 1 : nextPointRate(points);
        if (rate === 0) return { text: 'MAX', max: true };
        const card = getStatDescription(attr, help);
        const per = (row) => { const m = row && /^\+([\d.]+) per point$/.exec(row.value); return m ? +m[1] * rate : 0; };
        const parts = [];
        const hp = per(card.rows.find(r => r.kind === 'hp' && /HP/.test(r.label)));
        if (hp) parts.push(`+${trimNumber(hp)} HP`);
        const atk = per(card.rows.find(r => r.kind === 'attack'));
        if (atk) parts.push(`+${trimNumber(atk)} ATK`);
        const stm = per(card.rows.find(r => r.label === 'Max stamina'));
        if (stm) parts.push(`+${trimNumber(stm)} STM`);
        const ins = per(card.rows.find(r => r.label === 'Max insight'));
        if (ins) parts.push(`+${trimNumber(ins)} INS`);
        return { text: parts.join('  ') || '-', max: false };
    }

    _renderStatsColumn(currentStats, previewStats, x, y, w, h) {
        if (!currentStats || !previewStats) return;

        const TITLE_Y = y + this.layout.titleOffsetY;
        const CONTENT_START_Y = TITLE_Y + this.layout.contentOffsetY;
        const centerX = x + (w / 2);

        this.ui.drawStyled('columnLabel', 'Projected Stats', centerX, TITLE_Y);
        this.ui.drawLineWithGothicFlourish(centerX - 120, TITLE_Y + 29, 240, UITheme.colors.borderHighlight);

        const startX = x + this.layout.p;
        const colW = w - (this.layout.p * 2);
        const rects = this._statRects = {}; // stat id -> rect, so hovering a projected stat can say what it is (see _drawStatHelp)
        const entry = (id, now, then) => ({ id, value: now ?? 0, next: then ?? 0 });   // "65 > 68" once points are going in

        let cy = drawSection(this.ui, 'Vitals', startX, CONTENT_START_Y, colW);
        cy = drawStatGrid(this.ui, this.loader, ['maxHp', 'maxStamina', 'maxInsight'].map(id => entry(id, currentStats[id]?.total, previewStats[id]?.total)),
            startX, cy, colW, { cols: 3, gap: 36, rects });

        cy = drawSection(this.ui, 'Combat Stats', startX, cy + 20, colW);
        cy = drawStatGrid(this.ui, this.loader, COMBAT_STATS
            .filter(id => id !== 'corruption' || CorruptionSystem.isRevealed())   // corruption is a secret until act 2 (CORRUPTION.REVEAL_ACT: Darius)
            .map(id => entry(id, currentStats[id], previewStats[id])), startX, cy, colW, { rowH: 32, gap: 48, rects });

        drawDamageTable(this.ui, this.loader, damageRows(currentStats, previewStats), startX, cy + 12, colW, { rowH: 30, at: [0.42, 0.67, 0.91], rects });
    }

    _drawActionButtons(availablePoints, pendingAllocations, hoveredId, selectedId, x, bottomY, w, rowsEndY) {
        const btnW = this.layout.btnWidth;
        const btnH = this.layout.btnHeight;
        const spacing = this.layout.btnSpacing;
        // below the attribute rows with a clear gap, and never closer than 28px to the panel's bottom edge
        const lowest = bottomY - btnH - 28;
        const btnY = Math.min(lowest, (rowsEndY || 0) + 36);
        const centerX = x + (w / 2);

        const hasPending = Object.values(pendingAllocations).some(v => v > 0);
        const startX = centerX - btnW - (spacing / 2);

        const drawBtn = (id, label, btnX, isClickable, defaultCol) => {
            this.ui.drawButton(btnX, btnY, btnW, btnH, label,
                this.ui.flags(id, hoveredId, { disabled: !isClickable }),
                { bg: "rgba(0,0,0,0.6)", color: defaultCol });

            const box = { id, x: btnX, y: btnY, w: btnW, h: btnH };
            if (!isClickable) box.hoverSfx = 'none'; // no hover sound when it can't be used
            this.hitboxes.push(box);
        };

        drawBtn('BTN_RESET', "Reset", startX, hasPending, hasPending ? UITheme.colors.textMain : UITheme.colors.textMuted);
        drawBtn('BTN_CONFIRM', "Confirm", startX + btnW + spacing, hasPending, hasPending ? UITheme.colors.success : UITheme.colors.textMuted);

        // Back: the same button, in the same bottom-left corner, as every other screen (it is still the BTN_CANCEL hitbox)
        const bb = UITheme.backButtonBox();
        this.ui.drawBackButton(hoveredId, bb, 'BTN_CANCEL');
        this.hitboxes.push({ id: 'BTN_CANCEL', x: bb.x, y: bb.y, w: bb.w, h: bb.h });
    }
}