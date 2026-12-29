// backend/test/craftxp.test.js: `npm test`. Crafting and upgrading teach the party a little.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ExperienceSystem, CRAFT_XP } from '../../shared/characters/experienceSystem.js';

const X = ExperienceSystem;

test('a craft is worth a little: more for more material, never more than a quarter of an enemy', () => {
    for (const level of [1, 10, 50, 150]) {
        const torch = X.craftXp({ soft_wood: 2, plant_fibers: 2 }, level), plate = X.craftXp({ iron_ingot: 12, leather: 6 }, level);
        assert.ok(torch >= 1 && plate > torch);
        assert.ok(plate <= Math.ceil(X.enemyXp(level) * CRAFT_XP.MAX));
        assert.ok(plate < X.getMaxXP(level) * 0.15, `level ${level}: one craft is a small part of a level`);
    }
    assert.ok(X.craftXp({}, 1) >= 1);
});

test('it goes to the living members, whoever is behind catches up faster, and a level up is told', () => {
    const who = (name, level, hp = 10) => ({ name, level, hp, xp: 0 });
    const party = [who('A', 10), who('B', 6), who('C', 10, 0)];
    const got = X.awardCraft(party, { leather: 5 });
    assert.equal(party[0].xp, got.xp);
    assert.ok(party[1].xp > got.xp, 'four levels behind: more');
    assert.equal(party[2].xp, 0, 'the fallen learn nothing');
    assert.match(got.text, new RegExp(`\\+${got.xp} XP`));
    assert.deepEqual(got.levelled, []);
    party[0].xp = X.getMaxXP(10) - 1;
    assert.deepEqual(X.awardCraft(party, { leather: 5 }).levelled, ['A']);
    assert.equal(X.awardCraft([], { leather: 5 }).text, '');
});

test('the crafting screen gives it for a craft and an upgrade, the character screen for an upgrade', () => {
    const src = (p) => fs.readFileSync(new URL('../../frontend/src/screens/' + p, import.meta.url), 'utf8');
    assert.equal((src('workshop/workshopController.js').match(/awardCraft\(/g) || []).length, 2);
    assert.equal((src('characterSummary/characterSummaryController.js').match(/awardCraft\(/g) || []).length, 1);
});
