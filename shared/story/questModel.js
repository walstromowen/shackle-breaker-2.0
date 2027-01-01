import { QuestDefinitions } from './questDefinitions.js';
import { QuestFactory } from './questFactory.js';
import { InventorySystem } from '../items/inventorySystem.js';
import { ExperienceSystem } from '../characters/experienceSystem.js';
import { PartyManager } from '../characters/partyManager.js';
import { ActSystem } from './actSystem.js';

// How many quests the HUD tracker shows at once (the journal's Track button keeps to the same limit)
export const MAX_TRACKED_QUESTS = 3;

export const QuestModel = {
    /** Puts a quest on the HUD tracker; when it is full the one tracked longest ago makes room. */
    trackQuest(state, questId) {
        if (!state.quests.trackedIds) state.quests.trackedIds = [];
        const tracked = state.quests.trackedIds;
        if (tracked.includes(questId)) return;
        while (tracked.length >= MAX_TRACKED_QUESTS) tracked.shift();
        tracked.push(questId);
    },

    startQuest(state, questId) {
        if (state.quests.active[questId] || state.quests.completed.includes(questId)) {
            return false;
        }

        const newQuest = QuestFactory.createActiveQuest(questId);
        if (newQuest) {
            state.quests.active[questId] = newQuest;
            this.trackQuest(state, questId); // a new quest is tracked from the moment it is given, wherever it came from
            const definition = QuestDefinitions[questId];
            
            if (definition) {
                definition.objectives.forEach(obj => {
                    // Retroactive check for obtain_item (allows auto-complete if they already have it)
                    if (obj.type === 'obtain_item') {
                        const currentAmount = state.party.inventory
                            .filter(i => i.defId === obj.targetId)
                            .reduce((sum, i) => sum + i.qty, 0);
                        if (currentAmount > 0) {
                            this.updateProgress(state, questId, obj.id, currentAmount);
                        }
                    } 
                    // a milestone the story grants (a stone dug up: `{ type: 'milestone', targetId }`): done at once if it already has been;
                    // `targetIds`, several of them: as far on as there are of them
                    else if (obj.type === 'milestone') {
                        this._countMilestones(state, questId, obj);
                    }
                    // Retroactive check for party_level (allows auto-complete if already high enough level)
                    else if (obj.type === 'party_level') {
                        const qualifyingMembersCount = state.party.members.filter(
                            member => (member.level || 1) >= obj.targetLevel
                        ).length;
                        if (qualifyingMembersCount > 0) {
                            this.updateProgress(state, questId, obj.id, qualifyingMembersCount);
                        }
                    }
                    
                    // ❌ WE REMOVED THE 'craft' CHECK HERE!
                    // Now, 'craft' quests will start at 0, even if the player already owns the item.
                    // They MUST go to the workshop to trigger the ITEM_CRAFTED event!
                });
            }
            return true;
        }
        return false;
    },

    /** A milestone was granted: every active quest waiting on it (objective type 'milestone') is that much further on. */
    noteMilestone(state, milestoneId) {
        for (const questId of Object.keys((state.quests && state.quests.active) || {})) {
            const def = QuestDefinitions[questId];
            for (const obj of (def && def.objectives) || []) {
                if (obj.type === 'milestone' && (obj.targetIds || [obj.targetId]).includes(milestoneId)) this._countMilestones(state, questId, obj, milestoneId);
            }
        }
    },
    /* An objective's progress, from the milestones there are (`granted`: the one granted just now): all of it for its one `targetId`, one for each of its `targetIds` */
    _countMilestones(state, questId, obj, granted = null) {
        const got = (obj.targetIds || [obj.targetId]).filter((id) => id === granted || ActSystem.hasMilestone(id)).length, quest = state.quests.active[questId];
        const now = obj.targetIds ? got : got ? obj.amount || 1 : 0, had = (quest && quest.progress && quest.progress[obj.id]) || 0;
        if (now > had) this.updateProgress(state, questId, obj.id, now - had);
    },

    updateProgress(state, questId, objectiveId, amountToAdd = 1) {
        const quest = state.quests.active[questId];
        const definition = QuestDefinitions[questId];
        if (!quest || !definition) return false;

        const objective = definition.objectives.find(o => o.id === objectiveId);
        if (!objective) return false;

        if (quest.progress[objectiveId] === undefined) {
            quest.progress[objectiveId] = 0;
        }
        
        const requiredAmount = objective.amount || 1;
        quest.progress[objectiveId] = Math.min(quest.progress[objectiveId] + amountToAdd, requiredAmount);
        
        return true;
    },

    checkCompletion(state, questId) {
        const quest = state.quests.active[questId];
        const definition = QuestDefinitions[questId];
        if (!quest || !definition) return false;

        return definition.objectives.every(objective => {
            const currentAmount = quest.progress[objective.id] || 0;
            const requiredAmount = objective.amount || 1;
            return currentAmount >= requiredAmount;
        });
    },

    /** What a quest has the player find once its objectives are done (`find`, an item id: the orders on one of the dead) and is not in the bag yet: [item ids]. */
    findsOwed(state) {
        const bag = (state.party && state.party.inventory) || [];
        return Object.keys((state.quests && state.quests.active) || {})
            .filter(id => QuestDefinitions[id] && QuestDefinitions[id].find && this.checkCompletion(state, id))
            .map(id => QuestDefinitions[id].find).filter(itemId => !bag.some(i => i && i.defId === itemId));
    },

    completeQuest(state, questId) {
        if (!this.checkCompletion(state, questId)) return false;

        const definition = QuestDefinitions[questId];

        // a finished quest leaves the tracker first, so the quest it unlocks takes its place instead of pushing another one out
        const trackedAt = state.quests.trackedIds ? state.quests.trackedIds.indexOf(questId) : -1;
        if (trackedAt > -1) state.quests.trackedIds.splice(trackedAt, 1);
        
        // --- REWARD DISTRIBUTION SYSTEM ---
        if (definition && definition.rewards) {
            const rewards = definition.rewards;

            if (rewards.currency) {
                state.party.currency = (state.party.currency || 0) + rewards.currency;
            }
            
            if (rewards.exp) {
                // whoever is behind the party's highest level gets more (ExperienceSystem.CATCH_UP_XP)
                const top = Math.max(1, ...state.party.members.map(m => m.level || 1));
                state.party.members.forEach(member => {
                    ExperienceSystem.addXp(member, ExperienceSystem.withCatchUp(rewards.exp, member.level, top));
                });
            }

            if (rewards.skillPoints) {
                state.party.skillPoints = (state.party.skillPoints || 0) + rewards.skillPoints;
            }

            if (rewards.items) {
                rewards.items.forEach(itemDef => {
                    InventorySystem.addItem(itemDef.id, itemDef.amount);
                });
            }

            if (rewards.quests) {
                rewards.quests.forEach(nextQuestId => {
                    this.startQuest(state, nextQuestId);
                });
            }

            // Reward Companions
            if (rewards.companions) {
                rewards.companions.forEach(compDef => {
                    PartyManager.recruit(compDef.id, compDef.overrides || {});   // at the party's average level
                });
            }
        }

        // Move to completed array and remove from active
        state.quests.completed.push(questId);
        delete state.quests.active[questId];
        
        return true;
    }
};
