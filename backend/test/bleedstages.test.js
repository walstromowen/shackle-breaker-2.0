// Bleeding has three stages - Bleeding, Heavy Bleeding, Hemorrhaging - each new cut one stage worse; the third bleeds HP every turn as well.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StatusEffectDefinitions as S } from '../../shared/abilities/statusEffectDefinitions.js';
import { StatusEffectModel } from '../../shared/abilities/statusEffectModel.js';
import { statusInfo } from '../../frontend/src/ui/statusTooltip.js';

const body = () => ({ hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, modifyResource(k, n) { this[k] = Math.max(0, Math.min(this['max' + k[0].toUpperCase() + k.slice(1)], this[k] + n)); } });

test('bleeding worsens through three named stages', () => {
    assert.equal(S.bleed.maxStacks, 3);
    const m = new StatusEffectModel(S.bleed);
    assert.equal(m.name, 'Bleeding');
    m.addStack(); assert.equal(m.name, 'Heavy Bleeding');
    m.addStack(); assert.equal(m.name, 'Hemorrhaging');
    m.addStack(); assert.equal(m.stacks, 3, 'no fourth stage');
    assert.deepEqual(statusInfo(m).name, 'Hemorrhaging');
    assert.ok(statusInfo(m).lines.includes('Stage 3 of 3'));
});

test('each stage drains more, and only Hemorrhaging bleeds HP while there is stamina left', () => {
    const drain = (stacks) => {
        const m = new StatusEffectModel(S.bleed); m.stacks = stacks;
        const t = body(); m.onEvent('ON_TURN_END', t);
        return { stamina: 100 - t.stamina, hp: 100 - t.hp };
    };
    assert.deepEqual(drain(1), { stamina: 6, hp: 0 });
    assert.deepEqual(drain(2), { stamina: 12, hp: 0 });
    assert.deepEqual(drain(3), { stamina: 18, hp: 6 });
    // the penalties grow by stage without ever wiping recovery out
    const rec = S.bleed.modifiers.find(m => m.target === 'hpRecovery').value * 3;
    assert.ok(rec > -0.7 && rec < -0.5, `Hemorrhaging recovers ${Math.round(-rec * 100)}% less`);
});
