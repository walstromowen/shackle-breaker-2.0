// backend/test/headhunter.test.js: `npm test`. Ignacio Cuervo of the Headhunters: his camp, the long trail of the Poacher's Nightmare and its cave (world/headhunter.js), his
// scenes (story/encounters/story/headhunter.js), his covenant (story/covenants.js) and its hunt between players (engine/multiplayerSocial.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { LAND } from '../../shared/world/landPlan.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { pickTrail, trailPlan, headhunterObjects, huntArea, tracksLead, SIGNS, HUNT } from '../../shared/world/headhunter.js';
import { questTargets } from '../../shared/world/questMarkers.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { salvageYield } from '../../shared/items/salvage.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { setWorldFlag, isWorldFlag } from '../../shared/story/worldStory.js';
import { Covenants, COVENANTS, HUNT as RULES } from '../../shared/story/covenants.js';
import { BattleRewardSystem } from '../../shared/battle/battleRewardSystem.js';
import { multiplayerSocial as social } from '../../frontend/src/engine/multiplayerSocial.js';
import { multiplayerSession } from '../../frontend/src/engine/multiplayerSession.js';
import { multiplayer } from '../../frontend/src/engine/multiplayerClient.js';
import { serializeEntity } from '../../frontend/src/engine/saveManager.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
/* `fn` in a world of its own, put back after */
function fresh(seed, fn) {
    const was = { seed: gameState.seed, quests: gameState.quests, milestones: gameState.milestones, world: { ...gameState.world }, members: gameState.party.members.slice(), currency: gameState.party.currency, inventory: gameState.party.inventory.slice() };
    Object.assign(gameState, { seed, quests: { active: {}, completed: [], trackedIds: [] }, milestones: [] });
    Object.assign(gameState.world, { changes: {}, headhunterCamp: null, isInterior: false });
    try { return quiet(fn); } finally {
        Object.assign(gameState, { seed: was.seed, quests: was.quests, milestones: was.milestones }); Object.assign(gameState.world, was.world);
        gameState.party.members.splice(0, gameState.party.members.length, ...was.members); gameState.party.currency = was.currency; gameState.party.inventory.splice(0, gameState.party.inventory.length, ...was.inventory);
    }
}
/* a world with his camp in it: the first place of the forest, out from the middle of the land, that a trail leads from */
function campIn(seed, fn) {
    return fresh(seed, () => {
        const wm = new WorldManager(), terrain = wm.terrain, land = terrain.land;
        for (let k = 0; k < 26; k++) for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
            if (terrain._naturalBiomeAt((x + 0.5) * LAND.CELL | 0, (y + 0.5) * LAND.CELL | 0).id !== 'MARIONETTE_FOREST') continue;
            const n = land.node(x, y);
            if (n.kind !== 'MIRE' || n.biome !== 'MARIONETTE_FOREST') continue;
            // (walked up to from every side: it is claimed while it is still out of the picture)
            for (const [dx, dy] of [[36, 0], [-36, 0], [0, 24], [0, -24]]) for (let i = 0; i < 3 && !gameState.world.headhunterCamp; i++) wm.noticeHeadhunter(Math.round(n.x) + dx + i, Math.round(n.y) + dy);
            if (gameState.world.headhunterCamp) return fn(wm, terrain);
        }
        assert.fail('no camp in this world');
    });
}
const take = () => { gameState.quests.active[HUNT] = { progress: {} }; };
const standing = (terrain) => { const out = new Map(); headhunterObjects(out, terrain); return out; };
const ids = (out) => new Set([...out.values()].filter(Boolean));
const cells = (out, id) => [...out].filter(([, v]) => v === id).map(([k]) => k.split(',').map(Number));

test('the trail: a long way through the forest, a kill on it, and a cave at the end of it', () => {
    for (const seed of [4242, 77]) campIn(seed, (wm, terrain) => {
        const p = trailPlan(terrain), prints = p.legs.flat();
        assert.equal(p.legs.length, 2); assert.equal(p.signs.length, 1);
        assert.ok(prints.length >= 60, `${seed}: ${prints.length} prints, one every three steps`);
        assert.ok(p.legs.every((l) => l.length >= 5), `${seed}: each part of it is walked: ${p.legs.map((l) => l.length)}`);
        assert.ok(Math.hypot(p.door[0] - p.npc[0], p.door[1] - p.npc[1]) > 80, `${seed}: the cave is far off`);
        for (const [c, r] of [p.npc, p.cave, ...p.signs, ...prints]) assert.equal(terrain._naturalBiomeAt(c, r).id, 'MARIONETTE_FOREST', `${seed}: ${c},${r} is in the forest`);
        // no gap in it: from each print the next is a few steps on, and a sign lies where a part ends
        p.legs.forEach((leg, n) => leg.forEach(([c, r], i) => { const to = leg[i + 1]; if (to) assert.ok(Math.hypot(to[0] - c, to[1] - r) <= 12, `${seed}: part ${n}, print ${i}`); }));
        p.signs.forEach(([c, r], n) => { const e = p.legs[n].at(-1); assert.ok(Math.hypot(e[0] - c, e[1] - r) <= 9, `${seed}: sign ${n + 1} is by the tracks`); });
        assert.equal(trailPlan(terrain), p, 'worked out once');
    });
});

test('what stands along it, as the hunt goes on', () => campIn(4242, (wm, terrain) => {
    const p = trailPlan(terrain);
    let now = standing(terrain);
    assert.deepEqual([...ids(now)].sort(), ['CAMPFIRE', 'DEAD_TREE', 'HEADHUNTER_NPC_WAITING', 'OAK_TREE_1', 'TROPHY_RACK'], 'before he is met: his camp, the trees on the rock of the cave, and nothing else');
    setWorldFlag('headhunter_met'); take();
    now = standing(terrain);
    assert.ok(ids(now).has('HEADHUNTER_NPC') && !ids(now).has('HEADHUNTER_NPC_WAITING'));
    // the marker: one wide ring round the tracks followed now, whose middle is none of the places on the way
    const ring = (n) => {
        const [t, ...more] = questTargets(wm).filter((q) => q.questId === HUNT), off = ([c, r]) => Math.hypot(c - t.col, r - t.row);
        assert.ok(!more.length && t.radius >= 25, `a ring of ${t.radius}`); assert.ok(p.legs[n].every((at) => off(at) < t.radius), 'all of those tracks are in it');
        for (const at of [...p.signs, p.door]) assert.ok(off(at) > 8 && Math.abs(off(at) - t.radius) > 6, 'neither its middle nor its rim tells where they lead');
    };
    SIGNS.forEach((s, n) => {
        const on = standing(terrain), known = cells(on, s.id);
        assert.deepEqual(known, [p.signs[n]], `sign ${n + 1}`);
        assert.ok(!ids(on).has('FOREST_CAVE_ENTRANCE'), 'no cave yet');
        ring(n);
        setWorldFlag(s.flag);
        assert.ok(ids(standing(terrain)).has(s.after), 'it stays as it was left');
    });
    now = standing(terrain);
    assert.deepEqual(cells(now, 'FOREST_CAVE_ENTRANCE'), [p.cave]);
    // a mouth in a wall of rock two levels tall, as every cave's is, and the ground about it never higher than one level above what is beside it
    wm.ensureChunkLoaded(...p.cave); const m = wm.getObject(...p.cave), lv = (c, r) => terrain._getLevel(c, r), [c0, r0, c1, r1] = p.rock;
    assert.equal(m && m.id, 'FOREST_CAVE_ENTRANCE'); assert.equal(D.FOREST_CAVE_ENTRANCE.interaction.roomType, 'FOREST_CAVE');
    for (let i = 0; i < 3; i++) assert.deepEqual([1, 0, -1, -2, -3, -4].map((d) => lv(p.cave[0] + i, p.cave[1] + d)), [2, 2, 2, 3, 4, 4], `column ${i}`);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) assert.ok(Math.abs(lv(c, r) - lv(c + x, r + y)) < 2 , `${c},${r}`);
    let [c, r] = p.legs[SIGNS.length - 1].at(-1); const seen = new Set([c + ',' + r]), Q = [[c, r]];   // and walked to from the last of the signs
    while (Q.length && !seen.has(p.door + '')) { [c, r] = Q.shift(); for (const [dir, x, y] of [['UP', 0, -1], ['DOWN', 0, 1], ['LEFT', -1, 0], ['RIGHT', 1, 0]]) { const k = `${c + x},${r + y}`; if (!seen.has(k) && seen.size < 60000 && wm.canMove(c, r, c + x, r + y, dir)) { seen.add(k); Q.push([c + x, r + y]); } } }
    assert.ok(seen.has(p.door + ''), 'the mouth is walked into');
    ring(1);
    // it is seen going the way the tracks go on, a way off
    const way = tracksLead(), far = (a, b) => Math.hypot(a.col - b[0], a.row - b[1]);
    assert.ok(far(way.near, p.signs[0]) >= 6 && far(way.beside, p.signs[0]) >= 5, 'not within reach'); assert.ok(far(way.on, p.signs[0]) > far(way.near, p.signs[0]) + 3, 'and away');
    assert.ok([way.near, way.on].every((at) => p.legs[1].some((t) => t[0] === at.col && t[1] === at.row)), 'on its own tracks');
    const cast = encounterDefinitions.nightmare_kill.cast; assert.deepEqual([cast.beast.at, cast.on.at], [way.beside, way.on]);
    gameState.quests = { active: {}, completed: [HUNT], trackedIds: [] };
    now = standing(terrain);
    assert.ok(![...ids(now)].some((id) => /^NIGHTMARE_TRACKS/.test(id)), 'the tracks are gone with the hunt');
    assert.ok(ids(now).has('FOREST_CAVE_ENTRANCE'), 'the cave is not');
}));

test('the overgrown cave: the forest gone underground, and the Nightmare before its nest while it is hunted', () => fresh(4242, () => {
    const made = (seed) => { const cave = InteriorFactory.create(seed, 'FOREST_CAVE', `5_5_${seed}`); return [...cave.objects.values()].filter((o) => typeof o === 'string'); };
    for (const seed of [3, 1234, 90210]) {
        gameState.quests.active = {}; gameState.world.changes = {}; gameState.milestones = [];
        let all = made(seed);
        assert.ok(all.includes('NIGHTMARE_NEST') && !all.some((id) => /^POACHERS_NIGHTMARE/.test(id)), `${seed}: nobody home`);
        assert.ok(['CAVE_ROOTS', 'CAVE_FERN', 'CAVE_PLANT', 'CAVE_VINES', 'IVY_PATCH', 'SWAMP_REEDS', 'LILY_PADS', 'CAVE_WATERFALL', 'GLOWSHROOM_S', 'GLOWSHROOM_M'].every((k) => all.some((id) => id.startsWith(k))), `${seed}: overgrown`);
        assert.ok(!all.some((id) => /GLOWSHROOM_[LG]/.test(id)), `${seed}: no big mushrooms`);
        assert.ok(!all.some((id) => /SKELETON|ORE_DEPOSIT/.test(id)), `${seed}: no mine and no catacomb`);
        take(); all = made(seed);
        assert.equal(all.filter((id) => id === 'POACHERS_NIGHTMARE_NPC').length, 1, `${seed}: it is there`);
        gameState.quests.active[HUNT].progress.obj_kill_nightmare = 1; setWorldFlag('nightmare_slain'); all = made(seed);
        assert.ok(all.includes('POACHERS_NIGHTMARE_DEAD') && !all.includes('POACHERS_NIGHTMARE_NPC'), `${seed}: it lies there`);
    }
}));

test('its stream: waded from the spring to the lair, its deep crossed by nobody, and everything in the cave walked to all the same', () => fresh(4242, () => {
    take();
    const was = gameState.world.isInterior; gameState.world.isInterior = true;
    try {
        for (const seed of [3, 1234, 90210, 777]) {
            const cave = InteriorFactory.create(seed, 'FOREST_CAVE', `5_5_${seed}`), wm = new WorldManager(); wm.terrain = cave;
            const seen = new Set([`${cave.doorCol},${cave.doorRow + 1}`]), queue = [[cave.doorCol, cave.doorRow + 1]]; let waded = 0, deep = 0;
            while (queue.length) {
                const [a, b] = queue.shift();
                for (const [dir, dc, dr] of [['UP', 0, -1], ['DOWN', 0, 1], ['LEFT', -1, 0], ['RIGHT', 1, 0]]) { const c = a + dc, r = b + dr, k = `${c},${r}`; if (!seen.has(k) && wm.canMove(a, b, c, r, dir)) { seen.add(k); queue.push([c, r]); } }
            }
            for (let r = cave.bounds.minR; r <= cave.bounds.maxR; r++) for (let c = cave.bounds.minC; c <= cave.bounds.maxC; c++) {
                const w = cave.waterAt(c, r), on = seen.has(`${c},${r}`); assert.equal(wm.isWater(c, r), w > 0, `${seed}: ${c},${r}`);
                if (w === 2) { deep++; assert.ok(!on, `${seed}: nobody in the deep`); } else if (w && on) waded++;
            }
            assert.ok(waded > 300 && deep > 20, `${seed}: ${waded} cells waded, ${deep} deep`);
            const near = ([c, r], n) => { for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (seen.has(`${c + x},${r + y}`)) return true; return false; };
            for (const [k, id] of cave.objects) if (/CHEST|NIGHTMARE_NPC/.test(id)) assert.ok(near(k.split(',').map(Number), 1), `${seed}: ${id} at ${k}`);
            for (const spot of Object.values(cave.at)) assert.ok(near(spot, 4), `${seed}: every room`);
            assert.ok(cave.clumps.every((m) => m.length)); assert.ok(near([cave.fall[0], cave.fall[1] + 1], 2), `${seed}: up to the fall`);
        }
        const size = (k) => D[`GLOWSHROOM_${k}1`]; let last = { height: 0, light: { radius: 0 } };
        for (const k of 'SM') { assert.ok(size(k).height > last.height && size(k).light.radius > last.light.radius, 'the bigger the mushroom the more light'); last = size(k); }
    } finally { gameState.world.isInterior = was; }
}));

test('the quest: the trail, the kill, its skull, and back to him', () => fresh(1, () => {
    const q = QuestDefinitions[HUNT];
    assert.ok(STORY_QUESTS.has(HUNT)); assert.equal(q.turnIn, 'HEADHUNTER_IGNACIO'); assert.ok(ItemDefinitions[q.find].questItem);
    for (const s of SIGNS) assert.ok(isWorldFlag(s.flag) && q.objectives[0].targetIds.includes(s.flag));
    const h = encounterDefinitions.headhunter, open = () => h.initialStage();
    assert.equal(open(), 'calls');
    setWorldFlag('headhunter_met'); assert.equal(open(), 'again');
    take(); assert.equal(open(), 'waiting');
    gameState.quests.active[HUNT].progress = { obj_nightmare_trail: 1, obj_kill_nightmare: 1 };
    assert.ok(QuestModel.checkCompletion(gameState, HUNT)); assert.equal(open(), 'return');
    gameState.quests = { active: {}, completed: [HUNT], trackedIds: [] };
    gameState.party.members.splice(0, gameState.party.members.length, EntityFactory.create('HUMANOID', { name: 'Hero', level: 7 }));
    assert.equal(open(), 'after');
    Covenants.join('headhunters', gameState.party.members[0]); assert.equal(open(), 'member');
}));

test('the oath is not offered before the hunt is done, and every sign has its way on', () => {
    const h = encounterDefinitions.headhunter, joins = (s) => s.decisions.some((d) => JSON.stringify(d.outcomes || []).includes('JOIN_COVENANT'));
    assert.deepEqual(Object.keys(h.stages).filter((id) => joins(h.stages[id])).sort(), ['after', 'member', 'offer_2']);
    const to = (id) => JSON.stringify(h.stages[id].decisions);
    for (const id of ['calls', 'meet_2', 'task_3', 'sent', 'waiting', 'again']) assert.ok(!to(id).includes('"offer'), `${id} does not lead to the oath`);
    for (const [id, flag] of [['nightmare_kill', 'nightmare_sign_3']]) assert.ok(JSON.stringify(encounterDefinitions[id].stages).includes(flag), `${id} can be read`);
    const fights = JSON.stringify(encounterDefinitions.poachers_nightmare.stages).match(/"POACHERS_NIGHTMARE"/g);
    assert.equal(fights.length, 2, 'woken, or struck first');
});

test('the Nightmare is met nowhere else: the deer is frightened by a stag', () => {
    const holds = Object.values(encounterDefinitions).filter((e) => JSON.stringify(e.stages).includes('"POACHERS_NIGHTMARE"')).map((e) => e.id);
    assert.deepEqual(holds, ['poachers_nightmare']);
    const w = JSON.stringify(encounterDefinitions.wild_hunt);
    assert.ok(!/[Nn]ightmare/.test(w), 'nothing of it is left in the Wild Hunt'); assert.ok(w.includes('stag_seen'));
});

test('the covenant: five ranks, his armour sold nowhere else, and great heads count for more', () => fresh(1, () => {
    const cv = COVENANTS.headhunters, hero = EntityFactory.create('HUMANOID', { name: 'Hero', level: 7 });
    assert.equal(cv.ranks.length, 5); assert.ok(ENTITY_DEFINITIONS[cv.leader]);
    for (const other of Object.values(COVENANTS)) if (other !== cv) for (const i of cv.insights) assert.ok(!other.insights.includes(i), `${i} is theirs alone`);
    Covenants.join('headhunters', hero);
    const wares = Covenants.waresFor('headhunters', 1, hero).map((w) => w.id), set = wares.filter((id) => id.startsWith('headhunters_'));
    assert.equal(set.length, 5); assert.deepEqual(set.map((id) => ItemDefinitions[id].slot).sort(), ['arms', 'feet', 'head', 'legs', 'torso']);
    for (const id of set) assert.ok(ItemDefinitions[id].icon.col === 9 && salvageYield({ defId: id, definition: ItemDefinitions[id], level: 1, slot: ItemDefinitions[id].slot }) !== undefined, id);
    const wolf = { level: 6, tags: ['BEAST'] }, boss = { level: 10, tags: ['BOSS', 'ELITE'] };
    assert.equal(BattleRewardSystem.reputationFor([wolf, boss]), 16);
    assert.equal(BattleRewardSystem.reputationFor([wolf, boss], 'dreamers'), 16);
    assert.equal(BattleRewardSystem.reputationFor([wolf, boss], 'headhunters'), 56);
}));

/* ------------------------------------------------------------------------------------------ the hunt between players */
function online(fn) {
    return fresh(1, () => {
        const sent = [], began = [], on = (d) => began.push(d), keep = { you: multiplayer.you, send: social._send, scene: social._scene, active: Object.getOwnPropertyDescriptor(multiplayerSession, 'active'), said: social._say };
        const said = [];
        multiplayer.you = { id: 'me' }; social._send = (m, to) => sent.push({ m, to }); social._scene = () => 'overworld'; social._say = (t) => said.push(t);
        Object.assign(social, { outgoing: null, incoming: null, prompt: null, trade: null, battle: null, huntedUntil: 0 }); social.hunted.clear();
        gameState.party.members.splice(0, gameState.party.members.length, EntityFactory.create('HUMANOID', { name: 'Hero', level: 7 }));
        gameState.party.currency = 300;
        events.on('MP_START_BATTLE', on);
        try { return fn({ sent, began, said, hero: gameState.party.members[0] }); } finally {
            events.off('MP_START_BATTLE', on); multiplayer.you = keep.you; delete social._send; delete social._scene; delete social._say;
            Object.assign(social, { outgoing: null, prompt: null, battle: null, duelBackup: null, huntedUntil: 0, _startingMp: null }); social.hunted.clear();
        }
    });
}
const theirs = (level = 9) => [serializeEntity(EntityFactory.create('HUMANOID', { name: 'Rival', level }))];

test('only a Headhunter is offered the hunt, and the other player is not asked', () => online(({ sent, began, said, hero }) => {
    social.openPlayerMenu('them'); assert.ok(!social.prompt.options.some((o) => o.id === 'hunt')); social.prompt = null;
    social.hunt('them'); assert.equal(sent.length, 0, 'not for whoever is not sworn');
    Covenants.join('headhunters', hero);
    social.openPlayerMenu('them'); assert.ok(social.prompt.options.some((o) => o.id === 'hunt')); social.prompt.onPick('hunt'); social.prompt = null;
    assert.deepEqual([sent[0].m.k, sent[0].m.kind, sent[0].m.level, sent[0].to], ['rq', 'hunt', 7, 'them']);
    social._onAnswer('them', { rid: sent[0].m.rid, ok: true, party: theirs(), level: 9, gold: 60 });
    const spec = sent[1].m.spec;
    assert.deepEqual(spec.hunt, { hunter: 'me', bounty: RULES.bounty(9), gold: { me: 300, them: 60 } });
    assert.ok(spec.noEscape && began[0].context.noEscape, 'nobody runs from it');
    assert.equal(began[0].context.mp.kind, 'duel'); assert.ok(began[0].context.mp.hunt);
    // won: they pay what they have, and he stands higher
    hero.hp = 1; gameState.party.currency = 0;
    assert.equal(social.battleEnded(began[0].context.mp, { victory: true }), true);
    assert.equal(gameState.party.currency, 360, 'never more than the loser carries');
    assert.ok(gameState.party.members[0].hp > 1, 'the party is as it was before it');
    assert.equal(Covenants.reputationOf(gameState.party.members[0]), RULES.reputation);
    social.hunt('them'); assert.equal(sent.length, 2, 'not the same one again so soon'); assert.match(said.at(-1), /already/);
}));

test('whoever is hunted answers at once, pays when they lose, and is left alone for a while', () => online(({ sent, said }) => {
    const ask = (more = {}) => { social._onRequest('foe', { k: 'rq', rid: 'r', kind: 'hunt', level: 8, ...more }); return sent.at(-1).m; };
    assert.equal(ask({ level: 13 }).why, 'weak', 'nobody is hunted by someone far above them');
    social._scene = () => 'encounter'; assert.equal(ask().why, 'busy'); social._scene = () => 'overworld';
    const yes = ask();
    assert.ok(yes.ok && yes.party.length === 1 && yes.level === 7 && yes.gold === 300); assert.equal(social.prompt, null, 'nothing is asked'); assert.match(said.at(-1), /come for your head/);
    assert.equal(ask().why, 'rested');
    social.duelBackup = social._duelSnapshot();
    social.battleEnded({ kind: 'duel', bid: 'b', opponent: 'foe', hunt: { hunter: 'foe', bounty: 90, gold: { me: 300, foe: 10 } } }, { victory: false });
    assert.equal(gameState.party.currency, 210);
    social.duelBackup = social._duelSnapshot();
    social.battleEnded({ kind: 'duel', bid: 'c', opponent: 'foe' }, { victory: false });
    assert.equal(gameState.party.currency, 210, 'a duel is still for nothing, and a hunt called off too');
}));

test('he is walked up to and spoken to, never met by coming near; nobody is moved off from beside him, and he speaks plain English', () => {
    for (const id of ['HEADHUNTER_NPC_WAITING', 'HEADHUNTER_NPC']) assert.deepEqual(D[id].interaction, { type: 'ENCOUNTER', id: 'headhunter' }, id);
    for (const [id, s] of Object.entries(encounterDefinitions.headhunter.stages)) {
        assert.ok(!(s.play || []).some((c) => c[1] === 'hero' && ['walk', 'run', 'back'].includes(c[2])), `${id}: the hero is beside him already`);
        assert.ok(!/amigo|señor|\bs[ií]\b|[¿¡ñáéíóú]|my saints|in the dark/i.test(JSON.stringify([s.text, s.decisions.map((d) => d.text)])), `${id}: ${s.text}`);
    }
});
