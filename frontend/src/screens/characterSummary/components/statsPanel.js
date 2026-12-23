import { UITheme } from '../../../ui/UITheme.js';
import { TYPE_ICONS, STAT_ICONS, HEADER_ICONS, drawCellIcon } from '../../../ui/statIcons.js';
import { CorruptionSystem } from '../../../../../shared/characters/corruptionSystem.js';
import { Formatting } from '../../../../../shared/core/formatting.js';

/* each combat stat's picture: the recoveries share their resource's */
const COMBAT_ICONS = {
    speed: STAT_ICONS.speed, critChance: STAT_ICONS.critical, critMultiplier: STAT_ICONS.critical, accuracy: STAT_ICONS.accuracy,
    evasion: STAT_ICONS.evasion, hpRecovery: STAT_ICONS.hp, staminaRecovery: STAT_ICONS.stamina, insightRecovery: STAT_ICONS.insight,
    corruption: TYPE_ICONS.dark
};

export class StatsPanel {
    constructor(ui, loader = null) {
        this.ui = ui;
        this.loader = loader;
        this.statRects = {}; // attribute / stat id -> { x, y, w, h } of its cell, from the last render (the renderer hit-tests them to explain the one under the mouse)
    }

    // compact: the rows packed a little closer (under the game menu's tabs the column starts lower, and the bottom still belongs to the Back button)
    render(member, stats, x, y, w, compact = false) {
        this.statRects = {};
        this.rowPitch = compact ? 30 : 31;
        let currentY = y;
        const rowHeight = compact ? 32 : 34; // (a little tighter than before: the bottom-left corner of this column belongs to the Back button)

        // ==========================================
        // 1. ATTRIBUTES SECTION
        // ==========================================
        this.ui.drawStyled('heading', 'Attributes', x, currentY);
        
        // --- Gothic Flourish Header ---
        currentY += 19;
        this.ui.drawLineWithGothicFlourish(x, currentY, w, UITheme.colors.borderHighlight);
        currentY += 28; // Space between line and content

        const attrs = member.attributes || {};
        const attrKeys = Object.keys(attrs);

        if (attrKeys.length > 0) {
            const colWidth = w / 2;
            const numRows = Math.ceil(attrKeys.length / 2);

            attrKeys.forEach((key, i) => {
                const col = i % 2;
                const row = Math.floor(i / 2);
                
                const itemX = x + (col * colWidth);
                const itemY = currentY + (row * rowHeight);
                this.statRects[key] = { x: itemX - 12, y: itemY - 26, w: colWidth - 12, h: rowHeight };

                const baseVal = attrs[key];
                const finalVal = stats[key];
                
                const displayVal = (finalVal !== undefined) ? finalVal : baseVal;
                const isBuffed = displayVal > baseVal;
                const isDebuffed = displayVal < baseVal;

                let valColor = UITheme.colors.textMain;
                if (isBuffed) valColor = UITheme.colors.success; // Estus Gold for buffs
                if (isDebuffed) valColor = UITheme.colors.failure; // Dark Crimson for debuffs

                const label = Formatting.getAbbreviation(key);
                
                this.ui.drawStyled('label', label, itemX, itemY);
                this.ui.drawText(displayVal.toString(), itemX + 72, itemY, UITheme.fonts.mono, valColor, "left");
            });
            currentY += (numRows * rowHeight);
        } else {
            this.ui.drawStyled('empty', 'None', x, currentY, { align: 'left' });
            currentY += rowHeight;
        }

        currentY += 34;

        // ==========================================
        // 2. COMBAT & RECOVERY STATS SECTION
        // ==========================================
        this.ui.drawStyled('heading', 'Combat Stats', x, currentY);
        currentY += 19;
        this.ui.drawLineWithGothicFlourish(x, currentY, w, UITheme.colors.borderHighlight);
        currentY += 28;

        const speed = stats.speed || member.attributes?.speed || 0;
        const critChance = (stats.critChance || 0) * 100;
        const critMult = (stats.critMultiplier !== undefined) ? stats.critMultiplier : 1.5;
        const accuracy = stats.accuracy !== undefined ? stats.accuracy : 100;
        const evasion = stats.evasion !== undefined ? stats.evasion : 100;
        
        const hpRec = stats.hpRecovery || 0;
        const staRec = stats.staminaRecovery || 0;
        const insRec = stats.insightRecovery || 0;
        const corruption = stats.corruption || 0;

        const combatStats = [
            { id: "speed", label: "SPD", val: `${speed}` },
            { id: "critChance", label: "CRT %", val: `${critChance.toFixed(0)}%` },
            { id: "hpRecovery", label: "HP REC", val: hpRec > 0 ? `${hpRec}` : `${hpRec}` },
            { id: "critMultiplier", label: "CRT DMG", val: `${critMult}` },
            { id: "staminaRecovery", label: "STA REC", val: staRec > 0 ? `${staRec}` : `${staRec}` },
            { id: "accuracy", label: "ACC", val: `${accuracy}%` },   // (100% is normal: set against the target's evasion)
            { id: "insightRecovery", label: "INS REC", val: insRec > 0 ? `${insRec}` : `${insRec}` },
            { id: "evasion", label: "EVA", val: `${evasion}%` },
            { id: "corruption", label: "COR", val: `${corruption}%` }
        ].filter(stat => stat.id !== "corruption" || CorruptionSystem.isRevealed());   // corruption is a secret until act 2 (CORRUPTION.REVEAL_ACT: Darius)

        const colWidth = w / 2;
        const numRows = Math.ceil(combatStats.length / 2);

        combatStats.forEach((stat, i) => {
            if (!stat.label) return;
            const col = i % 2;
            const row = Math.floor(i / 2);
            
            const itemX = x + (col * colWidth);
            const itemY = currentY + (row * rowHeight);
            this.statRects[stat.id] = { x: itemX - 12, y: itemY - 26, w: colWidth - 12, h: rowHeight };

            drawCellIcon(this.ui, this.loader, COMBAT_ICONS[stat.id], itemX, itemY - 21, 26);
            this.ui.drawStyled('label', stat.label, itemX + 32, itemY);
            this.ui.drawStyled('value', stat.val, itemX + 160, itemY, { font: UITheme.fonts.monoSmall });
        });

        currentY += (numRows * rowHeight) + 16;

        // ==========================================
        // 3. RESISTANCE TABLE
        // ==========================================
        this._drawResistanceTable(stats, x, currentY, w);
    }

    _drawResistanceTable(stats, x, y, w) {
        let currentY = y;
        
        const colType = x;
        const colAtk = x + (w * 0.45);
        const colDef = x + (w * 0.65);
        const colRes = x + (w * 0.85);

        this.ui.drawStyled('tableHeader', 'Type', colType, currentY);
        this.ui.drawStyled('tableHeader', 'Atk', colAtk, currentY, { color: UITheme.colors.attack, align: 'center' });
        this.ui.drawStyled('tableHeader', 'Def', colDef, currentY, { color: UITheme.colors.defense, align: 'center' });
        this.ui.drawStyled('tableHeader', 'Res', colRes, currentY, { color: UITheme.colors.resistance, align: 'center' });
        for (const [key, cx] of [['atk', colAtk], ['def', colDef], ['res', colRes]]) drawCellIcon(this.ui, this.loader, HEADER_ICONS[key], cx - 50, currentY - 20, 24);
        
        currentY += 19;
        this.ui.drawLineWithGothicFlourish(x, currentY, w, UITheme.colors.borderHighlight);
        currentY += 28;

        const types = [
            "blunt", "slash", "pierce", 
            "fire", "ice", "lightning", "water", 
            "earth", "wind", "light", "dark", "arcane"
        ];

        types.forEach((type) => {
            const atk = (stats.attack || {})[type] || 0;
            const defense = (stats.defense || {})[type] || 0;
            const res = (stats.resistance || {})[type] || 0;

            if (atk === 0 && defense === 0 && res === 0) return;

            // each figure explains itself: 'attack:fire', 'defense:fire', 'resistance:fire'
            const cellW = w * 0.2;
            this.statRects[`attack:${type}`] = { x: colAtk - cellW / 2, y: currentY - 22, w: cellW, h: this.rowPitch };
            this.statRects[`defense:${type}`] = { x: colDef - cellW / 2, y: currentY - 22, w: cellW, h: this.rowPitch };
            this.statRects[`resistance:${type}`] = { x: colRes - cellW / 2, y: currentY - 22, w: cellW, h: this.rowPitch };

            const label = Formatting.getAbbreviation(type);
            drawCellIcon(this.ui, this.loader, TYPE_ICONS[type], colType, currentY - 21, 26);
            this.ui.drawText(label, colType + 34, currentY, UITheme.fonts.monoSmall, UITheme.colors.textMuted, "left");

            const formatVal = (val, color) => {
                const display = val > 0 ? `${val}` : "-";
                const displayColor = val > 0 ? color : UITheme.colors.textMuted;
                return { text: display, color: displayColor };
            };

            // ATK (Target Red)
            const atkData = formatVal(atk, UITheme.colors.attack);
            this.ui.drawText(atkData.text, colAtk, currentY, UITheme.fonts.monoSmall, atkData.color, "center");

            // DEF (Insight Blue)
            const defData = formatVal(defense, UITheme.colors.defense);
            this.ui.drawText(defData.text, colDef, currentY, UITheme.fonts.monoSmall, defData.color, "center");

            // RES (Text Main)
            const resData = (res !== 0) ? { text: `${(res * 100).toFixed(0)}%`, color: UITheme.colors.textMain } : { text: "-", color: UITheme.colors.textMuted };
            this.ui.drawText(resData.text, colRes, currentY, UITheme.fonts.monoSmall, resData.color, "center");

            currentY += this.rowPitch;
        });
    }
}