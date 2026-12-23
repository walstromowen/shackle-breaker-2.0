import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { gameState } from '../../shared/core/gameState.js';

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');

test('an encounter has the painting of its place behind it: its own cell, else where the party stands, at this hour', () => {
    const asked = [];
    const wm = { getBiomeAt: (c, r) => { asked.push([c, r]); return { getBattleBackground: (h) => `bg@${h}` }; } };
    gameState.player.col = 3; gameState.player.row = 4;
    const was = gameState.world.time; gameState.world.time = 20 * 60;
    assert.equal(EncounterLogic.placeBackground(wm, { col: 8, row: 9 }), 'bg@20');
    assert.equal(EncounterLogic.placeBackground(wm, {}), 'bg@20');
    gameState.world.time = was;
    assert.deepEqual(asked, [[8, 9], [3, 4]]);
    assert.equal(EncounterLogic.placeBackground(null), null);
    assert.equal(EncounterLogic.placeBackground({ getBiomeAt: () => null }), null);
});

test('every biome has a painting for every hour, and every stage that names its own names a real one', () => {
    for (const [id, b] of Object.entries(BIOME_DEFINITIONS))
        for (const t of ['day', 'dusk', 'night']) assert.match(main, new RegExp(`\\b${b.battleBackgrounds?.[t]}:`), `${id} by ${t}`);
    let named = 0;
    for (const d of Object.values(encounterDefinitions))
        for (const s of Object.values(d.stages || {})) if (s && s.background) { named++; assert.match(main, new RegExp(`\\b${s.background}:`)); }
    assert.ok(named >= 2);
});
