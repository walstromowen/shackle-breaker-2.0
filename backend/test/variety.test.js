// backend/test/variety.test.js: `npm test`. Encounter objects that differ from one to the next (EncounterController offerGroup, the Ruined
// Carriage's dead man), Dolos deciding how many come to an encounter's fight, the herbs and tonics, and the hawk's two abilities' own art.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { worldSync } from '../../shared/core/worldSync.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { EncounterFactory } from '../../shared/story/encounterFactory.js';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { Dolos } from '../../shared/story/dolos.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { TRAIT_DEFINITIONS } from '../../shared/abilities/traitDefinitions.js';
import { BattleAnimationDefinitions as B } from '../../shared/battle/animation/battleAnimationDefinition.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const visit = (col, row, stage = 'discovery') => {
    const c = Object.create(EncounterController.prototype);
    c._encounterId = 'ruined_carriage';
    c.model = EncounterFactory.create('ruined_carriage', { col, row, objectId: 'RUINED_CARRIAGE' });
    c.model.currentStageId = stage;
    c.mp = null;
    return c;
};
const offered = (c) => c._getValidDecisions().map(d => d.text + (d.offerGroup ? `|${d.offerGroup.variant}` : ''));
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

test('each carriage has its own dead man, or none: stuck ring, loose ring or nobody, kept for that carriage in every scene', () => {
    gameState.world.changes = {};
    gameState.world.isInterior = false;
    gameState.quests = { active: {}, completed: [] };
    gameState.party.members = [quiet(() => EntityFactory.create('HUMANOID', { level: 8 }))];
    worldSync.onLocalChange = null;
    const bodyChoices = (list) => list.filter(t => /dead man/.test(t));
    // weights stuck 45, loose 20, none 35: a roll of 0.3 is stuck, 0.55 loose, 0.9 nobody
    const stuck = withRandom(0.3, () => offered(visit(1, 1)));
    assert.deepEqual(bodyChoices(stuck), ['Search the dead man slumped against the front wheel.|stuck']);
    const loose = withRandom(0.55, () => offered(visit(2, 2)));
    assert.deepEqual(bodyChoices(loose), ['Search the dead man slumped against the front wheel.|loose']);
    const none = withRandom(0.9, () => offered(visit(3, 3)));
    assert.deepEqual(bodyChoices(none), [], 'no dead man at this carriage');
    // the same carriage later, whatever the dice say now, and in the scene after the herd is beaten too
    assert.deepEqual(bodyChoices(withRandom(0.99, () => offered(visit(1, 1)))), bodyChoices(stuck));
    const cleared = (col, row) => { const c = visit(col, row, 'cleared'); c._encounterId = 'ruined_carriage'; return offered(c).filter(t => /dead man/.test(t)); };
    assert.deepEqual(withRandom(0.99, () => cleared(3, 3)), [], 'still nobody after the fight');
    assert.deepEqual(withRandom(0.0, () => cleared(2, 2)), ['Search the dead man.|loose']);
    // the loose ring needs no roll; the stuck one does
    assert.ok(E.ruined_carriage.stages.body_loose.decisions.find(d => /Slip the ring/.test(d.text)).type !== 'skill_check');
    assert.equal(E.ruined_carriage.stages.body.decisions[0].type, 'skill_check');
    // the journal: only half the bodies carry one, the same for that carriage
    const j = (col, row, v) => withRandom(v, () => { const c = visit(col, row, 'body'); return offered(c).some(t => /journal/.test(t)); });
    assert.equal(j(1, 1, 0.2), true);
    assert.equal(j(1, 1, 0.99), true, 'kept');
    assert.equal(j(5, 5, 0.8), false);
    assert.ok(!/dead man|man in a good coat/.test(E.ruined_carriage.stages.discovery.text), 'the opening says nothing of a body that may not be there');
});

test('a ring that snapped a finger is never tried again at that carriage, not even after the herd is beaten; his journal is still in his coat', () => {
    gameState.world.changes = {};
    gameState.world.isInterior = false;
    gameState.quests = { active: {}, completed: [] };
    gameState.party.members = [quiet(() => EntityFactory.create('HUMANOID', { level: 8 }))];
    worldSync.onLocalChange = null;
    const work = E.ruined_carriage.stages.body.decisions[0];
    assert.equal(work.failureKeeps, 'ring_snapped', 'a failed roll is remembered by the carriage');
    // a stuck ring with a journal (0.3: stuck, and a journal)
    const at = (stage, id = 'ruined_carriage') => withRandom(0.3, () => { const c = visit(7, 7, stage); c._encounterId = id; return offered(c); });
    assert.ok(at('discovery').some(t => /slumped against the front wheel\.\|stuck/.test(t)));
    assert.ok(at('body').some(t => /Work the ring off/.test(t)));
    assert.ok(at('cleared', 'ruined_carriage_cleared').some(t => /Search the dead man\.\|stuck/.test(t)), 'after the herd: the ring, no roll');
    withRandom(0.3, () => visit(7, 7, 'body'))._keep('flag:ring_snapped', true);   // what a failed roll does (EncounterController failureKeeps)
    assert.ok(!at('body').some(t => /Work the ring off/.test(t)), 'not tried again');
    assert.ok(!at('discovery').some(t => /slumped against the front wheel/.test(t)), 'the dead man is not offered for his ring');
    assert.ok(at('discovery').some(t => /Search the dead man's coat/.test(t)), 'but his journal is still in his coat');
    assert.ok(!at('cleared', 'ruined_carriage_cleared').some(t => /Search the dead man\./.test(t)), 'and the ring is not handed over after the fight either');
    // a carriage whose ring never snapped has no coat-only choice
    assert.ok(!withRandom(0.3, () => offered(visit(8, 8))).some(t => /coat/.test(t)));
});

test('Dolos decides how many come to an encounter\'s fight; a set piece is left as written', () => {
    gameState.world.changes = { 'story:arc_knight_slain': true };   // he is awake
    gameState.world.time = 600;
    worldSync.ownsWorld = true;
    gameState.party.members = [quiet(() => EntityFactory.create('HUMANOID', { level: 10, levelEdge: false }))];
    const herd = ['SHACKLED_STEED', 'SHACKLED_STEED', 'SHACKLED_STEED'];
    Dolos._enter(gameState, 'gaze');
    assert.equal(Dolos.adjustEncounterGroup(herd, { rand: () => 0 }).length, 4, 'one more in his gaze');
    Dolos._enter(gameState, 'respite');
    assert.equal(Dolos.adjustEncounterGroup(herd, { rand: () => 0 }).length, 2, 'one fewer in his respite');
    assert.equal(Dolos.adjustEncounterGroup(['WOLF'], { rand: () => 0 }).length, 1, 'never fewer than one');
    Dolos._enter(gameState, 'gaze');
    assert.equal(Dolos.adjustEncounterGroup(herd, { rand: () => 0, fixed: true }).length, 3, 'a set piece is as written');
    assert.equal(Dolos.adjustEncounterGroup(['DARIUS_THE_GROVELER'], { rand: () => 0, isBoss: () => true }).length, 1, 'a boss fight too');
    assert.equal(herd.length, 3, 'the encounter\'s own list is not changed');
    const src = fs.readFileSync(new URL('../../frontend/src/screens/encounter/encounterLogic.js', import.meta.url), 'utf8');
    assert.ok(/Dolos\.adjustEncounterGroup\(enemyList/.test(src), 'encounters send their fights through him');
});

test('herbs restore a tenth of their resource, tonics half', () => {
    const power = (item) => A[I[item].useAbility].effects.find(e => e.type === 'recover');
    for (const [herb, tonic, res] of [['healing_herb', 'healing_tonic', 'hp'], ['invigorating_herb', 'invigorating_tonic', 'stamina'], ['illuminating_herb', 'illuminating_tonic', 'insight']]) {
        assert.deepEqual([power(herb).resource, power(herb).calculation, power(herb).power], [res, 'percent', 0.1], herb);
        assert.deepEqual([power(tonic).resource, power(tonic).calculation, power(tonic).power], [res, 'percent', 0.5], tonic);
    }
});

test('Talon Strike and Take Flight: the artist\'s talons and wings, and animations of their own', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    assert.deepEqual(A.talon_strike.icon, { col: 0, row: 13 });
    assert.deepEqual(A.take_flight.icon, { col: 1, row: 13 });
    assert.equal(A.talon_strike.animationId, 'talon_strike');
    assert.equal(A.take_flight.animationId, 'take_flight');
    assert.equal(TRAIT_DEFINITIONS.airborne.triggers.onBattleStart.animationId, 'take_flight', 'the hawk takes off at the start of a fight');
    for (const id of ['talon_strike', 'take_flight']) assert.ok(B[id], `${id} animation`);
    for (const key of ['talonStrikeAnimation', 'takeFlightAnimation', 'talonStrikeSfx', 'takeFlightSfx']) {
        const m = main.match(new RegExp(`${key}: '([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${key} is a real file`);
    }
});

test('Flying keeps a flier out of reach of melee, not of every physical attack; Take Flight and Arcane Blast spend the next turn', async () => {
    const { StatusEffectDefinitions: SD } = await import('../../shared/abilities/statusEffectDefinitions.js');
    const { CombatantModel } = await import('../../shared/battle/combatantModel.js');
    const { StatusEffectModel } = await import('../../shared/abilities/statusEffectModel.js');
    assert.deepEqual(SD.flying.immunities, { ranges: ['melee'] });
    const hawk = new CombatantModel(quiet(() => EntityFactory.create('HAWK', 5)));
    const archer = new CombatantModel(quiet(() => EntityFactory.create('HUMANOID', 5)));
    hawk.applyStatusEffect(new StatusEffectModel(SD.flying, 2, null));
    assert.equal(hawk.checkImmunity(A.claw, archer).isImmune, true, 'a claw cannot reach it');
    assert.equal(hawk.checkImmunity(A.claw, archer).reason, 'range');
    const arrow = Object.values(A).find(a => a.range === 'ranged' && (a.tags || []).includes('physical'));
    assert.equal(hawk.checkImmunity(arrow, archer).isImmune, false, `${arrow.id} still can`);
    const otherFlier = new CombatantModel(quiet(() => EntityFactory.create('HAWK', 5)));
    otherFlier.applyStatusEffect(new StatusEffectModel(SD.flying, 2, null));
    assert.equal(hawk.checkImmunity(A.claw, otherFlier).isImmune, false, 'another flier can');
    assert.ok(A.arcane_blast.selfStatusEffects.some(s => s.id === 'recharging' && s.duration === 1), 'arcane blast recharges');
    assert.ok(!(A.take_flight.selfStatusEffects || []).some(s => s.id === 'recharging'), 'taking flight does not (it costs no turn)');
    assert.deepEqual(SD.recharging.icon, { col: 6, row: 1 }, 'recharging wears the artist\'s hourglass');
    assert.ok(!SD.recharging.cancels || !SD.recharging.cancels.includes('flying'), 'but does not pull the flier down');
});

test('indoors, a fight plays the plains\' battle music', async () => {
    const { BIOME_DEFINITIONS } = await import('../../shared/world/biomeDefinitions.js');
    assert.equal(BIOME_DEFINITIONS.HOUSE_INTERIOR.music.battle, BIOME_DEFINITIONS.PLAINS.music.battle);
});

test('ambushes are 1 to 3 (normal): a bigger party meets bigger groups, Dolos tilts them, and an outnumbered group is better readied, at the party\'s level', async () => {
    const { ambushSize, AMBUSH_TILT, OUTNUMBERED, SpawnTableFactory } = await import('../../shared/battle/spawnTableFactory.js');
    const tally = (fighters, phase) => { const h = { 1: 0, 2: 0, 3: 0 }; let i = 0; for (; i < 3000; i++) h[ambushSize('normal', fighters, phase, () => (i * 0.6180339) % 1)]++; return h; };
    for (const f of [1, 2, 3]) for (const ph of Object.keys(AMBUSH_TILT)) {
        const h = tally(f, ph);
        assert.equal(h[1] + h[2] + h[3], 3000, 'never fewer than 1 or more than 3');
        assert.ok(h[1] > 0 && h[3] > 0, `${f} fighters, ${ph}: lone enemies and threes both happen`);
    }
    assert.ok(tally(3, 'calm')[3] < 1500, 'a full party no longer meets three nearly every time');
    assert.ok(tally(3, 'gaze')[3] > tally(3, 'calm')[3] && tally(3, 'respite')[3] < tally(3, 'calm')[3], 'Dolos tilts it');
    gameState.world.changes = {};
    const r = Math.random; Math.random = () => 0.01;   // the smallest group
    try {
        const m = SpawnTableFactory.generateBattle('plains_battles_day', 'normal', { fighters: 3, ambush: true });
        assert.equal(m.enemies.length, 1);
        assert.equal(OUTNUMBERED.levels, 0);
        assert.ok(!(m.enemies[0].levelOffset > 0), 'a lone enemy against three is at the party\'s level (not above it)');
        assert.equal(m.enemies[0].outnumbered, 2, 'and is marked to be readied');
        assert.ok(!(m.enemies[0].baseStats && m.enemies[0].baseStats.maxHpMultiplier), 'no inflated health');
    } finally { Math.random = r; }
    // readied (as SceneManager does) once he is awake, whatever his phase: in act III the trait against the party's damage, Tough alone against
    // three, armour (asleep, in act I, he leaves it as it is)
    const { ActSystem } = await import('../../shared/story/actSystem.js');
    const asleep = quiet(() => EntityFactory.create('LEGIONARY', 12));
    gameState.world.changes = {};
    assert.equal(Dolos.counter(asleep, { outnumbered: 2, rand: () => 0.99, makeItem: null }).countered, false, 'asleep: nothing, even outnumbered');
    const milestones = gameState.milestones;
    gameState.milestones = [];
    gameState.world.changes = { 'story:arc_knight_slain': true };
    quiet(() => { for (const m of ['darius_slain', 'kraken_slain']) ActSystem.grantMilestone(m); });
    Dolos._enter(gameState, 'respite');
    const sword = (await import('../../shared/items/itemFactory.js')).ItemFactory.createItem('shortsword'); sword.level = 3;
    gameState.party.members = [quiet(() => EntityFactory.create('HUMANOID', { level: 10, levelEdge: false, equipment: { mainHand: sword } }))];
    const foe = quiet(() => EntityFactory.create('LEGIONARY', 12));
    const done = Dolos.counter(foe, { outnumbered: 2, rand: () => 0.99, makeItem: null });
    assert.ok(done.countered, 'even in his respite, even on a high roll');
    assert.ok((foe.state || foe).traits.includes('ironhide') && (foe.state || foe).traits.includes('tough'));
    gameState.milestones = milestones;
    gameState.world.changes = {};
});

test('every village keeps about three madmen in its streets, a disturbing sight each', async () => {
    const { STRUCTURES } = await import('../../shared/world/structures.js');
    const { WorldManager } = await import('../../shared/world/worldManager.js');
    assert.equal(STRUCTURES.ABANDONED_VILLAGE.madmen?.id, 'MADMAN_NPC'); assert.equal(STRUCTURES.ABANDONED_VILLAGE.madmen.max, 3);
    assert.ok(STRUCTURES.ABANDONED_VILLAGE_SNOWY.madmen.pool.every((id) => /^FROZEN_FOLK_/.test(id)), 'in Panzeria they stand frozen at their work (frozentowns.test.js)');
    const counts = [];
    quiet(() => {
        for (const seed of [16, 3]) {
            gameState.seed = seed; gameState.world.isInterior = false; gameState.world.changes = {}; gameState.world.terrainOverrides = {}; gameState.world.villageStairs = []; gameState.world.levelPaths = {};
            const wm = new WorldManager(); let plans = 0, prev = 0;
            const pave = wm._paveRoads.bind(wm); wm._paveRoads = (plan) => { pave(plan); plans++; };
            const madmen = () => Object.values(gameState.world.changes).filter(v => v === 'MADMAN_NPC').length;
            for (let cy = -8; cy <= 8; cy++) for (let cx = -8; cx <= 8; cx++) {
                const n0 = plans; wm._ensureStructuresSpawned(cx, cy);
                if (plans > n0) { const now = madmen(); counts.push(now - prev); prev = now; }
            }
        }
    });
    assert.ok(counts.length > 0, 'some villages were planned');
    for (const n of counts) assert.ok(n >= 2 && n <= 3, `about three madmen a village (got ${counts})`);
});

test('an encounter\'s unavoidable harm lands as its stage appears (the chest explodes), not when the button is pressed, and only once', async () => {
    const { EncounterLogic } = await import('../../frontend/src/screens/encounter/encounterLogic.js');
    gameState.party.members = [quiet(() => EntityFactory.create('HUMANOID', { level: 8 }))];
    const hero = gameState.party.members[0];
    const statuses = () => JSON.stringify(hero.statusEffects || hero.state?.statusEffects || []);
    const hp0 = hero.hp;
    const c = new EncounterController({ heldKeys: new Set(), isMouseDown: false, mouse: { x: 0, y: 0 } }, {}, {});
    c.worldManager = { modifyWorld() {}, _placeObject() {}, _unplaceObject() {}, objects: new Map() };
    c.model = EncounterFactory.create('treasure_chest', { col: 1, row: 1 }, 'chest_explosion');
    c.textTimer = 0;
    quiet(() => c._playStageCues());
    assert.equal(hero.hp, hp0, 'nothing before the stage\'s moment');
    c.textTimer = 99;
    quiet(() => c._playStageCues());
    const hp1 = hero.hp;
    assert.ok(hp1 < hp0, 'the blast burns as the stage appears');
    assert.match(statuses(), /burn/, 'and the burn is on at once');
    c.pendingDecision = c.model.getCurrentStage().decisions[0];
    quiet(() => c.executeLogic());
    assert.equal(hero.hp, hp1, 'Brace for impact! does not burn again');
    assert.ok(c.pendingLogicResponse.response.gains.finish().members[0].extra.some(g => /burn/i.test(g.text)), 'what it did is still told after the button');
    assert.ok(c.pendingLogicResponse.response.shouldEndEncounter);
    // a stage with real choices waits for the choice
    assert.deepEqual(EncounterLogic.entryResults(E.treasure_chest.stages[E.treasure_chest.initialStage] || {}), []);
});
