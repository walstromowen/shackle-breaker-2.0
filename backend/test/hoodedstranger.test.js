// backend/test/hoodedstranger.test.js: `npm test`. The Hooded Stranger hands out (and takes back) every step of the Shackled questline. There is only one
// of him, in one village workshop; what he says first depends on the player's quests; handing a step in pays its rewards and gives the next one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { objectiveText } from '../../shared/story/questWords.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { craftingRecipeDefinitions as R } from '../../shared/items/craftingRecipeDefinitions.js';
import { QuestSystem } from '../../shared/story/questSystem.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { BattleRewardSystem } from '../../shared/battle/battleRewardSystem.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { STRANGER_CHAIN } from '../../shared/story/encounters/story/hoodedStranger.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { shownText } from '../../shared/story/voiceLines.js';
import { events } from '../../shared/core/eventBus.js';

const E = encounterDefinitions.hooded_stranger;
const BRIDGES = ['shackled_knight', 'shackled_altar', 'paludis_survivors'];
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const freshQuests = () => { gameState.quests = { active: {}, completed: [], trackedIds: [] }; gameState.party.members = []; };
const results = (stageId) => E.stages[stageId].decisions[0].outcomes[0].results;

test('he is one NPC with his own sheet and picture, met by the party together', () => {
    assert.equal(M.HOODED_STRANGER_NPC.interaction.id, 'hooded_stranger');
    assert.equal(E.personal, false, 'shared with the party, like the rest of the story');
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const key of ['hoodedStrangerSprite', 'encounter_hooded_stranger']) {
        const m = main.match(new RegExp(`${key}: '([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${key} is a real file`);
    }
});

test('every step of the questline is handed in to him but the neighbours and Darius, which finish by themselves and start the next; a new game starts by finding him', () => {
    const SELF = { shackled1: ['shackled_return'], shackled8: ['nikolai_camp'] };   // finish by themselves (autoComplete), and give the next step at once
    assert.deepEqual([Q.shopkeepers_brother.turnIn, Q.shopkeepers_brother.rewards.quests], ['CRAZED_SHOPKEEPER', undefined], 'the shopkeeper\'s own: handed in to him, beside the line');
    for (const id of STRANGER_CHAIN) {
        if (SELF[id]) {
            assert.ok(!Q[id].turnIn && Q[id].autoComplete, `${id}: finishes by itself, nothing to collect in the journal`);
            assert.deepEqual(Q[id].rewards.quests, SELF[id], `${id} starts the next step`);
            continue;
        }
        assert.equal(Q[id].turnIn, 'HOODED_STRANGER', `${id} is handed in to him`);
        // (but finding him beside the altar: the hand-in there, or facing Darius without him, gives Darius)
        assert.deepEqual(Q[id].rewards.quests || [], ({ shackled_altar: ['paludis_survivors'], paludis_survivors: ['shackled8'] })[id] || [], `${id} does not start the next step itself`);
    }
    assert.ok(!STRANGER_CHAIN.includes('shackled7') && !Object.values(Q).some(q => (q.rewards?.quests || []).includes('shackled7')), 'the search for his stone: no longer a step, nothing starts it');
    assert.ok(Q.shackled_stranger.objectives.some(o => o.type === 'talk' && o.targetId === 'HOODED_STRANGER'));
    const creator = fs.readFileSync(new URL('../../frontend/src/screens/characterCreator/characterCreatorLogic.js', import.meta.url), 'utf8');
    assert.match(creator, /startQuest\(gameState, 'shackled_stranger'\)/);
});

test('what he opens with follows the quests: first meeting, a reminder, a hand-in, a step not yet given, and the end', () => {
    freshQuests();
    QuestModel.startQuest(gameState, 'shackled_stranger');
    assert.equal(E.initialStage(), 'forge');
    freshQuests();
    gameState.quests.completed = ['shackled_stranger'];
    QuestModel.startQuest(gameState, 'shackled3');
    assert.equal(E.initialStage(), 'offer_shackled1', 'shackled1 was never given: he remembers, then gives it');
    gameState.quests.completed.push('shackled1');
    assert.equal(E.initialStage(), 'waiting_shackled3');
    for (const o of Q.shackled3.objectives) QuestModel.updateProgress(gameState, 'shackled3', o.id, o.amount || 1);
    assert.equal(E.initialStage(), 'turnin_shackled3', 'both dead: "Did you find them?"');
    gameState.quests.completed.push('shackled3'); delete gameState.quests.active.shackled3;
    assert.equal(E.initialStage(), 'knight_waits', 'then the knight at his gate');
    gameState.quests = { active: {}, completed: [...STRANGER_CHAIN], trackedIds: [] };
    assert.equal(E.initialStage(), 'after_darius');
    // Darius dead: the step is handed in where he is met next, the desert tent (the King's letter read over Darius's body, or, in an old save, only there)
    gameState.quests = { active: {}, completed: STRANGER_CHAIN.filter(x => x !== 'shackled_sands'), trackedIds: [] };
    QuestModel.startQuest(gameState, 'shackled_sands');
    assert.equal(E.initialStage(), 'turnin_shackled8');
    // a save that handed Darius in before that step existed goes straight past it
    gameState.quests = { active: {}, completed: STRANGER_CHAIN.filter(x => x !== 'shackled_sands'), trackedIds: [] };
    assert.equal(E.initialStage(), 'after_darius');
    // every stage an opening can name exists
    for (const k of ['waiting_shackled1', 'turnin_shackled_return', 'lore_shackled1', 'give_shackled1']) assert.ok(E.stages[k], k);   // (the neighbours, and back)
    for (const id of STRANGER_CHAIN.slice(1).filter(x => !BRIDGES.includes(x) && !['shackled_sands', 'shackled1', 'shackled_return'].includes(x))) {
        // (Darius is handed in in the desert and goes straight on into the search for Codey: no lore of its own)
        const kinds = [...(id === 'shackled8' ? [] /* (camp_go) */ : ['waiting']), ...(Q[id].turnIn ? ['turnin', ...(id === 'shackled8' ? [] : ['lore'])] : []), 'give'];
        for (const k of kinds) assert.ok(E.stages[`${k}_${id}`], `${k}_${id}`);
    }
});

test('the first meeting hands in "find him" and gives the first step; a hand-in pays its rewards and leads to the next step', () => {
    QuestSystem.init();
    freshQuests();
    QuestModel.startQuest(gameState, 'shackled_stranger');
    const model = { context: {}, instanceId: 't' };
    // the first meeting ends on a choice of iron, cloth or leather: a chest piece's worth (the same for each kind), to make anything of, then hands in "find him"
    const recipes = { stranger_garb_iron: 'recipe_iron_armor', stranger_garb_cloth: 'recipe_cloth_robe', stranger_garb_leather: 'recipe_leather_armor' };
    const choices = E.stages.meet_5.decisions;
    assert.equal(choices.length, 3, 'iron, cloth or leather');
    for (const d of choices) {
        const rs = d.outcomes[0].results;
        const questId = rs.find(x => x.type === 'START_QUEST' && x.payload.questId.startsWith('stranger_garb_')).payload.questId;
        const recipe = R[recipes[questId]];
        assert.equal(Q[questId].objectives[0].targetId, '*', `${questId}: make anything`);
        const given = Object.fromEntries(rs.find(x => x.type === 'GIVE_ITEM').payload.items.map(i => [i.id, i.qty]));
        assert.deepEqual(given, { ...recipe.materials, [recipe.id]: 1 }, `${questId}: exactly enough to make it, and the recipe`);
    }
    quiet(() => EncounterLogic.resolveResults(choices[0].outcomes[0].results, model, null));
    assert.ok(gameState.quests.completed.includes('shackled_stranger'));
    assert.ok(gameState.quests.active.stranger_garb_iron, 'and the quest to make the piece');
    assert.ok(!gameState.quests.active.shackled1, 'the first step waits for the next visit');
    assert.equal(E.initialStage(), 'waiting_garb', 'the chest piece first');
    quiet(() => events.emit('ITEM_CRAFTED', { itemId: 'iron_gauntlets', quantity: 1 }));
    assert.equal(E.initialStage(), 'offer_shackled1', 'anything made (gauntlets, not the cuirass): "Still determined, are we?"');
    quiet(() => EncounterLogic.resolveResults(results('offer_shackled1_2'), model, null));
    assert.ok(gameState.quests.completed.includes('stranger_garb_iron'), 'its quest handed in as he greets you');
    const nextOf0 = (id) => E.stages[id].decisions[0].outcomes[0].results.find(x => x.type === 'ADVANCE_STAGE')?.payload.stageId;
    assert.equal(nextOf0(nextOf0(nextOf0(nextOf0('offer_shackled1')))), 'give_shackled1');
    quiet(() => EncounterLogic.resolveResults(results('give_shackled1'), model, null));
    assert.ok(gameState.quests.active.shackled1, 'he gave the first step');
    assert.deepEqual(Q.shackled1.objectives.map(o => [o.type, o.targetIds, o.amount || 1]), [['milestone', ['shopkeeper_asked', 'neighbor_one_met', 'neighbor_two_met'], 3]], 'to meet the three neighbours, no more');
    assert.deepEqual([Q.shackled1.autoComplete, Q.shackled1.rewards.quests], [true, ['shackled_return']], 'and then back to the Stranger');
    delete gameState.quests.active.shackled1; gameState.quests.completed.push('shackled1'); QuestModel.startQuest(gameState, 'shackled_return');

    const r = quiet(() => EncounterLogic.resolveResults(results('turnin_shackled_return'), model, null));
    assert.ok(gameState.quests.completed.includes('shackled_return'), 'coming back is all it asks');
    assert.equal(r.newStageId, 'lore_shackled1', 'a piece of the story first');
    const nextOf = (id) => E.stages[id].decisions[0].outcomes[0].results.find(x => x.type === 'ADVANCE_STAGE')?.payload.stageId;
    const walk = (from, to) => { const seen = []; for (let at = from; at && seen.length < 20; at = nextOf(at)) { seen.push(at); if (at === to) return seen; } return assert.fail(`${from} does not lead to ${to}`); };
    walk('lore_shackled1', 'lore_darius');
    assert.match(E.stages.lore_shackled1_5.text, /cursed plate should have never been found/);
    assert.doesNotMatch(Object.keys(E.stages).filter(id => /^lore_(shackled1|darius)|^give_shackled3$/.test(id)).map(id => E.stages[id].text).join(' '), /tablet|another world/, 'what the plate is comes later');
    // who Darius is: asked, or known already; both ways on to "I want him dead"
    const [known, asked] = E.stages.lore_darius.decisions, to = (d) => d.outcomes[0].results.find(x => x.type === 'ADVANCE_STAGE').payload.stageId;
    assert.match(known.text, /I know of Darius/); assert.equal(to(known), 'lore_darius_7');
    assert.match(E.stages.lore_darius_7.text, /I want him dead/);
    assert.equal(walk(to(asked), 'lore_darius_7').length, 6, 'five stages on who he is');
    assert.equal(walk('lore_darius_7', 'give_shackled3').length, 6);
    assert.match(E.stages.lore_darius_10.text, /followers meet in a cave on the plains, before an altar of dark stone.*marked it on your map/, 'where they are');
    assert.doesNotMatch(E.stages.lore_darius_8.text, /"/, 'the narrator: he only looks');
    assert.match(Q.shackled3.description, /casters, the scholars and all who practiced the artifact's magic went mad first/);
    quiet(() => EncounterLogic.resolveResults(results('give_shackled3'), model, null));
    assert.ok(gameState.quests.active.shackled3);
    assert.deepEqual(Q.shackled3.objectives.map(o => [o.type, o.targetId, o.amount]), [['kill_enemy', 'MAGIC_ADDICT', 2]], 'two magic addicts');
    QuestSystem.onEnemyKilled({ enemyId: 'MAGIC_ADDICT' });
    assert.ok(!gameState.quests.active.shackled3.progress.obj_kill_magic_addicts, 'not one met just anywhere');
    const w0 = { ...gameState.world }; Object.assign(gameState.world, { isInterior: true, interiorId: '4_4', strangerAltarCave: '4_4' });   // (in the cave he has marked)
    QuestSystem.onEnemyKilled({ enemyId: 'MAD_MAN' }); QuestSystem.onEnemyKilled({ enemyId: 'MAGIC_ADDICT' });
    assert.equal(gameState.quests.active.shackled3.progress.obj_kill_magic_addicts, 1, 'only the magic addicts count');
    assert.deepEqual(QuestModel.findsOwed(gameState), [], 'nothing on the first one');

    // the second falls: orders to kill a man in a hood, among the spoils of that fight, once
    QuestSystem.onEnemyKilled({ enemyId: 'MAGIC_ADDICT' });
    Object.assign(gameState.world, { isInterior: w0.isInterior, interiorId: w0.interiorId, strangerAltarCave: w0.strangerAltarCave });
    const held = () => gameState.party.inventory.filter(i => i.defId === 'kill_orders').length;
    const won = quiet(() => BattleRewardSystem.processVictory([], []));
    assert.deepEqual(won.summary.items.map(i => i.id), ['kill_orders'], 'shown with the loot');
    assert.equal(held(), 1);
    assert.deepEqual(QuestModel.findsOwed(gameState), [], 'found once');
    assert.ok(ItemDefinitions.kill_orders.questItem && /man in a hood/.test(ItemDefinitions.kill_orders.description) && !/Mentoras/.test(ItemDefinitions.kill_orders.description));
    // shown to him: he wants to leave, a fist on the door, and the knight
    assert.equal(E.initialStage(), 'turnin_shackled3');
    assert.match(E.stages.turnin_shackled3.text, /Did you find them\? What did you learn\?/);
    quiet(() => EncounterLogic.resolveResults(results('turnin_shackled3'), model, null));
    assert.equal(held(), 0, 'handed over');
    assert.ok(gameState.quests.completed.includes('shackled3') && gameState.quests.active.shackled_knight);
    assert.deepEqual(walk('lore_shackled3', 'knight_at_gate'), ['lore_shackled3', 'lore_shackled3_2', 'knock', 'knight_at_gate']);
    assert.match(E.stages.lore_shackled3_2.text, /Gather your things, we need to leave/);
    assert.ok(!/"/.test(E.stages.knock.text) && E.stages.knock.play.some(([, , verb, id]) => verb === 'sfx' && id === 'doorPound'), 'the narrator, and the sound of it');
});

test('met together: a step the leader hands in is handed in by every player in it, done or not, had or not; the leader still needs it done', () => {
    QuestSystem.init();
    const model = { context: {}, instanceId: 't' };
    try {
        // a player of the party (not leading) whose own step is not done: handed in all the same, with its rewards
        freshQuests();
        QuestModel.startQuest(gameState, 'shackled7');
        EncounterLogic.shared = { players: ['lead', 'me'], me: 'me', isLeader: false, roller: null, active: null };
        const coins = gameState.party.currency || 0;
        quiet(() => EncounterLogic.resolveResults(results('turnin_shackled7'), model, null));
        assert.ok(gameState.quests.completed.includes('shackled7'), 'handed in with the party');
        assert.equal(gameState.party.currency, coins + Q.shackled7.rewards.currency, 'and paid');
        // one who never had the step (joined the party later): it is theirs, handed in at once
        freshQuests();
        quiet(() => EncounterLogic.resolveResults(results('turnin_shackled8'), model, null));
        assert.ok(gameState.quests.completed.includes('shackled8'));
        // a step already handed in is not paid twice
        const again = gameState.party.currency || 0;
        quiet(() => EncounterLogic.resolveResults(results('turnin_shackled8'), model, null));
        assert.equal(gameState.party.currency || 0, again);
        // the leader (or a player alone): their own objectives still have to be done
        freshQuests();
        QuestModel.startQuest(gameState, 'shackled7');
        EncounterLogic.shared = { players: ['me', 'p2'], me: 'me', isLeader: true, roller: null, active: null };
        quiet(() => EncounterLogic.resolveResults(results('turnin_shackled7'), model, null));
        assert.ok(!gameState.quests.completed.includes('shackled7'), 'not done: not handed in');
    } finally { EncounterLogic.shared = null; freshQuests(); }
});

test('a shared conversation opens on the leader\'s stage on every screen (his opening depends on the leader\'s quests)', () => {
    const social = fs.readFileSync(new URL('../../frontend/src/engine/multiplayerSocial.js', import.meta.url), 'utf8');
    assert.match(social, /const stage = openingStage\(data\.encounterId/, 'the leader works out the opening');
    assert.match(social, /const base = \{ eid, seed, players, leader: this\.me, lineup, stage \}/, 'and sends it with the encounter');
    const ctrl = fs.readFileSync(new URL('../../frontend/src/screens/encounter/encounterController.js', import.meta.url), 'utf8');
    assert.match(ctrl, /EncounterFactory\.create\(encounterId, context, at\)/, 'every screen opens there');
});

test('only one workshop in the world has him: the first one entered', () => {
    resetWorldForNewGame();
    const a = InteriorFactory.create(1234, 'ABANDONED_WORKSHOP', '10_20');
    const b = InteriorFactory.create(1234, 'ABANDONED_WORKSHOP', '90_-40');
    const again = InteriorFactory.create(1234, 'ABANDONED_WORKSHOP', '10_20');
    const has = (g) => { for (let r = g.bounds.minR; r <= g.bounds.maxR; r++) for (let c = g.bounds.minC; c <= g.bounds.maxC; c++) if (g.getObjectIdAt(c, r) === 'HOODED_STRANGER_NPC') return true; return false; };
    assert.equal(gameState.world.strangerHome, '10_20');
    assert.ok(has(a), 'he is in the first workshop');
    assert.ok(!has(b), 'and in no other');
    assert.ok(has(again), 'and still there on the next visit');
    resetWorldForNewGame();
    assert.equal(gameState.world.strangerHome, null, 'a new world: he has not chosen yet');
});

test('the first step reads "Find someone who can help" in the tracker and the journal', () => {
    const o = Q.shackled_stranger.objectives[0];
    assert.equal(o.description, 'Find someone who can help');
    assert.equal(objectiveText(o), o.description, 'an objective\'s own words');
    for (const f of ['journal/journalRenderer.js', 'overworld/overworldUIRenderer.js']) assert.match(fs.readFileSync(new URL('../../frontend/src/screens/' + f, import.meta.url), 'utf8'), /objectiveText\(/, `${f} shows them`);
});

test('in multiplayer there is still only one: the host\'s world decides, and a joining guest gets it with the world', async () => {
    const { worldPart, mergeParts, playerPart } = await import('../../shared/core/multiplayerSave.js');
    const data = { seed: 7, world: { strangerHome: '10_20', changes: {} }, quests: { active: {}, completed: [], trackedIds: [] }, player: {}, party: {} };
    const joined = mergeParts(worldPart(data), playerPart({ ...data, world: { strangerHome: 'someone_elses' } }));
    assert.equal(joined.world.strangerHome, '10_20', 'the guest takes the host\'s workshop, not its own');
    const session = fs.readFileSync(new URL('../../frontend/src/engine/multiplayerSession.js', import.meta.url), 'utf8');
    assert.match(session, /case 'stranger_claim':[\s\S]*if \(!gameState\.world\.strangerHome/, 'the host keeps the first claim');
    assert.match(session, /case 'stranger_home':[\s\S]*this\.role === 'guest'/, 'guests take the host\'s answer');
    // a claim made while a session is on goes through the hook (InteriorFactory.onStrangerHome), and is made only once
    resetWorldForNewGame();
    const claims = [];
    InteriorFactory.onStrangerHome = (id) => claims.push(id);
    try {
        InteriorFactory.create(1, 'ABANDONED_WORKSHOP', '1_1');
        InteriorFactory.create(1, 'ABANDONED_WORKSHOP', '2_2');
    } finally { InteriorFactory.onStrangerHome = null; }
    assert.deepEqual(claims, ['1_1']);
});

test('every hand-in tells a new piece of the story before the next step', () => {
    const handedIn = STRANGER_CHAIN.slice(1).filter(id => Q[id].turnIn && id !== 'shackled_sands' && !BRIDGES.includes(id));   // (the knight and the altar: handed in by the scenes there)   // (Darius: handed in in the desert, straight on into Codey's search)
    const darius = E.stages.turnin_shackled8.decisions[0].outcomes[0].results;
    assert.ok(darius.some(x => x.type === 'COMPLETE_QUEST' && x.payload.questId === 'shackled8' && x.payload.force), 'Darius, for a save from before it finished by itself');
    assert.ok(darius.some(x => x.type === 'COMPLETE_QUEST' && x.payload.questId === 'shackled_sands' && x.payload.force), 'met in the sands: the step handed in');
    assert.equal(darius.find(x => x.type === 'ADVANCE_STAGE').payload.stageId, 'darius_why', 'why he did it');
    assert.match(E.stages.darius_why.decisions[0].text, /saving them/);
    assert.equal(E.stages.darius_why_2.decisions[0].outcomes[0].results[0].payload.stageId, 'old_letter', 'then the King\'s letter, which such a save never saw');
    const loreOf = (id) => (id === 'shackled_return' ? 'lore_shackled1' : `lore_${id}`);
    const lore = handedIn.map(id => E.stages[loreOf(id)].text);
    assert.equal(new Set(lore).size, lore.length, 'a different piece each visit');
    for (const id of handedIn) {
        const after = E.stages[`turnin_${id}`].decisions[0].outcomes[0].results;
        assert.ok(after.some(x => x.type === 'COMPLETE_QUEST' && x.payload.questId === id));
        assert.ok(after.some(x => x.type === 'ADVANCE_STAGE' && x.payload.stageId === loreOf(id)), `${id}: his lore comes next`);
    }
    for (const s of Object.values(E.stages)) assert.ok(shownText(s.text).length <= 230 || s === E.stages.camp_decree /* (a decree, read out) */ || s === E.stages.old_letter_2 /* (the King's letter, likewise) */, `fits the box: ${s.text.slice(0, 40)}...`);
});

test('he never says outright that magic is behind it', () => {
    for (const [id, st] of Object.entries(E.stages)) if (id !== 'forge_2' /* (one of the mad says it) */) assert.doesNotMatch(st.text, /\bmagic\b/i, `${id}: he only alludes to it`);
});

test('the first workshop the player walks into is his, however far away; walking into another one later changes nothing', () => {
    const spawner = fs.readFileSync(new URL('../../shared/world/structureSpawner.js', import.meta.url), 'utf8');
    assert.ok(!/claimStrangerHome/.test(spawner), 'building a village claims nothing: only walking in does');
    resetWorldForNewGame();
    assert.ok(InteriorFactory.create(5, 'ABANDONED_WORKSHOP', '900_-400').questGiverPos, 'the first one entered, far from the spawn');
    assert.ok(!InteriorFactory.create(5, 'ABANDONED_WORKSHOP', '3_4').questGiverPos, 'not a later one, even near the spawn');
    assert.equal(gameState.world.strangerHome, '900_-400');
    resetWorldForNewGame();
});

test('the first meeting: two madmen in his workshop, and only who helps him is given the materials', () => {
    const at = (id) => ({ goes: E.stages[id].decisions.map((d) => (d.outcomes[0].results.find((r) => r.type === 'ADVANCE_STAGE') || { payload: {} }).payload.stageId), stage: E.stages[id] });
    const F = encounterDefinitions.stranger_forge, W = encounterDefinitions.stranger_forge_won;
    assert.equal(F.initialStage, 'forge'); assert.equal(W.initialStage, 'forge_thanks');
    assert.equal(M.FORGE_MADMAN.interaction.id, 'stranger_forge'); assert.ok(M.FORGE_MADMAN.interaction.onArrival && M.FORGE_MADMAN.interaction.triggerRadius >= 6, 'stepping inside is enough');
    assert.ok(M.FORGE_MADMAN.interaction.sameRoom, 'into the back room, that is: not from the shop');
    assert.deepEqual([...at('forge').goes, ...at('forge_2').goes], ['forge_2', 'forge_3']);
    // helped: the fight, him beside you, then his thanks and the materials
    const [help, watch] = E.stages.forge_3.decisions, fight = help.outcomes[0].results[0];
    assert.equal(fight.type, 'START_BATTLE'); assert.deepEqual(fight.payload.enemies.map((e) => e.id), ['MAD_MAN', 'MAD_MAN']);
    assert.deepEqual(fight.payload.allies, [{ id: 'HOODED_STRANGER_ALLY' }]); assert.equal(fight.payload.afterVictory.encounterId, 'stranger_forge_won');
    assert.deepEqual(at('forge_thanks').goes, ['meet_5'], 'not "If you are looking for help, I have none to offer"');
    assert.ok(W.cast.madman.dead && W.cast.madman2.dead, 'the two of them on the floor');
    // watched: he kills both, and then it is your throat
    assert.equal(watch.outcomes[0].results[0].payload.stageId, 'forge_watch');
    assert.equal(E.stages.forge_watch.play.filter((c) => c[2] === 'fall').length, 2);
    for (const m of ['madman', 'madman2']) {
        const when = (who, verb, to) => E.stages.forge_watch.play.find((c) => c[1] === who && c[2] === verb && (!to || c[3] === to))[0];
        assert.ok(when('stranger', 'look', m) <= when(m, 'run') + 0.15, `he turns to face ${m} as he is attacked`);
    }
    for (const id of ['forge_3', 'forge_throat']) assert.doesNotMatch(E.stages[id].text, /"/, `${id}: only told, he says nothing`);
    assert.deepEqual(at('forge_watch').goes, ['forge_throat']); assert.deepEqual(E.stages.forge_throat.decisions[0].outcomes[0].results[0].payload.stageId, 'forge_back');
    // a weapon drawn: a hard roll. Fast enough: experience; too slow: hurt. Whoever watched is sent away with nothing, and Our Neighbors begins
    const draw = E.stages.forge_throat.decisions[1], drawn = draw.successOutcomes[0].results;
    assert.deepEqual([draw.type, draw.attribute, draw.threshold], ['skill_check', 'dexterity', 15]); assert.match(draw.text, /^\[DEX\]/);
    assert.ok(drawn.find((r) => r.type === 'AWARD_XP').payload.amount > 0); assert.equal(drawn.at(-1).payload.stageId, 'forge_drawn');
    assert.equal(draw.failureOutcomes[0].results[0].payload.stageId, 'forge_disarm');
    assert.deepEqual([...at('forge_back').goes, ...at('meet_2').goes, ...at('meet_3').goes], ['meet_2', 'meet_3', 'forge_leave']);
    // he backs off first, all the way, without a word; only then he speaks
    const off = E.stages.forge_drawn; assert.deepEqual([off.text, off.scene.auto, ...at('forge_drawn').goes], ['', true, 'forge_fair']); assert.ok(off.play.some((c) => c[1] === 'stranger' && c[2] === 'back' && c[3] === 'post'));
    assert.ok(E.stages.forge_fair.play.every((c) => c[2] === 'look')); assert.match(E.stages.forge_fair.text, /Still determined/);
    assert.deepEqual(at('forge_fair').goes, ['forge_leave']);
    assert.doesNotMatch(JSON.stringify(E.stages), /none to offer/, 'that line is gone');
    assert.deepEqual([...at('forge_disarm').goes, ...at('forge_mad').goes, ...at('forge_leave').goes], ['forge_mad', 'forge_leave', 'forge_neighbors'], 'not "Still determined"');
    const from = (start) => { const seen = new Set(), todo = [start]; while (todo.length) { const id = todo.pop(); if (seen.has(id)) continue; seen.add(id);
        for (const d of E.stages[id].decisions) for (const o of [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]) for (const r of o.results) if (r.type === 'ADVANCE_STAGE') todo.push(r.payload.stageId); } return seen; };
    const gives = (ids) => [...ids].filter((id) => /GIVE_ITEM/.test(JSON.stringify(E.stages[id].decisions)));
    assert.deepEqual(gives(from('forge_watch')), [], 'nothing for who watched, however it went on'); assert.ok(from('forge_watch').has('forge_neighbors'));
    assert.deepEqual(gives(from('forge_thanks')), ['meet_5']);
    freshQuests(); gameState.milestones = []; QuestModel.startQuest(gameState, 'shackled_stranger');
    quiet(() => EncounterLogic.resolveResults(results('forge_neighbors'), { context: {}, instanceId: 't' }, null));
    assert.ok(gameState.quests.active.shackled1 && gameState.quests.completed.includes('shackled_stranger')); assert.equal(E.initialStage(), 'waiting_shackled1');
});

test('a weapon drawn on him costs half the health you have left, never the last of it', () => {
    freshQuests(); resetWorldForNewGame(); gameState.milestones = [];
    const hero = { hp: 15, maxHp: 20, stamina: 5, maxStamina: 5, insight: 0, maxInsight: 0, traits: [] }, model = { context: {}, instanceId: 't' };
    gameState.party.members = [hero];
    const draw = () => quiet(() => EncounterLogic.resolveResults(results('forge_disarm'), model, null));
    draw(); assert.equal(hero.hp, 7);
    hero.hp = 1; draw(); assert.equal(hero.hp, 1, 'alive');
});

test('the two madmen are in his workshop only until he has been met, each with a tile of their own, and the room is furnished the same without them', () => {
    resetWorldForNewGame(); gameState.milestones = [];
    const room = (id) => { gameState.world.strangerHome = id; gameState.world.interiorBiome = 'PLAINS'; return quiet(() => InteriorFactory.create(77, 'ABANDONED_WORKSHOP', id)); };
    for (let i = 0; i < 60; i++) {
        freshQuests(); QuestModel.startQuest(gameState, 'shackled_stranger');
        const with2 = room(`${i}_${i * 3}`), mad = [...with2.furniture.items].filter(([, id]) => /^FORGE_MADMAN/.test(id));
        assert.equal(mad.length, 2, `room ${i}: both`);
        const door = with2.getEntrySpawnPoint(), spawn = { col: 0, row: with2.sceneRow };   // the front door, and where the scene in the back room begins
        assert.equal(with2.roomAt(door.col, door.row), 'shop'); assert.equal(with2.roomAt(spawn.col, spawn.row), 'workshop'); assert.equal(with2.roomAt(0, with2.room.maxR), null, 'the doorway is neither');
        for (const [k, id] of with2.furniture.items) if (/^FORGE_MADMAN|HOODED|ANVIL|FORGE$|ENCHANTERS/.test(id)) assert.equal(with2.roomAt(...k.split(',').map(Number)), 'workshop', `room ${i}: ${id} is in the back`);
        const bare = (g, room, from = -Infinity) => { let n = 0; for (let r = Math.max(from, room.minR + 1); r < room.maxR; r++) for (let c = room.minC + 1; c < room.maxC; c++) if (g.furniture.walk(c, r) && !g.furniture.solid.has(`${c},${r}`)) n++; return n; };
        assert.ok(bare(with2, with2.shop) >= 40 && bare(with2, with2.room, with2.questGiverPos[1]) >= 60, `room ${i}: floor for three parties of three, in the shop and in the workshop`);
        assert.ok(with2.sceneRow <= with2.room.maxR - 3, 'and it begins a few steps in, with floor behind the player');
        for (const [k] of mad) assert.ok(Number(k.split(',')[1]) > with2.questGiverPos[1], `room ${i}: he was there first; they came in after him, and stand between him and the door`);
        for (const [k] of mad) { const [c, r] = k.split(',').map(Number); assert.ok(Math.hypot(c - spawn.col, r - spawn.row) >= 1.4 && Math.max(Math.abs(c - spawn.col), Math.abs(r - spawn.row)) <= M.FORGE_MADMAN.interaction.triggerRadius); }
        freshQuests(); gameState.quests.completed = ['shackled_stranger'];
        const without = room(`${i}_${i * 3}`);
        assert.deepEqual([...without.furniture.items], [...with2.furniture.items].filter(([, id]) => !/^FORGE_MADMAN/.test(id)));
    }
});
