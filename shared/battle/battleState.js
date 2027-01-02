// shared/battle/battleState.js
//
// The battle's `state` object and the plain rules that act on it: who is active, the end-of-round recovery, writing the results back to the party,
// and the ledger of what happened (read by BattleRewardSystem for traits that are earned in a fight). No screen is needed for any of it.
import { gameState } from '../core/gameState.js';
import { CombatantModel } from './combatantModel.js';
import { PHASE } from './battleConstants.js';
import { nextPhaseOf } from './bossPhases.js';
import { StatusEffectFactory } from '../abilities/statusEffectFactory.js';

/* A fresh battle: the party and the enemies as combatants, the first `maxActive` of each on the field, the rest in reserve. */
export function createBattleState(enemies, context = {}) {
    const maxActive = context.maxActive || 3;
    // a shared multiplayer fight brings its own line-up (several players' characters); otherwise the party is this player's own
    const party = (context.partyEntities || gameState.party.members).map(member => new CombatantModel(member, 'party'));
    const preparedEnemies = enemies.map(enemy => new CombatantModel(enemy, 'enemy'));
    // `context.allies`: fighters who stand with the party for this one fight (Nikolai against the trappers). They fight on the party's side but
    // nobody picks for them (enemyAI.queueAllyActions does), they earn nothing, and the fight is lost when only they are left. They take the last
    // places on the field; the party's own members fill the rest, and the others wait in reserve as usual.
    const allies = (context.allies || []).map(a => {
        const c = new CombatantModel(a, 'party'); c.isAlly = true;
        // an ally stands and fights: Retreat (or any other way out of the fight) is not theirs to take
        if (Array.isArray(c.abilities)) for (let i = c.abilities.length - 1; i >= 0; i--) if (c.abilities[i] && typeof c.abilities[i].isFlee === 'function' && c.abilities[i].isFlee()) c.abilities.splice(i, 1);
        return c;
    });
    [...party, ...allies, ...preparedEnemies].forEach(c => stripNonBattleAbilities(c)); // overworld-only abilities (a torch...) never show up in a fight
    // `context.allySlots`: at most this many of the allies take the field (the Skirmish's side, a whole squad); the rest wait in reserve with the
    // party's own and step in as anyone falls. A party too small to fill its places leaves them to more of the allies.
    const allyCap = Number.isInteger(context.allySlots) ? Math.max(0, Math.min(allies.length, context.allySlots)) : allies.length;
    const ownSlots = Math.max(1, Math.min(party.length, maxActive - allyCap));
    const fieldAllies = allies.slice(0, Math.max(allyCap, Math.min(allies.length, maxActive - ownSlots)));

    return {
        active: true,
        isPausedForUI: false,
        phase: PHASE.INTRO,
        backgroundId: context.backgroundId,
        weather: context.weather || null,
        partyRoster: [...party, ...allies],
        enemyRoster: preparedEnemies,
        activeParty: [...party.slice(0, ownSlots), ...fieldAllies],
        activeEnemies: preparedEnemies.slice(0, maxActive),
        activePartyIndex: 0,
        selectedAction: null,
        turnQueue: [],
        battleLedger: [], // Added to track events for trait rewards
        menuIndex: 0,
        targetIndex: 0,
        selectedTargets: [],
        message: `Battle started!`,
        fled: false,
        // a boss fight (or a story fight that says so) cannot be run from: Retreat is greyed out and refused
        noEscape: !!context.noEscape || preparedEnemies.some(isBoss),
        showAbilityDetails: true
    };
}

/* A BOSS-tagged enemy (entityDefinitions.js) is a fight to the end. */
export function isBoss(combatant) {
    const tags = (combatant && (combatant.originalEntity?.tags || combatant.tags || combatant.state?.tags)) || [];
    return Array.isArray(tags) && tags.includes('BOSS');
}

/* The line shown when someone tries to retreat from a fight that has no escape. */
export function noEscapeMessage(state) {
    const boss = (state.enemyRoster || []).find(isBoss);
    return boss ? `There is no escaping ${boss.name}!` : 'There is no escape from this fight!';
}

/* Takes the abilities that only work outside a fight (context 'overworld', see AbilityModel.contextOf) out of a combatant's list, in place. */
export function stripNonBattleAbilities(combatant) {
    const list = combatant && combatant.abilities;
    if (!Array.isArray(list)) return;
    for (let i = list.length - 1; i >= 0; i--) {
        if (list[i] && typeof list[i].usableIn === 'function' && !list[i].usableIn('battle')) list.splice(i, 1);
    }
}

export function getActivePool(state, team) {
    return team === 'party' ? state.activeParty : state.activeEnemies;
}

/* A new round: the weather's status (weatherDefinitions.js appliedStatusId) is put back on anyone on the field who has lost it (cleansed, or its
   charges spent), so the weather holds for the whole fight. Returns how many got it back. */
export function reapplyWeather(state) {
    const w = state && state.weather;
    if (!w || !w.appliedStatusId || w.id === 'clear') return 0;
    let n = 0;
    for (const c of [...(state.activeParty || []), ...(state.activeEnemies || [])]) {
        if (!c || c.isDead() || (c.statusEffects || []).some(s => s.id === w.appliedStatusId)) continue;
        const status = StatusEffectFactory.createEffect(w.appliedStatusId, w.appliedStatusCharges, c);
        if (status) { c.applyStatusEffect(status); n++; }
    }
    return n;
}

/* A round has been fought: everyone on the field recovers a little stamina, insight and health. */
export function applyRoundEndRecovery(state) {
    const activeCombatants = [...state.activeParty, ...state.activeEnemies].filter(c => c && !c.isDead());
    activeCombatants.forEach(c => {
        const s = c.stats || {}; // c.stats recalculates every time it is read, so read it once
        // Recovery can be fractional now (it is a small share of the pool, and % status modifiers can touch it), so round it here
        const stamina = Math.round(s.staminaRecovery ?? 0);
        const insight = Math.round(s.insightRecovery ?? 0);
        const hp = Math.round(s.hpRecovery ?? 0);
        if (stamina) c.modifyResource('stamina', stamina);
        if (insight) c.modifyResource('insight', insight);
        if (hp > 0) c.modifyResource('hp', hp);
    });
}

/* The fight is over: what the party members are left with (health, resources, the effects that only last a fight) goes back onto the real
   party members. Returns true if somebody is still standing. */
export function commitBattleResults(state) {
    state.partyRoster.forEach(combatant => {
        if (combatant.isAlly) return;   // a fighter who only stood with the party for this fight: nothing of theirs is kept
        combatant.originalEntity.hp = combatant.hp;
        combatant.originalEntity.stamina = combatant.stamina;
        combatant.originalEntity.insight = combatant.insight;

        const effectsToRemove = combatant.originalEntity.statusEffects
            .filter(effect => !effect.persistAfterCombat)
            .map(effect => effect.id);

        if (state.weather && state.weather.appliedStatusId) {
            if (!effectsToRemove.includes(state.weather.appliedStatusId)) {
                effectsToRemove.push(state.weather.appliedStatusId);
            }
        }

        effectsToRemove.forEach(effectId => combatant.originalEntity.removeStatusEffect(effectId));
    });

    return state.partyRoster.some(p => !p.isAlly && !p.isDead());
}

/* The party's own fighters, without the allies who only joined for this fight (who neither win it alone nor share its rewards). */
export function ownParty(state) {
    return state.partyRoster.filter(c => !c.isAlly);
}

// --- THE LEDGER: events kept for the end-of-battle trait checks (BattleRewardSystem.processVictory) ---
export function registerBattleEvent(state, event) {
    if (state?.battleLedger) {
        state.battleLedger.push(event);
    }
}

export function registerStatusApplication(state, status, actor, target) {
    registerBattleEvent(state, { type: 'STATUS_APPLIED', status, actor, target });
}

export function registerAbilityUse(state, action, actor, target) {
    registerBattleEvent(state, { type: 'ABILITY_USED', action, actor, target });
}

export function registerDeath(state, killer, killed) {
    if (nextPhaseOf(killed)) return;   // it gets up again (bossPhases.js): nobody's kill yet
    registerBattleEvent(state, { type: 'DEATH', killer, killed });
}
