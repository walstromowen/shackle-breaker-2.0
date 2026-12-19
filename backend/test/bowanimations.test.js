// Bow shots are fast (the arrow is a fifth of a second in the air) and the arrow in flight is the only arrow drawn: no second arrow picture is
// laid over the target on impact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleAnimationDefinitions as A } from '../../shared/battle/animation/battleAnimationDefinition.js';

test('every bow shot flies fast and draws only the one arrow', () => {
    for (const id of ['loose_arrow', 'quick_draw', 'poisoned_arrow']) {
        const def = A[id];
        const arrows = def.vfx.filter(v => /Arrow|quickDraw/i.test((v.config && v.config.sheetKey) || ''));
        const flying = arrows.filter(v => v.type === 'travel');
        assert.ok(flying.length >= 1, `${id} has its arrow`);
        assert.equal(arrows.length, flying.length, `${id}: no arrow picture spawned on the target`);
        for (const v of flying) { const air = v.config.flight ?? v.config.life; assert.ok(air <= 0.2, `${id}: in the air ${air}s`); }
        assert.ok(!def.vfx.some(v => /Impact/.test((v.config && v.config.sheetKey) || '')), `${id}: no impact sheet`);
        // the hit (impact sound) lands as the arrow arrives
        const shot = flying[0], hit = def.audio.find(a => a.key === 'arrowImpactSfx');
        assert.ok(Math.abs((shot.start + shot.config.flight / def.duration) - hit.start) < 0.01, `${id}: the hit lands with the arrow`);
    }
});
