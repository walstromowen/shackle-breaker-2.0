import { drawStatGrid, drawDamageTable, drawSection, damageRows, ATTRIBUTES, COMBAT_STATS } from '../../../ui/statDisplay.js';
import { CorruptionSystem } from '../../../../../shared/characters/corruptionSystem.js';

/* The STATS tab of the character screen: attributes, combat stats and the damage table, drawn with ui/statDisplay.js like every other screen's. */
export class StatsPanel {
    constructor(ui, loader = null) {
        this.ui = ui;
        this.loader = loader;
        this.statRects = {}; // attribute / stat id -> { x, y, w, h } of its cell, from the last render (the renderer hit-tests them to explain the one under the mouse)
    }

    // compact: the rows packed a little closer (under the game menu's tabs the column starts lower, and the bottom still belongs to the Back button)
    render(member, stats, x, y, w, compact = false) {
        const rects = this.statRects = {};
        const rowH = compact ? 32 : 34;

        const attrs = member.attributes || {};
        let cy = drawSection(this.ui, 'Attributes', x, y, w);
        cy = drawStatGrid(this.ui, this.loader, ATTRIBUTES.filter(id => id in attrs || id in stats)
            .map(id => ({ id, value: stats[id] ?? attrs[id], base: attrs[id] })), x, cy, w, { rowH, rects, gap: 14 });   // (gold when gear or a trait raises it, red when lowered)

        cy = drawSection(this.ui, 'Combat Stats', x, cy + 20, w);
        const value = { speed: stats.speed || attrs.speed || 0, critMultiplier: stats.critMultiplier ?? 1.5, accuracy: stats.accuracy ?? 100, evasion: stats.evasion ?? 100 };
        cy = drawStatGrid(this.ui, this.loader, COMBAT_STATS
            .filter(id => id !== 'corruption' || CorruptionSystem.isRevealed())   // corruption is a secret until act 2 (CORRUPTION.REVEAL_ACT: Darius)
            .map(id => ({ id, value: value[id] ?? stats[id] ?? 0 })), x, cy, w, { rowH, rects, gap: 14 });

        drawDamageTable(this.ui, this.loader, damageRows(stats), x, cy + 10, w, { rowH: compact ? 30 : 31, rects });
    }
}
