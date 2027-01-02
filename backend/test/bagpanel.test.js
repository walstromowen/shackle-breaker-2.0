// Every bag looks the same (ui/bagPanel.js: a framed "Your Bag" panel, a scrolling row of category tabs, 96px slots, the purse at its
// foot), and every screen's Back button is in the same bottom-left corner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BAG_TABS, bagCategory, filterBag, bagTabs, stepTab, bagLayout, bagSlotRect, bagMaxScroll, levelOf, BAG_SLOT, iconTabWidths, scrollTabIntoView } from '../../frontend/src/ui/bagPanel.js';
import { UITheme } from '../../frontend/src/ui/UITheme.js';

const src = (p) => fs.readFileSync(new URL('../../frontend/src/' + p, import.meta.url), 'utf8');

test('the bag tabs sort every kind of thing, and count each', () => {
    const items = [{ defId: 'shortsword', level: 2 }, { defId: 'leather', qty: 9 }, { defId: 'healing_tonic', qty: 3 }, { defId: 'iron_ingot', qty: 2 },
        { id: 'hunting_arrows', qty: 20 }, { defId: 'tattered_shirt' }, { defId: 'nobles_ring' }, { defId: 'torch', qty: 2 }, { defId: 'insight_of_fire' },
        { defId: 'wooden_buckler' }, { defId: 'bandage' }, { defId: 'small_iron_key' }, { defId: 'recipe_linen' }];
    assert.deepEqual(items.map(bagCategory), ['weapons', 'materials', 'remedies', 'materials', 'ammo', 'armor', 'accessories', 'tools', 'insights',
        'weapons', 'remedies', 'tools', 'recipes']);
    assert.equal(bagCategory({ id: 'x', _ref: { type: 'armor' } }), 'armor', 'a crafting screen\'s gear goes by what it is');
    assert.deepEqual(filterBag(items, 'materials').map(i => i.defId), ['leather', 'iron_ingot']);
    assert.equal(filterBag(items, 'all').length, 13);
    assert.deepEqual(bagTabs(items).map(t => [t.id, t.count]), [['all', 13], ['weapons', 2], ['armor', 1], ['accessories', 1], ['ammo', 1],
        ['remedies', 2], ['tools', 2], ['insights', 1], ['recipes', 1], ['materials', 2]]);
    assert.ok(BAG_TABS.length >= 8, 'more tabs than fit, so the row scrolls');
    assert.equal(stepTab(BAG_TABS, 'all', -1), 'materials', 'Q from the first tab wraps to the last');
    assert.equal(stepTab(BAG_TABS, 'materials', 1), 'all');
    assert.equal(levelOf(items[0]), 2, 'gear shows its level');
    assert.equal(levelOf({ defId: 'leather', level: 1 }), null, 'a material does not');
});

test('icon tabs keep their full size: they share spare room when they fit and scroll when they do not', () => {
    const fit = iconTabWidths([80, 100, 90], 400);
    assert.equal(fit.scrolls, false);
    assert.ok(fit.widths.every((w, i) => w >= [80, 100, 90][i]), 'never narrower than a tab needs');
    const many = iconTabWidths(Array(9).fill(100), 456);
    assert.equal(many.scrolls, true);
    assert.ok(many.widths.every(w => w === 100), 'every tab at its full width');
    assert.equal(scrollTabIntoView(0, 500, 100, 300), 300, 'a tab past the right edge scrolls into view');
    assert.equal(scrollTabIntoView(400, 100, 100, 300), 100, 'and one past the left edge');
    assert.equal(scrollTabIntoView(100, 150, 100, 300), 100, 'one in view stays put');
    const src2 = src('ui/bagPanel.js');
    assert.match(src2, /SCROLL_\$\{side\}/, 'arrows at the ends of a row that scrolls');
    assert.match(src2, /sharedAction/, 'which scroll it on any screen');
});

test('the grid fits as many 96px columns as the panel allows and scrolls by whole rows', () => {
    const L = bagLayout(0, 0, 520, 800);
    assert.equal(L.cols, 4);
    assert.equal(bagLayout(0, 0, 916, 800).cols, 7);
    const r5 = bagSlotRect(L, 5);
    assert.equal(r5.x, bagSlotRect(L, 1).x, 'the 6th item sits under the 2nd');
    assert.equal(r5.y - bagSlotRect(L, 1).y, L.itemH);
    assert.equal(r5.w, BAG_SLOT);
    assert.equal(bagMaxScroll(L, 4), 0);
    assert.ok(bagMaxScroll(L, 400) > 0);
    assert.ok(L.startX + L.cols * L.itemH <= 520 - UITheme.scrollbar.width, 'the scrollbar has room beside the grid');
});

test('every screen with a bag draws it with the shared bag panel', () => {
    for (const f of ['screens/workshop/components/workshopInventoryRenderer.js', 'screens/characterSummary/components/inventoryPanel.js',
        'screens/shop/shopRenderer.js', 'screens/trade/tradeRenderer.js']) {
        assert.ok(src(f).includes('drawBagPanel('), `${f} uses drawBagPanel`);
    }
    // and each filters by the same tabs
    for (const f of ['screens/characterSummary/characterSummaryController.js', 'screens/shop/shopController.js', 'screens/trade/tradeController.js']) {
        assert.ok(/filterBag\(/.test(src(f)) && /bagTabs\(/.test(src(f)), `${f} filters by the bag tabs`);
    }
});

test('every Back button is in the standard bottom-left corner', () => {
    const scene = src('engine/sceneManager.js');
    const table = scene.slice(scene.indexOf('const SHARED_BACK_BUTTON'), scene.indexOf('};', scene.indexOf('const SHARED_BACK_BUTTON')));
    for (const line of table.split('\n').filter(l => l.includes(':'))) assert.match(line, /:\s*null,?\s*$/, `shared Back: ${line.trim()}`);
    assert.ok(scene.includes('const box = UITheme.backButtonBox();'));
    // the screens that draw their own Back (or Cancel) put it there too
    for (const [f, re] of [
        ['screens/saves/savesController.js', /id: 'btn_back', \.\.\.UITheme\.backButtonBox\(\)/],
        ['screens/settings/settingsController.js', /id: 'btn_done', label: 'Back', \.\.\.UITheme\.backButtonBox\(\)/],
        ['screens/multiplayer/multiplayerController.js', /const back = UITheme\.backButtonBox\(\)/],
        ['screens/trade/tradeController.js', /add\('btn_cancel', 'Cancel', back\.x, back\.y/],
        ['screens/levelUp/levelUpRenderer.js', /UITheme\.backButtonBox\(\)/],
    ]) assert.match(src(f), re, f);
    const box = UITheme.backButtonBox();
    assert.deepEqual([box.x, box.y, box.w, box.h], [48, 1080 - 48 - 60, 240, 60], 'one size for Back (smaller than the old 300 x 76)');
    assert.equal(UITheme.buttonH, box.h, 'and the menu screens\' other buttons are as tall');
});
