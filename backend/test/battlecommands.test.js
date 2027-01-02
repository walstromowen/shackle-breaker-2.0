// The dev console's battle commands (shared/core/devCommands.js: /kill, /autowin, /god), on real fights run by the BattleController without a screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { events } from '../../shared/core/eventBus.js';
import { gameState } from '../../shared/core/gameState.js';
import { DEV_FLAGS } from '../../shared/core/devFlags.js';
import { DevCommands } from '../../shared/core/devCommands.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { PHASE } from '../../shared/battle/battleConstants.js';
import { BattleController } from '../../frontend/src/screens/battle/battleController.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const begin = (enemies, context = { maxActive: 3 }) => quiet(() => {
    gameState.party.members = ['MAD_MAN', 'DOG'].map((id) => EntityFactory.create(id, 5)); gameState.party.inventory.length = 0;
    const bc = new BattleController({}, { TILE_SIZE: 64 }, {}); bc.start(enemies.map(([id, level]) => EntityFactory.create(id, level)), context); return bc;
});
const hostOf = (bc) => ({ battle: () => bc && bc.devBattle() });
const run = (line, bc) => quiet(() => DevCommands.run(line, hostOf(bc)));
const key = (bc, code) => bc.handleKeyDown(code, { code });
const until = (bc, ok) => quiet(() => { for (let i = 0; i < 400 && !ok(bc.state); i++) bc.update(0.2); assert.ok(ok(bc.state)); });
/* to the end of the fight, closing the summary of what it earned: { ended, kills, seconds } */
const finish = (bc, act) => {
    const ended = [], kills = [], a = (d) => ended.push(d), b = (d) => kills.push(d.enemyId); let seconds = 0, rewards = null;
    events.on('BATTLE_ENDED', a); events.on('ENEMY_KILLED', b);
    try { act(); quiet(() => { for (let i = 0; i < 400 && bc.state.active; i++) { if (bc.state.rewards) { rewards = bc.state.rewards; if (bc.timer > 0.4) key(bc, 'Enter'); } bc.update(0.1); seconds += 0.1; } }); } finally { events.off('BATTLE_ENDED', a); events.off('ENEMY_KILLED', b); }
    return { ended, kills, seconds, rewards };
};
const clean = (fn) => { const cheats = gameState.cheats; gameState.cheats = true; try { fn(); } finally { gameState.cheats = cheats; DEV_FLAGS.autowin = DEV_FLAGS.god = false; } };

test('/kill: every enemy falls, the waiting ones too, at any moment of the fight, and it is won once, with its kills and its XP', () => clean(() => {
    const at = {
        'as they step in': () => {},
        'choosing an action': (bc) => until(bc, (s) => s.phase === PHASE.SELECT_ACTION),
        'choosing a target': (bc) => { until(bc, (s) => s.phase === PHASE.SELECT_ACTION); quiet(() => { key(bc, 'KeyD'); key(bc, 'Enter'); }); },
        'in the middle of the round': (bc) => { until(bc, (s) => s.phase === PHASE.SELECT_ACTION); quiet(() => { for (let i = 0; i < 20 && bc.state.phase !== PHASE.RESOLVE; i++) key(bc, 'Enter'); bc.update(0.1); }); assert.equal(bc.state.phase, PHASE.RESOLVE); },
    };
    for (const [when, reach] of Object.entries(at)) {
        const bc = begin([['WOLF', 30], ['WOLF', 30], ['MAD_MAN', 30], ['WOLF', 30], ['MAD_MAN', 30]]);
        reach(bc);
        const xp = gameState.party.members.map((m) => m.xp + m.level * 1e6);
        const r = finish(bc, () => { const said = run('/kill', bc); assert.deepEqual([said.lines[0].kind, said.closeConsole], ['ok', true], when); assert.match(said.lines[0].text, /^5 enemies fall/); });
        assert.deepEqual(r.ended.map((e) => [e.victory, e.fled]), [[true, false]], when);
        assert.deepEqual(r.kills.sort(), ['MAD_MAN', 'MAD_MAN', 'WOLF', 'WOLF', 'WOLF'], when);
        assert.ok(r.rewards, `${when}: what it earned is shown`); assert.ok(r.seconds < 7, `${when}: ${r.seconds.toFixed(1)} s`);
        gameState.party.members.forEach((m, i) => assert.ok(m.xp + m.level * 1e6 > xp[i], when));
    }
}));

test('/kill: a boss whose limbs die with it, and one that bursts as it dies, fall like the rest and hurt nobody', () => clean(() => {
    for (const foes of [[['DRY_KRAKEN', 20], ['DRY_KRAKEN_TENTACLE', 20], ['DRY_KRAKEN_TENTACLE', 20]], [['GLASS_GOLEM', 20]]]) {
        const bc = begin(foes), hp = gameState.party.members.map((m) => m.hp), r = finish(bc, () => run('/kill', bc));
        assert.equal(r.kills.length, foes.length); assert.equal(r.ended.length, 1); gameState.party.members.forEach((m, i) => assert.ok(m.hp >= hp[i]));   // (a level gained gives some back)
    }
}));

test('/kill only in a battle still being fought, and not in one shared with other players', () => clean(() => {
    assert.match(run('/kill', null).lines[0].text, /only works in a battle/);
    const bc = begin([['WOLF', 5]]);
    run('/kill', bc); until(bc, (s) => s.phase === PHASE.VICTORY); assert.equal(bc.devBattle(), null, 'already won');
    const shared = { battle: () => ({ shared: true, killAll: () => assert.fail('never') }) };
    assert.equal(quiet(() => DevCommands.run('/kill', shared)).lines[0].kind, 'error');
}));

test('/autowin: battles are won as they begin, until it is off; never without cheats', () => clean(() => {
    assert.equal(run('/autowin', null).lines[0].kind, 'ok'); assert.ok(DEV_FLAGS.autowin);
    let bc; const r = finish({ get state() { return bc ? bc.state : { active: true }; }, update: (t) => bc.update(t), get timer() { return bc.timer; }, handleKeyDown: (...a) => bc.handleKeyDown(...a) }, () => { bc = begin([['WOLF', 30], ['MAD_MAN', 30]]); });
    assert.deepEqual([r.ended.length, r.ended[0].victory, r.kills.length], [1, true, 2]); assert.ok(r.seconds < 5);
    gameState.cheats = false; assert.ok(begin([['WOLF', 5]]).state.enemyRoster.every((e) => !e.isDead()), 'a game without cheats');
    gameState.cheats = true; run('/autowin off', null); assert.ok(begin([['WOLF', 5]]).state.enemyRoster.every((e) => !e.isDead()));
    assert.equal(run('/autowin maybe', null).lines[0].kind, 'error');
}));

test('/god: the party loses no health in battle, the enemies still do; never without cheats', () => clean(() => {
    const bc = begin([['WOLF', 5]]), [hero] = bc.state.partyRoster, [wolf] = bc.state.enemyRoster, full = hero.hp;
    run('/god on', bc);
    quiet(() => { hero.modifyResource('hp', -3); wolf.modifyResource('hp', -3); });
    assert.equal(hero.hp, full); assert.ok(wolf.hp < wolf.maxHp);
    gameState.cheats = false; quiet(() => hero.modifyResource('hp', -3)); assert.equal(hero.hp, full - 3);
    gameState.cheats = true; run('/god off', bc); quiet(() => hero.modifyResource('hp', -3)); assert.equal(hero.hp, full - 6);
}));

test('in a battle only the commands that are safe there run; /heal does not raise the fallen', () => clean(() => {
    const bc = begin([['WOLF', 5]]), [a, b] = gameState.party.members;
    for (const line of ['/tp quest', '/encounter woundedMutt', '/battle wolf', '/act 2', '/dismiss 2', '/quest']) assert.match(run(line, bc).lines[0].text, /does not work in a battle/, line);
    for (const line of ['/help', '/list items sword', '/additem copper_ore 2', '/coins 5']) assert.notEqual(run(line, bc).lines[0].kind, 'error', line);
    a.hp = 1; b.hp = 0; run('/heal', bc); assert.equal(a.hp, a.maxHp); assert.equal(b.hp, 0);
    run('/heal', null); assert.equal(b.hp, b.maxHp);
}));

test('"/" opens the console in a battle only with cheats on', () => {
    const src = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.match(src, /const inBattle = keyFree && gameState\.cheats === true && this\.currentScene === 'battle' && !!this\.battleController\.devBattle\(\);/);
});
