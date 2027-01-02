import { gameState } from '../core/gameState.js';
import { Bestiary } from '../story/bestiary.js';
import { QuestModel } from '../story/questModel.js';
import { ExperienceSystem } from '../characters/experienceSystem.js';
import { InventorySystem } from '../items/inventorySystem.js';
import { LootTableFactory } from '../items/lootTableFactory.js';
import { rng } from '../core/random.js';
import { ABILITY_TRAIT_CHANCE, SCAR_TRAITS, scarForAbility } from '../abilities/abilityTraits.js';
import { Dolos } from '../story/dolos.js';
import { Covenants, COVENANTS } from '../story/covenants.js';
import { coins } from '../items/shortfall.js';

export class BattleRewardSystem {
    /**
     * Processes all XP, currency, and loot drops, applying them to the game state.
     * @param {Array} partyRoster - Array of CombatantModels
     * @param {Array} enemyRoster - Array of CombatantModels
     * @param {Array} battleLedger - Array of battle events (e.g., kills, ability uses)
     * @returns {Array<string>} An array of formatted UI messages describing the rewards. It also carries `summary`: the same as data, for the
     *          one screen the battle shows of it all (ui/rewardsBar.js):
     *          { kind: 'victory' | 'escape', xp, currency, found (all the coin, when it was shared), given (items that went to other players),
     *            items: [{ id, qty, item (the one in the bag) }], members: [{ combatant, xp, xpBefore, xpNow, xpMax, levelBefore, level, traits: [{ id, bad }], rank, fallen }] }
     */
    /* `share`: a party of several players (multiplayer): { players: [ids, the same order everywhere], me: this player's id }. The money is
       split evenly (the odd coins to one player, by the battle's dice), each dropped item goes to one player at random, and this browser
       only puts THIS player's share in this player's bag. Every player's browser rolls the same dice, so they all agree who got what. */
    static processVictory(partyRoster, enemyRoster, battleLedger = [], share = null) {
        let totalXp = 0;
        let totalCurrency = 0;
        const droppedItems = [];
        const messages = [];
        const summary = messages.summary = this._newSummary('victory', partyRoster);

        // 1. Calculate Totals from Enemies
        enemyRoster.forEach(enemy => {
            totalXp += this._calculateEnemyXp(enemy);

            const currReward = enemy.originalEntity.currencyReward || { min: 0, max: 0 };
            if (currReward.max > 0) {
                totalCurrency += Math.floor(rng() * (currReward.max - currReward.min + 1)) + currReward.min;
            }

            // --- Process Loot Table ID via Factory ---
            const lootId = enemy.originalEntity.lootTableId;
            if (lootId) {
                // Dolos (story/dolos.js): in his gaze and his respite an enemy now and then leaves a second roll of its table
                const rolls = 1 + (rng() < Dolos.effects().lootBonusChance ? 1 : 0);
                const generatedLoot = LootTableFactory.generateLoot(lootId, rolls, 0);
                if (generatedLoot && generatedLoot.items) {
                    generatedLoot.items.forEach(item => {
                        const itemId = typeof item === 'string' ? item : item.id;
                        const quantity = item.qty || 1;
                        for (let i = 0; i < quantity; i++) {
                            droppedItems.push(itemId);
                        }
                    });
                }
            }
        });

        Bestiary.recordKills(enemyRoster);
        messages.push(`Victory! The party gained ${totalXp} XP.`);
        summary.xp = totalXp;

        // 2. Distribute XP to Surviving Party Members
        const aliveParty = partyRoster.filter(m => !m.isDead());
        const xpPerMember = Math.floor(totalXp / Math.max(1, aliveParty.length));
        const topLevel = this._topLevel(partyRoster);

        aliveParty.forEach(member => {
            // whoever is behind the party's highest level gets more of it (ExperienceSystem.CATCH_UP_XP)
            if (this._awardXp(summary, member, xpPerMember, topLevel)) messages.push(`${member.name} reached Level ${member.originalEntity.level}!`);
        });

        // 2b. Reputation: each sworn member still standing earns it in their covenant, the defeated enemies' levels (at least 1 each), and
        //     climbs its ranks with it (story/covenants.js)
        aliveParty.forEach(member => {
            const covenant = Covenants.of(member.originalEntity);
            if (!covenant) return;
            const rose = Covenants.addReputation(member.originalEntity, this.reputationFor(enemyRoster, covenant));
            if (!rose) return;
            messages.push(`${member.name} rose to ${rose} of ${COVENANTS[covenant].name}!`);
            this._entry(summary, member).rank = { rank: rose, covenant: COVENANTS[covenant].name };
        });

        // 3. Distribute Currency
        const players = share && Array.isArray(share.players) && share.players.length > 1 ? share.players : null;
        if (totalCurrency > 0 && players) {
            const each = Math.floor(totalCurrency / players.length);
            const oddTo = players[Math.floor(rng() * players.length)];
            const mine = each + (oddTo === share.me ? totalCurrency - each * players.length : 0);
            gameState.party.currency = (gameState.party.currency || 0) + mine;
            messages.push(`The party found ${coins(totalCurrency)}: your share is ${mine}.`);
            summary.currency = mine;
            summary.found = totalCurrency;
        } else if (totalCurrency > 0) {
            gameState.party.currency = (gameState.party.currency || 0) + totalCurrency;
            messages.push(`The party found ${coins(totalCurrency)}!`);
            summary.currency = totalCurrency;
        }
        if (players && droppedItems.length > 0) {
            // each item to one player; only this player's items are kept here
            const kept = [];
            for (const id of droppedItems) if (players[Math.floor(rng() * players.length)] === share.me) kept.push(id);
            const given = droppedItems.length - kept.length;
            droppedItems.length = 0;
            droppedItems.push(...kept);
            summary.given = given;
            if (given > 0) messages.push(given === 1 ? 'One item went to another player.' : `${given} items went to the other players.`);
        }

        // 4. Distribute Loot (and what a quest finished in this fight has you find on the dead: each player's own, never shared out)
        droppedItems.push(...QuestModel.findsOwed(gameState));
        if (droppedItems.length > 0) {
            const itemCounts = droppedItems.reduce((acc, id) => {
                acc[id] = (acc[id] || 0) + 1;
                return acc;
            }, {});

            const lootStrings = Object.entries(itemCounts).flatMap(([id, count]) => {
                // (a weapon rolls its own level and maybe an enchantment: items/dropVariants.js; each is named on its own)
                return InventorySystem.addLoot(id, count).map(({ qty, name, item }) => {
                    summary.items.push({ id, qty, item });
                    const readableName = name || id.replace(/_/g, ' ');
                    return qty > 1 ? `${readableName} x${qty}` : readableName;
                });
            });
            messages.push(`Loot recovered: ${lootStrings.join(', ')}`);
        } else if (totalCurrency === 0) {
            messages.push(`The enemies left nothing useful behind.`);
        }

        // 5. Process Trait Rewards from the Ledger, and the scars of those who fell
        if (battleLedger && battleLedger.length > 0) {
            const traitMessages = this._processTraitRewards(battleLedger, partyRoster, enemyRoster, { summary });
            messages.push(...traitMessages);
            messages.push(...this.processDeathScars(battleLedger, summary));
        }

        return messages;
    }

    static _newSummary(kind, partyRoster) {
        return {
            kind, xp: 0, currency: 0, found: 0, given: 0, items: [],
            members: partyRoster.map(c => {
                const e = c.originalEntity, level = e.level || 1;
                return { combatant: c, xp: 0, xpBefore: e.xp || 0, xpNow: e.xp || 0, xpMax: ExperienceSystem.getMaxXP(level), levelBefore: level, level, traits: [], rank: null, fallen: c.isDead() };
            })
        };
    }

    /* A combatant's part of the summary ({} to write in when there is none) */
    static _entry(summary, combatant) {
        return (summary && summary.members.find(m => m.combatant === combatant)) || { traits: [] };
    }

    /* A member's share of the XP, more when they are behind the party's highest level (ExperienceSystem.CATCH_UP_XP). True when they levelled up. */
    static _awardXp(summary, member, share, topLevel) {
        const entity = member.originalEntity;
        const xp = ExperienceSystem.withCatchUp(share, entity.level, topLevel);
        const rose = ExperienceSystem.addXp(entity, xp);
        Object.assign(this._entry(summary, member), { xp, xpNow: entity.xp, xpMax: entity.maxXp, level: entity.level });
        return rose;
    }

    /**
     * The party got away: what the enemies it had already killed are worth still counts. Their XP (shared by those standing, as after a win),
     * the covenant reputation they are worth, and the traits earned in the fight (a kill, an ability used or suffered, a status), but not those
     * for surviving it, and no loot or coin: nothing was searched. Returns the lines to show, with their `summary` (none when nobody had been killed).
     */
    /** The highest level in the party: the roster's (the fallen too) and the whole party's, so one left out of the fight still counts. */
    static _topLevel(partyRoster) {
        const levels = (partyRoster || []).map(m => (m.originalEntity && m.originalEntity.level) || 1);
        for (const m of (gameState.party && gameState.party.members) || []) levels.push(m.level || 1);
        return Math.max(1, ...levels);
    }

    static processRetreat(partyRoster, enemyRoster, battleLedger = []) {
        const killed = (enemyRoster || []).filter(e => e.isDead && e.isDead());
        if (!killed.length) return [];
        Bestiary.recordKills(killed);
        const messages = [];
        const summary = messages.summary = this._newSummary('escape', partyRoster);
        const totalXp = summary.xp = killed.reduce((n, e) => n + this._calculateEnemyXp(e), 0);
        messages.push(`The party gained ${totalXp} XP for the ${killed.length === 1 ? 'enemy' : `${killed.length} enemies`} it killed.`);
        const aliveParty = partyRoster.filter(m => !m.isDead());
        const xpPerMember = Math.floor(totalXp / Math.max(1, aliveParty.length));
        const topLevel = this._topLevel(partyRoster);
        aliveParty.forEach(member => {
            if (this._awardXp(summary, member, xpPerMember, topLevel)) messages.push(`${member.name} reached Level ${member.originalEntity.level}!`);
        });
        aliveParty.forEach(member => {
            const covenant = Covenants.of(member.originalEntity);
            if (!covenant) return;
            const rose = Covenants.addReputation(member.originalEntity, this.reputationFor(killed, covenant));
            if (!rose) return;
            messages.push(`${member.name} rose to ${rose} of ${COVENANTS[covenant].name}!`);
            this._entry(summary, member).rank = { rank: rose, covenant: COVENANTS[covenant].name };
        });
        if (battleLedger && battleLedger.length) messages.push(...this._processTraitRewards(battleLedger, partyRoster, killed, { survive: false, summary }));
        return messages;
    }

    /** The covenant reputation a won fight is worth to each sworn member who stands: each enemy's level, at least 1. */
    static reputationFor(enemyRoster, covenant = null) {
        const great = (covenant && COVENANTS[covenant] && COVENANTS[covenant].greatHeads) || 1;   // (the Headhunters: a boss or an elite counts several times over)
        const times = (enemy) => (great > 1 && ((enemy.originalEntity && enemy.originalEntity.tags) || enemy.tags || []).some((t) => t === 'BOSS' || t === 'ELITE') ? great : 1);
        return (enemyRoster || []).reduce((n, enemy) => n + times(enemy) * Math.max(1, Math.floor((enemy.originalEntity && enemy.originalEntity.level) || enemy.level || 1)), 0);
    }

    static _calculateEnemyXp(enemy) {
        if (enemy.originalEntity.xpReward) return enemy.originalEntity.xpReward;
        
        const sumStats = (statObj) => statObj ? Object.values(statObj).reduce((sum, val) => sum + val, 0) : 0;
        const statSum = enemy.maxHp + (enemy.stats.speed ?? 10) + sumStats(enemy.stats.attack) + sumStats(enemy.stats.defense);
        return Math.floor(statSum * 0.15) + ((enemy.originalEntity.level || 1) * 10);
    }

    /**
     * Party members an enemy struck down in this fight: each may carry a scar out of it (ABILITY_TRAIT_CHANCE.killed_by_ability), a bad trait
     * that fits the blow (abilityTraits.scarForAbility: magic -> Superstitious, an arrow -> Myopic, a heavy blow -> Frail, ...), or another bad
     * one they do not have yet. After a win, and after a loss in a multiplayer world (where the party carries on). Returns the lines to show.
     */
    static processDeathScars(battleLedger, summary = null) {
        const messages = [];
        const lastHit = new Map();   // party member -> the last ability an enemy hit them with
        for (const entry of battleLedger || []) {
            if (entry.type === 'ABILITY_USED' && entry.actor?.team === 'enemy' && entry.target?.team === 'party') lastHit.set(entry.target, entry.action);
            if (entry.type !== 'DEATH' || entry.killed?.team !== 'party' || entry.killer?.team !== 'enemy') continue;
            const fallen = entry.killed, entity = fallen.originalEntity;
            if (!entity || typeof entity.addTrait !== 'function' || rng() > Math.min(1, ABILITY_TRAIT_CHANCE.killed_by_ability * Dolos.effects().badTrait)) continue;
            const held = entity.traits || [];
            const action = lastHit.get(fallen);
            const fit = scarForAbility(action && (action.config || action));
            const open = SCAR_TRAITS.filter(t => !held.includes(t));
            if (!open.length) continue;
            const scar = open.includes(fit) ? fit : open[Math.floor(rng() * open.length)];
            entity.addTrait(scar);
            this._entry(summary, fallen).traits.push({ id: scar, bad: true });
            const readable = scar.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            messages.push(`${fallen.name} was struck down and carries a scar from it: ${readable}.`);
        }
        return messages;
    }

    /* `survive: false`: no traits for surviving the fight (a retreat: the party did not see it out) */
    static _processTraitRewards(battleLedger, partyRoster, enemyRoster, { survive = true, summary = null } = {}) {
        const messages = [];

        const tryAwardTrait = (partyMember, sourceData, condition) => {
            if (!partyMember || !sourceData || partyMember.isDead()) return;

            const traitRewards = sourceData.traitRewards || sourceData.traitReward || sourceData.def?.traitRewards || sourceData.def?.traitReward || sourceData.definition?.traitRewards || sourceData.definition?.traitReward || sourceData.config?.traitRewards || sourceData.config?.traitReward;
            if (!traitRewards) return;

            const traits = Array.isArray(traitRewards) ? traitRewards : [traitRewards];

            traits.forEach(traitDef => {
                const reqCondition = (typeof traitDef === 'object' && traitDef.condition) ? traitDef.condition : 'kill';
                if (reqCondition !== condition) return;

                const traitId = typeof traitDef === 'string' ? traitDef : traitDef.id;
                const base = (typeof traitDef === 'object' && traitDef.chance !== undefined) ? traitDef.chance : 1.0;
                const chance = base < 1 ? Dolos.traitChance(traitId, base, SCAR_TRAITS) : base;   // weighed by Dolos (story/dolos.js)

                if (rng() <= chance) {
                    const entity = partyMember.originalEntity;
                    const currentTraits = entity.traits || [];

                    if (!currentTraits.includes(traitId)) {
                        if (typeof entity.addTrait === 'function') {
                            entity.addTrait(traitId);
                            this._entry(summary, partyMember).traits.push({ id: traitId, bad: SCAR_TRAITS.includes(traitId) });
                            const readableName = traitId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                            messages.push(`${partyMember.name} learned a new trait: ${readableName}!`);
                        } else {
                            console.warn(`Could not add trait ${traitId} to ${partyMember.name}: no addTrait method found.`);
                        }
                    }
                }
            });
        };

        // the last ability each party member used on each enemy: the one a kill is credited to
        const lastBlow = new Map();
        battleLedger.forEach(entry => {
            if (entry.type === 'DEATH') {
                if (entry.killer?.team === 'party' && entry.killed?.team === 'enemy') {
                    tryAwardTrait(entry.killer, entry.killed.originalEntity, 'kill');
                    const blow = lastBlow.get(entry.killed);
                    if (blow && blow.actor === entry.killer) tryAwardTrait(entry.killer, blow.action, 'kill');   // finishing a foe with it
                }
            }
            else if (entry.type === 'ABILITY_USED') {
                if (entry.actor?.team === 'party' && entry.target?.team === 'enemy') lastBlow.set(entry.target, { actor: entry.actor, action: entry.action });
                if (entry.actor?.team === 'party') {
                    tryAwardTrait(entry.actor, entry.action, 'use_ability');
                    if (entry.target?.team === 'enemy') {
                        tryAwardTrait(entry.actor, entry.target.originalEntity, 'use_ability');
                    }
                }
                if (entry.target?.team === 'party') {
                    tryAwardTrait(entry.target, entry.action, 'hit_by_ability');
                    if (entry.actor?.team === 'enemy') {
                        tryAwardTrait(entry.target, entry.actor.originalEntity, 'hit_by_ability');
                    }
                }
            }
            else if (entry.type === 'STATUS_APPLIED') {
                if (entry.actor?.team === 'party' && entry.target?.team === 'enemy') {
                    tryAwardTrait(entry.actor, entry.target.originalEntity, 'apply_status');
                    tryAwardTrait(entry.actor, entry.status, 'apply_status');
                }
                if (entry.actor?.team === 'enemy' && entry.target?.team === 'party') {
                    tryAwardTrait(entry.target, entry.actor.originalEntity, 'receive_status');
                    tryAwardTrait(entry.target, entry.status, 'receive_status');
                }
            }
        });

        if (survive) partyRoster.forEach(partyMember => {
            if (!partyMember.isDead()) {
                enemyRoster.forEach(enemy => {
                    tryAwardTrait(partyMember, enemy.originalEntity, 'survive');
                });
            }
        });

        return messages;
    }
}