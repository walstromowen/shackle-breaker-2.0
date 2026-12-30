import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { segmentsOf } from '../../shared/story/voiceLines.js';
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
    let named = 0;
    for (const d of Object.values(encounterDefinitions)) {
        if (d.background) assert.match(main, new RegExp(`\\b${d.background}:`));
        for (const s of Object.values(d.stages || {})) if (s && s.background) { named++; assert.match(main, new RegExp(`\\b${s.background}:`)); }
    }
    assert.ok(named >= 2);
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
        ['ICE_CAVE_INTERIOR', 'iceCaveBattleBg'], ['CASTLE_INTERIOR', 'castleInteriorBattleBg'], ['DESERT_CAVE_INTERIOR', 'desertCaveBattleBg'],
        ['TENT_INTERIOR', 'tentInteriorBattleBg'], ['TENT_INTERIOR_SNOW', 'tentInteriorSnowBattleBg']]) {
        assert.deepEqual([...new Set(Object.values(BIOME_DEFINITIONS[id].battleBackgrounds))], [key]);
    }
});

test('the prologue is watched, not told: no narrator, only what a prisoner says to the player, and every screen shows its part of the march', async () => {
    const { BEATS } = await import('../../frontend/src/screens/encounter/convoyScene.js');
    const { stages, initialStage } = encounterDefinitions.prologue;
    const next = (d) => d.outcomes[0].results[0].payload?.stageId;
    for (const [id, s] of Object.entries(stages)) {
        assert.ok(BEATS.includes(s.scene.beat) && s.scene.shows, `${id} shows something`);
        assert.equal(typeof s.text, 'string');
        assert.equal(!!s.text, !!s.image, `${id}: who speaks is seen, and nobody else`);
        if (s.text) assert.match(s.text, /^"[^"]*"$/, `${id} is all spoken`);
        assert.ok(segmentsOf('prologue', id, s.text).filter(x => x.text).every(x => x.speaker === 'MADMAN'), `${id}: in his voice`);
        assert.ok(s.decisions.every(d => !d.customActionText), `${id}: a choice says nothing in the narrator's words`);
        if (s.scene.at) assert.ok(s.scene.sfx && s.scene.hold > s.scene.at, `${id}: the choices wait until it has happened`);
        for (const key of [s.scene.sfx, s.ambience]) if (key) assert.match(main, new RegExp(`\\b${key}: '`), key);
    }
    // every screen is reached; the man always dies before the chain breaks, and every path ends alone
    const seen = new Set(), walk = (id, dead) => {
        assert.ok(stages[id], id); seen.add(id);
        assert.ok(id !== 'the_chain' || dead, 'the chain breaks after he has died');
        if (id === 'awake') return assert.equal(next(stages[id].decisions[0]), undefined);
        stages[id].decisions.forEach(d => walk(next(d), dead || id === 'the_fall'));
    };
    walk(initialStage, false);
    assert.deepEqual([...seen].sort(), Object.keys(stages).sort());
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
