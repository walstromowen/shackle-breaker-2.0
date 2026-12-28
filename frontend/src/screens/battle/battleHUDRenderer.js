import { familiarOf } from '../../../../shared/battle/summons.js';
import { familiarCard } from './summonCards.js';
import { UITheme } from '../../ui/UITheme.js';
import { drawVital } from '../../ui/statDisplay.js';
import { TargetingResolver } from '../../../../shared/battle/targetingResolver.js';
import { AbilityPreview } from '../../ui/abilityPreview.js';
import { drawRewardsBar, drawMessageBar, REWARDS_BAR_H } from '../../ui/rewardsBar.js';
import { StatusTips } from '../../ui/statusTooltip.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';
import { STAGE_FONT, drawGlassBand, drawDiamond, drawKicker } from '../../ui/titleStage.js';

/* The bar across the foot (216 px): who is choosing and their abilities on the left, what the lit ability does on the right, a hairline between. */
const FOOT_H = 216;
const LEFT = { x: 64, w: 880 };
const RIGHT = { x: 1008, w: 848 };
const ICONS = { size: 64, gapX: 16, gapY: 8, top: 72, rows: 2 };
const NAME_FONT = '600 32px "Cormorant Garamond", Georgia, serif';
const WORDS_FONT = '500 40px "Cormorant Garamond", Georgia, serif';     // what happens, told like the story of an encounter

export class BattleHUDRenderer {
  constructor(ctx, config, loader, ui, combatantRenderer) {
    this.ctx = ctx;
    this.config = config;
    this.loader = loader;
    this.ui = ui;
    this.combatantRenderer = combatantRenderer;
    this.tooltips = new TooltipSystem(ui, loader);   // the cards of the items won (ui/rewardsBar.js)
    this.SRC_SIZE = 64; // Icon sprite sheet cell size (upgraded from 32)
    this.HUD = {
      CARD_W: 384,
      GAP: 10,
      BAR_HEIGHT: 8,
      BAR_WIDTH: 240,
      PADDING_X: 24,
      // the party's cards down the left, a little more compact than the enemies' (more of the fight shows): the name, three bars, a strip for
      // status icons
      PARTY_W: 330,
      PARTY_H: 146,
      PARTY_GAP: 8,
      PARTY_MARGIN: 24
    };
    this.displayStats = new WeakMap();
    this._famMemo = new WeakMap();   // the familiars' cards (summonCards.js)
    this.BAR_LERP_SPEED = 5.0;
    this.dt = 0;
    this.bannerAlpha = 0.0;
    this.lastPhase = null;
    this.phaseTime = 0;
  }

  render(state, dt, hitboxes = []) {
    this.dt = dt;
    if (this.lastPhase !== state.phase) {
      this.phaseTime = 0;
      this.lastPhase = state.phase;
    }
    this.phaseTime += this.dt;

    this.drawHUD(state, hitboxes);

    const isCinematicPhase = ['INTRO', 'RESOLVE', 'VICTORY', 'DEFEAT'].includes(state.phase);

    if (isCinematicPhase) {
      const isEndPhase = state.phase === 'VICTORY' || state.phase === 'DEFEAT';

      if (isEndPhase) {
        // --- DETERMINISTIC THREE-STAGE TIMELINE ---
        const FADE_IN_DURATION = 0.4;  // 0.4 seconds to smoothly fade in
        const SOLID_DURATION = 1.6;    // 1.6 seconds of full solid peak visibility
        const FADE_OUT_DURATION = 1.0; // 1.0 second to smoothly fade out
        const TOTAL_DURATION = FADE_IN_DURATION + SOLID_DURATION + FADE_OUT_DURATION; // Exactly 3.0s total

        const solidThreshold = FADE_IN_DURATION;
        const fadeOutThreshold = FADE_IN_DURATION + SOLID_DURATION;

        if (this.phaseTime < solidThreshold) {
          // 1. Linear Fade-In: 0.0 -> 1.0
          this.bannerAlpha = this.phaseTime / FADE_IN_DURATION;
        } else if (this.phaseTime < fadeOutThreshold) {
          // 2. Solid Peak Hold
          this.bannerAlpha = 1.0;
        } else if (this.phaseTime < TOTAL_DURATION) {
          // 3. Linear Fade-Out: 1.0 -> 0.0
          const elapsedFadeOut = this.phaseTime - fadeOutThreshold;
          this.bannerAlpha = 1.0 - (elapsedFadeOut / FADE_OUT_DURATION);
        } else {
          // 4. Time expired
          this.bannerAlpha = 0.0;
        }

        // --- ABSOLUTE FAIL-SAFE HAND-OFF ---
        // If delta spikes or rounding issues occur and a message lands early,
        // the banner is immediately forced down to make way for the text.
        if (state.message || state.rewards) {
          this.bannerAlpha = 0.0;
        }
      }
    } else {
      // Smoothly drop banner alpha if changing to action/targeting phases
      const DECAY_SPEED = 5.0;
      this.bannerAlpha += (0.0 - this.bannerAlpha) * DECAY_SPEED * this.dt;
    }

    // Direct clamping without lagging behind a target value
    this.bannerAlpha = Math.max(0, Math.min(1, this.bannerAlpha));

    // Frame-exact visibility flag
    const isBannerVisible = this.bannerAlpha > 0.0;

    // a shared fight: my picks are in and the others' are not yet; the box says who the fight is waiting for
    if (isCinematicPhase || state.phase === 'WAIT_REMOTE') {
      // 2. Draw the dialogue box if there's a message,
      // BUT ONLY if the banner is completely faded out!
      if (state.message && !isBannerVisible) {
        this.drawDialogueBox(state.message);
      }
      // what the fight earned, all of it at once, in the same bar
      if (state.rewards) {
        const { CANVAS_WIDTH: w, CANVAS_HEIGHT: h } = this.config;
        drawMessageBar(this.ui, 0, h - REWARDS_BAR_H, w, REWARDS_BAR_H, 60);
        drawRewardsBar(this.ui, this.loader, state.rewards, { x: 0, y: h - REWARDS_BAR_H, w, h: REWARDS_BAR_H }, hitboxes, state.hoveredElement && state.hoveredElement.id, this.tooltips);
      }
    }

    // Draw the cinematic banner if it has any opacity
    if (this.bannerAlpha > 0.01) {
      // A boss (an enemy tagged BOSS, such as Darius the Groveler) falls under a red banner, as the party does; other foes under a gold one
      const defeat = state.phase === 'DEFEAT';
      const foes = [...(state.enemyRoster || []), ...(state.activeEnemies || [])];
      const bossSlain = !defeat && foes.some(e => e && Array.isArray(e.tags) && e.tags.includes('BOSS'));
      const text = defeat ? 'PARTY SLAIN' : 'ENEMY SLAIN';
      const color = (defeat || bossSlain) ? (UITheme.colors.targetRed || '#cc0000') : (UITheme.colors.highlight || '#b89947');
      this.drawCinematicBanner(text, color, this.bannerAlpha);
    }

    if (!isCinematicPhase) {
      if (state.phase === 'SELECT_ACTION') {
        this.drawActionMenu(state, hitboxes);
        this.drawActivePlayerIndicator(state);
      } else if (state.phase === 'SELECT_TARGET') {
        this.drawTargetPrompt(state);
        this.drawTargetCursor(state);
      }
    }
  }

  drawHUD(state, hitboxes = []) {
    if (state.activeParty && state.activeParty.length > 0) {
      this.drawPartyCards(state.activeParty, state, hitboxes);
    }
    if (state.activeEnemies && state.activeEnemies.length > 0) {
      this.drawEnemyCards(state.activeEnemies, state, hitboxes);
    }
  }

  /* The glass a fighter's card lies on: dark at the side of the screen it belongs to, fading out toward the field, with no box around it. */
  drawPlate(x, y, w, h, isParty) {
    const ctx = this.ctx;
    const from = isParty ? Math.min(0, x) : Math.max(this.config.CANVAS_WIDTH, x + w), to = isParty ? x + w + 40 : x - 40;
    const fade = (a) => {
      const g = ctx.createLinearGradient(from, 0, to, 0);
      g.addColorStop(0, `rgba(8, 10, 14, ${a})`);
      g.addColorStop(0.6, `rgba(8, 10, 14, ${a * 0.8})`);
      g.addColorStop(1, 'rgba(8, 10, 14, 0)');
      return g;
    };
    this._softRect(Math.min(from, to), y, Math.abs(to - from), h, fade(0.84));
  }

  /* A filled box whose top and bottom edges fade out over a few pixels, half of them outside it. */
  _softRect(x, y, w, h, fill) {
    const ctx = this.ctx, step = 2, n = 8, reach = step * n / 2;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.fillRect(x, y + reach, w, h - reach * 2);
    const alpha = ctx.globalAlpha;
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = alpha * (i + 0.5) / n;
      ctx.fillRect(x, y - reach + i * step, w, step);
      ctx.fillRect(x, y + h + reach - (i + 1) * step, w, step);
    }
    ctx.restore();
  }

  /* Whose turn it is, or who is being aimed at or has been picked: a gold wash from the side of the screen, and the brass diamond. */
  drawPlateMark(x, y, w, h, isParty, k) {
    const ctx = this.ctx;
    const from = isParty ? 0 : this.config.CANVAS_WIDTH, to = isParty ? x + w + 40 : x - 40;
    const wash = ctx.createLinearGradient(from, 0, to, 0);
    wash.addColorStop(0, `rgba(201, 166, 79, ${0.30 * k})`);
    wash.addColorStop(1, 'rgba(201, 166, 79, 0)');
    this._softRect(Math.min(from, to), y, Math.abs(to - from), h, wash);
    drawDiamond(ctx, isParty ? x + 4 : x + w - 4, y + 25, 5, k);
  }

  drawPartyCards(party, state, hitboxes = []) {
    const W = this.HUD.PARTY_W, H = this.HUD.PARTY_H;
    const targetX = this.HUD.PARTY_MARGIN;
    const hiddenX = -W - 48;
    const startY = this.HUD.PARTY_MARGIN;
    const spacingY = 23;   // the numbers beside the bars are 22px: any closer and they print over each other
    const activeChar = state.activeParty?.[state.activePartyIndex];
    const selectedAbility = state.selectedAction || (activeChar?.abilities?.[state.menuIndex]);
    const targetGroup = selectedAbility?.targetGroup || state.targetGroup;

    party.forEach((member, index) => {
      if (!member) return;
      const isVisible = this.combatantRenderer.isEntityVisible(member, state);
      const slideProgress = this.getDisplaySlide(member, isVisible);
      if (slideProgress <= 0) return;

      const currentX = hiddenX + ((targetX - hiddenX) * Math.pow(slideProgress, 0.5));
      const y = startY + (index * (H + this.HUD.PARTY_GAP));

      let isValidTarget = true;
      if (state.phase === 'SELECT_TARGET') {
        if (targetGroup === 'enemy') isValidTarget = false;
        if (targetGroup === 'self' && member !== activeChar) isValidTarget = false;
      }

      const targetId = `TARGET_PARTY_${index}`;
      if (state.phase === 'SELECT_TARGET') {
        hitboxes.push({
          id: targetId,
          x: currentX,
          y: y,
          w: W,
          h: H,
          width: W,
          height: H,
          cursor: isValidTarget ? 'pointer' : 'not-allowed'
        });
      }

      // a familiar's card (battle/summons.js) sits under this one, or over it while it is what just happened (summonCards.js)
      const fam = familiarOf(member);
      const famCard = fam ? familiarCard(this._famMemo, fam, performance.now(), state.activeAnimation, this.dt) : null;
      if (fam && !famCard.onTop) this._drawFamiliarCard(fam, currentX, y, W, H, famCard.progress, true);

      this.ctx.save();
      const isAlreadySelected = state.selectedTargets?.includes(member);
      if (!isValidTarget && !isAlreadySelected && state.phase === 'SELECT_TARGET') {
        this.ctx.globalAlpha = 0.4;
      }

      this.drawPlate(currentX, y, W, H, true);
      const aimedAt = state.phase === 'SELECT_TARGET' && isValidTarget && state.hoveredElement?.id === targetId;
      const theirTurn = member === activeChar && (state.phase === 'SELECT_ACTION' || state.phase === 'SELECT_TARGET');
      if (aimedAt || isAlreadySelected || theirTurn) this.drawPlateMark(currentX, y, W, H, true, aimedAt || state.phase === 'SELECT_ACTION' ? 1 : 0.55);
      // (its own words make way while its familiar's card lies over it: the glass is see-through)
      this.ctx.save();
      if (famCard) this.ctx.globalAlpha *= Math.max(0, 1 - famCard.progress * 1.4);
      this._drawPartyCardBody(member, currentX, y, W, spacingY, aimedAt || theirTurn);
      this.ctx.restore();
      this.ctx.restore();
      if (fam && famCard.onTop) this._drawFamiliarCard(fam, currentX, y, W, H, famCard.progress, true);
    });
  }

  /* The inside of a party card: the name, the status strip, the three bars. */
  _drawPartyCardBody(member, currentX, y, W, spacingY, lit = false) {
      const x = currentX + this.HUD.PADDING_X, room = W - this.HUD.PADDING_X * 2;
      this._drawName(member, x, y + 34, room, 'left', lit);
      this.ui.drawRule(x, y + 43, room, UITheme.colors.textHighlight, 'left');

      // Status icons have a strip of their own along the bottom of the card, so they can never run into the name or off the edge
      this.drawStatusEffects(member, currentX + this.HUD.PADDING_X, y + 114, { maxWidth: W - this.HUD.PADDING_X * 2 });

      const displayHp = this.getDisplayStat(member, 'hp', member.hp || 0);
      const displayStam = this.getDisplayStat(member, 'stamina', member.stamina || 0);
      const displayIns = this.getDisplayStat(member, 'insight', member.insight || 0);

      // icon, bar and numbers, as on every other screen (no labels: the cards are small)
      [['hp', displayHp, member.maxHp], ['stamina', displayStam, member.maxStamina], ['insight', displayIns, member.maxInsight]].forEach(([id, cur, max], i) =>
        drawVital(this.ui, this.loader, id, cur, max || 10, currentX + this.HUD.PADDING_X - 4, y + 51 + i * spacingY, W - this.HUD.PADDING_X * 2 + 8,
          { label: false, icon: 20, num: 88 }));
  }

  /* A fighter's name, squeezed when it is too long for the card. */
  _drawName(who, x, y, room, align, lit) {
      const C = UITheme.colors;
      this.ctx.save();
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
      this.ctx.shadowBlur = 8;
      this.ui.drawText(who.name, x, y, NAME_FONT, (who.hp || 0) <= 0 ? C.hp : lit ? C.states.highlightText : C.textMain, align, 'alphabetic', room);
      this.ctx.restore();
  }

  /* A familiar's card, stacked with its caster's: under it, greyed out and pulled back, with its edge showing below and toward the field; or, while
     it is the thing that just happened, slid out over it in full colour (`progress` 0..1, summonCards.js). It cannot be picked as a target. */
  _drawFamiliarCard(fam, x, y, W, H, progress, isParty) {
      const out = Math.sin(Math.min(1, progress) * Math.PI / 2);
      const dx = (isParty ? 1 : -1) * (14 + 26 * out), dy = 14 + 8 * out;
      this.ctx.save();
      // under its caster's card only its edge shows, a line down the side toward the field and along the foot, fading out
      if (progress <= 0.5) {
        const ctx = this.ctx, edge = isParty ? x + W + dx : x + dx, inner = isParty ? edge - W * 0.7 : edge + W * 0.7, foot = y + H + 3;
        const line = ctx.createLinearGradient(edge, 0, inner, 0);
        line.addColorStop(0, 'rgba(214, 205, 184, 0.6)');
        line.addColorStop(1, 'rgba(214, 205, 184, 0)');
        ctx.fillStyle = line;
        ctx.fillRect(Math.min(edge, inner), foot, Math.abs(edge - inner), 2);
        const side = ctx.createLinearGradient(0, y + dy, 0, foot);
        side.addColorStop(0, 'rgba(214, 205, 184, 0)');
        side.addColorStop(1, 'rgba(214, 205, 184, 0.6)');
        ctx.fillStyle = side;
        ctx.fillRect(edge - (isParty ? 2 : 0), y + dy, 2, foot - y - dy);
        ctx.restore();
        return;
      }
      this.ctx.globalAlpha = 0.55 + 0.45 * out;
      this.ctx.filter = `grayscale(${Math.round((1 - out) * 100)}%) brightness(${Math.round(70 + 30 * out)}%)`;
      if (isParty) {
        this.drawPlate(x + dx, y + dy, W, H, true);
        this._drawPartyCardBody(fam, x + dx, y + dy, W, 23);
      } else {
        this.drawPlate(x + dx, y + dy, this.HUD.CARD_W, H, false);
        this._drawEnemyCardBody(fam, x + dx, y + dy);
      }
      this.ctx.restore();
  }

  drawEnemyCards(enemies, state, hitboxes = []) {
    const ENEMY_CARD_H = 102;   // the name, the HP bar, a strip for status icons: three cards stay under the third enemy's feet and shadow
    const stackHeight = (enemies.length * ENEMY_CARD_H) + ((enemies.length - 1) * this.HUD.GAP);
    const bottomMargin = 228;
    const targetX = this.config.CANVAS_WIDTH - this.HUD.CARD_W - 36;
    const hiddenX = this.config.CANVAS_WIDTH + 48;
    const startY = this.config.CANVAS_HEIGHT - bottomMargin - stackHeight;
    const activeChar = state.activeParty?.[state.activePartyIndex];
    const selectedAbility = state.selectedAction || (activeChar?.abilities?.[state.menuIndex]);
    const targetGroup = selectedAbility?.targetGroup || state.targetGroup;

    enemies.forEach((enemy, index) => {
      const isVisible = this.combatantRenderer.isEntityVisible(enemy, state);
      const slideProgress = this.getDisplaySlide(enemy, isVisible);
      if (slideProgress <= 0) return;

      const currentX = hiddenX + ((targetX - hiddenX) * Math.pow(slideProgress, 0.5));
      const y = startY + (index * (ENEMY_CARD_H + this.HUD.GAP));

      let isValidTarget = true;
      if (state.phase === 'SELECT_TARGET') {
        if (targetGroup === 'party' || targetGroup === 'self') isValidTarget = false;
      }

      const targetId = `TARGET_ENEMY_${index}`;
      if (state.phase === 'SELECT_TARGET') {
        hitboxes.push({
          id: targetId,
          x: currentX,
          y: y,
          w: this.HUD.CARD_W,
          h: ENEMY_CARD_H,
          width: this.HUD.CARD_W,
          height: ENEMY_CARD_H,
          cursor: isValidTarget ? 'pointer' : 'not-allowed'
        });
      }

      const fam = familiarOf(enemy);
      const famCard = fam ? familiarCard(this._famMemo, fam, performance.now(), state.activeAnimation, this.dt) : null;
      if (fam && !famCard.onTop) this._drawFamiliarCard(fam, currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, famCard.progress, false);

      this.ctx.save();
      const isAlreadySelected = state.selectedTargets?.includes(enemy);
      if (!isValidTarget && !isAlreadySelected && state.phase === 'SELECT_TARGET') {
        this.ctx.globalAlpha = 0.4;
      }

      this.drawPlate(currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, false);
      const aimedAt = state.phase === 'SELECT_TARGET' && isValidTarget && state.hoveredElement?.id === targetId;
      if (aimedAt || isAlreadySelected) this.drawPlateMark(currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, false, aimedAt ? 1 : 0.55);
      // (its own words make way while its familiar's card lies over it: the glass is see-through)
      this.ctx.save();
      if (famCard) this.ctx.globalAlpha *= Math.max(0, 1 - famCard.progress * 1.4);
      this._drawEnemyCardBody(enemy, currentX, y, aimedAt);
      this.ctx.restore();
      this.ctx.restore();
      if (fam && famCard.onTop) this._drawFamiliarCard(fam, currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, famCard.progress, false);
    });
  }

  /* The inside of an enemy card: the name, the status strip, the health bar. */
  _drawEnemyCardBody(enemy, currentX, y, lit = false) {
      const right = currentX + this.HUD.CARD_W - this.HUD.PADDING_X;
      this._drawName(enemy, right, y + 34, this.HUD.CARD_W - this.HUD.PADDING_X * 2, 'right', lit);

      // the icons sit in their own strip under the HP bar, lined up with the right edge like the name and the bar
      this.drawStatusEffects(enemy, currentX + this.HUD.PADDING_X, y + 64, { maxWidth: this.HUD.CARD_W - this.HUD.PADDING_X * 2, alignRight: true });

      const displayHp = this.getDisplayStat(enemy, 'hp', enemy.hp || 0);
      const barX = right - this.HUD.BAR_WIDTH;
      const barY = y + 48;

      this.ui.drawBar(barX, barY, this.HUD.BAR_WIDTH, this.HUD.BAR_HEIGHT, displayHp, enemy.maxHp || 10, UITheme.colors.hp, UITheme.colors.hpDim);
  }

  drawActionMenu(state, hitboxes = []) {
    const activeChar = state.activeParty[state.activePartyIndex];
    if (!activeChar || !activeChar.abilities) return;
    const C = UITheme.colors, W = this.config.CANVAS_WIDTH, y = this.config.CANVAS_HEIGHT - FOOT_H;
    drawGlassBand(this.ui, y, FOOT_H, W, { rise: 60 });

    // the two buttons end where the abilities do
    const btnW = 140, btnH = 44, btnX = LEFT.x + LEFT.w - btnW * 2 - 12;
    [{ id: 'BUTTON_PARTY', text: 'Party (P)', x: btnX }, { id: 'BUTTON_INVENTORY', text: 'Items (I)', x: btnX + btnW + 12 }].forEach(btn => {
      hitboxes.push({ id: btn.id, x: btn.x, y: y + 18, w: btnW, h: btnH, cursor: 'pointer' });
      this.ui.drawButton(btn.x, y + 18, btnW, btnH, btn.text, this.ui.flags(btn.id, state.hoveredElement?.id), { font: UITheme.fonts.cardSmall });
    });

    this.ui.drawText(activeChar.name, LEFT.x, y + 54, STAGE_FONT.title, C.textMain, 'left', 'alphabetic', 300);
    this.ctx.save();
    this.ctx.font = STAGE_FONT.title;
    const noteX = LEFT.x + Math.min(300, this.ctx.measureText(activeChar.name).width) + 24;
    this.ctx.restore();

    // Two rows of icons; a longer list (the dev artifact) is paged: the page follows the lit ability, and LEFT/RIGHT walk through all of them.
    const perRow = Math.floor((LEFT.w + ICONS.gapX) / (ICONS.size + ICONS.gapX)), perPage = perRow * ICONS.rows;
    const lit = this.litAbility(state, activeChar);
    const pageCount = Math.max(1, Math.ceil(activeChar.abilities.length / perPage));
    const page = Math.min(pageCount - 1, Math.floor(lit / perPage));
    // a pick already made this round can still be taken back
    const notes = [pageCount > 1 ? `< ${page + 1} / ${pageCount} >` : '', state.undoName ? `Esc: change ${state.undoName}'s action` : ''].filter(Boolean).join('    ');
    if (notes) this.ui.drawText(notes, noteX, y + 52, STAGE_FONT.small, C.textMuted, 'left', 'alphabetic', btnX - 20 - noteX);

    activeChar.abilities.slice(page * perPage, (page + 1) * perPage).forEach((ability, i) => {
      const index = page * perPage + i, size = ICONS.size, id = `ACTION_${index}`;
      const canAfford = (ability.canPayCost ? ability.canPayCost(activeChar) : true) && !(state.noEscape && ability.isFlee && ability.isFlee());   // no retreat from a boss
      const x = LEFT.x + (i % perRow) * (size + ICONS.gapX), top = y + ICONS.top + Math.floor(i / perRow) * (size + ICONS.gapY);
      hitboxes.push({ id, x, y: top, w: size, h: size, width: size, height: size, cursor: canAfford ? 'pointer' : 'not-allowed' });

      // The ability under the mouse / keyboard cursor is "highlighted"; one that cannot be afforded is faded like any disabled
      // element (its brackets still show where the cursor is)
      const flags = this.ui.flags(id, state.hoveredElement?.id, { disabled: !canAfford });
      this.ctx.save();
      this.ctx.globalAlpha *= this.ui.stateAlpha(flags);
      this.ui.drawStateBox(x, top, size, size, flags);
      this.drawIcon(ability.icon, 'abilities', x, top, size);
      this.ctx.restore();
    });

    if (state.showAbilityDetails && activeChar.abilities[lit]) this.drawAbilityDetails(activeChar.abilities[lit], activeChar);
  }

  /* The ability the cursor is on: the one under the mouse, else the keyboard's. */
  litAbility(state, actor) {
    const over = /^ACTION_(\d+)$/.exec(state.hoveredElement?.id || '');
    return Math.min(actor.abilities.length - 1, over ? +over[1] : state.menuIndex || 0);
  }

  /* Choosing whom it is for: who acts and what is asked on the left, the ability still on the right. */
  drawTargetPrompt(state) {
    const actor = state.activeParty[state.activePartyIndex], ability = state.selectedAction || (actor && actor.abilities[state.menuIndex]);
    const y = this.config.CANVAS_HEIGHT - FOOT_H;
    drawGlassBand(this.ui, y, FOOT_H, this.config.CANVAS_WIDTH, { rise: 60 });
    drawKicker(this.ui, actor ? actor.name : '', LEFT.x, y + 46, LEFT.w);
    const lines = this.ui.getWrappedLines(state.message || 'Select a target', LEFT.w, WORDS_FONT).slice(0, 2);
    lines.forEach((line, i) => this.ui.drawText(line, LEFT.x, y + 108 + i * 46, WORDS_FONT, UITheme.colors.textMain));
    this.ui.drawText('Esc / right-click: back', LEFT.x, y + 192, STAGE_FONT.small, UITheme.colors.textMuted);
    if (ability) this.drawAbilityDetails(ability, actor);
  }

  /* What an ability does, on the right of the bar: its name, kind and cost, its numbers for this fighter, and its description. */
  drawAbilityDetails(ability, actor) {
    const C = UITheme.colors, ui = this.ui, ctx = this.ctx, { x, w } = RIGHT, y = this.config.CANVAS_HEIGHT - FOOT_H, right = x + w;

    const line = ctx.createLinearGradient(0, y + 16, 0, y + FOOT_H);
    line.addColorStop(0, 'rgba(194, 161, 79, 0)');
    line.addColorStop(0.3, 'rgba(194, 161, 79, 0.45)');
    line.addColorStop(0.75, 'rgba(194, 161, 79, 0.45)');
    line.addColorStop(1, 'rgba(194, 161, 79, 0)');
    ctx.fillStyle = line;
    ctx.fillRect((LEFT.x + LEFT.w + x) / 2, y + 16, 1.5, FOOT_H - 16);

    let type = ability.damageType || (ability.type ? ability.type.toLowerCase() : 'physical');
    if (!ability.damageType && ability.effects) {
      const damage = ability.effects.find(e => e.type === 'damage');
      if (damage && damage.damageType) type = damage.damageType.toLowerCase();
    }
    const typeColor = (C.types && C.types[type]) || C.textMuted;

    // the cost for this fighter's pools (the number canPayCost / payCost use), at the right end
    const cost = AbilityPreview.getCost(ability, actor) || {};
    const [costText, costColor] = cost.hp ? [`${cost.hp} HP`, C.hp] : cost.mana ? [`${cost.mana} MP`, C.ins] : cost.stamina ? [`${cost.stamina} STM`, C.stm]
      : cost.insight ? [`${cost.insight} INS`, C.ins] : ['Free', C.textMuted];
    ui.drawText(costText, right, y + 50, UITheme.fonts.statValue, costColor, 'right');

    ui.drawText(ability.name || 'Unknown Action', x, y + 50, STAGE_FONT.card, C.textHighlight, 'left', 'alphabetic', 420);
    ctx.save();
    ctx.font = STAGE_FONT.card;
    const nameW = Math.min(420, ctx.measureText(ability.name || 'Unknown Action').width);
    ctx.font = STAGE_FONT.small;
    const typeText = type.charAt(0).toUpperCase() + type.slice(1), typeW = ctx.measureText(typeText).width;
    ctx.fillStyle = typeColor;
    ctx.beginPath();
    ctx.arc(x + nameW + 28, y + 42, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ui.drawText(typeText, x + nameW + 42, y + 49, STAGE_FONT.small, typeColor);
    const source = ability.isEquipment ? (ability.source || 'Equip') : (ability.source || 'Intrinsic'), sourceX = x + nameW + 42 + typeW + 18;
    ui.drawText(source, sourceX, y + 49, STAGE_FONT.small, C.textMuted, 'left', 'alphabetic', Math.max(60, right - 110 - sourceX));
    ui.drawRule(x, y + 64, w, C.textHighlight, 'left');

    // the numbers run on in lines across the panel, the description under them: both a little smaller when there is a lot to say
    const chips = [{ label: 'Target:', value: this.formatTargetingText(ability.targeting) }, ...AbilityPreview.getStatChips(ability, actor)];
    const { rows, chipFont, rowH, lines, textFont, textH } = this.fitDetails(chips, ability.description || '', w, FOOT_H - 82);
    ui.drawChipRows(rows, x, y + 72 + rowH / 2, rowH, chipFont, { loader: this.loader, muted: C.textMuted, accent: typeColor, normal: C.textMain });
    lines.forEach((text, i) => ui.drawText(text, x, y + 76 + rows.length * rowH + textH * (i + 0.5), textFont, C.textMuted, 'left', 'middle'));
  }

  fitDetails(chips, description, w, room) {
    let fit = null;
    for (const size of [23, 21, 19, 17]) {
      const chipFont = UITheme.fonts.cardMono.replace(/\d+px/, `${size}px`), textFont = UITheme.fonts.cardItalic.replace(/\d+px/, `${size}px`);
      const rowH = size + 8, textH = size + 5;
      const rows = this.ui.layoutChips(chips, w, chipFont, 7, 24), lines = this.ui.getWrappedLines(description, w, textFont);
      fit = { rows, chipFont, rowH, lines, textFont, textH };
      if (rows.length * rowH + lines.length * textH <= room) break;
    }
    return fit;
  }

  formatTargetingText(targeting) {
      return AbilityPreview.getTargetText(targeting);
  }

  drawActivePlayerIndicator(state) {
    const index = state.activePartyIndex;
    const layout = this.combatantRenderer.LAYOUT.PLAYER[index];
    if (!layout) return;

    const x = Math.floor(layout.x * this.config.CANVAS_WIDTH);
    const y = Math.floor(layout.y * this.config.CANVAS_HEIGHT);
    const size = Math.floor(this.combatantRenderer.FRAME_SIZE * this.combatantRenderer.SPRITE_SCALE);

    const time = performance.now() * 0.003;
    const bob = Math.sin(time) * 10;
    const arrowY = y - (size / 2) - 36 + bob;
    drawDiamond(this.ctx, x, arrowY, 10, 0.7 + 0.15 * (Math.sin(time * 2) + 1));
  }

  drawTargetCursor(state) {
    const activeChar = state.activeParty?.[state.activePartyIndex];
    if (!activeChar) return;
    const selectedAbility = state.selectedAction || activeChar.abilities[state.menuIndex];
    if (!selectedAbility) return;

    let primaryTarget;
    let isHoverOverride = false;

    if (state.hoveredElement?.id?.startsWith('TARGET_')) {
      const parts = state.hoveredElement.id.split('_');
      const idx = parseInt(parts[2], 10);
      primaryTarget = (parts[1] === 'PARTY') ? state.activeParty[idx] : state.activeEnemies[idx];
      isHoverOverride = true;
    }

    if (!isHoverOverride) {
      if (state.targetIndex === 'ALL') {
        primaryTarget = 'ALL';
      } else if (state.targetGroup === 'everyone') {
        primaryTarget = [...state.activeParty, ...state.activeEnemies][state.targetIndex];
      } else if (state.targetGroup === 'party') {
        primaryTarget = state.activeParty[state.targetIndex];
      } else {
        primaryTarget = state.activeEnemies[state.targetIndex];
      }
    }

    let activeTargets = TargetingResolver.resolve(selectedAbility, activeChar, primaryTarget, state) || [];

    // Distinct multi-select (Flamethrower, Waterfall...): the preview is only the target being aimed at,
    // never a second shard stacked on it. Targets already picked keep their locked shards.
    const targetingRules = selectedAbility.targeting;
    if (targetingRules?.select === 'multiple' && !targetingRules.allowRepeats) {
      const aimed = (primaryTarget && primaryTarget !== 'ALL') ? primaryTarget : null;
      const alreadyPicked = state.selectedTargets || [];
      activeTargets = (aimed && !aimed.isDead() && !alreadyPicked.includes(aimed)) ? [aimed] : [];
    }
    const targetTotals = new Map();

    if (state.selectedTargets) {
      state.selectedTargets.forEach(t => {
        targetTotals.set(t, (targetTotals.get(t) || 0) + 1);
      });
    }
    activeTargets.forEach(t => {
      targetTotals.set(t, (targetTotals.get(t) || 0) + 1);
    });

    const drawnCounts = new Map();
    const time = performance.now() * 0.003;
    const bob = Math.sin(time) * 8;
    const pulse = (Math.sin(time * 2.5) + 1) / 2;
    const totalHits = selectedAbility.hitCount || selectedAbility.maxTargets || 1;
    const currentCount = state.selectedTargets ? state.selectedTargets.length : 0;
    const remaining = totalHits - currentCount;

    const drawGothicShard = (target, isLocked, lockedIndex = null) => {
      if (!this.combatantRenderer.isEntityVisible(target, state)) return;
      const pos = this.combatantRenderer.getEntityPosition(target, state);
      if (!pos) return;

      const size = Math.floor(this.combatantRenderer.FRAME_SIZE * this.combatantRenderer.SPRITE_SCALE);
      const total = targetTotals.get(target);
      const currentIdx = drawnCounts.get(target) || 0;
      drawnCounts.set(target, currentIdx + 1);

      const spreadAngle = 0.40;
      const angle = (currentIdx - (total - 1) / 2) * spreadAngle;
      const pivotY = pos.y - (size / 2) - 10;
      const radius = 55 + (isLocked ? 0 : bob);

      this.ctx.save();
      this.ctx.translate(pos.x, pivotY);
      this.ctx.rotate(angle);
      this.ctx.translate(0, -radius);

      // red over a foe, the look's gold over a friend
      const friend = state.activeParty.includes(target);
      const [colorCore, colorEdge, shadowColor] = friend
        ? (isLocked ? ['#6b5520', '#1c1507', '#8f7430'] : ['#e8c66a', '#8a6b25', '#e8c66a'])
        : (isLocked ? ['#5a0000', '#110000', '#990000'] : ['#e5352b', '#7a0f0a', '#ff4d4d']);

      this.ctx.globalAlpha = isLocked ? 0.85 : 0.95 + (pulse * 0.05);
      this.ctx.shadowColor = shadowColor;
      this.ctx.shadowBlur = isLocked ? 10 : 20 + (pulse * 15);

      this.ctx.beginPath();
      this.ctx.moveTo(0, 15);
      this.ctx.lineTo(10, -10);
      this.ctx.lineTo(0, -30);
      this.ctx.lineTo(-10, -10);
      this.ctx.closePath();

      const grad = this.ctx.createLinearGradient(0, -30, 0, 15);
      grad.addColorStop(0, colorEdge);
      grad.addColorStop(0.5, colorCore);
      grad.addColorStop(1, colorEdge);

      this.ctx.fillStyle = grad;
      this.ctx.strokeStyle = isLocked ? '#000000' : 'rgba(255, 246, 225, 0.9)';
      this.ctx.lineWidth = isLocked ? 1 : 1.5;
      this.ctx.fill();
      this.ctx.stroke();

      let textToDraw = '';
      if (isLocked) {
        textToDraw = (lockedIndex + 1).toString();
      } else if (totalHits > 1 && remaining > 0) {
        textToDraw = remaining.toString();
      }

      if (textToDraw) {
        this.ctx.shadowBlur = 0;
        this.ctx.translate(0, -10);
        this.ctx.rotate(-angle);
        this.ctx.fillStyle = isLocked ? '#cccccc' : '#ffffff';
        const fontSize = isLocked ? 14 : 18 + (pulse * 2);
        this.ctx.font = UITheme.font(fontSize, { bold: true });
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(textToDraw, 0, 0);
      }
      this.ctx.restore();
    };

    if (state.selectedTargets) {
      state.selectedTargets.forEach((t, idx) => drawGothicShard(t, true, idx));
    }
    activeTargets.forEach(t => drawGothicShard(t, false));
  }

  /* What happens, in the bar across the foot. Four lines fit; a longer message (a shot, its flames and the burn they left) makes it taller, upward. */
  drawDialogueBox(text) {
    const W = this.config.CANVAS_WIDTH, x = 96, lineH = 46;
    const lines = String(text || '').split('\n').flatMap(p => this.ui.getWrappedLines(p, W - x * 2, WORDS_FONT));
    const h = FOOT_H + Math.max(0, lines.length - 4) * lineH, y = this.config.CANVAS_HEIGHT - h;
    drawGlassBand(this.ui, y, h, W, { rise: 60 });
    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    this.ctx.shadowBlur = 8;
    lines.forEach((line, i) => this.ui.drawText(line, x, y + 60 + i * lineH, WORDS_FONT, UITheme.colors.textMain));
    this.ctx.restore();
  }

  /* ENEMY SLAIN / PARTY SLAIN across the middle, on glass that fades out to both sides, between two hairlines. */
  drawCinematicBanner(text, color, alpha = 1.0) {
    if (alpha <= 0.01) return;
    const ctx = this.ctx, W = this.config.CANVAS_WIDTH, H = this.config.CANVAS_HEIGHT, h = 240, y = (H - h) / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(3, 4, 7, 0.45)';
    ctx.fillRect(0, 0, W, H);
    const glass = ctx.createLinearGradient(0, 0, W, 0);
    glass.addColorStop(0, 'rgba(8, 10, 14, 0)');
    glass.addColorStop(0.25, 'rgba(8, 10, 14, 0.86)');
    glass.addColorStop(0.75, 'rgba(8, 10, 14, 0.86)');
    glass.addColorStop(1, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = glass;
    ctx.fillRect(0, y, W, h);
    for (const ly of [y, y + h]) {
      this.ui.drawRule(W * 0.14, ly, W * 0.72, color);
      drawDiamond(ctx, W / 2, ly + 1, 6, 0.9, color);
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    this.ui.drawText(text, W / 2 + 9, H / 2 + 6, UITheme.fonts.title, color, 'center', 'middle', undefined, 18);
    ctx.restore();
  }

  /** Status icons in one row inside `opts.maxWidth` (a card's inner width), left-aligned from startX or lined up against its right end (alignRight).
   *  If they do not all fit, the last slot says how many more there are. A stacked status (bleed x2) shows its stack count on the icon. */
  drawStatusEffects(entity, startX, startY, opts = {}) {
    if (!entity.statusEffects || entity.statusEffects.length === 0) return;
    const iconSize = 32;
    const spacing = 10;
    const maxWidth = opts.maxWidth || 4 * (iconSize + spacing);
    const slots = Math.max(1, Math.floor((maxWidth + spacing) / (iconSize + spacing)));
    const all = entity.statusEffects;
    const overflow = all.length > slots;
    const shown = overflow ? all.slice(0, slots - 1) : all;
    const count = shown.length + (overflow ? 1 : 0);
    const rowW = count * iconSize + (count - 1) * spacing;
    const firstX = opts.alignRight ? startX + maxWidth - rowW : startX;

    shown.forEach((effect, index) => {
      const x = firstX + (index * (iconSize + spacing));
      StatusTips.track(effect, x, startY, iconSize);   // what it does, on hover (ui/statusTooltip.js)
      this.drawIcon(effect.icon || '✨', 'statusEffects', x, startY, iconSize);
      if ((effect.stacks || 1) > 1) {
        this.ctx.save();
        this.ctx.font = '600 19px "Barlow", system-ui, sans-serif';
        this.ctx.textAlign = 'right';
        this.ctx.textBaseline = 'alphabetic';
        this.ctx.fillStyle = UITheme.colors.textMain;
        this.ctx.shadowColor = 'rgba(0,0,0,0.9)';
        this.ctx.shadowBlur = 4;
        this.ctx.fillText(`x${effect.stacks}`, x + iconSize + 2, startY + iconSize + 2);
        this.ctx.restore();
      }
    });

    if (overflow) {
      this.ctx.save();
      this.ctx.font = '600 19px "Barlow", system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillStyle = UITheme.colors.textMuted;
      this.ctx.fillText(`+${all.length - shown.length}`, firstX + shown.length * (iconSize + spacing) + iconSize / 2, startY + iconSize / 2);
      this.ctx.restore();
    }
  }

  drawIcon(iconData, sheetKey, x, y, size = 64) {
    if (typeof iconData === 'object' && iconData !== null) {
      const sheet = this.loader.get ? this.loader.get(sheetKey) : this.loader.getAsset(sheetKey);
      if (sheet) {
        const srcX = iconData.col * this.SRC_SIZE;
        const srcY = iconData.row * this.SRC_SIZE;
        this.ctx.drawImage(sheet, srcX, srcY, this.SRC_SIZE, this.SRC_SIZE, x, y, size, size);
      } else {
        this.drawFallbackEmoji('?', x, y, size);
      }
    } else if (typeof iconData === 'string') {
      this.drawFallbackEmoji(iconData, x, y, size);
    }
  }

  drawFallbackEmoji(text, x, y, size) {
    this.ctx.save();
    this.ctx.fillStyle = UITheme.colors.textMain;
    this.ctx.font = UITheme.font(size * 0.7);
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(text, x + size / 2, y + size / 2 + 5);
    this.ctx.restore();
  }

  getDisplayStat(entity, statKey, targetValue) {
    let stats = this.displayStats.get(entity);
    if (!stats) {
      stats = {};
      this.displayStats.set(entity, stats);
    }
    if (stats[statKey] === undefined) {
      stats[statKey] = targetValue;
    } else {
      const diff = targetValue - stats[statKey];
      if (Math.abs(diff) > 0.05) {
        stats[statKey] += diff * this.BAR_LERP_SPEED * this.dt;
      } else {
        stats[statKey] = targetValue;
      }
    }
    return stats[statKey];
  }

  getDisplaySlide(entity, isVisible) {
    let stats = this.displayStats.get(entity);
    if (!stats) {
      stats = {};
      this.displayStats.set(entity, stats);
    }
    const target = isVisible ? 1.0 : 0.0;
    if (stats.slide === undefined) stats.slide = 0.0;

    const SLIDE_SPEED = 10.0;
    const diff = target - stats.slide;
    if (Math.abs(diff) > 0.01) {
      stats.slide += diff * SLIDE_SPEED * this.dt;
    } else {
      stats.slide = target;
    }
    return stats.slide;
  }
}