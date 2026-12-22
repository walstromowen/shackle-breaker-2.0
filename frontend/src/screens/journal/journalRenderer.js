import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { QuestModel } from '../../../../shared/story/questModel.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../../../shared/characters/entityDefinitions.js';
import { Formatting } from '../../../../shared/core/formatting.js';

/* The pictures beside the bestiary's numbers: [sheet, [col, row]] of 64 px cells. */
const TYPE_ICONS = {
    blunt: ['abilities', [0, 1]], slash: ['abilities', [0, 0]], pierce: ['abilities', [0, 2]], fire: ['statusEffects', [3, 0]],
    ice: ['statusEffects', [2, 0]], lightning: ['statusEffects', [6, 0]], water: ['statusEffects', [5, 0]], earth: ['abilities', [2, 6]],
    wind: ['abilities', [0, 14]], light: ['abilities', [3, 10]], dark: ['abilities', [1, 11]], arcane: ['abilities', [7, 9]]
};
const STAT_ICONS = {
    hp: ['abilities', [5, 8], 'HP'], stamina: ['abilities', [6, 8], 'STM'], insight: ['abilities', [7, 8], 'INS'],
    speed: ['statusEffects', [3, 1], 'SPD'], accuracy: ['abilities', [5, 9], 'ACC'], evasion: ['abilities', [1, 13], 'EVA'],
    critical: ['abilities', [1, 5], 'CRT']
};

const ctxPixel = (ctx) => { ctx.imageSmoothingEnabled = false; };

export class JournalRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
        this.iconSheetId = 'icons';

        // Source cell size (px) of every icon sheet read by this renderer.
        this.ICON_SRC_SIZE = 64;
    }

    render(ctx, state) {
        const ui = new CanvasUI(ctx);
        const w = ctx.canvas.width;
        const h = ctx.canvas.height;

        ui.clearScreen(w, h);

        const { p, startY } = state.layout;
        const panelHeight = h - startY - 144;   // room under the panels for the Back button
        const halfW = Math.floor(w / 2);
        const colW = halfW - (p * 1.5);
        const leftColX = p;
        const rightColX = halfW + (p * 0.5);

        // 1. Draw Main Panels
        ui.drawPanel(leftColX, startY, colW, panelHeight, UITheme.colors.bgScale[0]);
        ui.drawPanel(rightColX, startY, colW, panelHeight, UITheme.colors.bgScale[1]);

        // 3. Left Column: Tabs & List
        this._renderTabs(ui, state, leftColX, startY, colW);

        const listYBase = startY + 24 + state.layout.tabHeight + 32;
        const listHeight = panelHeight - (listYBase - startY) - 24;
        this._renderQuestList(ui, state, leftColX, listYBase, colW, listHeight);

        // 4. Right Column: Details
        if (state.activeTab === 'bestiary') {
            if (state.creature) this._renderCreature(ui, state, rightColX, startY, colW, panelHeight);
            else ui.drawStyled('hint', 'Select or hover a creature to read about it.', rightColX + (colW / 2), startY + (panelHeight / 2));
        } else if (state.displayQuestId) {
            this._renderQuestDetails(ui, state, rightColX, startY, colW, panelHeight);
        } else {
            ui.drawStyled('hint', 'Select or hover a quest to view details.', rightColX + (colW / 2), startY + (panelHeight / 2));
        }
    }

    _renderTabs(ui, state, x, y, w) {
        const activeBox = state.hitboxes.find(h => h.id === 'tab_active');
        const completedBox = state.hitboxes.find(h => h.id === 'tab_completed');

        // Tabs: the open tab is "selected" (bar), the one under the mouse / keyboard cursor is "highlighted"
        const tabs = [
            [activeBox, 'tab_active', 'active', "Active Quests"],
            [completedBox, 'tab_completed', 'completed', "Chronicle"],
            [state.hitboxes.find(h => h.id === 'tab_bestiary'), 'tab_bestiary', 'bestiary', "Bestiary"]
        ];
        tabs.forEach(([box, id, tabKey, label]) => {
            if (!box) return;
            ui.drawTab(box.x, box.y, box.w, box.h, label,
                ui.flags(id, state.hoveredHitboxId, { selected: state.activeTab === tabKey }));
        });

        const refBox = activeBox || completedBox;
        if (refBox) {
            ui.drawLineWithGothicFlourish(x + (w / 4), refBox.y + refBox.h + 16, w / 2, UITheme.colors.borderHighlight);
        }
    }

    _renderQuestList(ui, state, x, y, w, h) {
        ui.startClip(x - 5, y - 5, w + 10, h + 10);

        const scrollOffset = state.scrollOffset;
        let currentY = 0;
        const rowHeight = state.layout.rowHeight;

        const beasts = state.activeTab === 'bestiary';
        const quests = beasts ? state.bestiaryIds : (state.activeTab === 'active' ? Object.keys(state.quests.active) : state.quests.completed);

        if (quests.length === 0) {
            ui.drawStyled('empty', beasts ? 'Nothing met yet' : 'No entries found', x + w / 2, y + 50);
        }

        quests.forEach(qId => {
            const def = beasts ? ENTITY_DEFINITIONS[qId] : state.definitions[qId];
            if (!def) return;

            const drawY = y + currentY - scrollOffset;
            const isSelected = state.selectedQuestId === qId;

            const itemX = x + 16;
            const itemW = w - 40;
            const itemH = rowHeight - 8;

            // The chosen quest is "selected" (bar); the row under the mouse / keyboard cursor is "highlighted"
            ui.drawRow(itemX, drawY, itemW, itemH, def.name,
                ui.flags(`quest_sel_${qId}`, state.hoveredHitboxId, { selected: isSelected }),
                { align: 'left', inset: true });

            if (state.activeTab === 'active') {
                const isComplete = QuestModel.checkCompletion(state, qId);
                const isTracked = state.trackedIds && state.trackedIds.includes(qId);

                if (isComplete) {
                    ui.drawText("✓", itemX + itemW - 16, drawY + (itemH / 2), UITheme.fonts.body, UITheme.colors.success, "center", "middle");
                } else if (isTracked) {
                    ui.drawText("★", itemX + itemW - 16, drawY + (itemH / 2), UITheme.fonts.body, UITheme.colors.textHighlight, "center", "middle");
                }
            } else if (state.activeTab === 'completed') {
                ui.drawText("✓", itemX + itemW - 16, drawY + (itemH / 2), UITheme.fonts.body, UITheme.colors.textMuted, "center", "middle");
            }

            currentY += rowHeight;
        });

        ui.endClip();

        if (currentY > h) {
            ui.drawScrollbar(x + w - 8 - UITheme.scrollbar.width, y, UITheme.scrollbar.width, h, scrollOffset, currentY - h, h);
        }
    }

    /* One creature's page: its battle animation, what has been learnt, and what more kills would show. It scrolls like a quest's details. */
    _renderCreature(ui, state, x, y, w, h) {
        const c = state.creature;
        const pad = 32, left = x + pad, width = w - pad * 2;
        const scroll = state.detailsScroll || 0;
        const viewH = state.detailsViewH || h;
        ui.startClip(x, y + 4, w, h - 8);
        const top = y - scroll;
        ui.drawStyled('title', c.name, x + w / 2, top + 76);
        ui.drawLineWithGothicFlourish(x + w / 2 - 150, top + 105, 300, UITheme.colors.borderHighlight);
        let cy = top + 120;

        // the battle animation, front view, as in a fight (rows 0-1 of its sheet)
        const img = this.loader.get(c.sprite);
        const size = 320;
        if (img && img.width) {
            const perRow = Math.max(1, Math.floor(img.width / c.frameSize));
            const frame = Math.floor(performance.now() / 100) % c.frames;
            ctxPixel(ui.ctx);
            ui.drawSprite(img, (frame % perRow) * c.frameSize, Math.floor(frame / perRow) * c.frameSize, c.frameSize, c.frameSize, x + (w - size) / 2, cy, size, size);
        }
        cy += size + 40;

        const para = (text, color = UITheme.colors.textMain) => {
            for (const line of ui.getWrappedLines(text, width, UITheme.fonts.body)) {
                ui.drawText(line, left, cy, UITheme.fonts.body, color, 'left');
                cy += 36;
            }
        };
        const heading = (title) => {
            cy += 24;
            ui.drawStyled('heading', title, left, cy);
            cy += 16;
            ui.drawLineWithGothicFlourish(left, cy, width, UITheme.colors.borderHighlight);
            cy += 36;
        };
        const section = (title, text) => {
            heading(title);
            if (text === null) para('Not yet learnt.', UITheme.colors.textMuted);
            else para(text || 'None');
        };
        para(`Killed: ${c.kills}    ${c.kind.join(', ')}`, UITheme.colors.textMuted);
        if (c.note) { cy += 8; para(c.note); }

        const sheet = (key) => this.loader.get(key);
        const cellIcon = (key, [col, row], ix, iy, sz) => {
            const img2 = sheet(key);
            if (img2) { ctxPixel(ui.ctx); ui.drawSprite(img2, col * 64, row * 64, 64, 64, ix, iy, sz, sz); }
        };
        const mono = (t, tx, color, align = 'center') => ui.drawText(String(t), tx, cy, UITheme.fonts.mono, color, align);

        // health, stamina... at the highest level met and two higher ones, each row marked by its picture
        heading('Stats');
        if (!c.stats) para('Not yet learnt.', UITheme.colors.textMuted);
        else {
            const colW = 150, first = left + 140;
            c.levels.forEach((l, i) => mono(`Lv ${l}`, first + colW * i + colW / 2, UITheme.colors.textHighlight));
            cy += 44;
            c.statRows.forEach((id, r) => {
                const [key, cell, label] = STAT_ICONS[id];
                cellIcon(key, cell, left, cy - 28, 36);
                ui.drawText(label, left + 46, cy, UITheme.fonts.mono, UITheme.colors.textMuted, 'left');
                c.stats.forEach((values, i) => mono(values[r], first + colW * i + colW / 2, UITheme.colors.textMain));
                cy += 40;
            });
        }

        // TYPE / ATK / DEF / RES, as on the character screen; attack and defense read across the three levels
        if (c.typeRows) {
            heading('Attack, defense, resistance');
            const colAtk = left + width * 0.34, colDef = left + width * 0.63, colRes = left + width * 0.9;
            const head = (t, tx, color, cell) => { cellIcon('abilities', cell, tx - 56, cy - 26, 32); ui.drawStyled('tableHeader', t, tx + 8, cy, { color, align: 'center' }); };
            ui.drawStyled('tableHeader', 'Type', left, cy);
            head('Atk', colAtk, UITheme.colors.attack, [2, 0]);
            head('Def', colDef, UITheme.colors.defense, [3, 1]);
            head('Res', colRes, UITheme.colors.resistance, [5, 4]);
            cy += 44;
            const series = (values, tx, color) => {
                if (!values) return mono('?', tx, UITheme.colors.textMuted);
                if (!values.some(Boolean)) return mono('-', tx, UITheme.colors.textMuted);
                mono(values.join('/'), tx, color);
            };
            for (const row of c.typeRows) {
                const [key, cell] = TYPE_ICONS[row.type];
                cellIcon(key, cell, left, cy - 28, 36);
                ui.drawText(Formatting.getAbbreviation(row.type), left + 46, cy, UITheme.fonts.mono, UITheme.colors.textMuted, 'left');
                series(row.atk, colAtk, UITheme.colors.attack);
                series(row.def, colDef, UITheme.colors.defense);
                // a resistance below zero is a weakness: more damage taken
                if (row.res === null) mono('?', colRes, UITheme.colors.textMuted);
                else mono(row.res ? `${row.res}%` : '-', colRes, row.res < 0 ? UITheme.colors.failure : row.res > 0 ? UITheme.colors.success : UITheme.colors.textMuted);
                cy += 40;
            }
        } else section('Attack, defense, resistance', null);

        // pictures with their names, two to a row
        const tiles = (title, list, draw) => {
            heading(title);
            if (list === null) return para('Not yet learnt.', UITheme.colors.textMuted);
            if (!list.length) return para('None');
            const half = width / 2;
            list.forEach((it, i) => {
                const ix = left + (i % 2) * half, iy = cy - 32;
                ui.drawPanel(ix, iy, 48, 48, 'rgba(0,0,0,0.5)');
                draw(it, ix + 2, iy + 2, 44);
                ui.drawText(it.name, ix + 60, cy, UITheme.fonts.body, UITheme.colors.textMain, 'left', 'alphabetic', half - 68);
                if (i % 2 === 1 || i === list.length - 1) cy += 60;
            });
        };
        const itemIcon = (it, ix, iy, sz) => ui.drawItemIcon(this.loader, ItemDefinitions[it.id], ix, iy, sz);
        const arms = c.abilities === null ? null : [...c.weapons, ...c.abilities];
        tiles('Arms and skills', arms, (it, ix, iy, sz) => (it.id ? itemIcon(it, ix, iy, sz) : cellIcon('abilities', [it.icon.col, it.icon.row], ix, iy, sz)));
        tiles('Can drop', c.drops, itemIcon);
        if (c.next) { cy += 24; para(`Kill ${c.next - c.kills} more to learn more.`, UITheme.colors.textHighlight); }
        ui.endClip();

        const contentH = cy + 16 - top;
        if (state.setDetailsHeight) state.setDetailsHeight(contentH - (h - viewH));
        if (contentH > h) ui.drawScrollbar(x + w - 8 - UITheme.scrollbar.width, y + 8, UITheme.scrollbar.width, h - 16, scroll, contentH - h, h);
    }

    _renderQuestDetails(ui, state, x, y, w, h) {
        const def = state.definitions[state.displayQuestId];
        if (!def) return;

        // Everything above the buttons scrolls (mouse wheel, JournalController's 'questDetails' zone): a quest with many rewards is never cut off
        const viewH = state.detailsViewH || h;
        const scroll = state.detailsScroll || 0;
        ui.startClip(x, y, w, viewH);
        const top = y;
        y = y - scroll;

        const centerX = x + (w / 2);
        const TITLE_Y = y + 60;
        let currentY = TITLE_Y + 50;

        // Title & Flourish
        ui.drawStyled('title', def.name, centerX, TITLE_Y);
        const titleFlourishW = Math.min(300, w - 64);
        ui.drawLineWithGothicFlourish(centerX - (titleFlourishW / 2), TITLE_Y + 29, titleFlourishW, UITheme.colors.borderHighlight);

        // Description
        const padding = 32;
        const descStartX = x + padding;
        const descW = w - (padding * 2);

        ui.drawStyledWrapped('description', def.description, descStartX, currentY, descW, 36);

        const charWidthEstimate = 18;
        const charsPerLine = Math.max(10, Math.floor(descW / charWidthEstimate));
        const manualNewlines = (def.description.match(/\n/g) || []).length;
        const lines = Math.ceil(def.description.length / charsPerLine) + manualNewlines;

        currentY += (lines * 36) + 50;

        // Objectives
        ui.drawStyled('heading', 'Objectives', descStartX, currentY);
        currentY += 10;
        ui.drawLineWithGothicFlourish(descStartX, currentY, descW, UITheme.colors.borderHighlight);
        currentY += 35;

        const questState = state.quests.active[state.displayQuestId];

        def.objectives.forEach(obj => {
            const progress = questState ? (questState.progress[obj.id] || 0) : (obj.amount || 1);
            const req = obj.amount || 1;
            const isDone = progress >= req || state.activeTab === 'completed';

            let actionText = "Objective";
            let targetText = obj.targetId;

            // Resolve proper names from definitions
            if (obj.type === 'kill_enemy') {
                actionText = "Defeat";
                targetText = ENTITY_DEFINITIONS[obj.targetId]?.name || targetText;
            } else if (obj.type === 'obtain_item') {
                actionText = "Collect";
                targetText = ItemDefinitions[obj.targetId]?.name || targetText;
            } else if (obj.type === 'craft') {
                actionText = "Craft";
                targetText = ItemDefinitions[obj.targetId]?.name || targetText;
            } else if (obj.type === 'party_level') {
                actionText = "Reach Level";
                targetText = obj.targetLevel;
            } else if (obj.type === 'talk') {
                actionText = "Find";
                targetText = `the ${ENTITY_DEFINITIONS[obj.targetId]?.name || targetText}`;
            }

            // Fallback formatting only if it's still the raw ID format
            if (typeof targetText === 'string' && targetText === obj.targetId) {
                targetText = Formatting.capitalize(targetText.split('_').join(' '));
            }
            // an objective with its own words ("Find someone who can help") shows them instead
            if (obj.description) { actionText = obj.description; targetText = ''; }

            const color = isDone ? UITheme.colors.success : UITheme.colors.textMain;
            const checkbox = isDone ? "[X]" : "[ ]";

            ui.drawText(`${checkbox}  ${`${actionText} ${targetText}`.trim()}`, descStartX + 8, currentY, UITheme.fonts.body, color, "left");
            ui.drawStyled('value', `${progress} / ${req}`, descStartX + descW - 8, currentY, { color, align: 'right' });

            currentY += 40;
        });

        // a quest handed in to the one who gave it: say so once its objectives are done (it has no Collect button)
        if (def.turnIn && state.activeTab === 'active' && questState && def.objectives.every(o => (questState.progress[o.id] || 0) >= (o.amount || 1))) {
            ui.drawText(`Return to ${ENTITY_DEFINITIONS[def.turnIn] ? (ENTITY_DEFINITIONS[def.turnIn].properName ? ENTITY_DEFINITIONS[def.turnIn].name : `the ${ENTITY_DEFINITIONS[def.turnIn].name}`) : 'the quest giver'} to hand this in.`, descStartX + 8, currentY, UITheme.fonts.body, UITheme.colors.textHighlight, "left");
            currentY += 40;
        }

        currentY += 20;

        // Rewards
        ui.drawStyled('heading', 'Rewards', descStartX, currentY);
        currentY += 10;
        ui.drawLineWithGothicFlourish(descStartX, currentY, descW, UITheme.colors.borderHighlight);
        currentY += 30;

        currentY = this._renderRewardsList(ui, def, descStartX, currentY, descW);

        ui.endClip();
        const contentH = currentY + 16 - y;
        if (state.setDetailsHeight) state.setDetailsHeight(contentH);
        if (contentH > viewH) {
            ui.drawScrollbar(x + w - 8 - UITheme.scrollbar.width, top + 8, UITheme.scrollbar.width, viewH - 16, scroll, contentH - viewH, viewH);
        }

        // Action Buttons
        const btnBox = state.hitboxes.find(box => box.id === `btn_collect_${state.selectedQuestId}`);
        if (btnBox) {
            ui.drawButton(btnBox.x, btnBox.y, btnBox.w, btnBox.h, "Collect",
                ui.flags(btnBox.id, state.hoveredHitboxId),
                { bg: "rgba(0,0,0,0.6)", color: UITheme.colors.success });
        }

        const trackBtnBox = state.hitboxes.find(box => box.id === `btn_track_${state.selectedQuestId}`);
        if (trackBtnBox) {
            const isTracked = state.trackedIds && state.trackedIds.includes(state.selectedQuestId);

            ui.drawButton(trackBtnBox.x, trackBtnBox.y, trackBtnBox.w, trackBtnBox.h, isTracked ? "Untrack" : "Track",
                ui.flags(trackBtnBox.id, state.hoveredHitboxId),
                { bg: "rgba(0,0,0,0.6)", color: isTracked ? UITheme.colors.textHighlight : UITheme.colors.textMuted });
        }
    }

    _renderRewardsList(ui, def, startX, startY, width) {
        let currentY = startY;
        const iconSize = 48;
        const rowHeight = 64;
        const sheet = this.loader.get(this.iconSheetId);

        const drawRewardRow = (label, amountText, customDraw = null) => {
            ui.drawPanel(startX, currentY, width, rowHeight, "rgba(0,0,0,0.4)");
            ui.drawPanel(startX + 8, currentY + 8, iconSize, iconSize, "rgba(0,0,0,0.6)");

            if (customDraw) customDraw(startX + 8, currentY + 8, iconSize);

            ui.drawStyled('body', label, startX + iconSize + 24, currentY + (rowHeight / 2) + 6);
            ui.drawStyled('value', amountText, startX + width - 16, currentY + (rowHeight / 2) + 6, { color: UITheme.colors.textHighlight, align: 'right' });

            currentY += rowHeight + 12;
        };

        if (!def.rewards) return currentY;

        if (def.rewards.exp) {
            drawRewardRow("Experience", `+${def.rewards.exp}`, (ix, iy, s) => {
                ui.drawText("XP", ix + s / 2, iy + s / 2 + 6, UITheme.fonts.bold, UITheme.colors.xp, "center");
            });
        }

        if (def.rewards.currency) {
            drawRewardRow("Gold", `+${def.rewards.currency}`, (ix, iy, s) => {
                ui.drawStyled('heading', "$", ix + s / 2, iy + s / 2 + 6, { align: 'center' });
            });
        }

        if (def.rewards.items) {
            def.rewards.items.forEach(reqItem => {
                const itemDef = ItemDefinitions ? ItemDefinitions[reqItem.id] : null;
                const itemName = itemDef ? itemDef.name : "Unknown Item";

                drawRewardRow(itemName, `${reqItem.amount}x`, (ix, iy, s) => {
                    const success = this._drawItemIcon(ui, itemDef, ix, iy, s);
                    if (!success) {
                        ui.drawText("?", ix + s / 2, iy + s / 2 + 6, UITheme.fonts.bold, UITheme.colors.textMuted, "center");
                    }
                });
            });
        }

        if (def.rewards.companions) {
            def.rewards.companions.forEach(comp => {
                const entDef = ENTITY_DEFINITIONS ? ENTITY_DEFINITIONS[comp.id] : null;
                const name = comp.overrides?.name || entDef?.name || "Ally";

                drawRewardRow(`Ally: ${name}`, "1x", (ix, iy, s) => {
                    if (entDef && sheet) {
                        const col = entDef.iconCol || 0;
                        const row = entDef.iconRow || 0;
                        const src = this.ICON_SRC_SIZE;
                        ui.drawSprite(sheet, col * src, row * src, src, src, ix, iy, s, s);
                    } else {
                        ui.drawStyled('heading', "♟", ix + s / 2, iy + s / 2 + 6, { align: 'center' });
                    }
                });
            });
        }
        return currentY;
    }

    _drawItemIcon(ui, def, x, y, size) {
        if (!def) return false;

        let sheetName = 'items';
        const type = (def.type || '').toLowerCase();
        const slot = (def.slot || '').toLowerCase();

        if (slot === 'mainhand' || slot === 'offhand' || type === 'weapon' || type === 'shield' || type === 'tool' || type === 'ammo') {
            sheetName = 'weapons';
        } else if (type === 'armor' || ['head', 'body', 'legs', 'feet', 'hands', 'accessory'].includes(slot)) {
            sheetName = 'armor';
        } else if (type === 'consumable') {
            sheetName = 'consumables';
        } else if (type === 'material') {
            sheetName = 'materials';
        }
        if (def.iconSheet) sheetName = def.iconSheet;   // an item drawn from another sheet than its type's (the Fallen Meteorite: consumables)

        const sheet = this.loader.get(sheetName) || this.loader.get('items') || this.loader.get('icons');
        if (!sheet) return false;

        const iconData = def.icon || { col: 0, row: 0 };
        const ICON_SIZE = this.ICON_SRC_SIZE;
        const srcX = (iconData.col * ICON_SIZE);
        const srcY = (iconData.row * ICON_SIZE);

        ui.drawSprite(sheet, srcX, srcY, ICON_SIZE, ICON_SIZE, x, y, size, size);
        return true;
    }
}
