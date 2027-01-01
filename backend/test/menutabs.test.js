// The game menu: the overworld's Menu button (or Esc) opens Party, and a row of tabs on every menu screen reaches the others.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iconCell } from '../../frontend/src/ui/statIcons.js';
import fs from 'node:fs';
import { SCREEN_FRAME } from '../../frontend/src/ui/screenLayout.js';
import { MENU_TABS, MENU_ICON, MENU_BAR, MenuHub, menuTop, menuTabFor, stepMenuTab, menuTabRects, menuTabNeed, pulseLevel, PULSE_SECONDS } from '../../frontend/src/ui/menuTabs.js';

const src = (p) => fs.readFileSync(new URL('../../frontend/src/' + p, import.meta.url), 'utf8');

test('seven tabs, in one row across the top of a 1920-wide screen, each with its own icon', () => {
    assert.deepEqual(MENU_TABS.map(t => t.id), ['party', 'character', 'levelup', 'journal', 'map', 'crafting', 'system']);
    assert.ok(MENU_TABS.every(t => iconCell(t.id, MENU_ICON)?.size === MENU_ICON), 'drawn for the size the tab shows it at');
    assert.equal(new Set(MENU_TABS.map(t => { const c = iconCell(t.id, MENU_ICON); return `${c.col},${c.row}`; })).size, MENU_TABS.length, 'no two tabs share an icon');
    for (const tab of MENU_TABS) {
        const rects = menuTabRects(1920, tab.id);
        assert.equal(rects[0].x, SCREEN_FRAME.x, `the row starts flush with ${tab.id}'s left panel`);
        assert.equal(rects.at(-1).x + rects.at(-1).w, SCREEN_FRAME.right, `and ends flush with its right panel`);
        for (const r of rects) assert.ok(r.y + r.h <= MENU_BAR.bottom, 'above where the screens start');
        for (let i = 1; i < rects.length; i++) assert.ok(rects[i].x >= rects[i - 1].x + rects[i - 1].w, 'no overlap');
        const ws = rects.map(r => r.w);
        assert.ok(Math.max(...ws) - Math.min(...ws) <= 1, `every tab the same width on ${tab.id}: ${ws}`);
        // CHARACTER is 166 px wide in the 500 30px Barlow tab font: its icon and label fit the narrowest share at full size
        const need = menuTabNeed(MENU_TABS[1], () => 166);
        assert.ok(need <= Math.min(...ws), `CHARACTER needs ${need}, tabs are ${Math.min(...ws)}`);
    }
    // the highlight on a tab that wants attention fades in and out slowly
    assert.ok(pulseLevel(0) < 0.01);
    assert.ok(pulseLevel(PULSE_SECONDS * 500) > 0.99);
    assert.ok(PULSE_SECONDS >= 2);
});

test('Tab and Shift+Tab step round the tabs', () => {
    assert.equal(stepMenuTab('party', 1), 'character');
    assert.equal(stepMenuTab('system', 1), 'party');
    assert.equal(stepMenuTab('party', -1), 'system');
});

test('only the menu screens show the tabs: not a fight picking a fighter, a workshop at a station or the saves screen from the title', () => {
    assert.equal(menuTabFor('party', { partyMode: 'DEFAULT' }), 'party');
    assert.equal(menuTabFor('party', { partyMode: 'BATTLE_SELECT' }), null);
    assert.equal(menuTabFor('workshop', { station: 'any' }), 'crafting');
    assert.equal(menuTabFor('workshop', { station: 'anvil' }), null);
    assert.equal(menuTabFor('saves', { savesMode: 'game' }), 'system');
    assert.equal(menuTabFor('saves', { savesMode: 'title' }), null);
    assert.equal(menuTabFor('character_summary'), 'character');
    assert.equal(menuTabFor('level_up'), 'levelup', 'Level Up is a tab (open even with no points to spend)');
    assert.equal(menuTabFor('world_map'), 'map');
    assert.equal(menuTabFor('shop'), null);
    MenuHub.active = false;
    assert.equal(menuTop(), 0, 'screens keep their own top when the menu is not open');
    MenuHub.active = true;
    assert.equal(menuTop(), MENU_BAR.bottom);
    MenuHub.active = false;
});

test('the overworld has one Menu button (no dropdown) and the scene manager draws the tabs and takes Tab', () => {
    const ow = src('screens/overworld/overworldController.js');
    assert.ok(!ow.includes('dropdownHitboxes'), 'no dropdown of menu buttons');
    assert.match(ow, /case 'btn_menu_toggle':\s+this\.openMenu\('party'\)/);
    assert.match(ow, /code === MENU_KEYS\.toggle[^\n]+this\.openMenu\('party'\)/, 'Esc opens Party');
    const sm = src('engine/sceneManager.js');
    assert.match(sm, /this\._drawMenuTabs\(\);\s+this\._drawSharedBackButton\(\);/);
    assert.match(sm, /e\.code === 'Tab' && this\._menuTab\(\)/);
    assert.match(sm, /if \(data && data\.menuTab\) run\(\);/, 'a tab switches screens without the fade');
    assert.match(src('engine/UIInteractionManager.js'), /hit && hit\.sharedAction/);
    // every menu screen starts under the tabs while the menu is open
    for (const f of ['screens/journal/journalController.js', 'screens/worldMap/worldMapController.js', 'screens/saves/savesController.js',
        'screens/characterSummary/characterSummaryRenderer.js', 'screens/party/partyRenderer.js', 'screens/workshop/workshopRenderer.js']) {
        assert.match(src(f), /menuTop\(\)/, f);
    }
});

test('the Level Up tab: its own icon on the sheet, opens with or without points, Back goes to the world and Q / E change character', () => {
    const sm = src('engine/sceneManager.js');
    assert.match(sm, /case 'levelup': \{/);
    assert.match(sm, /scene: 'level_up', data: \{ memberIndex: i, character: members\[i\], returnScene: 'overworld'/);
    assert.match(sm, /pulse\.add\('levelup'\)/, 'the tab glows while a point waits');
    const lu = src('screens/levelUp/levelUpController.js');
    assert.match(lu, /KeyQ: 'PREV_MEMBER', KeyE: 'NEXT_MEMBER'/);
    assert.match(lu, /if \(this\.fromMenuTab\) events\.emit\('CHANGE_SCENE', \{ scene: 'overworld' \}\)/);
    assert.match(src('screens/levelUp/levelUpRenderer.js'), /menuTop\(\)/);
    const commit = lu.slice(lu.indexOf('    commitPoints() {'), lu.indexOf('    cancelAndReturn() {'));
    assert.ok(commit.length > 100 && !/cancelAndReturn|_goBack|CHANGE_SCENE/.test(commit), 'confirming leaves the screen up, wherever it was opened from');
});

test('the tab row takes the arrow keys / WASD: Up from the top of a screen reaches it, Left / Right pick, Enter opens, Down goes back', () => {
    const sm = src('engine/sceneManager.js');
    assert.match(sm, /if \(this\._menuRowKey\(e, activeController\)\) return;/, 'the row has the keys first while it is selected');
    assert.match(sm, /const step = \{ ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 \}\[e\.code\]/);
    assert.match(sm, /e\.code === 'ArrowUp' \|\| e\.code === 'KeyW'/);
    assert.match(sm, /e\.code === 'ArrowDown' \|\| e\.code === 'KeyS'/);
    assert.match(sm, /tab === 'map'/, 'not on the map, whose keys pan it');
    assert.match(sm, /_typingName\(controller\)/, 'not while a name is being typed');
    assert.match(sm, /focusId = this\._menuRow \? `menutab_\$\{this\._menuRow\}`/, 'the selected tab is drawn focused');
    assert.match(sm, /controller\.inputMode === 'mouse'\) this\._menuRow = null/, 'the mouse takes over from the row');
});

test('every menu tab has the smoke background and panels from y 88 to 936', async () => {
    // the System tab draws the title art only when opened from the title screen
    assert.match(src('screens/saves/savesRenderer.js'), /if \(state\.mode === 'title'\) \{\s*drawTitleStage\([^\n]*\n[^\n]*\n\s*\} else \{\s*ui\.clearScreen/);
    MenuHub.active = true;
    try {
        const { WorkshopRenderer } = await import('../../frontend/src/screens/workshop/workshopRenderer.js').catch(() => ({}));
        if (WorkshopRenderer) {
            for (const p of Object.values(WorkshopRenderer.panels(1920, 1080))) assert.deepEqual([p.y, p.y + p.h], [88, 936]);
        } else {
            assert.match(src('screens/workshop/workshopRenderer.js'), /bottom = menu \? 936/);
        }
        const { VIEW, fitView } = await import('../../frontend/src/screens/worldMap/worldMapController.js').catch(() => ({}));
        if (fitView) { fitView(); assert.deepEqual([VIEW.y, VIEW.y + VIEW.h], [88, 936], 'the map fills the same panel as the others'); }
        else assert.match(src('screens/worldMap/worldMapController.js'), /menu \? 88 : 48[\s\S]*menu \? 936 : 924/);
    } finally { MenuHub.active = false; }
});
