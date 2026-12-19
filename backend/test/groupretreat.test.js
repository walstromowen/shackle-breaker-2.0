// One fighter calling the retreat sends the rest of my party with them; picks already made stand, and taking it back takes back the group.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { BattleController } from '../../frontend/src/screens/battle/battleController.js';
import { PHASE } from '../../shared/battle/battleConstants.js';
import { seedRandom, unseedRandom } from '../../shared/core/random.js';
import { multiplayerSocial } from '../../frontend/src/engine/multiplayerSocial.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const untilChoice = (bc) => { let g = 0; while (bc.state.active && bc.state.phase !== PHASE.SELECT_ACTION && g++ < 400) bc.update(0.4); };

function battle() {
    gameState.party.members = ['A', 'B', 'C'].map(name => EntityFactory.create('HUMANOID', { name, level: 5 }));
    const bc = new BattleController({}, { TILE_SIZE: 64 }, {});
    const foe = EntityFactory.create('WOLF', 5);
    foe.state.baseStats.maxHp = 5000; foe.hp = 5000;
    bc.start([foe], { maxActive: 3 });
    untilChoice(bc);
    return bc;
}
const pick = (bc, id, target) => {
    const c = bc.state.activeParty[bc.state.activePartyIndex];
    bc.state.selectedAction = c.abilities.find(a => a.id === id);
    bc.commitAction(target);
};

test('the second fighter retreats: the third retreats too, the first keeps its pick, and the round begins', () => {
    seedRandom(3);
    try {
        quiet(() => {
            const bc = battle();
            const [a, b, c] = bc.state.activeParty;
            assert.equal(bc.state.activePartyIndex, 0);
            pick(bc, 'rest', a);
            assert.equal(bc.state.activePartyIndex, 1);
            pick(bc, 'retreat', 'ALL');
            const of = (x) => bc.state.turnQueue.filter(t => t.actor === x).map(t => t.action && t.action.id);
            assert.ok(of(a).includes('rest'), 'the first fighter keeps its own pick');
            assert.ok(of(b).includes('retreat'));
            assert.ok(of(c).includes('retreat'), 'the third is swept into the retreat');
            assert.equal(of(c).length, 1, 'and is not asked again');
            assert.equal(bc.state.phase, PHASE.RESOLVE, 'nobody is left to choose');
        });
    } finally { unseedRandom(); }
});

test('taking the retreat back takes back the whole group, back to the fighter who called it', () => {
    seedRandom(4);
    try {
        quiet(() => {
            const bc = battle();
            const [a, b, c] = bc.state.activeParty;
            pick(bc, 'retreat', 'ALL');
            assert.equal(bc._myPicks.length, 3);
            assert.ok(bc.undoLastPick());
            assert.equal(bc._myPicks.length, 0);
            assert.equal(bc.state.turnQueue.filter(t => [a, b, c].includes(t.actor)).length, 0);
            assert.equal(bc.state.activePartyIndex, 0);
            assert.equal(bc.state.phase, PHASE.SELECT_ACTION);
        });
    } finally { unseedRandom(); }
});

test('in a shared fight only my own fighters are swept in; another player still picks for theirs', () => {
    seedRandom(5);
    try {
        quiet(() => {
            const bc = battle();
            const [a, b, c] = bc.state.activeParty;
            bc.state.mp = { me: 'p1', round: 1, bid: 'x' };
            a.netOwner = 'p1'; b.netOwner = 'p2'; c.netOwner = 'p1';
            bc._waitForOthers = () => { bc.state.phase = 'WAIT'; };
            const sent = [], real = multiplayerSocial.sendBattleDecision;
            multiplayerSocial.sendBattleDecision = (mp, d) => sent.push(d);
            try { pick(bc, 'retreat', 'ALL'); } finally { multiplayerSocial.sendBattleDecision = real; }
            assert.deepEqual(sent.map(d => d.ability), ['retreat', 'retreat'], 'both of my retreats go to the other screens');
            const of = (x) => bc.state.turnQueue.filter(t => t.actor === x).map(t => t.action && t.action.id);
            assert.deepEqual(of(c), ['retreat'], 'my other fighter retreats');
            assert.deepEqual(of(b), [], "the other player's fighter is theirs to pick for");
        });
    } finally { unseedRandom(); }
});
