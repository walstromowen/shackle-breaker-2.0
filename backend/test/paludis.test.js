// backend/test/paludis.test.js: `npm test`. Vicus Paludis (shared/world/paludis.js): the walled town in the Marionette Forest, the hooded man's camp south of it, his scene in
// the tent, the six houses searched for survivors and the governor's letter in each, the guards before his mansion, and the two ways in: storming it (rank by rank) or its cellar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { layPaludis, paludisPlan, paludisMode, paludisObjectAt, inPaludis, PALUDIS, PALUDIS_LETTERS, unsearchedHouses } from '../../shared/world/paludis.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { paludisWave } from '../../shared/story/storyAmbush.js';
import { QuestDefinitions as QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { resetWorldForNewGame } from '../../shared/core/gameState.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const results = (d) => d.outcomes.flatMap((o) => o.results);

test('the town: every door, every street and every man of the watch can be walked to, from the gate, past the guards before the mansion', () => {
    for (let seed = 1; seed <= 24; seed++) {
        const t = layPaludis(seed * 7919), blocked = new Set();
        for (const id of ['MARKET_WELL', 'MARKET_STALL_1', 'MARKET_STALL_3']) assert.ok([...t.objects.values()].includes(id), `${seed}: ${id} stands in the square`);
        for (const [key, id] of t.objects) {
            const d = D[id]; assert.ok(d, id);
            if (!d.isSolid) continue;
            const [x, y] = key.split(',').map(Number);
            for (const h of d.hitboxes || [d.hitbox || { xOffset: 0, yOffset: 0, w: 1, h: 1 }]) for (let j = 0; j < h.h; j++) for (let i = 0; i < h.w; i++) blocked.add(`${x + h.xOffset + i},${y + h.yOffset + j}`);
        }
        for (const at of t.guards.keys()) { assert.ok(!t.objects.has(at) && !blocked.has(at), `${seed}: a guard has the place at ${at} to himself`); blocked.add(at); }
        {
            const shut = blocked, way = 'gate';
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
            for (const [x, y] of doors) assert.equal(seen.has(`${x},${y + 1}`), t.objects.get(`${x},${y}`) !== 'PALUDIS_MANSION_DOOR', `${seed} ${way}: the door at ${x},${y} (the mansion's is out of reach while its guards stand)`);
            for (const [x, y] of PALUDIS.GUARDS.steps) shut.delete(`${x},${y}`);
            assert.ok(seen.has('-1,5') && ![[-1, 4], [-1, 3], [-1, 2]].some(([x, y]) => shut.has(`${x},${y}`)), `${seed}: and once they are gone, straight ahead`);
            for (const [x, y] of t.patrols) assert.ok(seen.has(`${x},${y}`) && t.inBox(x, y), `${seed} ${way}: the patrol at ${x},${y}`);
        }
        assert.ok(t.patrols.length >= 12, `${seed}: ${t.patrols.length} on their rounds`);
        // six houses can be gone into, all over the town, and the cellar lies beside the mansion, with some of the watch about it
        assert.equal(t.houses.length, PALUDIS_LETTERS); assert.equal(new Set(t.houses.map(String)).size, 6);
        assert.deepEqual([...t.objects].filter(([, id]) => id === 'PALUDIS_HOUSE_DOOR').map(([c]) => c).sort(), t.houses.map(String).sort());
        assert.ok(![...t.objects.values()].includes('HOUSE_DOOR_WOODEN'), 'no other');
        assert.ok(t.houses.some(([x]) => x < 0) && t.houses.some(([x]) => x > 0) && t.houses.some(([, y]) => y < 0) && t.houses.some(([, y]) => y > 0));
        const [cx, cy] = t.cellar; assert.equal(t.objects.get(`${cx},${cy}`), 'PALUDIS_CELLAR'); assert.ok(!blocked.has(`${cx},${cy}`) && !blocked.has(`${cx + 1},${cy}`));
        assert.ok([0, 1].some((d) => [[0, 1], [0, -1]].some(([a, b]) => !blocked.has(`${cx + d + a},${cy + b}`))));
        const near = t.patrols.map(([x, y]) => Math.abs(x - cx) + Math.abs(y - cy)); assert.ok(near.some((d) => d <= 18) && near.every((d) => d > 4), `${seed}: ${Math.min(...near)}`);
        assert.ok(t.patrols.every(([x, y]) => Math.abs(x - PALUDIS.MEET[0]) + Math.abs(y - PALUDIS.MEET[1]) > 12), 'nobody where the hooded man waits');
        assert.ok(!t.objects.has(String(PALUDIS.MEET)) && !blocked.has(String(PALUDIS.MEET)));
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
    const town = wm.noticePaludis(), [gc, gr] = town.gateway;
    const load = (c, r) => { for (const [x, y] of [[0, 0], [-16, 0], [16, 0], [0, 16], [0, -16]]) wm.ensureChunkLoaded(c + x, r + y); };
    const walk = (c, r) => { load(c, r); return !wm.getSolidObjectAt(c, r); };
    for (let y = -38; y <= 37; y += 3) for (let x = -48; x <= 47; x += 3) if (town.inWalls(town.c + x, town.r + y)) assert.ok([1, 2].includes(wm.getTileAt(town.c + x, town.r + y)), 'no cliff, no water');
    assert.equal(paludisMode(), 'shut');
    assert.ok(!walk(gc, gr + 1), 'the gateway is barred');
    flag(wm, 'paludis_storm');
    assert.ok(walk(gc, gr + 1) && walk(gc, gr), 'the gate open');
    const patrols = () => town.patrols.map(([x, y]) => { load(town.c + x, town.r + y); return paludisObjectAt(town.c + x, town.r + y); }).filter((id) => /_PATROL$/.test(id || ''));
    assert.equal(patrols().length, 0, 'nobody in the streets: they are waiting');
    flag(wm, 'paludis_sneak');
    const cellar = () => paludisObjectAt(...town.cellarAt); assert.ok(walk(gc, gr + 1)); assert.equal(cellar(), 'PALUDIS_CELLAR', 'the cellar open');
    assert.equal(patrols().length, town.patrols.length); assert.deepEqual([...new Set(patrols())].sort(), ['LEGIONARY_PATROL', 'WATCHMAN_PATROL']);
    // while the houses are searched a few of them are out, and the cellar is shut
    flag(wm, 'paludis_search'); assert.equal(paludisMode(), 'search'); assert.ok(walk(gc, gr + 1)); assert.equal(patrols().length, PALUDIS.SEARCH_PATROLS); assert.equal(cellar(), 'PALUDIS_CELLAR_SHUT');
    // the guards: before the mansion until they are beaten, rank by rank
    const guards = () => [...PALUDIS.GUARDS.square, ...PALUDIS.GUARDS.steps].map(([x, y]) => paludisObjectAt(town.c + x, town.r + y)).filter((id) => /^PALUDIS_GUARD_/.test(id || '')).length;
    assert.ok(guards() === 18 && guards() > 15, 'lots of them');
    for (const [fs, n] of [[[], 0], [['paludis_sneak'], 18], [['paludis_storm'], 18], [['paludis_storm', 'paludis_square_taken'], 8], [['paludis_storm', 'paludis_square_taken', 'paludis_steps_taken'], 0]]) { flag(wm, ...fs); assert.equal(guards(), n, String(fs)); }
    flag(wm, 'paludis_sneak');
    // one of the watch killed stays dead
    const [px, py] = town.patrols[0], pc = town.c + px, pr = town.r + py; load(pc, pr);
    wm.modifyWorld(pc, pr, null); wm.noticePaludis(); assert.equal(wm._getRawProceduralId(pc, pr), null);
    assert.ok(inPaludis(gc, gr) && !inPaludis(town.c + 200, town.r));
}));

test('in the tent, in his own words: the orders, the seal, the decree, the town, and the houses to be searched for anyone still alive', () => {
    const S = E.hooded_stranger.stages, said = [];
    let at = 'camp_meet';
    while (at !== 'camp_ask_2') { assert.equal(S[at].decisions.length, 1); said.push(S[at].text); at = results(S[at].decisions[0]).at(-1).payload.stageId; }
    said.push(S[at].text);
    for (const [i, re] of [/You made it\. Good, we have much to discuss/, /execution of anyone found escaping the prison convoys/, /signed by Darius the Groveler himself/, /Listen to this/,
        /hereby decree that all accursed .* brought to Vicus Paludis, where I will interrogate them personally/, /why we are here, at Vicus Paludis/, /center of an ongoing massacre/, /something I need to know/, /families in those houses.* bring them to me/].entries()) assert.match(said[i], re);
    assert.equal(said.length, 9);
});

test('he asks for survivors first; the letters read, he waits in the street, and there the way into the mansion is chosen', () => {
    const S = E.hooded_stranger.stages, asked = results(S.camp_ask_2.decisions[0]);
    assert.ok(asked.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === 'paludis_search')); assert.ok(asked.some((r) => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_altar'), 'which gives the houses');
    assert.deepEqual(QUESTS.shackled_altar.rewards.quests, ['paludis_survivors']); assert.deepEqual(QUESTS.paludis_survivors.rewards.quests, ['shackled8']);
    let at = 'quiet_met'; const said = [];
    while (!S[at].decisions.some((d) => /Storm/.test(d.text))) { said.push(S[at].text); at = results(S[at].decisions.at(-1)).at(-1).payload.stageId; }
    assert.equal(at, 'quiet_choice'); assert.match(said.join(' '), /Did you find anyone.*reads the letters.*told to keep them safe.*every blade he has left/);
    for (const [stage, then] of [['quiet_choice', ['quiet_go', 'quiet_sneak']], ['camp_choice', ['camp_go', 'camp_go']]]) {
        assert.deepEqual(S[stage].decisions.map((d) => d.text), ['Storm the mansion.', 'Sneak in.']);
        for (const [i, id] of ['paludis_storm', 'paludis_sneak'].entries()) {
            const rs = results(S[stage].decisions[i]);
            assert.ok(rs.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === id));
            assert.ok(rs.some((r) => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'paludis_survivors'), 'which gives Darius');
            assert.equal(rs.at(-1).payload.stageId, then[i]);
        }
    }
    assert.match(S.camp_go.text, /Meet me in the sands/); assert.match(S.quiet_go.text, /Meet me in the sands/);
});

test('the governor\'s letters: one in each house, in the order he wrote them whichever house is first, from a man who feeds his town to one who ends it', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar', 'paludis_search'); gameState.world.strangerHome = '0_0';
    const town = wm.noticePaludis(), L = E.paludis_letter, say = [];
    assert.equal(town.houseDoors.length, 6); assert.equal(unsearchedHouses().length, 6);
    // indoors gameState.seed is the house's own: it is the same town all the same
    const w = gameState.world; w.isInterior = true; w.savedOverworld = { seed: gameState.seed }; gameState.seed += 73856; assert.deepEqual(paludisPlan().houseDoors, town.houseDoors); gameState.seed = w.savedOverworld.seed; w.isInterior = false; w.savedOverworld = null;
    const home = () => InteriorFactory.workshopResident(town.tentDoor.join('_'), 'MARIONETTE_FOREST', 'TENT_WORKSHOP'), street = () => paludisObjectAt(...town.meetAt);
    for (const [i, door] of [...town.houseDoors].reverse().entries()) {
        assert.equal(home(), 'HOODED_STRANGER_NPC'); assert.equal(street(), null);
        assert.equal(L.initialStage(), `find_${i + 1}`);
        const ways = L.stages[`find_${i + 1}`].decisions; assert.equal(results(ways[0])[0].payload.stageId, `letter_${i + 1}`);
        const stage = L.stages[`letter_${i + 1}`], rs = results(stage.decisions[0]); say.push(stage.text);
        assert.ok(stage.text.length <= 300, `letter ${i + 1}: ${stage.text.length}`);
        assert.ok(rs.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === `paludis_letter_${i + 1}`)); assert.ok(rs.some((r) => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'PALUDIS_TABLE_READ'));
        gameState.world.changes[`story:paludis_letter_${i + 1}`] = true; gameState.world.changes[`INT_${door.join('_')}_0,3`] = 'PALUDIS_TABLE_READ';
        assert.equal(unsearchedHouses().length, 5 - i);
    }
    for (const [i, re] of [/bread at the mansion/, /It will pass/, /King has ordered that the mad be put down/, /I cannot kill this thing/, /The mad are lost already.*The dead do not laugh/, /Then you will be safe/].entries()) assert.match(say[i], re);
    assert.equal(home(), null); assert.equal(street(), 'HOODED_STRANGER_NPC', 'he has come to hear it');
    // two of a party who read the same letter at the same moment: every house searched, none is missing
    delete gameState.world.changes['story:paludis_letter_4']; assert.equal(street(), null); wm.noticePaludis(); assert.equal(street(), 'HOODED_STRANGER_NPC');
    gameState.world.changes['story:paludis_storm'] = true; assert.equal(street(), null); assert.equal(home(), 'HOODED_STRANGER_NPC');
}));

test('a house that is searched: nobody alive, two to four laid out side by side, a letter on the table, nothing to take, no fire', () => {
    for (let s = 1; s <= 60; s++) {
        const g = quiet(() => InteriorFactory.create(s * 7919, 'PALUDIS_HOUSE', `${s}_7`)), F = g.furniture, ids = [...F.items.values()];
        assert.equal(ids.filter((id) => id === 'PALUDIS_TABLE_LETTER').length, 1, `house ${s}`);
        const laid = [...F.items].filter(([, id]) => /^LAID_OUT_/.test(id)).map(([c]) => c.split(',').map(Number));
        assert.ok(laid.length >= 2 && laid.length <= 4, `house ${s}: ${laid.length}`); assert.equal(new Set(laid.map(([, r]) => r)).size, 1, 'in a row');
        assert.ok(!ids.some((id) => /CHEST|^FIREPLACE$|^CANDELABRA$|^SMALL_TABLE$|NPC|MADMAN/.test(id)), `house ${s}: ${ids}`);
        assert.ok(F._connected(), `house ${s}`);
        const [c, r] = g.letterAt; assert.ok([[-1, 0], [2, 0], [0, 1], [1, 1]].some(([x, y]) => F.walk(c + x, r + y) && !F.solid.has(`${c + x},${r + y}`)), `house ${s}: the letter in reach`);
    }
});

test('the square: the guards seen while the houses are searched or the player sneaks in, nobody walks round them; stormed, they are fought rank by rank', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar'); gameState.world.strangerHome = '0_0';
    const town = wm.noticePaludis(), [gc, gr] = town.gateway, door = [town.mansionDoor[0], town.mansionDoor[1] + 2], square = [town.c, town.r + PALUDIS.SQUARE.y1 - 3], away = [town.c, town.r + 24];
    assert.equal(paludisWave(gc, gr + 2), null, 'not before the search'); assert.equal(paludisWave(...square), null);
    flag(wm, 'paludis_search');
    assert.equal(paludisWave(gc, gr + 2), 'paludis_empty'); flag(wm, 'paludis_search', 'paludis_entered'); assert.equal(paludisWave(gc, gr + 1), null, 'once');
    assert.equal(paludisWave(...square), 'paludis_watched'); assert.equal(paludisWave(...square), null, 'turned away from: only on coming again'); paludisWave(...away); assert.equal(paludisWave(...square), 'paludis_watched');
    assert.equal(paludisWave(...door), 'paludis_watched'); assert.equal(paludisWave(...door), 'paludis_watched', 'and always right before the guards');
    flag(wm, 'paludis_sneak'); assert.equal(paludisWave(...square), 'paludis_front'); assert.equal(paludisWave(...door), 'paludis_front'); assert.equal(paludisWave(...away), null); assert.equal(paludisWave(...town.cellarAt), null, 'the cellar is out of their sight');
    const over = results(E.paludis_front.stages.front.decisions[1]); assert.ok(over.some((r) => r.payload.id === 'paludis_storm') && over.some((r) => r.payload.encounterId === 'paludis_square'));
    flag(wm, 'paludis_storm'); assert.equal(paludisWave(gc, gr), null); assert.equal(paludisWave(...square), 'paludis_square');
    flag(wm, 'paludis_storm', 'paludis_square_taken'); paludisWave(...away); assert.equal(paludisWave(...square), null); assert.equal(paludisWave(...door), 'paludis_steps');
    flag(wm, 'paludis_storm', 'paludis_square_taken', 'paludis_steps_taken'); assert.equal(paludisWave(...door), null);
    // the fights: three at a time, those who are seen to come, no running once they are on, and each leads to what takes the place
    const fight = (id) => Object.values(E[id].stages).flatMap((s) => s.decisions).flatMap((d) => results(d)).find((r) => r.type === 'START_BATTLE').payload;
    let n = 1;
    for (const [id, won] of [['paludis_square', 'paludis_square_2'], ['paludis_square_2', 'paludis_square_won'], ['paludis_steps', 'paludis_steps_2'], ['paludis_steps_2', 'paludis_steps_won']]) {
        if (id === 'paludis_steps') n = 11;
        const f = fight(id);
        assert.ok(f.noEscape && f.bgm && f.enemies.length === 3, id); for (const e of f.enemies) assert.equal(e.id, D[`PALUDIS_GUARD_${n++}`].character.entity, id);
        assert.equal(f.afterVictory.encounterId, won); assert.ok(E[won]);
    }
    for (const [id, f] of [['paludis_square_won', 'paludis_square_taken'], ['paludis_steps_won', 'paludis_steps_taken']]) assert.ok(results(E[id].stages.won.decisions[0]).some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === f));
}));

test('up from the cellar: open floor in a room of the mansion, not the hall, with a way on', () => {
    for (let s = 1; s <= 20; s++) {
        const m = quiet(() => InteriorFactory.create(s * 7919, 'MANSION_INTERIOR', `${s}_1`)), F = m.furniture, at = m.cellarSpawn(), h = m.layoutState.room1;
        assert.ok(F.walk(at.col, at.row) && !F.solid.has(`${at.col},${at.row}`), `mansion ${s}`);
        const a = F.area(h); assert.ok(at.col < a.c0 || at.col > a.c1 || at.row < a.r0 || at.row > a.r1, `mansion ${s}: outside the hall`);
    }
});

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
