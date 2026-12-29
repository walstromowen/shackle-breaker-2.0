// backend/test/ruinedcarriage.test.js: `npm test`. The Ruined Carriage on the plains: a 2 x 3 wreck with its own band in the plains' spawn list, an
// encounter that can make the party rich (a large purse, the strongbox, a merchant's goods) or bring a herd of shackled steeds down on it, and the
// Shmindolyn's Draught found in it, which eases a character's corruption (and Kurtus's Brew, which now forgets a trait).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { LootTableDefinitions as L } from '../../shared/items/lootTableDefinitions.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { SCAR_TRAITS } from '../../shared/abilities/abilityTraits.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const E = encounterDefinitions.ruined_carriage;
const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const fileOf = (key) => { const m = main.match(new RegExp(`${key}: '([^']+)'`)); return m && new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url); };
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const all = (o, acc = []) => { if (Array.isArray(o)) o.forEach(x => all(x, acc)); else if (o && typeof o === 'object') { if (o.type) acc.push(o); Object.values(o).forEach(v => all(v, acc)); } return acc; };
const decision = (stage, re) => E.stages[stage].decisions.find(d => re.test(d.text));

test('a 2 x 3 wreck with broken wheels: its art, a looted look, and its own band on the plains', async () => {
    for (const id of ['RUINED_CARRIAGE', 'RUINED_CARRIAGE_LOOTED']) {
        assert.equal(M[id].width, 2); assert.equal(M[id].height, 3);
        assert.deepEqual(M[id].hitbox, { xOffset: 0, yOffset: -2, w: 2, h: 3 }, `${id}: solid over both tiles of all three rows`);
        assert.ok(fs.existsSync(fileOf(M[id].sheet)), `${id}: its picture is a real file`);
        const png = fs.readFileSync(fileOf(M[id].sheet));
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [64, 96], `${id}: 2 x 3 tiles of 32 px`);
    }
    assert.deepEqual(M.RUINED_CARRIAGE.interaction, { type: 'ENCOUNTER', id: 'ruined_carriage' });
    assert.ok(!M.RUINED_CARRIAGE_LOOTED.interaction, 'an emptied wreck has nothing more to give');
    assert.ok(fs.existsSync(fileOf('encounter_ruined_carriage')));
    // its band does not overlap any other band of the same plains list
    const lists = Object.values(BIOME_DEFINITIONS.PLAINS.mapObjects).filter(Array.isArray);
    const list = lists.find(l => l.some(r => r.id === 'RUINED_CARRIAGE'));
    assert.ok(list, 'the plains spawn it');
    const band = (r) => [r.rangeStart ?? 0, r.chance];
    const [a0, a1] = band(list.find(r => r.id === 'RUINED_CARRIAGE'));
    assert.ok(a1 - a0 > 0 && a1 - a0 <= 0.001, 'rare');
    for (const r of list) if (r.id !== 'RUINED_CARRIAGE' && r.rangeStart !== undefined) {
        const [b0, b1] = band(r);
        assert.ok(a1 <= b0 || b1 <= a0, `no overlap with ${r.id || r.pool}`);
    }
});

test('searching or prying can make the party rich: a large purse, the strongbox, a merchant\'s goods; looted, the wreck stays empty', () => {
    const coins = all(E).filter(r => r.type === 'MODIFY_CURRENCY').map(r => r.payload.amount);
    assert.ok(coins.length >= 3 && coins.every(a => a >= 250), `large sums: ${coins}`);
    assert.ok(all(E.stages.found_valuables).some(r => r.type === 'ROLL_LOOT_TABLE' && r.payload.lootTableId === 'ruined_carriage_valuables'));
    for (const it of L.ruined_carriage_valuables.items) assert.ok(I[it.id], `${it.id} is a real item`);
    for (const s of ['found_gold', 'found_valuables', 'strongbox_open']) {
        for (const o of E.stages[s].decisions[0].outcomes) {
            assert.ok(o.results.some(r => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'RUINED_CARRIAGE_LOOTED'), `${s}: the wreck is left empty`);
        }
    }
});

test('a bad search, a noisy strongbox or a snapped finger brings the herd, and so does hunting it; beaten, the wagon is searched at leisure', () => {
    const search = decision('discovery', /Search the wagon bed/);
    assert.equal(search.attribute, 'dexterity');
    assert.ok(search.failureOutcomes.some(o => o.results.some(r => r.payload && r.payload.stageId === 'steeds')));
    const pry = decision('discovery', /Pry open the strongbox/);
    assert.equal(pry.attribute, 'strength');
    assert.equal(pry.failureOutcomes[0].results[0].payload.stageId, 'strongbox_noise');
    assert.equal(decision('discovery', /Hunt down the herd/).outcomes[0].results[0].payload.stageId, 'hunt');
    for (const s of ['steeds', 'strongbox_noise', 'bone_snap', 'hunt']) {
        const fights = all(E.stages[s]).filter(r => r.type === 'START_BATTLE');
        assert.ok(fights.length >= 2, `${s}: the herd's size varies`);
        for (const f of fights) {
            assert.ok(f.payload.enemies.length >= 2 && f.payload.enemies.every(e => e === 'SHACKLED_STEED'), `${s}: a party of shackled steeds`);
            assert.ok(f.payload.bgm);
            assert.equal(f.payload.afterVictory.encounterId, 'ruined_carriage_cleared', `${s}: won, the wagon is the party's`);
        }
    }
    const cleared = encounterDefinitions.ruined_carriage_cleared;
    assert.equal(cleared.initialStage, 'cleared');
    assert.ok(cleared.stages.cleared.decisions.every(d => d.type !== 'skill_check'), 'nobody left to hear: no rolls');
    assert.ok(!all(cleared.stages.cleared).some(r => r.type === 'START_BATTLE'));
});

test('the dead man: any ring there is in the game (the carriage is then empty), and a journal that starts Cursed Populace', () => {
    const ring = decision('body', /ring off his hand/);
    assert.equal(ring.attribute, 'dexterity');
    const rings = Object.keys(I).filter((id) => I[id].type === 'accessory' && /\b(ring|signet)$/i.test(I[id].name));
    assert.ok(rings.length >= 7 && ['nobles_ring', 'royal_guards_signet', 'poisonous_ring', 'burning_ring', 'frozen_ring', 'gusting_ring', 'shocking_ring'].every((id) => rings.includes(id)));
    for (const finds of [ring.successOutcomes, decision('body_loose', /Slip the ring/).outcomes, ...encounterDefinitions.ruined_carriage_cleared.stages.cleared.decisions.filter((d) => /dead man/.test(d.text)).map((d) => d.outcomes)]) {
        assert.deepEqual(finds.map((o) => o.results[0].payload.stageId).sort(), rings.map((id) => `ring_${id}`).sort());
        assert.equal(new Set(finds.map((o) => o.weight)).size, 1, 'each as likely as the next');
    }
    const seen = new Set();
    for (const item of rings) {
        const st = E.stages[`ring_${item}`], rs = all(st);
        assert.ok(rs.some(r => r.type === 'GIVE_ITEM' && r.payload.itemId === item), item);
        assert.ok(rs.some(r => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'RUINED_CARRIAGE_LOOTED'), `${item}: picked clean`);
        assert.equal(st.image.sheet, 'poses_carriage', `${item}: its own picture`);
        seen.add(st.text + st.image.col);
    }
    assert.equal(seen.size, rings.length, 'each its own words and picture');
    assert.equal(ring.failureOutcomes[0].results[0].payload.stageId, 'bone_snap');
    const journal = decision('body', /journal/);
    assert.deepEqual(journal.conditions, [{ type: 'quest_not_started', id: 'cursed_populace' }], 'only until the quest is taken up');
    assert.equal(EncounterLogic.checkConditions(journal, {}), true);
    const starts = all(E.stages.journal).filter(r => r.type === 'START_QUEST');
    assert.deepEqual(starts.map(r => r.payload.questId), ['cursed_populace']);
    assert.ok(!all(E.stages.journal).some(r => r.type === 'REPLACE_OBJECT'), 'the journal is a bonus: the carriage keeps its loot');
});

test('a carriage visited again and again: no stage only informs and sends the party back, and nothing that failed takes a choice away but the snapped ring', () => {
    for (const [id, s] of Object.entries(E.stages)) {
        const leads = all(s).filter(r => r.type === 'ADVANCE_STAGE').map(r => r.payload.stageId);
        assert.ok(!leads.includes('discovery'), `${id}: never back to the start`);
        assert.ok(!all(s).some(r => r.type === 'SET_CONTEXT_FLAG'), `${id}: no flags that hide a choice later`);
        for (const d of s.decisions) for (const c of d.conditions || []) assert.ok(!/^context_flag/.test(c.type), `${id}: "${d.text}" is never blocked by a flag`);
        // the one exception: the dead man's stuck ring, which snapped a finger, is not tried again (variety.test.js)
        for (const d of s.decisions) if (d.unlessKept) assert.equal(d.unlessKept, 'ring_snapped', `${id}: "${d.text}"`);
    }
    // the same rule at the treasure chest: a failure ends the visit (or springs a trap), a key found nearby opens it there and then
    const chest = encounterDefinitions.treasure_chest;
    for (const [id, s] of Object.entries(chest.stages)) {
        if (id === 'discovery') continue;
        assert.ok(!all(s).some(r => r.type === 'ADVANCE_STAGE' && r.payload.stageId === 'discovery'), `chest ${id}: never back to a shorter list`);
    }
    assert.ok(!all(chest).some(r => r.type === 'SET_CONTEXT_FLAG'));
    assert.ok(all(chest.stages.found_key).some(r => r.type === 'ADVANCE_STAGE' && r.payload.stageId === 'opened_chest'));
});

test('the Shmindolyn\'s Draught: found in the carriage, it takes back the Insight learned last and the corruption it cost; kept when there is none, or on the shackled', async () => {
    const { CorruptionSystem } = await import('../../shared/characters/corruptionSystem.js');
    const item = I.shmindolyns_draught;
    assert.equal(item.type, 'consumable');
    assert.equal(item.useAbility, 'shmindolyns_draught');
    assert.deepEqual(item.usability, ['overworld']);
    assert.equal(A.shmindolyns_draught.context, 'overworld');
    assert.ok(all(E.stages.strongbox_open).some(r => r.type === 'GIVE_ITEM' && r.payload.itemId === 'shmindolyns_draught'), 'always in the strongbox');
    assert.ok(L.ruined_carriage_valuables.items.some(i => i.id === 'shmindolyns_draught'), 'and among the merchant\'s goods');

    const hero = quiet(() => EntityFactory.create('HUMANOID', { name: 'Aldric', traits: ['quick', 'frail'], attributes: { intelligence: 14, attunement: 14 } }));
    const read = (el) => quiet(() => AbilitySystem.execute(`read_insight_${el}`, hero, hero, { context: 'overworld' }));
    const drink = () => quiet(() => AbilitySystem.execute('shmindolyns_draught', hero, hero, { context: 'overworld' }));
    assert.equal(drink().success, false, 'nothing learned: the draught is not spent');
    read('fire'); read('wind'); read('wind');
    assert.deepEqual(hero.state.insights, { fire: 1, wind: 2 });
    const before = CorruptionSystem.valueOf(hero);
    assert.ok(drink().success);
    assert.deepEqual(hero.state.insights, { fire: 1, wind: 1 }, 'the last one learned: wind, rank 2');
    assert.equal(CorruptionSystem.valueOf(hero), before - 4, 'and rank 2\'s corruption back');
    assert.ok(!hero.abilities.some(a => a.id === 'downwind'), 'its spell is forgotten with it');
    drink(); drink();
    assert.deepEqual(hero.state.insights, {});
    assert.equal(CorruptionSystem.valueOf(hero), 0);
    assert.deepEqual([...hero.traits], ['quick', 'frail'], 'traits are not its business');
    read('fire');
    CorruptionSystem.shackle(hero);
    assert.equal(drink().success, false, 'it cannot reach the shackled');
});

test('Kurtus\'s Brew: 1 HP always; Enraged in a fight; outside one, the last trait gained is forgotten, good or bad', async () => {
    const brew = A.brew_of_madness;
    assert.ok(brew.statusEffects.every(s => s.battleOnly), 'Enraged only in a fight');
    const hero = quiet(() => EntityFactory.create('HUMANOID', { name: 'Brenna', traits: ['frail', 'quick'] }));
    const drink = (ctx) => quiet(() => AbilitySystem.execute('brew_of_madness', hero, hero, ctx));
    drink({ context: 'overworld' });
    assert.equal(hero.hp, 1);
    assert.deepEqual([...hero.traits], ['frail'], 'the last one, though it was a good one');
    drink({ context: 'overworld' });
    assert.deepEqual([...hero.traits], []);
    const fighter = quiet(() => EntityFactory.create('HUMANOID', { name: 'Cato', traits: ['tough'] }));
    quiet(() => AbilitySystem.execute('brew_of_madness', fighter, fighter, {}));
    assert.deepEqual([...fighter.traits], ['tough'], 'in a fight nothing is forgotten');
    assert.ok((fighter.statusEffects || []).some(s => s.id === 'enraged'), 'and the drinker is Enraged');
});
