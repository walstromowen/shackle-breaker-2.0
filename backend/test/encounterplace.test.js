import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { segmentsOf, speakerOf } from '../../shared/story/voiceLines.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');

test('an encounter has the painting of its place behind it: its own cell, else where the party stands, at this hour', () => {
    const asked = [];
    const wm = { getBiomeAt: (c, r) => { asked.push([c, r]); return { getBattleBackground: (h) => `bg@${h}` }; } };
    gameState.player.col = 3; gameState.player.row = 4;
    const was = gameState.world.time; gameState.world.time = 20 * 60;
    assert.equal(EncounterLogic.placeBackground(wm, { col: 8, row: 9 }), 'bg@20');
    assert.equal(EncounterLogic.placeBackground(wm, {}), 'bg@20');
    gameState.world.time = was;
    assert.deepEqual(asked, [[8, 9], [3, 4]]);
    assert.equal(EncounterLogic.placeBackground(null), null);
    assert.equal(EncounterLogic.placeBackground({ getBiomeAt: () => null }), null);
});

test('every biome has a painting for every hour, and every stage that names its own names a real one', () => {
    for (const [id, b] of Object.entries(BIOME_DEFINITIONS))
        for (const t of ['day', 'dusk', 'night']) assert.match(main, new RegExp(`\\b${b.battleBackgrounds?.[t]}:`), `${id} by ${t}`);
    for (const d of Object.values(encounterDefinitions)) {
        if (d.background) assert.match(main, new RegExp(`\\b${d.background}:`));
        for (const s of Object.values(d.stages || {})) if (s && s.background) assert.match(main, new RegExp(`\\b${s.background}:`));
    }
});

test('every place is painted at 1920 x 1080, two screen pixels to each of its own (as the fighters are drawn), from a small palette', () => {
    const keys = new Set(['poachersNightmareBg']);
    for (const b of Object.values(BIOME_DEFINITIONS)) for (const k of Object.values(b.battleBackgrounds || {})) keys.add(k);
    assert.ok(keys.size >= 20);
    for (const k of keys) {
        const path = main.match(new RegExp(`\\b${k}: '\\./([^']+)'`))[1];
        const png = fs.readFileSync(new URL(`../../frontend/src/${path}`, import.meta.url));
        assert.equal(png.toString('latin1', 1, 4), 'PNG', k);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1920, 1080, 3], `${k}: size, and palette colour`);
    }
});

test('a picture that runs out of its cell fades on the cut side only; one cut out all round is left alone', async () => {
    const { cutSides, fadeAt } = await import('../../frontend/src/ui/softEdges.js');
    const n = 128, disc = (x, y) => (Math.hypot(x - 64, y - 64) < 50 ? 255 : 0), hands = (x, y) => (y < 90 && x > 20 && x < 108 ? 255 : 0);
    assert.deepEqual(cutSides(disc, n), { top: false, right: false, bottom: false, left: false, scene: false });
    const s = cutSides(hands, n);
    assert.deepEqual(s, { top: true, right: false, bottom: false, left: false, scene: false });
    assert.equal(fadeAt(s, 64, 0, n), 0);
    assert.ok(fadeAt(s, 64, 5, n) > 0 && fadeAt(s, 64, 5, n) < 1);
    assert.equal(fadeAt(s, 0, 60, n), 1);
    // a whole scene: an oval, whole in the middle and gone at the corners and the middle of each side
    const scene = cutSides(() => 255, n);
    assert.equal(fadeAt(scene, 64, 64, n), 1);
    for (const [x, y] of [[0, 0], [127, 0], [0, 127], [127, 127], [64, 0], [0, 64]]) assert.ok(fadeAt(scene, x, y, n) < 0.02);
    // a foot or a sword's tip at the edge is no cut
    assert.equal(cutSides((x, y) => (y > 120 && x > 40 && x < 60 ? 255 : 0), n).bottom, false);
});

test('the Sand Castle, the Panzerian halls, the catacombs, the ice caves, a ruined castle\'s rooms, the desert caves and the tents each have a painting of their own, at every hour', () => {
    for (const [id, key] of [['SAND_CASTLE_INTERIOR', 'sandCastleBattleBg'], ['PANZERIAN_HALLS_INTERIOR', 'panzerianHallsBattleBg'], ['CATACOMBS_INTERIOR', 'catacombsBattleBg'],
        ['ICE_CAVE_INTERIOR', 'iceCaveBattleBg'], ['CASTLE_INTERIOR', 'castleInteriorBattleBg'], ['MANSION_INTERIOR', 'mansionBattleBg'], ['DESERT_CAVE_INTERIOR', 'desertCaveBattleBg'],
        ['FOREST_CAVE_INTERIOR', 'forestCaveBattleBg'], ['TENT_INTERIOR', 'tentInteriorBattleBg'], ['TENT_INTERIOR_SNOW', 'tentInteriorSnowBattleBg']]) {
        assert.deepEqual([...new Set(Object.values(BIOME_DEFINITIONS[id].battleBackgrounds))], [key]);
    }
});

test('the prologue: the prisoners tell it, the narrator only what the player looks at, and what is watched goes on by itself', async () => {
    const { BEATS } = await import('../../frontend/src/screens/encounter/convoyScene.js');
    const { stages, initialStage } = encounterDefinitions.prologue, LOOKS = ['the_guard', 'the_irons', 'the_irons_2'];
    const next = (d) => d.outcomes[0].results.find(r => r.payload?.stageId)?.payload.stageId;
    for (const [id, s] of Object.entries(stages)) {
        assert.ok(BEATS.includes(s.scene.beat) && s.scene.shows, `${id} shows something`);
        const said = segmentsOf('prologue', id, s.text).filter(x => x.text).map(x => x.speaker), who = /addict/.test(id) ? 'MAGIC_ADDICT' : 'MADMAN';
        const face = { MAGIC_ADDICT: s.left, MADMAN: s.image }[who];
        if (LOOKS.includes(id)) assert.ok(said.length && said.every(x => x === 'NARRATOR') && !s.image && !s.left, `${id}: the narrator`);
        else if (s.text) assert.ok(speakerOf('prologue', id) === who && said.every(x => x === 'MADMAN') && face.sheet === (who === 'MADMAN' ? 'madmanPortrait' : 'magicAddictPortrait'), `${id}: who speaks is seen, and all of them have the madmen's voice`);
        else assert.ok(!s.image && !s.left && (s.scene.auto || id === 'walking'), `${id}: nobody speaks`);
        if (s.scene.auto) assert.ok(s.decisions.length === 1 && s.scene.hold > 0, `${id} goes on by itself, once seen`);
        if (s.scene.at) assert.ok(s.scene.sfx && s.scene.hold > s.scene.at, `${id}: the choices wait until it has happened`);
        for (const key of [s.scene.sfx, s.ambience, s.bed]) if (key && key !== 'none') assert.match(main, new RegExp(`\\b${key}: '`), key);
    }
    // every screen is reached; the madman dies before the player has a choice, and only walking on breaks the chain, once, for good: it ends in the dark
    const seen = [], walk = (id) => { if (seen.includes(id)) return; assert.ok(stages[id], id); seen.push(id); stages[id].decisions.forEach(d => next(d) && walk(next(d))); };
    walk(initialStage);
    assert.deepEqual([...seen].sort(), Object.keys(stages).sort());
    assert.ok(seen.indexOf('the_fall') < seen.indexOf('walking'));
    assert.deepEqual(Object.keys(stages).filter(id => stages[id].decisions.some(d => next(d) === 'the_chain')), ['walking']);
    for (const id of seen.slice(seen.indexOf('the_chain'))) assert.ok(stages[id].decisions.every(d => next(d) !== 'walking'), id);
    // what the player looks at is a choice once: after it, it is gone; walking on is always there
    const open = (context) => stages.walking.decisions.filter(d => EncounterLogic.checkConditions(d, context)).map(next), context = {};
    assert.deepEqual(open(context), ['listen_behind', 'the_guard', 'the_irons', 'the_chain']);
    for (const d of stages.walking.decisions.slice(0, 3)) {
        context[d.outcomes[0].results.find(r => r.type === 'SET_CONTEXT_FLAG').payload.flagId] = true;
        assert.ok(!open(context).includes(next(d)), next(d));
    }
    assert.deepEqual(open(context), ['the_chain']);
    assert.equal(stages.blackout.decisions[0].outcomes[0].results[0].type, 'END_ENCOUNTER');
});

test('a screen that is watched has a clock of its own: its sound comes when it happens, and its choices wait for it', () => {
    const c = Object.create(EncounterController.prototype), heard = [], on = (e) => heard.push(e.id);
    const stage = { scene: { beat: 'fall', at: 1, sfx: 'bodyDrop', hold: 2 }, text: '', decisions: [] }, other = { text: '', scene: { beat: 'drag' }, decisions: [] };
    c.model = { instanceId: 'x', currentStageId: 'a', getCurrentStage() { return this.currentStageId === 'a' ? stage : other; } };
    Object.assign(c, { actionPhase: 'none', _sceneKey: null, sceneTime: 0, textTimer: 9 });
    events.on('PLAY_SFX', on);
    assert.equal(c._runScene(0.9), true); assert.deepEqual(heard, []);
    assert.equal(c._runScene(0.2), true); assert.deepEqual(heard, ['bodyDrop']); assert.equal(c._isSkippable(), false);
    assert.equal(c._runScene(1), false); assert.deepEqual(heard, ['bodyDrop'], 'once');
    c.model.currentStageId = 'b'; c._runScene(0.1);
    assert.ok(c.textTimer < 9 && c.sceneTime < 0.2, 'the next screen starts over, though neither has a word');
    // one that is only watched takes its one choice itself, once
    const went = [], only = { text: 'Continue.' };
    Object.assign(other.scene, { auto: true, hold: 1 });
    Object.assign(c, { pendingDecision: null, _getValidDecisions: () => [only], beginActionSequence: (d) => went.push(d) });
    c._runScene(0.5); assert.deepEqual(went, []);
    c._runScene(0.6); c._runScene(0.6); assert.deepEqual(went, [only]);
});

test('the Blighted March has its own paintings, and the prologue is played in it by night, on a map of its own', async () => {
    const { EncounterModel } = await import('../../shared/story/encounterModel.js');
    const march = BIOME_DEFINITIONS.CAPITAL_BLIGHT.battleBackgrounds;
    assert.notEqual(march.day, BIOME_DEFINITIONS.PLAINS.battleBackgrounds.day);
    assert.equal(new Set(Object.values(march)).size, 3);
    const prologue = encounterDefinitions.prologue;
    assert.equal(new EncounterModel(prologue).background, march.night);
    const { PrologueMarch, ROWS } = await import('../../frontend/src/screens/encounter/prologueMarch.js'), land = new PrologueMarch(), other = new PrologueMarch();
    // its own piece of the March: always the same, over and over, with the March's own things on it and nothing in the convoy's way
    const { mapObjects } = BIOME_DEFINITIONS.CAPITAL_BLIGHT, wild = JSON.stringify(mapObjects), at = (w, c, r) => [w.getTileAt(c, r), w.getObject(c, r) && w.getObject(c, r).type];
    for (let r = 0; r < ROWS; r++) for (let c = -14; c <= 14; c++) {
        assert.deepEqual(at(land, c, r), at(other, c, r));
        assert.deepEqual(at(land, c, r), at(land, c, r - ROWS));
        const o = land.getObject(c, r); if (Math.abs(c + 0.5) < 4) assert.ok(!o, `${c},${r} is clear`);
        if (o) assert.ok(wild.includes(o.type) || /^(TOMBSTONE|AFTERMATH_REMAINS|FALLEN_SOLDIER_\d+)$/.test(o.type), o.type);
    }
    assert.equal(land.getBiomeAt(0, 0).id, 'CAPITAL_BLIGHT');
    assert.equal(new EncounterModel(encounterDefinitions.treasure_chest).background, null);
});

test('what is acted out on the map can be hurried: on a screen that goes on by itself a first press ends the talking, the next one the acting, and what comes of it comes at once', async () => {
    const { Staging } = await import('../../shared/story/staging/staging.js');
    const { textEndTimer } = await import('../../frontend/src/ui/narration.js');
    const { stages, cast } = encounterDefinitions.madman_spots_you, stage = stages.spotted, went = [];
    const staging = new Staging({ cast, world: { canMove: () => true }, hero: { col: 0, row: 0, dir: 'RIGHT' }, met: { col: 4, row: 0, w: 1, sprite: 'madmanSprite', facing: 'LEFT' } });
    const c = Object.create(EncounterController.prototype);
    c.model = { id: 'madman_spots_you', instanceId: 'x', currentStageId: 'spotted', getCurrentStage: () => stage };
    Object.assign(c, { actionPhase: 'none', _sceneKey: null, sceneTime: 0, textTimer: 0, hasDoneIntro: false, map: { staging, stageKey: 'x:spotted' }, _currentText: () => stage.text, _decisionCount: () => 1, _hushVoice() {}, _getValidDecisions: () => stage.decisions, beginActionSequence: (d) => went.push(d) });
    staging.open('spotted', stage); c._runScene(0.1); staging.update(0.1, false);
    assert.equal(c._sceneHolds(), true); assert.equal(c._isSkippable(), true);
    c._skipAhead();
    assert.equal(c.textTimer, textEndTimer(stage.text), 'every word is there');
    c._runScene(0.1); staging.update(0.1, true); staging.update(0.1, true);
    assert.deepEqual(went, []); assert.ok(staging.get('man').path.length, 'he comes at you');
    assert.equal(c._isSkippable(), true); c._skipAhead();
    c._runScene(0.02); assert.deepEqual(went, [stage.decisions[0]], 'and the fight is on');
    // a night by the fire cut short: it is slept through all the same
    const rest = encounterDefinitions.bonfire.stages, [id, slept] = Object.entries(rest).find(([, s]) => EncounterLogic.entryResults(s).some((r) => r.payload && r.payload.at));
    const night = new Staging({ cast: encounterDefinitions.bonfire.cast, world: { canMove: () => true }, hero: { col: 0, row: 0, dir: 'RIGHT' } }), applied = [];
    Object.assign(c, { model: { id: 'bonfire', instanceId: 'y', currentStageId: id, getCurrentStage: () => slept }, map: { staging: night, stageKey: `y:${id}` }, _currentText: () => slept.text || '', _entry: { key: `y:${id}`, at: 2.4 }, _applyEntry: () => applied.push(id) });
    night.open(id, slept); c._runScene(0.1); night.update(0.1, true); c._endScene(); c._runScene(0.02);
    assert.ok(applied.length && night.dark === 0 && !c._sceneHolds());
});

test('a choice made while its people are still at it: what they were about to do is done, and what comes of the scene has come', () => {
    const c = Object.create(EncounterController.prototype), done = [], stage = { text: 'He comes at you.', scene: { hold: 5 }, decisions: [] };
    c.model = { instanceId: 'x', currentStageId: 'a', getCurrentStage: () => stage };
    Object.assign(c, { actionPhase: 'none', _sceneKey: 'x:a', sceneTime: 1, textTimer: 4, map: { staging: { finish: () => done.push('finish') } }, _entry: { key: 'x:a', at: 3 },
        _applyEntry: () => done.push('entry'), _hushVoice() {}, executeLogic() {}, applySceneChanges: () => done.push('on') });
    c.beginActionSequence({ text: 'Run.' });
    assert.deepEqual(done, ['finish', 'entry', 'on']);
});

test('the glass of an encounter is one height all through it, what was earned lies on it, and how the hero is stays up', () => {
    const src = fs.readFileSync(new URL('../../frontend/src/screens/encounter/encounterRenderer.js', import.meta.url), 'utf8');
    assert.match(src, /ease1\(this\._bandShare \|\| 0, scene\.map \|\| text \? 1 :/);
    assert.match(src, /drawRewardsPanel\(ui, this\.loader, gains, GAINS,/);
    assert.ok(!/lift|REWARDS_BAR_H/.test(src));
    const roll = src.indexOf('this.drawRoll(ctx'), plate = src.indexOf('this.drawHeroPlate(ctx');
    assert.ok(roll > 0 && plate > roll, 'over the dimmed scene of a roll too');
    assert.equal(src.split('this.drawHeroPlate(ctx').length, 2, 'drawn in one place, whatever is on screen');
});

test('the convoy of the prologue: the hooded man and Codey are chained in it, well ahead of the player, Codey the farther of the two', async () => {
    const { ConvoyScene } = await import('../../frontend/src/screens/encounter/convoyScene.js'), scene = new ConvoyScene(null, null);
    scene.update({ beat: 'enter', t: 0 }, 'a', 0.1, [{ spriteOverworld: 'nightbladeHeroSprite' }]);
    const at = (who) => scene.men.filter((m) => m.who === who), [mentoras] = at('mentoras'), [codey] = at('codey'), [player] = at('player');
    assert.equal(at('mentoras').length + at('codey').length, 2);
    assert.ok(mentoras.row >= 4 && codey.row > mentoras.row && player.row === 0);
    for (const row of [-3, -2, -1, 0, 1, 2, 3, 4, 5]) assert.equal(scene.men.filter((m) => m.row === row && m.who !== 'guard').length, 2, `two abreast: ${row}`);
});
