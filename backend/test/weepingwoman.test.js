// "Someone Weeping" (story/encounters/weepingWoman.js): the madwoman near where a new game begins. No quest leads to her: she is on the map in sight of there, with room all round
// her; nothing gives her away but a roll won; whoever gives her a hand is stabbed; and she is dead once, for good.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { questTargets } from '../../shared/world/questMarkers.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { BattleRewardSystem } from '../../shared/battle/battleRewardSystem.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const fresh = (seed) => { gameState.seed = seed; resetWorldForNewGame(); gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] }; };
const S = E.weeping_woman.stages, W = E.weeping_woman_won.stages;
const all = (d) => ['outcomes', 'successOutcomes', 'failureOutcomes'].flatMap((k) => (d[k] || []).flatMap((o) => o.results));
const to = (results) => results.filter((r) => r.type === 'ADVANCE_STAGE').map((r) => r.payload.stageId);
const battle = (stage) => all(S[stage].decisions[0]).find((r) => r.type === 'START_BATTLE').payload;

test('a new game: she is in sight of where it begins, with no quest and no marker, reachable, free all round, and always the same one', () => {
    for (const seed of [1, 7, 1000, 4242, 20260]) {
        fresh(seed);
        const wm = new WorldManager(), p = quiet(() => wm.findSpawnPoint());
        gameState.player = { ...(gameState.player || {}), ...p };
        assert.equal(quiet(() => wm.noticeWeepingWoman()), null, 'only at the start of the story');
        quiet(() => QuestModel.startQuest(gameState, 'shackled_stranger'));
        const at = quiet(() => wm.noticeWeepingWoman());
        assert.ok(at, `seed ${seed}`);
        const far = Math.hypot(at[0] - p.col, at[1] - p.row);
        assert.ok(far >= 5 && far <= 10, `seed ${seed}: ${far.toFixed(1)} tiles away`);
        assert.ok(Math.abs(at[0] - p.col) <= 10 && Math.abs(at[1] - p.row) <= 5, `seed ${seed}: on the screen from there`);
        const she = wm.getObjectAt(...at);
        assert.equal(she.id, 'WEEPING_WOMAN_NPC');
        for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
            if (r || c) assert.ok(wm.isTileFree(at[0] + c, at[1] + r), `seed ${seed}: she can be walked about`);
            else assert.ok(!wm.isTileFree(...at), 'and not through');
        }
        assert.equal(wm.getBiomeAt(...at).id, 'PLAINS');
        gameState.player.col += 5;
        assert.equal(wm.noticeWeepingWoman(), null, 'picked once'); assert.equal(gameState.world.weepingWoman, at.join());
        assert.ok(!quiet(() => questTargets(wm)).some((t) => t.col === at[0] && t.row === at[1]), 'nothing marks her');
    }
});

test('she waits to be spoken to, and nothing about her says what she is', () => {
    const o = M.WEEPING_WOMAN_NPC;
    assert.ok(o.isSolid && o.interaction.id === 'weeping_woman'); assert.ok(!o.interaction.triggerRadius && !o.interaction.sight);
    const told = [E.weeping_woman.title, S.weeping.text, S.nothing_seen.text, S.only_weeping.text, S.pleads.text, S.a_name.text].join(' ');
    assert.ok(!/mad|trap|knife|teeth|kill|curse|shackle/i.test(told), told);
    // she is alone: no child, no bundle, no blanket, anywhere in it
    assert.ok(!/baby|child|infant|bundle|blanket|cradl/i.test(JSON.stringify([E.weeping_woman, E.weeping_woman_won])));
});

test('an intelligence roll and an attunement roll see through her; failed, they say only that she weeps; each is tried once', () => {
    const roll = (stage, attribute) => S[stage].decisions.find((d) => d.attribute === attribute);
    const look = roll('weeping', 'intelligence'), listen = roll('weeping', 'attunement'), name = roll('pleads', 'intelligence');
    assert.deepEqual([look, listen, name].map((d) => [to(d.successOutcomes[0].results)[0], to(d.failureOutcomes[0].results)[0]]), [['tracks', 'nothing_seen'], ['hears', 'only_weeping'], ['no_name', 'a_name']]);
    for (const d of [look, listen, name]) for (const side of ['successOutcomes', 'failureOutcomes'])
        assert.ok(d[side][0].results.some((r) => r.type === 'GRANT_MILESTONE' && d.conditions.some((c) => c.type === 'lacks_milestone' && c.id === r.payload.id)));
    // whoever failed one still has the other, and can still walk away: up to the bundle, nobody has to fight her
    assert.ok(roll('nothing_seen', 'attunement') && roll('only_weeping', 'intelligence'));
    for (const id of ['weeping', 'tracks', 'nothing_seen', 'hears', 'only_weeping', 'pleads', 'no_name', 'a_name']) assert.ok(S[id].decisions.some((d) => to(all(d)).includes('back')), id);
    // a failed name leaves only her word for it
    assert.ok(!S.a_name.decisions.some((d) => !d.conditions && to(all(d)).includes('stops')));
});

test('walking away from her resets nothing: what was tried stays tried, and what it told stays known', () => {
    const open = (stage) => S[stage].decisions.filter((d) => d.type !== 'switch_character' && EncounterLogic.checkConditions(d, {})).map((d) => `${d.text} > ${to(all(d))[0]}`);
    const take = (d, side) => quiet(() => EncounterLogic.resolveResults(d[side][0].results.filter((r) => r.type === 'GRANT_MILESTONE'), { context: {}, instanceId: 't' }, null));
    const roll = (stage, attribute) => S[stage].decisions.find((d) => d.attribute === attribute);
    const GO = 'Go to her. > pleads', LEAVE = 'Walk on. > back';
    fresh(7); assert.deepEqual(open('weeping').length, 4);
    // both failed, left, come back to (a new encounter: nothing of the old one's context): neither can be tried again
    take(roll('weeping', 'intelligence'), 'failureOutcomes'); take(roll('weeping', 'attunement'), 'failureOutcomes'); take(roll('pleads', 'intelligence'), 'failureOutcomes');
    assert.deepEqual(open('weeping'), [GO, LEAVE]); assert.ok(!open('pleads').some((d) => d.startsWith('[INT]')));
    // her tracks seen: known for good; her own voice heard too, that counts for more, and there is one way to draw on her, not two
    fresh(7); take(roll('weeping', 'intelligence'), 'successOutcomes');
    assert.deepEqual(open('weeping').slice(0, 2), [GO, 'Draw your weapon. > stops']); assert.equal(open('weeping').length, 4);
    take(roll('weeping', 'attunement'), 'successOutcomes');
    assert.deepEqual(open('weeping'), [GO, 'Draw your weapon. > held', LEAVE]);
});

test('fooled, the knife is in before the fight; found out, it is she who comes into it hurt, and most of all when she holds herself back', () => {
    const cut = all(S.knife.decisions[0]).find((r) => r.type === 'MODIFY_VITALS').payload;
    gameState.party = { ...(gameState.party || {}), members: [{ name: 'A', hp: 3, maxHp: 20, stamina: 5, maxStamina: 5, insight: 0, maxInsight: 0 }] };
    quiet(() => EncounterLogic.resolveResults([{ type: 'MODIFY_VITALS', payload: cut }], { context: {}, instanceId: 't' }, null));
    assert.ok(gameState.party.members[0].hp >= 1, 'it never kills');
    assert.deepEqual(['knife', 'again', 'struck', 'held'].map((s) => battle(s).enemies[0].startingHpPercent || 1), [1, 1, 0.7, 0.5]);
    for (const s of ['knife', 'again', 'struck', 'held']) {
        const b = battle(s); assert.ok(b.fixed && b.bgm && b.enemies.length === 1 && b.enemies[0].id === 'MAD_WOMAN'); assert.equal(b.afterVictory.encounterId, 'weeping_woman_won');
        assert.ok(all(S[s].decisions[0]).some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === 'weeping_woman_turned'));
        if (s !== 'knife') assert.ok(!all(S[s].decisions[0]).some((r) => r.type === 'MODIFY_VITALS'));
    }
    // run from and come back to, she weeps again; but there is no more talking to her
    fresh(7); gameState.milestones = ['weeping_woman_turned', 'weeping_woman_seen', 'weeping_woman_heard'];
    assert.deepEqual(S.weeping.decisions.filter((d) => EncounterLogic.checkConditions(d, {}) && d.type !== 'switch_character').map((d) => d.text), ['Draw your weapon.', 'Walk on.']);
});

test('beaten, she is dead for good, and that is all: nothing on her, nothing to take, and nothing more comes of it', () => {
    assert.deepEqual(Object.keys(W), ['still']); assert.deepEqual([W.still.text, W.still.scene.auto, W.still.decisions.length], ['', true, 1]);
    assert.deepEqual(all(W.still.decisions[0]), [{ type: 'GRANT_MILESTONE', payload: { id: 'weeping_woman_done' } }, { type: 'END_ENCOUNTER', payload: null }]);
    fresh(7); gameState.party = { ...(gameState.party || {}), members: [], inventory: [], currency: 0 };
    const wm = new WorldManager(); gameState.player = { ...(gameState.player || {}), ...quiet(() => wm.findSpawnPoint()) };
    quiet(() => QuestModel.startQuest(gameState, 'shackled_stranger'));
    const at = quiet(() => wm.noticeWeepingWoman()), quests = JSON.stringify(gameState.quests);
    quiet(() => EncounterLogic.resolveResults(all(W.still.decisions[0]), { context: {}, instanceId: 't' }, null));
    wm.refreshStoryObjects();
    const she = wm.getObjectAt(...at); assert.ok(!she || she.id === 'WEEPING_WOMAN_DEAD'); assert.ok(wm.isTileFree(...at), 'she can be stepped over');
    assert.equal(JSON.stringify(gameState.quests), quests);
    // the fight itself leaves no coins and no things, only what it taught
    for (const s of ['knife', 'again', 'struck', 'held']) for (let i = 0; i < 20; i++) {
        const { id, ...more } = battle(s).enemies[0], foe = new CombatantModel(quiet(() => EntityFactory.create(id, more)), 'enemy', 0);
        const { summary } = quiet(() => BattleRewardSystem.processVictory([], [foe]));
        assert.deepEqual([summary.currency, summary.items], [0, []], s); assert.ok(summary.xp > 0); assert.deepEqual([gameState.party.currency, gameState.party.inventory], [0, []]);
    }
});

test('her hand taken, the music of the fight begins; and nobody says that she is on her knees', () => {
    assert.equal(S.takes.bgm, 'plainsBattleBgm'); assert.ok(S.pleads.decisions.some((d) => d.text === 'Give her your hand.' && to(all(d))[0] === 'takes'));
    for (const id of ['weeping', 'pleads', 'no_name', 'a_name', 'hears']) assert.ok(!S[id].bgm, id);
    assert.ok(!/knee/i.test(JSON.stringify([E.weeping_woman.stages, E.weeping_woman_won.stages])));
});

test('there is no quest for her, and a save that had it loses it, and nothing else', () => {
    assert.ok(!Q.weeping_woman);
    fresh(7); gameState.quests = { active: { weeping_woman: { progress: {} }, shackled_stranger: { progress: {} } }, completed: ['weeping_woman'], trackedIds: ['weeping_woman', 'shackled_stranger'] };
    quiet(() => retireQuests(gameState));
    assert.deepEqual([Object.keys(gameState.quests.active), gameState.quests.completed, gameState.quests.trackedIds], [['shackled_stranger'], [], ['shackled_stranger']]);
});
