// The traders whose stock grows with the acts (items/actStock.js), the Crazed Shopkeeper (story/encounters/crazedShopkeeper.js, his house in
// each village), and the wild deer that starts the Wild Hunt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACT_STOCK, actPool, actPicks, rollActStock } from '../../shared/items/actStock.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { gameState } from '../../shared/core/gameState.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { ACT_DEFINITIONS } from '../../shared/story/actDefinitions.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { EncounterModel } from '../../shared/story/encounterModel.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { HouseGenerator } from '../../shared/world/generators/houseGenerator.js';
import { LootTableDefinitions } from '../../shared/items/lootTableDefinitions.js';
import { STRUCTURES } from '../../shared/world/structures.js';

const value = (id) => ItemDefinitions[id].value || 0;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('every item a trader can stock exists', () => {
    for (const [id, stock] of Object.entries(ACT_STOCK)) for (const [act, a] of Object.entries(stock.acts))
        for (const p of a.pool) assert.ok(ItemDefinitions[p.id], `${id} act ${act}: ${p.id}`);
});

test('each act a trader carries more, and better: the stock\'s average worth rises act by act', () => {
    for (const id of ['suspicious_merchant', 'crazed_shopkeeper']) {
        let lastPicks = 0, lastWorth = 0;
        for (const act of [1, 2, 3, 4]) {
            assert.ok(actPicks(id, act) > lastPicks, `${id}: more things in act ${act}`);
            lastPicks = actPicks(id, act);
            const worth = mean(Array.from({ length: 300 }, () => mean(rollActStock(id, act, rand).map(w => value(w.id)))));
            assert.ok(worth > lastWorth * 1.15, `${id} act ${act}: ${worth.toFixed(0)} worth more than act ${act - 1} (${lastWorth.toFixed(0)})`);
            lastWorth = worth;
        }
    }
});

test('a rolled stock holds as many things as the act says, none twice, with stacks of the right size', () => {
    for (const act of [1, 2, 3, 4]) {
        const s = rollActStock('crazed_shopkeeper', act, rand);
        assert.equal(s.length, actPicks('crazed_shopkeeper', act));
        assert.equal(new Set(s.map(w => w.id)).size, s.length);
        for (const w of s) {
            const p = actPool('crazed_shopkeeper', act).find(q => q.id === w.id);
            const [lo, hi] = p.qty || [1, 1];
            assert.ok(w.qty >= lo && w.qty <= hi, `${w.id} x${w.qty}`);
        }
    }
    assert.equal(actPicks('suspicious_merchant', 9), actPicks('suspicious_merchant', 4), 'past the last act: the last act\'s stock');
});

test('both traders open a shop with their act stock', () => {
    const shopOf = (enc, stage) => enc.stages[stage].decisions.find(d => d.type === 'open_shop');
    assert.equal(shopOf(encounterDefinitions.suspicious_merchant, 'discovery').actStock, 'suspicious_merchant');
    for (const s of ['act1', 'act2', 'act3', 'act4', 'act1_spoken', 'act4_spoken'])
        assert.equal(shopOf(encounterDefinitions.crazed_shopkeeper, s).actStock, 'crazed_shopkeeper', s);
});

test('the shopkeeper is met as the act he is in: frightened, fraying, unravelling, mad; and speaking to him frightens him', () => {
    const keep = gameState.milestones, quests = gameState.quests;
    gameState.quests = { active: {}, completed: ['shackled1', 'shopkeepers_brother'], trackedIds: [] };   // (he has his tonics: his shop is open)
    const enc = encounterDefinitions.crazed_shopkeeper;
    try {
        const order = Object.keys(ACT_DEFINITIONS).map(Number).sort((a, b) => a - b);
        for (const act of order.filter(n => n <= 4)) {
            gameState.milestones = order.filter(n => n <= act).map(n => ACT_DEFINITIONS[n].milestone).filter(Boolean);
            if (ActSystem.getAct() !== act) continue;   // an act reached some other way (a world flag): its opening is checked by name below
            assert.equal(new EncounterModel(enc).currentStageId, `act${act}`);
        }
    } finally { gameState.milestones = keep; gameState.quests = quests; }
    for (const n of [1, 2, 3, 4]) {
        const speak = enc.stages[`act${n}`].decisions.find(d => d.text === 'Speak to him.');
        assert.equal(speak.outcomes[0].results[0].payload.stageId, `act${n}_spoken`);
        assert.ok(enc.stages[`act${n}_spoken`].play.some(([, who, verb]) => who !== 'hero' && ['hop', 'back', 'mark'].includes(verb)), 'he jumps when spoken to');
    }
});

test('his house: one door per village (SHOPKEEPER_HOUSE_DOOR), and inside him behind his counter, where he can be spoken to', () => {
    assert.equal(STRUCTURES.ABANDONED_VILLAGE.shopkeeper, true);
    assert.equal(STRUCTURES.ABANDONED_VILLAGE_SNOWY.shopkeeper, true, 'the snowy village too');
    assert.equal(MAP_OBJECTS_DEFINITIONS.SHOPKEEPER_HOUSE_DOOR.interaction.roomType, 'SHOPKEEPER_HOUSE');
    assert.equal(MAP_OBJECTS_DEFINITIONS.CRAZED_SHOPKEEPER_NPC.interaction.id, 'crazed_shopkeeper');
    for (let i = 0; i < 60; i++) {
        const g = new HouseGenerator(500 + i, 'SHOPKEEPER_HOUSE', INTERIOR_DEFINITIONS.SHOPKEEPER_HOUSE, `${i}_${i * 3}`);
        assert.ok(g.residentPos, `house ${i}: he is there`);
        const [c, r] = g.residentPos;
        assert.equal(g.furniture.objectAt(c, r), 'CRAZED_SHOPKEEPER_NPC');
        const F = g.furniture;
        const open = [[c - 1, r], [c + 1, r], [c, r + 1]].some(([x, y]) => F.walk(x, y) && !F.solid.has(x + ',' + y));
        assert.ok(open, `house ${i}: a side of him is open to speak to him from`);
        // a shop: goods on the wall behind him, his counter before him, wares along the sides, and the middle of the floor left to whoever comes in
        const hall = g.shopRoom, a = F.area(hall), ids = [...F.items.values()], at = (x, y) => F.objectAt(x, y);
        assert.deepEqual([c, r], [0, a.r0 + 1], 'a tile from the wall'); assert.ok(/^SHOP_SHELF/.test(at(c, r - 1))); assert.equal(at(c, r + 1), 'SHOP_COUNTER');
        assert.ok(ids.filter((id) => /^SHOP_SHELF/.test(id)).length >= 5 && ids.filter((id) => /^SHOP_DISPLAY/.test(id)).length >= 2 && ids.includes('SHOP_RACK'), `house ${i}: ${ids}`);
        for (let y = r + 2; y <= a.r1; y++) for (let x = -3; x <= 3; x++) assert.ok(!F.solid.has(`${x},${y}`), `house ${i}: nothing stands in the middle (${x},${y})`);
        for (let y = a.r0; y <= a.r1; y++) for (let x = a.c0; x <= a.c1; x++) assert.ok(!/^(CHAIR|STOOL|TABLE_LONG)$/.test(at(x, y) || ''));
        assert.ok(g.callRow > r + 2 && g.callRow < hall.maxR - 2 && g.calledAt(0, g.callRow) && !g.calledAt(0, hall.maxR - 1) && !g.calledAt(hall.maxC + 3, g.callRow), 'he calls out in the middle of the room');
    }
    const plain = new HouseGenerator(500, 'ABANDONED_HOUSE', INTERIOR_DEFINITIONS.ABANDONED_HOUSE, '0_0');
    assert.equal(plain.residentPos, undefined, 'nobody in an ordinary house');
});

test('the wild deer grazes where it stands, starts the Wild Hunt within 5 tiles all round (or spoken to), and a clean kill is a large haul of leather', () => {
    const deer = MAP_OBJECTS_DEFINITIONS.DEER;
    assert.equal(deer.interaction.id, 'wild_hunt');
    assert.equal(deer.interaction.triggerRadius, 5);
    assert.ok(!deer.wander && deer.isSolid, 'it never leaves its spot, and can be walked up to');
    assert.ok(deer.character.sheet && deer.character.idle.every(c => c >= 0 && c < 8));
    const hunt = encounterDefinitions.wild_hunt.stages.successful_hunt.decisions[0].outcomes[0].results;
    assert.ok(hunt.some(r => r.type === 'DESTROY_OBJECT'), 'the deer is gone once hunted');
    const table = hunt.find(r => r.type === 'ROLL_LOOT_TABLE').payload.lootTableId;
    const leather = LootTableDefinitions[table].items.find(i => i.id === 'leather');
    assert.ok(leather.dropRate === 1 && leather.min >= 10, 'at least 10 leather, every time');
});

test('the deer\'s ring is 5 tiles from its whole body, every side (the overworld scan reaches that far)', async () => {
    const { mapObjectFactory } = await import('../../shared/world/mapObjectsFactory.js');
    const { BIOME_DEFINITIONS } = await import('../../shared/world/biomeDefinitions.js');
    const { OverworldController } = await import('../../frontend/src/screens/overworld/overworldController.js');
    const deer = mapObjectFactory.create('DEER', 10, 10, BIOME_DEFINITIONS.PLAINS);
    const wm = { getObject: (c, r) => (c === 10 && r === 10 ? deer : null), ensureChunkLoaded() {} };
    const P = OverworldController.prototype;
    const keep = { ...gameState.player };
    const near = (c, r) => { gameState.player.col = c; gameState.player.row = r; return P.findEncounterZones.call({ worldManager: wm, seesPlayer: P.seesPlayer, sightClear: P.sightClear, sightOf: P.sightOf, watches: P.watches, sameLevel: P.sameLevel, busyObject: P.busyObject }, c, r).size > 0; };
    try {
        // within 5 of its cell, diagonals included
        for (let r = 2; r <= 18; r++) for (let c = 2; c <= 19; c++) {
            if (c === 10 && r === 10) continue;
            const inside = c >= 5 && c <= 15 && r >= 5 && r <= 15;
            assert.equal(near(c, r), inside, `player at ${c},${r}`);
        }
    } finally { Object.assign(gameState.player, keep); }
});

test('coming near the deer starts the hunt once; backed away from, it waits to be walked up to and interacted with', async () => {
    const { events } = await import('../../shared/core/eventBus.js');
    const { OverworldController } = await import('../../frontend/src/screens/overworld/overworldController.js');
    const deer = { id: 'DEER', col: 10, row: 10, ...MAP_OBJECTS_DEFINITIONS.DEER }, bear = { id: 'X', col: 30, row: 10, interaction: { type: 'ENCOUNTER', id: 'x', triggerRadius: 5 } };
    const started = [], note = (d) => started.push(d.id); events.on('INTERACT', note);
    let near = [];
    const me = { findEncounterZones: () => new Map(near.map((o) => [o.id, o])), setAnimIdle() {}, seesPlayer: () => true, stepBack: () => null, worldManager: {}, encounterZones: new Map() };
    const step = (...o) => { near = o; return OverworldController.prototype.checkEncounterZones.call(me); };
    try {
        for (let k = 0; k < 3; k++) { step(deer); step(); step(bear); step(); }
        assert.deepEqual(started, ['wild_hunt', 'x', 'x', 'x'], 'the deer once, any other each time it is come near');
    } finally { if (events.off) events.off('INTERACT', note); }
});

test('the shopkeeper always sells a pickaxe, a handaxe and 3 healing tonics, in every act, and the roll never repeats them', async () => {
    const { SHOPKEEPER_ALWAYS } = await import('../../shared/story/encounters/crazedShopkeeper.js');
    const want = { pickaxe: 1, handaxe: 1, healing_tonic: 3 };
    for (const s of ['act1', 'act1_spoken', 'act2', 'act2_spoken', 'act3', 'act3_spoken', 'act4', 'act4_spoken']) {
        const shop = encounterDefinitions.crazed_shopkeeper.stages[s].decisions.find(d => d.type === 'open_shop');
        assert.deepEqual(Object.fromEntries(shop.wares.map(w => [w.id, w.qty])), want, s);
    }
    for (const w of SHOPKEEPER_ALWAYS) assert.ok(ItemDefinitions[w.id], w.id);
    const fixed = SHOPKEEPER_ALWAYS.map(w => w.id);
    for (const act of [1, 2, 3, 4]) for (let i = 0; i < 200; i++) {
        const s = rollActStock('crazed_shopkeeper', act, Math.random, fixed);
        assert.ok(!s.some(w => fixed.includes(w.id)), `act ${act}: nothing rolled twice`);
        assert.equal(s.length, actPicks('crazed_shopkeeper', act), 'still a full rolled stock besides');
    }
});

test('he is spoken to across his counter, from anywhere along it', async () => {
    const { OverworldController } = await import('../../frontend/src/screens/overworld/overworldController.js');
    const keep = { ...gameState.player }, him = { id: 'CRAZED_SHOPKEEPER_NPC', character: {}, interaction: {} }, desk = { id: 'SHOP_COUNTER', across: true };
    assert.ok(MAP_OBJECTS_DEFINITIONS.SHOP_COUNTER.across);
    const faced = (c, r, direction) => {
        Object.assign(gameState.player, { col: c, row: r });
        return OverworldController.prototype.getFacedObject.call({ player: { x: c * 32, y: r * 32, direction }, config: { TILE_SIZE: 32 }, worldManager: { getObjectAt: (x, y) => (x === 0 && y === -3 ? him : y === -2 && x >= -2 && x <= 1 ? desk : null) } });
    };
    for (let c = -2; c <= 1; c++) assert.equal(faced(c, -1, 'UP'), him, `from ${c}`);
    assert.equal(faced(3, -1, 'UP'), null); assert.equal(faced(-1, -3, 'RIGHT'), him, 'or beside him'); Object.assign(gameState.player, keep);
});
