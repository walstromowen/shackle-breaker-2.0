import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../../../shared/characters/entityDefinitions.js';
import { MinimapRenderer } from '../../ui/minimapRenderer.js';
import { drawQuestDiamond, drawQuestWords } from '../../ui/questDiamond.js';
import { WorldStatusPlaque, plaqueRect } from './worldStatusPlaque.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { DEV_FLAGS } from '../../../../shared/core/devCommands.js';
import { PARTY_PULL_RADIUS } from '../../../../shared/core/multiplayerParty.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';
import { drawToasts } from '../../ui/toasts.js';
import { drawNotice } from '../../ui/notice.js';
import { drawInterfaceIcon } from '../../ui/statIcons.js';
import { drawStatIcon } from '../../ui/statDisplay.js';
import { drawDiamond } from '../../ui/titleStage.js';
import { HUD_FONT, drawSideGlass, drawKeyCap, keyCapWidth, drawHudText, drawBullet } from '../../ui/hudGlass.js';

// The hotbar: slot size, gap and the margin under it (the status plaque sits to its right, on the same line)
const HOTBAR = { SIZE: 104, GAP: 8, MARGIN: 24 };
const BULLET = 24;   // the room of the diamond before a quest's objective

export class OverworldUIRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;

        // Source cell size (px) of the item icon sheets used by pickup toasts
        this.ICON_SRC_SIZE = 64;

        // Minimap in the bottom-left corner (settings: CONFIG.MINIMAP)
        this.minimap = new MinimapRenderer(config);

        // Biome, day, clock and weather, top centre
        this.statusPlaque = new WorldStatusPlaque();
    }

    render(ctx, state) {
        // --- NEW: Added harvest variables to destructuring ---
        const { 
            hoveredHitboxId, menuToggleHitbox, 
            trackedQuests, toasts, facedObject, camera,
            isHarvesting, harvestTimer, harvestDuration, harvestTarget,
            hotbar, stamina, notice, skillPointReady, questReady, worldInfo
        } = state || {};

        const ui = new CanvasUI(ctx);

        // the dev console's /radius: the party pull radius round the player (a party member inside it is pulled into a fight or encounter I start)
        if (DEV_FLAGS.showPullRadius && camera) this.drawPullRadius(ctx, ui, camera);

        // the way to the main quest's place (under everything else on the screen)
        if (state && state.questTarget && camera) this.drawQuestWay(ctx, state.questTarget, camera);

        // --- Minimap (bottom-left). Needs state.worldManager and state.camera from the controller ---
        if (state && state.worldManager) {
            this.minimap.render(ctx, ui, state);
        }

        // The Menu button: opens the game menu (ui/menuTabs.js). A gold diamond on it when something waits there (a skill point to spend, a finished quest to collect)
        if (menuToggleHitbox) {
            this.drawSquareButton(ctx, ui, menuToggleHitbox, ui.flags(menuToggleHitbox.id, hoveredHitboxId), !!skillPointReady || !!questReady);
        }

        if (trackedQuests && trackedQuests.length > 0) {
            this.drawQuestTracker(ctx, ui, trackedQuests);
        }

        // --- NEW: Draw Harvest Progress Bar OR Interaction Brackets ---
        if (isHarvesting && harvestTarget && camera) {
            // If actively harvesting, show the progress bar instead of standard interaction brackets
            this.drawHarvestProgressBar(ctx, ui, harvestTarget, harvestTimer, harvestDuration, camera);
        }

        // the status plaque (biome, day, clock, weather), bottom right beside the hotbar; the key prompt sits on it and the item toasts rise above both
        const plaque = worldInfo ? this.statusPlaqueRect(ctx.canvas, hotbar) : null;
        if (plaque) this.statusPlaque.render(ctx, ui, worldInfo, plaque);
        let floor = plaque ? plaque.y - 14 : ctx.canvas.height - HOTBAR.MARGIN;
        if (!(isHarvesting && harvestTarget) && facedObject && camera) {
            // what is in front of the player: an outline around it, and the key that uses it
            this.drawInteractionBrackets(ctx, ui, facedObject, camera);
            floor = this.drawInteractionTooltip(ctx, ui, ctx.canvas, facedObject, plaque ? plaque.y - 12 : null) - 12;
        }

        if (toasts && toasts.length > 0) {
            this.drawToasts(ctx, ui, toasts, floor);
        }

        if (hotbar && hotbar.length > 0) {
            this.drawHotbar(ctx, ui, hotbar, hoveredHitboxId, notice, stamina);
        }

        if (state && state.mpMessages && state.mpMessages.length) this.drawMultiplayerMessages(ctx, ui, state.mpMessages);
        if (state && state.mpParty) {
            const p = state.mpParty;
            drawSideGlass(ui, p.x - 40, p.y, p.w + 80, p.h, 'middle');
            const lit = ui.flags(p.id, hoveredHitboxId);
            ui.drawText(p.text, p.x + p.w / 2, p.y + 31, HUD_FONT.strong, ui.stateTextColor(lit, UITheme.colors.textMain), 'center', 'alphabetic', p.w - 30);
        }
        if (state && state.mpPrompt) this.drawMultiplayerPrompt(ctx, ui, state.mpPrompt);
    }

    /* Multiplayer: another player's request (Accept / Decline), or what to do with the player in front of you. */
    drawMultiplayerPrompt(ctx, ui, p) {
        ui.drawRect(0, 0, ctx.canvas.width, ctx.canvas.height, 'rgba(4, 4, 7, 0.45)', true);
        ui.drawPanel(p.x, p.y, p.w, p.h, UITheme.colors.bgScale[0]);
        ui.drawText(p.title, p.x + p.w / 2, p.y + 70, UITheme.fonts.sectionHeading, UITheme.colors.textHighlight, 'center', 'alphabetic', p.w - 60);
        ui.drawText(p.text, p.x + p.w / 2, p.y + 118, UITheme.fonts.small, UITheme.colors.textMain, 'center', 'alphabetic', p.w - 60);
        for (const o of p.options) ui.drawButton(o.x, o.y, o.w, o.h, o.label, ui.flags(o.hitId, p.focusId), { font: UITheme.fonts.medium });
    }

    /* Multiplayer: "Ann joined the world." and the like, top centre, fading out after a few seconds (engine/multiplayerSession.js). */
    drawMultiplayerMessages(ctx, ui, messages, top = 76) {   // (76: under the party plaque)
        const cx = ctx.canvas.width / 2;
        let y = top;
        ctx.save();
        for (const m of messages) {
            ctx.globalAlpha = Math.max(0, Math.min(1, m.alpha));
            const box = ui.drawMessageBox(m.text, cx, y + 28, { kind: 'info', maxWidth: UITheme.messageBox.maxWidth });
            y += box.h + UITheme.messageBox.gap;
        }
        ctx.restore();
    }

    /* Where the status plaque is: bottom right, to the right of the hotbar (its right edge is worked out from the same numbers the hotbar uses). */
    statusPlaqueRect(canvas, hotbar) {
        let hotbarRight = 0;
        if (hotbar && hotbar.length > 0) {
            const total = hotbar.length * HOTBAR.SIZE + (hotbar.length - 1) * HOTBAR.GAP;
            hotbarRight = Math.round((canvas.width - total) / 2) + total;
        }
        return plaqueRect(canvas.width, canvas.height, hotbarRight);
    }

    // --- HOTBAR: a row of slots at the bottom centre of the screen (keys 1-9 and 0, or click) ---
    // The slots' hitboxes belong to the controller; they are placed here, from the real canvas size, every frame, so what is drawn is what is clicked.
    drawHotbar(ctx, ui, slots, hoveredId, notice, stamina = null) {
        // The item sheets are 64 px cells, so the icon is drawn 1:1 (ICON = 64) on whole pixels, centred in a slot with a margin round it.
        // (It used to be squeezed into 44 px, which made it soft, and the key / count text was larger than the boxes it sat in.)
        const { SIZE, GAP, MARGIN } = HOTBAR, ICON = 64;
        const total = slots.length * SIZE + (slots.length - 1) * GAP;
        const startX = Math.round((ctx.canvas.width - total) / 2);
        const baseY = ctx.canvas.height - MARGIN - SIZE;
        let hovered = null;

        ctx.save();
        for (const slot of slots) {
            const x = startX + slot.index * (SIZE + GAP);
            const flags = slot.hitbox ? ui.flags(slot.hitbox.id, hoveredId) : {};
            if (slot.hitbox) { slot.hitbox.x = x; slot.hitbox.y = baseY; slot.hitbox.w = SIZE; slot.hitbox.h = SIZE; }
            if (flags.highlighted) hovered = slot;

            const y = baseY;
            const out = slot.defId && !slot.ready;   // none left, or the tool for it is not carried
            // a pane of dark glass, deepest at the foot, with a faint edge; one that holds something stands on a gold line
            const glass = ctx.createLinearGradient(0, y, 0, y + SIZE), k = slot.defId ? 1 : 0.5;
            glass.addColorStop(0, `rgba(8, 10, 14, ${0.5 * k})`);
            glass.addColorStop(1, `rgba(8, 10, 14, ${0.84 * k})`);
            ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, SIZE - 1, SIZE - 1, UITheme.panel.radius);
            ctx.fillStyle = glass; ctx.fill();
            ctx.lineWidth = 1; ctx.strokeStyle = `rgba(226, 218, 200, ${slot.defId ? 0.2 : 0.1})`; ctx.stroke();
            if (slot.defId) ui.drawRule(x + 8, y + SIZE - 3, SIZE - 16, UITheme.colors.textHighlight);
            ui.drawStateBox(x, y, SIZE, SIZE, flags, { inset: true });

            if (slot.icon) {
                const ix = x + Math.floor((SIZE - ICON) / 2), iy = y + Math.floor((SIZE - ICON) / 2);
                const found = ui.resolveItemSheet(this.loader, slot.icon.sheet || 'items');
                if (found) {
                    const src = found.cell || this.ICON_SRC_SIZE;
                    ctx.globalAlpha = out ? 0.3 : 1;
                    ctx.imageSmoothingEnabled = false;   // 64 -> 64: a straight copy of the cell, crisp
                    ctx.drawImage(found.sheet, slot.icon.col * src, slot.icon.row * src, src, src, ix, iy, ICON, ICON);
                    ctx.globalAlpha = 1;
                }

                // resting: the slot is shaded, less and less of it like a clock's hand going round, and counts the seconds
                if (slot.cooldown > 0) {
                    const cx = x + SIZE / 2, cy = y + SIZE / 2;
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(x + 2, y + 2, SIZE - 4, SIZE - 4);
                    ctx.clip();
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.arc(cx, cy, SIZE, -Math.PI / 2 + (1 - slot.cooldownShare) * Math.PI * 2, Math.PI * 1.5);
                    ctx.closePath();
                    ctx.fillStyle = "rgba(6, 7, 10, 0.74)";
                    ctx.fill();
                    ctx.restore();
                    this.drawEdgedText(ctx, String(Math.ceil(slot.cooldown)), cx, cy + 13, UITheme.fonts.medium, UITheme.colors.textMain, "center");
                }

                // the count, bottom right, with a dark edge so it reads on top of any icon (an ability that uses nothing up has none)
                if (slot.qty !== null) this.drawEdgedText(ctx, String(slot.qty), x + SIZE - 9, y + SIZE - 11, UITheme.fonts.statValue, out ? UITheme.colors.error : UITheme.colors.textHighlight, "right");
            }

            // its key, top left
            this.drawEdgedText(ctx, String(slot.key), x + 9, y + 24, HUD_FONT.key, slot.defId ? UITheme.colors.textMain : UITheme.colors.textMuted, "left");

            // a short flash when the slot was just used (gold: it worked, red: it did not)
            if (slot.flash > 0) {
                ctx.globalAlpha = slot.flash * 0.45;
                ctx.fillStyle = slot.flashOk ? "#FFD700" : "#d9534f";
                ctx.fillRect(x, y, SIZE, SIZE);
                ctx.globalAlpha = 1;
            }
        }
        ctx.restore();

        // the name of the hovered item, and the last line of feedback, above the row
        // (each plate sits on the one below it, with the same gap: drawMessageBox returns where it was drawn)
        const cx = ctx.canvas.width / 2;
        let stackY = baseY - 14;
        if (stamina) {
            this.drawStamina(ctx, ui, stamina, cx, stackY - 12);
            stackY -= 34;
        }
        if (notice) {
            const box = drawNotice(ui, notice, cx, stackY);
            stackY = box.y - UITheme.messageBox.gap;
        }
        if (hovered && hovered.defId) {
            ui.drawMessageBox(hovered.name, cx, stackY, { kind: 'info', icon: false, bottom: true });
        }
    }

    drawEdgedText(ctx, text, x, y, font, color, align) {
        ctx.font = font;
        ctx.textAlign = align;
        ctx.textBaseline = "alphabetic";
        ctx.lineJoin = "round";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
    }

    /* The leader's stamina, a slim bar over the hotbar while it is being spent or coming back. Out of breath it is red until the party can run again. */
    drawStamina(ctx, ui, s, cx, y) {
        const w = 420, h = 10, x = Math.round(cx - w / 2), share = s.max > 0 ? Math.max(0, Math.min(1, s.current / s.max)) : 0;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        const glass = ctx.createLinearGradient(x - 90, 0, x + w + 90, 0);
        glass.addColorStop(0, "rgba(8, 10, 14, 0)");
        glass.addColorStop(0.2, "rgba(8, 10, 14, 0.72)");
        glass.addColorStop(0.8, "rgba(8, 10, 14, 0.72)");
        glass.addColorStop(1, "rgba(8, 10, 14, 0)");
        ctx.fillStyle = glass;
        ctx.fillRect(x - 90, y - 11, w + 180, h + 22);
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = s.winded ? UITheme.colors.failure : UITheme.colors.stm;
        ctx.fillRect(x, y, Math.round(w * share), h);
        ctx.fillStyle = `rgba(255, 255, 255, ${s.falling ? 0.75 : 0.35})`;   // its leading edge, brighter while it is being spent
        if (share > 0) ctx.fillRect(x + Math.round(w * share) - 2, y, 2, h);
        drawStatIcon(ui, this.loader, 'stamina', x - 34, y + h / 2, 24);
        ctx.restore();
    }

    // --- NEW: Draw a floating progress bar above the object being harvested ---
    drawHarvestProgressBar(ctx, ui, target, timer, duration, camera) {
        const { TILE_SIZE, GAME_SCALE, OBJECT_SIZE } = this.config;
        const objSize = OBJECT_SIZE || TILE_SIZE;

        // 1. Replicate MapRenderer's exact scaling logic
        const baseWidth = 800;
        const resScale = ctx.canvas.width / baseWidth;
        const scale = GAME_SCALE * resScale;

        // 2. Camera offset logic
        const centerOffsetX = (ctx.canvas.width / 2) / scale - (TILE_SIZE / 2);
        const centerOffsetY = (ctx.canvas.height / 2) / scale - (TILE_SIZE / 2);
        const renderCamX = camera.x - centerOffsetX;
        const renderCamY = camera.y - centerOffsetY;

        // 3. Get precise grid coordinates
        const col = target.col !== undefined ? target.col : Math.floor(target.x / TILE_SIZE);
        const row = target.row !== undefined ? target.row : Math.floor(target.y / TILE_SIZE);

        // 4. Translate world position to screen position
        const screenX = Math.floor((col * TILE_SIZE - renderCamX) * scale);
        const screenY = Math.floor((row * TILE_SIZE - renderCamY) * scale);

        // 5. Account for object sizing
        const wTiles = target.w || target.width || 1;
        const hTiles = target.h || target.height || 1;
        const drawW = Math.ceil(wTiles * objSize * scale);
        const drawH = Math.ceil(hTiles * objSize * scale);
        const drawY = Math.floor(screenY - ((hTiles - 1) * objSize * scale));

        // 6. The bar: a slim one like the stamina's, centred over the object, on a strip of glass
        const w = 150, h = 8, x = Math.round(screenX + drawW / 2 - w / 2), y = Math.round(drawY - h - 24);
        const progress = Math.min(1, Math.max(0, timer / duration));
        ctx.save();
        ctx.beginPath(); ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 6);
        ctx.fillStyle = "rgba(8, 10, 14, 0.72)"; ctx.fill();
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = UITheme.colors.textHighlight;
        ctx.fillRect(x, y, Math.round(w * progress), h);
        ctx.restore();
        drawDiamond(ctx, x + Math.round(w * progress), y + h / 2, 5);
    }

    drawInteractionBrackets(ctx, ui, facedObject, camera) {
        // the map renderer measured what it drew (MapRenderer.screenRectOf): the outline follows the art itself, not its tiles or hitbox
        if (facedObject._screenRect) return this._drawOutline(ctx, facedObject._screenRect);
        const { TILE_SIZE, GAME_SCALE, OBJECT_SIZE } = this.config;
        const objSize = OBJECT_SIZE || TILE_SIZE;

        const baseWidth = 800;
        const resScale = ctx.canvas.width / baseWidth;
        const scale = GAME_SCALE * resScale;

        const centerOffsetX = (ctx.canvas.width / 2) / scale - (TILE_SIZE / 2);
        const centerOffsetY = (ctx.canvas.height / 2) / scale - (TILE_SIZE / 2);
        const renderCamX = camera.x - centerOffsetX;
        const renderCamY = camera.y - centerOffsetY;

        const col = facedObject.col !== undefined ? facedObject.col : Math.floor(facedObject.x / TILE_SIZE);
        const row = facedObject.row !== undefined ? facedObject.row : Math.floor(facedObject.y / TILE_SIZE);

        const screenX = Math.floor((col * TILE_SIZE - renderCamX) * scale);
        const screenY = Math.floor((row * TILE_SIZE - renderCamY) * scale);

        const wTiles = facedObject.w || facedObject.width || 1;
        const hTiles = facedObject.h || facedObject.height || 1;
        const drawW = Math.ceil(wTiles * objSize * scale);
        const drawH = Math.ceil(hTiles * objSize * scale);
        const drawY = Math.floor(screenY - ((hTiles - 1) * objSize * scale));

        const now = performance.now();
        const pulseSpeed = 350;
        const wave = (Math.sin(now / pulseSpeed) + 1) / 2;
        const baseMaxPadding = 4;
        const padding = wave * baseMaxPadding * scale;
        const alpha = 0.5 + ((1 - wave) * 0.5);

        ctx.save();
        ctx.globalAlpha = alpha;
        // A soft brass outline that breathes (the corner brackets are retired everywhere in the UI)
        ctx.strokeStyle = UITheme.colors.borderHighlight || "#C2A14F";
        ctx.lineWidth = 2;
        ctx.shadowColor = UITheme.colors.borderHighlight || "#C2A14F";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(screenX - padding, drawY - padding, drawW + (padding * 2), drawH + (padding * 2), 8);
        ctx.stroke();
        ctx.restore();
    }

    /* The breathing brass outline around a box on screen (x, y, w, h in canvas pixels). */
    _drawOutline(ctx, r) {
        const wave = (Math.sin(performance.now() / 350) + 1) / 2;
        const pad = 6 + wave * 6;
        ctx.save();
        ctx.globalAlpha = 0.6 + (1 - wave) * 0.4;
        ctx.strokeStyle = UITheme.colors.borderHighlight || "#C2A14F";
        ctx.lineWidth = 2;
        ctx.shadowColor = UITheme.colors.borderHighlight || "#C2A14F";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, 8);
        ctx.stroke();
        ctx.restore();
    }

    /* /radius: a square of PARTY_PULL_RADIUS tiles each way round the player's tile (the same test as multiplayerSocial.nearbyParty), and who of
       the party is inside it now. */
    drawPullRadius(ctx, ui, camera) {
        const { GAME_SCALE, TILE_SIZE: T } = this.config;
        const scale = GAME_SCALE * (ctx.canvas.width / 800);
        const W = ctx.canvas.width, H = ctx.canvas.height;
        const col = gameState.player.col, row = gameState.player.row, R = PARTY_PULL_RADIUS;
        const sx = (c) => (c * T - camera.x) * scale + W / 2 - T * scale / 2;
        const sy = (r) => (r * T - camera.y) * scale + H / 2 - T * scale / 2;
        const x0 = sx(col - R), y0 = sy(row - R), x1 = sx(col + R + 1), y1 = sy(row + R + 1);
        const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.004);
        ctx.save();
        ctx.fillStyle = 'rgba(89, 212, 255, 0.07)';
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.strokeStyle = `rgba(89, 212, 255, ${0.5 + 0.4 * pulse})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 8]);
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        ctx.restore();
        const near = multiplayerSocial.nearbyParty().map(id => multiplayerSocial.nameOf(id));
        const all = multiplayerSocial.partyPlayers().length;
        const text = `Party pull radius: ${R} tiles  ·  ${all ? (near.length ? `pulled in: ${near.join(', ')}` : 'no party member inside') : 'not in a party'}`;
        // below the party plaque (top centre) when the square reaches past the top of the screen
        const ly = Math.max(118, y0 - 14);
        const tw = Math.min(W - 40, ctx.measureText ? (ctx.font = UITheme.fonts.bold, ctx.measureText(text).width + 40) : 900);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(W / 2 - tw / 2, ly - 30, tw, 42);
        ui.drawText(text, W / 2, ly, UITheme.fonts.bold, '#9fe6ff', 'center');
    }

    /* The main quest's place (world/questMarkers.js): a golden diamond bobbing over it when it is in view, otherwise at the edge of a wide oval round the
       middle of the screen (inside the minimap, the hotbar and the quest list) with a point beside it the way it lies, what it is, and how far. */
    drawQuestWay(ctx, quest, camera) {
        const { GAME_SCALE, TILE_SIZE: T } = this.config, W = ctx.canvas.width, H = ctx.canvas.height, scale = GAME_SCALE * (W / 800);
        const x = (quest.col * T - camera.x) * scale + W / 2, y = (quest.row * T - camera.y) * scale + H / 2;
        const dx = x - W / 2, dy = y - H / 2, rx = W * 0.37, ry = H * 0.32, far = Math.hypot(dx / rx, dy / ry);
        const tiles = Math.round(Math.hypot(dx, dy) / (T * scale));
        if (far <= 1) {
            if (tiles < 2) return;   // (there)
            const at = y - T * scale * 1.6 + Math.sin(performance.now() * 0.004) * 6;
            drawQuestDiamond(ctx, x, at, 13);
            return;
        }
        const ex = W / 2 + dx / far, ey = H / 2 + dy / far, a = Math.atan2(dy, dx);
        drawQuestDiamond(ctx, ex, ey, 14, a);
        // the words on the side of it that has room: under it, or over it when it points down
        const down = dy > 0 && Math.abs(dy) > Math.abs(dx) * 0.5, s = down ? -1 : 1;
        drawQuestWords(ctx, quest.label, ex, ey + s * (down ? 58 : 38), UITheme.font(20, { bold: true }));
        drawQuestWords(ctx, `${tiles} tiles`, ex, ey + s * (down ? 34 : 62), UITheme.font(18), 'center', '#f2ead8');
    }

    /* The key prompt ("SPACE  Enter"), bottom right; `bottom` is where its lower edge goes (on top of the status plaque). Returns its top edge. */
    drawInteractionTooltip(ctx, ui, canvas, facedObject, bottom = null) {
    if (!facedObject) return bottom ?? canvas.height;

    // --- NEW: Dynamic Interaction Text ---
    let text = "Interact"; // Default fallback
    if (facedObject.interaction && facedObject.interaction.type) {
      switch (facedObject.interaction.type.toUpperCase()) {
        case 'PICKUP': text = "Pick Up"; break;
        case 'HARVEST': text = "Harvest"; break;
        case 'WARP': text = "Enter"; break;
        case 'GRAVE': text = "Dig Up"; break;
        case 'SWITCH': text = "Pull"; break;
        case 'PLAYER': text = "Trade, Party, Duel"; break;
        case 'CRAFTING_STATION':
        case 'WORKSHOP': text = "Craft"; break;
        default:
          text = facedObject.interaction.type.charAt(0).toUpperCase() + facedObject.interaction.type.slice(1).toLowerCase();
          break;
      }
    }

    // the key's cap and what it does, at the right edge, on glass that fades to the left
    const key = "Space", margin = 24, height = 52, right = canvas.width - margin;
    ctx.save();
    ctx.font = HUD_FONT.strong;
    const textW = Math.ceil(ctx.measureText(text).width);
    ctx.restore();
    const capW = keyCapWidth(ctx, key), startY = (bottom ?? canvas.height - margin) - height, width = textW + capW + 14 + 90;
    drawSideGlass(ui, right - width, startY, width, height, 'right', 0.86);
    ui.drawText(text, right - 16, startY + 35, HUD_FONT.strong, UITheme.colors.textMain, 'right');
    drawKeyCap(ui, key, right - 16 - textW - 14 - capW / 2, startY + height / 2, { lit: true });
    return startY;
  }

    /* `floor` is the y the lowest toast's bottom edge starts from (just above the status plaque), and they float up from there. */
    drawToasts(ctx, ui, toasts, floor = ctx.canvas.height - 24) {
        drawToasts(ctx, ui, this.loader, toasts, floor);
    }

    /* The words of one objective: its own description, or "Defeat Wolf" / "Collect Bone" worked out from its type and target. */
    questObjectiveText(obj) {
        let descText = obj.description;
        // Dynamically resolve target names if there is no hardcoded description
        if (!descText && obj.type) {
            let actionText = "Objective";
            let targetText = obj.targetId;

            if (obj.type === 'kill_enemy') {
                actionText = "Defeat";
                const entityDef = ENTITY_DEFINITIONS ? (ENTITY_DEFINITIONS[obj.targetId] || ENTITY_DEFINITIONS[String(obj.targetId).toUpperCase()]) : null;
                targetText = entityDef?.name || targetText;
            } else if (obj.type === 'obtain_item') {
                actionText = "Collect";
                const itemDef = ItemDefinitions ? (ItemDefinitions[obj.targetId] || ItemDefinitions[String(obj.targetId).toUpperCase()]) : null;
                targetText = itemDef?.name || targetText;
            } else if (obj.type === 'craft') {
                actionText = "Craft";
                const itemDef = ItemDefinitions ? (ItemDefinitions[obj.targetId] || ItemDefinitions[String(obj.targetId).toUpperCase()]) : null;
                targetText = itemDef?.name || targetText;
            } else if (obj.type === 'party_level') {
                actionText = "Reach Level";
                targetText = obj.targetLevel;
            } else if (obj.type === 'talk') {
                actionText = "Find";
                const entityDef = ENTITY_DEFINITIONS ? ENTITY_DEFINITIONS[obj.targetId] : null;
                targetText = `the ${entityDef?.name || targetText}`;
            }

            // Fallback formatting if definitions fail to load
            if (typeof targetText === 'string' && targetText === obj.targetId) {
                targetText = targetText.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
            }

            descText = `${actionText} ${targetText}`;
        }
        return descText || "Objective";
    }

    /* The quest tracker. A quest name or an objective that is too long for the box wraps onto more lines (the box grows to hold them) instead of running
       out of it; an objective's count (2/3) stays on its first line, and its words wrap before they reach it. */
    layoutQuestTracker(ui, quests, trackerWidth, innerPadding) {
        const ctx = ui.ctx;
        const titleFont = HUD_FONT.name, labelFont = HUD_FONT.text;
        const inner = trackerWidth - innerPadding * 2;
        return quests.map(quest => {
            const name = quest.name || quest.title || "Unknown Quest";
            const titleLines = ui.getWrappedLines(name, inner, titleFont);
            const objectives = (quest.objectives || []).map(obj => {
                const progressText = `${obj.current}/${obj.required}`;
                ctx.save();
                ctx.font = labelFont;
                const progressW = ctx.measureText(progressText).width;
                ctx.restore();
                const room = inner - BULLET - progressW - 16;
                return { obj, progressText, lines: ui.getWrappedLines(`${this.questObjectiveText(obj)}`.replace(/\n/g, ' '), room, labelFont) };
            });
            return { titleLines, objectives };
        });
    }

    /* Top right: each tracked quest's name on a gold hairline, and under it what is asked for, a diamond before each that fills when it is done. Nothing is
       boxed: the glass behind is darkest at the screen's edge and fades out to the left. */
    drawQuestTracker(ctx, ui, quests) {
        const C = UITheme.colors, PAD = 22, W = 440, margin = 24, x = ctx.canvas.width - W - margin, y = margin, right = x + W - PAD;
        const NAME = 38, UNDER = 20, LINE = 32, MORE = 27, GAP = 20;   // a line of the name, the hairline's room, an objective, its further lines, between two quests
        const layout = this.layoutQuestTracker(ui, quests, W, PAD);
        const tall = (q) => q.titleLines.length * NAME + UNDER + q.objectives.reduce((h, o) => h + LINE + (o.lines.length - 1) * MORE, 0);
        const height = 14 + layout.reduce((h, q) => h + tall(q), 0) + (layout.length - 1) * GAP + 12;
        drawSideGlass(ui, x - 60, y, W + 60, height, 'right', 0.84);

        let top = y + 14;
        for (const q of layout) {
            q.titleLines.forEach((line, i) => drawHudText(ui, line, x + PAD, top + 28 + i * NAME, HUD_FONT.name, C.textMain, 'left'));
            top += q.titleLines.length * NAME;
            ui.drawRule(x + PAD, top + 2, W - PAD * 2, C.textHighlight, 'left');
            top += UNDER;
            for (const { obj, progressText, lines } of q.objectives) {
                const done = obj.current >= obj.required, color = done ? C.success : C.textMain;
                drawBullet(ctx, x + PAD + 6, top + 9, done);
                lines.forEach((line, i) => drawHudText(ui, line, x + PAD + BULLET, top + 17 + i * MORE, HUD_FONT.text, color, 'left'));
                drawHudText(ui, progressText, right, top + 17, HUD_FONT.text, done ? C.success : C.textMuted, 'right');
                top += LINE + (lines.length - 1) * MORE;
            }
            top += GAP;
        }
    }

    // flags from ui.flags(): highlighted = under the mouse, selected = its dropdown is open
    // badge: a pulsing gold diamond by the icon (a skill point is waiting on the Party screen, or a finished quest in the Journal)
    drawSquareButton(ctx, ui, btn, flags = {}, badge = false) {
        const cx = btn.x + btn.w / 2, cy = btn.y + btn.h / 2;
        // no box: a soft shade behind the icon, which lights up under the cursor
        const lit = !!(flags.highlighted || flags.selected), shade = ctx.createRadialGradient(cx, cy, 10, cx, cy, btn.w * 0.78);
        shade.addColorStop(0, `rgba(8, 10, 14, ${lit ? 0.86 : 0.66})`);
        shade.addColorStop(1, 'rgba(8, 10, 14, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(btn.x - 32, btn.y - 32, btn.w + 64, btn.h + 64);
        if (btn.icon) {
            ctx.save();
            if (lit) { ctx.shadowColor = UITheme.colors.states.highlightGlow; ctx.shadowBlur = 18; }
            drawInterfaceIcon(ctx, this.loader, btn.icon, cx - 32, btn.y + 2, 64);
            ctx.restore();
        }
        drawHudText(ui, String(btn.label).toUpperCase(), cx + 1, btn.y + 88, HUD_FONT.caps, ui.stateTextColor(flags, UITheme.colors.textMain), 'center', 'alphabetic', undefined, 3);
        if (lit) ui.drawRule(btn.x, btn.y + 97, btn.w, UITheme.colors.textHighlight);
        if (btn.shortcut) drawKeyCap(ui, btn.shortcut, cx, btn.y + btn.h + 14, { lit });
        if (badge) this.drawSkillPointBadge(ctx, cx + 30, btn.y + 12);
    }

    /** A small gold diamond, breathing: something waits in the menu. Its middle at (cx, cy). */
    drawSkillPointBadge(ctx, cx, cy) {
        const pulse = (Math.sin(performance.now() * 0.006) + 1) / 2;   // 0..1
        drawDiamond(ctx, cx, cy, 11 + pulse * 1.5, 1, '#14110a');
        drawDiamond(ctx, cx, cy, 7.5 + pulse * 1.5, 1, '#f0c64e');
    }
}