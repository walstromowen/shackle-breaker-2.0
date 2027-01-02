// shared/story/questSystem.js
// Listens for game events (kills, crafting, START_QUEST) and feeds them into the quest objectives.
//
// NOTE: the event bus is the frontend one (the same instance BattleController / TurnManager emit on). This file used to import
// '../core/eventBus.js', which is not where the bus lives, so the listeners never reached the events the battle emits.
import { events } from '../core/eventBus.js';
import { gameState } from '../core/gameState.js';
import { QuestModel } from './questModel.js';
import { QuestDefinitions } from './questDefinitions.js';
import { ActSystem } from './actSystem.js';
import { campSettled, has as storyHas, oldRoad } from './heroes.js';

let initialised = false;

/* Quests that were cut, and the quest that took their place. A save made while one of them was in the journal picks up from its successor
   (SaveManager calls retireQuests when it loads). The Shackled chain lost its trips to the dunes and the peaks (shackled4-6): it goes from
   the magic addicts (shackled3) straight to the stone (shackled7, itself no longer a step: finished by a save that is on it); and its second madmen hunt (shackled2): from the first madmen (shackled1)
   straight to the magic addicts. */
const RETIRED_QUESTS = { shackled2: 'shackled3', shackled4: 'shackled7', shackled5: 'shackled7', shackled6: 'shackled7', codey2: 'codey3',   // codey2, the old road and its crusaders: cut, the search goes straight on to the miragewrights
    the_wrong_side: null, no_one_raises_a_voice: null, the_ones_who_stayed: null, hands_on_the_glass: null,   // the first act IV, in Namuh: taken out, to be written anew
    weeping_woman: null,   // "Someone Weeping": nobody is sent to the madwoman near the beginning, she is simply there (encounters/weepingWoman.js)
    act2_red_moon: null };   // "A Dark Truth" (five skeletons after Darius): cut, the line goes straight on to the hooded man in the sands (shackled_sands)

export function retireQuests(state) {
    const quests = state && state.quests;
    if (!quests) return;
    quests.active = quests.active || {};
    quests.completed = Array.isArray(quests.completed) ? quests.completed : [];
    quests.trackedIds = Array.isArray(quests.trackedIds) ? quests.trackedIds : [];
    for (const [old, next] of Object.entries(RETIRED_QUESTS)) {
        const wasActive = !!quests.active[old];
        delete quests.active[old];
        quests.completed = quests.completed.filter(id => id !== old);
        quests.trackedIds = quests.trackedIds.filter(id => id !== old);
        if (wasActive && QuestDefinitions[next] && !quests.active[next] && !quests.completed.includes(next)) QuestModel.startQuest(state, next);
    }
    // "Our Neighbors" (shackled1) was once the shopkeeper alone (and before that three madmen as well), and what he asked for was three madmen dead ("Knock, Knock",
    // shackled_madmen): it is his brother now (shopkeepers_brother), and the hooded man is gone back to beside it
    const was = quests.completed.includes('shackled_madmen') ? 'done' : quests.active.shackled_madmen ? 'on' : null;
    delete quests.active.shackled_madmen;
    quests.completed = quests.completed.filter((id) => id !== 'shackled_madmen');
    quests.trackedIds = quests.trackedIds.filter((id) => id !== 'shackled_madmen');
    if (was === 'done' && !quests.completed.includes('shopkeepers_brother')) quests.completed.push('shopkeepers_brother');
    if (was === 'on' && !quests.active.shopkeepers_brother && !quests.completed.includes('shopkeepers_brother')) QuestModel.startQuest(state, 'shopkeepers_brother');
    // all three neighbours have to be met before he is gone back to: a save sent back to him without having met them all visits the rest first
    if (state === gameState) {
        const sentBack = !!quests.active.shackled_return || (was === 'on' && !quests.completed.includes('shackled_return') && !quests.active.shackled1);
        if ((sentBack || quests.active.shackled1) && (quests.active.shopkeepers_brother || quests.completed.includes('shopkeepers_brother'))) ActSystem.grantMilestone('shopkeeper_asked');
        if (sentBack && !QuestDefinitions.shackled1.objectives[0].targetIds.every((id) => ActSystem.hasMilestone(id))) {
            delete quests.active.shackled_return;
            quests.trackedIds = quests.trackedIds.filter((id) => id !== 'shackled_return');
            quests.completed = quests.completed.filter((id) => id !== 'shackled1');
            if (!quests.active.shackled1) QuestModel.startQuest(state, 'shackled1');
        }
    }
    const n = quests.active.shackled1;
    if (n && n.progress && n.progress.obj_neighbors === undefined) n.progress = { obj_neighbors: QuestDefinitions.shackled1.objectives[0].targetIds.filter((id) => ActSystem.hasMilestone(id)).length };
    // act III's council: a save whose camp story was already over before the council existed (the reunion, the brothers or Mentoras freed) is given it
    const known = (id) => !!quests.active[id] || quests.completed.includes(id);
    if (state === gameState && campSettled() && !storyHas('council_held') && !known('heroes_council')) {
        for (const id of ['mentoras_camp', 'the_pursuer']) {
            const q = quests.active[id];
            if (!q) continue;
            q.progress = q.progress || {};
            for (const o of QuestDefinitions[id].objectives) q.progress[o.id] = o.amount || 1;   // (its story is over: done)
            QuestModel.completeQuest(state, id);
        }
        if (!known('heroes_council')) QuestModel.startQuest(state, 'heroes_council');
    }
    // the Maulwurf found in a save from before its waking was written: the next step
    if (quests.completed.includes('the_maulwurf') && !known('waking_the_maulwurf')) QuestModel.startQuest(state, 'waking_the_maulwurf');
    // Nikolai's camp seen to in a save from before the three frozen towns were written: the next step
    if (state === gameState && quests.completed.includes('nikolai_camp') && !oldRoad() && !known('frozen_towns')) QuestModel.startQuest(state, 'frozen_towns');
    // and the three towns seen to, before what is at the end of the road was written
    if (state === gameState && quests.completed.includes('frozen_towns') && !oldRoad() && !known('road_outpost')) QuestModel.startQuest(state, 'road_outpost');
    // a step that now finishes by itself, done in a save from before (Darius dead, waiting to be handed in): finished now, and the next step given
    settleQuests(state);
}

/** Every active quest that finishes by itself (`autoComplete` in questDefinitions.js) and whose objectives are all done: completed, its rewards
 *  paid, and the quests it leads to started. Returns [{ questId, started: [the quests it started] }]. The game calls it whenever the player is on
 *  the map (SceneManager), so a step done in a fight finishes as the fight ends, never in the middle of it. */
export function settleQuests(state = gameState) {
    const done = [];
    const active = (state && state.quests && state.quests.active) || {};
    for (let guard = 0; guard < 8; guard++) {   // (a finished step may start another that is already done: settled in turn)
        const id = Object.keys(active).find(q => QuestDefinitions[q] && QuestDefinitions[q].autoComplete && QuestModel.checkCompletion(state, q));
        if (!id) break;
        const before = new Set(Object.keys(active));
        if (!QuestModel.completeQuest(state, id)) break;
        done.push({ questId: id, started: Object.keys(active).filter(q => !before.has(q)) });
    }
    return done;
}

export const QuestSystem = {
    /** Safe to call more than once: the listeners are only attached the first time (a second call would double-count every kill). */
    init() {
        if (initialised) return;
        initialised = true;
        console.log("[QuestSystem] Initializing...");

        // Listen to events emitted by other controllers/systems
        events.on('ITEM_CRAFTED', this.onItemCrafted.bind(this));
        events.on('ENEMY_KILLED', this.onEnemyKilled.bind(this));
        events.on('ITEM_ADDED', this.onItemAdded.bind(this));
        events.on('PATROL_DEFEATED', this.onPatrolDefeated.bind(this));

        // Encounters hand out quests with the START_QUEST result, which only emits this event.
        events.on('START_QUEST', this.onStartQuest.bind(this));
    },

    /** settleQuests, told to everything that listens: QUEST_COMPLETED for each step finished, QUEST_STARTED for each it started (a story step is
     *  shared with the party). Returns the same list. */
    settle() {
        const done = settleQuests(gameState);
        for (const d of done) {
            events.emit('QUEST_COMPLETED', { questId: d.questId });
            for (const questId of d.started) events.emit('QUEST_STARTED', { questId });
        }
        return done;
    },

    _updateObjectives(type, targetId, amount = 1) {
        if (!gameState.quests || !gameState.quests.active) return;
        if (targetId === undefined || targetId === null) return;

        const { active } = gameState.quests;

        for (const questId in active) {
            const definition = QuestDefinitions[questId];
            if (!definition) continue;

            definition.objectives.forEach(objective => {
                // If the event matches the quest objective... (targetId '*': any, "craft anything")
                if (objective.where && !(gameState.world.isInterior && gameState.world.interiorId === gameState.world[objective.where])) return;   // (only in that place of the world's)
                if (objective.type === type && (objective.targetId === targetId || objective.targetId === '*')) {

                    const progressed = QuestModel.updateProgress(gameState, questId, objective.id, amount);
                    if (progressed) {
                        const isComplete = QuestModel.checkCompletion(gameState, questId);
                        console.log(`[QuestSystem] ${questId}: ${objective.id} +${amount}${isComplete ? ' (ready to collect)' : ''}`);
                        events.emit('QUEST_PROGRESS_UPDATED', {
                            questId,
                            objectiveId: objective.id,
                            isComplete: isComplete
                        });
                        // A finished quest stays in the journal until the player presses COLLECT (JournalController.collectRewards), or, one that
                        // finishes by itself (autoComplete), until the player is back on the map (QuestSystem.settle): never in the middle of a fight.
                    }
                }
            });
        }
    },

    onItemCrafted(data) {
        this._updateObjectives('craft', data.itemId, data.quantity);
    },

    onEnemyKilled(data) {
        // RECORD_KILL results (encounters) can carry an amount; a battle death is always one kill
        this._updateObjectives('kill_enemy', data.enemyId, data.amount || 1);
    },

    /** A patrol on the map beaten (shared/story/hunts.js): `defeat_patrol` objectives count map objects, not the enemies of their fights. */
    onPatrolDefeated(data) {
        if (data && data.objectId) this._updateObjectives('defeat_patrol', data.objectId, 1);
    },

    onItemAdded(data) {
        this._updateObjectives('obtain_item', data.itemId, data.quantity);
    },

    /** A quest handed out from outside the quest chain (an encounter's START_QUEST result). */
    onStartQuest(data) {
        const questId = data && data.questId;
        if (!questId) return;

        if (!QuestDefinitions[questId]) {
            console.warn(`[QuestSystem] START_QUEST for an unknown quest '${questId}'.`);
            return;
        }

        const quests = gameState.quests;
        if (!quests) return;

        // Already in the journal, or already finished: starting it again would reset its progress / hand out its rewards twice
        const isActive = !!(quests.active && quests.active[questId]);
        const isCompleted = Array.isArray(quests.completed) && quests.completed.includes(questId);
        if (isActive || isCompleted) return;

        const started = QuestModel.startQuest(gameState, questId);
        if (started !== false) events.emit('QUEST_STARTED', { questId });
    }
};