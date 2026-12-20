// The character sheet's left column: Stats, Insight (each element's rank) and Skills (an icon grid with the full card on hover). The old Item
// tab is gone: the tooltips already show an item's details.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { InsightPanel } from '../../frontend/src/screens/characterSummary/components/insightPanel.js';
import { INSIGHT_ELEMENTS } from '../../shared/abilities/insights.js';

const src = (p) => fs.readFileSync(new URL('../../frontend/src/screens/characterSummary/' + p, import.meta.url), 'utf8');

test('the tabs are Stats, Insight and Skills; V cycles through them', () => {
    const r = src('characterSummaryRenderer.js');
    assert.match(r, /drawTab\("INSIGHT", x \+ tabW, viewMode === 'INSIGHT', 'TAB_INSIGHT'\)/);
    assert.doesNotMatch(r, /drawTab\("ITEM"/, 'no Item tab');
    assert.doesNotMatch(r, /ItemDetailPanel/);
    assert.ok(!fs.existsSync(new URL('../../frontend/src/screens/characterSummary/components/itemDetailPanel.js', import.meta.url)));
    const c = src('characterSummaryController.js');
    assert.match(c, /'TAB_INSIGHT': \(\) => this\.setViewMode\('INSIGHT'\)/);
    assert.match(c, /this\.viewMode === 'STATS'\) this\.viewMode = 'INSIGHT'/);
    assert.match(c, /ABILITY_\|INSIGHT_/, 'a skill or an Insight under the mouse keeps its card');
});

test('the Insight tab names every element', () => {
    assert.equal(INSIGHT_ELEMENTS.length, 9);
    for (const el of INSIGHT_ELEMENTS) assert.ok(InsightPanel.nameOf(el).length > 2, el);
    assert.equal(InsightPanel.nameOf('fire'), 'Fire');
});

test('the Skills tab is a grid of icons in bag slots, with the full card on hover', () => {
    const a = src('components/abilitiesPanel.js');
    assert.match(a, /BAG_SLOT/);
    assert.match(a, /id = `ABILITY_\$\{i\}`/);
    assert.match(a, /drawHover\(/);
    assert.match(src('characterSummaryRenderer.js'), /this\.abilitiesPanel\.drawHover\(/);
});
