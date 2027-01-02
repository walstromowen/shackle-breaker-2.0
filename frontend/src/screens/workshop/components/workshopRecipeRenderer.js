import { WorkshopBaseRenderer, PANEL_TABS_H } from './workshopBaseRenderer.js';
import { ItemDefinitions } from '../../../../../shared/items/itemDefinitions.js';
import { UITheme } from '../../../ui/UITheme.js';

/* The left panel: the station's recipes, with a tab for each kind it makes (All, Weapons, Armor, Ammo, Supplies, Materials). Each row says
   whether it can be made now, or the first thing that is short. At the Enchanter's Table, which makes nothing, the panel lists its steps. */
export class WorkshopRecipeRenderer extends WorkshopBaseRenderer {
    _drawEnchantSteps(state, x, top, w) {
        const info = state.enchantInfo || { step: 1 };
        const steps = [
            ['Choose a weapon', 'Click a weapon in your bag, on the right.', info.weaponName],
            ['Choose an Insight to spend', 'Click one of your Insights in the middle (or in your bag). Its element decides what the weapon can become.', info.insightName],
            ['Choose the enchantment', 'Click the one you want in the middle.', info.chosenName],
            ['Enchant', 'Press Enchant. One Insight is used up, and the new enchantment replaces any the weapon had.', null],
        ];
        let y = top + 8;
        const textX = x + 24 + 44, textW = w - (textX - x) - 24;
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
            this.ui.drawText(title, textX, cy + 1, UITheme.fonts.cardTitle, color, 'left', 'middle');
            y += 40;
            const sub = done && chosen ? chosen : hint;
            if (now || (done && chosen)) {
                for (const line of this.ui.getWrappedLines(sub, textW, done ? UITheme.fonts.cardSmall : UITheme.fonts.cardItalic)) {
                    this.ui.drawText(line, textX, y + 12, done ? UITheme.fonts.cardSmall : UITheme.fonts.cardItalic, done ? UITheme.colors.textMain : UITheme.colors.textMuted, 'left', 'middle');
                    y += 30;
                }
            }
            y += 18;
        });
    }

    render(state, panel, hitboxes) {
        const { x, y, w, h } = panel;

        if (state.isTempering) {
            const top = this.drawFramedPanel(x, y, w, h, 'Codey', '');
            let yy = top + 24;
            for (const line of this.ui.getWrappedLines('He tests an edge with his thumb, then holds up fingers: the price. Finer weapons cost more.', w - 48, UITheme.fonts.body)) {
                this.ui.drawStyled('body', line, x + 24, yy, { baseline: 'top' });
                yy += 40;
            }
            if (state.layout) { state.layout.recipeBounds = null; state.layout.recipeMaxScroll = 0; }
            return;
        }

        if (state.isEnchanting) {
            const top = this.drawFramedPanel(x, y, w, h, 'Steps', `Step ${(state.enchantInfo && state.enchantInfo.step) || 1} of 4`);
            this._drawEnchantSteps(state, x, top + 8, w);
            if (state.layout) { state.layout.recipeBounds = null; state.layout.recipeMaxScroll = 0; }
            return;
        }

        const tabs = state.recipeTabs || [];
        const openTab = tabs.find(t => t.id === state.recipeTab) || tabs[0];
        const recipes = state.visibleRecipes || [];
        const status = state.recipeStatus || {};
        const ready = recipes.filter(r => status[r.id] && status[r.id].ready).length;
        const note = openTab && openTab.id !== 'all' ? `${openTab.label} \u00b7 ${ready} ready` : `${ready} of ${recipes.length} ready`;
        let top = this.drawFramedPanel(x, y, w, h, 'Recipes', note);

        // the kinds of thing this station makes (none when it makes only one kind)
        if (tabs.length > 2) top = this.drawIconTabs(state, hitboxes, tabs, state.recipeTab, 'CAT_', x + 16, top + 10, w - 32, PANEL_TABS_H) + 12;
        else top += 10;

        // --- Scrolling list (the controller filters the recipes the same way when it scrolls the keyboard cursor into view) ---
        const ROW_H = 80;
        const GAP = 6;
        const STEP = ROW_H + GAP;
        const listTop = top;
        const listH = Math.max(STEP, y + h - 14 - listTop);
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

        const rowX = x + 16;
        const rowW = w - 32 - (needsBar ? UITheme.scrollbar.width + 8 : 0);

        if (!recipes.length) this.ui.drawStyled('empty', 'No recipes known for this yet', x + w / 2, listTop + 60);

        this.ui.startClip(x, listTop, w, listH);
        recipes.forEach((recipe, i) => {
            const rowY = listTop + (i * STEP) - scroll;
            if (rowY + ROW_H < listTop || rowY > listTop + listH) return; // fully out of view

            const outDef = ItemDefinitions[recipe.outputItemId];
            const isSelected = !state.selectedUpgradeItem && state.selectedRecipe && state.selectedRecipe.id === recipe.id;
            const hitboxId = `RECIPE_${recipe.id}`;
            const st = status[recipe.id] || { ready: false };

            // The chosen recipe is "selected" (bar); the row under the mouse / keyboard cursor is "highlighted".
            this.ui.drawSlot(rowX, rowY, rowW, ROW_H, 'rgba(0,0,0,0.22)');
            this.ui.drawStateBox(rowX, rowY, rowW, ROW_H, this.ui.flags(hitboxId, state.hoveredHitboxId, { selected: !!isSelected }), { inset: true });

            this.drawIcon(outDef, rowX + 10, rowY + 8, 64);
            const textX = rowX + 88, textW = rowW - 88 - 40;
            let name = outDef.name;
            this.ui.ctx.save(); this.ui.ctx.font = UITheme.fonts.cardTitle;
            while (name.length > 4 && this.ui.ctx.measureText(name).width > textW) name = name.slice(0, -2).trimEnd() + '\u2026';
            this.ui.ctx.restore();
            // (what it still needs is told on the right, where its materials are; here only a tick on those that can be made)
            const many = recipe.outputQuantity > 1;
            this.ui.drawText(name, textX, rowY + (many ? 30 : ROW_H / 2 + 1), UITheme.fonts.cardTitle, this.getRarityColor(outDef.rarity), 'left', 'middle');
            if (many) this.ui.drawText(`Makes ${recipe.outputQuantity}`, textX, rowY + 58, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'left', 'middle');
            if (st.ready) this.ui.drawText('\u2713', rowX + rowW - 18, rowY + ROW_H / 2, UITheme.fonts.bold, UITheme.colors.success, 'right', 'middle');

            // The clickable part is only the part of the row that is on screen
            const hitTop = Math.max(rowY, listTop);
            const hitBottom = Math.min(rowY + ROW_H, listTop + listH);
            hitboxes.push({ id: hitboxId, x: rowX, y: hitTop, w: rowW, h: hitBottom - hitTop, type: 'recipe' });
        });
        this.ui.endClip();

        if (needsBar) {
            const barX = x + w - UITheme.scrollbar.width - 12;
            this.drawListScrollbar(barX, listTop, listH, contentH, scroll, 'RECIPES', hitboxes, state.hoveredHitboxId);
        }
    }
}
