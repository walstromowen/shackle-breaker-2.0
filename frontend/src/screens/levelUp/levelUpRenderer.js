import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawStatTooltip, layoutStatTooltip, statAt } from '../../ui/statTooltip.js';
import { helpOptionsFor, getStatDescription, trimNumber } from '../../../../shared/characters/statDescriptions.js';
import { rollModifier, formatModifier } from '../../../../shared/story/encounterRolls.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { Formatting } from '../../../../shared/core/formatting.js';
import { isCursed, drawCursedPortrait } from '../../ui/curseOverlay.js';
import { CorruptionSystem } from '../../../../shared/characters/corruptionSystem.js';
import { nextPointRate } from '../../../../shared/characters/attributeCaps.js';
import { menuTop } from '../../ui/menuTabs.js';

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
        drawStatTooltip(this.ui, attr, block, { ...opts, at: { x: block.x, y: Math.max(top, Math.min(block.y - lay.h - 34, top + 40)) } });   // (above the ROLL heading)
    }

    _renderCharacterColumn(member, availablePoints, pendingAllocations, hoveredId, selectedId, x, y, w, h) {
        const TITLE_Y = y + this.layout.titleOffsetY;
        const CONTENT_START_Y = TITLE_Y + this.layout.contentOffsetY;
        const centerX = x + (w / 2);

        const titleStr = member.name || "Level Up";
        this.ctx.font = UITheme.text.columnLabel.font;
        const titleWidth = this.ctx.measureText(titleStr).width;

        this.ui.drawStyled('columnLabel', titleStr, centerX, TITLE_Y);
        const lvlText = `Level ${member.level || 1} ${member.class || ''}`;
        this.ui.drawStyled('columnLabel', lvlText, centerX + (titleWidth / 2) + 20, TITLE_Y, { align: 'left', upper: false });
        this.ui.drawLineWithGothicFlourish(centerX - 120, TITLE_Y + 29, 240, UITheme.colors.borderHighlight);

        let currentY = CONTENT_START_Y;

        const pointsColor = availablePoints > 0 ? UITheme.colors.success : UITheme.colors.textMuted;
        this.ui.drawStyled('heading', `Unspent Points: ${availablePoints}`, centerX, currentY, { color: pointsColor, align: 'center' });
        currentY += 40;

        const pSize = this.layout.portraitSize;
        const portraitX = Math.floor(centerX - (pSize / 2));
        this._portraitTop = currentY - 18;   // (the attribute help card may sit from here down to the rows: see _drawStatHelp)
        const img = this.loader.get(member.spritePortrait);

        this.ui.drawLancetArchedPanel(portraitX, currentY, pSize, pSize * 1.25, UITheme.colors.bgScale[2], UITheme.colors.borderHighlight);

        if (img) {
            const scaledSize = Math.round(pSize * 256 / 224);   // 128 px drawn at 2x in the full-size frame
            const centeredX = portraitX + (pSize / 2) - (scaledSize / 2);
            const centeredY = currentY + ((pSize * 1.25) / 2) - (scaledSize / 2);
            if (isCursed(member)) drawCursedPortrait(this.ui.ctx, img, 0, 0, 128, 128, centeredX, centeredY, scaledSize, scaledSize);
            else this.ui.drawSprite(img, 0, 0, 128, 128, centeredX, centeredY, scaledSize, scaledSize);
        } else {
            this.ui.drawText("?", centerX, currentY + (pSize * 0.7), UITheme.fonts.header, UITheme.colors.textMuted, "center");
        }

        currentY += (pSize * 1.25) + 36;

        const attributes = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
        const startX = centerX - (this.layout.attrBlockWidth / 2);
        this._attrRects = {};
        // all five rows as one block (the help card for them sits over the Projected Stats panel: see _drawStatHelp)
        this._attrBlock = { x: startX - 24, y: currentY, w: this.layout.attrBlockWidth + 48, h: attributes.length * this.layout.attrRowHeight };

        // The ROLL column: what each attribute adds to an encounter's d20 skill check on this difficulty (shared/story/encounterRolls.js), and what
        // it will add with the points being spent (rolls use the character's own points, which is what this screen raises)
        const difficulty = gameState.difficulty || 'normal';
        const ROLL_X = startX + 618;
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

            if (index % 2 === 0) {
                this.ui.drawRect(startX - 24, rowY, this.layout.attrBlockWidth + 48, this.layout.attrRowHeight, "rgba(255, 255, 255, 0.02)", true);
            }

            this.ui.drawStyled('body', Formatting.capitalize(attr), startX, textY);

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

        let currentY = CONTENT_START_Y;
        const startX = x + this.layout.p;
        const colW = w - (this.layout.p * 2);
        this._statRects = {}; // stat id -> rect, so hovering a projected stat can say what it is (see _drawStatHelp)

        this.ui.drawStyled('heading', 'Vitals', startX, currentY);
        currentY += 10;
        this.ui.drawLineWithGothicFlourish(startX, currentY, colW, UITheme.colors.borderHighlight);
        currentY += 30;

        currentY = this._drawStatDiffRow("Max HP", currentStats.maxHp?.total, previewStats.maxHp?.total, startX, currentY, colW, 36, 'maxHp');
        currentY = this._drawStatDiffRow("Max STM", currentStats.maxStamina?.total, previewStats.maxStamina?.total, startX, currentY, colW, 36, 'maxStamina');
        currentY = this._drawStatDiffRow("Max INS", currentStats.maxInsight?.total, previewStats.maxInsight?.total, startX, currentY, colW, 36, 'maxInsight');
        currentY += 10;

        this.ui.drawStyled('heading', 'Combat Stats', startX, currentY);
        currentY += 10;
        this.ui.drawLineWithGothicFlourish(startX, currentY, colW, UITheme.colors.borderHighlight);
        currentY += 30;

        const combatStats = [
            { id: "speed", label: "SPD", c: currentStats.speed, p: previewStats.speed },
            { id: "critChance", label: "CRT %", c: (currentStats.critChance || 0)*100, p: (previewStats.critChance || 0)*100, isPct: true },
            { id: "hpRecovery", label: "HP REC", c: currentStats.hpRecovery, p: previewStats.hpRecovery },
            { id: "critMultiplier", label: "CRT DMG", c: currentStats.critMultiplier, p: previewStats.critMultiplier },
            { id: "staminaRecovery", label: "STM REC", c: currentStats.staminaRecovery, p: previewStats.staminaRecovery },
            { id: "accuracy", label: "ACC", c: currentStats.accuracy, p: previewStats.accuracy, isPct: true },
            { id: "insightRecovery", label: "INS REC", c: currentStats.insightRecovery, p: previewStats.insightRecovery },
            { id: "evasion", label: "EVA", c: currentStats.evasion, p: previewStats.evasion, isPct: true },
            { id: "corruption", label: "COR", c: currentStats.corruption, p: previewStats.corruption, isPct: true }
        ].filter(stat => stat.id !== "corruption" || CorruptionSystem.isRevealed());   // corruption is a secret until act 2 (CORRUPTION.REVEAL_ACT: Darius)

        const cColW = colW / 2;
        const rowH = 32;
        combatStats.forEach((stat, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const itemX = startX + (col * cColW);
            const itemY = currentY + (row * rowH);
            this._statRects[stat.id] = { x: itemX - 12, y: itemY - 24, w: cColW - 12, h: rowH };

            let cVal = stat.c !== undefined ? stat.c : 0;
            let pVal = stat.p !== undefined ? stat.p : 0;
            let cStr = stat.isPct ? `${cVal.toFixed(0)}%` : cVal.toString();
            let pStr = stat.isPct ? `${pVal.toFixed(0)}%` : pVal.toString();

            this.ui.drawStyled('label', stat.label, itemX, itemY);
            this.ui.drawStyled('value', cStr, itemX + 145, itemY);

            if (cVal !== pVal) {
                let arrowColor = (pVal > cVal) ? UITheme.colors.success : UITheme.colors.failure;
                this.ctx.font = UITheme.fonts.mono;
                const cWidth = this.ctx.measureText(cStr).width;
                const arrowX = itemX + 145 + cWidth + 12;
                this.ui.drawArrow(arrowX, itemY - 8, 6, 'right', arrowColor);
                this.ui.drawText(pStr, arrowX + 15, itemY, UITheme.fonts.mono, arrowColor, "left");
            }
        });

        currentY += (Math.ceil(combatStats.length / 2) * rowH) + 16;
        this._drawProjectedResistanceTable(currentStats, previewStats, startX, currentY, colW);
    }

    _drawStatDiffRow(label, curr = 0, prev = 0, x, y, w, rowH = 48, id = null) {
        if (id) this._statRects[id] = { x: x - 12, y: y - 26, w: w * 0.6, h: rowH };
        this.ui.drawStyled('label', label, x, y);
        const valX = x + (w * 0.4);
        this.ui.drawStyled('value', curr.toString(), valX, y, { align: 'right' });

        if (curr !== prev) {
            let arrowColor = (prev > curr) ? UITheme.colors.success : UITheme.colors.failure;
            const arrowX = valX + 25;
            this.ui.drawArrow(arrowX, y - 8, 8, 'right', arrowColor);
            this.ui.drawText(prev.toString(), arrowX + 20, y, UITheme.fonts.mono, arrowColor, "left");
        }
        return y + rowH;
    }

    _drawProjectedResistanceTable(cStats, pStats, x, y, w) {
        let currentY = y;
        const colType = x;
        const colAtk = x + (w * 0.35);
        const colDef = x + (w * 0.60);
        const colRes = x + (w * 0.85);

        this.ui.drawStyled('tableHeader', 'Type', colType, currentY);
        this.ui.drawStyled('tableHeader', 'Atk', colAtk, currentY, { color: UITheme.colors.attack, align: 'center' });
        this.ui.drawStyled('tableHeader', 'Def', colDef, currentY, { color: UITheme.colors.defense, align: 'center' });
        this.ui.drawStyled('tableHeader', 'Res', colRes, currentY, { color: UITheme.colors.resistance, align: 'center' });
        currentY += 10;
        this.ui.drawLineWithGothicFlourish(x, currentY, w, UITheme.colors.border);
        currentY += 30;

        const types = ["blunt", "slash", "pierce", "fire", "ice", "lightning", "water", "earth", "wind", "light", "dark", "arcane"];
        const rowH = 29;

        types.forEach((type) => {
            const cAtk = (cStats.attack || {})[type] || 0;
            const pAtk = (pStats.attack || {})[type] || 0;
            const cDef = (cStats.defense || {})[type] || 0;
            const pDef = (pStats.defense || {})[type] || 0;
            const cRes = (cStats.resistance || {})[type] || 0;
            const pRes = (pStats.resistance || {})[type] || 0;

            if (pAtk === 0 && pDef === 0 && pRes === 0 && cAtk === 0 && cDef === 0 && cRes === 0) return;

            // each figure explains itself: 'attack:fire', 'defense:fire', 'resistance:fire'
            const cellW = w * 0.25;
            this._statRects[`attack:${type}`] = { x: colAtk - cellW / 2, y: currentY - 22, w: cellW, h: rowH };
            this._statRects[`defense:${type}`] = { x: colDef - cellW / 2, y: currentY - 22, w: cellW, h: rowH };
            this._statRects[`resistance:${type}`] = { x: colRes - cellW / 2, y: currentY - 22, w: cellW, h: rowH };

            const label = Formatting.getAbbreviation(type);
            this.ui.drawText(label, colType, currentY, UITheme.fonts.monoSmall, UITheme.colors.textMuted, "left");

            const drawCell = (curr, prev, xPos, defaultColor, isPct = false) => {
                if (prev === 0 && curr === 0) {
                    this.ui.drawText("-", xPos, currentY, UITheme.fonts.monoSmall, UITheme.colors.textMuted, "center");
                    return;
                }
                const cStr = isPct ? `${(curr * 100).toFixed(0)}%` : `${curr}`;
                const pStr = isPct ? `${(prev * 100).toFixed(0)}%` : `${prev}`;

                if (curr === prev) {
                    this.ui.drawText(cStr, xPos, currentY, UITheme.fonts.monoSmall, defaultColor, "center");
                } else {
                    let arrowColor = (prev > curr) ? UITheme.colors.success : UITheme.colors.failure;
                    this.ctx.font = UITheme.fonts.monoSmall;
                    const cWidth = this.ctx.measureText(cStr).width;
                    const pWidth = this.ctx.measureText(pStr).width;
                    const arrowSize = 6;
                    const space = 8;
                    const totalWidth = cWidth + space + (arrowSize * 2) + space + pWidth;
                    const startX = xPos - (totalWidth / 2);

                    this.ui.drawStyled('value', cStr, startX, currentY, { font: UITheme.fonts.monoSmall });
                    const arrowX = startX + cWidth + space + arrowSize;
                    this.ui.drawArrow(arrowX, currentY - 8, arrowSize, 'right', arrowColor);
                    this.ui.drawText(pStr, arrowX + arrowSize + space, currentY, UITheme.fonts.monoSmall, arrowColor, "left");
                }
            };

            drawCell(cAtk, pAtk, colAtk, UITheme.colors.attack);
            drawCell(cDef, pDef, colDef, UITheme.colors.defense);
            drawCell(cRes, pRes, colRes, UITheme.colors.resistance, true);
            currentY += rowH;
        });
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