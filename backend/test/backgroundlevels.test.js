import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATION_DATA, BACKGROUND_LEVEL_BASE, backgroundLevel, CharacterCreatorLogic } from '../../frontend/src/screens/characterCreator/characterCreatorLogic.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ExperienceSystem, CATCH_UP_XP } from '../../shared/characters/experienceSystem.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { requirementsAt } from '../../shared/items/weaponRequirements.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { StatCalculator } from '../../shared/characters/statCalculator.js';
import { spellsAt, insightSpells, attackAt } from '../../shared/abilities/insights.js';
import { AbilityDefinitions } from '../../shared/abilities/abilityDefinitions.js';
import { craftingRecipeDefinitions } from '../../shared/items/craftingRecipeDefinitions.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { salvageYield } from '../../shared/items/salvage.js';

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

const NAME = { vigor: 'Vigor', strength: 'Strength', dexterity: 'Dexterity', intelligence: 'Intelligence', attunement: 'Attunement' };

test('ten backgrounds: one for each attribute alone, four on a pair that between them touch every attribute, and the Diseased', () => {
    const all = CREATION_DATA.BACKGROUNDS, onto = (b) => KEYS.filter(k => b.build.split(' and ').includes(NAME[k]));
    assert.equal(all.length, 10);
    assert.equal(new Set(all.map(b => b.build)).size, 10, 'no two for the same build');
    const pairs = all.filter(b => onto(b).length === 2);
    assert.equal(pairs.length, 4);
    for (const k of KEYS) {
        assert.equal(all.filter(b => b.build === NAME[k]).length, 1, k);
        assert.ok(pairs.some(b => onto(b).includes(k)), `${k} in a pair`);
    }
    for (const mine of all.filter(b => b.id !== 'DISEASED')) {
        // no other starts better for its build: a pair is only as good as its weaker half; points in both break a tie
        const build = onto(mine), fit = (b) => Math.min(...build.map(k => b.attributes[k])) * 100 + build.reduce((s, k) => s + b.attributes[k], 0);
        for (const other of all) if (other !== mine) assert.ok(fit(other) < fit(mine), `${mine.build}: ${other.id} is as good as ${mine.id}`);
    }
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

test('no class has more attack in any damage type than its attributes give: what it was taught is the spell alone, until it reads an Insight itself', () => {
    const attack = (o) => StatCalculator.calculate(EntityFactory.create('HUMANOID', { level: 1, presetAttributes: true, levelEdge: false, ...o })).attack;
    for (const bg of CREATION_DATA.BACKGROUNDS) {
        const l = new CharacterCreatorLogic(); l.state.backgroundIdx = CREATION_DATA.BACKGROUNDS.indexOf(bg);
        assert.deepEqual(l._previewBonuses(l.getPreviewStats()).extras.filter(x => x.kind === 'attack'), [], bg.id);
        const attributes = { ...bg.attributes }, bare = attack({ attributes }), taught = { ...(bg.insights || {}) };
        assert.deepEqual(attack({ attributes, insights: taught, classInsights: taught }), bare, bg.id);
        for (const el of Object.keys(taught)) {
            const hero = EntityFactory.create('HUMANOID', { attributes, insights: taught, classInsights: taught });
            assert.ok(spellsAt(el, 1).every(id => insightSpells(hero).includes(id)), `${bg.id} knows its ${el} spell`);
            assert.equal(attack({ attributes, insights: { [el]: 2 }, classInsights: taught })[el] - bare[el], attackAt(el, 2)[el], `${bg.id}: reading one gives the whole of rank 2`);
        }
    }
    assert.ok(attack({ insights: { fire: 1 } }).fire > attack({}).fire, 'anyone else who reads one gets its attack at once');
});

test('the hermit walks with a quarterstaff: a light two-handed blunt weapon that can be found, made and salvaged', () => {
    const q = I.quarterstaff;
    assert.equal(CREATION_DATA.BACKGROUNDS.find(b => b.id === 'HERMIT').equipment.mainHand, 'quarterstaff');
    assert.deepEqual(Object.keys(q.attack), ['blunt']);
    assert.equal(q.slot, 'twoHand');
    assert.ok(q.attack.blunt > I.wooden_club.attack.blunt && q.attack.blunt < I.warhammer.attack.blunt);
    for (const id of [...q.grantedAbilities, ...Object.values(q.abilityUnlocks).flat()]) assert.ok(AbilityDefinitions[id], id);
    assert.equal(craftingRecipeDefinitions.recipe_quarterstaff.outputItemId, 'quarterstaff');
    assert.ok(salvageYield(ItemFactory.createItem('quarterstaff')).length);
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
