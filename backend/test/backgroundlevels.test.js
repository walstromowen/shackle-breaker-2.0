import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATION_DATA, BACKGROUND_LEVEL_BASE, backgroundLevel } from '../../frontend/src/screens/characterCreator/characterCreatorLogic.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ExperienceSystem, CATCH_UP_XP } from '../../shared/characters/experienceSystem.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { requirementsAt } from '../../shared/items/weaponRequirements.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';

const KEYS = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
const sum = (a) => KEYS.reduce((s, k) => s + a[k], 0);

test('every background starts at level 1 with the same 50 points: none is ahead of another', () => {
    for (const bg of CREATION_DATA.BACKGROUNDS) {
        assert.equal(bg.level, 1, bg.id);
        assert.equal(sum(bg.attributes), 1 + BACKGROUND_LEVEL_BASE, bg.id);
        assert.equal(backgroundLevel(bg), 1, bg.id);
    }
    assert.ok(KEYS.every(k => CREATION_DATA.BACKGROUNDS.find(b => b.id === 'DISEASED').attributes[k] === 10));
});

// the five builds on one attribute and the ten on a pair: how much of what a build runs on a background starts with
const NAME = { vigor: 'Vigor', strength: 'Strength', dexterity: 'Dexterity', intelligence: 'Intelligence', attunement: 'Attunement' };
const BUILDS = KEYS.flatMap((a, i) => [[a], ...KEYS.slice(i + 1).map(b => [a, b])]);

test('there is one background for each build, and no other starts better for it', () => {
    assert.equal(BUILDS.length, 15);
    for (const build of BUILDS) {
        const mine = CREATION_DATA.BACKGROUNDS.filter(b => b.build === build.map(k => NAME[k]).join(' and '));
        assert.equal(mine.length, 1, build.join('/'));
        // a pair is only as good as its weaker half; points in both break a tie
        const fit = (b) => Math.min(...build.map(k => b.attributes[k])) * 100 + build.reduce((s, k) => s + b.attributes[k], 0);
        for (const other of CREATION_DATA.BACKGROUNDS) if (other !== mine[0]) assert.ok(fit(other) < fit(mine[0]), `${build.join('/')}: ${other.id} is as good as ${mine[0].id}`);
    }
    assert.equal(CREATION_DATA.BACKGROUNDS.length, 16, 'and the Diseased, for any of them');
});

test('every background can wield what it starts with, knows magic its attributes feed, and nobody else\'s', () => {
    const FEEDS = (el) => ['arcane', 'light', 'dark'].includes(el) ? 'intelligence' : 'attunement';
    for (const bg of CREATION_DATA.BACKGROUNDS) {
        const a = bg.attributes, els = Object.keys(bg.insights || {});
        const w = bg.equipment && bg.equipment.mainHand;
        if (w) for (const [k, v] of Object.entries(requirementsAt(w, 1))) assert.ok(a[k] >= v, `${bg.id}: ${w} needs ${k} ${v}`);
        for (const el of els) assert.ok(a[FEEDS(el)] >= 13, `${bg.id}: ${el} without the attribute behind it`);
        if (bg.id === 'DISEASED') continue;
        assert.ok(w || els.length, `${bg.id}: nothing to fight with`);
        if (Math.max(a.intelligence, a.attunement) >= 13) assert.ok(els.length, `${bg.id}: its attribute for magic is idle`);
    }
});

test('every background has its own three quests, and what they ask for and give exists', () => {
    for (const bg of CREATION_DATA.BACKGROUNDS) for (const n of [1, 2, 3]) {
        const q = QuestDefinitions[`bg_${bg.id.toLowerCase()}_${n}`];
        assert.ok(q, `${bg.id} ${n}`);
        for (const o of q.objectives) if (o.type === 'obtain_item') assert.ok(I[o.targetId], o.targetId);
        for (const i of q.rewards.items || []) assert.ok(I[i.id], i.id);
        assert.deepEqual(q.rewards.quests || [], n < 3 ? [`bg_${bg.id.toLowerCase()}_${n + 1}`] : []);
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
