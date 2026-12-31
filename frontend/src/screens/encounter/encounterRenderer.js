// ui/overworld/encounter/encounterRenderer.js
import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { STAGE_FONT, drawCinematicBanner, drawDiamond, drawGlassBand } from '../../ui/titleStage.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { gameState } from "../../../../shared/core/gameState.js";
import { pictureScale } from '../../../../shared/story/encounterScale.js';
import { rollModifier, formatModifier } from '../../../../shared/story/encounterRolls.js';
import { drawRewardsBar, drawMessageBar, REWARDS_BAR_H } from '../../ui/rewardsBar.js';
import { ATTRIBUTES, choiceLabel, drawStatIcon, drawVital, statName } from '../../ui/statDisplay.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { drawToasts } from '../../ui/toasts.js';
import { drawEmbers } from '../../ui/particles/embers.js';
import { drawSmoke } from '../../ui/particles/smoke.js';
import { drawStatTooltip, statAt } from '../../ui/statTooltip.js';
import { drawAbilityCard, layoutAbilityCard } from '../../ui/abilityCard.js';
import { AbilityDefinitions } from '../../../../shared/abilities/abilityDefinitions.js';
import { helpOptionsFor } from '../../../../shared/characters/statDescriptions.js';
import { isCursed, drawCursedPortrait } from '../../ui/curseOverlay.js';
import { TONES, fxShake, fxFlash } from '../../ui/encounterFx.js';
import { NARRATION, STAGE_START_TIMER, narrationPlan, decisionAlpha } from '../../ui/narration.js';
import { StatusTips } from '../../ui/statusTooltip.js';
import { drawStatusIcon, STATUS_ICON } from '../../ui/statusIcon.js';
import { BattleWeather } from '../../ui/battleWeather.js';
import { softCell, drawnRows } from '../../ui/softEdges.js';
import { ConvoyScene } from './convoyScene.js';

const BONE = [226, 218, 200];        // UITheme.colors.textMain
const NARRATION_SIZES = [42, 38, 35, 32];   // largest first: the text takes the biggest one that fits the viewport

// Where everything is on the 1920 x 1080 canvas. The place fills the screen; the hero (left) and what they met (right) stand over the line at the top
// of a dark glass, facing each other; on the glass the story is told on the left, the choices hang on the right, and the attributes run along the foot.
const BAND_Y = 574;
const PLATE = { x: 64, y: 32, w: 348 };                                            // the hero's name, vitals and purse
// both figures at twice their pixels, halfway down between the hero's card (it ends at `top`) and the line over the words, `feet`, which nothing passes; on the
// map they stand at the sides: the one on the left under the middle of the card, the other as far from the right
const FIGURE = { scale: 2, top: 252, feet: 576, heroX: 560, subjectX: 1400, side: PLATE.x + PLATE.w / 2 };
/* the top of a cell (sx, sy, n x n; drawn at `scale`) whose picture is to have its middle there */
const figureTop = (sheet, sx, sy, n, scale) => {
    const [top, bottom] = drawnRows(sheet, sx, sy, n);
    return Math.round(Math.min((FIGURE.top + FIGURE.feet) / 2 - ((top + bottom) / 2) * scale, FIGURE.feet - bottom * scale));
};
/* a shared encounter: the other players' characters behind the hero, a step further off; `x` their middles, in the order filled */
const LISTENING = 'brightness(0.62)';   // of two characters talking to each other, the one who is not speaking
const samePicture = (a, b) => !!(a && b && a.sheet === b.sheet && a.col === b.col && a.row === b.row);
const COMPANION = { size: 256, y: 298, x: [330, 800, 130, 985], bar: 116 };
const STORY = { x: 96, y: 616, w: 840, h: 344 };
const CHOICES = { x: 1000, y: 612, w: 824, h: 352, line: 38, pad: 12, font: '400 30px "Barlow", system-ui, sans-serif' };
const FOOT = { x: 64, y: 982, w: 1792, cell: 240, icon: 40, gap: 14 };   // (the five attributes stand in the middle of its rule)

const SCENE_FADE = 1.8;                                                           // seconds; <= NARRATION.TEXT_START
const ROLL_PHASES = ['wait_for_roll', 'rolling', 'hold_base', 'apply_mod', 'result'];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (p) => p * p * (3 - 2 * p);
const PLACE_FADE_MS = 1200;

// The fate coin of a skill check (tools/art/fateCoin.py): px of a frame and how large they are drawn, frames to a row; its frames: half a turn over itself, the light that
// runs over it, and it cracking across (how many a second); how many half turns there are in a roll, and how high it is thrown
const COIN = { cell: 112, scale: 3, cols: 12, turn: 16, gleam: 8, crack: 8, rate: 18, turns: 11, high: 44 };

export class EncounterRenderer {
    constructor(config, loader) {
        this.config = config;
        this.loader = loader;
        this.hotspots = [];
        // Store displayed values for smooth vital bar animations
        this.animatedVitals = {};
        this._glow = {};           // how lit each choice is (0 to 1)
        this._place = { id: null, from: null, at: 0 };   // the painting behind the scene, and the one it is fading from
    }

    // Smooth linear interpolation (Lerp) helper for numeric vitals
    getAnimatedValue(key, targetValue, speed = 8.0) {
        if (this.animatedVitals[key] === undefined) {
            this.animatedVitals[key] = targetValue;
            return targetValue;
        }

        const current = this.animatedVitals[key];
        const diff = targetValue - current;

        // Snap to target value if difference is negligible
        if (Math.abs(diff) < 0.05) {
            this.animatedVitals[key] = targetValue;
            return targetValue;
        }

        // Smooth step frame-by-frame toward target
        const step = diff * (speed * 0.016);
        this.animatedVitals[key] += step;
        return this.animatedVitals[key];
    }

    render(ctx, state) {
        this.hotspots = [];
        const scrollBounds = {};
        const attrCells = {};   // attribute -> its cell along the foot, so hovering it can say what it does (drawn last)
        const wayCells = {};    // a choice's item or ability -> its picture, whose card is shown on hover

        if (!state || (!state.text && !state.scene)) return;

        const {
            imageInfo, transition, text, decisions, gains = null, gainsAge = 0, party = [], currency = 0, skipMessageAnimation,
            textTimer = 0, stageTone = null, stageEffect = null, hasDoneIntro = false, canSkip = false, holdProgress = 0, hintPulse = 0, prologueSkip = null,
            actionPhase, hoveredElement, scrollOffsets, onLayoutUpdate
        } = state;

        const { CANVAS_WIDTH, CANVAS_HEIGHT } = this.config;
        const ui = new CanvasUI(ctx);
        const now = Date.now() / 1000;
        const dt = Math.min(0.1, now - (this._drawnAt || now));
        if (now - (this._drawnAt || 0) > 0.5) this._foot = 0;   // (another encounter: its attributes come in anew)
        this._drawnAt = now;

        // The one lit element: what the mouse is over, or the keyboard cursor (DECISION_n / BTN_ROLL)
        const focusId = hoveredElement ? hoveredElement.id : null;
        const rolling = ROLL_PHASES.includes(actionPhase);

        // --- Timing: the place and its figures, then the words. Only the very first screen of an encounter plays it. ---
        const played = skipMessageAnimation || hasDoneIntro;
        const sceneAlpha = played || (state.scene && state.scene.map) ? 1 : ease(clamp01(textTimer / SCENE_FADE));   // (finished before NARRATION.TEXT_START)
        const hasChoices = !!(decisions && decisions.length);
        const choicesAlpha = !hasChoices ? 0 : skipMessageAnimation ? 1 : decisionAlpha(textTimer, text, 0);
        // the glass behind the choices comes with them, and goes with them without a jump
        const was = this._choiceGlass || 0;
        const glass = this._choiceGlass = choicesAlpha > was ? choicesAlpha : was + (choicesAlpha - was) * Math.min(1, dt * 8);

        if (!state.scene || !state.scene.map) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT); }   // (else: over the map, SceneManager)

        // A stage's tone colors its fresh words and the embers; a stage's effect plays as it opens (stage fields: see story/encounters/story/prologue.js)
        const tone = TONES[stageTone] || TONES.warm;
        const stageAge = textTimer - STAGE_START_TIMER;
        ctx.save();
        if (stageEffect) {
            const jolt = fxShake(stageEffect, stageAge);
            if (jolt.x || jolt.y) ctx.translate(jolt.x, jolt.y);
        }

        const narration = this.layoutNarration(ctx, text, STORY.w, STORY.h);
        // what a choice earned lies in a bar across the foot: a long text moves up out of its way
        const lift = gains ? Math.max(0, STORY.y + Math.min(narration.totalHeight, STORY.h) + 24 - (CANVAS_HEIGHT - REWARDS_BAR_H)) * ease(clamp01(gainsAge / 0.3)) : 0;

        // It is acted out on the map (mapScene.js; the prologue on a march of its own: convoyScene.js). Who speaks in it comes in at the sides (the stage's `left`, or
        // the player's character, and its `image`), and goes again; the glass comes only with words or choices
        const scene = state.scene, ease1 = (was, to, rate) => was + (to - was) * Math.min(1, dt * rate);
        if (scene && scene.beat) (this.convoy = this.convoy || new ConvoyScene(this.loader, this.mapRenderers)).update(scene, scene.id, dt, [...party.slice(0, 1), ...(state.companions || []).map((c) => c.entity)]);
        else this.convoy = null;
        const talk = this.talkers(scene, scene && scene.speaks ? { left: state.leftInfo || (scene.close ? null : 'player'), right: imageInfo } : {}, dt);
        const deciding = scene && scene.map ? glass * (hasChoices && (decisions.length > 1 || decisions[0].type === 'skill_check') ? 1 : 0) : 0;   // the player has a choice to make: how they are, what they have
        this._deciding = ease1(this._deciding || 0, deciding, 6);
        this._foot = scene ? ease1(this._foot || 0, scene.map ? 1 : 0, 5) : 1;   // the attributes stay along the foot of every encounter, but not of the prologue's march
        const bandShare = this._bandShare = scene ? ease1(this._bandShare || 0, text ? 1 : choicesAlpha * 0.62, 5) : 1;
        const heroShare = scene ? 0 : this.heroShare(state.leftInfo, transition);   // how much of the player is there: 0 while another character has their place
        // --- The place, with its weather, and the two figures facing each other on it ---
        if (sceneAlpha > 0) {
            if (this.convoy) this.convoy.draw(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, sceneAlpha);
            else if (scene) { /* the map is there already */ }
            else if (this._drawPlace(ctx, state.backgroundId, sceneAlpha, CANVAS_WIDTH, CANVAS_HEIGHT)) this._drawWeather(ctx, state, sceneAlpha, CANVAS_WIDTH, CANVAS_HEIGHT);
            ctx.save();
            ctx.globalAlpha = sceneAlpha;
            if (!scene) drawSmoke(ctx, now, CANVAS_WIDTH, CANVAS_HEIGHT, 0.6 * sceneAlpha, true);
            if (!scene) this.drawShade(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, now);
            ctx.restore();
            ctx.save();
            ctx.translate(0, -lift);
            const speaking = state.leftInfo ? state.speaking : null;   // two characters talking to each other: the one who listens stands darker
            if (scene) {
                for (const [side, sign, x] of [['left', -1, FIGURE.heroX], ['right', 1, FIGURE.subjectX]]) {
                    const { who, share } = talk[side]; if (!who || share < 0.01) continue;
                    const w = side === 'right' && scene.beat === 'weaken' ? scene.said || 0 : 0, shake = side === 'right' && scene.beat === 'weaken' ? Math.sin(now * 34) * 6 * (1 - w) : 0;   // (he shakes with laughter, and fades with it)
                    ctx.save(); ctx.translate((side === 'left' ? FIGURE.side : CANVAS_WIDTH - FIGURE.side) - x + sign * (1 - share) * 90, shake + 46 * w);
                    if (who === 'player') { if (party[0]) this.drawHero(ctx, party[0], transition, sceneAlpha * share); }
                    else this.drawPicture(ctx, ui, who, x, sceneAlpha * share * (1 - 0.65 * w * w), { mirror: side === 'left', dim: !!speaking && speaking !== side });
                    ctx.restore();
                }
            } else {
                if (heroShare > 0) this.drawCompanions(ctx, ui, state.companions || [], sceneAlpha * heroShare, dt);
                if (party[0] && heroShare > 0) this.drawHero(ctx, party[0], transition, sceneAlpha * heroShare);
                this.drawLeft(ctx, ui, state.leftInfo, transition, sceneAlpha, speaking === 'right');
                this.drawSubject(ctx, ui, imageInfo, transition, sceneAlpha, speaking === 'left');
            }
            ctx.restore();
        }

        // Embers fill the whole screen, from the first frame of the scene
        const emberAlpha = played ? 1 : ease(clamp01(textTimer / 0.35));
        if (emberAlpha > 0 && !scene) this.drawEmbers(ctx, now, 0, CANVAS_WIDTH, CANVAS_HEIGHT, emberAlpha, tone.ember);

        if (sceneAlpha > 0) {
            if (scene && this._foot * (1 - bandShare) > 0.01) this.drawFootShade(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, sceneAlpha * this._foot * (1 - bandShare));   // (no words, no glass: the map lies right behind them)
            if (bandShare > 0.01) this.drawBand(ctx, ui, CANVAS_WIDTH, CANVAS_HEIGHT, sceneAlpha * bandShare, glass, lift);
            if (party[0] && heroShare > 0 && !scene) this.drawHeroPlate(ctx, ui, party[0], transition, currency, sceneAlpha * heroShare);
            else if (party[0] && this._deciding > 0.01) this.drawHeroPlate(ctx, ui, party[0], transition, currency, this._deciding);
        }

        // --- The words ---
        if (textTimer >= NARRATION.TEXT_START || skipMessageAnimation) {
            ctx.save();
            ctx.translate(0, -lift);
            scrollBounds.text = this.drawNarration(ctx, ui, narration, { text, textTimer, skip: skipMessageAnimation, tint: tone.word, offset: scrollOffsets?.text || 0, focusId, now });
            ctx.restore();
        }

        // --- The choices ---
        if (choicesAlpha > 0) scrollBounds.decisions = this.drawChoices(ctx, ui, decisions, { text, textTimer, skip: skipMessageAnimation, offset: scrollOffsets?.decisions || 0, focusId, dt, party, wayCells });

        // --- The foot: the hero's attributes, and the way to skip ---
        if (party[0] && sceneAlpha * this._foot > 0.01) this.drawAttributes(ctx, ui, party[0], sceneAlpha * this._foot, attrCells);

        // Skipping is a deliberate act: hold the button / Enter / Space. (The skill-check popup has its own prompt.)
        if (canSkip && !rolling) this.drawHoldPrompt(ctx, CANVAS_WIDTH - 64, FOOT.y + 58, 'right', holdProgress, hintPulse, 1);

        // The prologue can be skipped as a whole: hold this button (or Escape). Top right, out of the way of the words.
        if (prologueSkip && !(scene && scene.beat === 'faint')) {
            const label = 'Hold to skip the prologue';
            ctx.save();
            ctx.font = UITheme.fonts.italic;
            const totalW = 30 + 14 + ctx.measureText(label).width;
            ctx.restore();
            const px = CANVAS_WIDTH - 64, py = 84;
            this.hotspots.push({ id: 'BTN_SKIP_PROLOGUE', x: px - totalW - 16, y: py - 40, w: totalW + 32, h: 56 });
            const over = focusId === 'BTN_SKIP_PROLOGUE';
            this.drawHoldPrompt(ctx, px, py, 'right', prologueSkip.progress, Math.max(prologueSkip.pulse, over ? 0.9 : 0), 1, label);
        }

        if (rolling) this.drawRoll(ctx, ui, state, focusId, CANVAS_WIDTH, CANVAS_HEIGHT);

        // the colour wash of the stage's effect (a flash, a blast, a glow)
        const wash = stageEffect ? fxFlash(stageEffect, stageAge) : null;
        if (wash) {
            ctx.fillStyle = `rgba(${wash.rgb[0]},${wash.rgb[1]},${wash.rgb[2]},${wash.alpha.toFixed(3)})`;
            ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        }
        ctx.restore();   // (the stage's jolt)

        // What the attribute under the mouse does (the row is passive, so the keyboard has nothing to select here)
        if (sceneAlpha > 0.9 && !gains && !rolling && state.mouse && !state.isUsingKeyboard) {
            const hit = statAt(attrCells, state.mouse), way = statAt(wayCells, state.mouse);
            if (way) this.drawWayCard(ui, wayCells[way], party[0], CANVAS_WIDTH, CANVAS_HEIGHT);
            if (hit) drawStatTooltip(ui, hit, attrCells[hit], { placement: 'above', ...helpOptionsFor(party[0], gameState.difficulty || 'normal') });
        }

        // toasts raised elsewhere (ui/toasts.js) float up on the right, over the scene
        const toasts = gameState.ui?.toasts;
        if (toasts && toasts.length > 0) drawToasts(ctx, ui, this.loader, toasts, BAND_Y - 24, CANVAS_WIDTH - 24);

        // what the choice earned, all of it at once, in the same bar as a battle's
        if (gains) {
            const y = CANVAS_HEIGHT - REWARDS_BAR_H;
            ctx.save();
            ctx.globalAlpha = ease(Math.min(1, gainsAge / 0.3));
            ui.drawRect(0, y, CANVAS_WIDTH, REWARDS_BAR_H, '#0b0b0d', true);   // (the attributes are under it)
            drawMessageBar(ui, 0, y, CANVAS_WIDTH, REWARDS_BAR_H);
            drawRewardsBar(ui, this.loader, gains, { x: 0, y, w: CANVAS_WIDTH, h: REWARDS_BAR_H }, this.hotspots, focusId, this.itemCards(ui));
            ctx.restore();
        }

        if (state.defeatAlpha > 0) drawCinematicBanner(ui, 'PARTY SLAIN', UITheme.colors.targetRed || '#cc0000', state.defeatAlpha, this.config);

        if (onLayoutUpdate) onLayoutUpdate(this.hotspots, scrollBounds);
    }

    /** The cards of the items (ui/tooltipSystem.js), the same as in the bag. */
    itemCards(ui) {
        this.tooltips = this.tooltips || new TooltipSystem(ui, this.loader);
        this.tooltips.ui = ui;
        return this.tooltips;
    }

    /** The card of what a choice is made with, over its picture `r`: an item's, or an ability's with what it costs `member`. */
    drawWayCard(ui, r, member, W, H) {
        const id = r.picture.id, ability = String(id).startsWith('ability:') ? AbilityDefinitions[id.slice(8)] : null;
        if (!ability) {
            this.itemCards(ui).render({ loader: this.loader, hoveredHitboxId: id, filteredInventory: [{ defId: id }], member }, [{ ...r, id, type: 'inventory', index: 0, cardAbove: r.y - 10 }]);
            return;
        }
        const opts = { member, places: true, name: ability.name }, lay = layoutAbilityCard(ui, ability, 480, opts);
        const x = Math.max(24, Math.min(W - 24 - lay.cardW, r.x + (r.w - lay.cardW) / 2)), y = Math.max(24, Math.min(H - 24 - lay.h, r.y - 10 - lay.h));
        ui.drawRect(x, y, lay.cardW, lay.h, UITheme.colors.bgScale[0], true);   // (opaque: the card lies over the scene)
        drawAbilityCard(ui, this.loader, ability, { ...opts, x, y, w: 480 });
    }

    /** The painting darkens toward the top and the edges, and breathes. */
    drawShade(ctx, w, h, now) {
        const top = ctx.createLinearGradient(0, 0, 0, 300);
        top.addColorStop(0, 'rgba(4, 5, 8, 0.78)');
        top.addColorStop(0.5, 'rgba(4, 5, 8, 0.38)');
        top.addColorStop(1, 'rgba(4, 5, 8, 0)');
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, w, 300);
        const breath = 0.5 + 0.5 * Math.sin(now * 0.7);
        const vig = ctx.createRadialGradient(w / 2, 400, 420, w / 2, 400, 1240);
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, `rgba(0, 0, 0, ${(0.5 + 0.1 * breath).toFixed(3)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
    }

    /** The dark glass the words lie on: it rises out of the ground at the figures' feet. Its right half fills in with the choices. */
    drawBand(ctx, ui, w, h, alpha, choices, lift) {
        const y = BAND_Y - lift;
        ctx.save();
        ctx.globalAlpha = alpha;
        drawGlassBand(ui, y, h - y, w, { rise: 110 });   // (the figures stand on its line)

        // between the story and the choices
        if (choices > 0.01) {
            ctx.globalAlpha = alpha * choices;
            const line = ctx.createLinearGradient(0, CHOICES.y - 24, 0, CHOICES.y + CHOICES.h + 12);
            line.addColorStop(0, 'rgba(194, 161, 79, 0)');
            line.addColorStop(0.2, 'rgba(194, 161, 79, 0.5)');
            line.addColorStop(0.8, 'rgba(194, 161, 79, 0.5)');
            line.addColorStop(1, 'rgba(194, 161, 79, 0)');
            ctx.fillStyle = line;
            ctx.fillRect(CHOICES.x, CHOICES.y - 24, 1.5, CHOICES.h + 36);
        }
        ctx.restore();
    }

    /** A shade along the foot of the map, for the attributes to be read on while nobody speaks and nothing is asked. */
    drawFootShade(ctx, w, h, alpha) {
        const y = FOOT.y - 70, shade = ctx.createLinearGradient(0, y, 0, FOOT.y + 10);
        shade.addColorStop(0, 'rgba(8, 9, 13, 0)');
        shade.addColorStop(1, 'rgba(8, 9, 13, 0.82)');
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = shade;
        ctx.fillRect(0, y, w, h - y);
        ctx.restore();
    }

    /** The story, word by word (ui/narration.js), on the left of the glass. Returns what the mouse wheel scrolls. */
    drawNarration(ctx, ui, layout, { text, textTimer, skip, tint, offset, focusId, now }) {
        const { lines, lineHeight, totalHeight, font } = layout;
        const maxScroll = Math.max(0, totalHeight - STORY.h);
        const scroll = Math.max(0, Math.min(offset, maxScroll));
        const plan = narrationPlan(text);
        const wordT = textTimer - NARRATION.TEXT_START;
        const startY = STORY.y - scroll;

        ui.startClip(STORY.x - 24, STORY.y - 16, STORY.w + 48, STORY.h + 32);
        ctx.font = font;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        lines.forEach((line) => {
            const y = startY + line.y;
            if (y + lineHeight < STORY.y - 16 || y > STORY.y + STORY.h + 16) return;
            let x = STORY.x;
            line.words.forEach((w) => {
                const age = wordT - plan.starts[w.index];
                const a = skip ? 1 : clamp01(age / NARRATION.WORD_FADE);
                if (a > 0) {
                    const e = ease(a);
                    // ember glow: a word is warm as it arrives and cools to bone
                    const glow = skip ? 0 : Math.max(0, 1 - age / NARRATION.EMBER_GLOW);
                    const g = glow * glow;
                    const mix = (i) => Math.round(BONE[i] + (tint[i] - BONE[i]) * g);
                    ctx.save();
                    ctx.globalAlpha = e;
                    ctx.shadowColor = g > 0.02 ? `rgba(${tint[0]},${tint[1]},${tint[2]},${(0.85 * g).toFixed(3)})` : 'rgba(0,0,0,0.9)';
                    ctx.shadowBlur = g > 0.02 ? 6 + 20 * g : 8;
                    ctx.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
                    ctx.fillText(w.text, x, y + (1 - e) * NARRATION.WORD_RISE);
                    ctx.restore();
                }
                x += w.width + line.spaceW;
            });
        });
        ui.endClip();

        const alpha = skip ? 1 : clamp01(wordT / 0.5);
        if (maxScroll > 0 && alpha > 0) {
            ctx.save();
            ctx.globalAlpha = alpha;
            this.drawScroller(ui, 'SCROLL_THUMB_TEXT', STORY.x - 48, STORY, scroll, maxScroll, focusId, true);
            ctx.restore();
        }
        return { bounds: { x: STORY.x - 32, y: STORY.y, w: STORY.w + 64, h: STORY.h }, maxScroll, viewportH: STORY.h };
    }

    drawScroller(ui, id, x, box, scroll, maxScroll, focusId, live) {
        const w = UITheme.scrollbar.width;
        const thumb = ui.drawScrollbar(x, box.y, w, box.h, scroll, maxScroll, box.h, ui.flags(id, focusId));
        if (thumb && live) this.hotspots.push({ id, x: x - 10, y: thumb.y, w: w + 20, h: thumb.h, zIndex: 10 });
    }

    /**
     * The choices hang from the line beside the story, like the words of the title screen's menu: the lit one slides out, turns to gold and gets
     * the brass diamond. One that rolls the dice shows its attribute's picture, the name in gold, and what the hero adds to the roll at the end.
     */
    drawChoices(ctx, ui, decisions, { text, textTimer, skip, offset, focusId, dt, party, wayCells = {} }) {
        const C = UITheme.colors, attrs = (party[0] && party[0].attributes) || {};
        const labels = decisions.map(d => choiceLabel(d.text, d.way));
        const textX = CHOICES.x + (labels.some(l => l.attribute || l.lead) ? 86 : 42);
        const textW = CHOICES.x + CHOICES.w - 84 - textX;
        const wrapped = labels.map(l => ui.getWrappedLines(l.text, textW - (l.attribute && l.lead ? 62 : 0), CHOICES.font));   // (a roll that costs something: two numbers)
        // many choices stand closer together, so that they fit without scrolling where they can
        const words = wrapped.reduce((n, lines) => n + Math.max(1, lines.length) * CHOICES.line, 0);
        const pad = Math.max(5, Math.min(CHOICES.pad, Math.floor((CHOICES.h - words) / (2 * labels.length))));
        const rows = labels.map(({ attribute, lead }, i) => ({ attribute, lead: lead || (attribute && `${statName(attribute)}:`), way: decisions[i].way, lines: wrapped[i], h: Math.max(1, wrapped[i].length) * CHOICES.line + pad * 2 }));
        const total = rows.reduce((n, r) => n + r.h, 0);
        const maxScroll = Math.max(0, total - CHOICES.h);
        const scroll = Math.max(0, Math.min(offset, maxScroll));

        ui.startClip(CHOICES.x - 24, CHOICES.y - 8, CHOICES.w + 48, CHOICES.h + 16);
        let y = CHOICES.y - scroll;
        rows.forEach((row, index) => {
            const id = `DECISION_${index}`, top = y;
            y += row.h;
            // The choices surface one after another; one can be picked only once it is clearly there
            const alpha = skip ? 1 : decisionAlpha(textTimer, text, index);
            const ready = alpha >= NARRATION.DECISION_READY;
            const on = this._glow[id] || 0;
            const k = this._glow[id] = on + ((ready && focusId === id ? 1 : 0) - on) * Math.min(1, dt * 14);
            if (alpha <= 0 || top + row.h <= CHOICES.y || top >= CHOICES.y + CHOICES.h) return;
            if (ready) this.hotspots.push({ id, x: CHOICES.x, y: top + 2, w: CHOICES.w, h: row.h - 4, clickSfx: UI_SFX.step });

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(0, (1 - alpha) * 14);
            if (k > 0.01) {
                const wash = ctx.createLinearGradient(CHOICES.x, 0, CHOICES.x + CHOICES.w, 0);
                wash.addColorStop(0, `rgba(201, 166, 79, ${0.22 * k})`);
                wash.addColorStop(1, 'rgba(201, 166, 79, 0)');
                ctx.fillStyle = wash;
                ctx.fillRect(CHOICES.x, top + 2, CHOICES.w, row.h - 4);
                drawDiamond(ctx, CHOICES.x + 0.75, top + row.h / 2, 6, k);
            }
            const slide = 10 * k, first = top + pad + CHOICES.line / 2;
            const color = ready ? ui.stateTextColor(ui.flags(id, focusId), C.textMain) : C.textMain;
            if (row.way?.picture) {
                const r = { x: Math.round(CHOICES.x + 37 + slide), y: Math.round(first - 16), w: 32, h: 32, picture: row.way.picture };
                ui.drawItemIcon(this.loader, r.picture, r.x, r.y, r.w);
                if (ready && r.y + 16 > CHOICES.y && r.y + 16 < CHOICES.y + CHOICES.h) wayCells[id] = r;   // (not one scrolled out of view)
            } else if (row.attribute) drawStatIcon(ui, this.loader, row.attribute, CHOICES.x + 36 + slide, first, 34);
            row.lines.forEach((line, i) => {
                const ly = first + i * CHOICES.line + 1;
                ui.drawText(line, textX + slide, ly, CHOICES.font, color, 'left', 'middle');
                if (row.lead && i === 0) ui.drawText(row.lead, textX + slide, ly, CHOICES.font, C.textHighlight, 'left', 'middle');
            });
            if (row.attribute) {
                ui.drawText(formatModifier(rollModifier(attrs[row.attribute] || 0, gameState.difficulty || 'normal')), CHOICES.x + CHOICES.w - 24, first + 1,
                    UITheme.fonts.statValue, C.textHighlight, 'right', 'middle');
            }
            if (row.way) {   // what it costs them, or how many are left
                const { cost = {}, left } = row.way, [n, color] = cost.insight ? [cost.insight, C.ins] : cost.stamina ? [cost.stamina, C.stm] : [null, C.textMuted];
                if (n || left) ui.drawText(n ? `-${n}` : `x${left}`, CHOICES.x + CHOICES.w - (row.attribute ? 86 : 24), first + 1, UITheme.fonts.statValue, color, 'right', 'middle');
            }
            if (index < rows.length - 1) ui.drawRule(textX, top + row.h, CHOICES.x + CHOICES.w - textX, C.border, 'left');
            ctx.restore();
        });
        ui.endClip();

        if (maxScroll > 0) {
            const alpha = skip ? 1 : decisionAlpha(textTimer, text, 0);
            ctx.save();
            ctx.globalAlpha = alpha;
            this.drawScroller(ui, 'SCROLL_THUMB_DECISIONS', CHOICES.x + CHOICES.w + 20, CHOICES, scroll, maxScroll, focusId, alpha > 0.8);
            ctx.restore();
        }
        return { bounds: { x: CHOICES.x, y: CHOICES.y, w: CHOICES.w + 48, h: CHOICES.h }, maxScroll, viewportH: CHOICES.h };
    }

    /** Along the foot, in the middle, each attribute: its icon, its name, and under the name its value and what it adds to a roll. */
    drawAttributes(ctx, ui, member, alpha, cells) {
        const attrs = member.attributes || {};
        ctx.save();
        ctx.globalAlpha = alpha;
        ui.drawRule(FOOT.x, FOOT.y, FOOT.w, UITheme.colors.border);
        const left = FOOT.x + (FOOT.w - FOOT.cell * ATTRIBUTES.length) / 2, wide = (text, font) => { ctx.font = font; return ctx.measureText(text).width; };
        ATTRIBUTES.forEach((id, i) => {
            const F = UITheme.fonts, x = left + i * FOOT.cell, val = `${attrs[id] || 0}`, mod = formatModifier(rollModifier(attrs[id] || 0, gameState.difficulty || 'normal'));
            cells[id] = { x: x + 4, y: FOOT.y + 8, w: FOOT.cell - 8, h: 80 };
            const nameW = wide(statName(id), F.cardSmall), valW = wide(val, F.statValue), modW = wide(mod, F.cardSmall);
            const from = Math.round(x + (FOOT.cell - FOOT.icon - FOOT.gap - nameW) / 2), mid = from + FOOT.icon + FOOT.gap + nameW / 2, at = Math.round(mid - (valW + 12 + modW) / 2);
            drawStatIcon(ui, this.loader, id, from, FOOT.y + 48, FOOT.icon);
            ui.drawText(statName(id), from + FOOT.icon + FOOT.gap, FOOT.y + 40, F.cardSmall, UITheme.colors.textMuted);
            ui.drawText(val, at, FOOT.y + 70, F.statValue, UITheme.colors.textMain);
            ui.drawText(mod, at + valW + 12, FOOT.y + 70, F.cardSmall, UITheme.colors.textHighlight);
        });
        ctx.restore();
    }

    /** The skill check: the scene dims and an old coin comes forward with the roll on it, what is added to it on one side and what has to be reached on the other. */
    drawRoll(ctx, ui, state, focusId, W, H) {
        const { actionPhase, rollData, rollTimer, rollAttribute, rollSpun = 0, holdProgress = 0, hintPulse = 0 } = state;
        const { displayVal, mod, dc, isSuccess } = rollData;
        const C = UITheme.colors, w = 900, h = 600, x = (W - w) / 2, y = (H - h) / 2, cx = W / 2, cy = y + 330;
        ctx.save();
        ctx.fillStyle = 'rgba(3, 4, 7, 0.66)';
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ui.panelPath(x, y, w, h);
        ctx.fillStyle = 'rgba(8, 10, 14, 0.965)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 218, 200, 0.22)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ui.drawText('SKILL CHECK', cx, y + 58, STAGE_FONT.kicker, C.textHighlight, 'center', 'alphabetic', undefined, 3);
        const name = rollAttribute ? statName(rollAttribute) : 'Fate';
        ui.drawText(name, cx, y + 122, STAGE_FONT.heading.replace('76px', '60px'), C.textMain, 'center');
        ui.drawRule(x + 120, y + 150, w - 240, C.textHighlight);

        // how far this phase is, and what swells in it: the modifier first, then the roll it is added to; the result beats three times and settles
        let modSwell = 0, diceSwell = 0, beat = 0, shown = displayVal;
        if (actionPhase === 'apply_mod') {
            const p = clamp01(1 - rollTimer / 2.5), first = Math.min(p / 0.5, 1);
            modSwell = Math.sin(first * Math.PI);
            if (p > 0.5) diceSwell = Math.sin((p - 0.5) / 0.5 * Math.PI);
            shown = first < 1 ? rollData.d20 : rollData.total;
        } else if (actionPhase === 'result') {
            const p = Math.min(clamp01(1 - rollTimer / 3.5) * 1.25, 1);
            beat = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p);
            shown = rollData.total;
        }
        const done = actionPhase === 'result';
        const verdict = isSuccess ? C.success : C.failure;
        const color = done ? verdict : C.textHighlight;

        const side = (label, value, sx, valueColor, swell = 0) => {
            ctx.save();
            ctx.translate(sx, cy);
            ctx.scale(1 + swell * 0.2, 1 + swell * 0.2);
            ui.drawText(label.toUpperCase(), 0, -52, STAGE_FONT.kicker, C.textMuted, 'center', 'alphabetic', undefined, 2);
            if (swell > 0) { ctx.shadowColor = valueColor; ctx.shadowBlur = 36 * swell; }
            ui.drawText(value, 0, 36, UITheme.fonts.display.replace('104px', '80px'), valueColor, 'center');
            ctx.restore();
        };
        side('Modifier', mod >= 0 ? `+${mod}` : `${mod}`, cx - 290, actionPhase === 'apply_mod' ? (mod >= 0 ? C.success : C.failure) : C.textMain, modSwell);
        side('Threshold', `${dc}`, cx + 290, C.textMain);

        // the coin, the number on its bare middle: it waits, is thrown and turns over and over, falls back and rocks to rest; at the end the light runs over it, or it cracks
        const swell = 1 + diceSwell * 0.1 + beat * 0.07, since = done ? 3.5 - rollTimer : 0, now = performance.now() / 1000, T = COIN.turn;
        let frame = 0, shake = 0, up = 0;
        if (actionPhase === 'wait_for_roll') up = 3 + Math.sin(now * 1.8) * 3;
        else if (actionPhase === 'rolling') {
            const thrown = clamp01(rollSpun / 0.8), rest = clamp01((rollSpun - 0.8) / 0.2);   // (in the air, then two small rocks where it lies)
            frame = rollSpun < 0.8 ? Math.round((1 - (1 - thrown) ** 1.7) * COIN.turns * T) : Math.round(Math.sin(rest * Math.PI * 4) * 2.4 * (1 - rest));
            up = rollSpun < 0.8 ? Math.sin(thrown * Math.PI) * COIN.high : Math.abs(Math.sin(rest * Math.PI * 2)) * 9 * (1 - rest);
        } else if (done && !isSuccess) shake = Math.sin(since * 70) * 7 * Math.max(0, 1 - since / 0.45);
        frame = ((frame % T) + T) % T;
        const flat = Math.cos(frame / T * Math.PI);   // how much of its face is seen: the number lies on it
        if (done) { const k = Math.floor(since * COIN.rate); frame = isSuccess ? (k < COIN.gleam ? T + k : 0) : T + COIN.gleam + Math.min(k, COIN.crack - 1); }
        ctx.save();
        ctx.translate(cx + Math.round(shake), cy);
        const sheet = this.loader ? this.loader.get('fateCoin') : null, n = COIN.cell, big = n * COIN.scale;
        ctx.fillStyle = `rgba(0, 0, 0, ${0.5 - up / COIN.high * 0.3})`;   // its shadow, on what it falls to
        ctx.beginPath(); ctx.ellipse(0, 156, 104 - up * 0.45, 9 - up * 0.04, 0, 0, Math.PI * 2); ctx.fill();
        ctx.translate(0, -Math.round(up));
        ctx.scale(swell, swell);
        if (sheet) {
            if (done) { ctx.shadowColor = verdict; ctx.shadowBlur = 18 + 34 * beat; }
            else if (diceSwell > 0) { ctx.shadowColor = verdict; ctx.shadowBlur = 44 * diceSwell; }
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(sheet, (frame % COIN.cols) * n, Math.floor(frame / COIN.cols) * n, n, n, -big / 2, -big / 2, big, big);
        }
        if (Math.abs(flat) > 0.16) {
            ctx.scale(1, Math.abs(flat));
            ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
            ctx.shadowBlur = 10;
            ui.drawText(`${shown}`, 0, 5, UITheme.fonts.display.replace('104px', '88px'), color, 'center', 'middle');
        }
        ctx.restore();

        if (actionPhase === 'wait_for_roll') {
            const b = { x: cx - 160, y: y + h - 104, w: 320, h: 68 };
            this.hotspots.push({ id: 'BTN_ROLL', ...b });
            ui.drawButton(b.x, b.y, b.w, b.h, 'Roll', ui.flags('BTN_ROLL', focusId));
        } else if (done) {
            ctx.save();
            ctx.translate(cx, y + h - 56);
            ctx.scale(1 + beat * 0.08, 1 + beat * 0.08);
            ctx.shadowColor = verdict;
            ctx.shadowBlur = 24 + 24 * beat;
            ui.drawText(isSuccess ? 'Success' : 'Failed', 0, 0, UITheme.fonts.header, verdict, 'center');
            ctx.restore();
        } else {
            this.drawHoldPrompt(ctx, cx, y + h - 56, 'center', holdProgress, hintPulse, 1);
        }
        ctx.restore();
    }

    /** The encounter's picture on the right, facing the hero; it fades over when a stage brings another. */
    drawSubject(ctx, ui, imageInfo, transition, baseAlpha, dim = false) {
        const before = transition && transition.active ? transition.previousImageInfo : null;
        if (before && !samePicture(before, imageInfo)) {
            const p = ease(transition.progress);
            this.drawPicture(ctx, ui, before, FIGURE.subjectX, (1 - p) * baseAlpha);
            this.drawPicture(ctx, ui, imageInfo, FIGURE.subjectX, p * baseAlpha, { dim });
        } else this.drawPicture(ctx, ui, imageInfo, FIGURE.subjectX, baseAlpha, { dim });
    }

    /** Another character in the player's place (a stage's `left`: encounterModel.js getLeft), turned to face whoever is on the right. */
    drawLeft(ctx, ui, info, transition, baseAlpha, dim = false) {
        const before = transition && transition.active ? transition.previousLeft : null;
        if (!info && !before) return;
        const same = info && before && samePicture(before, info), p = transition && transition.active && !same ? ease(transition.progress) : 1;
        if (before && !same) this.drawPicture(ctx, ui, before, FIGURE.heroX, (1 - p) * baseAlpha, { mirror: true });
        this.drawPicture(ctx, ui, info, FIGURE.heroX, p * baseAlpha, { mirror: true, dim });
    }

    /** Who stands at each side of a watched stage, and how much of them has come in: { left: { who, share }, right }. One leaves before another comes; the same
     *  one in another pose just changes. */
    talkers(scene, want, dt) {
        if (!scene) return (this._talkers = null);
        const at = this._talkers = this._talkers || { left: { who: null, share: 0 }, right: { who: null, share: 0 } };
        for (const side of ['left', 'right']) {
            const t = at[side], to = want[side] && (want[side] === 'player' || want[side].sheet) ? want[side] : null;
            if (to && (t.share < 0.02 || (t.who && t.who.sheet === to.sheet))) t.who = to;
            t.share += ((to && to === t.who ? 1 : 0) - t.share) * Math.min(1, dt * 7);
        }
        return at;
    }

    /** How much of the player (and their party, and their plate) is shown, 0..1: they give way while a stage puts someone else, or no one, on the left. */
    heroShare(leftInfo, transition) {
        const before = transition && transition.active ? transition.previousLeft : null;
        if (!transition || !transition.active || !before === !leftInfo) return leftInfo ? 0 : 1;
        const p = ease(transition.progress);
        return leftInfo ? 1 - p : p;
    }

    /** One figure of an encounter, around `centerX`. */
    drawPicture(ctx, ui, info, centerX, alpha, { mirror = false, dim = false } = {}) {
        const sheet = info && info.sheet && this.loader ? this.loader.get(info.sheet) : null;
        if (!sheet || alpha <= 0) return;
        // a sheet is a grid of 128 px cells; a picture made at another size names it (image: { sheet, col, row, size: 193 }) and is drawn at the same zoom
        const n = info.size || 128, sx = (info.col || 0) * n, sy = (info.row || 0) * n;
        const scale = pictureScale(info), size = n * scale;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = false;
        if (dim) ctx.filter = LISTENING;
        ctx.translate(centerX, figureTop(sheet, sx, sy, n, scale));
        if (mirror) ctx.scale(-1, 1);
        const soft = softCell(sheet, sx, sy, n);   // (a picture cut off at its edge fades out there)
        if (soft) ctx.drawImage(soft, -size / 2, 0, size, size);
        else ui.drawSprite(sheet, sx, sy, n, n, -size / 2, 0, size, size);
        ctx.restore();
    }

    /** Who was shown before, while one hero gives way to another (or falls); null otherwise. */
    outgoing(member, transition) {
        const prev = transition && transition.active ? transition.previousPartyMember : null;
        return prev && (prev.name !== member.name || (prev.hp > 0 && member.hp <= 0)) ? prev : null;
    }

    /** The hero on the left. The art faces left, as it does in battle, where the party is seen from behind: here it is mirrored to face the scene. */
    drawHero(ctx, member, transition, baseAlpha) {
        const draw = (who, alpha) => {
            const sheet = who && this.loader ? this.loader.get(who.spritePortrait) : null;
            if (!sheet || alpha <= 0) return;
            const size = 128 * FIGURE.scale;
            ctx.save();
            ctx.globalAlpha = alpha * baseAlpha;
            ctx.imageSmoothingEnabled = false;
            ctx.translate(FIGURE.heroX + size / 2, figureTop(sheet, 0, 0, 128, FIGURE.scale));
            ctx.scale(-1, 1);
            if (isCursed(who)) drawCursedPortrait(ctx, sheet, 0, 0, 128, 128, 0, 0, size, size, alpha * baseAlpha);
            else ctx.drawImage(sheet, 0, 0, 128, 128, 0, 0, size, size);
            ctx.restore();
        };
        const prev = this.outgoing(member, transition);
        const p = prev ? ease(transition.progress) : 1;
        if (prev) draw(prev, 1 - p);
        draw(member, p);
    }

    /** A shared encounter: the rest of the players' line-up standing behind the hero, each with their player's name and their health. The fallen are dim. */
    drawCompanions(ctx, ui, companions, baseAlpha, dt) {
        const C = UITheme.colors, S = COMPANION, seen = this._companionAlpha || {}, now = {};
        companions.slice(0, S.x.length).forEach((who, i) => {
            const alpha = now[who.id] = Math.min(1, (seen[who.id] || 0) + dt * 2.5);   // (one who steps back comes in softly)
            const m = who.entity, sheet = this.loader ? this.loader.get(m.spritePortrait) : null, down = m.hp <= 0, x = S.x[i];
            ctx.save();
            ctx.globalAlpha = alpha * baseAlpha * (down ? 0.4 : 1);
            if (sheet) {
                ctx.save();
                ctx.imageSmoothingEnabled = false;
                ctx.translate(x + S.size / 2, S.y);
                ctx.scale(-1, 1);
                if (isCursed(m)) drawCursedPortrait(ctx, sheet, 0, 0, 128, 128, 0, 0, S.size, S.size, ctx.globalAlpha);
                else ctx.drawImage(sheet, 0, 0, 128, 128, 0, 0, S.size, S.size);
                ctx.restore();
            }
            ctx.globalAlpha = alpha * baseAlpha;
            ctx.shadowColor = '#000';
            ctx.shadowBlur = 6;
            ui.drawText(who.owner, x, S.y - 6, UITheme.fonts.cardSmall, down ? C.hp : C.textMain, 'center', 'alphabetic', 180);
            ctx.shadowBlur = 0;
            const left = x - S.bar / 2, full = Math.max(0, Math.min(1, m.hp / (m.maxHp || 1)));
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(left - 1, S.y + 3, S.bar + 2, 7);
            ctx.fillStyle = C.hp;
            ctx.fillRect(left, S.y + 4, Math.round(S.bar * full), 5);
            ctx.restore();
        });
        this._companionAlpha = now;
    }

    /** Top left: the hero's name, their vitals, the purse, and what they are suffering from. */
    drawHeroPlate(ctx, ui, member, transition, currency, alpha) {
        const C = UITheme.colors, { x, y, w } = PLATE;
        const prev = this.outgoing(member, transition);
        const who = prev && transition.progress < 0.5 ? prev : member;
        const effects = who.statusEffects || [];
        ctx.save();
        ctx.globalAlpha = alpha;
        // a shade out of the corner, without an edge
        ctx.save();
        ctx.scale(w + 230, y + (effects.length ? 390 : 350));
        const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        shade.addColorStop(0, 'rgba(8, 10, 14, 0.86)');
        shade.addColorStop(0.6, 'rgba(8, 10, 14, 0.66)');
        shade.addColorStop(1, 'rgba(8, 10, 14, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 1, 1);
        ctx.restore();

        ui.drawText(who.name, x, y + 52, STAGE_FONT.title, who.hp <= 0 ? C.hp : C.textMain, 'left', 'alphabetic', w);
        ui.drawRule(x, y + 68, w, C.textHighlight, 'left');
        const key = who.name || 'active_char';
        [['hp', who.hp, who.maxHp], ['stamina', who.stamina, who.maxStamina], ['insight', who.insight || 0, who.maxInsight || 100]]
            .forEach(([id, now, max], i) => drawVital(ui, this.loader, id, this.getAnimatedValue(`${key}_${id}`, now), max, x, y + 88 + i * 32, w, { color: C.textMain }));
        ui.drawText('Currency', x, y + 200, UITheme.fonts.cardSmall, C.textMuted);
        ui.drawText(`${currency}`, x + w, y + 200, UITheme.fonts.statValue, C.textHighlight, 'right');
        this.drawStatusEffects(ctx, ui, effects, x, y + 220, w);
        ctx.restore();
    }

    drawStatusEffects(ctx, ui, effects, x, y, w) {
        const size = STATUS_ICON, step = size + 8;
        effects.slice(0, Math.floor((w + 8) / step)).forEach((effect, i) => {
            const at = x + i * step;
            StatusTips.track(effect, at, y, size);   // what it does, on hover (ui/statusTooltip.js)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(at, y, size, size);
            ui.drawRect(at, y, size, size, UITheme.colors.border, false);
            if (!drawStatusIcon(ctx, this.loader, effect, at, y)) ui.drawText(effect.name ? effect.name.charAt(0) : '?', at + size / 2, y + size / 2 + 2, UITheme.fonts.cardSmall, UITheme.colors.textMain, 'center', 'middle');
            if (effect.stacks > 1) {
                ctx.save();
                ctx.shadowColor = '#000';
                ctx.shadowBlur = 5;
                ui.drawText(`${effect.stacks}`, at + size + 2, y + size + 2, UITheme.fonts.cardMono, '#ffffff', 'right');
                ctx.restore();
            }
        });
    }

    /**
     * Lays the narration out for left-aligned, word-by-word drawing. Paragraphs split at "\n" and words at spaces, exactly as
     * narrationPlan() counts them, so `index` is the word's place in the reveal schedule. Picks the largest size that fits.
     */
    layoutNarration(ctx, text, maxWidth, viewportH) {
        const key = `${text}|${maxWidth}|${viewportH}`;
        if (this._layoutKey === key && this._layout) return this._layout;

        const paragraphs = String(text || '').split('\n');
        let best = null;
        for (let k = 0; k < NARRATION_SIZES.length; k++) {
            const size = NARRATION_SIZES[k];
            const font = `500 ${size}px "Cormorant Garamond", Georgia, serif`;
            const lineHeight = Math.round(size * 1.42);
            ctx.save();
            ctx.font = font;
            const spaceW = ctx.measureText(' ').width;
            const lines = [];
            let index = 0, y = 0;
            paragraphs.forEach((paragraph, p) => {
                const words = paragraph.split(' ').filter(Boolean);
                if (words.length === 0) { if (p > 0) y += lineHeight * 0.4; return; }
                if (p > 0 && lines.length) y += lineHeight * 0.45;           // a breath between paragraphs
                let cur = { words: [], width: 0, y, spaceW };
                words.forEach((word) => {
                    const w = ctx.measureText(word).width;
                    const add = cur.words.length ? spaceW + w : w;
                    if (cur.words.length && cur.width + add > maxWidth) {
                        lines.push(cur);
                        y += lineHeight;
                        cur = { words: [], width: 0, y, spaceW };
                    }
                    cur.width += cur.words.length ? spaceW + w : w;
                    cur.words.push({ text: word, width: w, index: index++ });
                });
                lines.push(cur);
                y += lineHeight;
            });
            ctx.restore();
            best = { lines, lineHeight, totalHeight: y, font };
            if (y <= viewportH) break;     // fits at this size
        }
        this._layoutKey = key;
        this._layout = best;
        return best;
    }

    /** The painting of the place over the whole screen; when a stage brings another one it fades over. False when there is none (or it is not loaded): the screen is plain. */
    /* the weather the encounter names (the prologue's storm), over the place and under the shade */
    _drawWeather(ctx, state, alpha, w, h) {
        const now = Date.now(), dt = Math.min(0.1, (now - (this._weatherAt || now)) / 1000);
        this._weatherAt = now;
        if (!state.weather && !this.weather) return;
        this.weather = this.weather || new BattleWeather(ctx, this.loader);
        this.weather.ctx = ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        this.weather.drawBehind(state, w, h);
        this.weather.updateAndDrawFront(state, dt, w, h);
        ctx.restore();
    }
    _drawPlace(ctx, id, alpha, w, h) {
        const get = (key) => (key && this.loader && this.loader.get ? this.loader.get(key) : null);
        const p = this._place, now = Date.now();
        if (p.id !== id) { p.from = alpha >= 1 ? p.id : null; p.id = id; p.at = now; }
        const img = get(id), from = get(p.from), t = Math.min(1, (now - p.at) / PLACE_FADE_MS);
        if (!img) return false;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const paint = (im) => ctx.drawImage(im, 0, 0, w, h);
        ctx.globalAlpha = alpha;
        if (from && t < 1) { paint(from); ctx.globalAlpha = alpha * t; }
        paint(img);
        ctx.restore();
        return true;
    }

    /** Embers over the whole screen (shared with the title screen and the character creator: ui/particles/embers.js). */
    drawEmbers(ctx, now, x0, width, height, alpha, tint) {
        drawEmbers(ctx, now, x0, width, height, alpha, tint);
    }

    /** "Hold to skip" (nothing is skipped by a click, only by a hold) with a ring that fills while the button is held. Faint at rest; a click that did nothing makes it flare. */
    drawHoldPrompt(ctx, x, y, align, progress, pulse, alpha, text = 'Hold to skip') {
        const label = text;
        const strength = Math.max(0.35 + 0.15 * (0.5 + 0.5 * Math.sin(Date.now() / 600)), pulse, progress > 0 ? 1 : 0);
        ctx.save();
        ctx.globalAlpha = alpha * Math.min(1, strength);
        ctx.font = UITheme.fonts.italic;
        ctx.textBaseline = 'alphabetic';
        const tw = ctx.measureText(label).width;
        const ringR = 15, gap = 14;
        const totalW = ringR * 2 + gap + tw;
        const left = align === 'right' ? x - totalW : align === 'center' ? x - totalW / 2 : x;
        const cx = left + ringR, cy = y - 10;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(201,166,79,0.28)';
        ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, Math.PI * 2); ctx.stroke();
        if (progress > 0) {
            ctx.strokeStyle = UITheme.colors.textHighlight;
            ctx.shadowColor = UITheme.colors.textHighlight;
            ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress); ctx.stroke();
            ctx.shadowBlur = 0;
        }
        ctx.fillStyle = UITheme.colors.textHighlight;
        ctx.textAlign = 'left';
        ctx.fillText(label, left + ringR * 2 + gap, y);
        ctx.restore();
    }
}
