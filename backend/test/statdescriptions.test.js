// backend/test/statdescriptions.test.js: `npm test`. The in-game help for each attribute is built from the real scaling numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StatCalculator } from '../../shared/characters/statCalculator.js';
import { DAMAGE_SCALING, DAMAGE_TYPES } from '../../shared/core/constants.js';
import { ATTRIBUTE_KEYS, STAT_KEYS, getStatDescription, damageTypesFor, trimNumber } from '../../shared/characters/statDescriptions.js';

const ZERO = { vigor: 0, strength: 0, dexterity: 0, intelligence: 0, attunement: 0 };
const calc = (attributes) => StatCalculator.calculate({ level: 1, attributes: { ...ZERO, ...attributes }, baseStats: { maxHp: 10, maxStamina: 10, maxInsight: 10, baseAttack: {} } });

test('all five attributes are described, and nothing unknown is', () => {
    assert.deepEqual(ATTRIBUTE_KEYS, ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement']);
    for (const k of ATTRIBUTE_KEYS) {
        const d = getStatDescription(k);
        assert.ok(d && d.name && d.description && d.rows.length > 0, `${k} is missing text`);
        assert.ok(d.rows.every(r => r.label && r.value), `${k} has an empty row`);
    }
    assert.equal(getStatDescription('nonsense'), null);
    assert.equal(getStatDescription(undefined), null);
    assert.equal(getStatDescription('VIGOR').key, 'vigor');
});

test('every damage type is explained by exactly the attributes that feed it', () => {
    for (const t of DAMAGE_TYPES) {
        const feeders = ATTRIBUTE_KEYS.filter(a => damageTypesFor(a).some(g => g.types.includes(t)));
        assert.deepEqual(feeders.sort(), Object.keys(DAMAGE_SCALING[t]).sort(), `${t}`);
    }
});

test('the numbers in the text match what the calculator really does', () => {
    // attack per point, read back from the calculator for 20 points of each attribute
    for (const a of ATTRIBUTE_KEYS) {
        const atk = calc({ [a]: 20 }).attack;
        for (const { types, weight } of damageTypesFor(a)) {
            for (const t of types) assert.equal(atk[t], Math.round(20 * weight), `${a} -> ${t}`);
        }
    }
    const rowValue = (attr, label) => getStatDescription(attr).rows.find(r => r.label === label)?.value;
    const hp = calc({ vigor: 20 }).maxHp.total ?? calc({ vigor: 20 }).maxHp;   // (below the first soft cap: every point in full, attributeCaps.js)
    assert.equal(rowValue('vigor', 'Max HP'), '+3 per point');
    assert.equal(rowValue('vigor', 'Defense (all types)'), undefined, 'Vigor is health only');
    assert.ok(hp >= 20 * 3, `Vigor 20 should give about 60 HP, got ${hp}`);
    assert.equal(rowValue('dexterity', 'Max stamina'), '+2 per point');
    assert.equal(rowValue('dexterity', 'Stamina recovery'), '+0.25 per point');
    assert.equal(rowValue('strength', 'Max stamina'), '+2 per point');
    assert.equal(rowValue('intelligence', 'Max insight'), '+2 per point');
    assert.equal(rowValue('attunement', 'Max insight'), '+2 per point');
    assert.equal(rowValue('attunement', 'Insight recovery'), '+0.25 per point');
    assert.equal(rowValue('strength', 'Stamina recovery'), '+0.25 per point');
    assert.equal(rowValue('intelligence', 'Insight recovery'), '+0.25 per point');
    assert.equal(rowValue('strength', 'Blunt / Slash defense'), '+1 per 2 points');
});

test('each attribute lists the attacks and defenses it feeds; Dexterity and Attunement also list their pools', () => {
    const labels = (k) => getStatDescription(k).rows.map(r => r.label);
    assert.deepEqual(labels('strength').filter(l => /attack/.test(l)), ['Blunt / Slash attack']);
    assert.deepEqual(labels('dexterity').filter(l => /attack/.test(l)), ['Slash / Pierce attack']);
    assert.deepEqual(labels('attunement').filter(l => /attack/.test(l)), ['Every elemental attack']);
    assert.deepEqual(labels('intelligence').filter(l => /attack/.test(l)), ['Light / Dark / Arcane attack']);
    assert.ok(!labels('vigor').some(l => /attack/.test(l)), 'vigor has no attack row');
    assert.ok(labels('dexterity').includes('Max stamina') && labels('dexterity').includes('Stamina recovery'));
    assert.ok(labels('attunement').includes('Max insight') && labels('attunement').includes('Insight recovery'));
});

test('the text follows a character\'s own multipliers, and every attribute card gives its encounter roll', () => {
    const tough = getStatDescription('vigor', { multipliers: { hpPerVigor: 4 } });
    assert.equal(tough.rows.find(r => r.label === 'Max HP').value, '+4 per point');
    // every attribute is rolled for in encounters, on every screen; with the character's own points the card says what it adds now
    assert.equal(getStatDescription('vigor').rows.find(r => r.label === 'Encounter roll').value, '+1 per 3 above 10');
    assert.equal(getStatDescription('vigor', { rollAttributes: { vigor: 13 } }).rows.find(r => r.label === 'Encounter roll').value, 'd20 +1');
    assert.equal(getStatDescription('vigor', { rollAttributes: { vigor: 13 } }).rows.filter(r => r.kind === 'check').length, 1, 'one roll row');
});

test('the six elements are listed in full, the smaller groups by name', () => {
    assert.equal(getStatDescription('attunement').detail, 'Fire, Ice, Lightning, Water, Earth and Wind.');
    assert.equal(getStatDescription('strength').rows.find(r => /attack/.test(r.label)).label, 'Blunt / Slash attack');
    assert.equal(getStatDescription('intelligence').detail, '');
    assert.match(getStatDescription('attack:slash').note, /higher of Strength or Dexterity/);
    assert.equal(trimNumber(0.65), '0.65');
    assert.equal(trimNumber(1), '1');
});

test('every attribute card carries one short story line that holds no numbers', () => {
    for (const k of ATTRIBUTE_KEYS) {
        const d = getStatDescription(k);
        assert.ok(d.flavor && d.flavor.length > 20 && d.flavor.length < 100, `${k} flavor: ${d.flavor}`);
        assert.ok(!/\d/.test(d.flavor), `${k} flavor must not carry a number`);
    }
});

test('the attribute cards are short: what it raises in the first sentence, what it is rolled for in the second, a note of one sentence at most', () => {
    const d = (k) => getStatDescription(k).description;
    assert.match(d('vigor'), /^Toughness: raises max health\./);
    assert.match(d('strength'), /blunt and slash damage and defense, and stamina\./);
    assert.match(d('dexterity'), /slash and pierce damage and defense, and stamina\./);
    assert.match(d('intelligence'), /light, dark and arcane damage and defense, and insight\./);
    assert.match(d('attunement'), /elemental damage and defense, and insight\./);
    for (const k of ATTRIBUTE_KEYS) {
        const c = getStatDescription(k, { rollAttributes: { [k]: 12 } });
        assert.ok(c.description.length <= 120, `${k}: ${c.description.length} characters`);
        assert.ok(c.description.split(/[.!?](\s|$)/).filter(s => s && s.trim()).length <= 2, `${k}: two sentences at most`);
        assert.ok(c.note.length <= 60, `${k} note: ${c.note}`);
        assert.ok(c.rows.length <= 8, `${k}: ${c.rows.length} rows`);
    }
});

test('every other stat has a card too, in the first version\'s words', () => {
    for (const k of STAT_KEYS.filter(k => !['attack', 'defense', 'resistance'].includes(k))) {
        const s = getStatDescription(k);
        assert.ok(s && s.name && s.description.length > 15, `${k} has no card`);
    }
    assert.equal(getStatDescription('speed').description, 'Additive value impacting ability turn order.');
    assert.equal(getStatDescription('maxHp').description, 'Value measuring one\'s life.');
    assert.match(getStatDescription('corruption').description, /shackled/);
    assert.equal(getStatDescription('attack:blunt').description, 'Raw damage delivered to a target as a result of a blunt attack.');
    assert.equal(getStatDescription('defense:arcane').description, 'Additive value negated on receiving an arcane attack.');
    assert.equal(getStatDescription('resistance:ice').name, 'Ice Resistance');
    // the typed ones need a real damage type
    assert.equal(getStatDescription('attack'), null);
    assert.equal(getStatDescription('attack:banana'), null);
    assert.equal(getStatDescription('attack', { type: 'fire' }).name, 'Fire Attack');
});

test('the stat cards\' numbers come from the same constants as the calculator', () => {
    const rowValue = (id, label) => getStatDescription(id).rows.find(r => r.label === label)?.value;
    assert.equal(rowValue('maxHp', 'Vigor'), '+3 per point');
    assert.equal(rowValue('maxStamina', 'Dexterity'), '+2 per point');
    assert.equal(rowValue('maxInsight', 'Attunement'), '+2 per point');
    assert.equal(rowValue('staminaRecovery', 'Dexterity'), '+0.25 per point');
    assert.equal(rowValue('maxStamina', 'Strength'), '+2 per point');
    assert.equal(rowValue('maxInsight', 'Intelligence'), '+2 per point');
    assert.equal(rowValue('attack:slash', 'Strength'), '+1 per point');
    assert.equal(rowValue('attack:slash', 'Dexterity'), '+1 per point');
    assert.equal(rowValue('staminaRecovery', 'Strength'), '+0.25 per point');
    assert.equal(rowValue('insightRecovery', 'Intelligence'), '+0.25 per point');
    assert.equal(rowValue('attack:fire', 'Attunement'), '+1 per point');
    assert.equal(rowValue('defense:arcane', 'Intelligence'), '+1 per 2 points');
    assert.equal(getStatDescription('attack:fire').rows.length, 1);
});
