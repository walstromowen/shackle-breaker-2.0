import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATION_DATA, BACKGROUND_LEVEL_BASE, backgroundLevel } from '../../frontend/src/screens/characterCreator/characterCreatorLogic.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ExperienceSystem, CATCH_UP_XP } from '../../shared/characters/experienceSystem.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';

const KEYS = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
const sum = (a) => KEYS.reduce((s, k) => s + a[k], 0);

test('a background\'s level is its attribute total less 49, as Elden Ring\'s classes; the Diseased is the level-1 Wretch', () => {
    for (const bg of CREATION_DATA.BACKGROUNDS) {
        assert.equal(bg.level, sum(bg.attributes) - BACKGROUND_LEVEL_BASE, bg.id);
        assert.equal(backgroundLevel(bg), bg.level, bg.id);
    }
    const d = CREATION_DATA.BACKGROUNDS.find(b => b.id === 'DISEASED');
    assert.equal(d.level, 1);
    assert.ok(KEYS.every(k => d.attributes[k] === 10));
});

test('every specialist dumps what it does not use, and can wield what it starts with', () => {
    for (const bg of CREATION_DATA.BACKGROUNDS.filter(b => b.id !== 'DISEASED')) {
        const a = bg.attributes;
        assert.ok(Math.min(...KEYS.map(k => a[k])) <= 7, `${bg.id}: an attribute left low`);
        assert.ok(Math.max(...KEYS.map(k => a[k])) >= 13, `${bg.id}: an attribute it leans on`);
        const w = bg.equipment && bg.equipment.mainHand;
        if (w) for (const [k, v] of Object.entries(I[w].requirements || {})) assert.ok(a[k] >= v, `${bg.id}: ${w} needs ${k} ${v}`);
    }
});

test('a hero is made at the background\'s level with its attributes exactly as given', () => {
    const bg = CREATION_DATA.BACKGROUNDS.find(b => b.id === 'WARRIOR');
    const hero = EntityFactory.create('HUMANOID', { attributes: { ...bg.attributes }, level: bg.level, presetAttributes: true, levelEdge: false });
    assert.equal(hero.level, bg.level);
    for (const k of KEYS) assert.equal(hero.attributes[k], bg.attributes[k], k);
    assert.equal(hero.skillPoints, 0);
});

test('a member behind the party\'s highest level gets more XP, up to three times as much', () => {
    assert.equal(ExperienceSystem.catchUpMultiplier(5, 5), 1);
    assert.equal(ExperienceSystem.catchUpMultiplier(9, 5), 1, 'the leader is unchanged');
    assert.equal(ExperienceSystem.catchUpMultiplier(3, 5), 1 + 2 * CATCH_UP_XP.PER_LEVEL);
    assert.equal(ExperienceSystem.catchUpMultiplier(1, 40), CATCH_UP_XP.MAX);
    assert.equal(ExperienceSystem.withCatchUp(100, 4, 6), 150);
});
