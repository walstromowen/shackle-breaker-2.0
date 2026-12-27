// backend/test/namuh.test.js: `npm test`. Act IV, in Namuh (story/encounters/story/namuh.js, world/namuhSites.js): the glacier's hollows, the places and the
// ways between them, the fall out of the dig and the way back out, and the story from the wreck to the other side of the glass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests, settleQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { namuhPeople, hallsPeople } from '../../shared/story/heroes.js';
import { namuhDue } from '../../shared/story/storyAmbush.js';
import { isWorldFlag } from '../../shared/story/worldStory.js';
import { ENTITY_DEFINITIONS as FOES } from '../../shared/characters/entityDefinitions.js';
import { LootTableDefinitions as LOOT } from '../../shared/items/lootTableDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { AbilityDefinitions } from '../../shared/abilities/abilityDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { namuhPlaces, inNamuh, NAMUH_LABEL } from '../../shared/world/namuhSites.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const log = console.log; console.log = () => {};
test.after(() => { console.log = log; });
const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const bestiary = fs.readFileSync(new URL('../../shared/story/bestiary.js', import.meta.url), 'utf8');
const asset = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`)); return !!m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)); };
const world = (seed) => { gameState.seed = seed; return new WorldManager(); };
const reset = (...flags) => {
    Object.assign(gameState.world, { changes: {}, isInterior: false, interiorId: null, guided: true, markers: [] });
    gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    for (const f of flags) ActSystem.grantMilestone(f);
};
const ACTS = ['darius_slain', 'kraken_slain', 'council_held'];
const results = (stage) => stage.decisions.flatMap((d) => d.outcomes.flatMap((o) => o.results));
const first = (e) => (typeof e.initialStage === 'function' ? e.initialStage() : e.initialStage);
const IDS = Object.values(E).filter((e) => /^namuh_|_namuh$|^glass_hands$|^maulwurf_wreck$/.test(e.id)).map((e) => e.id);
/* every ending of an encounter from where it opens now: the milestones on the way there and what it ends with */
function endings(id, from = first(E[id])) {
    const out = [];
    const go = (stage, got, seen) => {
        if (seen.includes(stage)) return;
        for (const d of E[id].stages[stage].decisions) {
            if (!EncounterLogic.checkConditions(d)) continue;
            const r = d.outcomes[0].results, all = [...got, ...r.filter((x) => x.type === 'GRANT_MILESTONE').map((x) => x.payload.id)], on = r.find((x) => x.type === 'ADVANCE_STAGE');
            if (on) go(on.payload.stageId, all, [...seen, stage]); else out.push({ got: all, last: r.find((x) => ['START_BATTLE', 'TRAVEL', 'END_ENCOUNTER'].includes(x.type)) });
        }
    };
    go(from, [], []);
    return out;
}

test('every scene holds together: its stages exist and are reached, its pictures and its milestones are real', () => {
    assert.ok(IDS.length >= 18, IDS.join());
    for (const id of IDS) {
        const e = E[id], names = Object.keys(e.stages), openers = typeof e.initialStage === 'function' ? [...String(e.initialStage).matchAll(/"(\w+)"/g)].map((m) => m[1]).filter((s) => names.includes(s)) : [e.initialStage], met = new Set(openers);
        for (const s of met) for (const r of results(e.stages[s])) if (r.type === 'ADVANCE_STAGE') { assert.ok(e.stages[r.payload.stageId], `${id}: ${s} to ${r.payload.stageId}`); met.add(r.payload.stageId); }
        assert.deepEqual(names.filter((n) => !met.has(n)), [], `${id}: never reached`);
        assert.ok(asset(e.imageSheet), `${id}: ${e.imageSheet}`);
        for (const [n, s] of Object.entries(e.stages)) {
            if (s.image && s.image.sheet) assert.ok(asset(s.image.sheet), `${id} ${n}: ${s.image.sheet}`);
            assert.ok(!/dolos|\binsight\b|jacob is/i.test(s.text), `${id} ${n}: that is not told yet`);
            for (const r of results(s)) {
                if (r.type === 'GRANT_MILESTONE') assert.ok(isWorldFlag(r.payload.id), r.payload.id);
                if (r.type === 'START_BATTLE') {
                    for (const f of [...r.payload.enemies, ...r.payload.allies]) assert.ok(FOES[f.id || f], f.id || f);
                    assert.ok(E[r.payload.afterVictory.encounterId] && r.payload.noEscape, id);
                }
            }
        }
    }
});

test('the people and the things of Namuh are drawn, heard and written of, and drop what exists', () => {
    for (const id of ['NAMUH_SHADOW', 'NAMUH_SHADOW_THIRST', 'NAMUH_WARDEN', 'NAMUH_ELDER', 'NAMUH_CHILD', 'CODEY_ALLY']) {
        const d = FOES[id];
        for (const key of [d.spriteOverworld, d.spritePortrait, d.crySound, d.deathSound]) assert.ok(asset(key), `${id}: ${key}`);
        for (const a of d.abilities || []) assert.ok(AbilityDefinitions[a], `${id}: ${a}`);
        if (!d.lootTableId || !/namuh/.test(d.lootTableId)) continue;
        for (const i of LOOT[d.lootTableId].items) assert.ok(ItemDefinitions[i.id], i.id);
        assert.match(bestiary, new RegExp(`\\b${id}: '`), id);
    }
    for (const [id, d] of Object.entries(D)) if (/NAMUH|GLASS_HANDS|WRECK/.test(id) && !/WAYPOINT/.test(id)) { if (d.sheet) assert.ok(asset(d.sheet), id); assert.ok(E[d.interaction.id], `${id}: ${d.interaction.id}`); }
});

test('the dig ends in the rift, and act IV begins; a world with no Namuh in it still stops at the steps', () => {
    reset(...ACTS);
    assert.equal(ActSystem.getAct(), 3);
    assert.equal(ActSystem.getEnemyLevelOffset(), 2);
    const [out] = endings('dig_deep');
    assert.deepEqual([out.got, out.last.payload.to], [['dig_done', 'namuh_reached'], 'NAMUH_WRECK']);
    assert.ok(results(E.dig_deep.stages.fall).some((r) => r.type === 'START_QUEST' && r.payload.questId === 'the_wrong_side'));
    const r = EncounterLogic.resolveResults([{ type: 'TRAVEL', payload: { to: 'NAMUH_WRECK' } }], { context: {} }, null);
    assert.deepEqual([r.shouldEndEncounter, r.endEncounterPayload], [true, { travel: 'NAMUH_WRECK' }]);
    for (const f of out.got) ActSystem.grantMilestone(f);
    assert.equal(ActSystem.getAct(), 4);
    assert.deepEqual(Object.keys(hallsPeople()), []);
    assert.equal(first(E.maulwurf_tunnel), 'follow');
    reset(...ACTS);
    gameState.world.guided = false;
    assert.deepEqual(endings('dig_deep').map((e) => [e.got, e.last.type]), [[['dig_done'], 'END_ENCOUNTER']]);
    assert.equal(first(E.maulwurf_tunnel), 'mouth');
    reset(...ACTS, 'dig_done');
    gameState.quests.completed = ['the_dig'];
    retireQuests(gameState);
    assert.ok(gameState.quests.active.the_wrong_side, 'a save from before is sent down the tunnel');
});

test('from the wreck to the other side of the glass: each scene springs where and when it should, and each step finishes', () => {
    reset(...ACTS, 'dig_done', 'namuh_reached');
    const w = world(777), p = namuhPlaces(w.terrain), at = (q, d = 2) => [q[0] + d, q[1] + d], pin = () => getMarkers().filter((m) => m.label === NAMUH_LABEL).map((m) => [m.col, m.row]);
    const step = (q) => namuhDue('NAMUH_WASTES', ...at(q)), play = (id, pick = 0) => { for (let i = 0; i < 6 && id; i++) { const e = endings(id)[i ? 0 : pick]; e.got.forEach((f) => { ActSystem.grantMilestone(f); QuestModel.noteMilestone(gameState, f); }); id = e.last.type === 'START_BATTLE' ? e.last.payload.afterVictory.encounterId : null; } w.noticeNamuh(); settleQuests(gameState); };
    w.noticeNamuh();
    QuestModel.startQuest(gameState, 'the_wrong_side');
    assert.equal(step(p.wreck.land), 'namuh_arrival');
    assert.deepEqual(namuhPeople().wreck.length, 3);
    play('namuh_arrival');
    assert.deepEqual(pin(), [p.village.well]);
    assert.equal(step(p.hollow.fire), null);
    assert.equal(step(p.village.well), 'namuh_village');
    play('namuh_village');
    assert.ok(gameState.quests.active.no_one_raises_a_voice);
    assert.equal(first(E.namuh_well), 'not_yet');
    play('namuh_hearth'); play('namuh_slate');
    assert.equal(first(E.namuh_well), 'rope');
    const lie = () => p.village.burnt.map((c) => w._storyObjects().get(c.join())).filter(Boolean).length;
    assert.ok(p.village.burnt.length >= 2 && lie() === p.village.burnt.length);
    play('namuh_well');
    assert.equal(lie(), 0, 'they have got up');
    assert.ok(gameState.quests.active.the_ones_who_stayed);
    assert.deepEqual(pin(), [p.hollow.fire]);
    assert.equal(step(p.hollow.fire), 'namuh_hollow');
    play('namuh_hollow');
    assert.deepEqual([first(E.namuh_elder), first(E.namuh_well)], ['waits', 'lamp']);
    play('namuh_well');
    assert.equal(first(E.namuh_well), 'lit');
    assert.equal(lie(), p.village.burnt.length, 'and are back');
    assert.equal(w._storyObjects().get(p.village.well.join()), 'NAMUH_WELL_LIT');
    assert.equal(step(p.gate.slab), null, 'not before she has told of it');
    play('namuh_elder');
    assert.ok(gameState.quests.active.hands_on_the_glass);
    assert.equal(step(p.gate.slab), 'namuh_warden');
    assert.equal(first(E.namuh_gate), 'shut');
    const ends = endings('namuh_warden_won').map((e) => e.got);
    assert.deepEqual(ends, [['warden_spared', 'glacier_open'], ['warden_dead', 'glacier_open']]);
    play('namuh_warden');
    assert.equal(w._storyObjects().get(p.gate.slab.join()), 'NAMUH_GATE_OPEN');
    assert.equal(endings('namuh_gate')[0].last.payload.to, 'NAMUH_GATE');
    assert.equal(step(p.outside.slab), 'namuh_out');
    play('namuh_out');
    assert.deepEqual(Object.keys(gameState.quests.active), []);
    for (const id of ['the_wrong_side', 'no_one_raises_a_voice', 'the_ones_who_stayed', 'hands_on_the_glass']) assert.ok(STORY_QUESTS.has(id) && gameState.quests.completed.includes(id) && Q[id].autoComplete, id);
    assert.equal(step(p.outside.slab), null);
    assert.deepEqual(pin(), [p.outside.slab]);
});

const STEPS = [[1, 0, 'RIGHT'], [-1, 0, 'LEFT'], [0, 1, 'DOWN'], [0, -1, 'UP']];
/* the way on foot from a to within `near` of b, past everything that stands there */
function walks(w, a, b, near = 2, max = 90000) {
    const seen = new Set([a.join()]), rows = new Map(), far = (c, r) => Math.abs(c - b[0]) + Math.abs(r - b[1]);
    const put = (c, r) => { const d = far(c, r); if (!rows.has(d)) rows.set(d, []); rows.get(d).push([c, r]); };
    put(...a);
    for (let n = 0; n < max; n++) {
        const k = Math.min(...[...rows].filter(([, v]) => v.length).map(([d]) => d));
        if (!Number.isFinite(k)) return false;
        const [c, r] = rows.get(k).pop();
        if (Math.max(Math.abs(c - b[0]), Math.abs(r - b[1])) <= near) return true;
        for (const [x, y, way] of STEPS) { const s = `${c + x},${r + y}`; if (!seen.has(s) && (w.ensureChunkLoaded(c + x, r + y), w.canMove(c, r, c + x, r + y, way))) { seen.add(s); put(c + x, r + y); } }
    }
    return false;
}
for (const seed of [777, 1234]) test(`the places stand on the way, and can be walked between (${seed})`, () => {
    reset(...ACTS, 'dig_done', 'namuh_reached', 'namuh_woken', 'namuh_village_seen');
    const w = world(seed), T = w.terrain, p = namuhPlaces(T);
    for (const k of ['wreck', 'village', 'hollow', 'gate']) assert.ok(inNamuh(T, p[k].x, p[k].y), k);
    assert.ok(!inNamuh(T, p.outside.x, p.outside.y) && p.outside.y < p.gate.y - 60);
    assert.ok(p.village.houses.length >= 3, `${p.village.houses.length}`);
    for (const [k, q] of Object.entries(p)) { w.ensureChunkLoaded(...q.land); assert.ok(!w.getSolidObjectAt(...q.land) && T._getLevel(...q.land) === 2, `${k}: ${q.land}`); for (const s of q.stand) assert.equal(T._getLevel(...s), 2, k); }
    const way = [p.wreck.land, p.village.well, p.village.hearth, p.village.slate, p.hollow.fire, p.gate.slab];
    let from = way[0];
    for (const to of way.slice(1)) { assert.ok(walks(w, from, to), `${from} to ${to}`); from = [to[0], to[1] + 2]; while (w.getSolidObjectAt(...from) || !walks(w, from, to, 3, 4000)) from[1]++; }
    assert.deepEqual([w.travelSpot('NAMUH_GATE', { col: p.gate.x, row: p.gate.y }), w.travelSpot('NAMUH_GATE', { col: p.outside.x, row: p.outside.y })], [p.outside.land, p.gate.land]);
});

test('there are hollows in the glacier to be found from outside, each with one way in, and none leads on', () => {
    reset();
    for (const seed of [777, 5]) {
        const T = world(seed).terrain, L = T.land, m = T.map.centre, hold = {};
        let out = 0;
        for (let gy = Math.floor((m.y + 1700) / 80); gy < (m.y + 3000) / 80; gy++) for (let gx = Math.floor((m.x - 1600) / 80); gx < (m.x + 2000) / 80; gx++) {
            const n = L.node(gx, gy);
            if (n.kind !== 'POCKET') continue;
            const ways = [L.edge(gx, gy, 0), L.edge(gx, gy, 1), L.edge(gx - 1, gy, 0), L.edge(gx, gy - 1, 1)].filter(Boolean);
            assert.equal(ways.length, 1, `${seed}: ${n.id}`);
            const other = ways[0].from.id === n.id ? ways[0].to : ways[0].from;
            assert.ok(!T.glass.has(other.x, other.y));
            if (other.biome !== 'NAMUH_WASTES') { out++; hold[n.hold] = 1; }
        }
        assert.ok(out >= 4, `${seed}: ${out} from outside, ${Object.keys(hold)}`);
    }
});
