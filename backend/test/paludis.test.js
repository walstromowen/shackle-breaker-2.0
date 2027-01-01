// backend/test/paludis.test.js: `npm test`. Vicus Paludis (shared/world/paludis.js): the walled town in the Marionette Forest, the hooded man's camp south of it, his scene in
// the tent, and the two ways in: storming the gate (wave by wave) or slipping through the breach past the watch; Darius at the altar in the mansion at its heart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { layPaludis, paludisPlan, paludisMode, paludisObjectAt, inPaludis, PALUDIS } from '../../shared/world/paludis.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { paludisWave } from '../../shared/story/storyAmbush.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { resetWorldForNewGame } from '../../shared/core/gameState.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const results = (d) => d.outcomes.flatMap((o) => o.results);

test('the town: every door, every street and every man of the watch can be walked to, from the gate and from the breach', () => {
    for (let seed = 1; seed <= 24; seed++) {
        const t = layPaludis(seed * 7919), blocked = new Set();
        for (const [key, id] of t.objects) {
            const d = D[id]; assert.ok(d, id);
            if (!d.isSolid) continue;
            const [x, y] = key.split(',').map(Number);
            for (const h of d.hitboxes || [d.hitbox || { xOffset: 0, yOffset: 0, w: 1, h: 1 }]) for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) blocked.add(`${x + h.xOffset + i},${y + h.yOffset + j}`);
        }
        for (const way of ['gate', 'breach']) {
            const shut = new Set(blocked);
            if (way === 'breach') { t.breach.cells.forEach((c) => shut.delete(c)); shut.add('-1,38'); shut.add('0,38'); }   // (spikes across the gateway)
            const seen = new Set(['-36,71']), q = [[-36, 71]];   // from the tent's door
            while (q.length) {
                const [x, y] = q.pop();
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const X = x + dx, Y = y + dy, c = `${X},${Y}`;
                    if (seen.has(c) || shut.has(c) || X < -54 || X > 53 || Y < -44 || Y > 78 || (Y > 43 && !t.ground.has(c))) continue;
                    seen.add(c); q.push([X, Y]);
                }
            }
            const doors = [...t.objects].filter(([, id]) => /DOOR/.test(id) && !/TENT/.test(id)).map(([c]) => c.split(',').map(Number));
            assert.ok(doors.length >= 40, `${seed}: ${doors.length} houses, far more than a village's`);
            for (const [x, y] of doors) assert.ok(seen.has(`${x},${y + 1}`), `${seed} ${way}: the door at ${x},${y}`);
            for (const [x, y] of t.patrols) assert.ok(seen.has(`${x},${y}`) && t.inBox(x, y), `${seed} ${way}: the patrol at ${x},${y}`);
        }
        assert.ok(t.patrols.length >= 12, `${seed}: ${t.patrols.length} on their rounds`);
        assert.ok(t.objects.get(`${PALUDIS.MANSION.x},${PALUDIS.MANSION.y}`) === 'PALUDIS_MANSION');
    }
});

function found(seed, ...flags) {
    gameState.seed = seed; resetWorldForNewGame();
    const w = gameState.world;
    w.isInterior = false; w.mapMarkers = []; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    Object.assign(gameState.player, { col: 0, row: 0 });
    for (const f of flags) w.changes[`story:${f}`] = true;
    return new WorldManager();
}
const flag = (wm, ...flags) => { for (const k of Object.keys(gameState.world.changes)) if (k.startsWith('story:paludis')) delete gameState.world.changes[k]; for (const f of flags) gameState.world.changes[`story:${f}`] = true; wm.noticePaludis(); };
const keeping = (fn) => { const k = { seed: gameState.seed, m: gameState.milestones, q: gameState.quests, p: { ...gameState.player }, w: { ...gameState.world } }; try { quiet(fn); } finally { gameState.seed = k.seed; gameState.milestones = k.m; gameState.quests = k.q; Object.assign(gameState.player, k.p); Object.assign(gameState.world, k.w); } };

test('founded in the Marionette Forest once the knight is dead, the same place for everyone; the hooded man has left his workshop for the tent of the camp', () => keeping(() => {
    const wm = found(777), w = gameState.world;
    assert.equal(wm.noticePaludis(), null, 'not before');
    w.strangerHome = '0_0';
    assert.equal(InteriorFactory.workshopResident('0_0'), 'HOODED_STRANGER_NPC');
    w.changes['story:stranger_to_altar'] = true; QuestModel.startQuest(gameState, 'shackled_altar');
    const at = wm.travelSpot('PALUDIS_CAMP'), town = paludisPlan();
    assert.ok(town && w.paludis);
    assert.deepEqual(at, [town.tentDoor[0], town.tentDoor[1] + 2], 'put down before his tent');
    for (const [c, r] of [at, town.gateway, town.mansionDoor]) assert.equal(wm.getBiomeAt(c, r).id, 'MARIONETTE_FOREST');
    wm.ensureChunkLoaded(...at); assert.ok(!wm.getSolidObjectAt(...at));
    assert.equal(InteriorFactory.workshopResident('0_0'), null, 'his old workshop is empty');
    assert.equal(InteriorFactory.workshopResident(town.tentDoor.join('_'), 'MARIONETTE_FOREST', 'TENT_WORKSHOP'), 'HOODED_STRANGER_NPC');
    wm.noticePaludis();
    assert.ok(getMarkers().some((m) => m.col === town.tentDoor[0] && m.row === town.tentDoor[1] && m.color === 'gold'), 'pinned');
    const kept = w.paludis; const again = new WorldManager(); again.noticePaludis(); assert.equal(w.paludis, kept, 'once');
    // Darius dead: he is gone on to the desert, and the pins are off
    w.changes['story:darius_slain'] = true; wm.noticePaludis();
    assert.equal(InteriorFactory.workshopResident(town.tentDoor.join('_')), null);
    assert.ok(!getMarkers().some((m) => m.color === 'gold'));
}));

test('the ground of the town is the town\'s: what stands there is what was laid out, on level ground, and it stands as the player has chosen', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar'); gameState.world.strangerHome = '0_0';
    const town = wm.noticePaludis(), [gc, gr] = town.gateway, [bc, br] = town.breachAt;
    const load = (c, r) => { for (const [x, y] of [[0, 0], [-16, 0], [16, 0], [0, 16], [0, -16]]) wm.ensureChunkLoaded(c + x, r + y); };
    const walk = (c, r) => { load(c, r); return !wm.getSolidObjectAt(c, r); };
    for (let y = -38; y <= 37; y += 3) for (let x = -48; x <= 47; x += 3) if (town.inWalls(town.c + x, town.r + y)) assert.ok([1, 2].includes(wm.getTileAt(town.c + x, town.r + y)), 'no cliff, no water');
    assert.equal(paludisMode(), 'shut');
    assert.ok(!walk(gc, gr + 1), 'the gateway is barred'); assert.ok(!walk(bc, br), 'the wall is whole');
    flag(wm, 'paludis_storm');
    assert.ok(walk(gc, gr + 1) && walk(gc, gr), 'the gate open'); assert.ok(!walk(bc, br));
    const patrols = () => town.patrols.map(([x, y]) => { load(town.c + x, town.r + y); return paludisObjectAt(town.c + x, town.r + y); }).filter((id) => /_PATROL$/.test(id || ''));
    assert.equal(patrols().length, 0, 'nobody in the streets: they are waiting');
    flag(wm, 'paludis_sneak');
    assert.ok(!walk(gc, gr + 1)); assert.ok(walk(bc, br), 'the breach');
    assert.equal(patrols().length, town.patrols.length); assert.deepEqual([...new Set(patrols())].sort(), ['LEGIONARY_PATROL', 'WATCHMAN_PATROL']);
    // one of the watch killed stays dead
    const [px, py] = town.patrols[0], pc = town.c + px, pr = town.r + py; load(pc, pr);
    wm.modifyWorld(pc, pr, null); wm.noticePaludis(); assert.equal(wm._getRawProceduralId(pc, pr), null);
    assert.ok(inPaludis(gc, gr) && !inPaludis(town.c + 200, town.r));
}));

test('in the tent, in his own words: the orders, the seal, the decree, the town, and the player chooses how to go in', () => {
    const S = E.hooded_stranger.stages, said = [];
    let at = 'camp_meet';
    while (S[at].decisions.length === 1) { said.push(S[at].text); at = results(S[at].decisions[0]).at(-1).payload.stageId; }
    said.push(S[at].text);
    for (const [i, re] of [/You made it\. Good, we have much to discuss/, /execution of anyone found escaping the prison convoys/, /signed by Darius the Groveler himself/, /Listen to this/,
        /hereby decree that all accursed .* brought to Vicus Paludis, where I will interrogate them personally/, /why we are here, at Vicus Paludis/, /center of an ongoing massacre/, /choose how to proceed/].entries()) assert.match(said[i], re);
    assert.equal(said.length, 8);
    assert.deepEqual(S[at].decisions.map((d) => d.text), ['Storm the gate.', 'Sneak in.']);
    for (const [i, id] of ['paludis_storm', 'paludis_sneak'].entries()) {
        const rs = results(S[at].decisions[i]);
        assert.ok(rs.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === id));
        assert.ok(rs.some((r) => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_altar'), 'which gives Darius');
        assert.equal(rs.at(-1).payload.stageId, 'camp_go');
    }
    assert.match(S.camp_go.text, /Meet me in the sands/);
});

test('the storming: two waves at the gate, one in the square, one before the doors, each once and in that order', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar'); gameState.world.strangerHome = '0_0';
    const town = wm.noticePaludis(), [gc, gr] = town.gateway, door = [town.mansionDoor[0], town.mansionDoor[1] + 2], square = [town.c + PALUDIS.SQUARE.x0, town.r + 12];
    assert.equal(paludisWave(gc, gr + 2), null, 'only when it is stormed');
    flag(wm, 'paludis_sneak'); assert.equal(paludisWave(...square), null);
    flag(wm, 'paludis_storm');
    assert.equal(paludisWave(gc, gr + 12), null); assert.equal(paludisWave(gc, gr + 3), 'paludis_gate');
    assert.equal(paludisWave(gc, gr + 2), null, 'turned away from: only on coming again'); paludisWave(gc, gr + 12); assert.equal(paludisWave(gc, gr + 3), 'paludis_gate');
    flag(wm, 'paludis_storm', 'paludis_gate_taken'); assert.equal(paludisWave(gc, gr), null); assert.equal(paludisWave(...square), 'paludis_square');
    flag(wm, 'paludis_storm', 'paludis_gate_taken', 'paludis_square_taken'); assert.equal(paludisWave(...square), null); assert.equal(paludisWave(...door), 'paludis_steps');
    flag(wm, 'paludis_storm', 'paludis_gate_taken', 'paludis_square_taken', 'paludis_steps_taken'); assert.equal(paludisWave(...door), null);
    // the fights: three at a time, no running once they are on, and each leads to what takes the place
    const fight = (id) => Object.values(E[id].stages).flatMap((s) => s.decisions).flatMap((d) => results(d)).find((r) => r.type === 'START_BATTLE').payload;
    let fought = 0;
    for (const [id, won] of [['paludis_gate', 'paludis_gate_2'], ['paludis_gate_2', 'paludis_gate_won'], ['paludis_square', 'paludis_square_won'], ['paludis_steps', 'paludis_steps_won']]) {
        const f = fight(id); fought += f.enemies.length;
        assert.ok(f.noEscape && f.bgm && f.enemies.length === 3 && f.enemies.every((e) => ['LEGIONARY', 'WATCHMAN'].includes(e.id)), id);
        assert.equal(f.afterVictory.encounterId, won); assert.ok(E[won]);
    }
    assert.equal(fought, 12);
    for (const [id, f] of [['paludis_gate_won', 'paludis_gate_taken'], ['paludis_square_won', 'paludis_square_taken'], ['paludis_steps_won', 'paludis_steps_taken']]) assert.ok(results(E[id].stages.won.decisions[0]).some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === f));
}));

test('the mansion: the altar at the head of its hall, open floor before it, and the door in reach of everything', () => {
    for (let s = 1; s <= 20; s++) {
        const hall = quiet(() => InteriorFactory.create(s * 7919, 'MANSION_INTERIOR', `${s}_1`)), F = hall.furniture;
        const altar = [...F.items].find(([, id]) => /^MYSTERIOUS_ALTAR/.test(id));
        assert.ok(altar, `mansion ${s}`);
        const [c, r] = altar[0].split(',').map(Number);
        assert.equal(c, -1, 'facing the door');
        for (let y = r + 1; y <= r + 5; y++) for (let x = -3; x <= 3; x++) assert.ok(!F.solid.has(`${x},${y}`), `mansion ${s}: ${x},${y}`);
        assert.ok(F._connected(), `mansion ${s}`);
    }
});

test('the watch: seen from behind there are three ways past him, seen first there is the fight', () => {
    const P = D.WATCHMAN_PATROL.interaction;
    assert.deepEqual([P.id, P.seenId, P.sight], ['watchman_patrol', 'watchman_spots_you', 5]);
    const d = E.watchman_patrol.stages.unseen.decisions.filter((x) => x.type === 'skill_check');
    assert.deepEqual(d.map((x) => x.attribute), ['strength', 'dexterity', 'intelligence']);
    for (const x of d) assert.equal(x.failureOutcomes[0].results[0].payload.stageId, 'turned');
});
