// The prologue's storm: heard at all times (over the voices, near, a strike every few seconds), and its lightning lifts the dark off the land for a moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } }) }) };
import { events } from '../../shared/core/eventBus.js';
import { gameState } from '../../shared/core/gameState.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { audioManager } from '../../frontend/src/engine/audioManager.js';
import { thunderFor } from '../../frontend/src/engine/thunder.js';
import { WeatherRenderer } from '../../frontend/src/screens/overworld/weatherRenderer.js';
import { MarchMap } from '../../frontend/src/screens/encounter/prologueMarch.js';
import { lightningLight, lightningAlpha } from '../../frontend/src/screens/overworld/mapRenderer.js';

test('the storm loop runs from the first screen to the last, loud, and no voice turns it or the thunder down', () => {
    const stages = Object.values(E.prologue.stages), named = stages.filter((s) => s.ambience);
    assert.equal(named.length, 1); assert.equal(named[0], E.prologue.stages[E.prologue.initialStage]);
    assert.ok(named[0].ambience === 'thunderstormLoop' && named[0].ambienceVolume > 1 && named[0].ambienceClear);
    const low = {}, gain = (n) => ({ gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v) { low[n] = v; } } });
    const a = Object.assign(Object.create(audioManager.constructor.prototype), { ctx: { currentTime: 0 }, musicDuck: gain('music'), ambientDuck: gain('rain'), thunderDuck: gain('thunder') });
    a._ambientClear = true; a._duck(true); assert.ok(low.rain === 1 && low.thunder === 1 && low.music < 1);
    a._ambientClear = false; a._duck(true); assert.ok(low.rain < 1 && low.thunder < 1, 'anywhere else they dip as before');
});

test('a strike every few seconds, right over them, and the thunder soon after it', () => {
    const rain = new WeatherRenderer({ width: 1920, height: 1080 }, {}, {}, {}); let strikes = 0, claps = 0, quiet = 0, longest = 0;
    new MarchMap(() => ({ config: {}, map: {}, rain, night: {} }), () => {});
    const on = ({ distance }) => { strikes++; assert.ok(distance <= 0.55); }, clap = (t) => { claps++; quiet = 0; assert.ok(t.distance <= 0.45, 'sharp, not a dull roll'); };
    events.on('LIGHTNING_STRIKE', on); events.on('PLAY_THUNDER', clap);
    gameState.world.isInterior = false; for (let t = 0; t < 300; t += 0.1) { rain.updateLightning(0.1, 'THUNDERSTORM'); quiet += 0.1; longest = Math.max(longest, quiet); }
    assert.ok(strikes >= 28 && claps >= strikes - 1, `${strikes} strikes, ${claps} claps`); assert.ok(longest < 13, `${longest} s without one`);
    for (let i = 0; i < 50; i++) assert.ok(thunderFor({ distance: 0.5, clear: true })[0].in < 1.1);
});

test('lightning lifts nearly all of the dark, for about a second, and is gone', () => {
    for (const d of [0, 0.55]) { const s = 1 - d * 0.7; assert.ok(lightningLight(0.2, s) > 0.75, `${lightningLight(0.2, s)}`); assert.ok(lightningLight(0.5, s) > 0.35); assert.equal(lightningLight(1.2, s), 0); }
    assert.ok(lightningLight(0.2, 1) > lightningLight(0.2, 0.3)); assert.equal(lightningLight(-1, 1), 0); assert.ok(lightningAlpha(0.01, 1) < 0.45, 'and does not white it out');
});
