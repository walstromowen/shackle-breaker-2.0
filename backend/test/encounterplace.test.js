import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { segmentsOf } from '../../shared/story/voiceLines.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { gameState } from '../../shared/core/gameState.js';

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

test('the prologue has no narration: the prisoner ahead tells all of it, and the last words are the player\'s own', () => {
    const { stages, initialStage } = encounterDefinitions.prologue;
    const next = (d) => d.outcomes[0].results[0].payload?.stageId;
    for (const [id, s] of Object.entries(stages)) {
        assert.match(s.text, /^(\[[^\]]*\] )?"[^"]*"$/, `${id} is all spoken`);
        assert.ok(segmentsOf('prologue', id, s.text).filter(x => x.text).every(x => x.speaker === 'MADMAN'), `${id}: in his voice`);
        assert.ok(s.decisions.every(d => !d.customActionText), `${id}: a choice says nothing in the narrator's words`);
    }
    // every screen is reached, and every path ends alone
    const seen = new Set(), walk = (id) => { if (!id || seen.has(id)) return; assert.ok(stages[id], id); seen.add(id); stages[id].decisions.forEach(d => walk(next(d))); };
    walk(initialStage);
    assert.deepEqual([...seen].sort(), Object.keys(stages).sort());
});

test('the Blighted March has its own paintings, and the prologue is played in it by night: the convoy on the road, then the empty field', async () => {
    const { EncounterModel } = await import('../../shared/story/encounterModel.js');
    const march = BIOME_DEFINITIONS.CAPITAL_BLIGHT.battleBackgrounds;
    assert.notEqual(march.day, BIOME_DEFINITIONS.PLAINS.battleBackgrounds.day);
    assert.equal(new Set(Object.values(march)).size, 3);
    const prologue = encounterDefinitions.prologue;
    assert.equal(new EncounterModel(prologue).background, 'prisonerConvoyBg');
    const empty = Object.keys(prologue.stages).filter(id => prologue.stages[id].background);
    assert.ok(empty.every(id => prologue.stages[id].background === march.night), 'the same field, with nobody on it');
    assert.deepEqual(empty, ['awake']); assert.ok(!empty.includes('still'), 'the line walks off first');
    assert.match(main, /prisonerConvoyBg: '\.\/assets\/backgrounds\/prisoner_convoy_bg\.png'/);
    assert.equal(new EncounterModel(encounterDefinitions.treasure_chest).background, null);
});
