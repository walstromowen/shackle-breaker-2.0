// backend/test/codey.test.js: `npm test`. Act 2, the desert: the Hooded Stranger searches for Codey, a Namuh nightblade ("Tracks in the Sand": codey_cape,
// then codey1, codey3). Steps of searching and killing in the desert, then the Dry Kraken, holding Codey, rises out of the open sand (story/storyAmbush.js); the
// hand-in is the reunion. He says only what is needed, nothing of his own story outright, and his grief slips out once, at the reunion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { STRANGER_DESERT } from '../../shared/story/encounters/story/hoodedStranger.js';
import { krakenAmbushDue, storyAmbush, mirageVortexDue, krakenSpot } from '../../shared/story/storyAmbush.js';
import fs from 'node:fs';
import { VOICED, linesOf } from '../../shared/story/voiceLines.js';
import { BiomeModel } from '../../shared/world/biomeModel.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { ENTITY_DEFINITIONS as ENT } from '../../shared/characters/entityDefinitions.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';

const S = encounterDefinitions.hooded_stranger;
const AMBUSH = encounterDefinitions.dry_kraken_ambush;
const FREED = encounterDefinitions.codey_freed;
const story = ({ milestones = ['act2'], completed = ['shackled_stranger', 'shackled1', 'shackled2', 'shackled3', 'shackled7', 'shackled8'], active = [] } = {}) => {
    gameState.milestones = milestones.slice();
    gameState.quests = { active: {}, completed: completed.slice(), trackedIds: [] };
    gameState.party.members = [];
    for (const id of active) QuestModel.startQuest(gameState, id);
};
const finish = (id, only) => { for (const o of Q[id].objectives) if (!only || only.includes(o.id)) QuestModel.updateProgress(gameState, id, o.id, o.amount || 1); };
const nexts = (st) => st.decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results)).filter(r => r.type === 'ADVANCE_STAGE').map(r => r.payload.stageId);
const walk = (enc, start) => { const seen = []; let id = start; while (id && !seen.includes(id)) { seen.push(id); id = nexts(enc.stages[id])[0]; } return seen; };
const results = (enc, id) => enc.stages[id].decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results));

test('three steps, all handed in to him: the stalkers, the old road, the miragewrights and (hidden as "Find the young Namuh") the Dry Kraken', () => {
    assert.deepEqual(STRANGER_DESERT, ['stranger_fort', 'codey_cape', 'codey1', 'codey3'], 'first the fort cleared ("Unwelcome Company"), then his tracks out of it ("Tracks in the Sand"); no old road (codey2 is cut)');
    assert.equal(Q.codey2, undefined, 'the calcified crusaders\' road is gone');
    for (const id of STRANGER_DESERT) assert.equal(Q[id].turnIn, 'HOODED_STRANGER');
    assert.equal(Q.codey1.objectives[0].targetId, 'SAND_STALKER');
    assert.deepEqual(Q.codey3.objectives.filter(o => o.type === 'kill_enemy').map(o => o.targetId), ['MIRAGEWRIGHT', 'DRY_KRAKEN']);
    assert.equal(Q.codey3.objectives[0].amount, 1, 'one miragewright');
    assert.equal(Q.codey3.objectives.find(o => o.targetId === 'DRY_KRAKEN').description, 'Find the young Namuh', 'the kraken is not named before it rises');
    // no story quest asks for a level (story/questDefinitions.js)
    for (const id of ['panzerian_war_beast', 'codey1', 'codey3', 'the_pursuer']) assert.ok(!Q[id].objectives.some(o => o.type === 'party_level'), id);
    for (const o of [Q.codey1, Q.codey3].flatMap(q => q.objectives).filter(o => o.type === 'kill_enemy')) assert.ok(ENT[o.targetId], o.targetId);
    for (const it of Q.codey3.rewards.items) assert.ok(I[it.id], it.id);
});

test('what he opens with in the desert follows the search, from the first visit to the reunion and after', () => {
    story();
    assert.equal(S.initialStage(), 'desert_meet_2', 'act 2, the Shackled steps all handed in (before Darius was handed in in the desert): the desert meeting');
    story({ milestones: [] });
    assert.equal(S.initialStage(), 'after_darius', 'act 1 still: the old words');
    story({ active: ['codey_cape'] });
    assert.equal(S.initialStage(), 'waiting_codey_cape');
    finish('codey_cape');
    assert.equal(S.initialStage(), 'turnin_codey_cape', 'the strip of his cape found');
    story({ completed: [...gameState.quests.completed, 'codey_cape'] });
    assert.equal(S.initialStage(), 'offer_codey1');
    story();
    story({ active: ['codey1'] });
    assert.equal(S.initialStage(), 'waiting_codey1');
    finish('codey1');
    assert.equal(S.initialStage(), 'turnin_codey1');
    story({ completed: [...gameState.quests.completed, 'codey1'] });
    assert.equal(S.initialStage(), 'offer_codey3', 'a step left ungiven is offered: after the stalkers, the miragewrights');
    story({ completed: [...gameState.quests.completed], active: ['codey3'] });
    finish('codey3', ['obj_codey_miragewrights']);
    assert.equal(S.initialStage(), 'waiting_codey3', 'the miragewright alone is not enough: Codey is still out there');
    finish('codey3');
    assert.equal(S.initialStage(), 'turnin_codey3', 'the kraken dead: the reunion');
    story({ completed: [...gameState.quests.completed, 'codey3'] });
    assert.equal(S.initialStage(), 'after_codey');
});

test('each conversation leads where it should: meeting to codey1, each hand-in to the next step, the reunion pays codey3', () => {
    assert.deepEqual(walk(S, 'desert_meet_2'), ['desert_meet_2', 'desert_fort', 'desert_fort_2'], 'first the fort to clear');
    assert.deepEqual(walk(S, 'turnin_stranger_fort'), ['turnin_stranger_fort', 'lore_stranger_fort', 'desert_meet_3', 'desert_meet_4', 'desert_who'], 'then Codey');
    assert.ok(nexts(S.stages.desert_meet_4).includes('desert_who'), 'he can be asked who Codey is to him');
    for (const id of ['desert_meet_4', 'desert_who'])
        assert.ok(results(S, id).some(r => r.type === 'START_QUEST' && r.payload.questId === 'codey_cape'), `${id}: off to look for him`);
    assert.ok(results(S, 'turnin_codey_cape').some(r => r.type === 'REMOVE_ITEM' && r.payload.itemId === 'codey_cape_scrap'), 'the strip handed over');
    assert.equal(walk(S, 'turnin_codey_cape').pop(), 'give_codey1', 'then the sand stalkers');
    assert.ok(results(S, 'give_codey1').some(r => r.type === 'START_QUEST' && r.payload.questId === 'codey1'));
    for (const [id, nextGive] of [['codey1', 'give_codey3']]) {
        assert.ok(results(S, `turnin_${id}`).some(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === id));
        assert.equal(walk(S, `turnin_${id}`).pop(), nextGive);
    }
    assert.ok(results(S, 'turnin_codey3').some(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'codey3'));
    for (const id of ['offer_codey3', 'waiting_codey1', 'waiting_codey3', 'after_codey']) assert.ok(S.stages[id], id);
});

test('he says only what is needed: no direction, nothing named of his past, and his grief slips out once, at the reunion', () => {
    // (until act 4: around the fire (council_*, heroesNorth.js COUNCIL_STAGES) the expedition under the capital comes out, Jacob with it)
    const ACT4 = /^(council_|storm_m$|halls_m$|below_m$|awake_m$|dug_m$)/;
    // and the King's letter names Gwen Mentoras and the capital (gwenLetter.js; gwen.test.js): what he says of it gives away nothing but that he cares
    const LETTER = /^(old_letter|desert_meet_3$|codey_back_gwen$)/;
    const before = Object.fromEntries(Object.entries(S.stages).filter(([id]) => !ACT4.test(id) && !LETTER.test(id)));
    const desert = Object.entries(before).filter(([id]) => /codey|desert/.test(id)).map(([, s]) => s.text).join(' ');
    assert.doesNotMatch(desert, /\b(north|south|east|west)\b/i, 'the desert could lie in any direction');
    const { camp_orders, ...rest } = before; assert.match(camp_orders.text, /prison convoys/);   // (the player's own, named in the orders: nothing of his)
    assert.doesNotMatch(JSON.stringify(rest), /\b(son|family|Jacob|prison|cell|capital)\b/i);
    // his name only once Codey is back: he tells it himself (codey_back_4), and is shown by it from then on
    const named = Object.entries(before).filter(([, s]) => /Mentoras/.test(JSON.stringify(s))).map(([id]) => id);
    assert.equal(named.filter(id => !/^(codey_back_[45]|after_codey|sword|friends_m|rescued_m|north_fire|north_mole)/.test(id)).length, 0, `named too early: ${named}`);
    assert.match(S.stages.codey_back_4.text, /My name is Mentoras/);
    assert.equal(S.stages.codey_back_3.displayText, 'The Hooded Stranger');
    assert.equal(S.stages.codey_back_4.displayText, 'Mentoras');
    assert.equal(S.stages.after_codey.displayText, 'Mentoras');
    assert.match(S.stages.codey_back_3.text, /Unlike someone else\./);
    assert.match(S.stages.codey_back_5.text, /Panzerian outpost/, 'he sends the player to his camp');
    assert.match(S.stages.desert_meet_3.text, /Namuh/, 'he says what the Namuh are');
    assert.equal(S.stages.desert_meet, undefined, 'no red moon to greet you with: Darius is handed in first (turnin_shackled8), then on to Codey');
    assert.equal(S.stages.turnin_shackled8.decisions[0].outcomes[0].results.find(r => r.type === 'ADVANCE_STAGE').payload.stageId, 'darius_why');
});

test('the miragewright dead, its sand gathers in the distance, and the Dry Kraken waits there, only there, until it is killed', () => {
    gameState.world.isInterior = false;
    story({ active: ['codey3'] });
    assert.equal(mirageVortexDue(), false, 'not before the miragewright');
    assert.equal(krakenAmbushDue('DESERT', 0, 0), false);
    finish('codey3', ['obj_codey_miragewrights']);
    assert.equal(mirageVortexDue(), true, 'its end is seen after the fight');
    assert.equal(krakenSpot(), null, 'no spot before it is seen and picked');
    assert.equal(krakenAmbushDue('DESERT', 0, 0), false, 'never just anywhere on the sand');
    gameState.milestones.push('mirage_vortex');
    assert.equal(mirageVortexDue(), false, 'seen once');
    gameState.quests.active.codey3.krakenAt = '40,-12';
    assert.deepEqual(krakenSpot(), [40, -12]);
    assert.equal(krakenAmbushDue('DESERT', 40, -12), true, 'on the spot');
    assert.equal(krakenAmbushDue('DESERT', 42, -10), true, 'on the open sand round it');
    assert.equal(krakenAmbushDue('DESERT', 43, -12), false, 'not beyond it');
    assert.equal(krakenAmbushDue('PLAINS', 40, -12), false, 'only in the desert');
    gameState.world.isInterior = true;
    assert.equal(krakenAmbushDue('DESERT', 40, -12), false, 'never indoors');
    gameState.world.isInterior = false;
    const keep = { ...gameState.player };
    try {
        Object.assign(gameState.player, { col: 41, row: -11 });
        assert.deepEqual(new BiomeModel(BIOME_DEFINITIONS.DESERT).getEncounter(12), { id: 'dry_kraken_ambush' }, 'a step there wakes it, every time');
        assert.deepEqual(storyAmbush('DESERT'), { id: 'dry_kraken_ambush' });
        Object.assign(gameState.player, { col: 10, row: 10 });
        assert.equal(storyAmbush('DESERT'), null);
    } finally { Object.assign(gameState.player, keep); }
    finish('codey3');
    assert.equal(krakenAmbushDue('DESERT', 40, -12), false, 'once killed, it is gone');
    assert.equal(krakenSpot(), null);
    story({ active: [], completed: ['codey3'] });
    assert.equal(krakenAmbushDue('DESERT', 40, -12), false);
});

test('the miragewright\'s end: its body twists and bursts into a vortex of sand, which gathers in the distance', () => {
    const V = encounterDefinitions.mirage_vortex;
    assert.ok(V.personal, 'this player\'s kill');
    assert.deepEqual(walk(V, V.initialStage), ['twists', 'vortex']);
    assert.ok(V.stages.twists.play.some(([, who, verb]) => who === 'wright' && verb === 'shake'), 'it twists');
    assert.ok(V.stages.vortex.play.some(([, who, verb]) => who === 'storm' && verb === 'show') && V.stages.vortex.play.some(([, who, verb, to]) => who === 'storm' && to === 'off'), 'a vortex of sand, which goes off into the distance');
    assert.ok(results(V, 'vortex').some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'mirage_vortex'));
    assert.match(fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8'), /mirageVortexDue\(\)[^\n]*\n[^\n]*\n\s*events\.emit\('START_ENCOUNTER', \{ encounterId: 'mirage_vortex'/, 'played after the won fight');
});

test('the ambush: the desert goes still, the kraken rises with Codey in its grip, and the fight (no escape) leads to his freeing', () => {
    assert.equal(AMBUSH.personal, false, 'the world\'s story: the party near you is pulled in');
    const path = walk(AMBUSH, AMBUSH.initialStage);
    assert.deepEqual(path, ['stillness', 'breath', 'rises', 'captive', 'bound']);
    const battle = results(AMBUSH, 'bound').find(r => r.type === 'START_BATTLE');
    assert.deepEqual(battle.payload.enemies, ['DRY_KRAKEN', ...Array(8).fill('DRY_KRAKEN_TENTACLE')]);
    assert.equal(battle.payload.noEscape, true);
    assert.ok(!battle.payload.allies, 'he does not fight beside you: he is held, and you must free him');
    assert.ok(AMBUSH.stages.bound.play.some(([, who, verb]) => who === 'codey' && verb === 'shake'), 'he struggles, and cannot free himself');
    assert.equal(AMBUSH.stages.bound.decisions[0].text, 'Free him.');
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const enc of [encounterDefinitions.mirage_vortex, AMBUSH, FREED]) for (const [id, st] of Object.entries(enc.stages)) {
        assert.ok(st.image && st.image.sheet, `${enc.id}.${id}: a picture`);
        const m = main.match(new RegExp(`\\b${st.image.sheet}: '([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${st.image.sheet} is registered and exists`);
    }
    assert.doesNotMatch([AMBUSH, FREED].flatMap(e => Object.values(e.stages).map(s => s.text)).join(' '), /nightblade|Of course he does/i, 'to the player he is only a man');
    assert.equal(battle.payload.afterVictory.encounterId, 'codey_freed');
    assert.ok(FREED.stages[FREED.initialStage]);
    assert.ok(results(FREED, 'rises').some(r => r.type === 'END_ENCOUNTER'));
    assert.equal(AMBUSH.stages.rises.image.size, 192, 'the kraken\'s picture is a 192 px frame');
});

test('voiced: the Stranger\'s desert lines in his voice, the ambush and the freeing by the narrator alone (Codey never speaks)', () => {
    assert.deepEqual(VOICED.dry_kraken_ambush, []);
    assert.deepEqual(VOICED.codey_freed, []);
    for (const id of ['dry_kraken_ambush', 'codey_freed']) for (const l of linesOf(id, encounterDefinitions[id])) assert.equal(l.speaker, 'NARRATOR');
    const desert = linesOf('hooded_stranger', S).filter(l => /codey|desert/.test(l.stageId));
    assert.ok(desert.some(l => l.speaker === 'STRANGER') && desert.every(l => l.speaker !== 'NARRATOR' || /^turnin_/.test(l.stageId)), 'his own words: the narrator only says how you come back to him');
});

test('an encounter picture with cells larger than 128 px (the kraken\'s 192) keeps its size on the way to the screen', async () => {
    const { EncounterModel } = await import('../../shared/story/encounterModel.js');
    const src = (await import('node:fs')).readFileSync(new URL('../../shared/story/encounterModel.js', import.meta.url), 'utf8');
    assert.match(src, /size: stage\.image\.size/);
    assert.ok(EncounterModel);
});

test('a save on the old road (codey2, cut) goes straight on to the miragewrights', () => {
    story({ completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7', 'shackled8', 'codey1'] });
    gameState.quests.active.codey2 = { progress: {} };
    gameState.quests.trackedIds = ['codey2'];
    retireQuests(gameState);
    assert.equal(gameState.quests.active.codey2, undefined);
    assert.ok(gameState.quests.active.codey3, 'on to "Behind the Mirage"');
    assert.equal(S.initialStage(), 'waiting_codey3');
    story({ completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7', 'shackled8', 'codey1', 'codey2'] });
    retireQuests(gameState);
    assert.equal(S.initialStage(), 'offer_codey3', 'one that handed it in is offered the miragewrights');
});

test('nobody calls him Codey until the hooded man names him at the reunion (codey_intro): not the desert scenes, not the journal', () => {
    const shown = [AMBUSH, FREED].flatMap(e => [e.title, ...Object.values(e.stages).flatMap(s => [s.displayText, s.text])]).join(' ');
    assert.doesNotMatch(shown, /Codey/, 'the kraken scenes: only "the man in black"');
    for (const id of ['codey_cape', 'codey1', 'codey3']) {
        const q = Q[id];
        assert.doesNotMatch([q.name, q.description, ...q.objectives.map(o => o.description)].join(' '), /Codey/, `${id} in the journal`);
    }
    const turnIn = S.stages.turnin_codey3;
    assert.doesNotMatch(turnIn.text, /Codey/, 'the door opens on a man the player does not know by name');
    assert.ok(nexts(turnIn).includes('codey_intro'));
    assert.match(S.stages.codey_intro.text, /"Codey\."/, 'the hooded man says it first');
    assert.ok(nexts(S.stages.codey_intro).includes('codey_back'));
});
