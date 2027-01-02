// shared/battle/bossPhases.js: a boss that does not stay down. Browser-free.
//
// An enemy's definition (entityDefinitions.js) may carry `phases`, one entry for every time it gets up again. Struck down with one left, it is not
// slain: no death, no kill, no ash on the wind. It stays where it is, plays the change out, and stands up as the next entry says. What is left of the
// blow that felled it is spent (no second hit lands on a boss that is changing), and the change takes its turn. Every field is optional:
//
//   { name, spritePortrait, frameSize, shadowFrame (the frame size its shadow lies under, if not its own), battlePortraitFramesFront, battlePortraitFramesBack, crySound, deathSound     what it looks and sounds like now
//     entityId        it becomes another creature altogether (its definition: stats, moves, tags, art), at the same level; the fields here go on top
//     attributes, baseStats        laid over its own, field by field ({ baseAttack: { arcane: 9 } } leaves the other attacks)
//     abilities       its moves from now on: a whole list, or { add: [...], remove: [...] }
//     traits          the same
//     restore         what it gets up with, as shares of its maximum: { hp: 1, stamina: 1, insight: 1 } (left out: that much; below what it still has: kept)
//     cleanse         false keeps what the party has put on it (else everything but the weather comes off)
//     statusEffects   what it gains: [{ id, duration, level }]
//     falls           the line as it goes down (default "{name} falls to one knee...")
//     says            what it says before it changes: a line, or several: [{ speaker, text }]. Recorded (tools/voice), it is heard; else it is read.
//     rises           the line as it gets up ("{name}", "{was}": what it was called)
//     sound           a sound at the change: { id, volume, pitch }
//     bgm             the music from here on
//     fallAnimation, gatherAnimation, riseAnimation     battle animations (battleAnimationDefinition.js; phase_fall, phase_gather, phase_rise)
//     transition      { sprite, frames, frameSize }: frames of it changing, one row, played through as it rises (BattleCombatantRenderer)
//     seconds }       how long the rise takes
//
// Everything the change does to it is in its own state (`state.phase` counts the changes), so a player let into a shared fight finds it as it stands.
import { EntityFactory } from '../characters/entityFactory.js';
import { AbilityFactory } from '../abilities/abilityFactory.js';
import { StatusEffectFactory } from '../abilities/statusEffectFactory.js';
import { TURN_TYPES } from './battleConstants.js';
import { events } from '../core/eventBus.js';

const stateOf = (c) => (c && c.originalEntity && c.originalEntity.state) || null;
const LOOKS = ['name', 'spritePortrait', 'frameSize', 'shadowFrame', 'battlePortraitFramesFront', 'battlePortraitFramesBack', 'crySound', 'deathSound'];
const LINE_SECONDS = (text) => Math.max(2.4, 1 + text.length * 0.055);   // (read at leisure; a recorded line holds it as long as it is said)

/** What this enemy gets up as if it is struck down now, or null: then it dies. */
export function nextPhaseOf(c) {
    const s = stateOf(c);
    if (!s || c.team !== 'enemy' || c.isFamiliar || !Array.isArray(s.phases)) return null;
    return s.phases[s.phase || 0] || null;
}

/** It will not get up again, whatever is left (the dev console's /kill). */
export function endPhases(c) {
    const s = stateOf(c);
    if (s && Array.isArray(s.phases)) s.phase = s.phases.length;
}

const fill = (text, c, was) => String(text).replace(/{name}/g, c.name).replace(/{was}/g, was || c.name);

/** Struck down with a phase left: the change goes to the front of the queue, in place of its death. */
export function queuePhaseChange(state, c) {
    const phase = nextPhaseOf(c);
    if (!phase || c._changingPhase) return;
    c._changingPhase = true;   // still standing on the field, at no health (BattleCombatantRenderer)
    delete c._charging;
    const onlyIt = (t) => (t.targets ? t.targets.every(x => x === c) : t.target === c);
    state.turnQueue = state.turnQueue.filter(t => t.actor !== c && t.swapInitiator !== c
        && !([TURN_TYPES.APPLY_ABILITY_EFFECTS, TURN_TYPES.PLAY_ANIMATION].includes(t.type) && onlyIt(t)));

    const says = (Array.isArray(phase.says) ? phase.says : phase.says ? [phase.says] : []).map(l => (typeof l === 'string' ? { text: l } : l));
    state.turnQueue.unshift(
        { type: TURN_TYPES.ANIMATION, actor: c, animationId: phase.fallAnimation || 'phase_fall', message: fill(phase.falls || '{name} falls to one knee...', c) },
        ...says.map(l => ({ type: TURN_TYPES.PHASE_LINE, actor: c, speaker: l.speaker || null, message: l.text, duration: LINE_SECONDS(l.text) })),
        { type: TURN_TYPES.ANIMATION, actor: c, animationId: phase.gatherAnimation || 'phase_gather' },
        { type: TURN_TYPES.PHASE_CHANGE, actor: c }
    );
}

const listOf = (had, want) => {
    if (!want) return had;
    if (Array.isArray(want)) return want.slice();
    return [...new Set([...had.filter(id => !(want.remove || []).includes(id)), ...(want.add || [])])];
};

/** The change itself. Returns the phase it is in now, with the lines to tell. */
export function applyPhase(state, c) {
    const phase = nextPhaseOf(c);
    if (!phase) { c._changingPhase = false; return null; }
    const was = c.name, before = c.originalEntity, old = before.state, had = { stamina: c.stamina, insight: c.insight };
    const weather = state.weather && state.weather.appliedStatusId;
    const keep = (before.statusEffects || []).filter(e => phase.cleanse === false || e.id === weather);

    let entity = before;
    if (phase.entityId) {
        const made = EntityFactory.create(phase.entityId, { level: before.level });
        if (made) {
            entity = made;
            Object.assign(entity.state, { phases: old.phases, firstForm: old.firstForm || c.templateId, bossShare: old.bossShare, id: old.id });
            if (old.bossShare) entity.state.baseStats.maxHpMultiplier = (entity.state.baseStats.maxHpMultiplier || 1) * old.bossShare;
            if (Number.isInteger(old.actAbilityCap)) entity.state.actAbilityCap = old.actAbilityCap;
            if (!entity.state.lootTableId) entity.state.lootTableId = old.lootTableId;
            entity.currencyReward ||= before.currencyReward;
            c.originalEntity = entity;
        }
    }
    const s = entity.state;
    s.phase = (old.phase || 0) + 1;
    for (const k of LOOKS) if (phase[k] !== undefined) s[k] = phase[k];
    if (phase.attributes) s.attributes = { ...s.attributes, ...phase.attributes };
    for (const [k, v] of Object.entries(phase.baseStats || {})) {
        if (k === 'maxHpMultiplier') s.baseStats[k] = v * (s.bossShare || 1);   // (a boss's share of its health for the players in the fight)
        else s.baseStats[k] = v && typeof v === 'object' ? { ...(s.baseStats[k] || {}), ...v } : v;
    }
    if (phase.traits) s.traits = listOf(s.traits || [], phase.traits);
    if (phase.abilities) {
        s.abilities = listOf((s.abilities || []).map(a => (typeof a === 'string' ? a : a.id)), phase.abilities);
        entity._learnedAbilities = [];
        entity.addAbilities(AbilityFactory.createAbilities(s.abilities), 'innate');
    }
    s.statusEffects = keep;
    c.refreshAbilities();

    const share = { hp: 1, stamina: 1, insight: 1, ...(phase.restore || {}) };
    entity.hp = Math.max(1, Math.round(entity.maxHp * share.hp));
    entity.stamina = Math.max(had.stamina, Math.round(entity.maxStamina * share.stamina));
    entity.insight = Math.max(had.insight, Math.round(entity.maxInsight * share.insight));
    c._changingPhase = false;
    c._deathHandled = false;

    for (const e of phase.statusEffects || []) {
        const effect = StatusEffectFactory.createEffect(e.id, e.duration ?? null, c, e.level);
        if (effect) c.applyStatusEffect(effect);
    }
    if (phase.bgm) events.emit('BATTLE_MUSIC', { id: phase.bgm });
    return { phase, message: fill(phase.rises || '{name} rises again!', c, was) };
}
