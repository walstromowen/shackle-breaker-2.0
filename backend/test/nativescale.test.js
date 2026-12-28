// The character creator and the encounter screen draw every figure and icon at its own size (one pixel of the art to one of the screen, on whole
// pixels), the creator shows what a trait or the gear adds beside each number, and an item's picture tells its card on hover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CharacterCreatorLogic, CREATION_DATA } from '../../frontend/src/screens/characterCreator/characterCreatorLogic.js';
import { CharacterCreatorRenderer } from '../../frontend/src/screens/characterCreator/characterCreatorRenderer.js';
import { EncounterRenderer } from '../../frontend/src/screens/encounter/encounterRenderer.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { boxOf } from '../../frontend/src/ui/softEdges.js';

const CONFIG = { CANVAS_WIDTH: 1920, CANVAS_HEIGHT: 1080 };

/* a canvas that keeps what is drawn on it: pictures (with where, following translate and scale) and words */
function recorder() {
    const drawn = [], words = [], stack = [];
    let t = { x: 0, y: 0, sx: 1, sy: 1 }, font = '';
    const grad = { addColorStop() {} };
    const own = {
        canvas: { width: 1920, height: 1080 },
        save() { stack.push({ ...t }); }, restore() { t = stack.pop() || t; },
        translate(x, y) { t = { ...t, x: t.x + x * t.sx, y: t.y + y * t.sy }; }, scale(x, y) { t = { ...t, sx: t.sx * x, sy: t.sy * y }; },
        measureText: (s) => ({ width: String(s).length * (parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1]) || 20) * 0.48 }),
        createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => null, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        fillText(s) { words.push(String(s)); },
        drawImage(img, ...a) {
            const [sw, sh, dx, dy, dw, dh] = a.length === 8 ? a.slice(2) : [img.width, img.height, a[0], a[1], a[2] ?? img.width, a[3] ?? img.height];
            drawn.push({ key: img.key, sw, sh, w: Math.abs(dw * t.sx), h: Math.abs(dh * t.sy), x: t.x + dx * t.sx, y: t.y + dy * t.sy });
        }
    };
    const ctx = new Proxy(own, {
        get: (o, k) => (k === 'font' ? font : k in o ? o[k] : () => {}),
        set: (o, k, v) => { if (k === 'font') font = v; else o[k] = v; return true; }
    });
    return { ctx, drawn, words };
}
globalThis.document ??= { createElement: () => { const c = { width: 0, height: 0 }; c.getContext = () => recorder().ctx; return c; } };   // (the plates and the smoke are painted on canvases of their own)
const images = new Map();
const loader = { get: (key) => { if (!key) return null; if (!images.has(key)) images.set(key, { key, width: 2048, height: 1600, naturalWidth: 2048, naturalHeight: 1600, complete: true }); return images.get(key); } };

/* every picture of the game's art but the painting behind it all: at its own size, on whole pixels */
function checkNative(drawn) {
    const art = drawn.filter(d => d.key && d.w < 1000);
    assert.ok(art.length > 8, `pictures were drawn (${art.length})`);
    for (const d of art) {
        assert.deepEqual([d.w, d.h], [d.sw, d.sh], `${d.key}: ${d.sw}x${d.sh} drawn at ${d.w}x${d.h}`);
        assert.ok(Number.isInteger(d.x) && Number.isInteger(d.y), `${d.key} at ${d.x}, ${d.y}`);
    }
}

const traitAt = (id) => CREATION_DATA.TRAITS.findIndex(t => t.id === id);
function preview(set) {
    const logic = new CharacterCreatorLogic();
    Object.assign(logic.state, set);
    logic.isDirty = true;
    return { logic, stats: logic.getPreviewStats() };
}

test('what a trait adds is told apart from the background\'s own numbers', () => {
    const total = (v) => (v && typeof v === 'object' ? v.total : v);
    const plain = preview({ traitIdx: traitAt('brawler') }).stats;
    const quick = preview({ traitIdx: traitAt('quick') }).stats, tough = preview({ traitIdx: traitAt('tough') }).stats, wise = preview({ traitIdx: traitAt('inquisitive') }).stats;
    assert.equal(quick.bonus.speed, 5);
    assert.equal(quick.speed - quick.bonus.speed, plain.speed);
    assert.equal(tough.bonus.maxHp, 20);
    assert.equal(total(tough.maxHp) - tough.bonus.maxHp, total(plain.maxHp));
    assert.equal(wise.bonus.intelligence, 2);
    assert.equal(wise.bonus.attunement, 1);
    assert.equal(wise.bonus.maxInsight, total(wise.maxInsight) - total(plain.maxInsight), 'and what the attributes bring with them');
    assert.deepEqual(wise.extras, [{ kind: 'attack', type: 'arcane', value: 3 }]);
    assert.deepEqual(plain.bonus, {}, 'a brawler\'s numbers on the screen are the background\'s own');
    assert.deepEqual(plain.extras, [{ kind: 'attack', type: 'blunt', value: 3 }, { kind: 'defense', type: 'slash', value: -2 }], 'and what the trait changes is told under them');
});

function drawCreator(set, mouse = null, step = 'background') {
    const { logic, stats } = preview(set);
    logic.setRowByStep(step);
    const rec = recorder(), r = new CharacterCreatorRenderer({ ...CONFIG, TILE_SIZE: 64 }, loader);
    r.render(rec.ctx, { selections: logic.state, data: logic.data || CREATION_DATA, previewStats: stats, previewEntity: logic.previewEntity, currentStep: step, activeStep: step, step, inputMode: 'mouse', mouse, hoveredElement: null, scrollOffsets: {} });
    return rec;
}

test('the figure of a cell: its first row, the row under its last, and where its head is', () => {
    const at = (x, y) => (x >= 40 && x < 60 && y >= 10 && y < 100 ? 255 : 0);
    assert.deepEqual(boxOf(at, 128), { top: 10, foot: 100, headX: 50 });
    assert.deepEqual(boxOf(() => 0, 128), {}, 'an empty cell');
});

test('the encounter screen draws its figures, its icons and its choices\' pictures at their own size; an item\'s tells its card on hover', () => {
    const hero = EntityFactory.create('HUMANOID', { name: 'Ann', level: 4 }), mate = EntityFactory.create('LEGIONARY_COMPANION', { level: 4 });
    hero.statusEffects.push({ id: 'bleed', name: 'Bleed', icon: { col: 0, row: 0 }, stacks: 2 });
    const state = (mouse) => ({
        text: 'A web.', title: 'The Web', party: [hero], currency: 5, skipMessageAnimation: true, textTimer: 90, actionPhase: 'none', hoveredElement: null, scrollOffsets: {},
        imageInfo: { sheet: 'tigerPortrait', col: 0, row: 0, size: 192 }, companions: [{ id: 'b', owner: 'Bob', entity: mate }], mouse,
        decisions: [{ text: '[DEX] Cut it.' }, { text: '[Torch] Burn it.', way: { label: 'Torch', picture: ItemDefinitions.torch, left: 2 } }, { text: 'Leave.' }]
    });
    const draw = (mouse) => { const rec = recorder(); new EncounterRenderer(CONFIG, loader).render(rec.ctx, state(mouse)); return rec; };
    const { drawn, words } = draw(null);
    checkNative(drawn);
    for (const key of ['tigerPortrait', hero.spritePortrait, mate.spritePortrait, 'statusEffects']) assert.ok(drawn.some(d => d.key === key), key);
    assert.ok(!words.includes('Torch'));
    const torch = drawn.find(d => d.key && d.x > 1000 && d.y > 600 && d.key !== 'abilities');
    assert.ok(draw({ x: torch.x + 32, y: torch.y + 32 }).words.includes('Torch'), 'its card');
});

test('the creator draws its figures, its icons and its items at their own size, "7 +2" beside each other, and an item\'s card on hover', () => {
    const { drawn, words } = drawCreator({ traitIdx: traitAt('inquisitive'), companionIdx: 1 });
    checkNative(drawn);
    assert.ok(words.includes('+2') && words.includes('+1'), 'the bonuses');
    const item = CREATION_DATA.BACKGROUNDS.findIndex(b => Object.values(b.equipment || {}).filter(Boolean).length);
    const first = drawCreator({ backgroundIdx: item });
    const pics = first.drawn.filter(d => d.key && d.w === 64 && d.x > 1340 && d.y < 640);
    assert.ok(pics.length, 'its gear');
    const over = drawCreator({ backgroundIdx: item }, { x: pics[0].x + 30, y: pics[0].y + 30 });
    assert.ok(over.words.length > first.words.length + 3, 'the card');
});
