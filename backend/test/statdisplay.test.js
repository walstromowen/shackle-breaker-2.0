import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STATS, ATTRIBUTES, COMBAT_STATS, DAMAGE_TYPES, statName, typeName, formatStat, damageRows, choiceLabel } from '../../frontend/src/ui/statDisplay.js';
import { DAMAGE_ICONS, drawInterfaceIcon, iconCell } from '../../frontend/src/ui/statIcons.js';
import { UITheme } from '../../frontend/src/ui/UITheme.js';
import { decodePng } from './pngDecode.js';

const src = (f) => fs.readFileSync(new URL(`../../frontend/src/${f}`, import.meta.url), 'utf8');

test('every attribute, combat stat and damage type has a name, and an icon on the interface sheet', () => {
    assert.deepEqual(ATTRIBUTES.map(statName), ['Vigor', 'Strength', 'Dexterity', 'Intelligence', 'Attunement']);
    for (const id of ATTRIBUTES) for (const size of [24, 32, 40]) assert.equal(iconCell(STATS[id].icon, size).size, size, `${id} is drawn for ${size} px`);
    for (const id of COMBAT_STATS) assert.ok(STATS[id]?.name && iconCell(STATS[id].icon, 24), `${id} has a name and an icon`);
    for (const t of DAMAGE_TYPES) { assert.ok(DAMAGE_ICONS.includes(t), `${t} has an icon`); assert.ok(typeName(t).length > 2); }
});

test('an interface icon is never resized: each has its own drawing in the middle of its cell, copied pixel for pixel to whole pixels', () => {
    const png = decodePng(new URL('../../frontend/src/assets/icons/ui_icons.png', import.meta.url));
    const asked = [['menu', 64], ...['party', 'character', 'journal', 'crafting', 'system', 'map', 'levelup'].map(n => [n, 40]), ['levelup', 28], ['journal', 28],
        ...Object.values(STATS).filter(s => s.icon).map(s => [s.icon, 24]), ...['atk', 'def', 'res', ...DAMAGE_ICONS].map(n => [n, 22]), ...ATTRIBUTES.flatMap(n => [[n, 34], [n, 40]])];
    for (const [name, size] of asked) {
        const c = iconCell(name, size);
        let x0 = 64, x1 = -1, y0 = 64, y1 = -1;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (png.px[((c.row * 64 + y) * png.w + c.col * 64 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        assert.ok(Math.max(w, h) >= c.size * 0.8 && Math.max(w, h) <= c.size + 4, `${name} at ${size}: ${w} x ${h} fills its ${c.size} px`);
        assert.ok(Math.abs(x0 + x1 - 63) <= 1 && Math.abs(y0 + y1 - 63) <= 1, `${name} is in the middle of its cell`);
    }
    const drawn = [];
    drawInterfaceIcon({ drawImage: (...a) => drawn.push(a.slice(1)) }, { get: () => ({}) }, 'vigor', 100.4, 50.25, 24);
    assert.deepEqual(drawn, [[0, 192, 64, 64, 80, 30, 64, 64]]);
    drawInterfaceIcon({ drawImage: () => assert.fail() }, null, 'vigor', 0, 0, 24);   // (no sheet: nothing)
});

test('a stat is written the same way wherever it stands', () => {
    assert.equal(formatStat('critMultiplier', 1.5), '150%');
    assert.equal(formatStat('critChance', 0.05), '5%');
    assert.equal(formatStat('accuracy', 100), '100%');
    assert.equal(formatStat('speed', 10), '10');
});

test('the damage table lists only the types with something in them, before or after a change', () => {
    const now = { attack: { fire: 3 }, defense: {}, resistance: { ice: 0.05 } };
    assert.deepEqual(damageRows(now).map(r => r.type), ['fire', 'ice']);
    assert.equal(damageRows(now)[1].res, 5, 'resistance in whole percents');
    const rows = damageRows(now, { attack: { fire: 4, dark: 1 }, defense: {}, resistance: { ice: 0.05 } });
    assert.deepEqual(rows.map(r => r.type), ['fire', 'ice', 'dark']);
    assert.equal(rows[0].next.atk, 4);
});

test('each damage type is written in the colour of its icon, and no two types share one', () => {
    const png = decodePng(new URL('../../frontend/src/assets/icons/ui_icons.png', import.meta.url)), C = UITheme.colors.types;
    const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const hue = ([r, g, b]) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d < 1 ? 0 : 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4); };
    for (const t of DAMAGE_ICONS.slice(3)) {   // (blunt, slash and pierce are bare steel)
        const c = iconCell(t, 24), want = hue(rgb(C[t]));
        let near = 0, all = 0;
        for (let i = 0; i < 4096; i++) {
            const o = ((c.row * 64 + (i >> 6)) * png.w + c.col * 64 + (i & 63)) * 4, p = [...png.px.subarray(o, o + 3)], hi = Math.max(...p);
            if (png.px[o + 3] < 200 || hi < 110 || (hi - Math.min(...p)) / hi < 0.15) continue;
            const d = Math.abs(hue(p) - want);
            all++;
            if (Math.min(d, 360 - d) <= 25) near++;
        }
        assert.ok(all > 15 && near / all >= 0.6, `${t}: ${near} of ${all} coloured pixels are near its colour`);
    }
    for (const a of DAMAGE_ICONS) for (const b of DAMAGE_ICONS) if (a < b) assert.ok(Math.hypot(...rgb(C[a]).map((v, i) => v - rgb(C[b])[i])) > 40, `${a} and ${b} can be told apart`);
});

test('an encounter\'s attribute tag is shown as the attribute\'s icon and full name; [ATN] and [ATT] are one attribute', () => {
    assert.deepEqual(choiceLabel('[DEX] Pick the lock.'), { attribute: 'dexterity', text: 'Dexterity: Pick the lock.' });
    assert.deepEqual(choiceLabel('[ATT] Speak.'), choiceLabel('[ATN] Speak.'));
    assert.deepEqual(choiceLabel('[Renounce] "Done."'), { attribute: null, text: '[Renounce] "Done."' });
    assert.deepEqual(choiceLabel('[Fireball] Burn the web.', { label: 'Fireball' }), { attribute: null, lead: 'Fireball:', text: 'Fireball: Burn the web.' });
    assert.equal(choiceLabel('[Healing Herb] [ATT] Treat the wound.', { label: 'Healing Herb' }).text, 'Healing Herb (Attunement): Treat the wound.');
    assert.deepEqual(choiceLabel('Leave.'), { attribute: null, text: 'Leave.' });
});

test('every screen with stats on it draws them through ui/statDisplay.js', () => {
    for (const f of ['screens/characterSummary/components/statsPanel.js', 'screens/characterSummary/components/equipmentPanel.js', 'screens/levelUp/levelUpRenderer.js',
        'screens/party/partyRenderer.js', 'screens/encounter/encounterRenderer.js', 'screens/battle/battleHUDRenderer.js', 'screens/characterCreator/characterCreatorRenderer.js',
        'screens/workshop/components/workshopDetailsRenderer.js', 'screens/journal/journalRenderer.js', 'ui/tooltipSystem.js']) {
        assert.match(src(f), /from '[./]*(ui\/)?statDisplay\.js'/, f);
    }
});
