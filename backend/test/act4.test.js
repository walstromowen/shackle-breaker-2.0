// backend/test/act4.test.js: `npm test`. Act III's second half, the way below: around the fire at Mentoras's camp the three heroes plan to take the stone back to
// the rift it came out of, under the capital (the council: hooded_stranger's council_* stages, heroesNorth.js COUNCIL_STAGES); the way down is
// under the Panzerian outpost by the camp, so it is stormed (outpost_storm, outpost_yard, outpost_taken: the player's fights alone, the three busy
// with the rest of the garrison), and in its yard is a hatch into the Panzerian halls (halls_hatch), shut until Nikolai has worked out its lock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestSystem } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { speakerOf } from '../../shared/story/voiceLines.js';
import { campSettled } from '../../shared/story/heroes.js';
import { storyAmbush, noteOutpostGate, OUTPOST_REACH, noteOutpostRect, noteOutpostGarrison, siegeGarrisonAt, outpostYardDue, outpostGarrisonLeft } from '../../shared/story/storyAmbush.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { STORY_HOMES } from '../../shared/world/interiorFactory.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { OUTPOST_SITES } from '../../shared/world/outpostSites.js';
import { isPatrol } from '../../shared/world/patrols.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const S = E.hooded_stranger;
const DESERT_DONE = ['shackled_stranger', 'shackled1', 'shackled2', 'shackled3', 'shackled7', 'shackled8', 'codey_cape', 'codey1', 'codey3'];
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const model = { context: {}, instanceId: 'act4' };
const results = (st, i = 0) => (st.decisions[i].outcomes || []).flatMap(o => o.results);
const story = (milestones = [], { completed = DESERT_DONE, active = [] } = {}) => {
    gameState.milestones = ['darius_slain', 'kraken_slain', 'codey_back', ...milestones];
    gameState.world.changes = {};
    gameState.quests = { active: {}, completed: completed.slice(), trackedIds: [] };
    for (const id of active) QuestModel.startQuest(gameState, id);
};
/* plays an encounter from `from` along the first choice of each stage, as the game would: every result resolved; the stages seen */
const walk = (enc, from) => {
    const seen = [];
    for (let id = from; id && seen.length < 80;) {
        const st = enc.stages[id];
        assert.ok(st, `${enc.id}: stage ${id} exists`);
        seen.push(id);
        const rs = results(st);
        quiet(() => EncounterLogic.resolveResults(rs, model, null));
        const to = rs.find(r => r.type === 'ADVANCE_STAGE');
        id = to ? to.payload.stageId : null;
    }
    return seen;
};
const done = (id) => gameState.quests.completed.includes(id);
const on = (id) => !!gameState.quests.active[id];

test('Jaeger\'s quest is called by his name; Nikolai tracks him to the camp and is there once Mentoras is freed', () => {
    assert.equal(Q.the_pursuer.name, 'Jaeger');
    assert.ok(Q.the_pursuer.rewards.quests.includes('heroes_council'), 'Mentoras freed: on to the fire');
    for (const enc of ['pursuer', 'pursuer_won']) assert.doesNotMatch(JSON.stringify(E[enc].title || '') + JSON.stringify(Object.values(E[enc].stages).map(s => s.displayText)), /Pursuer/);
    story(['jaeger_told', 'jaeger_met', 'pursuer_done'], { completed: [...DESERT_DONE, 'the_pursuer'] });
    assert.equal(campSettled(), true);
});

test('the council: the stone must go back to the rift under the capital; the expedition comes out a little, Jacob is named by Nikolai and Mentoras goes quiet', () => {
    QuestSystem.init();
    story(['friends_met', 'nikoli_met'], { active: ['heroes_council'] });
    assert.equal(ActSystem.getAct(), 3);
    const first = S.initialStage();
    assert.equal(first, 'council_sit_m1', 'friends: Nikolai is already at the camp');
    const seen = walk(S, first);
    assert.ok(seen.includes('council_lore_n1') && seen.includes('council_quiet_m1') && seen.includes('council_plan_m3') && seen.includes('council_halls_n2'));
    assert.equal(seen[seen.length - 1], 'council_end_m1');
    const text = (id) => S.stages[id].text;
    assert.match(text('council_codey_m1') + text('council_plan_m1'), /where it came from|back through/i, 'the stone goes back where it came from');
    assert.match(text('council_lore_m1') + text('council_lore_m2'), /capital/i);
    assert.match(text('council_lore_m2'), /rift/i);
    assert.match(text('council_lore_n1'), /Jacob/);
    assert.equal(speakerOf('hooded_stranger', 'council_lore_n1'), 'NIKOLI', 'Nikolai says it, not Mentoras');
    // Mentoras never names the boy, and says little when he comes up
    for (const id of seen) if (speakerOf('hooded_stranger', id) === 'STRANGER') assert.doesNotMatch(text(id), /\b(Jacob|my son|son)\b/, `${id}: not from him`);
    assert.match(text('council_quiet_m1'), /quietly/);
    assert.match(text('council_plan_m3'), /under/i, 'they go under the capital');
    assert.match(text('council_halls_n2'), /Maulwurf/);
    // the end of it: the act's second half, and the outpost to storm
    assert.equal(ActSystem.getAct(), 3);
    assert.equal(ActSystem.getEnemyLevelOffset(), 2, 'the council makes the world a step harder');
    assert.ok(done('heroes_council') && on('storm_outpost'));
    assert.equal(S.initialStage(), 'storm_m', 'afterwards he waits for the storming');
    for (const id of seen) assert.ok(S.stages[id].text.length <= 230, `${id}: short`);
});

test('the pursuer: Nikolai arrives at the camp first (met or not), then the same council', () => {
    story(['jaeger_told', 'jaeger_met', 'pursuer_done'], { completed: [...DESERT_DONE, 'the_pursuer'], active: ['heroes_council'] });
    assert.equal(S.initialStage(), 'council_arrived_u', 'never met: he introduces himself');
    const seen = walk(S, S.initialStage());
    assert.ok(seen.includes('council_arrived_m1') && seen.includes('council_sit_m1'));
    assert.ok(ActSystem.hasMilestone('nikoli_arrived') && ActSystem.hasMilestone('nikoli_met'));
    story(['jaeger_told', 'jaeger_met', 'pursuer_done', 'nikoli_met'], { completed: [...DESERT_DONE, 'the_pursuer'], active: ['heroes_council'] });
    assert.equal(S.initialStage(), 'council_arrived');
});

test('storming the outpost: the gate, the siege, then the war beast with no escape, then the hatch; the player fights alone', () => {
    const gate = E.outpost_storm, yard = E.outpost_yard, taken = E.outpost_taken;
    const battle = (st) => results(st).find(r => r.type === 'START_BATTLE');
    const g = battle(gate.stages.gate_horn);
    assert.equal(g.payload.afterVictory.encounterId, 'outpost_breach', 'won at the gate: the siege of the garrison inside'); 
    assert.ok(g.payload.enemies.every(e => !/MENTORAS|NIKOLI|CODEY/.test(e)), 'no heroes on either side');
    assert.ok(results(gate.stages.gate_horn, 1).some(r => r.type === 'END_ENCOUNTER'), '"Not yet." walks away');
    const y = battle(yard.stages.yard_beast);
    assert.deepEqual(y.payload.enemies, ['PANZERKAMFER']);
    assert.equal(y.payload.noEscape, true);
    assert.equal(y.payload.afterVictory.encounterId, 'outpost_taken');
    story(['friends_met', 'council_held'], { active: ['storm_outpost'] });
    QuestSystem.init();
    walk(taken, taken.initialStage);
    assert.ok(ActSystem.hasMilestone('outpost_stormed'));
    assert.ok(done('storm_outpost') && on('halls_below'), 'on to the halls');
    assert.equal(S.initialStage(), 'halls_m');
    // the hatch: shut before, found once, then (come back) open: the three hold the outpost, the player goes down alone
    const H = E.halls_hatch;
    story(['friends_met', 'council_held']);
    assert.equal(H.initialStage(), 'shut');
    story(['friends_met', 'council_held', 'outpost_stormed'], { active: ['halls_below'] });
    assert.equal(H.initialStage(), 'hatch');
    walk(H, 'hatch');
    assert.ok(ActSystem.hasMilestone('hatch_found'));
    assert.equal(H.initialStage(), 'opened');
    walk(H, 'opened');
    assert.ok(ActSystem.hasMilestone('hatch_open'));
    assert.equal(speakerOf('halls_hatch', 'opened_n1'), 'NIKOLI');
    assert.equal(speakerOf('halls_hatch', 'opened_m1'), 'STRANGER');
    for (const id of ['gate_n1', 'taken_n1']) assert.equal(speakerOf(id.startsWith('gate') ? 'outpost_storm' : 'outpost_taken', id), 'NIKOLI');
    assert.equal(speakerOf('outpost_storm', 'gate_m1'), 'STRANGER');
});

test('the hatch: a 2 x 2 map object walked onto, with its picture; its place is the world\'s', () => {
    const h = D.HALLS_HATCH;
    assert.ok(h && !h.isSolid && h.isGround && h.interaction.walkIn && h.interaction.id === 'halls_hatch');
    assert.deepEqual([h.width, h.height], [2, 2]);
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const m = main.match(/\bobjHallsHatch: '([^']+)'/);
    assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), 'registered and drawn');
    assert.ok(STORY_HOMES.includes('outpostHatch'));
});

test('the outpost by the camp: walking up to its gate starts the storming once each time, its hatch lies in the yard, and taken, its garrison is gone', async () => {
    const { getMarkers } = await import('../../shared/world/mapMarkers.js');
    const w = gameState.world;
    const keep = { seed: gameState.seed, quests: gameState.quests, ms: gameState.milestones, w: { ...w } };
    const log = console.log, warn = console.warn;
    console.log = console.warn = () => {};
    try {
        Object.assign(w, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: {}, mapMarkers: [],
            strangerDesertHome: '300_-40', mentorasCamp: null, nikoliCampfire: null, outpostHatch: null, fallenPatrols: {} });
        gameState.seed = 777;
        story(['friends_met']);
        const wm = new WorldManager();
        assert.ok(wm.noticeMentorasCamp(), 'the camp');
        assert.equal(wm.noticeCampOutpost(), null, 'nothing before the council');
        gameState.milestones.push('council_held');
        const got = wm.noticeCampOutpost();
        assert.ok(got && got.gate && got.hatch, 'the gate and the hatch');
        const [cc, cr] = w.mentorasCamp.split(',').map(Number);
        const outposts = wm.terrain.castles.outposts, site = outposts.siteAt(cc, cr);
        const { plan, ox, oy } = outposts._data(site);
        // the gate: the forecourt cell just before the gateway
        assert.deepEqual(got.gate, [ox + (plan.w >> 1) - 1, oy + plan.h]);
        // the hatch: in the yard, beside the cobbled way, on free ground of the yard's own level
        const [hc, hr] = got.hatch;
        assert.equal(w.outpostHatch, `${hc},${hr}`, 'claimed for the world');
        for (const [x, y] of [[hc, hr], [hc + 1, hr], [hc, hr - 1], [hc + 1, hr - 1]]) {
            assert.equal(plan.level(x - ox, y - oy), OUTPOST_SITES.GROUND, 'the yard');
            assert.ok(!plan.isWall(x - ox, y - oy) && !plan.pathSet.has(`${x - ox},${y - oy}`), 'off the walls and the way');
        }
        assert.equal(wm.objects.get(wm._s(hc, hr)).id, 'HALLS_HATCH', 'it lies there (a story object)');
        assert.ok(w.changes[wm._s(hc, hr)] == null, 'nothing written into the world for it (a story object)');
        assert.ok(getMarkers().some(m => m.label === 'Storm the outpost' && m.col === got.gate[0]), 'the gate pinned');
        // the storming: only with the quest under way, only on coming to the gate
        const step = (c, r) => { gameState.player.col = c; gameState.player.row = r; return storyAmbush('SNOWY_MOUNTAINS'); };
        const [gc, gr] = got.gate;
        step(gc, gr + 10);
        assert.equal(step(gc, gr), null, 'no quest, no storming');
        step(gc, gr + 10);
        QuestModel.startQuest(gameState, 'storm_outpost');
        assert.equal(step(gc, gr + OUTPOST_REACH + 1), null, 'not yet near');
        assert.deepEqual(step(gc, gr + OUTPOST_REACH), { id: 'outpost_storm' }, 'come to the gate');
        assert.equal(step(gc + 1, gr), null, 'not again while there ("Not yet.")');
        step(gc, gr + 9);
        assert.deepEqual(step(gc + 1, gr - 1), { id: 'outpost_storm' }, 'come again: again');
        // taken: the garrison goes for good, the pin moves to the hatch
        const B = OUTPOST_SITES.BOX, inBox = (c, r) => c >= site.bx && c < site.bx + B && r >= site.by && r < site.by + B;
        const garrison = () => Object.entries(w.changes).filter(([k, id]) => isPatrol(id) && inBox(...k.split(',').map(Number)));
        assert.ok(garrison().length > 0, 'a garrison to begin with');
        // the siege counts the garrison still on the map: one beaten leaves one fewer, and the count reaches the ambush checks
        const men = wm.outpostGarrison();
        assert.ok(men.length > 0, 'the garrison, as map objects');
        assert.ok(men.length >= garrison().length, 'every patrol written in the walls is among them');
        wm.noticeCampOutpost();
        assert.equal(outpostGarrisonLeft(), men.length, 'counted while the siege is on');
        const one = men[0];
        wm.modifyWorld(one.col, one.row, null);   // as DESTROY_OBJECT does
        if (one._home) wm.modifyWorld(one._home[0], one._home[1], null);
        assert.equal(wm.outpostGarrison().length, men.length - 1, 'one beaten, one fewer');
        wm.noticeCampOutpost();
        assert.equal(outpostGarrisonLeft(), men.length - 1);
        ActSystem.grantMilestone('outpost_stormed');
        step(gc, gr + 9);
        assert.equal(step(gc, gr), null, 'taken: no more storming');
        wm.noticeCampOutpost();
        assert.deepEqual(garrison(), [], 'its garrison cleared');
        const left = [...wm.objects.entries()].filter(([, o]) => o && isPatrol(o.id) && inBox(...(o._home || [o.col, o.row])));
        assert.deepEqual(left.map(([k, o]) => `${o.id} at ${k}`), [], 'none walking about either');
        assert.ok(!getMarkers().some(m => m.label === 'Storm the outpost'));
        assert.ok(getMarkers().some(m => m.label === 'The hatch' && m.col === hc && m.row === hr));
        // the same hatch for a new world manager (another session, another player)
        const again = new WorldManager();
        assert.deepEqual(again.noticeCampOutpost().hatch, [hc, hr]);
    } finally {
        console.log = log; console.warn = warn;
        noteOutpostGate(null);
        gameState.seed = keep.seed; gameState.quests = keep.quests; gameState.milestones = keep.ms;
        for (const k of Object.keys(w)) delete w[k];
        Object.assign(w, keep.w);
    }
});

test('an old save whose camp story was over before the council existed is given the council on loading', async () => {
    const { retireQuests } = await import('../../shared/story/questSystem.js');
    story(['friends_met'], { completed: [...DESERT_DONE, 'mentoras_camp'] });
    quiet(() => retireQuests(gameState));
    assert.ok(on('heroes_council'));
    story(['jaeger_told', 'jaeger_met', 'pursuer_done'], { active: ['the_pursuer'] });
    quiet(() => retireQuests(gameState));
    assert.ok(done('the_pursuer') && on('heroes_council'), 'Mentoras freed: the step over, the council given once');
    assert.equal(Object.keys(gameState.quests.active).filter(id => id === 'heroes_council').length, 1);
    story(['friends_met', 'council_held'], { completed: [...DESERT_DONE, 'mentoras_camp'] });
    quiet(() => retireQuests(gameState));
    assert.ok(!on('heroes_council'), 'not once it is held');
    story([], { completed: DESERT_DONE, active: ['mentoras_camp'] });
    quiet(() => retireQuests(gameState));
    assert.ok(on('mentoras_camp') && !on('heroes_council'), 'nor before the camp');
});

test('the siege: through the gate, every one of the garrison inside the walls is fought to the death, no running, and only then the war beast', () => {
    const O = [100, 200, 130, 225];   // the outpost's walls
    noteOutpostRect(O);
    const inside = { col: 110, row: 210 }, outside = { col: 90, row: 210 };
    story(['friends_met', 'council_held'], { active: ['storm_outpost'] });
    QuestSystem.init();
    // the quest says so, in order: the gate, the garrison, the outpost
    assert.deepEqual(Q.storm_outpost.objectives.map(o => o.targetId), ['outpost_breached', 'outpost_garrison_cut', 'outpost_stormed']);
    // through the gate: the siege is on
    walk(E.outpost_breach, E.outpost_breach.initialStage);
    assert.ok(ActSystem.hasMilestone('outpost_breached'));
    assert.equal(speakerOf('outpost_breach', 'breach_m1'), 'STRANGER');
    // the garrison: inside the walls, every patrol of theirs is in the siege; outside, a trapper on his line is only a trapper
    assert.equal(siegeGarrisonAt(inside), true);
    assert.equal(siegeGarrisonAt(outside), false);
    for (const [id, seenId] of [['frostbitten_warrior_patrol', 'frostbitten_warrior_spots_you'], ['frozen_trapper_patrol', 'frozen_trapper_spots_you']]) {
        const enc = E[id], seen = E[seenId];
        assert.equal(enc.initialStage(inside), 'siege_unseen', id);
        assert.equal(enc.initialStage(outside), 'unseen', `${id}: out on the snow, as ever`);
        assert.equal(seen.initialStage(inside), 'siege_spotted', seenId);
        const all = [...Object.entries(enc.stages), ...Object.entries(seen.stages)].filter(([s]) => s.startsWith('siege_'));
        for (const [s, st] of all) for (const d of st.decisions) for (const o of [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]) {
            const rs = o.results || [];
            const b = rs.find(r => r.type === 'START_BATTLE');
            if (b) {
                assert.equal(b.payload.noEscape, true, `${id}.${s}: no running from the garrison`);
                assert.equal(b.payload.afterVictory.encounterId, 'outpost_garrison_down', `${id}.${s}: off the map only once beaten`);
                assert.ok(!rs.some(r => r.type === 'DESTROY_OBJECT'), `${id}.${s}: not taken off the map before the fight`);
            }
            // nothing sends one of them off alive: off the map only with a kill
            if (rs.some(r => r.type === 'DESTROY_OBJECT')) assert.ok(rs.some(r => r.type === 'RECORD_KILL'), `${id}.${s}: gone only dead`);
        }
        assert.ok(!all.some(([s]) => /distract|robbed/.test(s)), `${id}: no distracting or robbing them now`);
    }
    assert.ok(results(E.outpost_garrison_down.stages.down).some(r => r.type === 'DESTROY_OBJECT'), 'beaten: gone for good');
    // the war beast: only when none of them stand, on a step inside the walls
    noteOutpostGarrison(2);
    assert.equal(outpostYardDue(inside.col, inside.row), false, 'two of them left');
    noteOutpostGarrison(0);
    assert.equal(outpostYardDue(outside.col, outside.row), false, 'outside the walls');
    assert.equal(outpostYardDue(inside.col, inside.row), true, 'the last one down');
    gameState.player.col = inside.col; gameState.player.row = inside.row;
    assert.deepEqual(storyAmbush('SNOWY_MOUNTAINS'), { id: 'outpost_yard' });
    quiet(() => EncounterLogic.resolveResults(results(E.outpost_yard.stages.yard), model, null));   // (the yard's first stage: the beast's fight comes after)
    assert.ok(ActSystem.hasMilestone('outpost_garrison_cut'));
    // taken: the siege is over
    story(['friends_met', 'council_held', 'outpost_breached', 'outpost_stormed'], { active: [] });
    assert.equal(siegeGarrisonAt(inside), false, 'the outpost taken: no siege');
    assert.equal(outpostYardDue(inside.col, inside.row), false);
    noteOutpostRect(null); noteOutpostGarrison(null);
});
