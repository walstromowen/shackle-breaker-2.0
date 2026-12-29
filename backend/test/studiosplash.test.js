/* The studio's screen before the title (frontend/src/screens/boot): its order of events, and what the boot does around it. */
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { events } from '../../shared/core/eventBus.js';
import { BootController } from '../../frontend/src/screens/boot/bootController.js';
import { studioFrame, STUDIO, STUDIO_TIMES as T } from '../../frontend/src/screens/boot/studioSplash.js';

let sent;
beforeEach(() => { sent = []; events.emit = (id, data) => { sent.push([id, data]); }; mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout'] }); });
const input = { on() {}, reset() {} };
const loader = (done, picture = { width: 256, height: 128 }) => ({ done, assets: picture ? { [STUDIO.picture]: picture } : {}, isDone() { return this.done; }, getProgress: () => 0.5 });
const run = (c, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) c.update(1 / 60); mock.timers.tick(1000); };
const scenes = () => sent.filter(([id]) => id === 'CHANGE_SCENE').map(([, d]) => d.scene);
const gongs = () => sent.filter(([id, d]) => id === 'PLAY_SFX' && d.id === STUDIO.gong).length;

test('he sits in the dark until the gong, the name comes after it, and all is dark at the end', () => {
    assert.deepEqual([studioFrame(0).figure, studioFrame(0).name], [0, 0]);
    const before = studioFrame(T.GONG - 0.01), named = studioFrame(T.NAME), end = studioFrame(T.END);
    assert.deepEqual([before.figure, before.lit, before.glow, before.name], [1, 0, 0, 0]);
    assert.deepEqual([named.lit, named.name, named.alpha], [1, 1, 1]);
    assert.equal(end.alpha, 0);
});

test('everything downloaded: the studio, one gong, then the title, once', () => {
    const c = new BootController(input, loader(true));
    run(c, T.END - 0.2); assert.deepEqual(scenes(), []); assert.equal(gongs(), 1);
    run(c, 3); assert.deepEqual(scenes(), ['title']); assert.equal(gongs(), 1);
});

test('still downloading: the loading screen follows, until it is done', () => {
    const l = loader(false), c = new BootController(input, l);
    run(c, T.END + 2); assert.equal(c.getState().phase, 'loading'); assert.deepEqual(scenes(), []);
    l.done = true; run(c, 0.5); assert.deepEqual(scenes(), ['title']);
});

test('a key or a click sends it into the dark; a held key does not', () => {
    for (const press of [(c) => c.handleKeyDown('Space', {}), (c) => c.handleMouseDown(5, 5), (c) => c.handleRightClick()]) {
        sent = []; const c = new BootController(input, loader(true));
        run(c, 0.5); c.handleKeyDown('Enter', { repeat: true }); assert.ok(c.studioTime < 1);
        press(c); assert.equal(c.studioTime, T.OUT);
        run(c, T.END - T.OUT + 0.1); assert.deepEqual(scenes(), ['title']); assert.equal(gongs(), 0, 'no gong for a screen that was skipped before it');
    }
});

test('no picture: the game does not wait for it long', () => {
    for (const p of [null, { width: 64, height: 64 }]) {
        sent = []; const c = new BootController(input, loader(true, p));
        run(c, 2.1); assert.equal(c.getState().phase, 'loading');
        run(c, 1.6); assert.deepEqual(scenes(), ['title']); assert.equal(gongs(), 0);
    }
});
