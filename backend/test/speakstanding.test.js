// Nobody speaks in the middle of falling dead: whoever is beaten, hurt or dying says it on their feet and falls afterwards, in a stage of its own. And a fall is
// shown whole: it is never stopped half-way (the old `kneel`), nor cut short by getting up. And who fought beside the player is already there when the fight is over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { VERBS, DEATH } from '../../shared/story/staging/staging.js';
import { segmentsOf } from '../../shared/story/voiceLines.js';

/** a speaker's names in the casts */
const WHO = { STRANGER: ['stranger', 'mentoras'], ARC_KNIGHT: ['knight'], DARIUS: ['darius', 'old', 'young'], KING: ['king'], SHOPKEEPER: ['man'], LOST_MINER: ['man'], MADMAN: ['man', 'madman', 'madman2', 'him'], MAGIC_ADDICT: ['man', 'addict'], MADWOMAN: ['woman'] };
const names = (speaker) => WHO[speaker] || [speaker.toLowerCase()];
const nexts = (stage) => { const out = [], walk = (x) => { if (x && typeof x === 'object') { if (x.type === 'ADVANCE_STAGE') out.push(x.payload.stageId); Object.values(x).forEach(walk); } }; walk(stage.decisions); return out; };

test('whoever is beaten, hurt or dying speaks standing, and only then falls', () => {
    const wrong = new Set();
    for (const [id, e] of Object.entries(E)) {
        const S = e.stages || {}, led = new Set(Object.values(S).flatMap(nexts)), done = new Set();
        const queue = Object.keys(S).filter((k) => !led.has(k) || k === e.initialStage).map((k) => [k, []]);
        while (queue.length) {
            const [key, before] = queue.shift(), stage = S[key], mark = `${key}|${before}`;
            if (!stage || done.has(mark)) continue; done.add(mark);
            const hold = (stage.scene && stage.scene.hold) || 0, down = new Set(before), saying = new Set(before);
            for (const [t, who, verb] of stage.play || []) {
                const early = typeof t === 'number';                                        // ('+0.3': when the words are said)
                if (verb === 'fall') { down.add(who); if (early) saying.add(who); }
                if (['rise', 'come', 'show', 'gone'].includes(verb)) { down.delete(who); if (early && t <= hold) saying.delete(who); }
            }
            const speakers = segmentsOf(id, key, stage.text || '').filter((s) => s.text && s.speaker !== 'NARRATOR').flatMap((s) => names(s.speaker));
            for (const who of new Set(speakers)) if (saying.has(who)) wrong.add(`${id}.${key}: ${who}`);
            for (const n of nexts(stage)) queue.push([n, [...down].sort()]);
        }
    }
    assert.deepEqual([...wrong], []);
});

test('a fall is never shown half-way: there is no kneeling, and whoever gets up again has fallen all the way first', () => {
    assert.ok(!VERBS.includes('kneel') && DEATH.knees === undefined);
    const whole = DEATH.frames / DEATH.rate, wrong = [];
    for (const [id, e] of Object.entries(E)) for (const [key, s] of Object.entries(e.stages || {})) for (const [t, who, verb] of s.play || []) {
        if (verb !== 'fall') continue;
        const up = (s.play || []).find((c) => c[1] === who && c[2] === 'rise' && c[0] >= t); if (up && up[0] < t + whole) wrong.push(`${id}.${key}: ${who}`);
    }
    assert.deepEqual(wrong, []);
});

test('he takes the weapon from the player without the player moving', () => {
    const S = E.stranger_forge.stages;
    assert.deepEqual(S.forge_disarm.play.filter((c) => c[1] === 'hero' && c[2] !== 'sfx'), []);
    assert.ok(!S.forge_fair.play.some((c) => c[1] === 'hero' && c[2] === 'rise'));
});

test('the first Arc Knight, beaten: he faces you and says it standing, then falls; the Hooded Stranger has been there all along', () => {
    const { stages: S, cast, initialStage } = E.arc_knight_fallen, verbs = (k) => (S[k].play || []).filter((c) => c[1] === 'knight').map((c) => c[2]);
    assert.equal(initialStage, 'fallen');
    for (const k of ['fallen', 'fallen_2']) { assert.ok(S[k].text); assert.ok(!verbs(k).some((v) => v === 'fall'), k); }
    assert.equal(S.fallen_3.text, ''); assert.ok(verbs('fallen_3').includes('fall'));
    assert.ok(cast.stranger && !cast.stranger.out, 'there from the start');
    assert.ok(E.arc_knight.cast.stranger.out, 'before the fight he is still in his workshop');
    for (const s of Object.values(S)) assert.ok(!(s.play || []).some((c) => c[2] === 'come'), 'nobody comes running');
    assert.ok(Object.values(E.outpost_taken.stages).every((s) => !(s.play || []).some((c) => c[2] === 'come')));
});
