// backend/test/maulwurf.test.js: `npm test`. The end of act III, in the Panzerian halls (story/encounters/story/maulwurf.js): the enemies of the halls, Jaeger and
// his two Arc Knights on the Great Bridge, the waking of the Maulwurf (its heart, its fire, its water), and the dig.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestSystem } from '../../shared/story/questSystem.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests, settleQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { jaegerBridgeDue, outpostReturnDue, JAEGER_BRIDGE } from '../../shared/story/storyAmbush.js';
import { hallsPeople, snowHouseResidents } from '../../shared/story/heroes.js';
import { isWorldFlag } from '../../shared/story/worldStory.js';
import { ENTITY_DEFINITIONS as FOES } from '../../shared/characters/entityDefinitions.js';
import { LootTableDefinitions as LOOT } from '../../shared/items/lootTableDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { SpawnTableDefinitions as SPAWN } from '../../shared/battle/spawnTableDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';

const log = console.log; console.log = () => {};
test.after(() => { console.log = log; });
const FOUR = ['TIGER', 'BEAST_HANDLER', 'WAR_CONSTRUCT', 'SLAG_FIEND'];
const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const asset = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`)); return !!m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)); };
const reset = (...flags) => {
    gameState.world.changes = {}; gameState.world.isInterior = false; gameState.world.interiorId = null;
    gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    for (const f of flags) ActSystem.grantMilestone(f);
};
const results = (stage) => stage.decisions.flatMap((d) => d.outcomes.flatMap((o) => o.results));
const fightOf = (id, stage) => results(E[id].stages[stage]).find((r) => r.type === 'START_BATTLE').payload;

test('the halls\' enemies are drawn, heard, written of, drop things that exist, and are met there', () => {
    const met = JSON.stringify(SPAWN.halls_battles);
    for (const id of [...FOUR, 'JAEGER_SHACKLED', 'ARC_KNIGHT_ESCORT']) {
        const d = FOES[id];
        for (const key of [d.spritePortrait, d.crySound, d.deathSound]) assert.ok(asset(key), `${id}: ${key}`);
        assert.ok(LOOT[d.lootTableId], d.lootTableId);
        for (const i of LOOT[d.lootTableId].items || []) if (i.id) assert.ok(ItemDefinitions[i.id], i.id);
        if (FOUR.includes(id)) assert.ok(met.includes(`"${id}"`), `${id} is met in the halls`);
    }
    assert.deepEqual(SPAWN.halls_battles.pools.flatMap((p) => p.members.map((m) => m.id)).sort(), [...FOUR].sort(), 'and nobody else');
    // the scorched vagrants keep to the desert: its sand, its caves and its castle
    for (const [t, d] of Object.entries(SPAWN)) if (JSON.stringify(d).includes('SCORCHED_VAGRANT')) assert.match(t, /^(desert|sand_castle)_/);
});

test('Jaeger stands across the Great Bridge, whichever way it is crossed, until he is beaten; his knights fall with him', () => {
    reset();
    const mid = (JAEGER_BRIDGE.r0 + JAEGER_BRIDGE.r1) >> 1;
    assert.ok(jaegerBridgeDue('PANZERIAN_HALLS_INTERIOR', 0, mid));
    assert.ok(!jaegerBridgeDue('PANZERIAN_HALLS_INTERIOR', 0, JAEGER_BRIDGE.r1 + 1) && !jaegerBridgeDue('SNOWY_MOUNTAINS', 0, mid));
    const f = fightOf('jaeger_bridge', 'draw');
    assert.deepEqual(f.enemies.map((e) => e.id || e), ['JAEGER_SHACKLED', 'ARC_KNIGHT_ESCORT', 'ARC_KNIGHT_ESCORT']);
    assert.ok(f.noEscape && f.afterVictory.encounterId === 'jaeger_bridge_won');
    assert.equal(FOES.ARC_KNIGHT_ESCORT.fallsWith, 'JAEGER_SHACKLED');
    assert.ok(FOES.JAEGER_SHACKLED.tags.includes('BOSS') && !FOES.ARC_KNIGHT_ESCORT.tags.includes('BOSS'));
    ActSystem.grantMilestone('jaeger_halls_won');
    assert.ok(!jaegerBridgeDue('PANZERIAN_HALLS_INTERIOR', 0, mid));
});

test('the bridge runs over open floor from the hall to the hangar: no way round him', () => {
    reset();
    gameState.world.isInterior = true; gameState.world.interiorId = '40_12';
    const g = InteriorFactory.create(777, 'PANZERIAN_HALLS', '40_12');
    for (let r = JAEGER_BRIDGE.r0; r <= JAEGER_BRIDGE.r1; r++) for (let c = -40; c <= 40; c++) {
        if (g._walkable(c, r)) assert.ok(c >= JAEGER_BRIDGE.c0 && c <= JAEGER_BRIDGE.c1, `${c},${r}`);
    }
});

test('every halls has its great forge and cistern, and room for the story\'s people, all of it within reach', () => {
    for (const seed of [777, 1, 2024, 90210]) {
        reset();
        gameState.world.isInterior = true; gameState.world.interiorId = '40_12';
        const g = InteriorFactory.create(seed, 'PANZERIAN_HALLS', '40_12');
        assert.ok(g.forge && g.cistern, `seed ${seed}`);
        assert.equal(g.getObjectIdAt(g.forge.c, g.forge.r), 'HALLS_FORGE');
        assert.equal(g.getObjectIdAt(g.cistern.c, g.cistern.r), 'HALLS_CISTERN');
        const spots = Object.values(g.spots);
        assert.equal(new Set(spots.map(String)).size, 5);
        assert.ok(g._reachable([[g.forge.c + 1, g.forge.r + 1], [g.cistern.c + 1, g.cistern.r + 1], ...spots]), `seed ${seed}`);
        assert.equal(g.storyObjects().size, 0, 'nobody there yet');
        for (const f of ['jaeger_halls_won', 'nikoli_down', 'maulwurf_heart', 'jaeger_spared', 'maulwurf_awake']) ActSystem.grantMilestone(f);
        assert.equal(g.storyObjects().get(g.spots.GATEWAY.join(',')), 'JAEGER_HALLS');
        assert.equal(g.storyObjects().size, 4);
        ActSystem.grantMilestone('dig_done');
        assert.equal(g.storyObjects().get(`${g.maulwurf.c},${g.maulwurf.r}`), 'MAULWURF_TUNNEL');
        // whoever stands there leaves the machine and the way on open
        const blocked = [...g.storyObjects().keys()].filter((k) => k !== `${g.maulwurf.c},${g.maulwurf.r}`);
        blocked.forEach((k) => g.decorCells.add(k));
        assert.ok(g._reachable(g._targets()), `seed ${seed}: with them standing there`);
    }
});

test('who is where: Jaeger by the machine, Nikolai down to it, then all of them, and the outpost empty', () => {
    reset('council_held', 'kraken_slain');
    assert.deepEqual(hallsPeople(), {});
    ActSystem.grantMilestone('jaeger_halls_won');
    assert.deepEqual(hallsPeople(), { JAEGER: 'JAEGER_HALLS' });
    ActSystem.grantMilestone('nikoli_down');
    assert.equal(hallsPeople().NIKOLI, 'NIKOLI_HALLS');
    assert.ok(!snowHouseResidents().some((id) => /NIKOLI/.test(id)));
    ActSystem.grantMilestone('jaeger_dead');
    assert.ok(!Object.values(hallsPeople()).includes('JAEGER_HALLS'));
    ActSystem.grantMilestone('maulwurf_awake');
    assert.deepEqual(hallsPeople(), { NIKOLI: 'NIKOLI_HALLS', MENTORAS: 'HOODED_STRANGER_NPC', CODEY: 'CODEY_NPC' });
    assert.deepEqual(snowHouseResidents(), []);
    for (const id of Object.values(hallsPeople())) assert.ok(E[D[id].interaction.id]);
});

test('Nikolai is fetched only once both the Maulwurf and Jaeger have been met', () => {
    reset('maulwurf_found');
    assert.ok(!outpostReturnDue(0, 0));
    assert.ok(results(E.outpost_return.stages.down).some((r) => r.payload && r.payload.id === 'nikoli_down'));
});

test('the brothers: every answer gives the heart; Jaeger lives or dies as he is told', () => {
    reset('jaeger_halls_won', 'nikoli_down');
    const S = E.nikoli_halls;
    assert.equal(S.initialStage(), 'face');
    const walk = (id, seen = new Set(), got = new Set()) => {
        if (seen.has(id) || id === 'need_n1') return got;
        seen.add(id);
        for (const r of results(S.stages[id])) { if (r.type === 'GRANT_MILESTONE') got.add(r.payload.id); if (r.type === 'ADVANCE_STAGE') walk(r.payload.stageId, seen, got); }
        return got;
    };
    assert.deepEqual([...walk('spare_n1')].sort(), ['jaeger_spared', 'maulwurf_heart']);
    assert.deepEqual([...walk('choose')].sort(), ['jaeger_spared', 'maulwurf_heart']);
    assert.deepEqual([...walk('mercy')].sort(), ['jaeger_dead', 'maulwurf_heart']);
});

test('fire and water are only taken when the boiler wants them, and then the Maulwurf wakes', () => {
    reset('kraken_slain', 'darius_slain', 'council_held', 'friends_met', 'maulwurf_found', 'jaeger_halls_won', 'nikoli_down');
    gameState.quests.completed.push('shackled1', 'shackled2', 'shackled3', 'shackled_knight', 'shackled_altar', 'shackled7', 'shackled8', 'shackled_sands', 'codey_cape', 'stranger_fort', 'codey1', 'codey3');
    assert.equal(E.great_forge.initialStage(), 'burning');
    assert.equal(E.halls_cistern.initialStage(), 'cold');
    assert.equal(E.maulwurf.initialStage(), 'plates');
    ActSystem.grantMilestone('maulwurf_heart');
    assert.equal(E.great_forge.initialStage(), 'reach');
    assert.equal(E.halls_cistern.initialStage(), 'kneels');
    assert.equal(fightOf('great_forge', 'master').afterVictory.encounterId, 'great_forge_won');
    assert.equal(fightOf('halls_cistern', 'order').afterVictory.encounterId, 'halls_cistern_won');
    ActSystem.grantMilestone('maulwurf_fire');
    assert.equal(E.great_forge.initialStage(), 'burning');
    assert.equal(E.nikoli_halls.initialStage(), 'water_n1');
    ActSystem.grantMilestone('maulwurf_water');
    assert.equal(E.maulwurf.initialStage(), 'wake');
    ActSystem.grantMilestone('maulwurf_awake');
    assert.equal(E.maulwurf.initialStage(), 'board');
    assert.equal(E.hooded_stranger.initialStage(), 'awake_m');
    assert.equal(E.codey.initialStage(), 'below');
});

test('the dig is three fights with no way out and no rest between, and ends in the rift (or, in a world with no Namuh, at the steps)', () => {
    let at = ['maulwurf', 'claws'], fights = 0;
    const next = { dig_kennels: 'lever_n1', dig_engines: 'walled' };
    while (at) {
        const f = fightOf(...at);
        assert.ok(f.noEscape && f.allies.length, at[0]);
        for (const e of [...f.enemies, ...f.allies]) assert.ok(FOES[e.id || e], e.id || e);
        fights++;
        const id = f.afterVictory.encounterId;
        at = next[id] ? [id, next[id]] : null;
        if (!at) assert.equal(id, 'dig_deep');
    }
    assert.equal(fights, 3);
    assert.ok(results(E.dig_deep.stages.land).some((r) => r.type === 'TRAVEL' && r.payload.to === 'NAMUH'));
    assert.ok(results(E.dig_deep.stages.steps_m2).some((r) => r.payload && r.payload.id === 'dig_done'));
});

test('the quests lead from one to the next, and a save that had found the Maulwurf already is given the waking', () => {
    assert.ok(Q.the_maulwurf.rewards.quests.includes('waking_the_maulwurf') && Q.waking_the_maulwurf.rewards.quests.includes('the_dig'));
    for (const id of ['waking_the_maulwurf', 'the_dig']) {
        assert.ok(STORY_QUESTS.has(id) && Q[id].autoComplete);
        for (const o of Q[id].objectives) assert.ok(isWorldFlag(o.targetId), o.targetId);
        for (const i of Q[id].rewards.items) assert.ok(ItemDefinitions[i.id], i.id);
    }
    reset('halls_gate_open', 'maulwurf_found');
    gameState.quests.completed.push('the_maulwurf');
    QuestSystem.init();
    retireQuests(gameState);
    assert.ok(gameState.quests.active.waking_the_maulwurf);
    for (const o of Q.waking_the_maulwurf.objectives) { ActSystem.grantMilestone(o.targetId); QuestModel.noteMilestone(gameState, o.targetId); }
    settleQuests(gameState);
    assert.ok(gameState.quests.completed.includes('waking_the_maulwurf') && gameState.quests.active.the_dig);
});

test('nobody says whose voice it is', () => {
    for (const [id, e] of Object.entries(E)) {
        if (!/maulwurf|jaeger_|dig_|halls_|great_forge|outpost_return/.test(id)) continue;
        for (const [k, s] of Object.entries(e.stages)) assert.ok(!/dolos|shackled|insight/i.test(String(s.text)), `${id}.${k}`);
    }
});
