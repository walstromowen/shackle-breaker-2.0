// backend/test/encounterpace.test.js: `npm test`. Encounters move quickly: a roll is not narrated before it is thrown (the player just chose it),
// and all a choice earned is on one screen (ui/rewardsBar.js, as after a battle) instead of a page for each thing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gameState } from '../../shared/core/gameState.js';
import { NARRATION, textEndTimer } from '../../frontend/src/ui/narration.js';

const ROOT = new URL('../../shared/story/encounters/', import.meta.url).pathname;
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const encounterFiles = () => {
    const out = [];
    (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') && out.push(p); } })(ROOT);
    return out;
};

test('no skill-check decision narrates what the player does before the roll', async () => {
    const offenders = [];
    for (const f of encounterFiles()) {
        const mod = await import(f);
        const seen = new Set();
        const walk = (o) => {
            if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
            if (o.type === 'skill_check' && o.customActionText) offenders.push(`${path.basename(f)}: ${o.text}`);
            Object.values(o).forEach(walk);
        };
        Object.values(mod).forEach(walk);
    }
    assert.deepEqual(offenders, []);
});

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };

/* an encounter of two stages in a controller with nothing drawn; `frame` is an update and the state the screen would draw */
async function encounter(results, { mp = null } = {}) {
    const { EncounterController } = await import('../../frontend/src/screens/encounter/encounterController.js');
    const { EntityFactory } = await import('../../shared/characters/entityFactory.js');
    gameState.party = { ...gameState.party, members: [quiet(() => EntityFactory.create('HUMANOID', { level: 3 })), quiet(() => EntityFactory.create('WOLF', { level: 3 }))], inventory: [], currency: 0 };
    gameState.ui = { toasts: [] };
    const c = new EncounterController({ heldKeys: new Set(), isMouseDown: false, mouse: { x: 0, y: 0 } }, {}, { modifyWorld() {}, objects: new Map() });
    const stages = { start: { text: 'A locked box.', decisions: [] }, after: { text: 'The lid gives way.', decisions: [{ text: 'Leave.', outcomes: [] }] } };
    c.model = { id: 'test_box', instanceId: 't', title: 'Box', context: {}, stages, currentStageId: 'start', getCurrentStage() { return this.stages[this.currentStageId]; }, getCurrentText() { return this.getCurrentStage().text; },
        getAvailableDecisions() { return this.getCurrentStage().decisions; }, advanceToStage(id) { this.currentStageId = id; }, updateContext() {} };
    const ended = [];
    c.endEncounter = (payload) => { ended.push(payload); c.actionPhase = 'ending'; };
    const frame = (dt = 0.1) => quiet(() => { c.update(dt); return c.getState(); });
    frame(); c.hasDoneIntro = true; c.textTimer = 99;
    c.mp = mp;
    quiet(() => c.beginActionSequence({ text: 'Open it.', outcomes: [{ weight: 1, results }] }));
    return { c, frame, ended, textEndTimer, hero: gameState.party.members[0], wolf: gameState.party.members[1] };
}
const GAINS = [{ type: 'AWARD_XP', payload: { amount: 400, exact: true } }, { type: 'GIVE_ITEM', payload: { itemId: 'healing_herb', qty: 2 } }, { type: 'MODIFY_CURRENCY', payload: { amount: 15 } },
    { type: 'ADD_TRAIT', payload: { traitId: 'quick' } }, { type: 'APPLY_STATUS_EFFECT', payload: { effectId: 'burn', charges: 2 } }];

test('what a choice earned is listed beside the stage\'s words once they are told, up until the player goes on; no toasts, no page for each', async () => {
    const { c, frame, hero, textEndTimer } = await encounter([...GAINS, { type: 'ADVANCE_STAGE', payload: { stageId: 'after' } }]);
    let s = frame();
    assert.equal(s.text, 'The lid gives way.', 'the story first');
    assert.equal(s.gains, null);
    assert.deepEqual(s.decisions, [], 'its choices wait for the summary');
    while (c.textTimer < NARRATION.TEXT_START + 0.2) s = frame();
    assert.equal(s.gains, null, 'not while they are told');
    c.inputCooldown = 0;
    c.onClick(null);
    assert.equal(c.actionPhase, 'gains', 'a click on words still being told brings on the rest of them');
    assert.equal(c.textTimer, textEndTimer('The lid gives way.'));
    s = frame();
    const g = s.gains;
    assert.ok(g, 'then the summary');
    assert.equal(g.kind, 'gained');
    assert.equal(g.xp, 400);
    assert.equal(g.currency, 15);
    assert.deepEqual(g.items.map(i => [i.id, i.qty]), [['healing_herb', 2]]);
    assert.ok(gameState.party.inventory.includes(g.items[0].item), 'the real item, for its card');
    assert.equal(g.members.length, 1, 'only who something happened to');
    const [m] = g.members;
    assert.equal(m.combatant.originalEntity, hero);
    assert.ok(m.levelBefore === 3 && m.level === hero.level && m.level > 3);
    assert.deepEqual(m.traits, [{ id: 'quick', bad: false }]);
    assert.ok(m.extra.some(x => x.mark === 'bad' && /burn/i.test(x.text)));
    assert.equal(gameState.ui.toasts.length, 0);
    c.onClick(null);
    assert.equal(c.actionPhase, 'gains', 'not closed unread by a press meant for the words');
    for (let i = 0; i < 300; i++) frame(0.2);
    assert.ok(frame().gains, 'it waits as long as the player likes');
    c.handleKeyDown('Space', { code: 'Space' });
    s = frame();
    assert.equal(s.gains, null);
    assert.deepEqual(s.decisions.map(d => d.text), ['Leave.'], 'and the choices come up');
    assert.ok(s.choicesFrom > NARRATION.TEXT_START + 1 && !c._decisionReady(0), 'fading in where the list was');
    for (let i = 0; i < 20; i++) frame(0.1);
    assert.ok(c._decisionReady(0));
    assert.equal(c.actionPhase, 'none');
});

test('a choice that ends the encounter shows what it earned over its last words, then leaves; with nothing earned it leaves at once', async () => {
    const { c, frame, ended } = await encounter([...GAINS, { type: 'END_ENCOUNTER', payload: { at: 1 } }]);
    let s = frame();
    assert.ok(s.gains);
    assert.equal(s.text, 'A locked box.', 'the words do not start again');
    for (let i = 0; i < 5; i++) frame();
    assert.equal(ended.length, 0);
    c.onClick(null);
    assert.deepEqual(ended, [{ at: 1 }]);
    const plain = await encounter([{ type: 'END_ENCOUNTER', payload: { at: 2 } }]);
    assert.deepEqual(plain.ended, [{ at: 2 }]);
});

test('a screen that is only watched is not stopped by the list: it waits until somebody has spoken', async () => {
    const { c, frame } = await encounter([]);
    c.map = {}; c.model.stages.after = { text: '', scene: { hold: 1, auto: true }, decisions: [{ text: 'Continue.', outcomes: [] }] };
    c.gains = { items: [], currency: 0 }; c.model.advanceToStage('after');
    c._openGains();
    assert.deepEqual([c.actionPhase, !!c.gains], ['none', true], 'kept, not shown');
    c.map = null; c.model.advanceToStage('start'); c._openGains();
    assert.equal(c.actionPhase, 'gains');
    assert.ok(frame);
});

test('words that are not gains come first, on one page; a shared encounter closes the summary by itself', async () => {
    const lost = [{ type: 'MODIFY_CURRENCY', payload: { amount: -5 } }, { type: 'ADVANCE_TIME', payload: { hours: 2 } }];
    gameState.world = { ...(gameState.world || {}), time: 600 };
    const a = await encounter([...lost, ...GAINS, { type: 'END_ENCOUNTER', payload: { at: 1 } }]);
    assert.equal(a.c.actionPhase, 'reward_delay');
    assert.match(a.frame().text, /nothing to take[\s\S]*hours have passed|hours have passed[\s\S]*nothing to take/);
    a.c._continuePressed = true;
    a.frame();
    assert.ok(a.frame().gains, 'then the summary');
    assert.equal(a.ended.length, 0);

    const b = await encounter([...GAINS, { type: 'END_ENCOUNTER', payload: { at: 1 } }]);
    b.c.mp = { players: ['a', 'b'], me: 'a', isLeader: false, leader: 'a', votes: new Map(), tally: {}, step: 0 };
    b.c._dropPlayer = () => {};
    for (let i = 0; i < 100 && !b.ended.length; i++) b.frame();
    assert.equal(b.ended.length, 1);
});

test('a fight that starts at once has no place for the summary: the XP, items and coin float up as toasts', async () => {
    const { EncounterGains } = await import('../../frontend/src/screens/encounter/encounterGains.js');
    gameState.ui = { toasts: [] };
    const g = new EncounterGains();
    g.coin(5);
    g.item('healing_herb', 1);
    g.toast();
    assert.deepEqual(gameState.ui.toasts.map(t => t.itemId || t.label), ['healing_herb', '+5 coins']);
    assert.equal(new EncounterGains().finish(), null, 'nothing earned, nothing shown');
    assert.match(read('frontend/src/screens/encounter/encounterController.js'), /if \(isElsewhere\) logicResponse\.gains\.toast\(\)/);
});

test('a toast raised for an item carries its icon; a batch staggers in', async () => {
    const { pushItemToast, pushTextToast } = await import('../../frontend/src/ui/toasts.js');
    gameState.ui = { toasts: [] };
    pushItemToast('healing_herb', 2);
    pushTextToast('+20 XP');
    const [item, xp] = gameState.ui.toasts;
    assert.equal(item.itemId, 'healing_herb');
    assert.equal(item.amount, 2);
    assert.ok(item.iconSheet && Number.isInteger(item.iconCol) && Number.isInteger(item.iconRow));
    assert.equal(xp.label, '+20 XP');
    assert.ok(xp.createdAt > item.createdAt, 'the second one rises a moment later');
});

test('a roll with no narration keeps the stage on screen under the dice (it does not draw a blank screen)', () => {
    const c = read('frontend/src/screens/encounter/encounterController.js');
    assert.match(c, /this\.actionMessage = this\.lastText;\s*\r?\n\s*this\.textTimer = Math\.max\(this\.textTimer, textEndTimer\(this\.lastText\)\);\s*\r?\n\s*this\.rollData = this\._takeRoll/);
    // the dice must roll: nothing on the way to the roll may set skipMessageAnimation, which makes the dice jump to their result
    const start = c.indexOf("if (decision.type === 'skill_check') {\n        // no narration") >= 0 ? c.indexOf("if (decision.type === 'skill_check') {\n        // no narration") : c.indexOf('// no narration before a roll');
    assert.ok(!/skipMessageAnimation = true/.test(c.slice(start, start + 600)), 'the roll is not skipped');
});

test('no encounter line that will be read aloud carries a player-chosen name (a recorded voice cannot say it)', async () => {
    const offenders = [];
    for (const f of encounterFiles()) {
        if (/testEncounter/.test(f)) continue;
        const mod = await import(f);
        const seen = new Set();
        const walk = (o) => {
            if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
            if (o.stages) for (const [id, st] of Object.entries(o.stages)) if (/{name}|{betrayer}/.test(st.text || '')) offenders.push(`${path.basename(f)} ${id}`);
            if (/{name}|{betrayer}/.test(o.customActionText || '')) offenders.push(`${path.basename(f)}: ${o.text}`);
            Object.values(o).forEach(walk);
        };
        Object.values(mod).forEach(walk);
    }
    assert.deepEqual(offenders, []);
});
