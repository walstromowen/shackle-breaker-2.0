// backend/test/nightsounds.test.js: `npm test`. Crickets in the plains at night: their own loop under the weather's sound, quiet in the rain
// and the storm, by day, indoors, and in every other biome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { biomeFactory } from '../../shared/world/biomeFactory.js';

test('the plains have crickets by night, in clear weather and fog; not by day, nor in the rain or a storm', () => {
    const plains = biomeFactory.getBiome('PLAINS');
    for (const hour of [21, 23.5, 2, 4.5]) assert.equal(plains.getNightAmbience(hour, 'CLEAR'), 'forestNight', `${hour}h`);
    assert.equal(plains.getNightAmbience(23, 'fog'), 'forestNight', 'fog lets them be heard');
    for (const hour of [8, 12, 16]) assert.equal(plains.getNightAmbience(hour, 'CLEAR'), null, `${hour}h: day`);
    for (const w of ['RAIN', 'THUNDERSTORM']) assert.equal(plains.getNightAmbience(23, w), null, `${w} drowns them`);
    for (const id of ['DESERT', 'SNOWY_MOUNTAINS', 'CAVE_INTERIOR', 'HOUSE_INTERIOR']) assert.equal(biomeFactory.getBiome(id).getNightAmbience(23, 'CLEAR'), null, `${id}: none`);
});

test('the cricket loop (the night encounters\' own) is a real file, registered by its key, and the scene plays it only out on the map', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const m = main.match(/forestNight: '([^']+)'/);
    assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), 'the cricket loop is a real file');
    const scene = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.match(scene, /targetScene !== 'overworld'[^\n]*isInterior\) return 'none'/, 'indoors, in encounters and fights: quiet');
    const audio = fs.readFileSync(new URL('../../frontend/src/engine/audioManager.js', import.meta.url), 'utf8');
    assert.match(audio, /setNightBed\(key, fadeTime/, 'its own layer, under the weather');
});
