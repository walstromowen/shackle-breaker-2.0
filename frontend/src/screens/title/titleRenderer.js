import { UITheme } from '../../ui/UITheme.js';
import { CanvasUI } from '../../ui/canvasUI.js';
import { drawEmbers } from '../../ui/particles/embers.js';
import { drawSmoke } from '../../ui/particles/smoke.js';
import { drawGraphicsNotice } from '../../ui/graphicsNotice.js';

/* The menu's column: its line, the room of a word (the whole of it can be clicked), and the lettering */
const MENU = { x: 104, w: 520, rowH: 78, font: '600 50px "Cormorant Garamond", Georgia, serif' };
/* Where the eyes are in title_bg.png, in screen units */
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

        // 1. Draw Fullscreen Background Image
        const bgImage = this.loader.getImage ? this.loader.getImage('title_bg') : this.loader.get('title_bg');
        if (bgImage) {
            ctx.drawImage(bgImage, 0, 0, width, height);
        } else {
            ui.clearScreen(width, height, false);   // the smoke is drawn just below
        }

        // Wisps of smoke drift through the clouds and along the ground, behind the menu
        drawSmoke(ctx, Date.now() / 1000, width, height);

        // Embers rise over the whole screen, behind the menu
        drawEmbers(ctx, Date.now() / 1000, 0, width, height, 1, undefined, 110, 1.7);   // thicker and bigger: the painted background is busy

        // The helmed figure's eyes smoulder: a slow, uneven glow over the painted ones
        this._drawEyes(ctx, Date.now() / 1000);

        // 2. The menu: a column of words down the left, on a shade that fades into the painting, so the heroes in the middle and the name
        // under them stay in full view. Nothing is boxed: the word the cursor is on slides out, turns to gold and gets a mark and a glow.
        const shade = ctx.createLinearGradient(0, 0, 820, 0);
        shade.addColorStop(0, 'rgba(4, 5, 8, 0.90)');
        shade.addColorStop(0.45, 'rgba(4, 5, 8, 0.62)');
        shade.addColorStop(1, 'rgba(4, 5, 8, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 820, height);

        const hitboxes = [];
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const dt = Math.min(0.1, (now - (this.lastDraw || now)) / 1000);
        this.lastDraw = now;
        const n = state.menuItems.length;
        const startY = Math.round(height * 0.46 - (n * MENU.rowH) / 2);

        // the hairline the words hang from
        const line = ctx.createLinearGradient(0, startY - 40, 0, startY + n * MENU.rowH + 40);
        line.addColorStop(0, 'rgba(194, 161, 79, 0)');
        line.addColorStop(0.5, 'rgba(194, 161, 79, 0.45)');
        line.addColorStop(1, 'rgba(194, 161, 79, 0)');
        ctx.fillStyle = line;
        ctx.fillRect(MENU.x, startY - 40, 1.5, n * MENU.rowH + 80);

        state.menuItems.forEach((item, index) => {
            const y = startY + index * MENU.rowH, cy = y + MENU.rowH / 2;
            const flags = ui.flags(item.id, state.hoveredId, { disabled: !!item.disabled });
            const lit = state.hoveredId === item.id;
            // 0 at rest, 1 with the cursor on it: eased, so moving down the menu flows
            const was = this.glow[item.id] || 0;
            const k = this.glow[item.id] = was + ((lit ? 1 : 0) - was) * Math.min(1, dt * 14);

            hitboxes.push({ id: item.id, x: MENU.x - 24, y, w: MENU.w, h: MENU.rowH, zIndex: 10 });

            ctx.save();
            if (k > 0.01) {
                const wash = ctx.createLinearGradient(MENU.x, 0, MENU.x + MENU.w - 24, 0);
                wash.addColorStop(0, `rgba(201, 166, 79, ${0.20 * k})`);
                wash.addColorStop(1, 'rgba(201, 166, 79, 0)');
                ctx.fillStyle = wash;
                ctx.fillRect(MENU.x, y + 6, MENU.w - 24, MENU.rowH - 12);
                // the mark on the line: a small brass diamond
                ctx.fillStyle = UITheme.colors.states.highlightText;
                ctx.shadowColor = UITheme.colors.states.highlightGlow;
                ctx.shadowBlur = 14;
                ctx.globalAlpha = k;
                ctx.translate(MENU.x + 0.75, cy);
                ctx.rotate(Math.PI / 4);
                ctx.fillRect(-6, -6, 12, 12);
            }
            ctx.restore();

            ctx.save();
            ctx.globalAlpha *= item.disabled ? 0.42 : 1;
            ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 2;
            ui.drawText(item.text, MENU.x + 38 + 14 * k, cy + 2, MENU.font, item.disabled ? UITheme.colors.textMain : ui.stateTextColor(flags, UITheme.colors.textMain), 'left', 'middle', undefined, 1);
            ctx.restore();
        });

        // A short status line under the menu (e.g. "No saved game yet.")
        if (state.message) {
            ui.drawStyled('notice', state.message, MENU.x + 38, startY + n * MENU.rowH + 46, { kind: 'error', baseline: 'middle', font: UITheme.fonts.small });
        }

        // Who is playing (bottom-left corner)
        if (state.accountLabel) this._drawAccountLabel(ui, state.accountLabel, MENU.x, height - 48);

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
