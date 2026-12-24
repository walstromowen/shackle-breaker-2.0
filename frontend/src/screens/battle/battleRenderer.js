import { livingFamiliars } from '../../../../shared/battle/summons.js';
import { CanvasUI } from '../../ui/canvasUI.js';
import { UITheme } from '../../ui/UITheme.js';
import { events } from '../../../../shared/core/eventBus.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { BattleCombatantRenderer } from './battleCombatantRenderer.js';
import { BattleHUDRenderer } from './battleHUDRenderer.js';
import { BattleDebuggerRenderer } from './battleDebuggerRenderer.js';
import { debugOverlay } from '../../ui/debugOverlay.js';
import { ParticleSystem } from '../../ui/particles/particleSystem.js';
import { drawSmoke } from '../../ui/particles/smoke.js';
import { BattleWeather } from '../../ui/battleWeather.js';

export class BattleRenderer {
    constructor(ctx, config, loader) {
        this.ctx = ctx;
        this.config = config;
        this.loader = loader;
        this.ui = new CanvasUI(ctx);

        // --- SUBCOMPONENTS ---
        this.vfxRenderer = new ParticleSystem(ctx, loader);
        this.weather = new BattleWeather(ctx, loader);   // the fight's weather for as long as it lasts (battleWeather.js)
        this.combatantRenderer = new BattleCombatantRenderer(ctx, config, loader, this.ui, this.vfxRenderer);
        this.hudRenderer = new BattleHUDRenderer(ctx, config, loader, this.ui, this.combatantRenderer);
        this.debugRenderer = new BattleDebuggerRenderer(ctx, config);

        this.lastTime = performance.now();
        this.dt = 0;
        this.floatingTexts = [];
        this.currentState = null;

        // Map floating text palette strictly to centralized UITheme base vitals
        this.COLORS = {
            hp: UITheme.colors.hp,
            stm: UITheme.colors.stm,
            ins: UITheme.colors.ins,
            highlight: UITheme.colors.borderHighlight,
            textMain: UITheme.colors.textMain,
            textMuted: UITheme.colors.textMuted
        };

        // Event Listeners
        events.on('SPAWN_FCT', (payload) => {
            if (!this.currentState) return;
            this.spawnFloatingText(payload);
        });

        events.on('SPAWN_VFX', (payload) => {
            this.vfxRenderer.spawn(payload);
        });

        events.on('SPAWN_VFX_BURST', ({ x, y, count, config }) => {
            this.vfxRenderer.spawnBurst(x, y, count, config);
        });

    }

    render(state) {
        if (!state) return;
        this.currentState = state;

        const { CANVAS_WIDTH, CANVAS_HEIGHT } = this.config;

        const now = performance.now();
        this.dt = Math.min((now - (this.lastTime || now)) / 1000, 0.1);
        this.lastTime = now;

        // --- PIPELINE HITBOX INJECTION ---
        const hitboxes = [];

        // --- Update Systems ---
        this.vfxRenderer.update(this.dt);

        // --- Audio & VFX Sync Logic ---
        const anim = state.activeAnimation;
        if (anim) {
            const progress = (state.timer !== undefined && anim.duration) ? Math.min(state.timer / anim.duration, 1.0) : 0;

            if (typeof anim.getAudioTriggers === 'function') {
                const audioCues = anim.getAudioTriggers(progress);
                audioCues.forEach(cue => {
                    events.emit('PLAY_SFX', { id: cue.key, volume: cue.volume || 1.0, pitch: cue.pitch || 1.0 });
                });
            }

            if (typeof anim.getVFXTriggers === 'function') {
                const vfxCues = anim.getVFXTriggers(progress);

                if (vfxCues.length > 0) {
                    const centerPos = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 };
                    const sourcePos = this.combatantRenderer.getEntityPosition(anim.actor, state) || centerPos;
                    // On-screen positions of every target. Benched members (e.g. hit by Healing Rain) have none.
                    const targetSpots = (anim.targets || [])
                        .map(t => this.combatantRenderer.getEntityPosition(t, state))
                        .filter(Boolean);
                    const targetPos = targetSpots[0] || sourcePos;

                    // --- BULLETPROOF ENEMY CHECK ---
                    // Safely evaluate if the actor is an enemy, handling both Object and String ID references
                    const isEnemy = state.activeEnemies ? state.activeEnemies.some(e => e === anim.actor || e.id === (anim.actor?.id || anim.actor)) : false;

                    vfxCues.forEach(cue => {
                        // Avoid double-flipping: Auto-rotation already mathematically points towards the target!
                        const isAutoRotate = cue.config.rotation === 'auto';

                        // Inject flip flags securely into the config
                        const enhancedConfig = {
                            ...cue.config,
                            flipY: cue.config.flipY !== undefined ? cue.config.flipY : false, // Keeping this false stops it from going upside down
                            flipX: cue.config.flipX !== undefined ? cue.config.flipX : (isAutoRotate ? false : isEnemy)
                        };

                        // --- MULTI-TARGET MULTIPLEXER ---
                        // If the effect is a flat 'spawn' or a particle 'burst' on the target,
                        // duplicate it for each target individual in a splash attack.
                        if (cue.origin === 'target' && (cue.type === 'spawn' || cue.type === 'burst') && targetSpots.length > 0) {
                            targetSpots.forEach(tPos => {
                                if (cue.type === 'burst') {
                                    this.vfxRenderer.spawnBurst(tPos.x, tPos.y, cue.count || 10, enhancedConfig);
                                } else if (cue.type === 'spawn') {
                                    this.vfxRenderer.spawn({ ...enhancedConfig, startX: tPos.x, startY: tPos.y });
                                }
                            });
                        } else if (cue.type === 'travel' && targetSpots.length > 1) {
                            // --- SPLASH PROJECTILES ---
                            // Send the projectile / stream to EVERY target, not just the first one.
                            targetSpots.forEach(tPos => {
                                this.vfxRenderer.spawn({
                                    ...enhancedConfig,
                                    startX: sourcePos.x,
                                    startY: sourcePos.y,
                                    endX: tPos.x,
                                    endY: tPos.y,
                                    movement: cue.config.movement || 'linear'
                                });
                            });
                        } else {
                            // --- STANDARD FALLBACK ---
                            // Runs normally if the origin is the source actor, or if it's a 'traveling' projectile
                            let startX = cue.origin === 'target' ? targetPos.x : sourcePos.x;
                            let startY = cue.origin === 'target' ? targetPos.y : sourcePos.y;

                            if (cue.type === 'burst') {
                                this.vfxRenderer.spawnBurst(startX, startY, cue.count || 10, enhancedConfig);
                            } else if (cue.type === 'travel') {
                                this.vfxRenderer.spawn({
                                    ...enhancedConfig,
                                    startX: sourcePos.x,
                                    startY: sourcePos.y,
                                    endX: targetPos.x,
                                    endY: targetPos.y,
                                    movement: cue.config.movement || 'linear'
                                });
                            } else if (cue.type === 'spawn') {
                                this.vfxRenderer.spawn({ ...enhancedConfig, startX: startX, startY: startY });
                            }
                        }
                    });
                }
            }
        }

        this.ctx.imageSmoothingEnabled = false;

        // =========================================================================
        // 1. Draw Background
        // =========================================================================
        const baseBgKey = state.backgroundId || 'plainsBattleDayBg';
        const baseBgImg = this.loader.get ? this.loader.get(baseBgKey) : this.loader.getAsset(baseBgKey);

        const bgOffsetX = 0;
        const bgOffsetY = 0;

        if (baseBgImg) {
            // the weather dims or tints the backdrop for the whole fight (battleWeather.js)
            const weatherFilter = this.weather.backgroundFilter(state);
            if (weatherFilter !== 'none') { this.ctx.save(); this.ctx.filter = weatherFilter; }
            this.ctx.drawImage(baseBgImg, bgOffsetX, bgOffsetY, CANVAS_WIDTH, CANVAS_HEIGHT);
            if (weatherFilter !== 'none') this.ctx.restore();
        } else {
            this.ctx.fillStyle = UITheme.colors.background;
            this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        }

        const gradient = this.ctx.createRadialGradient(
            CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.2,
            CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.9
        );
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        if (anim && typeof anim.getActiveBackground === 'function') {
            const progress = (state.timer !== undefined && anim.duration) ? Math.min(state.timer / anim.duration, 1.0) : 0;
            const activeBg = anim.getActiveBackground(progress);

            if (activeBg) {
                this.ctx.save();
                this.ctx.globalAlpha = activeBg.alpha !== undefined ? activeBg.alpha : 1.0;
                if (activeBg.filter && activeBg.filter !== 'none') {
                    this.ctx.filter = activeBg.filter;
                }

                const overrideKey = (!activeBg.key || activeBg.key === 'current') ? baseBgKey : activeBg.key;
                const overrideImg = this.loader.get ? this.loader.get(overrideKey) : this.loader.getAsset(overrideKey);

                if (overrideImg) {
                    this.ctx.drawImage(overrideImg, bgOffsetX, bgOffsetY, CANVAS_WIDTH, CANVAS_HEIGHT);
                } else {
                    this.ctx.fillStyle = UITheme.colors.background;
                    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
                }

                this.ctx.restore();
            }
        }

        // Smoke drifts along the ground and through the sky, behind the fighters
        drawSmoke(this.ctx, Date.now() / 1000, CANVAS_WIDTH, CANVAS_HEIGHT, 0.8, true);
        this.weather.drawBehind(state, CANVAS_WIDTH, CANVAS_HEIGHT);

        // 2. Draw Entities
        // summoned familiars (battle/summons.js): faded shades behind their casters, drawn first, but one that is striking drawn over all
        const familiars = livingFamiliars(state);
        this.combatantRenderer.updateFamiliars(state, familiars);
        this.combatantRenderer.drawFamiliars(state, familiars, false);
        this.combatantRenderer.drawGroup(state.activeEnemies, false, state, hitboxes);
        this.combatantRenderer.drawGroup(state.activeParty, true, state, hitboxes);
        this.combatantRenderer.drawFamiliars(state, familiars, true);

        // the weather falling and blowing across the field, in front of the fighters
        this.weather.updateAndDrawFront(state, this.dt, CANVAS_WIDTH, CANVAS_HEIGHT);

        // 3. Draw VFX
        this.vfxRenderer.render();

        // 4. Draw HUD & Menus
        this.hudRenderer.render(state, this.dt, hitboxes);

        // 5. Draw Floating Combat Text
        this.drawFloatingTexts(this.dt);

        // 6. The battle debugger: part of the debug overlay ("~" on any screen, see ui/debugOverlay.js). It shows the enemies' numbers, so it is a
        // cheat: only in a game created with Cheats on (the performance panel of the overlay is for every game).
        if (debugOverlay.visible && gameState.cheats === true) {
            this.debugRenderer.render(state);
        }

        // --- PIPELINE COMMIT ---
        if (state.onLayoutUpdate) {
            state.onLayoutUpdate(hitboxes);
        }
    }

    spawnFloatingText({ target, value, resource, text, type, isCritical, delay = 0 }) {
        const pos = this.combatantRenderer.getEntityPosition(target, this.currentState);
        if (!pos) return;

        let displayText = text;
        let color = this.COLORS.textMain;
        let fontSize = isCritical ? 86 : 53;

        if (value !== undefined) {
            const isGain = value > 0;
            const prefix = isGain ? '+' : '';
            displayText = `${prefix}${Math.round(value)}`;

            // --- FIXED RESOURCE MAPPING ---
            if (resource === 'hp') {
                color = this.COLORS.hp; 
            } else if (resource === 'stamina' || resource === 'stm') {
                color = this.COLORS.stm; 
            } else if (resource === 'insight' || resource === 'ins') {
                color = this.COLORS.ins; 
            }
        } else if (type === 'status') {
            color = this.COLORS.textMuted;
        }

        // 1. Determine if this is a damage number (drops) or healing/status (floats)
    const isDamage = (value !== undefined && value < 0);
    const direction = isDamage ? 1 : -1;

    // 2. Set starting position. Damage starts at center (pos.y), Healing starts above (pos.y - 96)
    let targetX = pos.x + (Math.random() * 96 - 48);
    let targetY = isDamage ? pos.y : pos.y - 96;

    // 3. Prevent overlapping text
    for (const ft of this.floatingTexts) {
        if (Math.abs(ft.x - targetX) < 72 && Math.abs(ft.y - targetY) < 60) {
            // Shift dropping text lower, shift floating text higher
            targetY += isDamage ? 60 : -60; 
        }
    }

    // 4. Push to the array
    this.floatingTexts.push({
        text: displayText,
        color,
        fontSize,
        x: targetX,
        y: targetY,
        life: isCritical ? 2.0 : 1.5,
        maxLife: isCritical ? 2.0 : 1.5,
        velocityY: direction * (isCritical ? 60 : 36),
        delay: delay
    });
    }

    drawFloatingTexts(dt) {
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];

            if (ft.delay > 0) {
                ft.delay -= dt;
                continue;
            }

            ft.life -= dt;
            ft.y += ft.velocityY * dt;

            if (ft.life <= 0) {
                this.floatingTexts.splice(i, 1);
                continue;
            }

            this.ctx.save();
            this.ctx.globalAlpha = Math.min(1.0, (ft.life / ft.maxLife) * 2);

            const fontStr = UITheme.font(ft.fontSize, { bold: true, italic: true });

            // 1. Setup native canvas text properties
            this.ctx.font = fontStr;
            this.ctx.textAlign = "center";
            this.ctx.textBaseline = "middle";

            // 2. Draw a thick, hard black outline
            this.ctx.lineJoin = "round"; 
            this.ctx.lineWidth = ft.fontSize > 58 ? 8 : 5; 
            this.ctx.strokeStyle = "rgba(0, 0, 0, 0.95)";
            this.ctx.strokeText(ft.text, ft.x, ft.y);

            // 3. Setup a tight, crisp drop shadow
            this.ctx.shadowColor = 'rgba(0, 0, 0, 1.0)';
            this.ctx.shadowBlur = 4; 
            this.ctx.shadowOffsetX = 3;
            this.ctx.shadowOffsetY = 3;

            // 4. Fill the text with the main color
            this.ui.drawText(ft.text, ft.x, ft.y, fontStr, ft.color, "center", "middle");

            // 5. Critical hit overlay (Inner highlight)
            if (ft.fontSize > 58) {
                this.ctx.shadowBlur = 0;
                this.ctx.shadowOffsetX = 0;
                this.ctx.shadowOffsetY = 0;
                this.ctx.globalAlpha *= 0.5;
                this.ui.drawText(ft.text, ft.x, ft.y, fontStr, UITheme.colors.textMain, "center", "middle");
            }

            this.ctx.restore();
        }
    }
}
