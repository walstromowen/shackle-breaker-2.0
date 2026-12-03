// backend/test/effectsheets.test.js: `npm test`. Every battle effect sheet an animation draws is a PixelLab animation (tools/art/abilityEffectSheets.py):
// one row of eight 64 px frames in frontend/src/assets/abilityAnimations/, its frames kept in tools/art/sources/spell_fx/<sheet>/, and every spawn,
// travel or stream of it names frames: 8 so the whole animation plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BattleAnimationDefinitions as B } from '../../shared/battle/animation/battleAnimationDefinition.js';

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const fileOf = (key) => (main.match(new RegExp(`\\b${key}: '\\./assets/abilityAnimations/([\\w]+)\\.png'`)) || [])[1];
// (a few draw a cell of an item sheet instead, an item icon as the projectile: those are not effect sheets)
const sprites = Object.entries(B).flatMap(([id, d]) => (d.vfx || []).filter(v => v.config && v.config.sheetKey && fileOf(v.config.sheetKey)).map(v => [id, v.config]));

test('every sheet an animation draws is an 8-frame row of 64 px frames, with its PixelLab frames kept', () => {
    const keys = [...new Set(sprites.map(([, c]) => c.sheetKey))];
    assert.ok(keys.length > 60);
    for (const key of keys) {
        const file = fileOf(key);
        const png = fs.readFileSync(new URL(`../../frontend/src/assets/abilityAnimations/${file}.png`, import.meta.url));
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [512, 64], `${file}.png: eight 64 px frames`);
        const src = new URL(`../../tools/art/sources/spell_fx/${file}/`, import.meta.url);
        assert.ok(fs.existsSync(src) && fs.readdirSync(src).filter(f => f.endsWith('.png')).length >= 8, `${file}: its PixelLab frames`);
    }
});

test('every spawn, travel or stream of an effect sheet plays all eight frames', () => {
    for (const [id, c] of sprites) assert.equal(c.frameCount, 8, `${id}: ${c.sheetKey} names frames: 8`);
});
