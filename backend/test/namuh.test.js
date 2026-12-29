// backend/test/namuh.test.js: `npm test`. Namuh, where the dig comes out (story/encounters/story/maulwurf.js, world/namuhSites.js): the Maulwurf puts the
// party down there and the main quest stops; the way back up and down again; what a save from the act that was taken out loses; and the hands in the glass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { hallsPeople } from '../../shared/story/heroes.js';
import { storyAmbush } from '../../shared/story/storyAmbush.js';
import { ENTITY_DEFINITIONS as FOES } from '../../shared/characters/entityDefinitions.js';
import { LootTableDefinitions as LOOT } from '../../shared/items/lootTableDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { AbilityDefinitions } from '../../shared/abilities/abilityDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { questTarget } from '../../shared/world/questMarkers.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { namuhLanding, inNamuh } from '../../shared/world/namuhSites.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const log = console.log; console.log = () => {};
test.after(() => { console.log = log; });
const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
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
/* every ending of an encounter from where it opens now: the milestones on the way there and what it ends with */
function endings(id) {
    const out = [];
    const go = (stage, got, seen) => {
        if (seen.includes(stage)) return;
        for (const d of E[id].stages[stage].decisions) {
            if (!EncounterLogic.checkConditions(d)) continue;
            const r = d.outcomes[0].results, all = [...got, ...r.filter((x) => x.type === 'GRANT_MILESTONE').map((x) => x.payload.id)], on = r.find((x) => x.type === 'ADVANCE_STAGE');
            if (on) go(on.payload.stageId, all, [...seen, stage]); else out.push({ got: all, results: r, last: r.find((x) => ['TRAVEL', 'END_ENCOUNTER'].includes(x.type)) });
        }
    };
    go(first(E[id]), [], []);
    return out;
}

test('the dig puts the party down in Namuh, and the main quest stops there; a world with no Namuh in it still stops at the steps', () => {
    reset(...ACTS);
    const [out] = endings('dig_deep');
    assert.deepEqual([out.got, out.last.payload.to], [['dig_done', 'namuh_reached'], 'NAMUH']);
    assert.ok(!out.results.some((r) => r.type === 'START_QUEST') && !(Q.the_dig.rewards.quests || []).length, 'no quest after it');
    const r = EncounterLogic.resolveResults([out.last], { context: {} }, null);
    assert.deepEqual([r.shouldEndEncounter, r.endEncounterPayload], [true, { travel: 'NAMUH' }]);
    for (const f of out.got) ActSystem.grantMilestone(f);
    assert.deepEqual(Object.keys(hallsPeople()), [], 'the others are aboard');
    for (const biome of ['NAMUH_WASTES', 'NAMUH_RAVINE']) assert.equal(storyAmbush(biome), null, 'and no scene waits there');
    reset(...ACTS);
    gameState.world.guided = false;
    assert.deepEqual(endings('dig_deep').map((e) => [e.got, e.last.type]), [[['dig_done'], 'END_ENCOUNTER']]);
    assert.equal(first(E.maulwurf_tunnel), 'mouth');
});

test('nobody is shut in: the Maulwurf stands where it came out and goes back up to the outpost, and its tunnel leads down again', () => {
    for (const seed of [777, 4242]) {
        reset(...ACTS);
        const w = world(seed);
        assert.ok(!w._storyObjects().size || ![...w._storyObjects().values()].includes('MAULWURF_LANDED'), 'not before the dig');
        ActSystem.grantMilestone('dig_done'); ActSystem.grantMilestone('namuh_reached');
        const p = namuhLanding(w.terrain), at = w.travelSpot('NAMUH');
        assert.ok(p && inNamuh(w.terrain, ...at) && !w.terrain.glass.has(...at), `${seed}: ${at}`);
        assert.equal(w._storyObjects().get(p.maulwurf.join()), 'MAULWURF_LANDED');
        w.ensureChunkLoaded(...at);
        assert.ok(!w.getSolidObjectAt(...at) && w.terrain._getLevel(...at) === 2 && Math.hypot(at[0] - p.maulwurf[0], at[1] - p.maulwurf[1]) < 8, 'put down beside it');
    }
    assert.deepEqual(endings('maulwurf_landed').map((e) => e.last.payload && e.last.payload.to), ['OUTPOST', null]);
    assert.deepEqual(endings('maulwurf_tunnel').map((e) => e.last.payload && e.last.payload.to), ['NAMUH', null]);
    assert.equal(D.MAULWURF_LANDED.interaction.id, 'maulwurf_landed');
});

test('a save from the act that was taken out: its quests leave the journal, and nothing of the game asks for them', () => {
    reset(...ACTS, 'dig_done', 'namuh_reached', 'namuh_woken');
    const cut = ['the_wrong_side', 'no_one_raises_a_voice', 'the_ones_who_stayed', 'hands_on_the_glass'];
    gameState.quests = { active: { no_one_raises_a_voice: { progress: {} } }, completed: ['the_dig', 'the_wrong_side'], trackedIds: ['no_one_raises_a_voice'] };
    retireQuests(gameState);
    assert.deepEqual(gameState.quests, { active: {}, completed: ['the_dig'], trackedIds: [] });
    assert.equal(questTarget(world(777)), null);
    for (const id of cut) assert.ok(!Q[id] && !STORY_QUESTS.has(id), id);
    const left = JSON.stringify(Q) + Object.values(E).map((e) => JSON.stringify(e.stages)).join('');
    for (const id of cut) assert.ok(!left.includes(`"${id}"`), id);
});

test('the hands in the glass are still there; the Lost Shadows are kept, but nobody meets them for now', () => {
    const e = E.glass_hands;
    for (const [n, s] of Object.entries(e.stages)) {
        assert.ok(asset(s.image.sheet), `${n}: ${s.image.sheet}`);
        for (const r of results(s)) if (r.type === 'ADVANCE_STAGE') assert.ok(e.stages[r.payload.stageId]);
    }
    for (const id of ['NAMUH_SHADOW', 'NAMUH_SHADOW_THIRST']) {
        const d = FOES[id];
        for (const key of [d.spriteOverworld, d.spritePortrait, d.crySound, d.deathSound]) assert.ok(asset(key), `${id}: ${key}`);
        for (const a of d.abilities || []) assert.ok(AbilityDefinitions[a], `${id}: ${a}`);
        for (const i of LOOT[d.lootTableId].items) assert.ok(ItemDefinitions[i.id], i.id);
    }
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
