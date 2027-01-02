// backend/test/earlygame.test.js: `npm test`. The start of the game is a breather: before act 2 (and in Dolos's respite) an ambush never brings
// more enemies than the party has fighters; a patrol's fight is never more than three; and the first weapon upgrade costs fewer materials.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { SpawnTableFactory, ambushCap, AMBUSH_FAIR } from '../../shared/battle/spawnTableFactory.js';
import { capPatrolFight, patrolEncounterIds, MAX_PATROL_ENEMIES } from '../../shared/world/patrols.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { events } from '../../shared/core/eventBus.js';

test('before act 2, and in Dolos\'s respite, an ambush never outnumbers the party\'s fighters', () => {
    for (const f of [1, 2, 3]) {
        assert.equal(ambushCap(f, 1, 'calm'), f, `act 1, ${f} fighters`);
        assert.equal(ambushCap(f, 1, 'gaze'), f, 'whatever Dolos is doing');
        assert.equal(ambushCap(f, 3, 'respite'), f, `act 3 in his respite, ${f} fighters`);
        assert.equal(ambushCap(f, 2, 'calm'), Infinity, 'from act 2, out of his respite: the usual roll');
    }
    assert.equal(AMBUSH_FAIR.untilAct, 2);
    // the real roll, in act 1: a lone fighter meets one at a time, on every difficulty
    const saved = gameState.milestones;
    gameState.milestones = [];
    for (const difficulty of ['easy', 'normal', 'hard', 'nightmare']) for (const fighters of [1, 2]) for (let i = 0; i < 60; i++) {
        const n = SpawnTableFactory.generateBattle('plains_battles_day', difficulty, { fighters, ambush: true }).enemies.length;
        assert.ok(n >= 1 && n <= fighters, `${difficulty}, ${fighters} fighter(s): ${n} enemies`);
    }
    gameState.milestones = saved;
});

test('an act 1 ambush, and an outnumbered one, is never above the party\'s level', () => {
    const saved = gameState.milestones; gameState.milestones = [];
    const r = Math.random; Math.random = () => 0.01;   // every table's chance of a level or two higher comes up
    try {
        for (const fighters of [1, 3]) for (const t of ['plains_battles_day', 'snowy_mountains_battles_day', 'desert_battles_day']) {
            const m = SpawnTableFactory.generateBattle(t, 'normal', { fighters, ambush: true });
            for (const e of m.enemies) assert.ok(!(e.levelOffset > 0), `${t}, ${fighters} fighter(s): ${e.id} +${e.levelOffset}`);
        }
    } finally { Math.random = r; gameState.milestones = saved; }
});

test('a patrol\'s fight is never more than three, whatever its encounter names and Dolos adds', () => {
    assert.equal(MAX_PATROL_ENEMIES, 3);
    for (const id of ['LEGIONARY_PATROL', 'FROZEN_TRAPPER_PATROL', 'FROSTBITTEN_WARRIOR_PATROL', 'BEAR_PATROL', 'ARC_KNIGHT_PATROL']) {
        assert.ok(patrolEncounterIds().has(D[id].interaction.id) && patrolEncounterIds().has(D[id].interaction.seenId || D[id].interaction.id), id);
    }
    const five = ['A', 'B', 'C', 'D', 'E'];
    assert.equal(capPatrolFight('legionary_spots_you', five).length, 3);
    assert.equal(capPatrolFight('a_disturbing_sight', five).length, 3);
    assert.equal(capPatrolFight('skirmish', five).length, 5, 'not a patrol: as written');
});

test('the first weapon upgrade (to level 2) costs fewer materials than it did, the same coin', () => {
    const was = { wooden_club: { hard_wood: 4, soft_wood: 6 }, mace: { iron_ingot: 2, hard_wood: 2 }, dagger: { hard_wood: 5, stone: 10, soft_wood: 10, plant_fibers: 15 },
        shortbow: { hard_wood: 5, soft_wood: 10, plant_fibers: 15 }, panzerian_greatsword: { iron_ingot: 3, leather: 2 } };
    for (const [id, old] of Object.entries(was)) {
        const now = I[id].upgradeCosts[2].materials;
        const sum = (m) => Object.values(m).reduce((a, b) => a + b, 0);
        assert.ok(sum(now) < sum(old), `${id}: ${JSON.stringify(now)}`);
        for (const [k, v] of Object.entries(now)) assert.ok(v >= 1 && v <= old[k], `${id}: ${k}`);
    }
    assert.equal(I.dagger.upgradeCosts[2].currency, 50);
});

test('nobody runs from a patrol: the fight of every one that walks a round and sees you has no escape, and an ordinary fight still has', () => {
    const fights = (id) => Object.values(E[id].stages).flatMap((s) => s.decisions || []).flatMap((d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]).flatMap((o) => o.results || []).filter((r) => r.type === 'START_BATTLE');
    const meet = (id, r) => {
        let seen = null; const on = (d) => { seen = d; }; events.on('START_BATTLE', on);
        try { EncounterLogic.resolveResults([r], { id, context: {}, getBgm: () => null, getCurrentStage: () => ({}) }, { getBiomeAt: () => null }); } finally { events.off('START_BATTLE', on); }
        return seen;
    };
    let n = 0;
    for (const id of patrolEncounterIds()) for (const r of fights(id)) { n++; assert.equal(meet(id, r).noEscape, true, id); }
    assert.ok(n >= 14, `${n} fights`);
    // nor from an enemy who stands on the map: whoever they are, whatever the fight itself says; but from what comes out of a thing, yes
    for (const id of ['neighbor_madman', 'neighbor_addict', 'weeping_woman', 'altar_followers', 'suspicious_merchant', 'arc_knight', 'arc_knight_fallen', 'amputator_garrick', 'infernus_sentinel', 'sand_king', 'peculiar_scarecrow', 'hanging_shroud', 'skirmish', 'skirmish_alterian_won', 'iced_patrol', 'north_gate', 'outpost_storm']) {
        assert.ok(fights(id).length, id); for (const r of fights(id)) assert.equal(meet(id, r).noEscape, true, id);
    }
    for (const id of ['bonfire', 'treasure_chest', 'old_gravestone', 'ruined_carriage', 'wild_hunt', 'tracks_in_the_snow']) for (const r of fights(id)) assert.equal(meet(id, r).noEscape, false, id);
    assert.equal(meet('grave_digger', { type: 'START_BATTLE', payload: { enemies: ['WOLF'] } }).noEscape, false);
});
