import test from 'node:test';
import assert from 'node:assert/strict';
import { LootTableDefinitions as T } from '../../shared/items/lootTableDefinitions.js';
import { ENTITY_DEFINITIONS as E } from '../../shared/characters/entityDefinitions.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';

const nothing = (id) => T[id].items.reduce((p, i) => p * (1 - Math.min(1, i.dropRate)), 1);

test('the plains\' common foes leave something about two kills in three', () => {
    for (const k of ['MAD_MAN', 'LEGIONARY', 'ROTTER', 'MAGIC_ADDICT', 'WOLF', 'SHACKLED_STEED']) {
        const id = E[k].lootTableId;
        assert.ok(nothing(id) <= 0.37, `${k} (${id}): nothing ${(nothing(id) * 100).toFixed(0)}%`);
    }
});

test('each common foe has a table of its own, and every item in it exists', () => {
    const ids = ['MAD_MAN', 'LEGIONARY', 'ROTTER', 'MAGIC_ADDICT', 'SHACKLED_STEED', 'HAWK', 'SHADY_MERCHANT'].map(k => E[k].lootTableId);
    assert.equal(new Set(ids).size, ids.length, ids.join(', '));
    for (const id of ids) for (const i of T[id].items) assert.ok(I[i.id], `${id}: ${i.id}`);
});

test('beasts leave hide and bone, not blades', () => {
    for (const k of ['SHACKLED_STEED', 'HAWK', 'WOLF']) {
        const types = T[E[k].lootTableId].items.map(i => I[i.id].type);
        assert.ok(!types.includes('weapon'), `${k}: no weapons`);
        assert.ok(T[E[k].lootTableId].items.some(i => i.id === 'bone'), `${k}: bone`);
    }
});
