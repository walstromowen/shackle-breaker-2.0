// backend/test/patrolbusy.test.js: `npm test`. A patrol in an encounter is busy: it stands still while its encounter starts, no zone of it starts
// another, and once it is beaten it is taken off the map wherever it walked to (known by its home, not by the cell it stood on at the start).
// A level up shakes off every harmful status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';
import { ExperienceSystem } from '../../shared/characters/experienceSystem.js';
import { HARMFUL_STATUS_IDS } from '../../shared/abilities/statusEffectDefinitions.js';
import { multiplayerSocial } from '../../frontend/src/engine/multiplayerSocial.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };

/* a world with one madman (the world remembers him: world.changes) a few steps from the player */
function madmanWorld() {
    gameState.seed = 4242; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    Object.assign(gameState.world, { changes: {}, isInterior: false, structureChunks: {}, strangerHome: null, amputatorGraveyard: null, amputatorQuarry: null, nikoliCampfire: null, fallenPatrols: {} });
    const wm = new WorldManager();
    const sp = wm.findSpawnPoint();
    gameState.player.col = sp.col; gameState.player.row = sp.row;
    for (let y = sp.row - 32; y <= sp.row + 32; y += 16) for (let x = sp.col - 32; x <= sp.col + 32; x += 16) wm.ensureChunkLoaded(x, y);
    const home = wm._freeNear(sp.col + 4, sp.row + 4, 6);
    gameState.world.changes[wm._s(home[0], home[1])] = 'MADMAN_NPC';
    wm._placeObject(home[0], home[1], 'MADMAN_NPC');
    const all = () => [...wm.objects.values()].filter(o => o && o._home && o._home[0] === home[0] && o._home[1] === home[1]);
    return { wm, home, all, mine: () => all()[0] };
}

test('a patrol held for its encounter stands still until the player is back on the map, then walks its round again', () => quiet(() => {
    const { wm, mine } = madmanWorld();
    const m = mine();
    wm.holdWanderer(m);
    const at = [m.col, m.row];
    for (let t = 0; t < 200; t++) wm.tickWanderers(t * 2500);
    assert.equal(mine(), m, 'the same madman, not moved');
    assert.deepEqual([mine().col, mine().row], at);
    wm.releaseWanderers();
    let moved = false;
    for (let t = 200; t < 400 && !moved; t++) { wm.tickWanderers(t * 2500); moved = mine() !== m; }
    assert.ok(moved, 'free again, he walks');
}));

test('a beaten patrol that walked off the cell its encounter began on is still taken off the map, its home emptied for good', () => quiet(() => {
    const { wm, home, all, mine } = madmanWorld();
    const start = mine();
    const ctx = { col: start.col, row: start.row, objectId: start.id, home: [...home] };
    // he steps on during the fade into the encounter (the old way found nobody at the cell it was given, and he stayed)
    let t = 0;
    while (mine().col === ctx.col && mine().row === ctx.row && t < 400) wm.tickWanderers(++t * 2500);
    assert.ok(mine().col !== ctx.col || mine().row !== ctx.row, 'he moved away');
    EncounterLogic.resolveResults([{ type: 'DESTROY_OBJECT' }], { context: ctx }, wm);
    assert.equal(all().length, 0, 'gone from the map');
    assert.equal(gameState.world.changes[wm._s(home[0], home[1])], null, 'his home is empty in the world\'s changes');
    // the chunk made again (another player's change, a reload): he is not made again
    wm._unloadChunk(Math.floor(home[0] / wm.CHUNK_SIZE) + ',' + Math.floor(home[1] / wm.CHUNK_SIZE));
    wm.ensureChunkLoaded(home[0], home[1]);
    for (let i = 0; i < 20; i++) wm.tickWanderers((t + i) * 2500);
    assert.equal(all().length, 0, 'and not made again');
    assert.ok(Object.keys(gameState.world.fallenPatrols || {}).length >= 1, 'noted as fallen (back with a new act)');
}));

test('a patrol already in an encounter (held, or claimed by another player) starts no other from its sight, its circle or its line', () => {
    const P = OverworldController.prototype;
    assert.equal(P.busyObject({ _held: true, col: 1, row: 1 }), true);
    assert.equal(P.busyObject({ col: 1, row: 1 }), false);
    const src = fs.readFileSync(new URL('../../frontend/src/screens/overworld/overworldController.js', import.meta.url), 'utf8');
    const zones = src.slice(src.indexOf('findEncounterZones('), src.indexOf('checkPatrolSight() {'));
    assert.equal((zones.match(/this\.busyObject\(obj\)/g) || []).length, 3, 'radius, sight and line zones all skip a busy patrol');
    const scene = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.ok(scene.includes('holdWanderer(there)') && scene.includes('home: [hc, hr]'), 'its encounter holds it and knows its home');
    assert.ok(scene.includes('releaseWanderers()'), 'and lets it go on the way back to the map');
});

test('a level up shakes off every harmful status and keeps the good ones', () => quiet(() => {
    gameState.party.members = [];
    const hero = { name: 'Hero', level: 3, xp: 0, skillPoints: 0, attributes: {}, statusEffects: [
        { id: 'poison' }, { id: 'bleed' }, { id: 'burn' }, { id: 'weakened' }, { id: 'blessed' }, { id: 'fortified' }] };
    assert.equal(ExperienceSystem.addXp(hero, 1), false);
    assert.equal(hero.statusEffects.length, 6, 'no level, nothing shaken off');
    ExperienceSystem.addXp(hero, ExperienceSystem.getMaxXP(3));
    assert.equal(hero.level, 4);
    assert.deepEqual(hero.statusEffects.map(s => s.id).sort(), ['blessed', 'fortified']);
    // (an entity whose statuses are kept in its state)
    const model = { name: 'M', level: 1, xp: 0, skillPoints: 0, attributes: {}, state: { statusEffects: [{ id: 'paralyzed' }, { id: 'enraged' }] } };
    ExperienceSystem.addXp(model, ExperienceSystem.getMaxXP(1));
    assert.deepEqual(model.state.statusEffects.map(s => s.id), ['enraged']);
    for (const id of ['poison', 'bleed', 'burn', 'frozen', 'slowed', 'bound', 'paralyzed', 'vulnerable']) assert.ok(HARMFUL_STATUS_IDS.has(id), id);
}));

test('a patrol in another player\'s fight, seen on this screen: moved to where they have it, held still there, a note over it; let go after', () => quiet(() => {
    const { wm, mine } = madmanWorld();
    const m = mine(), home = [...m._home];
    // where it stands on the other player's screen: a free cell on its round other than where it is on this one
    const round = wm._wanderRound(m);
    const at = round.cells.find(([c, r]) => (c !== m.col || r !== m.row) && !wm.objects.get(wm._s(c, r)) && !(c === gameState.player.col && r === gameState.player.row));
    assert.ok(at, 'a cell to be held on');
    const saved = { claims: multiplayerSocial.claims, claimsHere: multiplayerSocial.claimsHere };
    try {
        multiplayerSocial.claims = new Map([['world|' + home.join(','), { by: 'p2' }]]);
        multiplayerSocial.claimsHere = () => [{ col: home[0], row: home[1], name: 'Ana', scene: 'battle', at }];
        const ctrl = { worldManager: wm };
        OverworldController.prototype.markClaimedObjects.call(ctrl);
        const held = mine();
        assert.deepEqual([held.col, held.row], at, 'on the cell the other player has it on');
        assert.equal(held._busyNote, 'In battle with Ana');
        for (let t = 0; t < 200; t++) { OverworldController.prototype.markClaimedObjects.call(ctrl); wm.tickWanderers(t * 2500); }
        assert.equal(mine(), held, 'it does not move while the fight is on');
        multiplayerSocial.claimsHere = () => [{ col: home[0], row: home[1], name: 'Ana', scene: 'encounter', at }];
        OverworldController.prototype.markClaimedObjects.call(ctrl);
        assert.equal(mine()._busyNote, 'Busy with Ana', 'before the fight, in the talk');
        multiplayerSocial.claims = new Map();
        OverworldController.prototype.markClaimedObjects.call(ctrl);
        assert.ok(!held._claimed && !held._busyNote, 'the claim over: no note, free to walk');
        let moved = false;
        for (let t = 200; t < 400 && !moved; t++) { wm.tickWanderers(t * 2500); moved = mine() !== held; }
        assert.ok(moved, 'and it walks its round again');
    } finally { Object.assign(multiplayerSocial, saved); }
}));
