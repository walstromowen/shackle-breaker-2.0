// backend/test/fulgurite.test.js: `npm test`. The Fulgurite Construct (the Sea of Glass): an enemy of which nothing can be counted on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { AbilityFactory } from '../../shared/abilities/abilityFactory.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { StatusEffectDefinitions as SD } from '../../shared/abilities/statusEffectDefinitions.js';
import { TRAIT_DEFINITIONS } from '../../shared/abilities/traitDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { TargetingResolver } from '../../shared/battle/targetingResolver.js';
import { LootTableDefinitions } from '../../shared/items/lootTableDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';

const log = console.log; console.log = () => {};
test.after(() => { console.log = log; });
const def = ENTITY_DEFINITIONS.FULGURITE_CONSTRUCT;
const fighter = (id, team, level = 8) => { const c = new CombatantModel(EntityFactory.create(id, { level })); c.team = team; return c; };
const OWN = ['crooked_lash', 'wild_discharge', 'refraction', 'reassemble'];

test('it is drawn, heard, and drops things that exist', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const key of [def.spritePortrait, def.crySound, def.deathSound]) {
        const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), key);
    }
    const png = fs.readFileSync(new URL('../../frontend/src/assets/sprites/fulgurite_construct/fulgurite_construct_portrait.png', import.meta.url));
    assert.equal(png.readUInt32BE(16), 16 * def.frameSize);
    assert.equal(png.readUInt32BE(20), Math.ceil(def.battlePortraitFramesFront / 16) * def.frameSize, 'a frame for each of its loop');
    for (const i of LootTableDefinitions[def.lootTableId].items) assert.ok(ItemDefinitions[i.id], i.id);
    for (const id of OWN) assert.ok(def.abilities.includes(id), id);
});

test('no blow of it is like the last: the force, the kind of harm and the affliction are rolled each time', () => {
    const hits = { crooked_lash: new Set(), refraction: new Set() }, sizes = [], ills = new Set();
    for (const id of Object.keys(hits)) for (let i = 0; i < 400; i++) {
        const me = fighter('FULGURITE_CONSTRUCT', 'enemy'), foe = fighter('LEGIONARY', 'party', 20);
        const r = AbilitySystem.execute(id, me, foe);
        const m = r.message.match(/takes (\d+) (\w+) damage/);
        if (!m) continue;
        hits[id].add(m[2]);
        if (id === 'crooked_lash') sizes.push(Number(m[1]));
        for (const s of r.addedTags) ills.add(s);
    }
    assert.deepEqual([...hits.crooked_lash].sort(), ['blunt', 'pierce', 'slash']);
    assert.equal(hits.refraction.size, 9, `every element: ${[...hits.refraction]}`);
    assert.ok(Math.max(...sizes) > 4 * Math.max(1, Math.min(...sizes)), `from ${Math.min(...sizes)} to ${Math.max(...sizes)}`);
    assert.ok(ills.size >= 6, `${[...ills]}`);
    for (const id of ['crooked_lash', 'wild_discharge', 'refraction', 'splinterburst']) for (const e of A[id].effects) {
        assert.ok(Math.abs((e.powerRange[0] + e.powerRange[1]) / 2 - e.power) < 1e-9, `${id}: its written power is the average`);
    }
    for (const id of ['refraction', 'reassemble']) for (const s of A[id].randomStatus.pool) assert.ok(SD[s.id], s.id);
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

test('reassembling mends it by some amount and changes it, for better or worse', () => {
    const got = new Set(), healed = new Set();
    for (let i = 0; i < 200; i++) {
        const me = fighter('FULGURITE_CONSTRUCT', 'enemy', 20);
        me.modifyResource('hp', -Math.floor(me.maxHp * 0.7));
        const was = me.hp, r = AbilitySystem.execute('reassemble', me, me);
        assert.ok(r.success);
        healed.add(me.hp - was);
        r.addedTags.forEach(t => got.add(t));
    }
    assert.equal(got.size, A.reassemble.randomStatus.pool.length, `${[...got]}`);
    assert.ok(healed.size > 3, `${[...healed]}`);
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
