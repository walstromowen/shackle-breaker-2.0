// backend/test/fulgurite.test.js: `npm test`. The enemies made of the Glass Glacier: the Fulgurite Construct, of which nothing
// can be counted on, and the Glass Golem, of which everything can.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { AbilityFactory } from '../../shared/abilities/abilityFactory.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { TRAIT_DEFINITIONS } from '../../shared/abilities/traitDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { TargetingResolver } from '../../shared/battle/targetingResolver.js';
import { LootTableDefinitions } from '../../shared/items/lootTableDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';

const log = console.log; console.log = () => {};
test.after(() => { console.log = log; });
const def = ENTITY_DEFINITIONS.FULGURITE_CONSTRUCT, golem = ENTITY_DEFINITIONS.GLASS_GOLEM;
const fighter = (id, team, level = 8) => { const c = new CombatantModel(EntityFactory.create(id, { level })); c.team = team; return c; };

test('both are drawn, heard, and drop things that exist', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const [name, d] of [['fulgurite_construct', def], ['glass_golem', golem]]) {
        for (const key of [d.spritePortrait, d.crySound, d.deathSound]) {
            const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`));
            assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), key);
        }
        const png = fs.readFileSync(new URL(`../../frontend/src/assets/sprites/${name}/${name}_portrait.png`, import.meta.url));
        assert.equal(png.readUInt32BE(16), 16 * (d.frameSize || 128));
        assert.equal(png.readUInt32BE(20), Math.ceil(d.battlePortraitFramesFront / 16) * (d.frameSize || 128), 'a frame for each of its loop');
        for (const i of LootTableDefinitions[d.lootTableId].items) assert.ok(ItemDefinitions[i.id], i.id);
    }
});

test('the construct attacks with lightning and nothing else: the Insight\'s spells and Wild Discharge, more of them as its Insight deepens', () => {
    const attacks = (rank) => {
        const e = EntityFactory.create('FULGURITE_CONSTRUCT', { level: 8, insights: { lightning: rank } });
        return new CombatantModel(e).abilities.map((a) => a.id).filter((id) => id !== 'rest').sort();
    };
    assert.equal(def.insights.lightning, 3);
    assert.deepEqual(attacks(3), ['chain_lightning', 'overload', 'shock', 'wild_discharge']);
    assert.deepEqual(attacks(5), ['chain_lightning', 'lightning_strike', 'overload', 'shock', 'thunderstorm', 'wild_discharge']);
    for (const id of attacks(5)) for (const e of A[id].effects) assert.equal(e.damageType, 'lightning', id);
});

test('its own two moves roll their force for every hit', () => {
    const sizes = [];
    for (let i = 0; i < 400; i++) {
        const r = AbilitySystem.execute('wild_discharge', fighter('FULGURITE_CONSTRUCT', 'enemy'), fighter('LEGIONARY', 'party', 20));
        const m = r.message.match(/takes (\d+) damage(?! \(Crit)/);
        if (m) sizes.push(Number(m[1]));
    }
    assert.ok(Math.max(...sizes) > 2 * Math.max(1, Math.min(...sizes)), `from ${Math.min(...sizes)} to ${Math.max(...sizes)}`);
    for (const id of ['wild_discharge', 'splinterburst']) for (const e of A[id].effects) {
        assert.ok(Math.abs((e.powerRange[0] + e.powerRange[1]) / 2 - e.power) < 1e-9, `${id}: its written power is the average`);
    }
});

test('its lightning strikes anyone on the field, its own side and itself too', () => {
    const me = fighter('FULGURITE_CONSTRUCT', 'enemy'), wolf = fighter('WOLF', 'enemy'), a = fighter('LEGIONARY', 'party'), b = fighter('LEGIONARY', 'party');
    const state = { activeEnemies: [me, wolf], activeParty: [a, b] }, struck = new Set(), counts = new Set();
    const [bolt] = AbilityFactory.createAbilities(['wild_discharge']);
    for (let i = 0; i < 300; i++) { const t = TargetingResolver.resolve(bolt, me, a, state); counts.add(t.length); t.forEach(x => struck.add(x)); }
    assert.equal(struck.size, 4);
    assert.deepEqual([...counts].sort(), [2, 3, 4, 5, 6]);
    assert.ok(me.stats.resistance['lightning'] > 0.7, 'what it does to itself it hardly feels');
});

test('it bursts when it dies, at anyone; glass does not bleed, and a hammer is the way in', () => {
    assert.ok(def.traits.includes('unstable'));
    assert.equal(TRAIT_DEFINITIONS.unstable.triggers.onDeath.ability, 'splinterburst');
    const me = fighter('FULGURITE_CONSTRUCT', 'enemy');
    me.modifyResource('hp', -9999);
    const a = fighter('LEGIONARY', 'party'), [burst] = AbilityFactory.createAbilities(['splinterburst']);
    assert.ok(TargetingResolver.resolve(burst, me, me, { activeEnemies: [me], activeParty: [a] }, true).every(t => t === a));
    assert.ok(me.stats.resistance['blunt'] < 0);
    assert.ok(def.tags.includes('CONSTRUCT'));
});

test('the golem is slow, heavy and hard to cut; a hammer and the cold are the way in', () => {
    const g = fighter('GLASS_GOLEM', 'enemy'), c = fighter('FULGURITE_CONSTRUCT', 'enemy');
    assert.ok(g.maxHp > 1.25 * c.maxHp, `${g.maxHp} to ${c.maxHp}`);
    assert.ok(g.stats.speed < c.stats.speed);
    for (const t of ['slash', 'pierce', 'lightning']) assert.ok(g.stats.resistance[t] >= 0.4, t);
    for (const t of ['blunt', 'ice']) assert.ok(g.stats.resistance[t] < 0, t);
    for (const id of golem.abilities) assert.ok(A[id], id);
});
