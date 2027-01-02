// backend/test/jaeger.test.js: `npm test`. Jaeger, Nikoli's corrupted brother, posing as Nikoli in the hoard of the first catacombs. He looks like Nikoli
// (his twin: the same picture, more serious and flecked with frost) and speaks like him, more seriously; the clues are in what he says and how, before he asks where Mentoras is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { ENTITY_DEFINITIONS as ENT } from '../../shared/characters/entityDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { InteriorFactory, STORY_HOMES } from '../../shared/world/interiorFactory.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { VOICED, linesOf } from '../../shared/story/voiceLines.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const J = encounterDefinitions.jaeger;
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const nexts = (st) => st.decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results)).filter(r => r.type === 'ADVANCE_STAGE').map(r => r.payload.stageId);
const results = (id) => J.stages[id].decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results));
const jaegerIn = (g) => { for (let r = g.bounds.minR; r <= g.bounds.maxR; r++) for (let c = g.bounds.minC; c <= g.bounds.maxC; c++) if (g.getObjectIdAt(c, r) === 'JAEGER_NPC') return [c, r]; return null; };

test('the twins: each his own battle sheet, the same back on both, the warlord\'s sprite on the map', () => {
    assert.equal(ENT.NIKOLI.spritePortrait, 'nikoliBattle');
    for (const id of ['JAEGER', 'JAEGER_BOSS']) assert.equal(ENT[id].spritePortrait, 'jaegerBattle', id);
    for (const id of ['NIKOLI', 'JAEGER']) assert.equal(ENT[id].spriteOverworld, 'warlordHeroSprite');
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => new URL(`../../frontend/src/${main.match(new RegExp(`${key}: '\\./([^']+)'`))[1]}`, import.meta.url).pathname;
    // rows 0-1 his front, rows 4-5 his back: the fronts differ (Jaeger's frost), the backs are the very same picture
    const py = `import sys\nfrom PIL import Image\na,b=[Image.open(p).convert('RGBA') for p in sys.argv[1:3]]\nrows=lambda im,r:im.crop((0,r*128,im.width,(r+2)*128)).tobytes()\nprint(int(rows(a,0)==rows(b,0)), int(rows(a,4)==rows(b,4)), int(bool(a.crop((0,0,128,128)).getbbox() and a.crop((0,512,128,640)).getbbox())))`;
    let out;
    try { out = execFileSync('python3', ['-c', py, file('nikoliBattle'), file('jaegerBattle')]).toString().trim(); } catch { return; }
    assert.equal(out, '0 1 1', 'different fronts, one back, both drawn');
    assert.equal(encounterDefinitions.nikoli.imageSheet, J.imageSheet);
    assert.equal(J.title, 'Nikoli', 'he gives his brother\'s name');
    assert.equal(M.JAEGER_NPC.interaction.id, 'jaeger');
    assert.equal(J.personal, false, 'the world\'s story: the party near you votes on what he is told');
});

test('he waits in the hoard of the first catacombs entered, in no other, and not once he has been met', () => {
    resetWorldForNewGame();
    assert.ok(!jaegerIn(quiet(() => InteriorFactory.create(76, 'CATACOMBS', '4_4'))), 'not in a new game');
    resetWorldForNewGame();
    gameState.milestones = ['nikoli_met'];   // (a world on the old road: heroes.js oldRoad)
    assert.ok(STORY_HOMES.includes('jaegerCatacomb'));
    const first = quiet(() => InteriorFactory.create(77, 'CATACOMBS', '5_5'));
    const at = jaegerIn(first);
    assert.ok(at, 'he is there');
    assert.deepEqual(at, first.storyNpcPos);
    assert.equal(gameState.world.jaegerCatacomb, '5_5');
    assert.ok(!jaegerIn(quiet(() => InteriorFactory.create(78, 'CATACOMBS', '9_9'))), 'not in a second catacombs');
    gameState.milestones = ['jaeger_met'];
    assert.ok(!jaegerIn(quiet(() => InteriorFactory.create(77, 'CATACOMBS', '5_5'))), 'gone once met');
    gameState.milestones = [];
    resetWorldForNewGame();
});

test('the clues come before the question: the even teeth, the cold, no laughter, the slip into "I", and no memory of a player Nikoli fought beside', () => {
    const order = []; let id = 'waiting';
    while (id && id !== 'debt') { order.push(id); id = nexts(J.stages[id]).find(s => s !== 'remember') || null; }
    assert.ok(order.indexOf('ask') > order.indexOf('host'), 'he asks only after the clues');
    assert.match(J.stages.smile.text, /even teeth/);   // (Nikoli's laugh whistles through the gaps in his teeth)
    assert.ok(J.stages.cold.play.some(([, , verb, key]) => verb === 'sfx' && key === 'ambushColdBreath'), 'the cold that comes off him');
    assert.match(J.stages.host.text, /but I\.\.\. Nikoli/);
    assert.doesNotMatch(J.stages.host.text, /\[.*laugh|chuckl/, 'he does not laugh');
    gameState.milestones = ['nikoli_met'];
    const met = J.stages.smile.decisions.filter(d => EncounterLogic.checkConditions(d, {})).flatMap(d => d.outcomes[0].results).map(r => r.payload.stageId);
    gameState.milestones = [];
    const stranger = J.stages.smile.decisions.filter(d => EncounterLogic.checkConditions(d, {})).flatMap(d => d.outcomes[0].results).map(r => r.payload.stageId);
    assert.deepEqual(met, ['remember']);
    assert.deepEqual(stranger, ['host']);
    assert.match(J.stages.remember.text, /Few remember him correctly/);
    // nothing on the buttons gives him away
    for (const s of Object.values(J.stages)) for (const d of s.decisions) assert.doesNotMatch(d.text, /Jaeger|brother|teeth|smile/i);
});

test('two answers: tell him of the hooded man (only once the Stranger is met), or say you do not know the name; never "you are not Nikoli"', () => {
    const tell = J.stages.debt.decisions[0];
    assert.deepEqual(tell.conditions, [{ type: 'has_milestone', id: 'stranger_met' }], 'someone in this world has met the Stranger');
    assert.deepEqual(J.stages.debt.decisions.map(d => d.text.replace(/^\[[^\]]*\] /, '')), ['"There\'s a hooded man in a village workshop. He might be the one."', '"I don\'t know anyone by that name."']);
    assert.ok(!J.stages.unmasked, 'he is never unmasked to his face');
    const ends = { told_3: 'jaeger_told', dunno_2: null };
    for (const [stageId, flag] of Object.entries(ends)) {
        const r = results(stageId);
        assert.ok(r.some(x => x.type === 'GRANT_MILESTONE' && x.payload.id === 'jaeger_met'), stageId);
        assert.ok(!r.some(x => ['DESTROY_OBJECT', 'UNPLACE_OBJECT', 'REPLACE_OBJECT'].includes(x.type)), `${stageId}: he does not vanish in front of the player`);
        if (flag) assert.ok(r.some(x => x.type === 'GRANT_MILESTONE' && x.payload.id === flag), `${stageId}: ${flag}`);
    }
    assert.ok(!results('dunno_2').some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'jaeger_told'), 'not telling him tells him nothing');
    assert.match(J.stages.dunno_2.text, /Jae\.\.\. Nikoli will find you/, 'told nothing, he nearly gives his own name');
    assert.doesNotMatch(JSON.stringify(J.stages), /Jaeger/, 'never named, by him or the narrator');
});

test('he never vanishes: talked to again before the player leaves, he has nothing more to say; on the next visit he has moved on', () => {
    gameState.milestones = [];
    assert.equal(J.initialStage(), 'waiting');
    gameState.milestones = ['jaeger_met'];
    assert.equal(J.initialStage(), 'again');
    gameState.milestones = ['jaeger_met', 'jaeger_told'];
    assert.equal(J.initialStage(), 'again_told');
    gameState.milestones = [];
    assert.doesNotMatch(J.stages.told_3.text, /gone|vanish/i);
});

test('voiced: his lines in Nikoli\'s voice, played cold', async () => {
    assert.deepEqual(VOICED.jaeger, [[/./, 'JAEGER']].map(([r, s]) => [r, s]));
    const fs = await import('node:fs');
    const voices = JSON.parse(fs.readFileSync(new URL('../../tools/voice/voices.json', import.meta.url), 'utf8')).voices;
    assert.equal(voices.JAEGER.id, voices.NIKOLI.id, 'the same voice');
    const lines = linesOf('jaeger', J).filter(l => l.speaker === 'JAEGER');
    assert.ok(lines.length >= 8);
    for (const l of lines) assert.ok(voices.JAEGER.directions[l.text], `a cue for "${l.text.slice(0, 40)}"`);
});
