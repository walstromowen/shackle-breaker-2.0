// backend/test/mpsession.test.js: `npm test`. What a real session of two players showed to be wrong: building a village flooded the other player
// with messages, it came out differently on each screen, an emptied party still counted as one, stamina and insight were not shared in an
// encounter, and a player whose connection dropped was stuck in (or kept the others waiting in) a shared fight, duel or encounter.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const noop = () => {};
const ctx = () => new Proxy({
    getTransform: () => ({ a: 1 }), createPattern: () => ({}), createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }), getImageData: () => ({ data: new Uint8ClampedArray(4) }),
}, { get: (t, k) => t[k] ?? noop, set: () => true });
globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; this._ctx = ctx(); } getContext() { return this._ctx; } };

const { gameState, resetWorldForNewGame } = await import('../../shared/core/gameState.js');
const { WorldManager } = await import('../../shared/world/worldManager.js');
const { worldSync } = await import('../../shared/core/worldSync.js');
const { multiplayer } = await import('../../frontend/src/engine/multiplayerClient.js');
const { multiplayerSession } = await import('../../frontend/src/engine/multiplayerSession.js');
const { multiplayerSocial: social } = await import('../../frontend/src/engine/multiplayerSocial.js');
const { EncounterController } = await import('../../frontend/src/screens/encounter/encounterController.js');
const { BattleController } = await import('../../frontend/src/screens/battle/battleController.js');

/** Runs `fn` with some properties of `o` replaced, and puts them back. */
function swapped(o, props, fn) {
    const own = Object.keys(props).map(k => [k, Object.getOwnPropertyDescriptor(o, k)]);
    for (const [k, v] of Object.entries(props)) Object.defineProperty(o, k, { value: v, configurable: true, writable: true, enumerable: true });
    try { return fn(); } finally { for (const [k, d] of own) { if (d) Object.defineProperty(o, k, d); else delete o[k]; } }
}

test('building a village sends the other players nothing, and it is the same whether or not the ground there was loaded first', () => {
    let sent = 0;
    const keep = worldSync.onLocalChange, log = console.log;
    worldSync.onLocalChange = () => sent++;
    console.log = noop;
    const build = (loadFirst) => {
        gameState.seed = 777;
        resetWorldForNewGame();
        const wm = new WorldManager();
        let at = null;
        const plan = wm._planBlueprint.bind(wm);
        wm._planBlueprint = (c, r, ...a) => {
            if (loadFirst) {
                const spawn = wm._ensureStructuresSpawned;
                wm._ensureStructuresSpawned = noop;
                for (let y = r - 60; y < r + 70; y += 8) for (let x = c - 60; x < c + 70; x += 8) wm.ensureChunkLoaded(x, y);
                wm._ensureStructuresSpawned = spawn;
            }
            at = [c, r];
            return plan(c, r, ...a);
        };
        for (let cy = -8; cy <= 8 && !at; cy++) for (let cx = -8; cx <= 8 && !at; cx++) wm._ensureStructuresSpawned(cx, cy);
        assert.ok(at, 'a village was built');
        return { ...gameState.world.changes };
    };
    try {
        const a = build(false), b = build(true);
        assert.ok(Object.keys(a).length > 500, 'a whole village of cells');
        const differ = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
        assert.deepEqual(differ.slice(0, 5), [], 'the same village on both screens');
        assert.equal(sent, 0, 'every player builds it alike, so nobody is told');
    } finally { worldSync.onLocalChange = keep; console.log = log; }
});

test('changes to the map waiting to be sent go as one message, in order, and never crowd out the others', () => {
    const sent = [];
    const keep = { ws: multiplayer.ws, status: multiplayer.status };
    multiplayer.ws = { readyState: WebSocket.OPEN, send: (s) => sent.push(JSON.parse(s)) };
    multiplayer.status = 'online';
    multiplayer._tokens = 0; multiplayer._lastRefill = 0; multiplayer._backlog = [];
    try {
        multiplayer._refill = () => {};   // (nothing gets through: all of it waits)
        multiplayer.relay({ k: 'join_rq', jid: 'a' }, 'host');
        for (let i = 0; i < 1200; i++) multiplayer.relay({ k: 'change', key: `main|${i},0`, value: i });
        const waiting = multiplayer._backlog.map(m => m.data.k);
        assert.deepEqual(waiting, ['join_rq', 'changes', 'changes', 'changes']);
        assert.deepEqual(multiplayer._backlog.slice(1).flatMap(m => m.data.list.map(c => c[1])), Array.from({ length: 1200 }, (_, i) => i));
    } finally {
        delete multiplayer._refill;
        clearTimeout(multiplayer._flushTimer); multiplayer._flushTimer = null;
        Object.assign(multiplayer, keep); multiplayer._backlog = [];
    }
});

test('a party whose other players have all left is no party: its leader can be invited again', () => {
    swapped(multiplayer, { user: { id: 'me' }, room: null }, () => {
        const p = (...ids) => ({ players: ids.map(id => ({ id, username: id, connected: true })) });
        swapped(social, { me: 'me', _say: noop, _send: noop, groups: new Map([['me', ['bob']]]), _online: new Map() }, () => {
            social._onRoom(p('me', 'bob'));
            assert.ok(social.myGroup(), 'together');
            social._onRoom(p('me'));
            assert.ok(!social.myGroup(), 'alone: no party');
            social._setGroup('me', ['bob', 'cat']);
            social._setGroup('dan', ['bob', 'cat']);   // both went over to another party
            assert.ok(!social.myGroup());
        });
    });
});

test('an encounter shows every other player\'s character, and shares health, stamina and insight', () => {
    const who = (name, hp = 10) => ({ name, hp, maxHp: 10, stamina: 5, insight: 5 });
    const lineup = [['me', 0, 'Ann'], ['bob', 0, 'Bob'], ['me', 1, 'Osric'], ['cat', 0, 'Cat'], ['bob', 1, 'Codey'], ['cat', 1, 'Fay']]
        .map(([owner, idx, name]) => ({ owner, idx, entity: who(name) }));
    lineup[1].entity.hp = 0;   // Bob's first has fallen: his next one stands for him
    const enc = Object.create(EncounterController.prototype);
    enc.mp = { me: 'me', players: ['me', 'bob', 'cat'], names: {}, active: 0, lineup };
    enc._shownMembers = () => [lineup[0].entity];
    const names = enc._companions().map(c => c.entity.name);
    assert.deepEqual(names.slice(0, 2), ['Codey', 'Cat'], 'one of every other player\'s first');
    assert.equal(names.length, 4, 'as many as there is room for');
    assert.ok(!names.includes('Ann'), 'not the one it is about');
    const sent = [];
    swapped(social, { sendEncounter: (mp, d) => sent.push(d) }, () => { enc._shareHealth(); enc._shareHealth(); lineup[0].entity.insight = 1; enc._shareHealth(); });
    assert.equal(sent.length, 2, 'sent when something changed, not every frame');
    assert.deepEqual([sent[1].hp[0], sent[1].stamina[0], sent[1].insight[0]], [10, 5, 1]);
    enc._onHealth({ from: 'cat', hp: { 0: 4 }, stamina: { 0: 3 }, insight: { 0: 2 } });
    assert.deepEqual([lineup[3].entity.hp, lineup[3].entity.stamina, lineup[3].entity.insight], [4, 3, 2]);
    enc.mp = null;
    assert.deepEqual(enc._companions(), [], 'nobody else in an encounter of my own');
});

test('a player who drops out of a shared fight is not waited for, another player leads it, and they are let back in at the next round', () => {
    const fighter = (netId) => ({ netId, netOwner: netId.split('#')[0], isDead: () => false });
    const field = ['me#0', 'bob#0', 'cat#0'].map(fighter);
    const bt = Object.create(BattleController.prototype);
    bt.byNet = new Map(field.map(f => [f.netId, f]));
    bt._tryResolveShared = noop; bt._noPick = () => false; bt._plainField = () => true;
    bt.state = { active: true, activeParty: field, partyRoster: field, enemyRoster: [], activeEnemies: [],
        mp: { bid: 'b', kind: 'party', me: 'me', authority: 'bob', players: ['bob', 'me', 'cat'], names: {}, round: 3, away: new Set(), admits: [], decisions: new Map() } };
    const sent = [];
    // (the room may not say yet that they are gone, or may already say they are back)
    swapped(social, { partyHere: (ids) => ids.slice(), nameOf: (id) => id, _say: noop, _send: (d, to) => sent.push([d.k, to]), sendBattleAdd: noop }, () => {
        const waitedFor = () => bt._othersToWaitFor().map(c => c.netId);
        assert.deepEqual(waitedFor(), ['bob#0', 'cat#0']);
        bt._onAway('bob');
        assert.equal(bt.state.mp.authority, 'me', 'the next player\'s browser has the last word now');
        assert.deepEqual(waitedFor(), ['cat#0'], 'Bob\'s fighter holds its ground');
        bt._resumeSpec = (back) => ({ back });
        bt.admitPlayer('bob', [], 'j', true);
        bt._admitWaiting();
        assert.deepEqual(sent, [['bt_join', 'bob']], 'the fight as it is now');
        assert.deepEqual(waitedFor(), ['bob#0', 'cat#0'], 'and his fighters are his again');
    });
});

test('a duel is called off on both screens when either player\'s connection drops', () => {
    const duel = () => {
        const bt = Object.create(BattleController.prototype);
        bt.called = 0;
        bt._callOffDuel = () => bt.called++;
        bt.state = { active: true, mp: { kind: 'duel', me: 'me', opponent: 'bob', players: ['me', 'bob'], away: new Set(), admits: [] } };
        return bt;
    };
    const theirs = duel();
    theirs._onAway('bob');
    assert.equal(theirs.called, 1, 'the one still here');
    const mine = duel();
    swapped(multiplayerSession, { active: true }, () => swapped(multiplayer, { wanted: true, room: {} }, () =>
        swapped(social, { battle: { kind: 'duel' }, battleCtrl: () => mine, trade: null }, () => social._onLost())));
    social._lost = false;
    assert.equal(mine.called, 1, 'the one who dropped');
});

test('back after a drop: they ask again while the others are busy, and go on alone once it is over', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const sent = [];
    let alone = 0;
    const shared = { kind: 'enc', leader: 'ann', mp: { eid: 'e1', players: ['ann', 'me'] }, ctrl: { backAlone: () => alone++ } };
    swapped(social, { me: 'me', _myShared: () => shared, partyHere: (ids) => ids, _myLeads: () => [], _say: noop, nameOf: (id) => id, joining: null, catchingUp: false,
        _send: (d, to) => sent.push([d.k, d.back, d.at, to]) }, () => {
        social._cameBack();
        assert.deepEqual(sent, [['join_rq', true, 'e1', 'ann']]);
        for (let i = 0; i < 40; i++) {   // (a minute of the others reading a page)
            const j = social.joining; social.joining = null;
            social._notBack(j, 'busy');
            assert.ok(social.catchingUp, 'nothing is settled here meanwhile');
            t.mock.timers.tick(1500);
        }
        assert.equal(sent.length, 41, 'still asking');
        assert.equal(alone, 0);
        const j = social.joining; social.joining = null;
        social._notBack(j, 'over');
        assert.equal(alone, 1);
        assert.equal(social.catchingUp, false);
    });
});
