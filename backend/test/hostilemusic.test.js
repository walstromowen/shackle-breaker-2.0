// The battle music starts as soon as somebody turns on the player (story/hostileMusic.js): on the stage a failed roll leads to, and on the last one before any fight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EncounterModel } from '../../shared/story/encounterModel.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { hostileBgm } from '../../shared/story/hostileMusic.js';

const bgm = (id, stage) => new EncounterModel(E[id], {}, stage).getBgm();
const outs = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])];

test('the wrong word to a neighbour: the battle music is there while he still speaks', () => {
    for (const id of ['neighbor_madman', 'neighbor_addict']) {
        assert.equal(bgm(id, 'wrong'), 'plainsBattleBgm', id);
        for (const calm of ['house', 'hears', 'hears_nothing', 'talk', 'answered', 'leaves', 'quiet', 'search', 'second']) assert.equal(bgm(id, calm), null, `${id}.${calm}`);
    }
    assert.equal(bgm('weeping_woman', 'stops'), 'plainsBattleBgm'); assert.equal(bgm('weeping_woman', 'weeping'), null);
});

test('no fight anywhere begins without its music on the stage before it; and after a failed roll with no way left but the fight, it plays at once', () => {
    let fights = 0, failed = 0;
    for (const [id, def] of Object.entries(E)) for (const [name, stage] of Object.entries(def.stages || {})) {
        const ways = (stage.decisions || []).filter((d) => d.type !== 'switch_character').flatMap(outs), battle = (o) => (o.results || []).some((r) => r.type === 'START_BATTLE');
        if (ways.length && ways.every(battle)) { fights++; assert.ok(bgm(id, name), `${id}.${name}`); }
        for (const d of stage.decisions || []) for (const o of d.failureOutcomes || []) for (const r of o.results || []) {
            if (r.type !== 'ADVANCE_STAGE') continue;
            const next = (def.stages[r.payload.stageId].decisions || []).filter((x) => x.type !== 'switch_character').flatMap(outs);
            if (next.length && next.every(battle)) { failed++; assert.ok(bgm(id, r.payload.stageId), `${id}.${r.payload.stageId}`); }
        }
    }
    assert.ok(fights > 60 && failed > 20, `${fights} ${failed}`);
});

test('a stage with a way out keeps the peace, one with its own music or silence keeps that, and a ring of stages is no trouble', () => {
    const go = (stageId) => ({ results: [{ type: 'ADVANCE_STAGE', payload: { stageId } }] }), fight = { results: [{ type: 'START_BATTLE', payload: { bgm: 'x' } }] };
    const stages = { a: { decisions: [{ successOutcomes: [go('a')], failureOutcomes: [go('b')] }, { outcomes: [go('c')] }] }, b: { decisions: [{ outcomes: [go('d')] }] }, c: { decisions: [{ outcomes: [fight] }, { outcomes: [{ results: [{ type: 'END_ENCOUNTER' }] }] }] },
        d: { bgm: 'none', decisions: [{ outcomes: [fight] }] } };
    assert.deepEqual(['a', 'b', 'c'].map((s) => hostileBgm(stages, s)), [null, 'x', null]);
    assert.equal(new EncounterModel({ id: 'z', stages, initialStage: 'd' }).getBgm(), 'none');
});
