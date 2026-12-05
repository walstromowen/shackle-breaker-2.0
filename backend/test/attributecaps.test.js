// backend/test/attributecaps.test.js: `npm test`. Soft and hard caps on the attributes (characters/attributeCaps.js), as in Dark Souls, Bloodborne and
// Elden Ring: a point is worth less past each soft cap and nothing past the hard cap, so spreading points (a hybrid) is not left behind by piling them
// into one attack attribute. The level-up screen stops at the hard cap, and the help cards say where the caps are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ATTRIBUTE_CAPS, effectiveAttribute, nextPointRate } from '../../shared/characters/attributeCaps.js';
import { StatCalculator } from '../../shared/characters/statCalculator.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { getStatDescription, helpOptionsFor } from '../../shared/characters/statDescriptions.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const person = (attributes) => {
    const e = quiet(() => EntityFactory.create('HUMANOID', { name: 'Test', level: 1, levelEdge: false }));
    e.state.attributes = { vigor: 10, strength: 10, dexterity: 10, intelligence: 10, attunement: 10, ...attributes };
    return e;
};

test('a point counts in full to the first soft cap, then for less past each, and for nothing past the hard cap', () => {
    const [a, b, c] = ATTRIBUTE_CAPS.SOFT, H = ATTRIBUTE_CAPS.HARD;
    assert.ok(a < b && b < c && c < H);
    for (let v = 0; v <= a; v++) assert.equal(effectiveAttribute(v), v, `${v}: in full`);
    assert.equal(effectiveAttribute(b) - effectiveAttribute(a), (b - a) * ATTRIBUTE_CAPS.RATES[1]);
    assert.equal(effectiveAttribute(H + 20), effectiveAttribute(H), 'past the hard cap, nothing');
    for (let v = 1; v < 120; v++) assert.ok(effectiveAttribute(v) >= effectiveAttribute(v - 1) - 1e-9, 'never less for more');
    assert.deepEqual([10, a, b, c, H].map((v) => nextPointRate(v)), [1, ATTRIBUTE_CAPS.RATES[1], ATTRIBUTE_CAPS.RATES[2], ATTRIBUTE_CAPS.RATES[3], 0]);
});

test('a hybrid is not left behind: the same points spread over two attributes give more than piled into one', () => {
    const pure = StatCalculator.calculate(person({ strength: 70, dexterity: 10 }));
    const hybrid = StatCalculator.calculate(person({ strength: 40, dexterity: 40 }));
    assert.ok(hybrid.attack.pierce + hybrid.attack.blunt > pure.attack.pierce + pure.attack.blunt, 'more attack between the two types');
    assert.ok(hybrid.maxStamina > pure.maxStamina, 'and more stamina (both feed it)');
    // and piling on still pays something, less and less
    const at = (s) => StatCalculator.calculate(person({ strength: s })).attack.blunt;
    assert.ok(at(30) - at(20) > at(50) - at(40) && at(50) - at(40) > at(80) - at(70) && at(80) - at(70) > 0);
});

test('the caps weigh what an attribute gives, not the attribute itself; a beast is not capped', () => {
    const s = StatCalculator.calculate(person({ strength: 70 }));
    assert.equal(s.strength, 70, 'the attribute keeps its points (rolls and weapon requirements read them)');
    const dog = quiet(() => EntityFactory.create('DOG', { level: 1 }));
    const a = StatCalculator.calculate(dog), b = StatCalculator.calculate(dog, { strength: 60 });
    assert.ok(b.attack.blunt - a.attack.blunt >= 59, 'a beast\'s strength counts in full');
});

test('the level-up screen stops an attribute at its hard cap, and shows what the next point is worth', () => {
    const ctrl = fs.readFileSync(new URL('../../frontend/src/screens/levelUp/levelUpController.js', import.meta.url), 'utf8');
    assert.match(ctrl, /ATTRIBUTE_CAPS\.HARD/);
    const view = fs.readFileSync(new URL('../../frontend/src/screens/levelUp/levelUpRenderer.js', import.meta.url), 'utf8');
    assert.match(view, /'NEXT'/); assert.match(view, /nextPointRate/);
});

test('the help cards say where the caps are, and what this character\'s next point is worth', () => {
    const hero = person({ strength: 33 });
    const card = getStatDescription('strength', helpOptionsFor(hero));
    assert.equal(card.rows.find((r) => r.label === 'Soft caps').value, `${ATTRIBUTE_CAPS.SOFT.join(' / ')}, hard cap ${ATTRIBUTE_CAPS.HARD}`);
    assert.equal(card.rows.find((r) => r.label.startsWith('Next point now')).value, `worth ${Math.round(ATTRIBUTE_CAPS.RATES[1] * 100)}%`);
    assert.match(card.note, /less the higher it climbs/);
    assert.match(getStatDescription('maxHp', helpOptionsFor(hero)).note, /soft caps/);
    const dog = quiet(() => EntityFactory.create('DOG', { level: 1 }));
    assert.ok(!getStatDescription('strength', helpOptionsFor(dog)).rows.some((r) => r.kind === 'cap'), 'not on a beast\'s cards');
});
