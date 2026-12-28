import { UITheme } from '../../ui/UITheme.js';
import { CanvasUI } from '../../ui/canvasUI.js';
import { COLUMN, drawTitleStage, drawStageWords, wordBox } from '../../ui/titleStage.js';
import { drawGraphicsNotice } from '../../ui/graphicsNotice.js';

const ROW_H = 78;   // a word of the menu (the column itself is ui/titleStage.js)
/* Where the eyes are in title_bg.webp, in screen units */
const EYES = { x: [921, 1001], y: 150, r: 92 };

export class TitleRenderer {
    constructor(canvas, config, loader) {
        this.canvas = canvas;
        this.config = config;
        this.loader = loader;
        this.glow = {};   // how lit each word of the menu is right now (0 to 1)
    }

    render(ctx, state, controller) {
        const ui = new CanvasUI(ctx);
        // The screen is drawn in 1920 x 1080 units whatever the pixel density (the context is already scaled for it), so these are not canvas.width
        const width = (this.config && this.config.CANVAS_WIDTH) || 1920;
        const height = (this.config && this.config.CANVAS_HEIGHT) || 1080;

        // 1. The painting, its smoke and embers, and the shade the menu stands on
        drawTitleStage(ctx, ui, this.loader, { width, height });

        // The helmed figure's eyes smoulder: a slow, uneven glow over the painted ones
        this._drawEyes(ctx, Date.now() / 1000);

        // 2. The menu: a column of words down the left, so the heroes in the middle and the name under them stay in full view
        const n = state.menuItems.length;
        const startY = Math.round(height * 0.46 - (n * ROW_H) / 2);
        drawStageWords(ui, state.menuItems, state.hoveredId, this.glow, { y: startY, rowH: ROW_H });
        const hitboxes = state.menuItems.map((item, index) => ({ id: item.id, ...wordBox(index, startY, ROW_H), zIndex: 10 }));

        // A short status line under the menu (e.g. "No saved game yet.")
        if (state.message) {
            ui.drawStyled('notice', state.message, COLUMN.x + 38, startY + n * ROW_H + 46, { kind: 'error', baseline: 'middle', font: UITheme.fonts.small });
        }

        // Who is playing (bottom-left corner)
        if (state.accountLabel) this._drawAccountLabel(ui, state.accountLabel, COLUMN.x, height - 48);

        // The graphics notice, in front of everything: while it is up, only its buttons can be clicked (ui/graphicsNotice.js)
        if (state.gpuNotice) {
            const noticeBoxes = drawGraphicsNotice(ctx, state.hoveredId);
            controller.updateHitboxes(noticeBoxes);
            return;
        }

        // 3. Update Controller Hitbox Cache
        controller.updateHitboxes(hitboxes);
    }

    // "Signed in as ...": a gold dot and the words, bright enough to read on the shade behind them
    _drawAccountLabel(ui, text, x, y) {
        const ctx = ui.ctx;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#e0b84a';
        ctx.beginPath();
        ctx.arc(x + 1, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ui.drawText(text, x + 24, y + 1, '500 26px "Barlow", system-ui, sans-serif', '#f0d894', 'left', 'middle');
        ctx.restore();
    }

    /** The red glow of the eyes painted into the background, breathing. */
    _drawEyes(ctx, t) {
        const a = 0.30 + 0.16 * Math.sin(t * 1.3) + 0.07 * Math.sin(t * 3.7);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const x of EYES.x) {
            const g = ctx.createRadialGradient(x, EYES.y, 0, x, EYES.y, EYES.r);
            g.addColorStop(0, `rgba(255, 70, 40, ${a})`);
            g.addColorStop(0.35, `rgba(200, 24, 16, ${a * 0.45})`);
            g.addColorStop(1, 'rgba(160, 10, 10, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - EYES.r, EYES.y - EYES.r, EYES.r * 2, EYES.r * 2);
        }
        ctx.restore();
    }
}
