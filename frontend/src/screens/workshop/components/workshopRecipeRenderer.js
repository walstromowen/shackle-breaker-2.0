import { WorkshopBaseRenderer } from './workshopBaseRenderer.js';
import { ItemDefinitions } from '../../../../../shared/items/itemDefinitions.js';
import { UITheme } from '../../../ui/UITheme.js';

export class WorkshopRecipeRenderer extends WorkshopBaseRenderer {
    _drawEnchantSteps(state, x, top, w) {
        const info = state.enchantInfo || { step: 1 };
        const steps = [
            ['Choose a weapon', 'Click a weapon in your bag, on the right.', info.weaponName],
            ['Choose an Insight to spend', 'Click one of your Insights in the middle (or in your bag). Its element decides what the weapon can become.', info.insightName],
            ['Choose the enchantment', 'Click the one you want in the middle.', info.chosenName],
            ['Enchant', 'Press Enchant. One Insight is used up, and the new enchantment replaces any the weapon had.', null],
        ];
        let y = top + 4;
        const textW = w - 48 - 44;
        steps.forEach(([title, hint, chosen], i) => {
            const n = i + 1, done = n < info.step, now = n === info.step;
            const color = now ? UITheme.colors.textHighlight : done ? UITheme.colors.success : UITheme.colors.textMuted;
            // the number in a ring (a tick when done)
            const cx = x + 24 + 16, cy = y + 16;
            this.ui.ctx.save();
            this.ui.ctx.strokeStyle = color; this.ui.ctx.lineWidth = 2;
            this.ui.ctx.beginPath(); this.ui.ctx.arc(cx, cy, 15, 0, Math.PI * 2); this.ui.ctx.stroke();
            this.ui.ctx.restore();
            this.ui.drawText(done ? '\u2713' : String(n), cx, cy + 1, UITheme.fonts.cardTitle, color, 'center', 'middle');
            this.ui.drawText(title, x + 24 + 44, cy + 1, UITheme.fonts.cardTitle, color, 'left', 'middle');
            y += 40;
            const sub = done && chosen ? chosen : hint;
            if (now || (done && chosen)) {
                for (const line of this.ui.getWrappedLines(sub, textW, done ? UITheme.fonts.cardSmall : UITheme.fonts.cardItalic)) {
                    this.ui.drawText(line, x + 24 + 44, y + 12, done ? UITheme.fonts.cardSmall : UITheme.fonts.cardItalic, done ? UITheme.colors.textMain : UITheme.colors.textMuted, 'left', 'middle');
                    y += 30;
                }
            }
            y += 18;
        });
    }

    render(state, x, w, h, hitboxes) {
        const centerX = x + (w / 2);
        let listY = this.padding;

        // --- UPDATED: Use the dynamic station title from state ---
        const displayTitle = state.stationTitle || "Workshop";
        this.ui.drawStyled('title', displayTitle, centerX, listY + 44);
        listY += 60;

        const flourishW = w * 0.8;
        this.ui.drawLineWithGothicFlourish(centerX - (flourishW / 2), listY, flourishW, UITheme.colors.borderHighlight);
        listY += 32;

        // --- Scrolling list: the title above stays put, only the rows move ---
        // (the controller filters the recipes the same way when it scrolls the keyboard cursor into view)
        const recipes = (state.availableRecipes || []).filter(r => ItemDefinitions[r.outputItemId]);
        const ROW_H = 88;
        const GAP = 8;
        const STEP = ROW_H + GAP;

        const listTop = listY;
        const listH = Math.max(STEP, h - listTop - 16 - 136);   // the Back button sits under the list
        const contentH = Math.max(0, recipes.length * STEP - GAP);
        const maxScroll = Math.max(0, contentH - listH);
        const needsBar = maxScroll > 0;
        const scroll = Math.max(0, Math.min(maxScroll, state.recipeScrollOffset || 0));

        // Tell the controller where the list is (mouse wheel zone, max scroll, row height, viewport)
        if (state.layout) {
            state.layout.recipeBounds = { x, y: listTop, w, h: listH };
            state.layout.recipeMaxScroll = maxScroll;
            state.layout.recipeViewportH = listH;
            state.layout.recipeItemH = STEP;
        }

        // Rows give way to the scrollbar (which is wider than the usual side margin) when there is one
        const rowW = w - 24 - (needsBar ? UITheme.scrollbar.width + 6 : 0);

        this.ui.startClip(x, listTop, w, listH);

        recipes.forEach((recipe, i) => {
            const rowY = listTop + (i * STEP) - scroll;
            if (rowY + ROW_H < listTop || rowY > listTop + listH) return; // fully out of view

            const outDef = ItemDefinitions[recipe.outputItemId];
            const isSelected = !state.selectedUpgradeItem && state.selectedRecipe && state.selectedRecipe.id === recipe.id;
            const hitboxId = `RECIPE_${recipe.id}`;

            // The chosen recipe is "selected" (bar); the row under the mouse / keyboard cursor is "highlighted".
            // The name keeps its rarity color.
            this.ui.drawStateBox(x + 12, rowY, rowW, ROW_H,
                this.ui.flags(hitboxId, state.hoveredHitboxId, { selected: !!isSelected }),
                { inset: true });

            this.drawIcon(outDef, x + 24, rowY + 12, 64);
            const color = this.getRarityColor(outDef.rarity);
            this.ui.drawText(outDef.name, x + 104, rowY + (ROW_H / 2) + 8, UITheme.fonts.body, color, "left");

            // The clickable part is only the part of the row that is on screen
            const hitTop = Math.max(rowY, listTop);
            const hitBottom = Math.min(rowY + ROW_H, listTop + listH);
            hitboxes.push({
                id: hitboxId,
                x: x + 12,
                y: hitTop,
                w: rowW,
                h: hitBottom - hitTop,
                type: 'recipe'
            });
        });

        this.ui.endClip();

        // the Enchanter's Table has no recipes: its steps instead, the one the player is on lit, the ones done ticked with what was chosen
        if (state.isEnchanting) this._drawEnchantSteps(state, x, listTop, w);

        if (needsBar) {
            const barX = x + w - UITheme.scrollbar.width - 6;
            this.drawListScrollbar(barX, listTop, listH, contentH, scroll, 'RECIPES', hitboxes, state.hoveredHitboxId);
        }
    }
}
