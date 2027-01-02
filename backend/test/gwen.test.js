// backend/test/gwen.test.js: `npm test`. What ends act I: the King's letter in Darius's sleeve (story/encounters/story/gwenLetter.js, actTwo.js). Gwen Mentoras is held in the capital; the hooded man
// means to break in, bring her out and destroy the artifact; they regroup in the Shifting Sands, and act II begins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { isWorldFlag } from '../../shared/story/worldStory.js';
import { gameState } from '../../shared/core/gameState.js';

const A = encounterDefinitions.act_two.stages, S = encounterDefinitions.hooded_stranger;
const to = (d) => (d.outcomes || []).flatMap((o) => o.results).filter((r) => r.type === 'ADVANCE_STAGE').map((r) => r.payload.stageId)[0];
const walk = (stages, id, pick = 0) => { const seen = []; while (id && stages[id] && !seen.includes(id)) { seen.push(id); id = to(stages[id].decisions[pick] || stages[id].decisions[0]); } return seen; };

test('Darius fallen, the hooded man comes in, the letter is found, and it ends with the two of them bound for the sands', () => {
    assert.deepEqual(walk(A, 'falls'), ['falls', 'iron', 'come_m1', 'why_m1', 'why_m2', 'sleeve', 'letter', 'reads', 'away_m1', 'husband_m1', 'plate_m1', 'break_m1', 'sands_m1', 'sands_m2']);
    assert.equal(to(A.away_m1.decisions[1]), 'plate_m1', 'or nothing is asked of him');
    assert.match(A.letter.text, /Gwen Mentoras, the wife of Commander Mentoras/);
    assert.match(A.letter.text, /in the capital now, beside the artifact/);
    assert.match(A.break_m1.text, /break into the capital.*bring her out.*destroy it/);
    assert.match(A.sands_m1.text, /Shifting Sands/); assert.match(A.sands_m2.text, /regroup/);
    const end = A.sands_m2.decisions[0].outcomes[0].results;
    for (const id of ['gwen_letter', 'darius_slain']) assert.ok(end.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === id), id);
    assert.ok(end.some((r) => r.type === 'START_QUEST' && r.payload.questId === 'shackled_sands'), 'the next step at once');
    assert.match(QuestDefinitions.shackled_sands.description, /Gwen Mentoras.*capital.*Shifting Sands/s);
    assert.ok(isWorldFlag('gwen_letter'), 'the whole party has read it');
});

test('he never says it is his own wife until he gives his name; the player may have guessed', () => {
    for (const [id, s] of Object.entries(A)) if (/_m\d$/.test(id)) assert.ok(s.displayText === 'The Hooded Stranger' && !/my wife|Mentoras/i.test(s.text), id);
    const ask = S.stages.codey_back_4.decisions[0];
    assert.deepEqual(ask.conditions, [{ type: 'has_milestone', id: 'gwen_letter' }]);
    assert.equal(to(ask), 'codey_back_gwen'); assert.match(S.stages.codey_back_gwen.text, /She is my wife/);
    assert.equal(to(S.stages.codey_back_gwen.decisions[0]), 'codey_back_5');
    assert.match(S.stages.council_gwen_m1.text, /My wife is in there/, 'and she is part of the plan');
});

test('in the sands: straight on for whoever read the letter; an old save reads it there', () => {
    const kept = [gameState.quests, gameState.milestones, gameState.world];
    try {
        gameState.world = { ...(gameState.world || {}), storyFlags: {} }; gameState.milestones = [];
        gameState.quests = { active: { shackled_sands: { progress: {} } }, completed: ['shackled_stranger', 'shackled1', 'shackled_return', 'shackled3', 'shackled_knight', 'shackled_altar', 'paludis_survivors', 'shackled8'], trackedIds: [] };
        assert.equal(S.initialStage(), 'turnin_shackled8');
        gameState.milestones = ['gwen_letter', 'darius_slain'];
        assert.equal(S.initialStage(), 'sands_meet');
    } finally { [gameState.quests, gameState.milestones, gameState.world] = kept; }
    assert.deepEqual(walk(S.stages, 'sands_meet'), ['sands_meet', 'desert_meet_2', 'desert_fort', 'desert_fort_2']);
    const old = walk(S.stages, 'turnin_shackled8');
    assert.deepEqual(old, ['turnin_shackled8', 'darius_why', 'darius_why_2', 'old_letter', 'old_letter_2', 'old_letter_3', 'old_letter_4', 'old_letter_5', 'old_letter_6', 'desert_meet_2', 'desert_fort', 'desert_fort_2']);
    assert.equal(S.stages.old_letter_2.text, A.letter.text, 'the same letter');
});

test('money is always called coins on the screen', async () => {
    const { coins, shortfall } = await import('../../shared/items/shortfall.js');
    assert.deepEqual([coins(1), coins(20)], ['1 coin', '20 coins']); assert.ok(shortfall);
    const fs = await import('node:fs'), root = new URL('../../', import.meta.url), bad = [];
    const look = (dir) => { for (const e of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) {
        if (e.isDirectory()) { if (!/assets|node_modules/.test(e.name)) look(`${dir}${e.name}/`); continue; }
        if (!/\.js$/.test(e.name)) continue;
        fs.readFileSync(new URL(dir + e.name, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')).split('\n').forEach((line, i) => {
            const code = line.replace(/(^|\s)\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
            if (/^\s*\*/.test(line)) return;
            for (const m of code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`\n]*)`/g)) {
                const words = (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, '#');
                if (/(^|[\]#\s])(more )?(currency|coin)\b(?!'s)/i.test(words) && /[\s#\]]/.test(words.trim()) || /^(Currency|Gold|Coin)$/.test(words) && !/id: '/.test(code)) bad.push(`${dir}${e.name}:${i + 1} ${words}`);
            }
        });
    } };
    look('shared/'); look('frontend/src/');
    assert.deepEqual(bad, []);
});
