/* The studio's screen before the title (frontend/src/screens/boot): its order of events, and what the boot does around it. */
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { bootSplash, splashSheets } from '../../frontend/src/ui/loadingScreen.js';
import { events } from '../../shared/core/eventBus.js';
import { BootController } from '../../frontend/src/screens/boot/bootController.js';
import { studioFrame, STUDIO, STUDIO_TIMES as T, CELL } from '../../frontend/src/screens/boot/studioSplash.js';

let sent;
beforeEach(() => { sent = []; events.emit = (id, data) => { sent.push([id, data]); }; mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout'] }); });
const input = { on() {}, reset() {} };
const png = fs.readFileSync(new URL('../../frontend/src/assets/screens/studio_logo.png', import.meta.url)), PICTURE = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };   // as the file is
const loader = (done, picture = PICTURE) => ({ done, assets: picture ? { [STUDIO.picture]: picture } : {}, isDone() { return this.done; }, getProgress: () => 0.5 });
const run = (c, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) c.update(1 / 60); mock.timers.tick(1000); };
const scenes = () => sent.filter(([id]) => id === 'CHANGE_SCENE').map(([, d]) => d.scene);
const music = () => sent.filter(([id]) => id === 'PLAY_MUSIC').map(([, d]) => d.id);
const gongs = () => sent.filter(([id, d]) => id === 'PLAY_SFX' && d.id === STUDIO.gong).length;

test('the picture in the game is the size the screen takes, or it would be passed over', () => assert.deepEqual(PICTURE, { width: CELL * 2, height: CELL }));

test('he sits in the dark until the gong, the name comes after it, and all is dark at the end', () => {
    assert.deepEqual([studioFrame(0).figure, studioFrame(0).name], [0, 0]);
    const before = studioFrame(T.GONG - 0.01), named = studioFrame(T.NAME), end = studioFrame(T.END);
    assert.deepEqual([before.figure, before.lit, before.glow, before.name], [1, 0, 0, 0]);
    assert.deepEqual([named.lit, named.name, named.alpha], [1, 1, 1]);
    assert.equal(end.alpha, 0);
});

test("the title's music starts as the studio's name begins to show, once; a screen skipped before that starts it at once", () => {
    const c = new BootController(input, loader(true));
    run(c, T.WORDS - 0.05); assert.deepEqual([music(), studioFrame(T.WORDS).name], [[], 0]);
    run(c, 0.1); assert.deepEqual(music(), [STUDIO.music]); assert.ok(studioFrame(c.studioTime).name > 0);
    run(c, 6); assert.deepEqual(music(), [STUDIO.music]);
    sent = []; const s = new BootController(input, loader(true)); run(s, 0.5); s.handleMouseDown(5, 5); run(s, 0.05); assert.deepEqual(music(), [STUDIO.music]);
    const scenesSrc = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.ok(scenesSrc.includes(`return '${STUDIO.music}'`), 'the very track the title asks for, so it plays on');
});

test('the item of the first loading screen: its picture is fetched before the hundreds of others, and shows as soon as it is in', async () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8'), manifest = main.slice(main.indexOf('ASSET_MANIFEST = {'), main.indexOf('let sceneManager;'));
    for (const def of Object.values(ItemDefinitions).filter((d) => d.icon && (d.description || '').length >= 40)) assert.ok(splashSheets({ def }).some((k) => new RegExp(`^\\s*${k}:`, 'm').test(manifest)), `${def.id}: a sheet that is downloaded`);
    assert.equal(bootSplash(), bootSplash(), 'chosen once'); assert.match(main, /splashSheets\(bootSplash\(\)\)/);
    globalThis.window = { AudioContext: class {} }; const { AssetLoader } = await import('../../frontend/src/engine/assetLoader.js'), l = new AssetLoader(), order = [];
    l.loadImage = async (key) => { order.push(key); l.assets[key] = {}; l.loadedCount++; }; l._musicBytes = async () => { order.push('(music)'); return new ArrayBuffer(1); }; l.audioCtx.decodeAudioData = async () => ({});
    await l.loadAll({ login: 'l.png', a: 'a.png', b: 'b.png', armor: 'c.png', logo: 'd.png', song: '/audio/music/s.mp3' }, ['login'], ['logo', 'armor', 'song']);
    assert.deepEqual(order.slice(0, 6), ['login', '(music)', 'logo', 'armor', 'a', 'b']);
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
