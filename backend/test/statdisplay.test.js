import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STATS, ATTRIBUTES, COMBAT_STATS, DAMAGE_TYPES, statName, typeName, formatStat, damageRows, choiceLabel } from '../../frontend/src/ui/statDisplay.js';
import { ATTRIBUTE_ICONS, STAT_ICONS, TYPE_ICONS } from '../../frontend/src/ui/statIcons.js';

const src = (f) => fs.readFileSync(new URL(`../../frontend/src/${f}`, import.meta.url), 'utf8');

test('every attribute, combat stat and damage type has a name, and an icon of its own table', () => {
    assert.deepEqual(ATTRIBUTES.map(statName), ['Vigor', 'Strength', 'Dexterity', 'Intelligence', 'Attunement']);
    for (const id of ATTRIBUTES) assert.ok(ATTRIBUTE_ICONS[id], `${id} has an icon`);
    for (const id of COMBAT_STATS) assert.ok(STATS[id] && STATS[id].name, `${id} has a name`);
    for (const t of DAMAGE_TYPES) { assert.ok(TYPE_ICONS[t], `${t} has an icon`); assert.ok(typeName(t).length > 2); }
    assert.ok(Object.keys(STAT_ICONS).length);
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
