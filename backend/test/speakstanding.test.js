// Nobody speaks in the middle of falling dead: `kneel` is that animation stopped half-way, so whoever is beaten, hurt or dying says it on their feet and
// falls afterwards, in a stage of its own. And who fought beside the player is already there when the fight is over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { segmentsOf } from '../../shared/story/voiceLines.js';

/** who sits or kneels by choice, and may talk from there: encounter -> who */
const SEATED = { lamp_in_the_dark: 'man', kagerou: 'kagerou', halls_hatch: 'nikoli', hooded_stranger: 'nikoli', stranger_forge: 'nikoli', stranger_forge_won: 'nikoli', jaeger_halls: 'jaeger', dig_deep: 'nikoli mentoras', pursuer: 'mentoras' };
/** a speaker's names in the casts */
const WHO = { STRANGER: ['stranger', 'mentoras'], ARC_KNIGHT: ['knight'], DARIUS: ['darius', 'old', 'young'], KING: ['king'], SHOPKEEPER: ['man'], LOST_MINER: ['man'], MADMAN: ['man', 'madman', 'madman2', 'him'], MAGIC_ADDICT: ['man', 'addict'] };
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
                if (verb === 'kneel' || verb === 'fall') { down.add(who); if (early) saying.add(who); }
                if (['rise', 'come', 'show', 'gone'].includes(verb)) { down.delete(who); if (early && t <= hold) saying.delete(who); }
            }
            const speakers = segmentsOf(id, key, stage.text || '').filter((s) => s.text && s.speaker !== 'NARRATOR').flatMap((s) => names(s.speaker));
            for (const who of new Set(speakers)) if (saying.has(who) && !(SEATED[id] || '').split(' ').includes(who)) wrong.add(`${id}.${key}: ${who}`);
            for (const n of nexts(stage)) queue.push([n, [...down].sort()]);
        }
    }
    assert.deepEqual([...wrong], []);
});

test('the first Arc Knight, beaten: he faces you and says it standing, then falls; the Hooded Stranger has been there all along', () => {
    const { stages: S, cast, initialStage } = E.arc_knight_fallen, verbs = (k) => (S[k].play || []).filter((c) => c[1] === 'knight').map((c) => c[2]);
    assert.equal(initialStage, 'fallen');
    for (const k of ['fallen', 'fallen_2']) { assert.ok(S[k].text); assert.ok(!verbs(k).some((v) => v === 'kneel' || v === 'fall'), k); }
    assert.equal(S.fallen_3.text, ''); assert.ok(verbs('fallen_3').includes('fall'));
    assert.ok(cast.stranger && !cast.stranger.out, 'there from the start');
    assert.ok(E.arc_knight.cast.stranger.out, 'before the fight he is still in his workshop');
    for (const s of Object.values(S)) assert.ok(!(s.play || []).some((c) => c[2] === 'come'), 'nobody comes running');
    assert.ok(Object.values(E.outpost_taken.stages).every((s) => !(s.play || []).some((c) => c[2] === 'come')));
});
