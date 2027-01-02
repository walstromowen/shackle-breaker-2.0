// shared/battle/battleQueue.js
//
// Builds turns for a battle's turn queue (`state.turnQueue`, played by the TurnManager). Every function takes the battle `state` first and only
// reads and writes it, so none of this needs a screen: the BattleController decides WHEN something happens, this file says WHAT gets queued.
import { onFallen } from './summons.js';
import { events } from '../core/eventBus.js';
import { AbilityFactory } from '../abilities/abilityFactory.js';
import { BattleRewardSystem } from './battleRewardSystem.js';
import { TURN_TYPES } from './battleConstants.js';
import { registerDeath } from './battleState.js';
import { nextPhaseOf, queuePhaseChange, endPhases } from './bossPhases.js';
import { StatusEffectFactory } from '../abilities/statusEffectFactory.js';

const ENTER_BATTLE = (actor) => ({
    type: TURN_TYPES.ANIMATION,
    actor,
    animationId: 'enter_battle',
    soundId: actor.crySound || null,
    duration: 1.0
});

/* The opening of a fight: everyone steps in, the weather announces itself, and "on battle start" traits fire. Returns true if anything was queued
   (the fight then opens with a round of its own, see BattleController.start). */
export function queueOpeningSequence(state) {
    let queued = false;

    state.activeEnemies.forEach(enemy => {
        if (enemy && !enemy.isDead()) {
            enemy.hasEnteredBattle = false;
            state.turnQueue.push(ENTER_BATTLE(enemy));
            queued = true;
        }
    });

    state.activeParty.forEach(ally => {
        if (ally && !ally.isDead()) {
            ally.hasEnteredBattle = false;
            state.turnQueue.push(ENTER_BATTLE(ally));
            queued = true;
        }
    });

    if (state.weather && state.weather.id !== 'clear') {
        const weatherMsg = state.weather.battleMessage || `A fierce ${state.weather.name} begins!`;
        state.turnQueue.push({ type: TURN_TYPES.MESSAGE_STATUS, message: weatherMsg });
        const activeCombatants = [...state.activeParty, ...state.activeEnemies].filter(c => c && !c.isDead());
        state.turnQueue.push({
            type: TURN_TYPES.WEATHER_INTRO,
            weather: state.weather,
            targets: activeCombatants
        });
        queued = true;
    }

    if (queuePreBattleTraits(state)) queued = true;
    return queued;
}

export function queuePreBattleTraits(state) {
    let traitsQueued = false;
    const activeCombatants = [...state.activeParty, ...state.activeEnemies].filter(c => c && !c.isDead());

    activeCombatants.sort((a, b) => (b.stats?.speed ?? 10) - (a.stats?.speed ?? 10));

    activeCombatants.forEach(combatant => {
        const rawTraits = combatant.traits;
        if (rawTraits && Array.isArray(rawTraits) && rawTraits.length > 0) {
            rawTraits.forEach(trait => {
                const startTrigger = trait?.triggers?.onBattleStart;
                if (startTrigger && startTrigger.ability) {
                    const abilityId = startTrigger.ability;
                    const [ability] = AbilityFactory.createAbilities([abilityId]);

                    if (ability && startTrigger.quiet) {
                        // a quiet trigger (traitDefinitions: quiet): no announcement of the trait and no line for each of its effects, only the ability's
                        // own message and its animation; the status icons tell the rest. A fight's opening is not held up by four lines of it.
                        state.turnQueue.push({
                            type: TURN_TYPES.EXECUTE_ACTION,
                            ignoreCost: true,
                            quiet: true,
                            actor: combatant,
                            action: ability,
                            target: combatant
                        });
                        traitsQueued = true;
                    } else if (ability) {
                        if (startTrigger.animationId) {
                            state.turnQueue.push({
                                type: TURN_TYPES.PLAY_ANIMATION,
                                animationId: startTrigger.animationId,
                                target: combatant
                            });
                        }

                        const msgTemplate = startTrigger.battleMessage || "{actor}'s {trait} activates!";
                        const finalMessage = msgTemplate.replace(/{actor}/g, combatant.name).replace(/{trait}/g, trait.name);

                        state.turnQueue.push({
                            type: TURN_TYPES.MESSAGE_STATUS,
                            message: finalMessage
                        });

                        state.turnQueue.push({
                            type: TURN_TYPES.EXECUTE_ACTION,
                            ignoreCost: true,
                            actor: combatant,
                            action: ability,
                            target: combatant
                        });
                        traitsQueued = true;
                    }
                }
            });
        }
    });
    return traitsQueued;
}

/* "On death" traits go to the FRONT of the queue (they happen right now, before anything else), with the message in front of the ability. */
export function queueDeathTraits(state, deadCombatant) {
    const rawTraits = deadCombatant.traits;
    if (!rawTraits || !Array.isArray(rawTraits) || rawTraits.length === 0) return;

    rawTraits.forEach(trait => {
        const deathTrigger = trait?.triggers?.onDeath;
        if (deathTrigger && deathTrigger.ability) {
            const abilityId = deathTrigger.ability;
            const [ability] = AbilityFactory.createAbilities([abilityId]);

            if (ability) {
                state.turnQueue.unshift({
                    type: TURN_TYPES.EXECUTE_ACTION,
                    ignoreCost: true,
                    allowDeadActor: true,
                    allowDeadTarget: true,
                    actor: deadCombatant,
                    action: ability,
                    target: deadCombatant
                });

                const msgTemplate = deathTrigger.battleMessage || "{actor}'s {trait} activates upon death!";
                const finalMessage = msgTemplate.replace(/{actor}/g, deadCombatant.name).replace(/{trait}/g, trait.name);
                state.turnQueue.unshift({ type: TURN_TYPES.MESSAGE_STATUS, message: finalMessage });

                const animId = deathTrigger.animationId || "trait_activate";

                state.turnQueue.unshift({
                    type: TURN_TYPES.PLAY_ANIMATION,
                    animationId: animId,
                    target: deadCombatant,
                    allowDeadTarget: true
                });
            }
        }
    });
}

/* An enemy's own definition fields (entityDefinitions.js), wherever the entity keeps them. */
function defOf(c) {
    const e = c && c.originalEntity;
    return (e && (e.state || e)) || {};
}
/* What an enemy dies with (entityDefinitions.js `fallsWith`), if anything. */
function fallsWithOf(c) {
    return defOf(c).fallsWith || null;
}

/* Someone just died: drop their pending turns, bring in a reserve if there is one (the party is asked, the enemies simply send the next one),
   and queue the faint animation, the death traits and the "has been slain" line, all at the front of the queue. */
export function queueDeath(state, combatant) {
    if (combatant._deathHandled) return;
    if (nextPhaseOf(combatant)) { queuePhaseChange(state, combatant); return; }   // a boss with a phase left does not die of it
    combatant._deathHandled = true;

    // summons (battle/summons.js): a familiar crumbles (no kill, no slot to fill); one that had a familiar takes it down with it
    const crumbled = onFallen(state, combatant);
    if (combatant.isFamiliar) {
        state.turnQueue = state.turnQueue.filter(turn => turn.actor !== combatant);
        crumbled.forEach(message => state.turnQueue.unshift({ type: TURN_TYPES.MESSAGE_STATUS, message }));
        return;
    }
    crumbled.forEach(message => state.turnQueue.unshift({ type: TURN_TYPES.MESSAGE_STATUS, message }));

    // A limb dies with its body (an enemy's `fallsWith`: the template id of the one it dies with): when the Dry Kraken's head falls, every one of its
    // tentacles still in the fight falls too. Those on the field faint after it; those still waiting under the sand simply never come up (their
    // kills still count). They are struck down first, so no reserve steps in for any of them, nor for the head.
    // A limb cut down while its body still stands weakens the body (an enemy's `weakens`: a status, one stack per limb lost): a Dry Kraken tentacle
    // takes 8% off every resistance of the head (statusEffectDefinitions.js severed), so cutting tentacles down is the long way to the head.
    if (combatant.team === 'enemy' && fallsWithOf(combatant)) {
        const weakens = defOf(combatant).weakens;
        const body = weakens && (state.enemyRoster || []).find(e => !e.isDead() && e.templateId === fallsWithOf(combatant));
        if (body) {
            const had = (body.statusEffects || body.originalEntity?.statusEffects || []).find(e => e.id === weakens);
            if (had && had.addStack) had.addStack();
            else body.applyStatusEffect(StatusEffectFactory.createEffect(weakens, null, combatant));
            state.turnQueue.unshift({ type: TURN_TYPES.MESSAGE_STATUS, message: `${body.name} shudders as the tentacle falls: it is easier to hurt now!` });
        }
    }
    if (combatant.team === 'enemy') {
        const limbs = (state.enemyRoster || []).filter(e => e !== combatant && !e.isDead() && fallsWithOf(e) === combatant.templateId);
        limbs.forEach(l => { l.originalEntity.hp = 0; });
        for (const l of limbs) {
            if (state.activeEnemies.includes(l)) { queueDeath(state, l); continue; }
            l._deathHandled = true;
            events.emit('ENEMY_KILLED', { enemyId: l.templateId || l.definitionKey || l.name });
        }
    }

    if (combatant.team === 'enemy') {
        // Shout to the event bus! Let the QuestSystem (or achievements system) handle the tracking.
        events.emit('ENEMY_KILLED', {
            enemyId: combatant.templateId || combatant.definitionKey || combatant.name
        });
        // (a boss that became another creature on the way down was the first one too: a quest for its head is done)
        const first = defOf(combatant).firstForm;
        if (first && first !== combatant.templateId) events.emit('ENEMY_KILLED', { enemyId: first });
    }

    state.turnQueue = state.turnQueue.filter(turn =>
        turn.actor !== combatant &&
        turn.swapInitiator !== combatant
    );

    const isParty = combatant.team === 'party';
    const activeArray = isParty ? state.activeParty : state.activeEnemies;
    const rosterArray = isParty ? state.partyRoster : state.enemyRoster;
    const slotIndex = activeArray.indexOf(combatant);

    if (slotIndex !== -1) {
        const livingReserves = rosterArray.filter(member =>
            !member.isDead() &&
            !activeArray.includes(member) &&
            !state.turnQueue.some(turn => turn.replacement === member)
        );

        if (livingReserves.length > 0) {
            // The party chooses who steps in, as in a fight of one's own; in a shared fight the fallen character's owner does, and the other
            // screens wait for their pick (BattleController.requestPartySwap). A duel's sides are each other's enemies, whose reserves step in
            // by themselves, so in a duel both sides' do (or the two screens would choose differently).
            if (isParty && !(state.mp && state.mp.kind === 'duel')) {
                state.turnQueue.unshift({
                    type: TURN_TYPES.PROMPT_REINFORCEMENT,
                    slotIndex
                });
            } else {
                const replacement = livingReserves[0];
                state.turnQueue.unshift({
                    type: TURN_TYPES.ANIMATION,
                    actor: replacement,
                    animationId: 'enter_battle',
                    soundId: replacement.crySound,
                    duration: 1.0
                });
                state.turnQueue.unshift({
                    type: TURN_TYPES.MESSAGE_STATUS,
                    message: `${replacement.name} joins the battle!`
                });
                state.turnQueue.unshift({
                    type: TURN_TYPES.REINFORCEMENT,
                    team: combatant.team,
                    slotIndex,
                    replacement
                });
            }
        }
    }

    state.turnQueue.unshift({
        type: TURN_TYPES.ANIMATION,
        actor: combatant,
        animationId: 'faint',
        soundId: combatant.deathSound,
        duration: 1.0
    });

    queueDeathTraits(state, combatant);

    state.turnQueue.unshift({
        type: TURN_TYPES.MESSAGE_STATUS,
        message: `${combatant.name} has been slain!`
    });
}

/* Every enemy falls at once, those still waiting to step in too (the dev console's /kill and /autowin). Each death counts as the party leader's: the quests, the spoils and
   the traits are those of the fight won by hand. Nothing else they would do as they die happens, and the round's turns are dropped: what is left to play is their falling. */
export function queueSlaughter(state) {
    const standing = state.enemyRoster.filter(e => e && !e.isDead());
    const killer = state.partyRoster.find(p => p && !p.isAlly && !p.isDead()) || null;
    standing.forEach(e => { endPhases(e); e.originalEntity.hp = 0; });
    for (const e of standing) {
        registerDeath(state, killer, e);
        queueDeath(state, e);
    }
    state.turnQueue = standing.filter(e => state.activeEnemies.includes(e) && e.hasEnteredBattle)
        .map(e => ({ type: TURN_TYPES.ANIMATION, actor: e, animationId: 'faint', soundId: e.deathSound, duration: 0.45 }));
    return standing.length;
}

/* The party takes a new member into a slot. `isForced` = the slot's owner just died (the newcomer steps in right away); otherwise it is a
   voluntary swap that takes the swapper's turn and plays out at the swapper's speed. */
export function queueSwap(state, replacement, isForced, slotIndex) {
    if (isForced) {
        state.turnQueue.unshift({
            type: TURN_TYPES.ANIMATION,
            actor: replacement,
            animationId: 'enter_battle',
            soundId: replacement.crySound,
            duration: 1.0
        });
        state.turnQueue.unshift({ type: TURN_TYPES.MESSAGE_STATUS, message: `${replacement.name} steps into the fray!` });
        state.turnQueue.unshift({ type: TURN_TYPES.REINFORCEMENT, team: 'party', slotIndex, replacement });
    } else {
        const activeChar = state.activeParty[slotIndex];
        const swapSpeed = (activeChar.stats?.speed ?? 10) + (slotIndex * 0.001);

        state.turnQueue.push({ type: TURN_TYPES.MESSAGE_STATUS, message: `${activeChar.name} falls back...`, speedOverride: swapSpeed, swapSequenceOrder: 1, swapInitiator: activeChar });
        state.turnQueue.push({ type: TURN_TYPES.ANIMATION, actor: activeChar, animationId: 'retreat', duration: 1.0, speedOverride: swapSpeed, swapSequenceOrder: 2, swapInitiator: activeChar });
        state.turnQueue.push({ type: TURN_TYPES.REINFORCEMENT, team: 'party', slotIndex, replacement, speedOverride: swapSpeed, swapSequenceOrder: 3, swapInitiator: activeChar });
        state.turnQueue.push({ type: TURN_TYPES.MESSAGE_STATUS, message: `${replacement.name} steps into the fray!`, speedOverride: swapSpeed, swapSequenceOrder: 4, swapInitiator: activeChar });
        state.turnQueue.push({ type: TURN_TYPES.ANIMATION, actor: replacement, animationId: 'enter_battle', soundId: replacement.crySound, duration: 1.0, speedOverride: swapSpeed, swapSequenceOrder: 5, swapInitiator: activeChar });
    }
}

/* A shared fight: the summary shows this player's own party, not the others' (each sees theirs on their own screen). */
function ownRewards(summary, state) {
    const mp = state.mp;
    if (mp) summary.members = summary.members.filter(m => !m.combatant.netOwner || m.combatant.netOwner === mp.me);
    return summary;
}

/* The party got away: the queue is replaced by the escape line, what the enemies it killed are worth (XP and traits:
   BattleRewardSystem.processRetreat; never in a duel), and the end of the battle. */
export function queueFlee(state, actor) {
    state.fled = true;
    const duel = state.mp && state.mp.kind === 'duel';
    const earned = duel ? [] : BattleRewardSystem.processRetreat(state.partyRoster.filter(c => !c.isAlly), state.enemyRoster, state.battleLedger);
    state.turnQueue = [
        { type: TURN_TYPES.MESSAGE_STATUS, message: `${actor.name}'s party escapes!` },
        ...(earned.length ? [{ type: TURN_TYPES.REWARDS, summary: ownRewards(earned.summary, state) }] : []),
        { type: TURN_TYPES.BATTLE_END }
    ];
}

export function queueVictory(state) {
    state.turnQueue = [];

    // Stall the queue for 3.0 seconds to let the visual banner play out seamlessly!
    state.turnQueue.push({ type: TURN_TYPES.WAIT, duration: 3.0, skippable: true });

    // A duel between players is for nothing: no XP, no loot (both parties are put back as they were afterwards)
    if (state.mp && state.mp.kind === 'duel') {
        state.turnQueue.push({ type: TURN_TYPES.MESSAGE_VICTORY, message: state.mp.hunt ? `You have ${state.mp.opponentName || 'your rival'}'s head, and the bounty on it!` : `You won the duel against ${state.mp.opponentName || 'your rival'}!` });
        state.turnQueue.push({ type: TURN_TYPES.BATTLE_END });
        return;
    }

    // Pass battleLedger so BattleRewardSystem can process trait conditions. A party of several players shares the spoils (state.mp.share).
    const rewardMessages = BattleRewardSystem.processVictory(state.partyRoster.filter(c => !c.isAlly), state.enemyRoster, state.battleLedger, state.mp ? state.mp.share : null);

    state.turnQueue.push({ type: TURN_TYPES.REWARDS, summary: ownRewards(rewardMessages.summary, state) });
    state.turnQueue.push({ type: TURN_TYPES.BATTLE_END });
}

export function queueDefeat(state) {
    const duel = state.mp && state.mp.kind === 'duel';
    // the fallen may carry scars out of it (the game goes on after a defeat: SceneManager GAME_OVER); never from a duel
    const scars = duel ? [] : BattleRewardSystem.processDeathScars(state.battleLedger);
    state.turnQueue = [
        // Stalling here as well so the "PARTY SLAIN" banner gets its spotlight
        { type: TURN_TYPES.WAIT, duration: 3.0 },
        { type: TURN_TYPES.MESSAGE_DEFEAT, message: duel ? `${state.mp.opponentName || 'Your rival'} won the ${state.mp.hunt ? 'hunt, and the bounty on you' : 'duel'}.` : `The party has fallen in battle...` },
        ...scars.map(message => ({ type: TURN_TYPES.MESSAGE_DEFEAT, message })),
        { type: TURN_TYPES.BATTLE_END }
    ];
}

/* Fastest first; at equal speed a swap's steps keep their order. */
export function sortTurnQueue(state) {
    state.turnQueue.sort((a, b) => {
        const speedA = a.speedOverride ?? ((a.actor?.stats?.speed ?? 10) * (a.action?.speedModifier ?? 1));
        const speedB = b.speedOverride ?? ((b.actor?.stats?.speed ?? 10) * (b.action?.speedModifier ?? 1));

        if (speedA !== speedB) {
            return speedB - speedA;
        }
        const orderA = a.swapSequenceOrder ?? 99;
        const orderB = b.swapSequenceOrder ?? 99;
        if (orderA !== orderB) return orderA - orderB;
        // a shared multiplayer fight: every browser holds the sides in its own order (each sees its own party at the bottom), so a tie is
        // settled by the combatants' network ids, the same everywhere (in single player there are none and the queue order stands)
        const netA = a.actor?.netId, netB = b.actor?.netId;
        return netA && netB && netA !== netB ? (netA < netB ? -1 : 1) : 0;
    });
}
