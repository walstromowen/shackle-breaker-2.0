// backend/test/skirmish.test.js: `npm test`. The Skirmish before the Panzerian outposts (story/encounters/skirmish.js): an Alterian legion's assault, and
// the party may take them all on, join either side, or watch; the Panzerian Warriors' armour set it can give; allies held in reserve (allySlots).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { createBattleState } from '../../shared/battle/battleState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
WORLD_MAP.ON = false;   // (the lands laid by the climate, mountains by the start)
const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const enc = encounterDefinitions.skirmish;
const decision = (stageId, text) => enc.stages[stageId].decisions.find((d) => d.text.startsWith(text));
const results = (outcomes) => outcomes.flatMap((o) => o.results);
const battleOf = (stageId) => results(enc.stages[stageId].decisions[0].outcomes).find((r) => r.type === 'START_BATTLE').payload;
const ids = (list) => (list || []).map((e) => e.id).sort();

test('the skirmish opens to battle music, with four choices', () => {
    assert.ok(enc && enc.imageSheet === 'encounter_skirmish');
    const clash = enc.stages[enc.initialStage];
    assert.match(clash.bgm, /Battle/i, 'the battle music is playing');
    for (const t of ['Take them all on', 'Join the Alterians', 'Join the Panzerians', 'Let the battle play out']) assert.ok(decision('clash', t), t);
});

test('taking on all of them: one fight against all ten (their XP), and a great reward, a waypoint one time in three', () => {
    const b = battleOf('all_in');
    assert.deepEqual(ids(b.enemies), ['FROSTBITTEN_WARRIOR', 'FROSTBITTEN_WARRIOR', 'FROSTBITTEN_WARRIOR', 'FROZEN_TRAPPER', 'FROZEN_TRAPPER', 'LEGIONARY', 'LEGIONARY', 'LEGIONARY', 'WATCHMAN', 'WATCHMAN']);
    assert.ok(!b.allies, 'nobody on the party\'s side');
    assert.equal(b.afterVictory.encounterId, 'skirmish_all_won');
    const won = encounterDefinitions.skirmish_all_won;
    const outcomes = won.stages[won.initialStage].decisions[0].outcomes;
    const total = outcomes.reduce((s, o) => s + o.weight, 0);
    const withWaypoint = outcomes.filter((o) => o.results.some((r) => r.type === 'GIVE_ITEM' && r.payload.itemId === 'waypoint')).reduce((s, o) => s + o.weight, 0);
    assert.equal(Math.round(100 * withWaypoint / total), 33);
    for (const o of outcomes) {
        assert.ok(!o.results.some((r) => r.type === 'AWARD_XP'), 'the XP is the fight\'s own (ten enemies): an encounter gives none by itself');
        assert.ok(o.results.filter((r) => r.type === 'ROLL_LOOT_TABLE').length >= 2, 'and loot');
        assert.ok(o.results.some((r) => r.type === 'DESTROY_OBJECT'), 'the skirmish is over');
    }
});

test('joining a side: its squad fights beside the party (one on the field, the rest in reserve), and one piece of its armour set is the reward', () => {
    const sides = [
        ['with_alterians', ['LEGIONARY', 'LEGIONARY', 'LEGIONARY', 'WATCHMAN', 'WATCHMAN'], ['FROSTBITTEN_WARRIOR', 'FROZEN_TRAPPER'], 'skirmish_alterian_won', 'artificers_'],
        ['with_panzerians', ['FROSTBITTEN_WARRIOR', 'FROSTBITTEN_WARRIOR', 'FROSTBITTEN_WARRIOR', 'FROZEN_TRAPPER', 'FROZEN_TRAPPER'], ['LEGIONARY', 'WATCHMAN'], 'skirmish_panzerian_won', 'panzerian_'],
    ];
    for (const [stageId, allies, enemyKinds, after, set] of sides) {
        const b = battleOf(stageId);
        assert.deepEqual(ids(b.allies), [...allies].sort(), `${stageId}: the side's squad`);
        assert.equal(b.allySlots, 1);
        assert.deepEqual([...new Set(ids(b.enemies))].sort(), enemyKinds.sort(), `${stageId}: against the other side`);
        assert.equal(b.afterVictory.encounterId, after);
        const won = encounterDefinitions[after];
        const outcomes = won.stages[won.initialStage].decisions[0].outcomes;
        const given = outcomes.map((o) => o.results.filter((r) => r.type === 'GIVE_ITEM').flatMap((r) => r.payload.items.map((it) => it.id)));
        assert.ok(given.every((g) => g.length === 1), `${after}: one piece of the set, never the whole of it`);
        assert.deepEqual(given.flat().sort(), I && Object.keys(I).filter((k) => k.startsWith(set) && I[k].type === 'armor').sort(), `${after}: any one of its five pieces`);
        assert.ok(new Set(outcomes.map((o) => o.weight)).size === 1, 'each as likely');
    }
});

test('letting it play out: one side or the other wins, and the fallen can be searched', () => {
    const watch = decision('clash', 'Let the battle play out');
    const stages = watch.outcomes.map((o) => o.results[0].payload.stageId).sort();
    assert.deepEqual(stages, ['alterians_hold', 'panzerians_hold']);
    assert.equal(watch.outcomes[0].weight, watch.outcomes[1].weight, 'an even chance');
    for (const s of stages) assert.ok(results(enc.stages[s].decisions[0].outcomes).some((r) => r.type === 'ROLL_LOOT_TABLE'));
});

test('the Panzerian Warriors\' armour: tier 3, high physical, wind and ice protection, its icons on the armour sheet', () => {
    const set = ['panzerian_helm', 'panzerian_cuirass', 'panzerian_gauntlets', 'panzerian_greaves', 'panzerian_sabatons'];
    const iron = ['iron_helmet', 'iron_armor', 'iron_gauntlets', 'iron_greaves', 'iron_boots'];
    const sum = (ids, part, key) => ids.reduce((s, id) => s + ((I[id][part] || {})[key] || 0), 0);
    assert.deepEqual(set.map((id) => I[id].slot), ['head', 'torso', 'arms', 'legs', 'feet']);
    for (const id of set) { assert.equal(I[id].tier, 3); assert.equal(I[id].icon.col, 7); }
    for (const t of ['blunt', 'slash', 'pierce']) assert.ok(sum(set, 'defense', t) > sum(iron, 'defense', t), `more ${t} defense than iron`);
    for (const t of ['ice', 'wind']) {
        assert.ok(sum(set, 'defense', t) >= 20 && sum(set, 'resistance', t) >= 0.24, `high ${t} protection`);
        assert.ok(sum(set, 'resistance', t) > 3 * sum(set, 'resistance', 'fire'), `${t} far above the other elements`);
    }
    for (const n of ['helm', 'cuirass', 'gauntlets', 'greaves', 'sabatons']) assert.ok(fs.existsSync(new URL(`../../tools/art/sources/panzerian_${n}.png`, import.meta.url)));
});

test('allies held in reserve (allySlots): only so many on the field; a small party leaves its places to more of them', () => {
    const make = (n) => Array.from({ length: n }, () => EntityFactory.create('LEGIONARY_COMPANION', { level: 3 }));
    const allies = make(3), foes = [EntityFactory.create('WOLF', 3)];
    gameState.party.members = make(3);
    let s = createBattleState(foes, { allies, allySlots: 1 });
    assert.equal(s.activeParty.length, 3);
    assert.equal(s.activeParty.filter((c) => c.isAlly).length, 1, 'a full party: one ally on the field');
    assert.equal(s.partyRoster.filter((c) => c.isAlly).length, 3, 'the others in reserve');
    gameState.party.members = make(1);
    s = createBattleState(foes, { allies, allySlots: 1 });
    assert.equal(s.activeParty.length, 3);
    assert.equal(s.activeParty.filter((c) => c.isAlly).length, 2, 'a party of one: two of them');
    gameState.party.members = make(3);
    s = createBattleState(foes, { allies: allies.slice(0, 1) });
    assert.equal(s.activeParty.filter((c) => !c.isAlly).length, 2, 'without allySlots, as before: Nikolai and two of the party');
});

test('each side\'s own fighters drop pieces of its armour set, now and then', async () => {
    const { LootTableDefinitions: L } = await import('../../shared/items/lootTableDefinitions.js');
    const { ENTITY_DEFINITIONS: E } = await import('../../shared/characters/entityDefinitions.js');
    for (const [who, set] of [['LEGIONARY', 'artificers_'], ['WATCHMAN', 'artificers_'], ['FROSTBITTEN_WARRIOR', 'panzerian_'], ['FROZEN_TRAPPER', 'panzerian_']]) {
        const t = L[E[who].lootTableId];
        const ps = t.items.filter((it) => it.id.startsWith(set));
        assert.equal(ps.length, 5, `${who}: every piece of the set`);
        for (const it of ps) assert.ok(it.dropRate > 0 && it.dropRate <= 0.03, `${who}: ${it.id} rare`);
    }
    assert.notEqual(E.LEGIONARY.lootTableId, 'merchant_drops', 'the legionary has a table of its own');
});

test('the skirmish stands before every outpost\'s gate, and starts when the party comes near', () => {
    assert.equal(D.SKIRMISH.interaction.id, 'skirmish');
    assert.ok(D.SKIRMISH.interaction.triggerRadius >= 3);
    Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: null, castlesBuilt: {} });
    gameState.seed = 11;
    const wm = quiet(() => new WorldManager());
    const F = wm.terrain.castles.outposts;
    let forts = 0;
    for (let ry = -6; ry <= 6; ry++) for (let rx = -6; rx <= 6 && forts < 3; rx++) {
        const site = F._site(rx, ry);
        if (!site) continue;
        forts++;
        quiet(() => { for (let x = Math.floor(site.bx / 16) - 1; x <= Math.floor((site.bx + 64) / 16) + 1; x++) for (let y = Math.floor(site.by / 16) - 1; y <= Math.floor((site.by + 64) / 16) + 1; y++) wm._ensureStructuresSpawned(x, y); });
        const { plan, ox, oy } = F._data(site);
        const at = Object.entries(gameState.world.changes).filter(([, v]) => v === 'SKIRMISH').map(([k]) => k.split(',').map(Number)).filter(([c, r]) => F.siteAt(c, r) === site);
        assert.equal(at.length, 1, `${site.id}: one skirmish`);
        const [c, r] = at[0];
        assert.ok(r > oy + plan.h + 6 && Math.abs(c + 2 - (ox + (plan.w >> 1))) <= 1, `${site.id}: before the gate, beyond the spike walls`);
    }
    assert.ok(forts >= 1);
    for (const k of ['objSkirmish', 'encounter_skirmish']) assert.match(read('frontend/src/main.js'), new RegExp(`${k}:`));
    for (const p of ['frontend/src/assets/mapObjects/objSkirmish.png', 'frontend/src/assets/icons/encounters/skirmish.png']) assert.ok(fs.existsSync(new URL(`../../${p}`, import.meta.url)), p);
});
