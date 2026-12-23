import { familiarOf } from '../../../../shared/battle/summons.js';
import { familiarCard } from './summonCards.js';
import { UITheme } from '../../ui/UITheme.js';
import { TargetingResolver } from '../../../../shared/battle/targetingResolver.js';
import { AbilityPreview } from '../../ui/abilityPreview.js';
import { drawRewardsBar, REWARDS_BAR_H } from './battleRewardsBar.js';
import { StatusTips } from '../../ui/statusTooltip.js';
import { TooltipSystem } from '../../ui/tooltipSystem.js';

export class BattleHUDRenderer {
  constructor(ctx, config, loader, ui, combatantRenderer) {
    this.ctx = ctx;
    this.config = config;
    this.loader = loader;
    this.ui = ui;
    this.combatantRenderer = combatantRenderer;
    this.tooltips = new TooltipSystem(ui, loader);   // the cards of the items won (battleRewardsBar.js)
    this.SRC_SIZE = 64; // Icon sprite sheet cell size (upgraded from 32)
    this.HUD = {
      CARD_W: 384,
      CARD_H: 148,          // the name and bars + a strip along the bottom that is only for status icons
      GAP: 10,
      BAR_HEIGHT: 10,
      BAR_WIDTH: 180,
      PADDING_X: 24,
      PADDING_Y: 14,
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
        this._messageBar(0, h - REWARDS_BAR_H, w, REWARDS_BAR_H);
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
        if (state.showAbilityDetails) {
          const activeChar = state.activeParty[state.activePartyIndex];
          const focusedAbility = activeChar?.abilities?.[state.menuIndex];
          if (focusedAbility) {
            this.drawAbilityDetailsPopup(focusedAbility, state.menuIndex, activeChar);
          }
        }
      } else if (state.phase === 'SELECT_TARGET') {
        const activeChar = state.activeParty[state.activePartyIndex];
        const selectedAbility = state.selectedAction || (activeChar && activeChar.abilities[state.menuIndex]);
        const promptText = selectedAbility ? `Select target(s) for ${selectedAbility.name}...` : "Select a target...";
        this.drawDialogueBox(promptText, `— ${activeChar.name} —`);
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

  drawDarkPanel(x, y, w, h) {
    if (this.ui.drawPanel) {
      this.ui.drawPanel(x, y, w, h, UITheme.colors.panelBg, UITheme.colors.panelBorder);
    } else {
      this.ctx.fillStyle = UITheme.colors.panelBg;
      this.ctx.fillRect(x, y, w, h);
      this.ctx.strokeStyle = UITheme.colors.panelBorder;
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(x, y, w, h);
    }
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

      this.drawDarkPanel(currentX, y, W, H);

      // The target being aimed at (mouse hover or keyboard cursor) is "highlighted"; targets already picked are "selected"
      if (state.phase === 'SELECT_TARGET') {
        const flags = this.ui.flags(targetId, isValidTarget ? state.hoveredElement?.id : null, { selected: !!isAlreadySelected });
        this.ui.drawStateBox(currentX, y, W, H, flags);
      }
      this._drawPartyCardBody(member, currentX, y, W, spacingY);
      this.ctx.restore();
      if (fam && famCard.onTop) this._drawFamiliarCard(fam, currentX, y, W, H, famCard.progress, true);
    });
  }

  /* The inside of a party card: the name, the status strip, the three bars. */
  _drawPartyCardBody(member, currentX, y, W, spacingY) {
      this.ctx.font = UITheme.fonts.small;
      this.ctx.fillStyle = UITheme.colors.textMain;
      this.ctx.textAlign = 'left';
      this.ctx.textBaseline = 'alphabetic';
      // a long name is squeezed to fit the card rather than run off it
      const nameRoom = W - this.HUD.PADDING_X * 2;
      const nameW = this.ctx.measureText(member.name).width;
      if (nameW > nameRoom) {
        this.ctx.save();
        this.ctx.translate(currentX + this.HUD.PADDING_X, y + 34);
        this.ctx.scale(nameRoom / nameW, 1);
        this.ctx.fillText(member.name, 0, 0);
        this.ctx.restore();
      } else this.ctx.fillText(member.name, currentX + this.HUD.PADDING_X, y + 34);

      // Status icons have a strip of their own along the bottom of the card, so they can never run into the name or off the edge
      this.drawStatusEffects(member, currentX + this.HUD.PADDING_X, y + 110, { maxWidth: W - this.HUD.PADDING_X * 2 });

      const displayHp = this.getDisplayStat(member, 'hp', member.hp || 0);
      const displayStam = this.getDisplayStat(member, 'stamina', member.stamina || 0);
      const displayIns = this.getDisplayStat(member, 'insight', member.insight || 0);

      const barX = currentX + this.HUD.PADDING_X;
      let currentY = y + 44;

      this.ui.drawBar(barX, currentY, this.HUD.BAR_WIDTH, this.HUD.BAR_HEIGHT, displayHp, member.maxHp || 10, UITheme.colors.hp, UITheme.colors.hpDim);
      this.drawBarText(displayHp, member.maxHp, barX, currentY);

      currentY += spacingY;
      this.ui.drawBar(barX, currentY, this.HUD.BAR_WIDTH, this.HUD.BAR_HEIGHT, displayStam, member.maxStamina || 10, UITheme.colors.stm, UITheme.colors.stmDim);
      this.drawBarText(displayStam, member.maxStamina, barX, currentY);

      currentY += spacingY;
      this.ui.drawBar(barX, currentY, this.HUD.BAR_WIDTH, this.HUD.BAR_HEIGHT, displayIns, member.maxInsight || 10, UITheme.colors.ins, UITheme.colors.insDim);
      this.drawBarText(displayIns, member.maxInsight, barX, currentY);
  }

  /* A familiar's card, stacked with its caster's: under it, greyed out and pulled back, with its edge showing below and toward the field; or, while
     it is the thing that just happened, slid out over it in full colour (`progress` 0..1, summonCards.js). It cannot be picked as a target. */
  _drawFamiliarCard(fam, x, y, W, H, progress, isParty) {
      const out = Math.sin(Math.min(1, progress) * Math.PI / 2);
      const dx = (isParty ? 1 : -1) * (14 + 26 * out), dy = 14 + 8 * out;
      this.ctx.save();
      // under its caster's card only its edge shows: the caster's card is a little see-through, so the part behind it is not drawn at all
      if (progress <= 0.5) {
        this.ctx.beginPath();
        this.ctx.rect(0, 0, this.config.CANVAS_WIDTH, this.config.CANVAS_HEIGHT);
        this.ctx.rect(x, y, W, H);
        this.ctx.clip('evenodd');
      }
      this.ctx.globalAlpha = 0.55 + 0.45 * out;
      this.ctx.filter = `grayscale(${Math.round((1 - out) * 100)}%) brightness(${Math.round(70 + 30 * out)}%)`;
      if (isParty) {
        this.drawDarkPanel(x + dx, y + dy, W, H);
        this._drawPartyCardBody(fam, x + dx, y + dy, W, 23);
      } else {
        this.drawDarkPanel(x + dx, y + dy, this.HUD.CARD_W, H);
        this._drawEnemyCardBody(fam, x + dx, y + dy);
      }
      this.ctx.restore();
  }

  drawEnemyCards(enemies, state, hitboxes = []) {
    const ENEMY_CARD_H = 114;   // 77 for the name and HP bar + a strip along the bottom for status icons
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

      this.drawDarkPanel(currentX, y, this.HUD.CARD_W, ENEMY_CARD_H);

      if (state.phase === 'SELECT_TARGET') {
        const flags = this.ui.flags(targetId, isValidTarget ? state.hoveredElement?.id : null, { selected: !!isAlreadySelected });
        this.ui.drawStateBox(currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, flags);
      }
      this._drawEnemyCardBody(enemy, currentX, y);
      this.ctx.restore();
      if (fam && famCard.onTop) this._drawFamiliarCard(fam, currentX, y, this.HUD.CARD_W, ENEMY_CARD_H, famCard.progress, false);
    });
  }

  /* The inside of an enemy card: the name, the status strip, the health bar. */
  _drawEnemyCardBody(enemy, currentX, y) {
      this.ctx.font = UITheme.fonts.bodyItalic;
      this.ctx.fillStyle = UITheme.colors.textMain;
      this.ctx.textAlign = 'right';
      this.ctx.textBaseline = 'alphabetic'; // Force the text to draw upwards
      this.ctx.fillText(enemy.name, currentX + this.HUD.CARD_W - this.HUD.PADDING_X, y + 34);

      this.ctx.textAlign = 'left';
      // the icons sit in their own strip under the HP bar, lined up with the right edge like the name and the bar
      this.drawStatusEffects(enemy, currentX + this.HUD.PADDING_X, y + 72, { maxWidth: this.HUD.CARD_W - this.HUD.PADDING_X * 2, alignRight: true });

      const displayHp = this.getDisplayStat(enemy, 'hp', enemy.hp || 0);
      const barX = (currentX + this.HUD.CARD_W - this.HUD.PADDING_X) - this.HUD.BAR_WIDTH;
      const barY = y + 48;

      this.ui.drawBar(barX, barY, this.HUD.BAR_WIDTH, this.HUD.BAR_HEIGHT, displayHp, enemy.maxHp || 10, UITheme.colors.hp, UITheme.colors.hpDim);
  }

  drawBarText(current, max, barX, barY) {
    this.ctx.save();
    // the room between the bar and the card's right edge: a big number is shortened or made smaller (CanvasUI.fitFraction) instead of running off the card
    const room = this.HUD.PARTY_W - this.HUD.PADDING_X * 2 - this.HUD.BAR_WIDTH - 19;   // (only the party's cards show the numbers)
    const fit = this.ui.fitFraction(current, max, room, UITheme.fonts.cardMono);
    this.ctx.font = fit.font;
    this.ctx.fillStyle = UITheme.colors.textMuted;
    this.ctx.textAlign = "left";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(fit.text, barX + this.HUD.BAR_WIDTH + 19, barY + (this.HUD.BAR_HEIGHT / 2));
    this.ctx.restore();
  }

  drawActionMenu(state, hitboxes = []) {
    const activeChar = state.activeParty[state.activePartyIndex];
    if (!activeChar || !activeChar.abilities) return;

    const itemSize = 64;
    const margin = 24;
    const paddingX = 48;
    const headerH = 84;
    const availableWidth = this.config.CANVAS_WIDTH - (paddingX * 2);
    const columns = Math.floor(availableWidth / (itemSize + margin));
    const h = 216;
    const w = this.config.CANVAS_WIDTH;
    const x = 0;
    const y = this.config.CANVAS_HEIGHT - h;
    const startY = y + headerH;

    this.ctx.fillStyle = UITheme.colors.menuBg || 'rgba(0, 0, 0, 0.8)';
    this.ctx.fillRect(x, y, w, h);
    this.ctx.strokeStyle = UITheme.colors.highlight;
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
    this.ctx.lineTo(w, y);
    this.ctx.stroke();

    this.ui.drawStyled('heading', `— ${activeChar.name} —`, w / 2, y + 53, { align: 'center' });
    // a pick already made this round can still be taken back
    if (state.undoName) this.ui.drawText(`Esc / right-click: change ${state.undoName}'s action`, w / 2, y + 80, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'center');

    const btnW = 160;
    const btnH = 48;
    const btnY = y + 20;
    const globalBtns = [
      { id: 'BUTTON_PARTY', text: 'Party (P)', x: 48 },
      { id: 'BUTTON_INVENTORY', text: 'Items (I)', x: w - btnW - 48 }
    ];

    globalBtns.forEach(btn => {
      hitboxes.push({ id: btn.id, x: btn.x, y: btnY, w: btnW, h: btnH, cursor: 'pointer' });
      this.ui.drawButton(btn.x, btnY, btnW, btnH, btn.text,
        this.ui.flags(btn.id, state.hoveredElement?.id),
        { bg: UITheme.colors.panelBg });
    });

    // The panel only has room for one row of icons, so long lists (e.g. the dev artifact) are paged:
    // the page follows the highlighted ability and LEFT/RIGHT walk through all of them.
    const pageCount = Math.max(1, Math.ceil(activeChar.abilities.length / columns));
    const page = Math.min(pageCount - 1, Math.floor((state.menuIndex || 0) / columns));
    const firstOnPage = page * columns;

    if (pageCount > 1) {
      this.ui.drawStyled('cardLabel', `< ${page + 1} / ${pageCount} >`, w / 2, y + 68, { align: 'center', baseline: 'middle' });
    }

    activeChar.abilities.forEach((ability, index) => {
      if (index < firstOnPage || index >= firstOnPage + columns) return;
      const canAfford = (ability.canPayCost ? ability.canPayCost(activeChar) : true) && !(state.noEscape && ability.isFlee && ability.isFlee());   // no retreat from a boss
      const col = index - firstOnPage;
      const drawX = paddingX + (col * (itemSize + margin));
      const drawY = startY;
      const actionId = `ACTION_${index}`;

      hitboxes.push({
        id: actionId,
        x: drawX,
        y: drawY,
        w: itemSize,
        h: itemSize,
        width: itemSize,
        height: itemSize,
        cursor: canAfford ? 'pointer' : 'not-allowed'
      });

      // The ability under the mouse / keyboard cursor is "highlighted"; one that cannot be afforded is faded like any disabled
      // element (its brackets still show where the cursor is)
      const flags = this.ui.flags(actionId, state.hoveredElement?.id, { disabled: !canAfford });
      this.ctx.save();
      this.ctx.globalAlpha *= this.ui.stateAlpha(flags);
      this.ui.drawStateBox(drawX, drawY, itemSize, itemSize, flags);
      this.drawIcon(ability.icon, 'abilities', drawX, drawY, itemSize);
      this.ctx.restore();
    });
  }

  drawAbilityDetailsPopup(ability, menuIndex, actor) {
    // --- 1. Damage Type Colors Configuration ---
    let rawType = ability.damageType || (ability.type ? ability.type.toLowerCase() : 'physical');
    if (!ability.damageType && ability.effects && ability.effects.length > 0) {
      const dmgEffect = ability.effects.find(e => e.type === 'damage');
      if (dmgEffect && dmgEffect.damageType) rawType = dmgEffect.damageType.toLowerCase();
    }
    const themeColor = (UITheme.colors.types && UITheme.colors.types[rawType]) || UITheme.colors.textMuted;
    const displayType = rawType.charAt(0).toUpperCase() + rawType.slice(1);

    // --- 2. Calculate Content & Dynamic Heights (Relaxed Compact) ---
    const cardPadding = 24;
    const w = AbilityPreview.CARD_WIDTH;
    const descW = w - (cardPadding * 2);
    const descStr = ability.description || 'No description available.';
    const fontItalic = UITheme.fonts.cardItalic;

    // Measure description lines
    let descLines = [descStr];
    if (this.ui.getWrappedLines) {
      descLines = this.ui.getWrappedLines(descStr, descW, fontItalic);
    }

    // Stat chips (raw damage, effective hit chance, speed, range), wrapped to fit the card
    const statFont = UITheme.fonts.cardMono;
    const statChips = AbilityPreview.getStatChips(ability, actor);
    const statRows = this.ui.layoutChipColumn(statChips, statFont, 12, descW);   // wrapped to the card (the arrows' line can be long)
    const STAT_ROW_H = 30;
    const STAT_GAP = 8;
    const extraStatRows = Math.max(0, statRows.length - 1);

    const hasStats = statChips.length > 0;

    // Increased heights to allow more breathing room between text lines
    const infoBlockHeight = (hasStats ? 132 + STAT_GAP : 104) + (extraStatRows * STAT_ROW_H);
    const dividerHeight = descLines.length > 0 ? 32 : 0;
    const descTextHeight = descLines.length > 0 ? (descLines.length * 24) : 0;
    const h = cardPadding + infoBlockHeight + dividerHeight + descTextHeight + cardPadding;

    // --- 3. Calculate Positioning (Bottom-Up Anchoring) ---
    const itemSize = 64;
    const margin = 24;
    const paddingX = 48;
    const availableWidth = this.config.CANVAS_WIDTH - (paddingX * 2);
    const columns = Math.floor(availableWidth / (itemSize + margin));
    const col = menuIndex % columns;

    const buttonX = paddingX + (col * (itemSize + margin));
    let x = buttonX + (itemSize / 2) - (w / 2);
    x = Math.max(24, Math.min(x, this.config.CANVAS_WIDTH - w - 24));

    const actionMenuTop = this.config.CANVAS_HEIGHT - 216;
    const y = actionMenuTop - h - 16;

    // --- 4. Draw Thematic Background ---
    this.drawDarkPanel(x, y, w, h);

    this.ctx.save();
    const bgGrad = this.ctx.createLinearGradient(x, y, x, y + h);
    bgGrad.addColorStop(0, `${themeColor}15`);
    bgGrad.addColorStop(0.4, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = bgGrad;
    this.ctx.fillRect(x, y, w, h);

    this.ctx.strokeStyle = themeColor;
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(x, y, w, h); // Outline to match menu aesthetics

    // --- 5. Render Info Block (TOP) ---
    const iconSize = 64;
    const infoY = y + cardPadding;
    const iconX = x + cardPadding;
    const iconY = infoY;

    // Draw Icon Frame
    this.ctx.fillStyle = UITheme.colors.bgScale?.[2] || 'rgba(255, 255, 255, 0.05)';
    this.ctx.fillRect(iconX, iconY, iconSize, iconSize);
    this.drawIcon(ability.icon, 'abilities', iconX, iconY, iconSize);

    this.ctx.strokeStyle = themeColor;
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(iconX, iconY, iconSize, iconSize);

    const contentX = iconX + iconSize + 16;
    let currentTextY = infoY + 14;

    // Row 1: Title & Cost
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.font = UITheme.fonts.cardTitle;
    this.ctx.fillStyle = UITheme.colors.textMain;
    this.ctx.fillText(ability.name || 'Unknown Action', contentX, currentTextY);

    this.ctx.textAlign = 'right';
    this.ctx.font = UITheme.fonts.cardMono;
    // Cost scaled to the acting character's max pools (same number canPayCost / payCost use)
    const shownCost = AbilityPreview.getCost(ability, actor);
    if (shownCost) {
      let costStr = "Free";
      let costCol = UITheme.colors.textMuted;

      // Render cost with spacing (e.g., "15 STM")
      if (shownCost.hp) { costStr = `${shownCost.hp} HP`; costCol = UITheme.colors.hp; }
      else if (shownCost.mana) { costStr = `${shownCost.mana} MP`; costCol = UITheme.colors.ins; }
      else if (shownCost.stamina) { costStr = `${shownCost.stamina} STM`; costCol = UITheme.colors.stm; }
      else if (shownCost.insight) { costStr = `${shownCost.insight} INS`; costCol = UITheme.colors.ins; }

      this.ctx.fillStyle = costCol;
      this.ctx.fillText(costStr, x + w - cardPadding, currentTextY);
    } else {
      this.ctx.fillStyle = UITheme.colors.textMuted;
      this.ctx.fillText("Free", x + w - cardPadding, currentTextY);
    }

    // Increased space before next line
    currentTextY += 32;

    // Row 2: Type Badge & Source
    this.ctx.textAlign = 'left';
    this.ctx.font = fontItalic;
    const typeWidth = this.ctx.measureText(displayType).width;
    const badgePadX = 8;
    const badgeH = 22;
    const badgeW = typeWidth + (badgePadX * 2);
    const badgeDrawY = currentTextY - (badgeH / 2);

    this.ctx.fillStyle = `${themeColor}33`;
    this.ctx.strokeStyle = themeColor;
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    if (this.ctx.roundRect) {
      this.ctx.roundRect(contentX, badgeDrawY, badgeW, badgeH, badgeH / 2);
    } else {
      this.ctx.rect(contentX, badgeDrawY, badgeW, badgeH);
    }
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.fillStyle = themeColor;
    this.ctx.fillText(displayType, contentX + badgePadX, currentTextY);

    // Source aligned to the right (Moved from Row 4 to match panel layout)
    const sourceText = ability.isEquipment ? (ability.source || 'Equip') : (ability.source || 'Intrinsic');

    this.ctx.textAlign = 'right';
    this.ctx.fillStyle = UITheme.colors.textMuted;
    this.ctx.fillText(sourceText, x + w - cardPadding, currentTextY);

    // DROP DOWN BELOW ICON for full width, with a bit more padding
    currentTextY = infoY + iconSize + 20;
    const fullRowX = x + cardPadding;

    // Row 3: Target (Full Width)
    this.ctx.textAlign = 'left';
    this.ctx.font = fontItalic;
    const targetText = this.formatTargetingText(ability.targeting);
    this.ctx.fillStyle = UITheme.colors.textMuted;
    this.ctx.fillText("Target: ", fullRowX, currentTextY);
    this.ctx.fillStyle = UITheme.colors.textMain;
    this.ctx.fillText(targetText, fullRowX + this.ctx.measureText("Target: ").width, currentTextY);

    // Increased space before stats
    currentTextY += 28;

    // Row 4: Combat Stats (wraps onto extra rows so nothing spills out of the box)
    if (hasStats) {
      currentTextY += STAT_GAP;
      this.ui.drawChipRows(statRows, fullRowX, currentTextY, STAT_ROW_H, statFont, {
        loader: this.loader,   // the arrows' picture (a chip's icon)
        muted: UITheme.colors.textMuted,
        accent: themeColor,
        normal: UITheme.colors.textMain
      });
    }

    // --- 6. Divider & Description (BOTTOM) ---
    this.ctx.textBaseline = 'top';
    let cursorY = infoY + infoBlockHeight;

    if (descLines.length > 0) {
      const flourishW = w * 0.5;
      const divX = x + (w - flourishW) / 2;

      if (this.ui.drawLineWithGothicFlourish) {
        this.ui.drawLineWithGothicFlourish(divX, cursorY, flourishW, themeColor);
      } else {
        this.ctx.strokeStyle = themeColor;
        this.ctx.globalAlpha = 0.4;
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(divX, cursorY + 12);
        this.ctx.lineTo(divX + flourishW, cursorY + 12);
        this.ctx.stroke();
        this.ctx.globalAlpha = 1.0;
      }
      cursorY += 26; // Increased gap below divider

      this.ctx.textAlign = 'center';
      this.ctx.fillStyle = UITheme.colors.textMuted;
      this.ctx.font = fontItalic;

      if (this.ui.getWrappedLines) {
        descLines.forEach(line => {
          this.ctx.fillText(line, x + w / 2, cursorY);
          cursorY += 24; // Relaxed line height for description
        });
      } else {
        this.ui.drawWrappedText(descStr, x + cardPadding, cursorY, descW, 24, fontItalic, UITheme.colors.textMuted);
      }
    }

    this.ctx.restore();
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
    const pulse = (Math.sin(time * 2) + 1) / 2;

    this.ctx.save();
    this.ctx.globalAlpha = 0.6 + (pulse * 0.4);
    this.ctx.fillStyle = UITheme.colors.highlight;
    this.ctx.shadowColor = UITheme.colors.highlight;
    this.ctx.shadowBlur = 8 + (pulse * 12);

    this.ctx.beginPath();
    this.ctx.moveTo(x, arrowY - 14);
    this.ctx.lineTo(x + 14, arrowY);
    this.ctx.lineTo(x, arrowY + 14);
    this.ctx.lineTo(x - 14, arrowY);
    this.ctx.fill();
    this.ctx.restore();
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

      const colorCore = isLocked ? '#5a0000' : '#ff1a1a';
      const colorEdge = isLocked ? '#110000' : '#8a0000';
      const shadowColor = isLocked ? '#990000' : '#ff4d4d';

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
      this.ctx.strokeStyle = isLocked ? '#000000' : '#ffffff';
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

  drawDialogueBox(text, title = null) {
    const w = this.config.CANVAS_WIDTH;
    // three lines fit the box; a longer message (a shot, its flames and the burn they left) makes it taller, upward, so nothing runs off the screen
    const role = UITheme.text.body;
    const lines = this.ui.getWrappedLines ? String(text || '').split('\n').reduce((n, p) => n + Math.max(1, this.ui.getWrappedLines(this.ui.styledText ? this.ui.styledText('body', p) : p, w - 96, role && role.font).length), 0) : 1;
    const h = 216 + Math.max(0, lines + (title ? 1 : 0) - 3) * 48;
    const x = 0;
    const y = this.config.CANVAS_HEIGHT - h;
    this._messageBar(x, y, w, h);

    let textY = y + 72;
    if (title) {
      this.ui.drawStyled('heading', title, x + (w / 2), y + 53, { align: 'center' });
      textY = y + 108;
    }

    this.ui.drawStyledWrapped('body', text, x + 48, textY, w - 96, 48);
  }

  /** The dark bar across the foot of the screen that the battle's messages are in. */
  _messageBar(x, y, w, h) {
    if (this.ui.drawCinematicPanel) {
      this.ui.drawCinematicPanel(x, y, w, h);
    } else {
      this.ctx.fillStyle = UITheme.colors.dialogueBg || 'rgba(15, 15, 17, 0.9)';
      this.ctx.fillRect(x, y, w, h);
      this.ctx.fillStyle = UITheme.colors.highlightTransparent || 'rgba(184, 153, 71, 0.4)';
      this.ctx.fillRect(x, y, w, 1);
    }
  }

  drawCinematicBanner(text, color, alpha = 1.0) {
    if (alpha <= 0.01) return;
    const w = this.config.CANVAS_WIDTH;
    const h = 288;
    const y = (this.config.CANVAS_HEIGHT / 2) - (h / 2);

    this.ctx.save();
    this.ctx.fillStyle = `rgba(0, 0, 0, ${0.4 * alpha})`;
    this.ctx.fillRect(0, 0, w, this.config.CANVAS_HEIGHT);
    this.ctx.fillStyle = `rgba(0, 0, 0, ${0.85 * alpha})`;
    this.ctx.fillRect(0, y, w, h);

    const grad = this.ctx.createLinearGradient(0, y, w, y);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, color || '#ffffff');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = grad;
    this.ctx.globalAlpha = 0.5 * alpha;
    this.ctx.fillRect(0, y, w, 1);
    this.ctx.fillRect(0, y + h, w, 1);

    this.ctx.globalAlpha = alpha;
    this.ctx.font = UITheme.fonts.title;
    this.ctx.fillStyle = color;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    const spacedText = text.split('').join('  ');
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = 15;
    this.ctx.fillText(spacedText, w / 2, y + (h / 2) + 10);
    this.ctx.restore();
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
        this.ctx.font = '500 17px "DM Mono", ui-monospace, monospace';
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
      this.ctx.font = '500 17px "DM Mono", ui-monospace, monospace';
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