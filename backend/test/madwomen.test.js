// Madwomen among the madmen of an ambush, and what every animal has of attunement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { AbilityDefinitions } from '../../shared/abilities/abilityDefinitions.js';
import { ACT_DEFINITIONS } from '../../shared/story/actDefinitions.js';
import { linesOf, speakerOf } from '../../shared/story/voiceLines.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { speakingSide } from '../../shared/story/encounterPoses.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };

test('wherever madmen ambush the player, a madwoman may be among them, less often than a man', () => {
    let pools = 0;
    for (const [name, table] of Object.entries(SpawnTableDefinitions)) for (const pool of table.pools || []) {
        const man = (pool.members || []).find((m) => m.id === 'MAD_MAN'), woman = (pool.members || []).find((m) => m.id === 'MAD_WOMAN');
        if (!man || name === 'madman_pack') continue;
        pools++; assert.ok(woman && woman.weight > 0 && woman.weight < man.weight, name);
    }
    assert.ok(pools >= 10);
});

test('she fights with a dagger and throws them, and never with anything else', () => {
    for (let i = 0; i < 20; i++) {
        const her = quiet(() => EntityFactory.create('MAD_WOMAN', { level: 1 + (i % 6) })), arm = her.state.equipment.mainHand;
        assert.equal(arm.defId || arm.id || arm, 'dagger');
        assert.ok(her.state.abilities.includes('throw_dagger') && !her.state.abilities.includes('punch'));
    }
    const t = AbilityDefinitions.throw_dagger; assert.equal(t.range, 'ranged'); assert.equal(t.animationId, 'throw_dagger'); assert.ok(t.cost.stamina > 0);
    for (const act of Object.values(ACT_DEFINITIONS)) for (const a of ((act.enemies || {}).MAD_WOMAN || {}).abilities || []) assert.ok((AbilityDefinitions[a].tags || []).includes('dagger'), a);
});

test('every animal has some attunement, and insight enough to cast something small once taught it', () => {
    const cheapest = AbilityDefinitions.ice_shard.cost.insight;
    for (const [id, d] of Object.entries(ENTITY_DEFINITIONS)) if ((d.tags || []).includes('BEAST')) assert.ok(d.attributes.attunement >= 6, `${id}: ${d.attributes.attunement}`);
    for (const id of ['DOG', 'WOLF', 'BEAR', 'SNOW_LEOPARD']) { const a = quiet(() => EntityFactory.create(id, { level: 1 })); assert.ok(a.maxInsight >= cheapest, `${id}: ${a.maxInsight}`); }
});

test('the prisoners of the prologue all speak in the madmen\'s voice', () => {
    const { stages } = encounterDefinitions.prologue;
    assert.deepEqual([...new Set(linesOf('prologue', encounterDefinitions.prologue).map((l) => l.speaker))].sort(), ['MADMAN', 'NARRATOR']);
    const lit = (id) => speakingSide(speakerOf('prologue', id), stages[id].text, stages[id].left, stages[id].image);
    assert.equal(lit('addict_hush'), 'left', 'but it is the addict who is seen to speak'); assert.equal(lit('almost_there'), 'right');
});
