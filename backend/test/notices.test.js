// backend/test/notices.test.js: `npm test`. The popup messages and the labels over heads: one look, whichever screen or character they are for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const noop = () => {};
const makeCtx = (texts = []) => new Proxy({ canvas: { width: 1920, height: 1080 }, globalAlpha: 1, getTransform: () => ({ a: 1 }), createPattern: () => ({}),
    createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: (s) => ({ width: String(s).length * 10 }), fillText: (s) => texts.push(s) },
    { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this._ctx = makeCtx(); } getContext() { return this._ctx; } };

const { makeNotice, noticeView, drawNotice } = await import('../../frontend/src/ui/notice.js');
const { drawHeadLabel, headStatusText } = await import('../../frontend/src/ui/headLabel.js');
const { CanvasUI } = await import('../../frontend/src/ui/canvasUI.js');
const { gameState } = await import('../../shared/core/gameState.js');
const { shortfall } = await import('../../shared/items/shortfall.js');

test('a notice fades in, stays and fades out, then is gone', () => {
    const n = makeNotice('Hello', 'success', 3000);
    assert.equal(noticeView(n, n.at).alpha, 0);
    assert.equal(noticeView(n, n.at + 1000).alpha, 1);
    assert.equal(noticeView(n, n.at + 2800).alpha, 0.5);
    assert.equal(noticeView(n, n.at + 3000), null);
    assert.equal(noticeView(null), null);
});

test('on the menu screens a notice sits at one height, and stays within its width with its icon', () => {
    const ui = new CanvasUI(makeCtx());
    const at = (text, kind) => drawNotice(ui, { text, kind, alpha: 1 }, 960);
    const a = at('Short', 'info'), b = at('word '.repeat(60).trim(), 'error');
    assert.equal(a.y, b.y);
    const up = drawNotice(ui, { text: 'Short', kind: 'info', alpha: 1 }, 960, 900);
    assert.equal(up.y + up.h, 900, 'over the hotbar it grows upward');
    assert.ok(b.h > a.h && b.w <= 900);
    assert.ok(a.w > ui.drawMessageBox('Short', 960, 500).w, 'room for the icon');
    assert.equal(drawNotice(ui, null, 960), null);
});

test('every screen with a popup message draws it with the shared notice', () => {
    const read = (p) => fs.readFileSync(new URL(`../../frontend/src/${p}`, import.meta.url), 'utf8');
    for (const p of ['overworld/overworldUIRenderer.js', 'characterSummary/characterSummaryRenderer.js', 'workshop/workshopRenderer.js', 'party/partyRenderer.js', 'worldMap/worldMapRenderer.js'])
        assert.match(read(`screens/${p}`), /drawNotice\(/, p);
});

test('the label over a head: the same words for a player and for a patrol, a name on a row of its own', () => {
    assert.equal(headStatusText('battle'), 'In battle');
    assert.equal(headStatusText('battle', 'Ana'), 'In battle with Ana');
    assert.equal(headStatusText('busy', 'Ana'), 'Busy with Ana');
    const texts = [], ctx = makeCtx(texts);
    const name = drawHeadLabel(ctx, { name: 'Ana', status: null }, 100, 100);
    const both = drawHeadLabel(ctx, { name: 'Ana', status: 'battle' }, 100, 100);
    drawHeadLabel(ctx, { status: 'alert' }, 100, 100);
    assert.deepEqual(texts, ['Ana', 'Ana', 'In battle', '!']);
    assert.ok(both.h > name.h);
    assert.equal(both.y + both.h, name.y + name.h, 'both sit just over the head');
});

test('what the party is short of, in words', () => {
    gameState.party.currency = 30;
    assert.equal(shortfall(50, { iron_ingot: 3 }, () => 1), '20 more coins, 2 more Iron Ingot');
    assert.equal(shortfall(30, { iron_ingot: 1 }, () => 1), '');
});
