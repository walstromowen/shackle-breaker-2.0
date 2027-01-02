// backend/test/gwen.test.js: `npm test`. What ends act I: the King's letter in Darius's sleeve (story/encounters/story/gwenLetter.js, actTwo.js). The hooded man reads it himself, and says only
// that the one he was looking for is alive, in the capital, and important to him; he gives his name, and is to meet the player in Panzeria: act II begins. And the old road, for older saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { isWorldFlag } from '../../shared/story/worldStory.js';
import { gameState } from '../../shared/core/gameState.js';

const A = encounterDefinitions.act_two.stages, S = encounterDefinitions.hooded_stranger;
const to = (d) => (d.outcomes || []).flatMap((o) => o.results).filter((r) => r.type === 'ADVANCE_STAGE').map((r) => r.payload.stageId)[0];
const walk = (stages, id, pick = 0) => { const seen = []; while (id && stages[id] && !seen.includes(id)) { seen.push(id); id = to(stages[id].decisions[pick] || stages[id].decisions[0]); } return seen; };

test('he looks for Darius to find someone important to him, and says no more than that', () => {
    assert.match(S.stages.lore_darius_who.text, /looking for someone.*important to me.*Darius was told where/);
    assert.match(S.stages.quiet_papers.text, /The King still writes to him.*I need to see it/);
    for (const id of ['lore_darius_who', 'quiet_papers']) assert.doesNotMatch(S.stages[id].text, /wife|Gwen|\bher\b/, id);
});

test('Darius fallen, the hooded man comes in and reads the letter: she is alive, in the capital; he gives his name, and they are to meet in Panzeria', () => {
    const first = ['falls', 'iron', 'come_m1', 'why_m1', 'why_m2', 'sleeve', 'reads', 'alive_m1', 'important_m1', 'capital_m1', 'name_m1', 'thanks_m1', 'mean_it_m1', 'shut_m1', 'nikolai_m1', 'friend_m1', 'differ_m1', 'north_m1', 'meet_m1', 'yourself_m1', 'parted'];
    assert.deepEqual(walk(A, 'falls'), first);
    assert.equal(to(A.alive_m1.decisions[1]), 'capital_m1', 'or nothing is asked of him');
    assert.match(A.important_m1.text, /important to me\. Leave it at that/); assert.match(A.capital_m1.text, /The King has her in the capital/);
    assert.doesNotMatch(JSON.stringify(A), /Gwen|wife|husband/, 'who she is, he keeps to himself');
    assert.match(A.name_m1.text, /My name is Mentoras/);
    for (const id of first) if (/_m\d$/.test(id)) assert.equal(A[id].displayText, first.indexOf(id) > first.indexOf('name_m1') ? 'Mentoras' : 'The Hooded Stranger', id);
    assert.match(A.thanks_m1.text, /thank you/); assert.match(A.mean_it_m1.text, /going to the same place/); assert.match(A.shut_m1.text, /one man who could get us inside/); assert.match(A.meet_m1.text, /Meet me in Panzeria/);
    assert.match(A.nikolai_m1.text, /Nikolai Ironson/); assert.match(A.friend_m1.text, /old friend.*acquaintance/); assert.match(A.differ_m1.text, /artifact.*Altus went to war with Panzeria/);
    const end = A.parted.decisions[0].outcomes[0].results;
    for (const id of ['gwen_letter', 'mentoras_parted', 'mentoras_north', 'darius_slain']) { assert.ok(end.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === id), id); assert.ok(isWorldFlag(id), `${id}: the whole party's`); }
    assert.deepEqual(end.filter((r) => r.type === 'START_QUEST').map((r) => r.payload.questId), ['nikolai_camp'], 'the next step at once');
});

test('the old road, for a save already on it: he gives his name only once Codey is back', () => {
    const ask = S.stages.codey_back_4.decisions[0];
    assert.deepEqual(ask.conditions, [{ type: 'has_milestone', id: 'gwen_letter' }]);
    assert.equal(to(ask), 'codey_back_gwen'); assert.match(S.stages.codey_back_gwen.text, /She is my wife/);
    assert.equal(to(S.stages.codey_back_gwen.decisions[0]), 'codey_back_5');
    assert.match(S.stages.council_gwen_m1.text, /My wife is in there/, 'and she is part of the plan');
    assert.match(QuestDefinitions.shackled_sands.description, /Gwen Mentoras.*capital.*Shifting Sands/s);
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
    assert.match(S.stages.old_letter_2.text, /in the capital now, beside the artifact/, 'the letter as it was on that road');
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
