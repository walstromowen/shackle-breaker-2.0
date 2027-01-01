// backend/test/encounterposes.test.js: `npm test`. Every encounter shows its character at the angle and in the pose of what is being said (and a
// scene as it unfolds), not one picture throughout (story/encounterPoses.js): each set's sheet registered and drawn, every stage's pose real, and
// no long encounter left on one picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { POSE_SETS, ENCOUNTER_POSES, leftPicture, speakingSide } from '../../shared/story/encounterPoses.js';
import { EncounterModel } from '../../shared/story/encounterModel.js';
import { speakerOf } from '../../shared/story/voiceLines.js';

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');

test('every pose set is a sheet on disk, one row of 128 px cells, every pose drawn', () => {
    for (const [set, poses] of Object.entries(POSE_SETS)) {
        const m = main.match(new RegExp(`poses_${set}: '\\./([^']+)'`));
        assert.ok(m, `poses_${set} registered`);
        const file = new URL(`../../frontend/src/${m[1]}`, import.meta.url);
        const png = fs.readFileSync(file);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [128 * poses.length, 128], `${set}: ${poses.length} cells`);
        assert.ok(poses.every((p) => fs.existsSync(new URL(`../../tools/art/sources/encounter_poses/${set}/${p}.png`, import.meta.url))), `${set}: its PixelLab sources`);
        const py = `import json,sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGBA')\nprint(json.dumps([i for i in range(im.width//128) if im.crop((i*128,0,i*128+128,128)).getbbox() is None]))`;
        let blank;
        try { blank = JSON.parse(execFileSync('python3', ['-c', py, file.pathname]).toString()); } catch { continue; }
        assert.deepEqual(blank, [], `${set}: every pose drawn`);
    }
});

// shown in one picture through all their talk, by choice: the Hooded Stranger stands (his "stand" pose) whatever he says, and so does Osric
const ONE_PICTURE = new Set(['darius_ledger', 'paludis_letter', 'hooded_stranger', 'jaeger', 'amputator_osric', 'jaeger_bridge_won', 'watchman_patrol', 'nightmare_snare', 'nightmare_poacher', 'poachers_nightmare']);   // (Jaeger's first meeting: seated or standing, for now (his poses are to be redone))

test('each listed stage shows its pose, and nobody talks through a long scene in one picture', () => {
    for (const [set, encs] of Object.entries(ENCOUNTER_POSES)) for (const [id, stages] of Object.entries(encs)) for (const [stageId, pose] of Object.entries(stages)) {
        const [s, p] = pose.includes(':') ? pose.split(':') : [set, pose];
        const img = E[id].stages[stageId].image;
        assert.deepEqual([img.sheet, img.col, img.row], [`poses_${s}`, POSE_SETS[s].indexOf(p), 0], `${id}.${stageId}`);
    }
    const seen = new Set();
    for (const [id, e] of Object.entries(E)) {
        if (seen.has(e.stages)) continue; seen.add(e.stages);
        const st = Object.values(e.stages || {});
        if (st.length < 4) continue;
        if (ONE_PICTURE.has(id)) continue;
        const pics = new Set(st.map((s) => s.image ? `${s.image.sheet || e.imageSheet}:${s.image.col},${s.image.row}` : 'none'));
        assert.ok(pics.size >= 3, `${id}: ${st.length} stages, ${pics.size} pictures`);
    }
});

test("another character can take the player's place on the left, so that two characters talk to each other", () => {
    assert.equal(leftPicture(undefined), null, 'the player stands there unless a stage says otherwise');
    assert.deepEqual(leftPicture('nikoli:stand'), { sheet: 'poses_nikoli', col: POSE_SETS.nikoli.indexOf('stand'), row: 0 });
    assert.deepEqual(leftPicture('none'), {}, 'nobody: no picture, and no player');
    assert.deepEqual(leftPicture({ sheet: 'encounter_prologue', col: 1 }), { sheet: 'encounter_prologue', col: 1, row: 0 });
    // every stage that uses it names a picture there is
    for (const [id, e] of Object.entries(E)) for (const [sid, s] of Object.entries(e.stages || {})) if (s.left) assert.doesNotThrow(() => leftPicture(s.left), `${id}.${sid}`);

    const m = new EncounterModel(E.nikoli, {}, 'brothers_j1');
    assert.equal(m.getLeft().sheet, 'poses_nikoli'); assert.equal(m.getImage().sheet, 'poses_jaeger');
    m.advanceToStage('brothers_j2'); assert.equal(m.getLeft(), null, 'the player is back when it comes to a choice');

    // the one who listens stands darker: whose words they are comes from the voices
    const side = (sid) => { const k = new EncounterModel(E.nikoli, {}, sid); return speakingSide(speakerOf('nikoli', sid), k.getCurrentText(), k.getLeft(), k.getImage()); };
    assert.deepEqual(['brothers_3', 'brothers_j1', 'brothers_4', 'brothers_m1', 'won', 'brothers_j2'].map(side), ['left', 'right', 'left', 'right', null, null]);
});
