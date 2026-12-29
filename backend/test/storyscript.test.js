// backend/test/storyscript.test.js: `npm test`. The Word script the story is rewritten in (tools/storyScript.mjs) holds every screen of every story
// encounter once, each where the story has it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';

test('the story script has every screen of the story encounters, once', async () => {
    const root = new URL('../../', import.meta.url);
    const data = JSON.parse(execFileSync('node', ['tools/storyScript.mjs'], { cwd: root, maxBuffer: 1 << 26 }).toString());
    const ids = data.parts.flatMap((p) => p.chapters.flatMap((c) => c.scenes.flatMap((s) => s.screens.map((x) => x.id))));
    assert.equal(new Set(ids).size, ids.length, 'none twice');
    assert.deepEqual(data.left, [], 'a new screen that no chapter leads to: name it in MORE');
    const have = new Set(ids), dir = new URL('shared/story/encounters/story/', root), stages = new Set(ids.map((i) => E[i.split(' / ')[0]].stages));
    for (const f of fs.readdirSync(dir)) for (const e of Object.values(await import(new URL(f, dir)))) {
        if (!e || !e.stages || !e.id) continue;
        assert.ok(stages.has(E[e.id].stages), `${e.id} is in it`);   // (encounters that share their screens: once)
    }
    for (const id of new Set(ids.map((i) => i.split(' / ')[0]))) for (const sid of Object.keys(E[id].stages)) assert.ok(have.has(`${id} / ${sid}`), `${id} / ${sid}`);
    for (const p of data.pictures) assert.ok(p.file && fs.existsSync(p.file), `${p.name}: its picture`);
});
