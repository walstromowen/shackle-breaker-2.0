// backend/test/dreamers.test.js: `npm test`. The Dreamers, Kagerou's covenant (story/covenants.js, story/encounters/story/kagerou.js), and what
// every covenant now has: reputation earned in battle, ranks climbed with it, and more of its insights sold the higher the rank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { Covenants, COVENANTS, REPUTATION_RANKS, INSIGHT_ALLOWANCE, INSIGHT_PRICE } from '../../shared/story/covenants.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { LootTableDefinitions } from '../../shared/items/lootTableDefinitions.js';
import { BattleRewardSystem } from '../../shared/battle/battleRewardSystem.js';
import { POSE_SETS, ENCOUNTER_POSES } from '../../shared/story/encounterPoses.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const enc = encounterDefinitions.kagerou;
const SET = ['dreamers_hat', 'dreamers_coat', 'dreamers_wraps', 'dreamers_hakama', 'dreamers_tabi'];
const results = (d) => (d.outcomes || []).flatMap(o => o.results || []);

function fresh(fn) {
    const was = { quests: gameState.quests, milestones: gameState.milestones, members: gameState.party.members, bought: gameState.party.covenantPurchases };
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    gameState.milestones = [];
    gameState.party.covenantPurchases = {};
    try { return quiet(fn); } finally {
        Object.assign(gameState, { quests: was.quests, milestones: was.milestones });
        gameState.party.members = was.members; gameState.party.covenantPurchases = was.bought;
    }
}

test('the Dreamers: Kagerou\'s covenant, five ranks, his armour and the insights of light, earth and wind', () => {
    const cv = COVENANTS.dreamers;
    assert.equal(cv.name, 'The Dreamers');
    assert.equal(cv.leader, 'KAGEROU');
    assert.equal(cv.ranks.length, REPUTATION_RANKS.length);
    assert.deepEqual(Covenants.waresFor('dreamers', 1).map(w => w.id), [...SET, 'insight_of_light', 'insight_of_earth', 'insight_of_wind']);
    assert.deepEqual(COVENANTS.amputators.insights, ['insight_of_arcane'], 'Osric sells the Insight of Arcane');
});

test('the Dreamer\'s armour: Kagerou\'s attire, strong against cuts and stabs and of the wind, sharpening blade and wind, and quick', () => {
    const leather = Object.values(ItemDefinitions).filter(d => /^leather_/.test(d.id) && d.type === 'armor');
    const total = (k, t) => SET.reduce((n, id) => n + ((ItemDefinitions[id][k] || {})[t] || 0), 0);
    SET.forEach((id, row) => {
        const d = ItemDefinitions[id];
        assert.ok(d && d.type === 'armor' && d.tier === 3, id);
        assert.deepEqual([d.icon.col, d.icon.row], [8, row], `${id}: the armor sheet's column 8, row ${row}`);
        assert.equal(d.combat.speed, 1, `${id}: +1 speed`);
        for (const t of ['slash', 'pierce', 'wind']) assert.ok(d.attack[t] > 0, `${id}: sharpens ${t}`);
        const l = leather.find(x => x.slot === d.slot);
        assert.ok(l && d.value > 2 * l.value, `${id}: dearer than leather`);
    });
    assert.deepEqual(SET.map(id => ItemDefinitions[id].slot), ['head', 'torso', 'arms', 'legs', 'feet']);
    assert.ok(total('defense', 'slash') > total('defense', 'blunt') * 2 && total('defense', 'pierce') > total('defense', 'blunt') * 2, 'cuts and stabs, not blows');
    assert.ok(total('defense', 'wind') >= 10 && total('resistance', 'wind') >= 0.149, 'of the wind');
    assert.equal(SET.reduce((n, id) => n + ItemDefinitions[id].combat.speed, 0), 5);
    const png = fs.readFileSync(new URL('../../frontend/src/assets/icons/armor.png', import.meta.url));
    assert.ok(png.readUInt32BE(16) >= 9 * 64, 'the armor sheet has column 8');
    const tables = JSON.stringify(LootTableDefinitions);
    for (const id of SET) assert.ok(!tables.includes(`"${id}"`), `${id}: sold only by Kagerou`);
});

test('Kagerou offers the oath once his quests are done; joining makes the lead a Dreamer, breaks any other oath, and opens his shop', () => {
    fresh(() => {
        assert.deepEqual(enc.stages.thanks.decisions[0].outcomes[0].results.find(r => r.type === 'ADVANCE_STAGE').payload, { stageId: 'offer' });
        const oath = enc.stages.offer_2.decisions.find(d => results(d).some(r => r.type === 'JOIN_COVENANT'));
        assert.ok(oath && results(oath).some(r => r.type === 'JOIN_COVENANT' && r.payload.covenantId === 'dreamers'));
        const lead = { state: { name: 'Lead', covenant: { id: 'amputators', rank: 0, rep: 250 } } };
        gameState.party.members = [lead];
        gameState.quests.completed.push('kagerou_stalkers', 'kagerou_castle');
        assert.equal(enc.initialStage(), 'after', 'not a Dreamer: the oath is still offered');
        assert.ok(enc.stages.after.decisions.includes(oath));
        assert.ok(Covenants.join('dreamers', lead));
        assert.equal(Covenants.of(lead), 'dreamers', 'one covenant at a time: the Amputators\' oath is broken');
        assert.equal(Covenants.reputationOf(lead), 0, 'reputation is kept with the oath: a new one starts from the bottom');
        assert.equal(Covenants.label(lead), 'The Dreamers (Sleeper)');
        assert.equal(enc.initialStage(), 'member');
        for (const sid of ['joined_2', 'member', 'rejoined']) {
            const shop = enc.stages[sid].decisions.find(d => d.type === 'open_shop');
            assert.ok(shop && shop.covenant === 'dreamers', `${sid}: his shop`);
            assert.deepEqual(shop.conditions, [{ type: 'in_covenant', covenant: 'dreamers' }], 'for the sworn only');
        }
        for (const sid of ['offer_2', 'not_yet', 'renounced']) assert.ok(!enc.stages[sid].decisions.some(d => d.type === 'open_shop'), `${sid}: no shop`);
        assert.ok(enc.stages.renounce_ask.decisions.some(d => results(d).some(r => r.type === 'RENOUNCE_COVENANT')));
        for (const [sid, pose] of Object.entries(ENCOUNTER_POSES.kagerou.kagerou)) assert.ok(POSE_SETS.kagerou.includes(pose), `${sid}: ${pose}`);
        for (const sid of Object.keys(enc.stages)) assert.ok(ENCOUNTER_POSES.kagerou.kagerou[sid], `${sid} has a pose`);
    });
});

test('Kagerou hunts miragewrights now, and never takes off his hat', () => {
    const text = Object.values(enc.stages).map(s => s.text).join(' ');
    assert.ok(!/sand stalkers? (come|prowl)|stalkers for me/i.test(text), 'the hunt is for miragewrights');
    assert.match(enc.stages.task.text, /miragewrights/);
    assert.ok(!/hat in his hand|takes off his hat|his face is/i.test(text), 'his face stays under the brim');
    assert.ok(fs.existsSync(new URL('../../tools/art/sources/kagerou_stand_hat.png', import.meta.url)), 'standing, his hat on');
});

test('reputation: a sworn character earns the defeated enemies\' levels from each won fight, and climbs the ranks with it', () => {
    fresh(() => {
        const sworn = { level: 5, xp: 0, state: {} };
        const plain = { level: 5, xp: 0, state: {} };
        Covenants.join('dreamers', sworn);
        const enemy = (level) => ({ originalEntity: { xpReward: 1, level }, maxHp: 10, stats: {}, isDead: () => true });
        const fallen = { originalEntity: { level: 5, xp: 0, state: {} }, isDead: () => true, name: 'Fallen' };
        Covenants.join('amputators', fallen.originalEntity);
        const roster = [{ originalEntity: sworn, isDead: () => false, name: 'S' }, { originalEntity: plain, isDead: () => false, name: 'P' }, fallen];
        assert.equal(BattleRewardSystem.reputationFor([enemy(12), enemy(30), enemy(0)]), 43, 'each enemy\'s level, at least 1');
        BattleRewardSystem.processVictory(roster, [enemy(40), enemy(40)], []);
        assert.equal(Covenants.reputationOf(sworn), 80);
        assert.equal(Covenants.reputationOf(fallen.originalEntity), 0, 'only those still standing');
        assert.equal(plain.state.covenant, undefined, 'no covenant, no reputation');
        const msgs = BattleRewardSystem.processVictory(roster, [enemy(40)], []);
        assert.equal(Covenants.rankOf(sworn), 'Dreamer', `${Covenants.reputationOf(sworn)} reaches the second rank (${REPUTATION_RANKS[1]})`);
        assert.ok(msgs.some(m => /S rose to Dreamer of The Dreamers/.test(m)));
        Covenants.addReputation(sworn, 10000);
        assert.equal(Covenants.rankOf(sworn), 'Mirage', 'the top rank, and no further');
        assert.equal(Covenants.nextRankAt(sworn), null);
        Covenants.renounce(sworn);
        Covenants.join('dreamers', sworn);
        assert.equal(Covenants.rankOf(sworn), 'Sleeper', 'sworn again: from the bottom');
    });
});

test('the higher the rank, the more of each insight the covenant sells; what was bought is counted against it', () => {
    fresh(() => {
        const who = { state: {} };
        Covenants.join('dreamers', who);
        const wind = () => Covenants.waresFor('dreamers', 1, who).find(w => w.id === 'insight_of_wind');
        assert.deepEqual(wind(), { id: 'insight_of_wind', qty: INSIGHT_ALLOWANCE[0], cost: INSIGHT_PRICE, covenant: 'dreamers' });
        Covenants.recordPurchase('dreamers', 'insight_of_wind', 1);
        assert.equal(wind(), undefined, 'a Sleeper may buy one of each: none left');
        assert.equal(Covenants.waresFor('dreamers', 1, who).find(w => w.id === 'insight_of_earth').qty, 1, 'the others still there');
        Covenants.addReputation(who, REPUTATION_RANKS[2]);
        assert.equal(wind().qty, INSIGHT_ALLOWANCE[2] - 1, 'a Wanderer may buy three in all');
        Covenants.addReputation(who, 99999);
        assert.equal(wind().qty, 4, 'at the top, five in all: an insight\'s last rank');
        assert.deepEqual(gameState.party.covenantPurchases, { dreamers: { insight_of_wind: 1 } }, 'kept with the party (saved)');
        assert.equal(Covenants.insightsLeft('amputators', 'insight_of_arcane', 0), 1, 'each covenant counts its own');
    });
});
