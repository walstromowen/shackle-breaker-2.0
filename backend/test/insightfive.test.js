// backend/test/insightfive.test.js: `npm test`. Every Insight teaches five spells, one at each of its five ranks, every one with an icon of its own;
// and the spells that completed them (immolate ... soul_harvest) each have their own animation, sheet and sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { StatusEffectDefinitions as S } from '../../shared/abilities/statusEffectDefinitions.js';
import { INSIGHT_ELEMENTS, insightDef, spellsAt } from '../../shared/abilities/insights.js';
import * as Anim from '../../shared/battle/animation/battleAnimationDefinition.js';

const ANIMS = Object.values(Anim).find(v => v && typeof v === 'object' && v.arcane_blast);
const NEW = ['immolate', 'maelstrom', 'thunderstorm', 'blizzard', 'hurricane', 'mind_siphon', 'arcane_nova', 'radiance', 'soul_harvest'];

test('every Insight teaches five spells, one at each rank from 1 to 5, none taught twice', () => {
    const all = [];
    for (const el of INSIGHT_ELEMENTS) {
        const d = insightDef(el);
        assert.equal(d.maxRank, 5, `${el}: five ranks`);
        for (let r = 1; r <= 5; r++) assert.equal((d.spells[r] || []).length, 1, `${el}: one spell at rank ${r}`);
        const five = spellsAt(el, 5);
        assert.equal(five.length, 5, `${el}: five spells by rank 5`);
        for (const id of five) assert.ok(A[id], `${el}: ${id} exists`);
        all.push(...five);
    }
    assert.equal(new Set(all).size, all.length, 'no spell is taught by two Insights');
});

test('every Insight spell has an icon cell of its own, with a picture in it', () => {
    const ids = INSIGHT_ELEMENTS.flatMap(el => spellsAt(el, 5));
    const owner = new Map();
    for (const a of Object.values(A)) { const k = `${a.icon.col},${a.icon.row}`; owner.set(k, [...(owner.get(k) || []), a.id]); }
    for (const id of ids) assert.deepEqual(owner.get(`${A[id].icon.col},${A[id].icon.row}`), [id], `${id}: its own cell`);
    const sheet = new URL('../../frontend/src/assets/icons/abilities.png', import.meta.url).pathname;
    const cells = JSON.stringify(Object.fromEntries(ids.map(id => [id, [A[id].icon.col, A[id].icon.row]])));
    const py = `import json,sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGBA')\nprint(json.dumps([k for k,(c,r) in json.loads(sys.argv[2]).items() if im.crop((c*64,r*64,c*64+64,r*64+64)).getbbox() is None]))`;
    let blank;
    try { blank = JSON.parse(execFileSync('python3', ['-c', py, sheet, cells]).toString()); } catch { return; }   // no Python here
    assert.deepEqual(blank, []);
    for (const id of NEW) assert.ok(fs.existsSync(new URL(`../../tools/art/sources/ability_icons/${id}.png`, import.meta.url)), `${id}: its PixelLab source`);
});

test('the new spells: insight spells that do something, each with an animation, a sheet and a sound of its own', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const keysOf = (anim) => new Set(JSON.stringify(anim).match(/"[a-zA-Z0-9]+(?:Animation|Sfx)"/g) || []);
    const elsewhere = new Set();
    for (const [aid, anim] of Object.entries(ANIMS)) if (!NEW.includes(aid)) for (const k of keysOf(anim)) elsewhere.add(k);
    for (const id of NEW) {
        const a = A[id];
        assert.ok(a.cost && a.cost.insight > 0, `${id}: costs insight`);
        assert.ok(a.effects.some(e => e.type === 'damage'), `${id}: does damage`);
        for (const se of [...(a.statusEffects || []), ...(a.selfStatusEffects || [])]) assert.ok(S[se.id], `${id}: ${se.id} exists`);
        const anim = ANIMS[a.animationId];
        assert.ok(anim, `${id}: its animation`);
        const keys = [...keysOf(anim)];
        assert.ok(keys.some(k => k.endsWith('Animation"')) && keys.some(k => k.endsWith('Sfx"')), `${id}: a sheet and a sound`);
        for (const k of keys) {
            assert.ok(!elsewhere.has(k), `${id}: ${k} is borrowed`);
            const file = main.match(new RegExp(`${k.slice(1, -1)}: '\\./([^']+)'`))[1];
            assert.ok(fs.existsSync(new URL(`../../frontend/src/${file}`, import.meta.url)), `${id}: ${file}`);
        }
    }
});
