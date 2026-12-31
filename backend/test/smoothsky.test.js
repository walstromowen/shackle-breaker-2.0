// The light never jumps: through a whole day, and while the weather comes, goes, ends at a border or gives way to another (frontend lightingRenderer.js sky).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { CONFIG } from '../../shared/core/constants.js';
import { TimeSystem } from '../../shared/world/timeSystem.js';
import { WeatherFactory } from '../../shared/world/weatherFactory.js';
const { LightingRenderer } = await import('../../frontend/src/screens/overworld/lightingRenderer.js');

const seen = ({ r, g, b, a }) => [r, g, b].map((c) => 120 * (1 - a) + c * a);   // what a middling ground looks like under it, away from every light
const jump = (x, y) => Math.max(...seen(x).map((c, i) => Math.abs(c - seen(y)[i])));
const DT = 0.1;   // seconds between two pictures here

test('the light goes from day to dusk to night and back without a jump', () => {
    const clock = new TimeSystem(), light = new LightingRenderer(CONFIG);
    let last = null, most = 0, at = 0;
    for (let m = 0; m <= 1440; m += clock.GAME_MINUTES_PER_REAL_SEC * DT) {
        gameState.world.time = Math.min(1439.9, m);
        const now = light.sky(clock.getCurrentColorData(), null, m * 500);
        if (last && jump(last, now) > most) { most = jump(last, now); at = m / 60; }
        last = now;
    }
    assert.ok(most < 1.5, `a step of ${most.toFixed(2)} at ${at.toFixed(2)} h`);
});

test('nor does the weather change it at a stroke', () => {
    const clock = new TimeSystem(), light = new LightingRenderer(CONFIG);
    for (const hour of [12, 18.5, 23]) {
        gameState.world.time = hour * 60;
        const base = clock.getCurrentColorData();
        let t = 0, last = light.sky(base, null, 0), first = last;
        const run = (weather, seconds, k = () => 1) => {
            for (let i = 0; i < seconds / DT; i++) {
                weather.intensity = k(i * DT / seconds);
                const now = light.sky(base, weather, t += DT * 1000);
                assert.ok(jump(last, now) < 3, `${weather.id} at ${hour} h: a step of ${jump(last, now).toFixed(2)}`);
                last = now;
            }
        };
        const make = (id) => WeatherFactory.createWeather(id);
        run(make('THUNDERSTORM'), 15, (u) => u);   // it comes on: its very first picture has it at nothing, not at everything
        run(make('CLEAR'), 20);                    // ... ends at a border, at its height
        assert.ok(jump(last, first) < 1);
        run(make('BLIZZARD'), 15);                 // ... another is there at once, at its height
        run(make('RAIN'), 15);                     // ... and gives way to a third
        if (hour === 12) assert.ok(last.a > 0.6, 'and it does get dark in it');
        run(make('CLEAR'), 25);
    }
});

test('a new map, or the first picture after a fight, shows the weather there at once', () => {
    const light = new LightingRenderer(CONFIG), storm = Object.assign(WeatherFactory.createWeather('THUNDERSTORM'), { intensity: 1 }), day = { r: 255, g: 255, b: 255, a: 0 };
    const house = {}, land = {};
    assert.ok(light.sky(day, null, 0, house).a < 0.5);
    assert.ok(light.sky(day, storm, 100, land).a > 0.74);
    light.sky(day, null, 200, house);
    assert.ok(light.sky(day, storm, 5000, house).a > 0.74);
});
