// backend/test/smoke.test.js: `npm test`. The wisps of smoke over the title screen: made in code, drawn in layers, changing with the clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let tilesMade = 0;
const noop = () => {};
const makeCtx = () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: noop });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; tilesMade++; this._ctx = makeCtx(); } getContext() { return this._ctx; } };

const { drawSmoke } = await import('../../frontend/src/ui/particles/smoke.js');

const recorder = () => {
    const calls = [];
    const ctx = { save: noop, restore: noop, globalAlpha: 1, globalCompositeOperation: 'source-over', drawImage: (...a) => calls.push({ a, alpha: ctx.globalAlpha, op: ctx.globalCompositeOperation }) };
    return { ctx, calls };
};

test('six tiles are made once (two for each of three layers), then reused', () => {
    const { ctx } = recorder();
    drawSmoke(ctx, 0, 1920, 1080);
    assert.equal(tilesMade, 6);
    drawSmoke(ctx, 5, 1920, 1080);
    assert.equal(tilesMade, 6);
});

test('it draws with the screen blend, inside the picture, and the layers cover the width at any moment', () => {
    for (const now of [0, 3.3, 41, 250.7]) {
        const { ctx, calls } = recorder();
        drawSmoke(ctx, now, 1920, 1080);
        assert.ok(calls.length >= 3 && calls.length <= 6, 'one or both tiles of every layer are drawn');
        assert.ok(calls.every(c => c.op === 'screen'));
        assert.ok(calls.every(c => c.alpha > 0 && c.alpha <= 1));
        assert.ok(calls.every(c => c.a[6] >= -1080 * 0.2 && c.a[6] + c.a[8] <= 1080 * 1.2), 'each band is on the screen');
        // every layer is one piece from edge to edge, never two side by side: where two met, a dark upright line showed
        for (const { a: [tile, sx, , sw, , dx, , dw] } of calls) {
            assert.ok(dx <= 0 && dx + dw >= 1920, 'from edge to edge');
            assert.ok(sx >= 1 && sx + sw <= tile.width - 1, `cut from inside its tile (${sx} + ${sw} of ${tile.width})`);
        }
    }
});

test('the smoke moves: the same call a little later draws somewhere else', () => {
    const a = recorder(), b = recorder();
    drawSmoke(a.ctx, 10, 1920, 1080);
    drawSmoke(b.ctx, 12, 1920, 1080);
    assert.notDeepEqual(a.calls.map(c => c.a[1]), b.calls.map(c => c.a[1]));
});

test('the wisp look is made separately (six more tiles, once) and draws just the same way', () => {
    const before = tilesMade;
    const { ctx, calls } = recorder();
    drawSmoke(ctx, 4, 1920, 1080, 1, true);
    assert.equal(tilesMade, before + 6);
    drawSmoke(ctx, 9, 1920, 1080, 1, true);
    assert.equal(tilesMade, before + 6, 'reused');
    assert.ok(calls.length >= 6 && calls.every(c => c.op === 'screen'));
});

test('an alpha of 0 draws nothing', () => {
    const { ctx, calls } = recorder();
    drawSmoke(ctx, 7, 1920, 1080, 0);
    assert.equal(calls.length, 0);
});
