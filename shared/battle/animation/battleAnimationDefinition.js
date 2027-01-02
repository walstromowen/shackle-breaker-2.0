/**
 * shared/battle/animation/battleAnimationDefinition.js
 * Battle animations, listed alphabetically by id. Written with the helpers in animationKit.js (read its header for the one-page reference).
 *
 * Every ability that can be used in a fight points at an animation of its own through `animationId` (the ability's own id is the usual choice).
 * Status effects, weather and the battle engine use the rest; those have a comment saying so.
 *
 * Every sprite sheet the animations draw (frontend/src/assets/abilityAnimations/) is a PixelLab animation of 8 frames, laid out by
 * tools/art/abilityEffectSheets.py: any spawn / travel / stream of one names `frames: 8`.
 *
 * After editing, run:  node tools/checkAnimations.mjs
 * It checks for typos, missing or shared animations, sounds / sprite sheets that do not exist, cues that run past the end, and look-alike animations.
 */
import { anim, sfx, flash, shake, fade, background, lunge, wobble, hop, slideIn, slideOut, spawn, travel, burst, stream, repeat, tint, orbit } from './animationKit.js';

// Heal / Recover / Channel, minor and moderate: motes of light rise off the target and a soft ring draws in, in the colour of what it restores
// (green health, gold stamina, blue insight). `big` is the moderate version: longer, more motes, a ring of orbs and a closing flare.
const restoring = ({ big, hex, pale, hue, sound, pitch }) => {
    const d = big ? 1.9 : 1.4;
    return anim(d, {
        seconds: true,
        audio: [
            sfx(0.05, sound, { volume: big ? 0.9 : 0.7, pitch }),
            ...(big ? [sfx(0.9, 'purifySfx', { volume: 0.5, pitch: pitch * 1.4 })] : [])
        ],
        vfx: [
            ...repeat(0.05, big ? 9 : 5, 0.12, t => burst(t, { count: big ? 5 : 3, color: hex, scale: 0.55, area: [110, 30], offsetY: 40, angle: 270, cone: 20, minSpeed: 90, maxSpeed: 170, minLife: 0.6, maxLife: 0.9, gravity: -20, envelope: true })),
            ...repeat(0.1, big ? 5 : 3, 0.2, t => burst(t, { count: 2, color: pale, scale: 0.35, area: [90, 30], offsetY: 50, angle: 270, cone: 15, minSpeed: 120, maxSpeed: 200, minLife: 0.5, maxLife: 0.8, envelope: true })),
            ...(big ? [0, 2.094, 4.189].map(phase => orbit(0.1, { life: 1.0, turns: 1, radius: 90, squash: 0.45, phase, scale: 0.45, color: hex, offsetY: -20 })) : []),
            burst(big ? 1.1 : 0.7, { count: big ? 16 : 8, color: pale, scale: 0.5, minSpeed: 50, maxSpeed: 150, minLife: 0.3, maxLife: 0.6, gravity: -60, offsetY: -30 })
        ],
        target: { flash: flash(0.1, d * 0.85, `brightness(${big ? 150 : 130}%) sepia(60%) hue-rotate(${hue}deg) saturate(180%)`) }
    });
};

export const BattleAnimationDefinitions = {
    // ---- the Fulgurite Construct's (abilityDefinitions: wild_discharge, splinterburst) ----
    // Wild Discharge (one bolt of the two to six): no aim and no warning, the bolt jumps out of its chest and is there.
    "wild_discharge": anim(0.7, {
        seconds: true,
        hit: 0.15,
        audio: [sfx(0, 'shockZapSfx', { volume: 0.7, pitch: 1.25 })],
        actor: { flash: flash(0, 0.25, 'brightness(240%) drop-shadow(0 0 8px #9fe4f4)') },
        vfx: [
            burst(0, { at: 'source', count: 10, color: '#dff6ff', shape: 'streak', length: 50, scale: 0.6, minSpeed: 260, maxSpeed: 520, minLife: 0.12, maxLife: 0.25 }),
            spawn('hit', 'fulguriteBoltAnimation', { life: 0.35, frames: 8, scale: 2.4, move: 'static', offsetY: -30 }),
            burst('hit', { count: 14, color: '#bfeefa', shape: 'streak', length: 55, scale: 0.6, minSpeed: 220, maxSpeed: 520, minLife: 0.15, maxLife: 0.3 })
        ],
        target: { shake: shake('hit', 'hit+0.4', 36), flash: flash('hit', 'hit+0.35', 'brightness(300%) drop-shadow(0 0 12px #9fe4f4)') }
    }),
    // Splinterburst (one of the one to four who are hit): glass from where it stood, and it does not come softly.
    "splinterburst": anim(0.7, {
        seconds: true,
        hit: 0.2,
        audio: [sfx(0, 'glassShatterSfx', { volume: 0.9, pitch: 1.1 })],
        vfx: [
            ...repeat(0, 5, 0.03, (t, i) => travel(t, 'glassSplinterAnimation', { life: 0.2, frames: 8, scale: 0.9, offsetY: (i - 2) * 22 })),
            burst('hit', { count: 16, color: '#7fb9bd', shape: 'fleck', scale: 0.8, glow: false, minSpeed: 160, maxSpeed: 420, minLife: 0.25, maxLife: 0.5, gravity: 700 })
        ],
        target: { shake: shake('hit', 'hit+0.35', 34), flash: flash('hit', 'hit+0.2', 'brightness(240%)') }
    }),
    // Scripted boss ability. Not used by any player ability.
    "abyssal_void": anim(3, {
        audio: [sfx(0.033, 'darkMagicSFX', { volume: 1 })],
        background: background(0.067, 0.933, 'voidBackground', 'brightness(80%) sepia(50%) hue-rotate(250deg)'),
        actor: { flash: flash(0.067, 0.933, 'brightness(150%) hue-rotate(250deg)') },
        target: { shake: shake(0.333, 0.833, 36), flash: flash(0.333, 0.833, 'invert(100%)') }
    }),
    // The pool splashes down small and spreads outwards; a fainter second wave rolls out past it. Bubbles pop up as it spreads and fumes rise off it.
    "acid_pool": anim(2.6, {
        seconds: true,
        audio: [sfx(0.05, 'acidPoolSfx', { volume: 1 }), sfx(0.9, 'poisonSplashSfx', { volume: 0.4, pitch: 1.5 })],
        vfx: [
            spawn(0, 'acidPoolAnimation', { frames: 8, life: 2.2, move: 'spread_and_fade', scale: 2.6, blend: 'normal' }),
            spawn(0.15, 'acidPoolAnimation', { frames: 8, life: 1.4, move: 'spread_and_fade', scale: 3.2, blend: 'normal', alpha: 0.45 }),
            burst(0.05, { count: 14, color: '#9be84a', scale: 0.9, minSpeed: 140, maxSpeed: 320, minLife: 0.4, maxLife: 0.7, gravity: 600, offsetY: 20 }),
            ...repeat(0.25, 6, 0.28, t => burst(t, { count: 3, color: '#9be84a', scale: 1.2, minSpeed: 10, maxSpeed: 40, minLife: 0.4, maxLife: 0.7, gravity: -90, glow: false, area: [150, 40], offsetY: 20 })),
            ...repeat(0.5, 4, 0.4, t => spawn(t, 'acidicSmogAnimation', { frames: 8, life: 0.7, move: 'float_up_and_pop', scale: 1.2, blend: 'source-over', offsetX: ((t * 100) % 3 - 1) * 40 }))
        ],
        target: { shake: shake(0.1, 0.8, 8), flash: flash(0.05, 1.5, 'hue-rotate(70deg) saturate(180%) brightness(110%)') }
    }),
    // Arcane Blast: two sparks circle in while the caster gathers, then the Arcane Blast orbs are fired out to the target in one straight line, close enough to run together into a solid beam, for
    // about a second and a half. The first swirl lands at `hit`. Nothing is drawn on the target itself: it just shakes and flashes until the beam dies.
    "arcane_blast": anim(2.8, {
        seconds: true,
        hit: 1.0,
        background: background(0, 2.8, 'arcaneVortexBg'),   // the arcane vortex behind the whole cast (it was Arcane Dart's)
        audio: [
            sfx(0, 'arcaneDartSfx', { volume: 1.1, pitch: 0.6 }),
            sfx(0.65, 'shockSfx', { volume: 0.7, pitch: 0.55 }),
            sfx('hit', 'earthquake1Sfx', { volume: 0.8, pitch: 1.2 })
        ],
        actor: wobble(0, 0.8, 6, { flash: flash(0, 1.9, tint('cyan', { bright: 200, sat: 300, glow: 'cyan', glowSize: 12 })) }),
        vfx: [
            orbit(0.05, { at: 'source', life: 0.6, turns: 1.25, radius: 90, squash: 0.6, phase: 0, scale: 0.5, color: '#7fe0ff', offsetY: -30 }),
            orbit(0.05, { at: 'source', life: 0.6, turns: 1.25, radius: 90, squash: 0.6, phase: 3.1416, scale: 0.35, color: '#ffffff', offsetY: -30 }),
            spawn(0.25, 'arcaneBlastAnimation', { frames: 8, at: 'source', life: 0.45, scale: 0.7, move: 'static', spin: 6 }),
            // the beam: orbs fired one after another along ONE line (no scatter), close enough together to overlap into a solid, hard-driven cord,
            // with a wider, fainter row of orbs over it for the glow
            ...stream(0.7, 70, 0.015, 'arcaneBlastAnimation', { frames: 8, life: 0.3, scale: 0.7, spin: 8 }),
            ...stream(0.7, 35, 0.03, 'arcaneBlastAnimation', { frames: 8, life: 0.3, scale: 1.1, spin: -5, alpha: 0.3 })
        ],
        target: {
            shake: shake('hit', 'hit+1.0', 40),
            flash: flash('hit', 'hit+1.0', tint('cyan', { bright: 300, sat: 300, glow: 'cyan', glowSize: 18 }))
        }
    }),
    // ---- the Insights' newer spells (abilityDefinitions: gust, downwind, tempest, tidal_wave, mending_tide, glacial_spike, frost_ward,
    // chain_lightning, lightning_strike). Each has its own sheet and sounds (tools/voice/makeInsightSfx.sh). ----
    "gust": anim(1.4, {
        audio: [sfx(0.05, 'gustSfx', { volume: 1.0 })],
        actor: { flash: flash(0, 0.3, 'brightness(170%) saturate(20%)') },
        vfx: [
            travel(0.15, 'gustAnimation', { life: 0.45, frames: 8, scale: 1.8, blend: 'normal' }),
            burst(0.55, { count: 12, color: '#e8f4f4', shape: 'streak', length: 60, scale: 0.7, rotation: 1.571, angle: 0, cone: 25, minSpeed: 260, maxSpeed: 520, minLife: 0.2, maxLife: 0.35, glow: false })
        ],
        target: { shake: shake(0.5, 0.85, 26), flash: flash(0.5, 0.75, 'brightness(200%) saturate(30%)') }
    }),
    "downwind": anim(1.6, {
        seconds: true,
        audio: [sfx(0.05, 'downwindSfx', { volume: 0.9 })],
        actor: { flash: flash(0, 0.5, 'brightness(160%) saturate(40%)') },
        vfx: [
            spawn(0.15, 'downwindAnimation', { life: 1.3, frames: 8, scale: 2.6, move: 'static', blend: 'normal' }),
            ...repeat(0.2, 5, 0.15, t => burst(t, { count: 4, color: '#dff3ee', shape: 'streak', length: 80, scale: 0.6, rotation: 1.571, angle: 0, cone: 10, minSpeed: 380, maxSpeed: 620, minLife: 0.3, maxLife: 0.5, area: [140, 90], glow: false, envelope: true }))
        ],
        target: { flash: flash(0.3, 1.3, 'brightness(140%) saturate(60%) drop-shadow(0 0 8px #b6e3c6)') }
    }),
    "tempest": anim(2.2, {
        seconds: true,
        audio: [sfx(0.05, 'tempestSfx', { volume: 1.0 })],
        background: background(0, 2.2, 'current', 'brightness(65%) saturate(40%) contrast(110%)'),
        actor: wobble(0, 0.7, 6, { flash: flash(0, 0.8, 'brightness(170%) saturate(20%)') }),
        vfx: [
            spawn(0.25, 'tempestAnimation', { life: 1.7, frames: 8, scale: 3.2, move: 'loom_over', blend: 'normal' }),
            ...repeat(0.35, 8, 0.14, t => burst(t, { count: 5, color: '#c9d0d8', shape: 'fleck', scale: 0.8, minSpeed: 220, maxSpeed: 480, minLife: 0.3, maxLife: 0.5, area: [220, 160], spinJitter: 12, glow: false, envelope: true }))
        ],
        target: { shake: shake(0.5, 1.8, 34), flash: flash(0.5, 1.6, 'brightness(170%) saturate(30%)') }
    }),
    "tidal_wave": anim(2.4, {
        seconds: true,
        audio: [sfx(0.05, 'tidalWaveSfx', { volume: 1.0 })],
        background: background(0, 2.4, 'current', 'brightness(80%) saturate(80%) sepia(20%) hue-rotate(170deg)'),
        actor: { flash: flash(0, 0.5, 'brightness(150%) sepia(100%) hue-rotate(200deg) saturate(300%)') },
        vfx: [
            spawn(0.2, 'tidalWaveAnimation', { life: 1.2, frames: 8, scale: 2.6, move: 'rise_and_hold', blend: 'normal' }),
            burst(1.0, { count: 30, color: '#9fd8ff', scale: 1, minSpeed: 160, maxSpeed: 440, gravity: 600, angle: 270, cone: 120 })
        ],
        target: { shake: shake(0.9, 1.9, 40), flash: flash(0.9, 1.7, 'brightness(200%) sepia(100%) hue-rotate(200deg) saturate(300%) drop-shadow(0 0 10px blue)') }
    }),
    "mending_tide": anim(1.6, {
        seconds: true,
        audio: [sfx(0.05, 'mendingTideSfx', { volume: 1.0 })],
        actor: { flash: flash(0, 0.4, 'brightness(150%) sepia(100%) hue-rotate(160deg) saturate(200%)') },
        vfx: [
            spawn(0.15, 'mendingTideAnimation', { life: 1.2, frames: 8, scale: 2.2, move: 'static', blend: 'normal' }),
            burst(0.4, { count: 16, color: '#9ff0e0', scale: 0.8, minSpeed: 40, maxSpeed: 140, gravity: -160 })
        ],
        target: { flash: flash(0.3, 1.3, 'brightness(150%) sepia(60%) hue-rotate(140deg) saturate(250%) drop-shadow(0 0 10px #7fe8d0)') }
    }),
    "glacial_spike": anim(2.2, {
        seconds: true,
        hit: 1.0,
        audio: [sfx(0, 'glacialSpikeCastSfx', { volume: 1.0 }), sfx('hit-0.05', 'glacialSpikeImpactSfx', { volume: 1.1 })],
        actor: wobble(0, 0.8, 5, { flash: flash(0, 1.0, 'brightness(200%) sepia(100%) hue-rotate(190deg) saturate(300%)') }),
        vfx: [
            orbit(0.05, { at: 'source', life: 0.7, turns: 1, radius: 70, squash: 0.5, scale: 0.45, color: '#bfeaff', offsetY: -30 }),
            spawn(0.2, 'glacialSpikeAnimation', { at: 'source', life: 0.6, frames: 8, scale: 2.4, move: 'static', blend: 'normal' }),
            travel(0.8, 'glacialSpikeAnimation', { life: 0.2, frames: 8, scale: 2.4, blend: 'normal' }),
            burst('hit', { count: 26, color: '#bfeaff', shape: 'fleck', scale: 1.1, minSpeed: 200, maxSpeed: 520, gravity: 500, spinJitter: 10 })
        ],
        target: { shake: shake('hit', 'hit+0.8', 44), flash: flash('hit', 'hit+0.9', 'brightness(250%) sepia(100%) hue-rotate(190deg) saturate(500%)') }
    }),
    "frost_ward": anim(1.6, {
        seconds: true,
        audio: [sfx(0.05, 'frostWardSfx', { volume: 1.0 })],
        actor: { flash: flash(0, 0.4, 'brightness(180%) sepia(100%) hue-rotate(190deg) saturate(200%)') },
        vfx: [
            spawn(0.15, 'frostWardAnimation', { life: 1.3, frames: 8, scale: 2.2, move: 'static', blend: 'normal' }),
            burst(0.3, { count: 14, color: '#d8f4ff', scale: 0.7, minSpeed: 30, maxSpeed: 120, gravity: -80 })
        ],
        target: { flash: flash(0.25, 1.4, 'brightness(170%) sepia(100%) hue-rotate(190deg) saturate(250%) drop-shadow(0 0 10px #bfeaff)') }
    }),
    "chain_lightning": anim(1.6, {
        audio: [sfx(0.05, 'chainLightningSfx', { volume: 1.0 })],
        actor: { flash: flash(0, 0.3, 'brightness(220%) drop-shadow(0 0 6px cyan)') },
        vfx: [
            ...stream(0.1, 10, 0.01, 'chainLightningAnimation', { life: 0.18, frames: 8, scale: 1.6, jitter: 6 }),
            spawn(0.32, 'chainLightningAnimation', { life: 0.35, frames: 8, scale: 2.2, move: 'expand_and_fade' })
        ],
        target: { shake: shake(0.3, 0.7, 40), flash: flash(0.3, 0.65, 'brightness(300%) drop-shadow(0 0 10px cyan) drop-shadow(0 0 15px #3d8fe0)') }
    }),
    "lightning_strike": anim(2.2, {
        seconds: true,
        hit: 0.9,
        audio: [sfx(0.05, 'lightningStrikeChargeSfx', { volume: 0.9 }), sfx('hit-0.05', 'lightningStrikeImpactSfx', { volume: 1.2 })],
        background: background(0, 2.2, 'current', 'brightness(45%) saturate(60%) hue-rotate(220deg)'),
        actor: { flash: flash(0, 0.9, 'brightness(220%) drop-shadow(0 0 12px #8a6cff)') },
        vfx: [
            spawn('hit-0.1', 'lightningStrikeAnimation', { life: 0.6, frames: 8, scale: 3.2, move: 'static', offsetY: -70 }),
            burst('hit', { count: 24, color: '#d6ccff', shape: 'streak', length: 70, scale: 0.8, minSpeed: 300, maxSpeed: 640, minLife: 0.2, maxLife: 0.4 })
        ],
        target: { shake: shake('hit', 'hit+1.0', 55), flash: flash('hit', 'hit+1.0', 'brightness(320%) drop-shadow(0 0 15px #8a6cff)') }
    }),
    // ---- the spells that complete each Insight to five (abilityDefinitions: immolate, maelstrom, thunderstorm, blizzard, hurricane, mind_siphon,
    //      arcane_nova, radiance, soul_harvest). Sounds: tools/voice/makeInsightSfx.sh ----
    // Immolate: a column of fire roars up round the target and holds there, embers flying off it.
    "immolate": anim(2.0, {
        seconds: true,
        hit: 0.5,
        audio: [sfx(0.05, 'immolateSfx', { volume: 1.0 })],
        actor: { flash: flash(0, 0.6, 'brightness(200%) sepia(100%) hue-rotate(350deg) saturate(400%)') },
        vfx: [
            spawn(0.3, 'immolateAnimation', { life: 1.5, frames: 8, scale: 2.8, move: 'rise_and_hold', blend: 'normal', offsetY: -10 }),
            ...repeat(0.5, 5, 0.2, t => burst(t, { count: 5, color: '#ffb24a', shape: 'fleck', scale: 0.8, minSpeed: 60, maxSpeed: 200, gravity: -160, minLife: 0.5, maxLife: 0.9, area: [90, 30], envelope: true }))
        ],
        target: { shake: shake('hit', 'hit+1.2', 30), flash: flash('hit', 'hit+1.3', 'brightness(260%) sepia(100%) hue-rotate(345deg) saturate(600%) drop-shadow(0 0 14px #ff5a1a)') }
    }),
    // Maelstrom: the light goes green-black, a whirlpool opens under the target and wheels round, spray thrown off its rim.
    "maelstrom": anim(2.4, {
        seconds: true,
        audio: [sfx(0.05, 'maelstromSfx', { volume: 1.0 })],
        background: background(0, 2.4, 'current', 'brightness(60%) saturate(70%) hue-rotate(160deg)'),
        actor: { flash: flash(0, 0.5, 'brightness(150%) sepia(100%) hue-rotate(190deg) saturate(300%)') },
        vfx: [
            spawn(0.2, 'maelstromAnimation', { life: 2.0, frames: 8, scale: 3.2, move: 'spread_and_fade', blend: 'normal', offsetY: 40 }),
            ...repeat(0.5, 6, 0.25, t => burst(t, { count: 6, color: '#bfe6ff', scale: 0.7, minSpeed: 120, maxSpeed: 300, gravity: 500, angle: 270, cone: 140, offsetY: 30 }))
        ],
        target: { shake: shake(0.5, 2.0, 30), flash: flash(0.5, 2.0, 'brightness(170%) sepia(100%) hue-rotate(190deg) saturate(400%) drop-shadow(0 0 10px #2a78c4)') }
    }),
    // Thunderstorm (one bolt of the four to six): the sky blackens, the thunderhead flickers over the one it strikes, and the bolt lands.
    "thunderstorm": anim(1.3, {
        seconds: true,
        hit: 0.45,
        audio: [sfx(0, 'thunderstormSfx', { volume: 0.7 })],
        background: background(0, 1.3, 'current', 'brightness(40%) saturate(50%) hue-rotate(240deg)'),
        vfx: [
            spawn(0, 'thunderstormAnimation', { life: 1.1, frames: 8, scale: 3.2, move: 'static', blend: 'normal', offsetY: -60 }),
            burst('hit', { count: 18, color: '#e4d6ff', shape: 'streak', length: 60, scale: 0.7, minSpeed: 260, maxSpeed: 560, minLife: 0.2, maxLife: 0.35 })
        ],
        target: { shake: shake('hit', 'hit+0.6', 40), flash: flash('hit', 'hit+0.6', 'brightness(300%) drop-shadow(0 0 14px #b28cff)') }
    }),
    // Blizzard: the light goes white and cold, driving snow swells over the enemies and snow blows through on the wind.
    "blizzard": anim(2.4, {
        seconds: true,
        audio: [sfx(0.05, 'blizzardSfx', { volume: 1.0 })],
        background: background(0, 2.4, 'current', 'brightness(120%) saturate(30%) sepia(30%) hue-rotate(170deg)'),
        actor: { flash: flash(0, 0.5, 'brightness(200%) sepia(100%) hue-rotate(180deg) saturate(250%)') },
        vfx: [
            spawn(0.15, 'blizzardAnimation', { life: 2.0, frames: 8, scale: 3.4, move: 'loom_over', blend: 'normal' }),
            ...repeat(0.2, 10, 0.18, t => burst(t, { count: 8, color: '#ffffff', scale: 0.5, minSpeed: 20, maxSpeed: 60, minLife: 0.6, maxLife: 1.0, area: [260, 200], wind: [-320, 140], windPull: 2, glow: false, envelope: true }))
        ],
        target: { shake: shake(0.5, 2.0, 22), flash: flash(0.4, 2.1, 'brightness(220%) sepia(100%) hue-rotate(180deg) saturate(300%) drop-shadow(0 0 10px #bfeaff)') }
    }),
    // Hurricane: the sky darkens, a great wheel of storm swells over the enemies and turns, rubble whirled off its rim.
    "hurricane": anim(2.6, {
        seconds: true,
        audio: [sfx(0.05, 'hurricaneSfx', { volume: 1.0 })],
        background: background(0, 2.6, 'current', 'brightness(55%) saturate(40%) hue-rotate(60deg)'),
        actor: wobble(0, 0.8, 7, { flash: flash(0, 0.9, 'brightness(170%) saturate(30%)') }),
        vfx: [
            spawn(0.2, 'hurricaneAnimation', { life: 2.2, frames: 8, scale: 2.6, move: 'loom_over', spin: -3, blend: 'normal', alpha: 0.85 }),
            ...repeat(0.4, 9, 0.18, t => burst(t, { count: 5, color: '#a9b8b0', shape: 'fleck', scale: 0.9, minSpeed: 240, maxSpeed: 520, minLife: 0.3, maxLife: 0.5, area: [240, 180], spinJitter: 14, glow: false, envelope: true }))
        ],
        target: { shake: shake(0.5, 2.3, 42), flash: flash(0.5, 2.2, 'brightness(160%) saturate(30%)') }
    }),
    // Mind Siphon: threads of thought coil out of the target's head, then motes of it pour across into the caster, who glows with it.
    "mind_siphon": anim(2.0, {
        seconds: true,
        audio: [sfx(0.05, 'mindSiphonSfx', { volume: 1.0 })],
        vfx: [
            spawn(0.05, 'mindSiphonAnimation', { life: 1.1, frames: 8, scale: 2.4, move: 'static', spin: -2, offsetY: -30, blend: 'normal' }),
            ...repeat(0.6, 6, 0.12, t => burst(t, { count: 3, color: '#b48cff', scale: 0.6, minSpeed: 40, maxSpeed: 90, minLife: 0.4, maxLife: 0.6, offsetY: -40 })),
            ...repeat(1.1, 5, 0.12, t => burst(t, { at: 'source', count: 3, color: '#8fc4ff', scale: 0.6, minSpeed: 30, maxSpeed: 80, minLife: 0.4, maxLife: 0.6, gravity: 60 }))
        ],
        actor: { flash: flash(1.1, 1.9, tint('purple', { bright: 160, sat: 250, glow: 'purple', glowSize: 10 })) },
        target: { shake: shake(0.1, 1.0, 14), flash: flash(0.1, 1.1, 'brightness(80%) sepia(60%) hue-rotate(230deg) saturate(250%)') }
    }),
    // Arcane Nova: the caster draws everything in with sparks circling, then a ring of arcane force bursts outward over every enemy.
    "arcane_nova": anim(2.4, {
        seconds: true,
        hit: 0.9,
        audio: [sfx(0.05, 'arcaneNovaSfx', { volume: 1.0 })],
        background: background(0, 2.4, 'current', 'brightness(50%) saturate(150%) hue-rotate(260deg)'),
        actor: wobble(0, 0.9, 6, { flash: flash(0, 1.2, tint('purple', { bright: 220, sat: 300, glow: 'magenta', glowSize: 14 })) }),
        vfx: [
            orbit(0.05, { at: 'source', life: 0.8, turns: 1.5, radius: 80, squash: 0.55, phase: 0, scale: 0.5, color: '#e04fd8', offsetY: -30 }),
            orbit(0.05, { at: 'source', life: 0.8, turns: 1.5, radius: 80, squash: 0.55, phase: 3.1416, scale: 0.5, color: '#9a5cff', offsetY: -30 }),
            spawn('hit', 'arcaneNovaAnimation', { life: 0.9, frames: 8, scale: 3.6, move: 'expand_and_fade' }),
            burst('hit', { count: 30, color: '#f0d0ff', scale: 0.8, minSpeed: 200, maxSpeed: 480, minLife: 0.3, maxLife: 0.6 })
        ],
        target: { shake: shake('hit', 'hit+1.0', 45), flash: flash('hit', 'hit+1.1', tint('purple', { bright: 300, sat: 300, glow: 'magenta', glowSize: 18 })) }
    }),
    // Radiance: the caster blazes gold, the light goes white, and a turning sun flares over every enemy, motes of light raining off it.
    "radiance": anim(2.2, {
        seconds: true,
        hit: 0.6,
        audio: [sfx(0.05, 'radianceSfx', { volume: 1.0 })],
        background: background(0, 2.2, 'current', 'brightness(160%) sepia(40%) saturate(120%)'),
        actor: { flash: flash(0, 1.0, 'brightness(220%) sepia(100%) hue-rotate(10deg) saturate(300%) drop-shadow(0 0 14px #ffd84a)') },
        vfx: [
            spawn(0.4, 'radianceAnimation', { life: 1.4, frames: 8, scale: 2.6, move: 'expand_and_fade', spin: 1, offsetY: -20, blend: 'normal' }),
            ...repeat(0.6, 6, 0.15, t => burst(t, { count: 4, color: '#fff3b8', scale: 0.6, minSpeed: 30, maxSpeed: 90, gravity: 120, area: [160, 40], offsetY: -60, envelope: true }))
        ],
        target: { shake: shake('hit', 'hit+0.9', 26), flash: flash('hit', 'hit+1.3', 'brightness(300%) sepia(100%) hue-rotate(10deg) saturate(400%) drop-shadow(0 0 16px #ffd84a)') }
    }),
    // Soul Harvest: the light goes sickly, wailing souls are torn up out of every enemy, and the caster glows with what they take.
    "soul_harvest": anim(2.6, {
        seconds: true,
        audio: [sfx(0.05, 'soulHarvestSfx', { volume: 1.0 })],
        background: background(0, 2.6, 'current', 'brightness(45%) saturate(60%) hue-rotate(100deg)'),
        vfx: [
            spawn(0.2, 'soulHarvestAnimation', { life: 1.7, frames: 8, scale: 2.6, move: 'rise_and_hold', blend: 'normal', offsetY: -10 }),
            ...repeat(1.4, 5, 0.15, t => burst(t, { at: 'source', count: 3, color: '#6fd6a0', scale: 0.6, minSpeed: 30, maxSpeed: 90, minLife: 0.4, maxLife: 0.7, gravity: -60 }))
        ],
        actor: { flash: flash(1.4, 2.4, 'brightness(150%) sepia(100%) hue-rotate(90deg) saturate(300%) drop-shadow(0 0 10px #6fd6a0)') },
        target: { shake: shake(0.3, 1.6, 26), flash: flash(0.3, 1.8, 'brightness(60%) sepia(100%) hue-rotate(90deg) saturate(300%)') }
    }),
    "arcane_dart": anim(1.5, {
        audio: [sfx(0.533, 'arcaneDartSfx')],
        actor: { flash: flash(0, 0.2, 'brightness(200%) hue-rotate(180deg) saturate(300%)') },
        vfx: [
            travel(0.2, 'arcaneDartAnimation', { life: 0.4, frames: 8, scale: 2 })
        ],
        target: { shake: shake(0.4, 0.6, 24), flash: flash(0.4, 0.533, 'brightness(300%) sepia(50%) hue-rotate(180deg)') }
    }),
    // Baton Pass: the caster steps back and the glow of their turn is sent sweeping off to the side.
    "baton_pass": anim(1.2, {
        seconds: true,
        audio: [sfx(0.05, 'rallySfx', { volume: 0.8, pitch: 1.4 })],
        actor: lunge(0, 0.25, -60, { flash: flash(0, 0.6, tint('gold', { glow: 'gold' })) }),
        vfx: [
            spawn(0.05, 'rallyAnimation', { frames: 8, at: 'source', life: 0.55, scale: 1.3, move: 'float_up_and_pop', filter: tint('gold', { bright: 130, sat: 200 }) }),
            ...repeat(0.1, 5, 0.06, t => burst(t, { at: 'source', count: 4, color: '#ffd24a', shape: 'streak', length: 80, scale: 0.7, rotation: 1.571, angle: 180, cone: 10, minSpeed: 420, maxSpeed: 640, minLife: 0.25, maxLife: 0.4, area: [20, 80], glow: false, envelope: true })),
            burst(0.1, { at: 'source', count: 10, color: '#ffd24a', scale: 0.9, minSpeed: 80, maxSpeed: 220, gravity: -120 })
        ]
    }),
    // Bear Form: dust billows up around the caster, who grows and roars; claw marks flash across the cloud.
    "bear_form": anim(2.2, {
        seconds: true,
        audio: [
            sfx(0.1, 'bearCry', { volume: 0.9 }),   // the Bear's own roar (it was a wolf's howl slowed down)
            sfx(0.6, 'crunchSfx', { volume: 1, pitch: 0.5 })
        ],
        actor: wobble(0.1, 1.0, 16, { flash: flash(0, 1.6, 'brightness(70%) sepia(100%) hue-rotate(10deg) saturate(300%)') }),
        vfx: [
            spawn(0.15, 'smokeAnimation', { frames: 8, life: 0.9, scale: 2.8, blend: 'normal' }),
            spawn(0.6, 'smokeAnimation', { frames: 8, life: 0.9, scale: 3.4, blend: 'normal' }),
            spawn(0.8, 'clawAnimation', { frames: 8, life: 0.4, scale: 2, move: 'swipe_diagonal', blend: 'normal' }),
            ...repeat(0.2, 5, 0.12, t => burst(t, { count: 5, color: '#9a6a3a', scale: 0.8, minSpeed: 90, maxSpeed: 260, gravity: 260, blend: 'source-over', offsetY: 30 })),
            burst(0.65, { count: 14, color: '#c8a070', shape: 'streak', length: 80, scale: 0.8, spinJitter: 0.01, minSpeed: 420, maxSpeed: 680, minLife: 0.25, maxLife: 0.4, glow: false, envelope: true, offsetY: -30 })
        ]
    }),
    "bite": anim(1.5, {
        audio: [sfx(0.133, 'crunchSfx', { volume: 1 })],
        actor: lunge(0, 0.2, 96),
        vfx: [
            spawn(0.133, 'biteAnimation', { frames: 8, life: 0.4, move: 'shrink_and_fade', scale: 3, blend: 'multiply' })
        ],
        target: { shake: shake(0.133, 0.333, 29), flash: flash(0.133, 0.267, 'brightness(200%) sepia(100%) hue-rotate(300deg) saturate(300%)') }
    }),
    // Status effect animation.
    "bleed": anim(1.5, {
        audio: [sfx(0.1, 'slashSfx', { volume: 0.6, pitch: 0.7 }), sfx(0.12, 'bleedSfx', { volume: 0.8 })],
        vfx: [
            spawn(0.15, 'bleedAnimation', { frames: 8, life: 0.5, move: 'static', scale: 0.8 })
        ],
        target: { shake: shake(0.1, 0.3, 10), flash: flash(0.1, 0.6, 'brightness(120%) sepia(100%) hue-rotate(330deg) saturate(400%)') }
    }),
    "bolster": anim(1.2, {
        audio: [sfx(0.05, 'strikeSfx', { volume: 1 })],
        actor: { flash: flash(0, 0.2, 'brightness(180%) saturate(150%)') },
        vfx: [
            spawn(0.05, 'bolsterAnimation', { frames: 8, life: 0.5, move: 'expand_and_fade', scale: 2.2 })
        ],
        target: { shake: shake(0.05, 0.2, 15), flash: flash(0.05, 1, 'brightness(130%) sepia(100%) hue-rotate(190deg) saturate(300%)') }
    }),
    // Guard Break: a heavy blunt blow; the guard bursts into shards around the target, with a crunch under the thud.
    "guard_break": anim(1.5, {
        audio: [sfx(0.2, 'strikeSfx', { volume: 1, pitch: 0.8 }), sfx(0.24, 'crunchSfx', { volume: 0.9 })],
        actor: lunge(0, 0.2, 120),
        vfx: [
            spawn(0.2, 'impactAnimation', { frames: 8, life: 0.3, move: 'expand_and_fade', scale: 1.8 }),
            spawn(0.22, 'guardBreakAnimation', { frames: 8, life: 0.5, move: 'expand_and_fade', scale: 1.7, blend: 'source-over' }),
            burst(0.22, { count: 10, color: '#c9d2df', scale: 0.6, minSpeed: 140, maxSpeed: 320, gravity: 500, glow: false })
        ],
        target: { shake: shake(0.2, 0.6, 40), flash: flash(0.2, 0.4, 'brightness(230%)') }
    }),
    // Leaping Slash: the wielder springs up and comes down on the target; a tall falling crescent, sparks, and a heavy shake.
    "leaping_slash": anim(1.8, {
        seconds: true,
        hit: 0.55,
        audio: [sfx(0.05, 'wildSwingSfx', { volume: 0.8, pitch: 1.3 }), sfx('hit', 'cleaveSfx', { volume: 1, pitch: 0.85 }), sfx('hit+0.03', 'strikeSfx', { volume: 0.9, pitch: 0.7 })],
        actor: hop(0, 0.6, 150),
        vfx: [
            spawn(0.45, 'leapingSlashAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal', scale: 3, offsetY: -40 }),
            burst('hit', { count: 14, color: '#fff3d0', scale: 0.6, minSpeed: 120, maxSpeed: 320, gravity: 400 })
        ],
        target: { shake: shake('hit', 'hit+0.45', 52), flash: flash('hit', 'hit+0.3', 'brightness(260%)') }
    }),
    // Low Sweep: a flat crescent skims along the ground under the target, left to right, kicking up dust.
    "low_sweep": anim(1.4, {
        audio: [sfx(0.1, 'slashSfx', { volume: 1, pitch: 0.8 })],
        actor: lunge(0, 0.15, 110),
        vfx: [
            spawn(0.1, 'lowSweepAnimation', { frames: 8, life: 0.22, move: 'static', scale: 2.2, offsetX: -70, offsetY: 60, alpha: 0.4 }),
            spawn(0.13, 'lowSweepAnimation', { frames: 8, life: 0.22, move: 'static', scale: 2.2, offsetY: 60 }),
            spawn(0.16, 'lowSweepAnimation', { frames: 8, life: 0.22, move: 'static', scale: 2.2, offsetX: 70, offsetY: 60, alpha: 0.4 }),
            burst(0.15, { count: 8, color: '#b59a76', scale: 0.7, offsetY: 80, angle: 270, cone: 60, minSpeed: 60, maxSpeed: 160, gravity: 300, glow: false })
        ],
        target: { shake: shake(0.13, 0.4, 22), flash: flash(0.13, 0.3, 'brightness(220%)') }
    }),
    // Leather armor's ability: a deep breath, a green glow rising off the user.
    "recuperate": anim(2.2, {
        seconds: true,
        audio: [sfx(0.1, 'rallySfx', { volume: 0.6, pitch: 0.8 })],
        actor: { flash: flash(0.1, 1.9, 'brightness(125%) sepia(50%) hue-rotate(60deg) saturate(200%)') },
        vfx: [
            // concentration lines: thin pale-green streaks falling straight down over the user, wave after wave, with a few finer white ones between
            ...repeat(0.1, 12, 0.11, t => burst(t, { at: 'source', count: 5, color: '#b4f08a', shape: 'streak', length: 95, scale: 1, angle: 90, cone: 3, minSpeed: 520, maxSpeed: 760, minLife: 0.45, maxLife: 0.7, area: [150, 10], offsetY: -190, glow: false, envelope: true })),
            ...repeat(0.15, 8, 0.16, t => burst(t, { at: 'source', count: 3, color: '#ffffff', shape: 'streak', length: 60, scale: 0.6, angle: 90, cone: 3, minSpeed: 600, maxSpeed: 820, minLife: 0.4, maxLife: 0.6, area: [150, 10], offsetY: -190, glow: false, envelope: true, alpha: 0.7 }))
        ]
    }),
    // Cloth armor's ability: a still moment, a blue light settling over the user.
    "draw_insight": anim(2.3, {
        seconds: true,
        audio: [
            sfx(0.1, 'purifySfx', { volume: 0.6, pitch: 0.9 }),
            sfx(1.55, 'arcaneDartSfx', { volume: 0.5, pitch: 1.4 })
        ],
        actor: { flash: flash(1.3, 2.0, 'brightness(150%) sepia(60%) hue-rotate(250deg) saturate(250%)') },
        vfx: [
            // three small arcane orbs (a third of a turn apart), each with a fainter copy just behind it, spiral in around the user and are drawn in
            ...[0, 2.094, 4.189].flatMap(phase => [
                orbit(0.1, { at: 'source', life: 1.5, turns: 1.75, radius: 120, squash: 0.5, phase, scale: 0.5, color: '#b07cff', offsetY: -30 }),
                orbit(0.1, { at: 'source', life: 1.5, turns: 1.75, radius: 120, squash: 0.5, phase: phase - 0.35, scale: 0.3, color: '#d8b8ff', alpha: 0.4, offsetY: -30 })
            ]),
            burst(1.55, { at: 'source', count: 12, color: '#d8b8ff', scale: 0.4, minSpeed: 30, maxSpeed: 110, minLife: 0.3, maxLife: 0.6, gravity: -40, offsetY: -30 })
        ]
    }),
    // The boulder lands at 0.6s.
    "boulder_throw": anim(1.8, {
        audio: [
            sfx(0, 'earthquake1Sfx', { volume: 0.8, pitch: 1.5 }),
            sfx(0.6, 'earthquake2Sfx', { volume: 1.2, pitch: 0.8 })
        ],
        actor: lunge(0, 0.2, 40),
        vfx: [
            travel(0.2, 'boulderThrowAnimation', { life: 0.4, frames: 8, scale: 3, blend: 'normal' }),
            spawn(0.6, 'impactAnimation', { frames: 8, life: 0.5, move: 'expand_and_fade', scale: 2.5, blend: 'multiply' })
        ],
        target: { shake: shake(0.6, 1.1, 40), flash: flash(0.6, 0.9, 'sepia(80%) brightness(80%) saturate(150%)') }
    }),
    // Status effect animation.
    "bound": anim(1.5, {
        audio: [sfx(0.1, 'strikeSfx', { volume: 0.7, pitch: 0.5 })],
        vfx: [
            spawn(0.15, 'boundAnimation', { frames: 8, life: 1, move: 'static', scale: 1.5, blend: 'multiply' })
        ],
        target: { shake: shake(0.1, 0.5, 4), flash: flash(0.1, 1.2, 'brightness(70%) sepia(60%) hue-rotate(80deg) saturate(120%)') }
    }),
    // Brew of Madness: the caster downs it, convulses, and ragged magenta spikes burst out of them.
    "brew_of_madness": anim(1.9, {
        seconds: true,
        audio: [
            sfx(0.1, 'crunchSfx', { volume: 0.7, pitch: 1.4 }),
            sfx(0.75, 'intimidateSfx', { volume: 0.9, pitch: 1.3 })
        ],
        actor: wobble(0.6, 1.5, 14, { flash: flash(0, 1.7, 'brightness(120%) sepia(100%) hue-rotate(280deg) saturate(500%)') }),
        vfx: [
            burst(0.2, { count: 6, color: '#e060a0', scale: 0.7, minSpeed: 60, maxSpeed: 140, gravity: 200, offsetY: -60 }),
            ...[0, 1.571, 3.1416, 4.712].map(phase => orbit(0.6, { life: 0.9, turns: 3, radius: 80, squash: 0.6, phase, scale: 0.4, color: '#ff4aa0', offsetY: -30 })),
            burst(0.7, { count: 10, color: '#7a1a50', shape: 'puff', scale: 1.4, grow: 2, minSpeed: 30, maxSpeed: 120, minLife: 0.6, maxLife: 0.9, blend: 'normal', glow: false, envelope: true, offsetY: -30 }),
            ...repeat(0.8, 3, 0.1, t => burst(t, { count: 7, color: '#ff4aa0', shape: 'streak', length: 90, scale: 0.8, spinJitter: 0.01, minSpeed: 380, maxSpeed: 620, minLife: 0.25, maxLife: 0.4, glow: false, envelope: true, offsetY: -30 }))
        ]
    }),
    // Status effect animation.
    "burn": anim(2, {
        audio: [sfx(0.1, 'fireballCastSfx', { volume: 0.5, pitch: 1.3 }), sfx(0.1, 'burnSfx', { volume: 0.8 })],
        vfx: [
            spawn(0.1, 'burnAnimation', { frames: 8, life: 0.6, move: 'float_up_and_pop', scale: 0.9 })
        ],
        target: { shake: shake(0.1, 0.6, 8), flash: flash(0.05, 0.8, 'brightness(180%) sepia(100%) hue-rotate(15deg) saturate(350%)') }
    }),
    // Take Flight: a rush of air and wing beats; the wings sweep up from the flier and rise away while feathers and gusts scatter round it,
    // and the flier itself hops up off the ground.
    "take_flight": anim(1.6, {
        seconds: true,
        audio: [sfx(0.02, 'takeFlightSfx', { volume: 1 })],
        actor: hop(0.05, 0.75, 70, { flash: flash(0.05, 0.6, 'brightness(130%) saturate(120%)') }),
        vfx: [
            spawn(0.05, 'takeFlightAnimation', { frames: 8, at: 'source', life: 0.9, move: 'float_up_and_pop', scale: 2.4, blend: 'normal' }),
            spawn(0.12, 'takeFlightAnimation', { frames: 8, at: 'source', life: 0.7, move: 'expand_and_fade', scale: 3.2, blend: 'screen', alpha: 0.45 }),
            ...repeat(0.05, 4, 0.12, t => burst(t, { at: 'source', count: 6, color: '#e8f2ff', shape: 'streak', length: 46, scale: 0.6, angle: 270, cone: 70, minSpeed: 260, maxSpeed: 460, minLife: 0.25, maxLife: 0.45, glow: false, envelope: true, offsetY: 40 })),
            burst(0.1, { at: 'source', count: 12, color: '#f4f7fb', shape: 'fleck', scale: 0.7, minSpeed: 80, maxSpeed: 220, minLife: 0.7, maxLife: 1.1, gravity: 90, spinJitter: 4, glow: false, offsetY: 20 })
        ]
    }),
    "claw": anim(1.2, {
        audio: [sfx(0.1, 'clawSfx', { volume: 1, pitch: 1.1 })],
        actor: lunge(0, 0.15, 100),
        vfx: [
            spawn(0.1, 'clawAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal', scale: 1.6, blend: 'normal' })
        ],
        target: { shake: shake(0.1, 0.3, 22), flash: flash(0.1, 0.3, 'brightness(150%) sepia(100%) hue-rotate(330deg) saturate(300%)') }
    }),
    // Pounce: the dog springs (a long lunge with a hop), lands on the target with a thud and a spray of dust.
    "pounce": anim(1.3, {
        seconds: true,
        hit: 0.3,
        audio: [sfx(0, 'pounceSfx', { volume: 1 })],
        actor: lunge(0, 0.35, 150, { flash: flash(0.05, 0.35, 'brightness(125%)') }),
        vfx: [
            spawn('hit', 'impactAnimation', { frames: 8, life: 0.35, move: 'expand_and_fade', scale: 2 }),
            burst('hit', { count: 14, color: '#b89a74', shape: 'puff', scale: 0.9, minSpeed: 60, maxSpeed: 180, gravity: 120, minLife: 0.3, maxLife: 0.6, glow: false }),
            ...repeat(0.02, 3, 0.05, t => burst(t, { at: 'source', count: 3, color: '#e8e0d0', shape: 'streak', length: 60, scale: 0.6, rotation: 1.571, angle: 180, cone: 10, minSpeed: 300, maxSpeed: 500, minLife: 0.15, maxLife: 0.25, glow: false }))
        ],
        target: { shake: shake('hit', 'hit+0.45', 40), flash: flash('hit', 'hit+0.25', 'brightness(220%)') }
    }),
    // Talon Strike: the attacker lunges; the talons drop onto the target out of the sky, a raking spray and a red flash where they bite.
    "talon_strike": anim(1.3, {
        seconds: true,
        hit: 0.32,
        audio: [sfx(0.02, 'talonStrikeSfx', { volume: 1 })],
        actor: lunge(0, 0.3, 110),
        vfx: [
            spawn(0.05, 'talonStrikeAnimation', { frames: 8, life: 0.32, move: 'diagonal_drop', drop: [-260, -300], scale: 2.6, blend: 'normal', fadeOut: false }),
            spawn(0.08, 'talonStrikeAnimation', { frames: 8, life: 0.3, move: 'diagonal_drop', drop: [-260, -300], scale: 2.6, blend: 'normal', alpha: 0.35 }),
            spawn(0.34, 'clawAnimation', { frames: 8, life: 0.28, move: 'swipe_diagonal', scale: 1.8, blend: 'normal' }),
            burst(0.34, { count: 14, color: '#c8202a', scale: 0.7, minSpeed: 160, maxSpeed: 380, minLife: 0.3, maxLife: 0.6, gravity: 700, angle: 60, cone: 70, glow: false }),
            burst(0.34, { count: 8, color: '#ffb070', shape: 'streak', length: 60, scale: 0.7, minSpeed: 380, maxSpeed: 620, minLife: 0.18, maxLife: 0.3, angle: 45, cone: 40, envelope: true })
        ],
        target: { shake: shake(0.34, 0.7, 30), flash: flash(0.34, 0.6, 'brightness(170%) sepia(100%) hue-rotate(320deg) saturate(320%)') }
    }),
    "cleave": anim(1.5, {
        audio: [sfx(0.08, 'cleaveSfx', { volume: 1 })],
        actor: lunge(0, 0.15, 130),
        vfx: [
            spawn(0.1, 'cleaveAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal', scale: 2.6 })
        ],
        target: { shake: shake(0.1, 0.35, 32), flash: flash(0.1, 0.25, 'brightness(200%) sepia(30%)') }
    }),
    // Counter Stance: the caster plants their feet, a ring of orange force snaps out, and sparks spit off it.
    "counter_stance": anim(1, {
        seconds: true,
        audio: [sfx(0.1, 'strikeSfx', { volume: 0.9, pitch: 1.3 })],
        actor: lunge(0, 0.15, -24, { flash: flash(0, 0.6, tint('fire', { bright: 140, sat: 250, glow: 'orange', glowSize: 8 })) }),
        vfx: [
            spawn(0.1, 'impactAnimation', { frames: 8, at: 'source', life: 0.35, scale: 1.1, move: 'static', filter: tint('fire') }),
            spawn(0.2, 'impactAnimation', { frames: 8, at: 'source', life: 0.4, scale: 1.8, move: 'expand_and_fade', filter: tint('fire') }),
            burst(0.2, { at: 'source', count: 12, color: '#ffb040', scale: 0.7, minSpeed: 160, maxSpeed: 360, minLife: 0.2, maxLife: 0.4 })
        ]
    }),
    // Fallback used when an ability has no animationId.
    "default_attack": anim(0.5, {
        audio: [sfx(0.2, 'strikeSfx')],
        target: { flash: flash(0.2, 0.6, 'brightness(200%)') }
    }),
    // Drain Life: the target is cut, its life rises as red motes, and they are drawn into the caster, who glows with it.
    "drain_life": anim(2.2, {
        seconds: true,
        hit: 0.2,
        audio: [
            sfx('hit-0.05', 'spiritReapSfx', { volume: 0.8, pitch: 0.8 }),
            sfx(1.1, 'purifySfx', { volume: 0.6, pitch: 0.7 })
        ],
        actor: { flash: flash(1.1, 2.0, tint('red', { bright: 150, sat: 350, glow: 'crimson' })) },
        vfx: [
            spawn('hit', 'bleedAnimation', { frames: 8, life: 0.8, scale: 1.6, move: 'float_up_and_pop' }),
            ...repeat(0.3, 7, 0.1, t => burst(t, { count: 3, color: '#c01838', scale: 0.7, area: [90, 40], offsetY: 20, angle: 270, cone: 25, minSpeed: 100, maxSpeed: 200, minLife: 0.6, maxLife: 0.9, gravity: -30, envelope: true })),
            // and the same motes gathering around the caster
            ...[0, 2.094, 4.189].map(phase => orbit(0.9, { at: 'source', life: 1.0, turns: 1.25, radius: 100, squash: 0.45, phase, scale: 0.45, color: '#e0405a', offsetY: -30 })),
            burst(1.8, { at: 'source', count: 12, color: '#ff8090', scale: 0.5, minSpeed: 40, maxSpeed: 130, gravity: -60, offsetY: -30 })
        ],
        target: {
            shake: shake('hit', 1.0, 14),
            flash: flash('hit', 1.2, 'brightness(60%) sepia(100%) hue-rotate(330deg) saturate(300%)')
        }
    }),
    // Earthquake: the ground splits under the target three times, and stones and dust are thrown up and rain back down while it trembles.
    "earthquake": anim(4, {
        seconds: true,
        audio: [
            sfx(0.25, 'earthquake1Sfx', { volume: 1 }),
            sfx(0.5, 'earthquake2Sfx', { volume: 1 }),
            sfx(0.8, 'earthquake3Sfx', { volume: 1 })
        ],
        vfx: [
            spawn(0.8, 'earthquakeAnimation', { frames: 8, life: 0.8, move: 'expand_and_fade', scale: 2, blend: 'source-over' }),
            spawn(1.6, 'earthquakeAnimation', { frames: 8, life: 0.8, move: 'expand_and_fade', scale: 2.5, blend: 'source-over' }),
            spawn(2.4, 'earthquakeAnimation', { frames: 8, life: 0.8, move: 'expand_and_fade', scale: 1.8, blend: 'source-over' }),
            ...repeat(0.8, 3, 0.8, t => burst(t, { count: 12, color: '#6b5a44', scale: 1.0, minSpeed: 160, maxSpeed: 420, minLife: 0.6, maxLife: 1.0, gravity: 800, angle: 270, cone: 70, blend: 'source-over', offsetY: 50 })),
            ...repeat(0.8, 14, 0.2, t => burst(t, { count: 4, color: '#a08a6a', shape: 'puff', scale: 0.9, grow: 1.5, minSpeed: 20, maxSpeed: 90, minLife: 0.6, maxLife: 1.0, gravity: -30, glow: false, area: [170, 30], offsetY: 60, blend: 'normal', envelope: true }))
        ],
        target: { shake: shake(0.25, 3.6, 72), flash: flash(0.8, 3.2, 'sepia(80%) brightness(60%) saturate(120%)') }
    }),
    // Engine animation: a combatant joins the fight (BattleCombatantRenderer keys off this id).
    "enter_battle": anim(1.5, {
        audio: [],
        actor: slideIn(0, 0.5, 240, { fadeIn: fade(0, 0.4), flash: flash(0.4, 0.7, 'brightness(200%)') })
    }),
    // Status effect animation.
    "evasive": anim(1.5, {
        audio: [sfx(0.1, 'smokeSfx', { volume: 1, pitch: 1.3 })],
        vfx: [
            spawn(0.1, 'smokeAnimation', { frames: 8, life: 0.6, move: 'float_up_and_pop', scale: 1.8 })
        ],
        target: { flash: flash(0.1, 0.8, 'brightness(150%) saturate(50%) blur(2px) drop-shadow(0 0 10px white)') }
    }),
    "eviscerate": anim(1.5, {
        audio: [
            sfx(0.1, 'slashSfx', { volume: 1 }),
            sfx(0.2, 'eviscerateSfx', { volume: 1 })
        ],
        actor: lunge(0, 0.15, 140),
        vfx: [
            spawn(0.1, 'eviscerateAnimation', { frames: 8, life: 0.35, move: 'swipe_diagonal', scale: 2.2 })
        ],
        target: { shake: shake(0.1, 0.5, 38), flash: flash(0.1, 0.6, 'brightness(160%) sepia(100%) hue-rotate(330deg) saturate(500%)') }
    }),
    "execute": anim(2, {
        audio: [sfx(0.15, 'eviscerateSfx', { volume: 1, pitch: 0.8 })],
        actor: lunge(0, 0.15, 150, { flash: flash(0, 0.2, 'brightness(50%) sepia(100%) hue-rotate(330deg) saturate(500%)') }),
        vfx: [
            spawn(0.15, 'eviscerateAnimation', { frames: 8, life: 0.5, move: 'expand_and_fade', scale: 1.5, blend: 'multiply' })
        ],
        target: { shake: shake(0.15, 0.7, 50), flash: flash(0.15, 0.8, 'brightness(120%) sepia(100%) hue-rotate(330deg) saturate(400%) invert(20%)') }
    }),
    // Engine animation: a combatant is knocked out.
    "faint": anim(2, {
        actor: wobble(0, 0.75, 19, { fade: fade(0.1, 0.9), flash: flash(0, 0.9, 'sepia(80%) brightness(200%) blur(4px)') }),
        // The body comes apart like fog and ash in the wind: soft grey clouds that billow up and spread as the wind takes them, and flakes of ash that
        // tumble away on the same wind, rising and wandering as they go. They keep drifting for a second or two after the body has gone.
        vfx: [
            // smoke: the body's grey breath, ragged wisps of pale smoke first and darker ones after
            ...repeat(0.04, 10, 0.09, (t, i) => burst(t, {
                count: 3, shape: 'puff', color: i % 2 ? '#7d828c' : '#a9acb4', scale: 0.8, scaleJitter: 0.5, grow: 0.55, area: [100, 120], offsetY: 6,
                minSpeed: 10, maxSpeed: 50, angle: 300, cone: 140, wind: [260, -40], windJitter: 0.55, windPull: 0.8, sway: 90, swayRate: 2.2,
                minLife: 1.2, maxLife: 2.1, alpha: 0.85, envelope: true, glow: false, blend: 'source-over'
            })),
            // ash: grey and black flakes, lifted and carried off
            ...repeat(0.08, 10, 0.08, (t, i) => burst(t, {
                count: 5, shape: 'fleck', color: ['#1f1e1d', '#3b3935', '#6f6a62'][i % 3], scale: 1.5, scaleJitter: 0.5, spinJitter: 7, area: [90, 110], offsetY: 4,
                minSpeed: 20, maxSpeed: 110, angle: 290, cone: 150, wind: [330, -60], windJitter: 0.5, windPull: 0.7, sway: 150, swayRate: 5, gravity: -26,
                minLife: 0.9, maxLife: 1.9, alpha: 1, envelope: true, glow: false, blend: 'source-over'
            }))
        ],
        target: { flash: flash(0, 0.9, 'sepia(80%) brightness(200%) blur(4px)') }
    }),
    // A boss with another phase in it (battle/bossPhases.js), struck down: it buckles and holds there. It does not come apart (that is "faint").
    "phase_fall": anim(1.7, {
        seconds: true,
        audio: [sfx(0.05, 'earthquake1Sfx', { volume: 0.7, pitch: 0.8 })],
        actor: wobble(0, 0.7, 14, { flash: flash(0, 0.25, 'brightness(260%)') }),
        vfx: [
            burst(0.05, { count: 14, color: '#8d8478', shape: 'puff', scale: 0.9, grow: 1.2, minSpeed: 30, maxSpeed: 130, minLife: 0.6, maxLife: 1.1, gravity: -20, glow: false, area: [170, 26], offsetY: 90, blend: 'normal', envelope: true })
        ]
    }),
    // ... then what is left in it gathers: the field darkens, embers come up out of the ground around it, and it starts to shake.
    "phase_gather": anim(2.0, {
        seconds: true,
        audio: [sfx(0, 'heartbeat', { volume: 1 }), sfx(1.0, 'heartbeat', { volume: 1, pitch: 1.2 }), sfx(0.9, 'earthquake2Sfx', { volume: 0.5, pitch: 0.7 })],
        background: background(0, 2.0, 'current', 'brightness(38%) saturate(70%)'),
        actor: wobble(0.5, 2.0, 9, { flash: flash(1.1, 2.0, 'brightness(135%) saturate(150%) drop-shadow(0 0 14px #ff4a2a)') }),
        vfx: [
            ...repeat(0.1, 16, 0.11, (t, i) => burst(t, { at: 'source', count: 3 + (i >> 2), color: i % 3 ? '#ff5a2e' : '#ffb25a', scale: 0.5, scaleJitter: 0.5, area: [330, 40], offsetY: 130, angle: 270, cone: 24, minSpeed: 90, maxSpeed: 260, minLife: 0.6, maxLife: 1.1, gravity: -60, envelope: true })),
            ...[0, 2.094, 4.189].map(phase => orbit(0.7, { at: 'source', life: 1.2, turns: 1.6, radius: 190, squash: 0.45, phase, scale: 0.6, color: '#ff6a3a', offsetY: 10 }))
        ]
    }),
    // ... and it gets up as something worse. (What it turns into is drawn from here on; a `transition` sheet plays over the first half.)
    "phase_rise": anim(2.6, {
        seconds: true,
        audio: [sfx(0, 'cinematicBoom', { volume: 0.9 }), sfx(0.3, 'earthquake3Sfx', { volume: 0.9 })],
        background: background(0, 2.2, 'current', 'brightness(50%) saturate(150%) sepia(35%) hue-rotate(-28deg)'),
        actor: wobble(1.15, 2.0, 12, { flash: flash(0, 0.3, 'brightness(300%) saturate(40%)') }),
        vfx: [
            burst(0, { at: 'source', count: 40, color: '#ff6a3a', shape: 'streak', length: 70, scale: 0.8, minSpeed: 320, maxSpeed: 820, minLife: 0.25, maxLife: 0.5 }),
            burst(0, { at: 'source', count: 26, color: '#8d8478', shape: 'puff', scale: 1.2, grow: 1.8, minSpeed: 120, maxSpeed: 380, minLife: 0.7, maxLife: 1.3, glow: false, area: [200, 30], offsetY: 110, blend: 'normal', envelope: true }),
            burst(1.15, { at: 'source', count: 34, color: '#ffb25a', scale: 0.7, minSpeed: 240, maxSpeed: 620, minLife: 0.3, maxLife: 0.7, offsetY: -60 }),
            ...repeat(0.3, 14, 0.14, t => burst(t, { at: 'source', count: 5, color: '#ff5a2e', scale: 0.5, scaleJitter: 0.5, area: [260, 60], offsetY: 110, angle: 270, cone: 30, minSpeed: 120, maxSpeed: 340, minLife: 0.6, maxLife: 1.1, gravity: -90, envelope: true }))
        ]
    }),
    "fire_punch": anim(1.5, {
        audio: [sfx(0.15, 'firePunchSfx', { volume: 1 })],
        actor: lunge(0, 0.2, 110, { flash: flash(0, 0.2, 'brightness(150%) sepia(100%) hue-rotate(15deg) saturate(400%)') }),
        vfx: [
            spawn(0.15, 'firePunchAnimation', { frames: 8, life: 0.4, move: 'expand_and_fade', scale: 2 })
        ],
        target: { shake: shake(0.15, 0.5, 35), flash: flash(0.15, 0.5, 'brightness(200%) sepia(100%) hue-rotate(15deg) saturate(400%)') }
    }),
    "fireball": anim(1.5, {
        audio: [sfx(0, 'fireballCastSfx', { volume: 1 }), sfx(0.4, 'fireballImpactSfx', { volume: 1 })],
        actor: { flash: flash(0, 0.2, 'brightness(250%) sepia(100%) hue-rotate(10deg)') },
        vfx: [
            travel(0.2, 'fireballAnimation', { life: 0.4, frames: 8, scale: 2 })
        ],
        target: { shake: shake(0.4, 0.6, 28), flash: flash(0.4, 0.6, 'brightness(250%) sepia(100%) hue-rotate(350deg) saturate(500%)') }
    }),
    // Stream of 21 sprites with staggered heights. The target reacts when the fastest one lands (0.5s).
    "flamethrower": anim(1.3, {
        audio: [sfx(0, 'fireballCastSfx', { volume: 1, pitch: 1.2 })],
        actor: { flash: flash(0, 0.6, 'brightness(150%) sepia(100%) hue-rotate(15deg) saturate(300%)') },
        vfx: [
            ...stream(0.1, 21, 0.02, 'flamethrowerAnimation', { frames: 8, variants: [
                { life: 0.5, offsetY: 0, scale: 1.5 },
                { life: 0.45, offsetY: -15, scale: 1.6 },
                { life: 0.55, offsetY: 12, scale: 1.4 },
                { life: 0.4, offsetY: -8, scale: 1.5 },
                { life: 0.6, offsetY: 20, scale: 1.7 },
                { life: 0.45, offsetY: -22, scale: 1.5 },
                { life: 0.5, offsetY: 5, scale: 1.6 },
                { life: 0.55, offsetY: -18, scale: 1.4 },
                { life: 0.4, offsetY: 15, scale: 1.5 },
                { life: 0.6, offsetY: -10, scale: 1.7 },
                { life: 0.45, offsetY: 25, scale: 1.5 },
                { life: 0.5, offsetY: -5, scale: 1.6 },
                { life: 0.55, offsetY: 18, scale: 1.4 },
                { life: 0.4, offsetY: -20, scale: 1.5 },
                { life: 0.6, offsetY: 10, scale: 1.7 },
                { life: 0.45, offsetY: -12, scale: 1.5 },
                { life: 0.5, offsetY: 22, scale: 1.6 },
                { life: 0.55, offsetY: -25, scale: 1.4 },
                { life: 0.4, offsetY: 8, scale: 1.5 },
                { life: 0.6, offsetY: -15, scale: 1.7 },
                { life: 0.5, offsetY: 15, scale: 1.5 }
            ] })
        ],
        target: { shake: shake(0.5, 1.1, 25), flash: flash(0.5, 1.1, 'brightness(200%) sepia(100%) hue-rotate(15deg) saturate(400%)') }
    }),
    // Engine animation, and the Retreat ability's animation (BattleCombatantRenderer keys off this id).
    "flee": anim(1.5, {
        audio: [sfx(0, 'retreatSfx', { volume: 1 })],
        actor: slideOut(0, 1.2, 360, { fade: fade(0.4, 1.2) }),
        target: { type: 'slide_out', start: 0, end: 1.2, distance: 360, fade: fade(0.4, 1.2) }
    }),
    "flurry": anim(1, {
        audio: [
            sfx(0.15, 'slashSfx', { volume: 1, pitch: 1 }),
            sfx(0.25, 'slashSfx', { volume: 1, pitch: 1.2 }),
            sfx(0.35, 'slashSfx', { volume: 1, pitch: 0.9 })
        ],
        actor: lunge(0, 0.15, 120),
        vfx: [
            spawn(0.15, 'slashAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal', scale: 1.8 }),
            spawn(0.25, 'slashAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal_alt', scale: 2 }),
            spawn(0.35, 'slashAnimation', { frames: 8, life: 0.3, move: 'swipe_diagonal', scale: 2.4 })
        ],
        target: { shake: shake(0.15, 0.55, 35), flash: flash(0.15, 0.45, 'brightness(200%) sepia(50%) hue-rotate(330deg) saturate(300%)') }
    }),
    "frigid_gale": anim(1.8, {
        audio: [sfx(0.1, 'iceBoltCastSfx', { volume: 1.2, pitch: 0.7 })],
        actor: { flash: flash(0, 0.4, 'brightness(180%) sepia(100%) hue-rotate(190deg) saturate(200%)') },
        vfx: [
            travel(0.2, 'frigidGaleAnimation', { life: 0.5, frames: 8, scale: 1.5 }),
            travel(0.4, 'frigidGaleAnimation', { life: 0.5, frames: 8, scale: 2 })
        ],
        target: { shake: shake(0.5, 1.2, 25), flash: flash(0.5, 1, 'brightness(200%) sepia(80%) hue-rotate(190deg) saturate(300%) drop-shadow(0 0 10px cyan)') }
    }),
    // Status effect animation.
    "frozen": anim(2, {
        audio: [sfx(0.05, 'frozenSfx', { volume: 0.8, pitch: 2 })],
        vfx: [
            spawn(0.1, 'frozenAnimation', { frames: 8, life: 1.5, move: 'static', scale: 1.8 })
        ],
        target: { shake: shake(0.05, 0.2, 10), flash: flash(0.05, 1.8, 'brightness(140%) sepia(100%) hue-rotate(190deg) saturate(250%)') }
    }),
    // Gravity: the air darkens, motes of dark violet are dragged down onto the target, and it is slammed into the ground.
    "gravity": anim(2.4, {
        seconds: true,
        audio: [
            sfx(0.1, 'spiteCastSfx', { volume: 1, pitch: 0.55 }),
            sfx(1.2, 'earthquake1Sfx', { volume: 1, pitch: 0.5 })
        ],
        background: background(0, 2.0, 'arcaneVortexBg', 'brightness(35%) sepia(100%) hue-rotate(250deg) saturate(300%)'),
        actor: { flash: flash(0.1, 1.0, 'brightness(130%) sepia(100%) hue-rotate(250deg) saturate(300%)') },
        vfx: [
            // dark motes fall onto the target from above, faster and faster, as if the air itself were pressing down
            ...repeat(0.3, 10, 0.09, t => burst(t, { count: 4, color: '#8a4ad8', shape: 'streak', length: 90, scale: 0.9, angle: 90, cone: 4, minSpeed: 500, maxSpeed: 800, minLife: 0.35, maxLife: 0.5, area: [130, 10], offsetY: -240, glow: false, envelope: true })),
            ...[0, 2.094, 4.189].map(phase => orbit(0.3, { life: 0.9, turns: 1.25, radius: 110, squash: 0.4, phase, scale: 0.5, color: '#5a2a8a', offsetY: -40 })),
            spawn(1.2, 'earthquakeAnimation', { frames: 8, life: 0.9, scale: 2.2, move: 'static', blend: 'multiply' }),
            burst(1.2, { count: 12, color: '#2a1050', shape: 'puff', scale: 1.6, grow: 2.5, minSpeed: 80, maxSpeed: 220, minLife: 0.6, maxLife: 0.9, blend: 'normal', glow: false, envelope: true, offsetY: 50 }),
            burst(1.2, { count: 18, color: '#5a2a8a', scale: 1.4, minSpeed: 60, maxSpeed: 220, gravity: 500, offsetY: 40 })
        ],
        target: {
            shake: shake(1.2, 2.0, 12),
            flash: flash(0.5, 2.0, 'brightness(45%) sepia(100%) hue-rotate(250deg) saturate(250%)')
        }
    }),
    // Healing Rain: a soft green-teal rain falls on every ally, and warm motes lift off them as they mend.
    "healing_rain": anim(2.6, {
        seconds: true,
        audio: [
            sfx(0.05, 'weatherRainShort', { volume: 0.6, pitch: 1.2 }),
            sfx(0.6, 'purifySfx', { volume: 0.8, pitch: 1.1 })
        ],
        actor: { flash: flash(0, 0.6, 'brightness(160%) sepia(60%) hue-rotate(160deg) saturate(200%)') },
        vfx: [
            ...repeat(0.2, 14, 0.12, t => burst(t, { count: 8, color: '#9affd0', shape: 'streak', length: 90, scale: 1.1, angle: 90, cone: 3, minSpeed: 640, maxSpeed: 880, minLife: 0.35, maxLife: 0.5, area: [160, 10], offsetY: -240, glow: false, envelope: true })),
            ...repeat(0.7, 7, 0.2, t => burst(t, { count: 3, color: '#7dff9a', scale: 0.5, area: [120, 30], offsetY: 40, angle: 270, cone: 20, minSpeed: 70, maxSpeed: 150, minLife: 0.7, maxLife: 1.0, gravity: -20, envelope: true })),
            burst(1.9, { count: 14, color: '#d8ffe8', scale: 0.5, minSpeed: 50, maxSpeed: 140, minLife: 0.3, maxLife: 0.6, gravity: -50, offsetY: -30 })
        ],
        target: { flash: flash(0.5, 2.2, 'brightness(145%) sepia(60%) hue-rotate(95deg) saturate(160%)') }
    }),
    "hide": anim(1.5, {
        audio: [sfx(0.1, 'smokeSfx', { volume: 1, pitch: 1.1 })],
        actor: wobble(0.1, 0.3, 5),
        vfx: [
            spawn(0.1, 'smokeAnimation', { frames: 8, life: 0.6, move: 'expand_and_fade', scale: 1.5, blend: 'normal' })
        ],
        target: { flash: flash(0.1, 1.5, 'brightness(40%) grayscale(50%) blur(1px) drop-shadow(0 0 8px #111)') }
    }),
    // Hit and run: a slash, then the caster slips back in a smear of dust.
    "hit_and_run": anim(1.3, {
        seconds: true,
        audio: [
            sfx(0.12, 'slashSfx', { volume: 1, pitch: 1.3 }),
            sfx(0.45, 'smokeSfx', { volume: 0.5, pitch: 1.5 })
        ],
        actor: [
            lunge(0, 0.15, 150),
            lunge(0.45, 1.0, -90, { flash: flash(0.45, 1.0, 'brightness(80%) blur(2px)') })
        ],
        vfx: [
            spawn(0.13, 'slashAnimation', { frames: 8, life: 0.2, scale: 1.4, move: 'swipe_diagonal_alt' }),
            burst(0.14, { count: 8, color: '#ffffff', scale: 0.6, minSpeed: 160, maxSpeed: 360, minLife: 0.2, maxLife: 0.4 }),
            // speed lines trailing the caster as it pulls away, and the dust it kicks up
            ...repeat(0.45, 4, 0.08, t => burst(t, { at: 'source', count: 3, color: '#e8e0cc', shape: 'streak', length: 70, scale: 0.6, rotation: 1.571, angle: 0, cone: 8, minSpeed: 380, maxSpeed: 560, minLife: 0.2, maxLife: 0.35, area: [20, 70], glow: false, envelope: true })),
            spawn(0.4, 'smokeAnimation', { frames: 8, at: 'source', life: 0.7, scale: 1.4, blend: 'normal' })
        ],
        target: { shake: shake(0.13, 0.4, 22), flash: flash(0.13, 0.3, 'brightness(220%)') }
    }),
    // Howl: the caster throws back their head and a red shockwave rolls out of them; the target is shaken by it.
    "howl": anim(2, {
        seconds: true,
        audio: [sfx(0.05, 'wolfCry', { volume: 1, pitch: 1 }), sfx(0.5, 'intimidateSfx', { volume: 0.5, pitch: 1.2 })],
        actor: wobble(0.05, 0.9, 10, { flash: flash(0, 0.9, 'brightness(150%) sepia(100%) hue-rotate(340deg) saturate(400%)') }),
        vfx: [
            // three rings of red dots rolling outwards, one after another
            ...repeat(0.3, 3, 0.22, t => burst(t, { at: 'source', count: 36, color: '#ff3030', scale: 1.1, minSpeed: 460, maxSpeed: 470, minLife: 0.55, maxLife: 0.6, drag: 1.5, offsetY: -40 })),
            ...repeat(0.3, 4, 0.1, t => burst(t, { at: 'source', count: 6, color: '#ff4a4a', shape: 'streak', length: 90, scale: 0.8, spinJitter: 0.01, minSpeed: 380, maxSpeed: 620, minLife: 0.25, maxLife: 0.4, glow: false, envelope: true, offsetY: -40 }))
        ],
        target: { shake: shake(0.7, 1.4, 12), flash: flash(0.7, 1.7, 'brightness(160%) sepia(100%) hue-rotate(340deg) saturate(400%) drop-shadow(0 0 12px red)') }
    }),
    // Was "ice_bolt". Renamed to match the ability that uses it.
    "ice_shard": anim(1.5, {
        hit: 0.6,
        audio: [
            sfx(0, 'iceBoltCastSfx', { volume: 1 }),
            sfx(1, 'iceBoltImpactSfx', { volume: 1 })
        ],
        actor: { flash: flash(0, 0.2, 'brightness(200%) sepia(100%) hue-rotate(190deg) saturate(300%)') },
        vfx: [
            travel(0.2, 'iceBoltAnimation', { life: 0.4, frames: 8, scale: 1 }),
            spawn('hit', 'frozenAnimation', { frames: 8, life: 0.5, scale: 1.2 }),
            burst('hit', { count: 10, color: '#bfeaff', scale: 0.9, minSpeed: 160, maxSpeed: 380, gravity: 400 })
        ],
        target: {
            shake: shake(0.4, 0.6, 28),
            flash: flash(0.4, 0.6, 'brightness(250%) sepia(100%) hue-rotate(190deg) saturate(500%)')
        }
    }),
    "inferno": anim(2.5, {
        audio: [
            sfx(0.1, 'fireballCastSfx', { volume: 1.5, pitch: 0.6 }),
            sfx(0.6, 'meteorShowerImpactSfx', { volume: 1.2 })
        ],
        background: background(0, 2, 'voidBackground', 'brightness(50%) sepia(100%) hue-rotate(350deg) saturate(500%)'),
        actor: { shake: { start: 0.6, end: 1.2, intensity: 20 }, flash: flash(0.5, 1.5, 'brightness(250%) sepia(100%) hue-rotate(350deg) saturate(500%) drop-shadow(0 0 15px red)') },
        // the burn's own flames (the burn status's sheet), roaring up over every target and swelling, with embers flung off them
        vfx: [
            spawn(0.4, 'burnAnimation', { frames: 8, life: 1.1, move: 'expand_and_fade', scale: 3.4 }),
            spawn(0.5, 'burnAnimation', { frames: 8, life: 0.9, move: 'float_up_and_pop', scale: 2.4, offsetX: -40, offsetY: 20 }),
            spawn(0.55, 'burnAnimation', { frames: 8, life: 0.9, move: 'float_up_and_pop', scale: 2.4, offsetX: 40, offsetY: 20 }),
            burst(0.6, { count: 24, color: '#ff8a2a', shape: 'fleck', scale: 0.9, minSpeed: 80, maxSpeed: 260, gravity: -140, minLife: 0.5, maxLife: 0.9, spinJitter: 8 })
        ],
        target: { shake: shake(0.6, 1.5, 45), flash: flash(0.6, 1.6, 'brightness(300%) sepia(100%) hue-rotate(350deg) saturate(600%) drop-shadow(0 0 15px red)') }
    }),
    // Mass Fear (the Infernus Sentinel): the statue's eyes kindle violet, a low rumble, and a wave of dread rolls over every enemy at once.
    "mass_fear": anim(2.4, {
        seconds: true,
        audio: [sfx(0.05, 'intimidateSfx', { volume: 1.1, pitch: 0.45 }), sfx(0.35, 'earthquake1Sfx', { volume: 0.5, pitch: 0.7 })],
        actor: { flash: flash(0, 1.4, tint('purple', { bright: 70, sat: 400, glow: 'purple' })) },
        vfx: [
            spawn(0.4, 'intimidateAnimation', { frames: 8, life: 0.9, move: 'expand_and_fade', scale: 2.4, blend: 'multiply' }),
            spawn(0.75, 'intimidateAnimation', { frames: 8, life: 0.7, move: 'expand_and_fade', scale: 1.6, blend: 'multiply', alpha: 0.6 }),
            ...repeat(0.4, 6, 0.15, t => burst(t, { count: 4, color: '#7a4fd0', shape: 'puff', scale: 0.8, grow: 1.4, minSpeed: 20, maxSpeed: 80, minLife: 0.6, maxLife: 0.9, gravity: -20, glow: false, area: [160, 40], offsetY: 40, blend: 'normal', envelope: true }))
        ],
        target: { shake: shake(0.4, 1.6, 18), flash: flash(0.4, 1.8, 'brightness(55%) sepia(80%) hue-rotate(250deg) saturate(220%)') }
    }),
    "intimidate": anim(2, {
        audio: [sfx(0.1, 'intimidateSfx', { volume: 1, pitch: 0.7 })],
        actor: lunge(0, 0.2, 40, { flash: flash(0, 0.5, 'brightness(50%) sepia(100%) hue-rotate(260deg) saturate(400%) drop-shadow(0 0 10px purple)') }),
        vfx: [
            spawn(0.3, 'intimidateAnimation', { frames: 8, life: 0.6, move: 'expand_and_fade', scale: 1.5, blend: 'multiply' })
        ],
        target: { shake: shake(0.3, 1.2, 15), flash: flash(0.3, 1.2, 'brightness(60%) sepia(80%) hue-rotate(260deg) saturate(200%)') }
    }),
    // Bear trap: iron jaws snap shut. Two bars of steel slam together from either side, with a flash and flying splinters.
    "item_bear_trap": anim(1.3, {
        seconds: true,
        audio: [
            sfx(0.1, 'strikeSfx', { volume: 0.9, pitch: 0.5 }),
            sfx(0.45, 'strikeSfx', { volume: 1, pitch: 0.4 })
        ],
        actor: wobble(0, 0.4, 6),
        vfx: [
            burst(0.15, { count: 4, color: '#aab0b8', shape: 'streak', length: 130, scale: 1.1, rotation: 1.571, angle: 20, cone: 4, minSpeed: 500, maxSpeed: 560, minLife: 0.22, maxLife: 0.26, offsetX: -110, offsetY: 40, glow: false, envelope: true }),
            burst(0.15, { count: 4, color: '#aab0b8', shape: 'streak', length: 130, scale: 1.1, rotation: 1.571, angle: 160, cone: 4, minSpeed: 500, maxSpeed: 560, minLife: 0.22, maxLife: 0.26, offsetX: 110, offsetY: 40, glow: false, envelope: true }),
            spawn(0.4, 'impactAnimation', { frames: 8, life: 0.3, scale: 1.2, filter: 'brightness(120%) sepia(60%)' }),
            burst(0.4, { count: 12, color: '#d9d2c3', scale: 0.8, minSpeed: 140, maxSpeed: 340, gravity: 500 })
        ]
    }),
    "item_poison_knife": anim(1.5, {
        hit: 0.32,
        audio: [
            sfx(0.05, 'quickStabSfx', { volume: 0.9, pitch: 1 }),
            sfx('hit+0.03', 'poisonSfx', { volume: 0.6, pitch: 1.1 })
        ],
        actor: lunge(0, 0.1, -14),
        vfx: [
            travel(0.1, 'thrustAnimation', { frames: 8, life: 0.22, scale: 1, blend: 'normal', move: 'arc', arc: -50, spin: 22, filter: tint('green', { bright: 130, sat: 200 }) }),
            spawn('hit', 'poisonAnimation', { frames: 8, life: 0.6, scale: 1.2, move: 'float_up_and_pop', blend: 'multiply' }),
            burst('hit', { count: 8, color: '#58c040', scale: 0.9, gravity: -90 })
        ],
        target: {
            shake: shake('hit', 'hit+0.18', 12),
            flash: flash('hit', 1.1, 'brightness(115%) saturate(180%) hue-rotate(100deg)')
        }
    }),
    // Smoke bomb: thrown with a hiss, bursting into a thick cloud that lingers over the target.
    "item_smoke_bomb": anim(1.8, {
        seconds: true,
        audio: [
            sfx(0.05, 'strikeSfx', { volume: 0.5, pitch: 1.6 }),
            sfx(0.4, 'smokeSfx', { volume: 1, pitch: 0.8 })
        ],
        actor: lunge(0, 0.15, -12),
        vfx: [
            travel(0.08, 'smokeAnimation', { frames: 8, life: 0.3, scale: 0.4, blend: 'normal', move: 'arc', arc: -90 }),
            spawn(0.4, 'smokeAnimation', { frames: 8, life: 1.1, scale: 2.8, blend: 'normal' }),
            spawn(0.55, 'smokeAnimation', { frames: 8, life: 1.1, scale: 2.2, move: 'float_up_and_pop', blend: 'normal' }),
            burst(0.4, { count: 10, color: '#b8b8b8', shape: 'puff', scale: 1.2, minSpeed: 60, maxSpeed: 200, minLife: 0.6, maxLife: 1.0, glow: false, envelope: true })
        ],
        target: { flash: flash(0.45, 1.7, 'brightness(55%) grayscale(50%) blur(1px)') }
    }),
    // A net thrown over the target: it flies out spinning, opens, and settles over it as crossed cords for a second.
    "item_throw_net": anim(1.6, {
        seconds: true,
        hit: 0.45,
        audio: [
            sfx(0.05, 'vineLashSfx', { volume: 0.8, pitch: 0.8 }),
            sfx('hit', 'strikeSfx', { volume: 0.8, pitch: 0.6 })
        ],
        actor: lunge(0, 0.2, -20),
        vfx: [
            travel(0.1, 'boundAnimation', { frames: 8, life: 0.35, scale: 0.9, blend: 'normal', move: 'arc', arc: -50, spin: 7 }),
            // the cords: two crossing sets of lines laid over the target, a few at a time, so it reads as a mesh
            ...repeat(0.45, 3, 0.05, t => burst(t, { count: 5, color: '#e8d098', shape: 'streak', length: 150, scale: 1.4, rotation: 0.785, angle: 0, cone: 0, minSpeed: 1, maxSpeed: 3, minLife: 1.0, maxLife: 1.1, area: [110, 110], offsetY: -30, glow: false, envelope: true })),
            ...repeat(0.45, 3, 0.05, t => burst(t, { count: 5, color: '#e8d098', shape: 'streak', length: 150, scale: 1.4, rotation: -0.785, angle: 0, cone: 0, minSpeed: 1, maxSpeed: 3, minLife: 1.0, maxLife: 1.1, area: [110, 110], offsetY: -30, glow: false, envelope: true })),
            burst('hit', { count: 10, color: '#d8c08a', scale: 0.6, minSpeed: 80, maxSpeed: 220, minLife: 0.3, maxLife: 0.5, gravity: 300 })
        ],
        target: {
            shake: shake('hit', 'hit+0.3', 14),
            flash: flash('hit', 'hit+1.0', 'brightness(80%) sepia(60%) saturate(120%)')
        }
    }),
    // Throw Dagger: the throwing knife (throwing_knife.png, drawn pointing right) flies straight at the target, buries itself in it, and
    // stays there for a moment, quivering, before it fades.
    "throw_dagger": anim(2.0, {
        seconds: true,
        hit: 0.4,
        audio: [
            sfx(0.06, 'thrustSfx', { volume: 0.8, pitch: 1.5 }),
            sfx('hit', 'quickStabSfx', { volume: 1, pitch: 0.95 })
        ],
        actor: lunge(0, 0.18, -14),
        vfx: [
            travel(0.12, 'throwingKnifeAnimation', { frames: 8, life: 0.28, hold: 1.3, scale: 0.5, blend: 'source-over', aim: true, fadeOut: false }),
            travel(0.15, 'throwingKnifeAnimation', { frames: 8, life: 0.28, scale: 0.5, blend: 'source-over', aim: true, fadeOut: false, alpha: 0.25 }),
            burst('hit', { count: 7, color: '#e8e8f0', scale: 0.3, minSpeed: 60, maxSpeed: 180, gravity: 320, minLife: 0.25, maxLife: 0.5, glow: false })
        ],
        target: { shake: shake('hit', 'hit+0.2', 14), flash: flash('hit', 'hit+0.12', 'brightness(190%)') }
    }),
    // Throw Poison Dagger: the same throw with the coated knife (poison_throwing_knife.png). It sticks, drips poison for a while, and the target is shaded sickly green.
    "throw_poison_dagger": anim(2.4, {
        seconds: true,
        hit: 0.4,
        audio: [
            sfx(0.06, 'thrustSfx', { volume: 0.8, pitch: 1.4 }),
            sfx('hit', 'quickStabSfx', { volume: 0.9, pitch: 1.0 }),
            sfx('hit+0.05', 'poisonSfx', { volume: 0.6, pitch: 1.1 })
        ],
        actor: lunge(0, 0.18, -14),
        vfx: [
            travel(0.12, 'poisonKnifeAnimation', { frames: 8, life: 0.28, hold: 1.7, scale: 0.5, blend: 'source-over', aim: true, fadeOut: false }),
            travel(0.15, 'poisonKnifeAnimation', { frames: 8, life: 0.28, scale: 0.5, blend: 'source-over', aim: true, fadeOut: false, alpha: 0.25 }),
            spawn('hit+0.05', 'poisonAnimation', { frames: 8, life: 0.8, scale: 0.5, move: 'expand_and_fade', blend: 'multiply' }),
            burst('hit', { count: 8, color: '#58c040', scale: 0.45, minSpeed: 60, maxSpeed: 200, gravity: 300 }),
            // drops of poison falling off the knife for as long as it hangs in the target
            ...repeat(0.5, 9, 0.17, t => burst(t, { count: 2, color: '#58c040', scale: 0.3, minSpeed: 5, maxSpeed: 40, gravity: 280, minLife: 0.35, maxLife: 0.6, glow: false, area: [16, 6] }))
        ],
        target: { shake: shake('hit', 'hit+0.2', 12), flash: flash('hit', 'hit+1.6', 'brightness(115%) saturate(180%) hue-rotate(100deg)') }
    }),
    "item_throwing_knife": anim(1, {
        hit: 0.22,
        audio: [
            sfx(0.03, 'thrustSfx', { volume: 0.8, pitch: 1.5 }),
            sfx('hit', 'quickStabSfx', { volume: 1, pitch: 1.2 })
        ],
        actor: lunge(0, 0.08, -14),
        vfx: [
            travel(0.08, 'thrustAnimation', { frames: 8, life: 0.14, scale: 0.9, blend: 'normal', move: 'arc', arc: -25, spin: 28 }),
            spawn('hit', 'slashAnimation', { frames: 8, life: 0.15, scale: 1, move: 'swipe_diagonal' })
        ],
        target: { shake: shake('hit', 'hit+0.13', 14), flash: flash('hit', 'hit+0.08', 'brightness(200%)') }
    }),
    // The arrow sprites are drawn pointing right, and turn to fly along their path.
    // Arrows (loose_arrow, which Triple Shot also uses, quick_draw, poisoned_arrow) are loosed fast - a fifth of a second in the air - and then STAY in
    // the target for about a second (travel `hold`), quivering, before they fade, so the hit can actually be seen. The arrow in flight is the only arrow
    // drawn: no second arrow picture is laid over the target on impact. The turn waits for the whole animation.
    "loose_arrow": anim(1.5, {
        seconds: true,
        hit: 0.28,
        audio: [
            sfx(0.09, 'bowReleaseSfx', { volume: 1 }),   // the twang peaks at once: as the arrow leaves (travel at 0.1)
            sfx('hit', 'arrowImpactSfx', { volume: 1 })
        ],
        actor: lunge(0, 0.2, -12),
        vfx: [
            travel(0.1, 'looseArrowAnimation', { frames: 8, life: 0.18, hold: 1.1, scale: 0.85, blend: 'source-over', aim: true, fadeOut: false }),
            burst('hit', { count: 6, color: '#c9b48a', scale: 0.4, minSpeed: 80, maxSpeed: 200, gravity: 300 })   // splinters and grit, no second arrow
        ],
        target: { shake: shake('hit', 'hit+0.3', 15), flash: flash('hit', 'hit+0.2', 'brightness(180%) sepia(30%)') }
    }),
    "magic_missile": anim(0.9, {
        hit: 0.4,
        audio: [sfx(0.05, 'arcaneDartSfx', { volume: 0.9, pitch: 1.4 })],
        actor: { flash: flash(0, 0.12, 'brightness(200%) hue-rotate(250deg) saturate(300%)') },
        vfx: [
            travel(0.1, 'arcaneDartAnimation', { life: 0.3, frames: 8, scale: 1.3, move: 'arc', arc: -70, filter: 'hue-rotate(60deg) brightness(130%)' }),
            spawn('hit', 'impactAnimation', { frames: 8, life: 0.2, scale: 1.1, filter: tint('pink') }),
            burst('hit', { count: 6, color: '#ff8de0', scale: 0.8, minSpeed: 140, maxSpeed: 300 })
        ],
        target: {
            shake: shake('hit', 'hit+0.15', 16),
            flash: flash('hit', 'hit+0.1', 'brightness(250%) sepia(60%) hue-rotate(260deg) saturate(300%)')
        }
    }),
    // Generic lunge. No ability uses this any more; kept for enemies, items and traits that still reference it.
    "melee_lunge": anim(1.5, {
        audio: [
            sfx(0, 'slashSfx', { pitch: 1.1 }),
            sfx(0.133, 'slashSfx', { volume: 1 })
        ],
        actor: lunge(0, 0.2, 96),
        target: { shake: shake(0.133, 0.333, 29), flash: flash(0.133, 0.267, 'brightness(200%) sepia(100%) hue-rotate(300deg) saturate(300%)') }
    }),
    // The meteor lands at 0.8s; the impact, shake and flash are timed to it.
    "meteor_shower": anim(1.6, {
        audio: [
            sfx(0, 'earthquake1Sfx', { volume: 0.8, pitch: 0.5 }),
            sfx(0, 'fireballCastSfx', { volume: 1.2, pitch: 0.6 }),
            sfx(0.8, 'meteorShowerImpactSfx', { volume: 1.4, pitch: 0.7 })
        ],
        background: background(0, 1.5, 'voidBackground', 'brightness(30%) sepia(100%) hue-rotate(330deg) saturate(400%)'),
        actor: { flash: flash(0, 0.8, 'brightness(250%) sepia(100%) hue-rotate(350deg) saturate(500%) drop-shadow(0 0 10px orange)') },
        vfx: [
            spawn(0, 'meteorShowerAnimation', { life: 0.8, frames: 8, move: 'diagonal_drop', scale: 3.5, offsetX: 0, offsetY: 0, drop: [1400, 1400], fadeOut: false }),
            spawn(0.8, 'impactAnimation', { frames: 8, life: 0.6, move: 'expand_and_fade', scale: 3.5 })
        ],
        target: { shake: shake(0.8, 1.3, 55), flash: flash(0.8, 1.4, 'brightness(350%) sepia(100%) hue-rotate(350deg) saturate(600%) drop-shadow(0 0 20px red)') }
    }),
    "minor_channel": restoring({ big: false, hex: '#6ab4ff', pale: '#d0e8ff', hue: 195, sound: 'arcaneDartSfx', pitch: 1.7 }),
    "minor_heal": restoring({ big: false, hex: '#7dff9a', pale: '#d8ffe8', hue: 95, sound: 'purifySfx', pitch: 1.3 }),
    "minor_recover": restoring({ big: false, hex: '#ffd24a', pale: '#fff2c0', hue: 40, sound: 'restSfx', pitch: 1.4 }),
    "moderate_channel": restoring({ big: true, hex: '#6ab4ff', pale: '#d0e8ff', hue: 195, sound: 'arcaneDartSfx', pitch: 1.3 }),
    "moderate_heal": restoring({ big: true, hex: '#7dff9a', pale: '#d8ffe8', hue: 95, sound: 'purifySfx', pitch: 1 }),
    "moderate_recover": restoring({ big: true, hex: '#ffd24a', pale: '#fff2c0', hue: 40, sound: 'restSfx', pitch: 1 }),
    // Osmose: insight drawn out of the target as blue motes, which stream across and settle into the caster.
    "osmose": anim(2, {
        seconds: true,
        audio: [
            sfx(0.1, 'arcaneDartSfx', { volume: 0.7, pitch: 0.6 }),
            sfx(1.1, 'purifySfx', { volume: 0.5, pitch: 1.4 })
        ],
        actor: { flash: flash(1.1, 1.8, 'brightness(150%) sepia(100%) hue-rotate(200deg) saturate(300%)') },
        vfx: [
            ...[0, 2.094, 4.189].map(phase => orbit(0.1, { life: 0.9, turns: 1.5, radius: 90, squash: 0.5, phase, scale: 0.45, color: '#3a7ad8', offsetY: -30 })),
            ...repeat(0.3, 8, 0.1, t => burst(t, { count: 3, color: '#6ab4ff', scale: 0.6, area: [90, 40], offsetY: 10, angle: 180, cone: 60, minSpeed: 220, maxSpeed: 380, minLife: 0.4, maxLife: 0.7, envelope: true })),
            ...[0, 2.094, 4.189].map(phase => orbit(1.0, { at: 'source', life: 0.8, turns: 1.25, radius: 100, squash: 0.45, phase, scale: 0.45, color: '#6ab4ff', offsetY: -30 })),
            burst(1.7, { at: 'source', count: 12, color: '#d0e8ff', scale: 0.45, minSpeed: 40, maxSpeed: 120, gravity: -50, offsetY: -30 })
        ],
        target: {
            shake: shake(0.1, 1.0, 8),
            flash: flash(0.1, 1.1, 'brightness(70%) sepia(100%) hue-rotate(200deg) saturate(250%)')
        }
    }),
    "overload": anim(2, {
        audio: [sfx(0.1, 'shockSfx', { volume: 1.3, pitch: 0.8 })],
        background: background(0.1, 0.5, 'voidBackground', 'brightness(200%) sepia(50%) hue-rotate(60deg) invert(10%)'),
        actor: { flash: flash(0.1, 1, 'brightness(300%) drop-shadow(0 0 15px yellow)') },
        vfx: [
            spawn(0.2, 'overloadAnimation', { life: 0.8, frames: 8, move: 'expand_and_fade', scale: 3.5 }),
            spawn(0.4, 'overloadAnimation', { life: 0.6, frames: 8, move: 'static', scale: 2.5 })
        ],
        target: { shake: shake(0.2, 1.2, 50), flash: flash(0.2, 1, 'brightness(300%) sepia(100%) hue-rotate(50deg) saturate(500%) drop-shadow(0 0 15px yellow)') }
    }),
    // Status effect animation.
    "paralyzed": anim(1.5, {
        audio: [
            sfx(0.1, 'paralyzedSfx', { volume: 0.6, pitch: 1.8 }),
            sfx(0.5, 'paralyzedSfx', { volume: 0.4, pitch: 1.9 })
        ],
        vfx: [
            burst(0.1, { count: 10, color: '#fff7a0', scale: 0.8, minSpeed: 120, maxSpeed: 340, minLife: 0.15, maxLife: 0.3 }),
            burst(0.5, { count: 6, color: '#c8f0ff', scale: 0.6, minSpeed: 80, maxSpeed: 240, minLife: 0.15, maxLife: 0.3 })
        ],
        target: { shake: shake(0.1, 0.8, 12), flash: flash(0.1, 0.8, 'brightness(250%) sepia(100%) hue-rotate(45deg) saturate(500%)') }
    }),
    // Status effect animation.
    "poison": anim(2, {
        audio: [sfx(0.1, 'poisonSfx', { volume: 0.6, pitch: 1.2 })],
        vfx: [
            spawn(0.05, 'poisonAnimation', { frames: 8, life: 0.4, move: 'float_up_and_pop', scale: 0.6, blend: 'source-over' }),
            spawn(0.1, 'poisonAnimation', { frames: 8, life: 0.4, move: 'float_up_and_pop', scale: 0.75, blend: 'source-over' }),
            spawn(0.15, 'poisonAnimation', { frames: 8, life: 0.4, move: 'float_up_and_pop', scale: 0.45, blend: 'source-over' })
        ],
        target: { flash: flash(0, 0.75, 'brightness(110%) saturate(160%) hue-rotate(100deg)') }
    }),
    // Cue times are a fraction of the duration (the renderer compares them with timer / duration); `seconds: true` lets an animation that is not
    // 1s long write them in real seconds instead (the arrow's flight is in real seconds).
    "poisoned_arrow": anim(2.5, {
        seconds: true,
        hit: 0.3,
        audio: [
            sfx(0.09, 'bowReleaseSfx', { volume: 1, pitch: 0.9 }),
            sfx('hit', 'arrowImpactSfx', { volume: 0.9 }),
            sfx('hit+0.05', 'poisonSplashSfx', { volume: 1 })
        ],
        actor: lunge(0, 0.2, -14),
        vfx: [
            travel(0.1, 'poisonedArrowAnimation', { frames: 8, life: 0.2, hold: 1.8, scale: 0.85, blend: 'source-over', aim: true, fadeOut: false }),
            spawn('hit+0.1', 'poisonAnimation', { frames: 8, life: 1.2, move: 'expand_and_fade', scale: 1.0, blend: 'multiply' }),
            burst('hit', { count: 7, color: '#7ddc3a', scale: 0.7, minSpeed: 100, maxSpeed: 240, gravity: 300 })
        ],
        target: { shake: shake('hit', 'hit+0.4', 20), flash: flash('hit', 'hit+1.4', 'brightness(120%) saturate(200%) hue-rotate(100deg)') }
    }),
    "punch": anim(1, {
        audio: [sfx(0.1, 'punchSfx', { volume: 1 })],
        actor: lunge(0, 0.15, 80),
        vfx: [
            spawn(0.1, 'punchAnimation', { frames: 8, life: 0.25, move: 'expand_and_fade', scale: 1.3 })
        ],
        target: { shake: shake(0.1, 0.25, 18), flash: flash(0.1, 0.2, 'brightness(180%)') }
    }),
    // Purify: a cool light falls over the target, washing a few motes of white upward as it clears.
    // Bless (and the Blessed status): purify's shape in gold, a warm light settling down onto the target.
    "bless": anim(2, {
        seconds: true,
        audio: [sfx(0.05, 'lightShimmerSfx', { volume: 0.9, pitch: 1.0 }), sfx(0.35, 'lightBellSfx', { volume: 0.7, pitch: 1.1 })],   // the holy sounds
        actor: { flash: flash(0, 0.6, 'brightness(170%) sepia(80%) hue-rotate(5deg) saturate(220%)') },
        vfx: [
            spawn(0.35, 'purifyAnimation', { frames: 8, life: 1.3, move: 'float_up_and_pop', scale: 1.6 }),
            ...repeat(0.3, 10, 0.1, t => burst(t, { count: 3, color: '#ffe9a8', scale: 0.5, area: [110, 20], offsetY: -90, angle: 90, cone: 18, minSpeed: 60, maxSpeed: 130, minLife: 0.7, maxLife: 1.0, envelope: true })),
            burst(1.1, { count: 16, color: '#fff6d6', scale: 0.5, minSpeed: 40, maxSpeed: 130, minLife: 0.3, maxLife: 0.6, gravity: -40, offsetY: -20 })
        ],
        target: { flash: flash(0.35, 2.0, 'brightness(190%) sepia(70%) hue-rotate(5deg) saturate(180%) drop-shadow(0 0 10px #ffd86b)') }
    }),
    "purify": anim(2, {
        seconds: true,
        audio: [sfx(0.1, 'healSfx', { volume: 1, pitch: 1.2 }), sfx(0.9, 'purifySfx', { volume: 0.6, pitch: 1.3 })],
        actor: { flash: flash(0, 0.6, 'brightness(180%) sepia(50%) hue-rotate(180deg) saturate(200%)') },
        vfx: [
            spawn(0.4, 'purifyAnimation', { frames: 8, life: 1.2, move: 'float_up_and_pop', scale: 1.5 }),
            ...repeat(0.5, 8, 0.1, t => burst(t, { count: 3, color: '#d8f4ff', scale: 0.5, area: [100, 30], offsetY: 40, angle: 270, cone: 20, minSpeed: 90, maxSpeed: 180, minLife: 0.6, maxLife: 0.9, envelope: true })),
            burst(1.0, { count: 14, color: '#ffffff', scale: 0.5, minSpeed: 40, maxSpeed: 140, minLife: 0.3, maxLife: 0.6, gravity: -50, offsetY: -30 })
        ],
        target: { flash: flash(0.4, 2.0, 'brightness(200%) sepia(30%) hue-rotate(180deg) saturate(150%) drop-shadow(0 0 10px white)') }
    }),
    // Rapid shot: a fast arrow (the ability's icon already carries its speed lines) trailed by two faint copies.
    "quick_draw": anim(1.4, (() => { const arrow = { frames: 8, life: 0.13, hold: 1.05, scale: 0.9, blend: 'source-over', aim: true, fadeOut: false }; return {
        seconds: true,
        hit: 0.23,
        audio: [
            sfx(0.09, 'bowReleaseSfx', { volume: 1, pitch: 1.2 }),
            sfx('hit', 'arrowImpactSfx', { volume: 0.9, pitch: 1.1 })
        ],
        actor: lunge(0, 0.1, -8),
        vfx: [
            travel(0.1, 'quickDrawAnimation', arrow),
            travel(0.12, 'quickDrawAnimation', { frames: 8, ...arrow, hold: undefined, alpha: 0.35 }),
            travel(0.14, 'quickDrawAnimation', { frames: 8, ...arrow, hold: undefined, alpha: 0.18 }),
            burst('hit', { count: 5, color: '#c9b48a', scale: 0.35, minSpeed: 80, maxSpeed: 200, gravity: 300 })
        ],
        target: { shake: shake('hit', 'hit+0.25', 12), flash: flash('hit', 'hit+0.2', 'brightness(150%)') }
    }; })()),
    // Not used by any ability (kept in case another file references it).
    "quick_shock": anim(1, {
        audio: [sfx(0.05, 'shockZapSfx', { volume: 1, pitch: 1.4 })],
        actor: { flash: flash(0, 0.15, 'brightness(180%) sepia(50%) hue-rotate(45deg) saturate(400%)') },
        vfx: [
            spawn(0.05, 'shockAnimation', { frames: 8, life: 0.25, move: 'static', scale: 1.4 })
        ],
        target: { shake: shake(0.05, 0.35, 18), flash: flash(0.05, 0.25, 'brightness(250%) sepia(100%) hue-rotate(45deg) saturate(500%)') }
    }),
    "quick_stab": anim(0.8, {
        audio: [sfx(0.05, 'quickStabSfx', { volume: 1, pitch: 1.3 })],
        actor: lunge(0, 0.1, 100),
        vfx: [
            spawn(0.05, 'quickStabAnimation', { frames: 8, life: 0.15, move: 'expand_and_fade', scale: 1 })
        ],
        target: { shake: shake(0.05, 0.2, 15), flash: flash(0.05, 0.15, 'brightness(200%)') }
    }),
    // Raise Skeleton: the ground darkens and cracks, green wisps rise, and a shower of bone breaks out of it.
    "raise_skeleton": anim(2.6, {
        seconds: true,
        audio: [
            sfx(0.1, 'spiritReapSfx', { volume: 0.8, pitch: 0.7 }),
            sfx(0.8, 'earthquake2Sfx', { volume: 0.9, pitch: 0.5 }),
            sfx(1.5, 'crunchSfx', { volume: 0.8, pitch: 0.6 })
        ],
        background: background(0.1, 2.2, 'arcaneVortexBg', 'brightness(40%) sepia(100%) hue-rotate(100deg) saturate(250%)'),
        actor: wobble(0.1, 1.2, 8, { flash: flash(0.1, 1.6, 'brightness(70%) sepia(100%) hue-rotate(250deg) saturate(300%)') }),
        vfx: [
            spawn(0.6, 'earthquakeAnimation', { frames: 8, life: 1.4, scale: 2.4, move: 'static', blend: 'multiply' }),
            ...repeat(0.7, 8, 0.12, t => burst(t, { count: 3, color: '#7dff9a', scale: 0.6, area: [140, 20], offsetY: 40, angle: 270, cone: 15, minSpeed: 90, maxSpeed: 200, minLife: 0.7, maxLife: 1.0, gravity: -20, envelope: true })),
            spawn(1.0, 'spiritReapAnimation', { frames: 8, life: 1.4, scale: 2.0, move: 'float_up_and_pop' }),
            burst(1.5, { count: 16, color: '#e8e2cc', scale: 1.2, minSpeed: 140, maxSpeed: 340, gravity: 700, blend: 'source-over', offsetY: 30 }),
            burst(1.5, { count: 10, color: '#7dff9a', scale: 0.7, minSpeed: 40, maxSpeed: 130, minLife: 0.6, maxLife: 1.0, gravity: -70, offsetY: -20 })
        ]
    }),
    "rally": anim(2, {
        audio: [sfx(0.1, 'rallySfx', { volume: 1, pitch: 1 })],
        actor: { flash: flash(0, 0.5, 'brightness(180%) sepia(80%) hue-rotate(35deg) saturate(300%)') },
        vfx: [
            spawn(0.5, 'rallyAnimation', { frames: 8, life: 0.6, move: 'expand_and_fade', scale: 1.5 })
        ],
        target: { flash: flash(0.3, 1.2, 'brightness(150%) sepia(80%) hue-rotate(35deg) saturate(300%) drop-shadow(0 0 10px gold)') }
    }),
    "reckless_charge": anim(1.5, {
        audio: [
            sfx(0, 'recklessChargeApproachSfx', { volume: 0.8, pitch: 1 }),
            sfx(0.2, 'recklessChargeImpactSfx', { volume: 0.8, pitch: 1 })
        ],
        actor: lunge(0, 0.2, 160, { flash: flash(0.25, 0.55, 'brightness(130%) sepia(100%) hue-rotate(330deg) saturate(400%)') }),
        vfx: [
            spawn(0.2, 'impactAnimation', { frames: 8, life: 0.4, move: 'expand_and_fade', scale: 2.5 })
        ],
        target: { shake: shake(0.2, 0.6, 48), flash: flash(0.2, 0.4, 'brightness(250%)') }
    }),
    // Rest: a slow breath. Warm motes drift up, a pale glow settles, and it all fades gently.
    "rest": anim(2.6, {
        seconds: true,
        audio: [sfx(0.1, 'restSfx', { volume: 1 })],
        vfx: [
            ...repeat(0.2, 10, 0.2, t => burst(t, { count: 2, color: '#ffe9a8', scale: 0.55, area: [100, 30], offsetY: 40, angle: 270, cone: 30, minSpeed: 40, maxSpeed: 90, minLife: 1.0, maxLife: 1.5, gravity: -10, envelope: true })),
            ...[0, 3.1416].map(phase => orbit(0.3, { life: 1.8, turns: 0.75, radius: 70, squash: 0.35, phase, scale: 0.4, color: '#fff2b0', offsetY: -40, alpha: 0.7 })),
            burst(1.9, { count: 10, color: '#fff7d6', scale: 0.45, minSpeed: 20, maxSpeed: 70, minLife: 0.5, maxLife: 0.9, gravity: -40, offsetY: -30 })
        ],
        target: { flash: flash(0.1, 2.4, 'brightness(120%) sepia(40%) saturate(120%)') }
    }),
    // Sapping Slam (the Infernus Sentinel): a stone fist comes down (dust and grit thrown up), then the target's insight is pulled out of them in blue motes
    // that stream back and gather around the statue.
    "sapping_slam": anim(2.4, {
        seconds: true,
        hit: 0.35,
        audio: [
            sfx('hit-0.05', 'earthquake2Sfx', { volume: 0.9, pitch: 1.2 }),
            sfx(0.9, 'spiritReapSfx', { volume: 0.6, pitch: 1.3 })
        ],
        actor: lunge(0.1, 0.5, 60, { flash: flash(1.2, 2.2, tint('blue', { bright: 140, sat: 300, glow: 'royalblue' })) }),
        vfx: [
            burst('hit', { count: 16, color: '#6b5a44', scale: 1.0, minSpeed: 160, maxSpeed: 380, minLife: 0.5, maxLife: 0.9, gravity: 800, angle: 270, cone: 70, blend: 'source-over', offsetY: 40 }),
            ...repeat(0.35, 4, 0.12, t => burst(t, { count: 3, color: '#a08a6a', shape: 'puff', scale: 0.9, grow: 1.5, minSpeed: 20, maxSpeed: 80, minLife: 0.5, maxLife: 0.9, gravity: -30, glow: false, area: [140, 30], offsetY: 50, blend: 'normal', envelope: true })),
            ...repeat(0.75, 6, 0.1, t => burst(t, { count: 3, color: '#4a7dff', scale: 0.6, area: [90, 50], offsetY: 0, angle: 270, cone: 25, minSpeed: 100, maxSpeed: 190, minLife: 0.6, maxLife: 0.9, gravity: -30, envelope: true })),
            ...[0, 2.094, 4.189].map(phase => orbit(1.2, { at: 'source', life: 1.0, turns: 1.25, radius: 95, squash: 0.45, phase, scale: 0.45, color: '#6a9bff', offsetY: -30 }))
        ],
        target: {
            shake: shake('hit', 1.0, 30),
            flash: flash('hit', 1.6, 'brightness(70%) sepia(70%) hue-rotate(190deg) saturate(250%)')
        }
    }),
    "shield_bash": anim(1.3, {
        audio: [sfx(0.15, 'strikeSfx', { volume: 1, pitch: 0.7 })],
        actor: lunge(0, 0.2, 110),
        vfx: [
            spawn(0.15, 'impactAnimation', { frames: 8, life: 0.3, move: 'expand_and_fade', scale: 2, blend: 'normal' })
        ],
        target: { shake: shake(0.15, 0.5, 40), flash: flash(0.15, 0.4, 'brightness(150%) sepia(30%) saturate(50%)') }
    }),
    // Stream of 20 sprites 5ms apart so the bolt reads as one continuous arc. The target reacts as the first one lands (0.32s).
    "shock": anim(2.5, {
        audio: [sfx(0.1, 'shockSfx', { volume: 1 })],
        actor: { flash: flash(0, 0.35, 'brightness(200%) drop-shadow(0 0 5px yellow) drop-shadow(0 0 10px cyan)') },
        vfx: [
            ...stream(0.15, 20, 0.005, 'shockAnimation', { life: 0.2, frames: 8, scale: 1.2, filter: 'brightness(200%) sepia(60%) hue-rotate(180deg) saturate(300%) drop-shadow(0 0 8px yellow)' })
        ],
        target: { shake: shake(0.32, 0.8, 45), flash: flash(0.32, 0.7, 'brightness(300%) drop-shadow(0 0 10px yellow) drop-shadow(0 0 15px cyan)') }
    }),
    "slash": anim(1.5, {
        audio: [sfx(0.067, 'slashSfx', { volume: 1 })],
        actor: lunge(0, 0.133, 120),
        vfx: [
            spawn(0.1, 'slashAnimation', { frames: 8, life: 0.2, move: 'swipe_diagonal', scale: 1.8 })
        ],
        target: { shake: shake(0.1, 0.233, 24), flash: flash(0.1, 0.167, 'brightness(250%)') }
    }),
    // Status effect animation.
    "sluggish": anim(1.5, {
        audio: [sfx(0.1, 'strikeSfx', { volume: 1, pitch: 0.7 })],
        vfx: [
            spawn(0.1, 'sluggishAnimation', { frames: 8, life: 0.6, move: 'shrink_and_fade', scale: 1.8, blend: 'multiply' })
        ],
        target: { shake: shake(0.1, 0.5, 10), flash: flash(0.1, 0.8, 'brightness(60%) grayscale(60%) drop-shadow(0 10px 5px black)') }
    }),
    // Solar Beam: light gathers into the caster from every side, then a golden beam is driven into the target and the whole thing flares.
    // Cleanse and Purify, the light's own: purify's picture with the holy sounds (the shimmer, then the bell). The healing items (bandage, antidote,
    // aloe) keep plain "purify".
    "holy_purify": anim(2, {
        seconds: true,
        audio: [sfx(0.05, 'lightShimmerSfx', { volume: 0.9, pitch: 1.1 }), sfx(0.4, 'lightBellSfx', { volume: 0.65, pitch: 1.25 })],
        actor: { flash: flash(0, 0.6, 'brightness(180%) sepia(50%) hue-rotate(180deg) saturate(200%)') },
        vfx: [
            spawn(0.4, 'purifyAnimation', { frames: 8, life: 1.2, move: 'float_up_and_pop', scale: 1.5 }),
            ...repeat(0.5, 8, 0.1, t => burst(t, { count: 3, color: '#d8f4ff', scale: 0.5, area: [100, 30], offsetY: 40, angle: 270, cone: 20, minSpeed: 90, maxSpeed: 180, minLife: 0.6, maxLife: 0.9, envelope: true })),
            burst(1.0, { count: 14, color: '#ffffff', scale: 0.5, minSpeed: 40, maxSpeed: 140, minLife: 0.3, maxLife: 0.6, gravity: -50, offsetY: -30 })
        ],
        target: { flash: flash(0.4, 2.0, 'brightness(200%) sepia(30%) hue-rotate(180deg) saturate(150%) drop-shadow(0 0 10px white)') }
    }),
    // Storm Front breaking (the charge plays Downwind): the storm looms over the one target, darkens the field, and the blast tears through
    "storm_front": anim(2.4, {
        seconds: true,
        audio: [sfx(0.05, 'stormFrontSfx', { volume: 1.0 })],
        background: background(0, 2.4, 'current', 'brightness(55%) saturate(35%) contrast(115%)'),
        actor: wobble(0, 0.8, 6, { flash: flash(0, 0.9, 'brightness(170%) saturate(20%)') }),
        vfx: [
            spawn(0.2, 'stormFrontAnimation', { life: 1.6, frames: 8, scale: 3.4, move: 'loom_over', blend: 'normal' }),
            ...repeat(1.3, 6, 0.12, t => burst(t, { count: 8, color: '#dfe8ee', shape: 'streak', length: 90, scale: 0.8, rotation: 1.571, angle: 0, cone: 30, minSpeed: 320, maxSpeed: 640, minLife: 0.25, maxLife: 0.45, glow: false, envelope: true }))
        ],
        target: { shake: shake(1.25, 2.1, 38), flash: flash(1.25, 2.0, 'brightness(190%) saturate(30%)') }
    }),
    // The dark hand: drawn solid ('normal'; a dark purple hand all but vanishes on the glowing 'screen' blend). It is a slow, long cast on purpose: the hand
    // starts small and faint and swells over the target for about four seconds ('loom_over'), stays there, and thins away at the end. The sound is played
    // slowed down (pitch 0.65, about 6 seconds) so it lasts as long as the hand does, and the target trembles only lightly until the hand has grown.
    // 4.6 s (it was 6.6): every cue is drawn in by the same proportion, and the sound (4 s long) plays a little faster so it ends with the reaper
    "spirit_reap": anim(4.6, {
        seconds: true,
        audio: [sfx(0, 'spiritReapSfx', { volume: 1, pitch: 0.9 })],
        actor: lunge(0, 0.15, 80, { flash: flash(3.9, 4.4, 'brightness(180%) saturate(200%) hue-rotate(120deg)') }),
        vfx: [
            spawn(0.2, 'spiritReapAnimation', { frames: 8, life: 4.2, move: 'loom_over', scale: 2.5, blend: 'normal' })
        ],
        target: { shake: shake(1.7, 4.0, 14), flash: flash(0.3, 4.2, 'brightness(130%) sepia(60%) hue-rotate(270deg) saturate(80%)') }
    }),
    "spite": anim(1.5, {
        audio: [
            sfx(0, 'spiteCastSfx', { volume: 1 }),
            sfx(0.133, 'strikeSfx', { volume: 1, pitch: 1.2 })
        ],
        actor: lunge(0, 0.2, 96, { flash: flash(0, 0.3, 'brightness(200%) sepia(100%) hue-rotate(35deg) saturate(300%)') }),
        vfx: [
            spawn(0.133, 'spiteAnimation', { frames: 8, life: 0.3, move: 'expand_and_fade', scale: 2.5 })
        ],
        target: { shake: shake(0.133, 0.333, 29), flash: flash(0.133, 0.4, 'brightness(300%) sepia(100%) hue-rotate(35deg) saturate(300%) drop-shadow(0 0 15px gold)') }
    }),
    "strike": anim(1.5, {
        audio: [sfx(0.133, 'strikeSfx', { volume: 1 })],
        actor: lunge(0, 0.2, 96),
        vfx: [
            spawn(0.133, 'strikeAnimation', { frames: 8, life: 0.3, move: 'expand_and_fade', scale: 1.44 })
        ],
        target: { shake: shake(0.133, 0.333, 29), flash: flash(0.133, 0.267, 'brightness(200%) sepia(100%) hue-rotate(300deg) saturate(300%)') }
    }),
    // Swapping places: a puff of smoke and a flicker.
    "switch_combatant": anim(0.8, {
        seconds: true,
        audio: [sfx(0.05, 'smokeSfx', { volume: 0.5, pitch: 1.6 })],
        actor: { flash: flash(0, 0.4, 'brightness(150%) blur(2px)') },
        vfx: [
            spawn(0.05, 'smokeAnimation', { frames: 8, at: 'source', life: 0.5, scale: 1 }),
            burst(0.05, { at: 'source', count: 8, color: '#ffffff', scale: 0.5, minSpeed: 60, maxSpeed: 180, minLife: 0.2, maxLife: 0.4, offsetY: -30 })
        ]
    }),
    // Uses the new "hop" actor motion (BattleAnimationModel).
    "thrust": anim(1.5, {
        audio: [sfx(0.133, 'thrustSfx', { volume: 1 })],
        actor: lunge(0, 0.2, 96),
        vfx: [
            spawn(0.133, 'thrustAnimation', { frames: 8, life: 0.2, move: 'shrink_and_fade', scale: 2 })
        ],
        target: { shake: shake(0.133, 0.333, 29), flash: flash(0.133, 0.267, 'brightness(200%) sepia(100%) hue-rotate(300deg) saturate(300%)') }
    }),
    // Trait trigger flash (onBattleStart / onDeath). Not an ability animation.
    "trait_activate": anim(1.2, {
        target: { shake: shake(0, 0.3, 10), flash: flash(0, 0.4, 'brightness(250%) saturate(150%)') }
    }),
    "uppercut": anim(1.4, {
        audio: [sfx(0.2, 'punchSfx', { volume: 1, pitch: 0.8 })],
        actor: lunge(0, 0.2, 90),
        vfx: [
            spawn(0.2, 'uppercutAnimation', { frames: 8, life: 0.4, move: 'float_up_and_pop', scale: 1.8 })
        ],
        target: { shake: shake(0.2, 0.6, 35), flash: flash(0.2, 0.4, 'brightness(250%) sepia(50%) hue-rotate(330deg)') }
    }),
    "vine_lash": anim(1.4, {
        audio: [sfx(0.1, 'vineLashSfx', { volume: 1 })],
        actor: lunge(0, 0.15, 60),
        vfx: [
            spawn(0.1, 'vineLashAnimation', { frames: 8, life: 0.35, move: 'swipe_diagonal', scale: 1.8, blend: 'normal' })
        ],
        target: { shake: shake(0.1, 0.4, 26), flash: flash(0.1, 0.35, 'brightness(130%) sepia(80%) hue-rotate(90deg) saturate(250%)') }
    }),
    // Status effect animation: the guard cracks and sinks (Vulnerable, after a Leaping Slash).
    "vulnerable": anim(1.4, {
        audio: [sfx(0.1, 'crunchSfx', { volume: 0.6, pitch: 1.3 })],
        vfx: [
            spawn(0.1, 'vulnerableAnimation', { frames: 8, life: 0.7, move: 'shrink_and_fade', scale: 1.6, blend: 'source-over' })
        ],
        target: { flash: flash(0.1, 0.8, 'brightness(80%) sepia(40%) hue-rotate(200deg) saturate(160%)') }
    }),
    // Stream of 20 sprites; the first reaches the target at 0.55s, which is when the target reacts.
    "water_blast": anim(2.5, {
        audio: [sfx(0.1, 'waterBlastSfx', { volume: 1 })],
        actor: { flash: flash(0, 0.35, 'brightness(200%) sepia(100%) hue-rotate(200deg) saturate(300%) drop-shadow(0 0 10px blue)') },
        vfx: [
            ...stream(0.15, 20, 0.005, 'waterBlastAnimation', { frames: 8, life: 0.4, scale: 1.2, filter: 'brightness(150%) sepia(100%) hue-rotate(200deg) saturate(300%)' })
        ],
        target: { shake: shake(0.55, 1, 35), flash: flash(0.55, 0.95, 'brightness(250%) sepia(100%) hue-rotate(200deg) saturate(400%) drop-shadow(0 0 10px cyan)') }
    }),
    "waterfall": anim(2, {
        audio: [sfx(0.1, 'waterBlastSfx', { volume: 1.2, pitch: 0.8 })],
        actor: { flash: flash(0, 0.3, 'brightness(150%) sepia(100%) hue-rotate(200deg) saturate(300%)') },
        vfx: [
            spawn(0.2, 'waterfallAnimation', { life: 0.6, frames: 8, move: 'shrink_and_fade', scale: 2.5, drop: [0, 400] })
        ],
        target: { shake: shake(0.5, 1, 30), flash: flash(0.5, 0.8, 'brightness(200%) sepia(100%) hue-rotate(200deg) saturate(300%) drop-shadow(0 0 10px blue)') }
    }),
    // Whirlwind Slash: the wielder spins (a ring of cuts around them), then a spinning ring tears through every enemy.
    "whirlwind_slash": anim(1.7, {
        audio: [sfx(0.08, 'cleaveSfx', { volume: 0.9, pitch: 1.1 }), sfx(0.32, 'slashSfx', { volume: 1, pitch: 1.2 })],
        actor: wobble(0, 0.35, 14),
        vfx: [
            spawn(0.05, 'whirlwindSlashAnimation', { frames: 8, at: 'source', life: 0.4, move: 'static', scale: 2.2, spin: 16 }),
            spawn(0.3, 'whirlwindSlashAnimation', { frames: 8, life: 0.35, move: 'expand_and_fade', scale: 1.8, spin: 14 })
        ],
        target: { shake: shake(0.3, 0.6, 28), flash: flash(0.3, 0.45, 'brightness(230%)') }
    }),
    "wild_swing": anim(1.3, {
        audio: [sfx(0.1, 'wildSwingSfx', { volume: 1, pitch: 0.8 })],
        actor: lunge(0, 0.25, 140, { flash: flash(0, 0.3, 'brightness(150%) sepia(50%) hue-rotate(15deg) saturate(200%)') }),
        vfx: [
            spawn(0.25, 'wildSwingAnimation', { frames: 8, life: 0.25, move: 'swipe_diagonal', scale: 3 })
        ],
        target: { shake: shake(0.25, 0.75, 45), flash: flash(0.25, 0.45, 'brightness(250%)') }
    })
};
