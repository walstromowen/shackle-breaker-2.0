// backend/test/darius.test.js: `npm test`. Darius the Groveler: a short scene at the altar where he alone speaks, then the boss fight (one Darius), with his music from the moment the talk turns dark. And the Crimson Vigil is gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mysteriousAltar } from '../../shared/story/encounters/story/mysteriousAltar.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { TONES, EFFECTS } from '../../frontend/src/ui/encounterFx.js';

const stages = mysteriousAltar.stages;
const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap(o => o.results);
const nextOf = (stageId) => stages[stageId].decisions.flatMap(d => results(d)).filter(r => r.type === 'ADVANCE_STAGE').map(r => r.payload.stageId);

const TALK = ['darius_rises', 'darius_rises_2', 'darius_speaks', 'darius_fault', 'darius_many', 'darius_rest', 'darius_quiet', 'darius_saved'];   // his back to you
const FACE = 'darius_clear', lastBeat = 'darius_turns';   // he turns round and sees your eyes; the fight starts on the last stage
const SCENE = [...TALK, FACE, lastBeat];

test('walking up to the altar starts the scene, and it plays out screen by screen to the fight', () => {
    const on = stages.approach.decisions.find(d => d.text === 'Walk up to him.');
    assert.ok(results(on).some(r => r.type === 'ADVANCE_STAGE' && r.payload.stageId === 'darius_rises'));
    const seen = []; for (let id = 'darius_rises'; id && !seen.includes(id); id = nextOf(id)[0]) seen.push(id);
    assert.deepEqual(seen, SCENE);
    assert.deepEqual(Object.keys(stages).filter(id => id.startsWith('darius_')), SCENE, 'and there is no other way through it');
});

test('Darius does all the talking: up to the fight, the only button is "Continue."', () => {
    for (const id of [...TALK, FACE]) assert.deepEqual(stages[id].decisions.map(d => d.text), ['Continue.'], id);
    assert.deepEqual(stages[lastBeat].decisions.map(d => d.text), ['Draw your weapon.']);
});

test('every stage of it is wired: it has a way on, its cues exist, its text fits, and only the last one fights', () => {
    for (const id of SCENE) {
        const s = stages[id];
        assert.ok(s.text && s.displayText && s.image, `${id} has text, a title and a picture`);
        assert.ok(s.text.length <= 300, `${id}: the text fits the box (${s.text.length})`);
        if (s.tone) assert.ok(TONES[s.tone], `${id}: unknown tone ${s.tone}`);
        if (s.effect) assert.ok(EFFECTS[s.effect], `${id}: unknown effect ${s.effect}`);
        assert.equal(s.decisions.flatMap(results).some(r => r.type === 'START_BATTLE'), id === lastBeat, `${id}: only the last stage starts the fight`);
    }
});

test('his back is to you while he talks; you see his face only when he turns to look at your eyes', () => {
    const turns = (id) => stages[id].play.some(([, who, verb, to]) => who === 'darius' && verb === 'look' && to === 'hero');
    for (const id of TALK) { assert.equal(stages[id].image.sheet, 'encounter_darius_approach', `${id}: his back`); assert.ok(!turns(id), id); }
    for (const id of [FACE, lastBeat]) { assert.equal(stages[id].image.sheet, 'encounter_darius_kneeling', `${id}: his face`); assert.ok(turns(id), id); }
    assert.equal(stages.darius_rises.sfx, undefined, 'the blue light comes in silence');
});

test('what the king asked of him, and what he made of it: every stage his own words, and not a word of a stone', () => {
    for (const id of SCENE) assert.match(stages[id].text.trim(), /^(\[excited\] )?"[^"]*"$/, `${id}: only his words, in quotes`);
    assert.match(stages.darius_speaks.text, /keep them safe, Darius, and I shall return/);
    assert.match(stages.darius_fault.text, /laugh, and never stop/);
    assert.match(stages.darius_rest.text, /let them rest, the laughing ones/);
    assert.match(stages.darius_quiet.text, /The dead do not laugh, friend/);
    assert.match(stages.darius_saved.text, /saved them, all of them/);
    assert.match(stages.darius_clear.text, /Your eyes are still clear\?!/);
    assert.match(stages.darius_turns.text, /I can still save you/);
    for (const [id, s] of [...Object.entries(stages), ...Object.entries(encounterDefinitions.act_two.stages)]) assert.doesNotMatch(s.text, /meteorite|the stone\b/i, id);
});

test('the same is told by what is left of the town: the king\'s word in the vision, and the ledger', () => {
    const { stages: V, cast } = encounterDefinitions.act_two, book = encounterDefinitions.darius_ledger.stages;
    assert.equal(V.the_mage.text, '"Keep them safe until I return."');
    assert.match(V.long_dark.text, /See how quiet they are, my king/);
    assert.match(V.truth.text, /I kept them safe, my king.*Didn't I\?/);
    // in the vision the two who laugh are put to rest first, and then, in the dark, the two who did not
    const falls = (id) => V[id].play.filter(c => c[2] === 'fall').map(c => c[1]);
    assert.deepEqual([falls('first_winter'), falls('long_dark')], [['folk1', 'folk2'], ['folk3', 'folk4']]);
    assert.ok(['folk1', 'folk2', 'folk3', 'folk4'].every(f => cast[f].out));
    // he says his last words on his knees, and only then falls
    assert.equal(V.truth.decisions[0].outcomes[0].results[0].payload.stageId, 'falls');
    assert.ok(falls('falls').includes('old') && !V.falls.text);
    assert.match(book.marks.text, /laughing/); assert.match(book.safe.text, /Safe\. Safe\. Safe\./);
    assert.match(book.last.text, /Mind what you give\. It always counts\./, 'the one hint at what magic takes');
    assert.equal(MAP_OBJECTS_DEFINITIONS.DARIUS_LEDGER.interaction.id, 'darius_ledger');
    for (let s = 1; s <= 12; s++) {
        const hall = InteriorFactory.create(s * 7919, 'MANSION_INTERIOR', 'm_' + s), ids = [...hall.furniture.items.values()];
        assert.equal(ids.filter(id => id === 'DARIUS_LEDGER').length, 1, `mansion ${s}: the ledger`);
        // a house in ruins: bones, the dead where they fell, fallen stone and the floor broken through; only cold candles burn in it
        for (const [re, n] of [[/^DEAD_FOLK/, 5], [/^(BONE_PILE|SKELETON)/, 4], [/^MANSION_RUBBLE/, 3], [/^BROKEN_FLOOR/, 3], [/^CANDELABRA_COLD$/, 4]]) assert.ok(ids.filter(id => re.test(id)).length >= n, `mansion ${s}: ${re}`);
        assert.ok(!ids.some(id => MAP_OBJECTS_DEFINITIONS[id].light && id !== 'CANDELABRA_COLD'), `mansion ${s}: no warm light`);
        // he kneels before the king's throne (no altar in here)
        const at = (id) => [...hall.furniture.items].find(([, i]) => i === id)?.[0].split(',').map(Number);
        const [tc, tr] = at('MYSTERIOUS_ALTAR'), him = at('DARIUS_KNEELING');
        assert.deepEqual(him || null, hall.config.darius === 'DARIUS_KNEELING' ? [tc + 1, tr + 1] : null, `mansion ${s}`);
    }
    const D = MAP_OBJECTS_DEFINITIONS;
    assert.ok(['MYSTERIOUS_ALTAR', 'MYSTERIOUS_ALTAR_AWAKENED'].every(id => D[id].sheet.MANSION_INTERIOR === 'objKingsThrone'));
    assert.ok(!D.MYSTERIOUS_ALTAR.interaction && D.DARIUS_KNEELING.interaction.id === 'mysterious_altar' && !D.DARIUS_DEAD.interaction, 'it is he who is spoken to, never the throne');
    assert.ok(D.DARIUS_LEDGER.width === 1 && D.DARIUS_LEDGER.height === 1, 'a small book');
    for (const id of ['ROYAL_BANNER_1', 'ROYAL_BANNER_2', 'ROYAL_PAINTING_1', 'ROYAL_PAINTING_2']) assert.ok(D[id].onWall && !D[id].isSolid, id);
});

test('the music: none at first (only the altar\'s drone, kept low), then his track as the talk turns dark ("The dead do not laugh, friend"), and the same track carries on into the fight', async () => {
    const order = [...TALK, FACE, lastBeat], dark = order.indexOf('darius_quiet');
    assert.ok(dark > 2 && dark < order.length - 2, 'well before he turns on you');
    order.forEach((id, i) => assert.equal(stages[id].bgm, i < dark ? 'none' : 'dariusEncounterBgm', `${id}: ${i < dark ? 'no music' : 'his track'}`));
    assert.equal(stages.darius_rises.ambience, 'altarDrone');
    assert.ok(stages.darius_rises.ambienceVolume > 0 && stages.darius_rises.ambienceVolume < 0.6, 'a quiet bed');
    for (const id of order.slice(dark)) assert.equal(stages[id].ambience, 'none', `${id}: no drone under the music`);
    const start = stages[lastBeat].decisions[0].outcomes[0].results.find(r => r.type === 'START_BATTLE');
    assert.equal(start.payload.tableId, 'darius_boss');
    assert.equal(start.payload.bgm, 'dariusEncounterBgm', 'the fight plays the same track, so it never stops');
    assert.deepEqual(start.payload.afterVictory, { encounterId: 'act_two' }, 'winning still ends in act 2');
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const m = main.match(/dariusEncounterBgm:\s*'\.\/([^']+)'/);
    assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), 'his track is registered and on disk');
});

test('there is only ever one Darius, whatever the size of the party or the difficulty', async () => {
    const { SpawnTableFactory } = await import('../../shared/battle/spawnTableFactory.js');
    assert.equal(SpawnTableDefinitions.darius_boss.fixedSize, true);
    for (const difficulty of ['easy', 'normal', 'hard', 'nightmare'])
        for (const fighters of [1, 2, 3])
            for (let i = 0; i < 30; i++) assert.equal(SpawnTableFactory.generateBattle('darius_boss', difficulty, { fighters, players: 3 }).enemies.length, 1);
});

test('the Crimson Vigil is gone: no encounter, no biome lists it, and its battle table went with it', () => {
    assert.equal(encounterDefinitions.crimson_vigil, undefined);
    assert.equal(SpawnTableDefinitions.risen_pack, undefined);
    for (const [name, b] of Object.entries(BIOME_DEFINITIONS)) {
        for (const p of (b.encounters && b.encounters.pools) || []) assert.notEqual(p.id, 'crimson_vigil', `${name} still offers it`);
    }
});

test('he turns on you where he stands: he never walks through the party to reach the player', () => {
    for (const id of [FACE, lastBeat]) {
        const play = stages[id].play;
        assert.ok(play.some(([, who, verb, to]) => who === 'darius' && verb === 'look' && to === 'hero'), `${id}: he turns around`);
        assert.ok(!play.some(([, who, verb]) => who === 'darius' && ['walk', 'run', 'back'].includes(verb)), `${id}: and stays put`);
    }
});
