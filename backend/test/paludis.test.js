// backend/test/paludis.test.js: `npm test`. Vicus Paludis (shared/world/paludis.js): the walled town in the Marionette Forest, the hooded man's camp south of it, his scene in
// the tent, the six houses he wants a report of and the governor's letter in each, the guards before his mansion, and the two ways in: storming it (group by group) or the cellar under one of the houses in its northwest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { layPaludis, paludisPlan, paludisMode, paludisObjectAt, inPaludis, PALUDIS, PALUDIS_LETTERS, unsearchedHouses, cellarArea, cellarUnder } from '../../shared/world/paludis.js';
import { DOORWAYS } from '../../frontend/src/screens/overworld/doorways.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { paludisWave } from '../../shared/story/storyAmbush.js';
import { Staging } from '../../shared/story/staging/staging.js';
import { QuestDefinitions as QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { objectiveText } from '../../shared/story/questWords.js';
import { questTargets } from '../../shared/world/questMarkers.js';
import { segmentsOf } from '../../shared/story/voiceLines.js';
import { resetWorldForNewGame } from '../../shared/core/gameState.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const results = (d) => d.outcomes.flatMap((o) => o.results);

test('the town: every door, every street and every man of the watch can be walked to, from the gate, past the guards before the mansion', () => {
    const cellars = new Set();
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
            for (const [x, y] of doors) assert.ok(seen.has(`${x},${y + 1}`), `${seed} ${way}: the door at ${x},${y}`);
            assert.ok(![12, 9, 6, 4, 3, 2].some((y) => shut.has(`-1,${y}`) || shut.has(`0,${y}`)), `${seed}: the way up between the groups is clear`);
            for (const [x, y] of [...t.patrols, ...t.mad]) assert.ok(seen.has(`${x},${y}`) && t.inBox(x, y), `${seed} ${way}: the patrol at ${x},${y}`);
        }
        // the gate's own watch: two before the wall, two behind it, none of them on top of anyone
        assert.equal(t.gateWatch.length, 4); assert.deepEqual(t.gateWatch.map(([, y]) => y > t.gate[1]), [true, true, false, false]);
        for (const [x, y] of t.gateWatch) { assert.ok(Math.abs(x) >= 9 && Math.abs(x) <= 16 && Math.abs(y - t.gate[1]) <= 3 && !blocked.has(`${x},${y}`), `${seed}: ${x},${y}`); assert.ok([...t.patrols, ...t.mad].every(([X, Y]) => Math.abs(X - x) + Math.abs(Y - y) >= 4), `${seed}: ${x},${y} has room`); }
        assert.ok(t.patrols.length >= 12, `${seed}: ${t.patrols.length} on their rounds`);
        assert.ok(t.mad.length >= 17 && new Set(t.mad.map((m) => m[2])).size === 2, `${seed}: ${t.mad.length} of the mad, men and women`);
        // every house can be gone into: six, all over the town, have a letter, and under one of the others, in the northwest quarter, is the cellar
        assert.equal(t.houses.length, PALUDIS_LETTERS); assert.equal(new Set(t.houses.map(String)).size, 6);
        assert.deepEqual([...t.objects].filter(([, id]) => id === 'PALUDIS_HOUSE_DOOR').map(([c]) => c).sort(), t.houses.map(String).sort());
        assert.ok(![...t.objects.values()].includes('HOUSE_DOOR_WOODEN'), 'no other');
        assert.ok(t.houses.some(([x]) => x < 0) && t.houses.some(([x]) => x > 0) && t.houses.some(([, y]) => y < 0) && t.houses.some(([, y]) => y > 0));
        const doors = [...t.objects].filter(([, id]) => /HOUSE_DOOR$/.test(id)); assert.ok(doors.length > 50 && new Set(doors.map(([, id]) => id)).size === 3, `${seed}: ${doors.length} doors`);
        for (const [, id] of doors) assert.ok(D[id].interaction.type === 'WARP' && DOORWAYS[id], id);
        const [x, y] = t.cellar, [cx, cy] = t.cellarRing; cellars.add(String(t.cellar));
        assert.ok(x < 0 && y < 0 && /^PALUDIS_(CELLAR|BIG)_HOUSE_DOOR$/.test(t.objects.get(`${x},${y}`)) && ![...t.objects.values()].includes('PALUDIS_CELLAR'), `${seed}: in the northwest, and not out in the street`);
        assert.ok(Math.hypot(x - cx, y - cy) < PALUDIS.AREA && Math.hypot(x - cx, y - cy) > 2, `${seed}: in the ring, and not in the middle of it`); assert.ok(Math.max(cx, cy) <= 6 - PALUDIS.AREA, `${seed}: the ring keeps to the northwest`);
        const inRing = doors.filter(([at, id]) => id !== 'PALUDIS_HOUSE_DOOR' && (([a, b]) => Math.hypot(a - cx, b - cy) < PALUDIS.AREA)(at.split(',').map(Number))).length; assert.ok(inRing >= 4, `${seed}: ${inRing} houses it may be`);
        // four groups, apart from each other, two on either side of the way up
        const G = [...t.guards.keys()].map((g) => g.split(',').map(Number)), groups = []; for (const g of G) { const near = groups.filter((q) => q.some(([x, y]) => Math.max(Math.abs(x - g[0]), Math.abs(y - g[1])) <= 2)); if (near.length) near[0].push(g); else groups.push([g]); }
        assert.deepEqual(groups.map((g) => g.length), [5, 5, 4, 4]); assert.ok(groups.every((g) => g.every(([x]) => x < -1) || g.every(([x]) => x > 0)));
        assert.ok(t.patrols.every(([x, y]) => Math.abs(x - PALUDIS.MEET[0]) + Math.abs(y - PALUDIS.MEET[1]) > 12), 'nobody where the hooded man waits');
        assert.ok(!t.objects.has(String(PALUDIS.MEET)) && !blocked.has(String(PALUDIS.MEET)));
        assert.ok(t.objects.get(`${PALUDIS.MANSION.x},${PALUDIS.MANSION.y}`) === 'PALUDIS_MANSION');
    }
    assert.ok(cellars.size >= 12, `another house in every world: ${cellars.size}`);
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
    const town = wm.noticePaludis(), at = [town.tentDoor[0], town.tentDoor[1] + 2];
    assert.ok(town && w.paludis);
    assert.equal(wm.travelSpot('PALUDIS_CAMP'), null, 'nobody is carried there: the player walks');
    for (const [dx, free] of [[-3, true], [-2, false], [-1, false], [1, false], [2, false], [3, true]]) for (const dy of [-1, 0]) assert.equal(!wm.getSolidObjectAt(town.tentDoor[0] + dx, town.tentDoor[1] + dy), free, `the tent, ${dx},${dy}: only the canvas is solid`);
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
    const patrols = (list = town.patrols) => list.map(([x, y]) => { load(town.c + x, town.r + y); return paludisObjectAt(town.c + x, town.r + y); }).filter((id) => /_PATROL$/.test(id || ''));
    assert.equal(patrols().length + patrols(town.gateWatch).length, 0, 'the watch called in');
    const mad = () => town.mad.filter(([x, y]) => { load(town.c + x, town.r + y); return /^PALUDIS_MAD/.test(paludisObjectAt(town.c + x, town.r + y) || ''); }).length, doors = () => [...laid().objects].filter(([, id]) => /HOUSE_DOOR$/.test(id)).map(([at]) => at.split(',').map(Number)).map(([x, y]) => paludisObjectAt(town.c + x, town.r + y));
    assert.equal(mad(), town.mad.length, 'but the mad walk on');
    const laid = () => layPaludis((gameState.seed ^ Math.imul(town.c, 73856093) ^ Math.imul(town.r, 19349663)) >>> 0);
    const open = () => assert.ok(doors().length > 50 && doors().every((id) => D[id].interaction && D[id].interaction.type === 'WARP'), 'every house is open');
    flag(wm, 'paludis_sneak');
    assert.ok(walk(gc, gr + 1)); open(); assert.equal(mad(), town.mad.length);
    assert.equal(patrols().length, town.patrols.length); assert.deepEqual([...new Set(patrols())].sort(), ['LEGIONARY_PATROL', 'WATCHMAN_PATROL']);
    // while the houses are searched a few of them are out
    flag(wm, 'paludis_search'); assert.equal(paludisMode(), 'search'); assert.ok(walk(gc, gr + 1)); assert.equal(patrols().length, PALUDIS.SEARCH_PATROLS); assert.equal(patrols(town.gateWatch).length, 4, 'and the gate is watched'); open(); assert.equal(mad(), town.mad.length);
    // the guards: before the mansion until they are beaten, group by group, and its doors barred behind them
    const guards = () => [...PALUDIS.GUARDS.square, ...PALUDIS.GUARDS.steps].map(([x, y]) => paludisObjectAt(town.c + x, town.r + y)).filter((id) => /^PALUDIS_GUARD_/.test(id || '')).length;
    assert.ok(guards() === 18 && guards() > 15, 'lots of them');
    for (const [fs, n] of [[[], 0], [['paludis_sneak'], 18], [['paludis_storm'], 18], [['paludis_storm', 'paludis_square_taken'], 8], [['paludis_storm', 'paludis_square_taken', 'paludis_steps_taken'], 0]]) { flag(wm, ...fs); assert.equal(guards(), n, String(fs)); assert.equal(paludisObjectAt(...town.mansionDoor), n || !fs.length ? 'PALUDIS_MANSION_DOOR_BARRED' : 'PALUDIS_MANSION_DOOR', String(fs)); }
    flag(wm, 'paludis_sneak');
    // one of the watch killed stays dead
    const [px, py] = town.patrols[0], pc = town.c + px, pr = town.r + py; load(pc, pr);
    wm.modifyWorld(pc, pr, null); wm.noticePaludis(); assert.equal(wm._getRawProceduralId(pc, pr), null);
    assert.ok(inPaludis(gc, gr) && !inPaludis(town.c + 200, town.r));
}));

test('in the tent, in his own words: the orders, the seal, the decree, the town, and the report he wants of the village', () => {
    const S = E.hooded_stranger.stages, said = [];
    let at = 'camp_meet';
    while (at !== 'camp_ask_2') { assert.equal(S[at].decisions.length, 1); said.push(S[at].text); at = results(S[at].decisions[0]).at(-1).payload.stageId; }
    said.push(S[at].text);
    for (const [i, re] of [/You made it\. Good, we have much to discuss/, /execution of anyone found escaping the prison convoys/, /signed by Darius the Groveler himself/, /Listen to this/,
        /hereby decree that all accursed .* brought to Vicus Paludis, where I will interrogate them personally/, /why we are here, at Vicus Paludis/, /center of an ongoing massacre/, /what we are walking into/, /give me a report\. Take note of anything that catches your eye/].entries()) assert.match(said[i], re);
    assert.equal(said.length, 9);
});

test('he asks for a report first; the letters read, he waits in the street, and there the way into the mansion is chosen', () => {
    const S = E.hooded_stranger.stages, asked = results(S.camp_ask_2.decisions[0]);
    assert.ok(asked.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === 'paludis_search')); assert.ok(asked.some((r) => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_altar'), 'which gives the houses');
    assert.deepEqual(QUESTS.shackled_altar.rewards.quests, ['paludis_survivors']); assert.deepEqual(QUESTS.paludis_survivors.rewards.quests, ['shackled8']);
    let at = 'quiet_met'; const said = [];
    while (!S[at].decisions.some((d) => /Storm/.test(d.text))) { said.push(S[at].text); at = results(S[at].decisions.at(-1)).at(-1).payload.stageId; }
    assert.equal(at, 'quiet_choice'); assert.match(said.join(' '), /What is your report.*reads the letters.*told to keep them safe.*every blade he has left/);
    for (const [stage, then] of [['quiet_choice', ['quiet_go', 'quiet_sneak']], ['camp_choice', ['camp_go', 'camp_sneak']]]) {
        assert.deepEqual(S[stage].decisions.map((d) => d.text), ['Storm the mansion.', 'Sneak in.']);
        for (const [i, id] of ['paludis_storm', 'paludis_sneak'].entries()) {
            const rs = results(S[stage].decisions[i]);
            assert.ok(rs.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === id));
            assert.ok(rs.some((r) => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'paludis_survivors'), 'which gives Darius');
            assert.equal(rs.at(-1).payload.stageId, then[i]); assert.equal(rs.some((r) => r.type === 'START_QUEST' && r.payload.questId === 'paludis_cellar'), i === 1, 'to sneak in, the cellar has to be found');
        }
    }
    for (const id of ['quiet_sneak_2', 'camp_sneak_2']) assert.match(S[id].text, /somewhere in the northwest quadrant of the city/, id);
    assert.match(S.camp_go.text, /I will find you when it is done/); assert.match(S.quiet_go.text, /I will find you when it is done/);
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
        assert.equal(L.initialStage(), `letter_${i + 1}`, 'the letter itself: nobody describes the house');
        assert.deepEqual(segmentsOf('paludis_letter', `letter_${i + 1}`, L.stages[`letter_${i + 1}`].text).map((s) => s.speaker), ['DARIUS'], 'read in his own voice');
        const stage = L.stages[`letter_${i + 1}`], rs = results(stage.decisions[0]); say.push(stage.text); assert.ok(rs.some((r) => r.type === 'END_ENCOUNTER') && !rs.some((r) => r.type === 'ADVANCE_STAGE'), 'the letter and nothing after it');
        assert.ok(stage.text.length <= 300, `letter ${i + 1}: ${stage.text.length}`);
        assert.ok(rs.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === `paludis_letter_${i + 1}`)); assert.ok(rs.some((r) => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'PALUDIS_TABLE_READ'));
        gameState.world.changes[`story:paludis_letter_${i + 1}`] = true; gameState.world.changes[`INT_${door.join('_')}_0,3`] = 'PALUDIS_TABLE_READ';
        assert.equal(unsearchedHouses().length, 5 - i);
    }
    for (const [i, re] of [/bread at the mansion/, /It will pass/, /King has ordered that the mad be put down/, /I cannot kill this thing/, /The mad are lost already.*The dead do not laugh/, /Then you will be safe/].entries()) assert.match(say[i], re);
    assert.ok(![...Object.values(L.stages).map((s) => s.text), QUESTS.shackled8.description].some((t) => /left alive/.test(t)), 'the town is mad, not dead');
    assert.equal(home(), null); assert.equal(street(), 'HOODED_STRANGER_NPC', 'he has come to hear it');
    // two of a party who read the same letter at the same moment: every house searched, none is missing
    delete gameState.world.changes['story:paludis_letter_4']; assert.equal(street(), null); wm.noticePaludis(); assert.equal(street(), 'HOODED_STRANGER_NPC');
    gameState.world.changes['story:paludis_storm'] = true; assert.equal(street(), null); assert.equal(home(), 'HOODED_STRANGER_NPC');
}));

test('a house that is searched: nobody alive, two to four of the mad dead where they fell, a letter on the table, nothing to take, no fire', () => {
    for (let s = 1; s <= 60; s++) {
        const g = quiet(() => InteriorFactory.create(s * 7919, 'PALUDIS_HOUSE', `${s}_7`)), F = g.furniture, ids = [...F.items.values()];
        assert.equal(ids.filter((id) => id === 'PALUDIS_TABLE_LETTER').length, 1, `house ${s}`);
        const dead = ids.filter((id) => /^DEAD_FOLK_/.test(id)).map((id) => D[id].character.entity);
        assert.ok(dead.length >= 2 && dead.length <= 4, `house ${s}: ${dead.length}`); assert.equal(new Set(dead).size, 2, 'men and women'); assert.ok(F.dead.every(([c, r]) => F.walk(c, r) && !F.solid.has(`${c},${r}`)));
        assert.ok(!ids.some((id) => /CHEST|^FIREPLACE$|^CANDELABRA$|^SMALL_TABLE$|NPC|MADMAN/.test(id)), `house ${s}: ${ids}`);
        assert.ok(F._connected(), `house ${s}`);
        const [c, r] = g.letterAt; assert.ok([[-1, 0], [2, 0], [0, 1], [1, 1]].some(([x, y]) => F.walk(c + x, r + y) && !F.solid.has(`${c + x},${r + y}`)), `house ${s}: the letter in reach`);
    }
});

test('no beds with covered faces anywhere: in the houses of the villages too it is the mad who lie dead, in some of them, never in the way', () => {
    assert.ok(!Object.keys(D).some((id) => /LAID_OUT/.test(id)));
    const many = [0, 0, 0, 0];
    for (let s = 1; s <= 60; s++) {
        const g = quiet(() => InteriorFactory.create(s * 7919, 'HOUSE_INTERIOR', `${s}_7`)), F = g.furniture; many[F.dead.length]++;
        assert.ok(F.dead.every(([c, r]) => /^DEAD_FOLK_/.test(F.items.get(`${c},${r}`)) && !D[F.items.get(`${c},${r}`)].isSolid && F.walk(c, r) && !F.solid.has(`${c},${r}`) && !F.reserved.has(`${c},${r}`)), `house ${s}`);
        // the furnishing is what it was without them
        const bare = quiet(() => { const h = InteriorFactory.create(s * 7919, 'SHOPKEEPER_HOUSE', `${s}_7`); return h.furniture; }); assert.equal(bare.dead.length, 0, 'none in the shop');
    }
    assert.ok(many.every((n) => n > 0) && many[0] < 30, String(many));
});

test('sneaking in: the cellar is under the rug of one of the houses in the ring that is shown; the others have bare boards, and the one leads to the mansion', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar', 'paludis_sneak'); gameState.world.strangerHome = '0_0'; const w = gameState.world;
    const town = wm.noticePaludis(), R = E.paludis_rug, at = (id) => { w.interiorId = id; return R.initialStage(); }, home = town.cellarDoor.join('_');
    QuestModel.startQuest(gameState, 'paludis_cellar'); QuestModel.startQuest(gameState, 'shackled8'); Object.assign(gameState.player, { col: town.c, row: town.r + 24 });
    const obj = QUESTS.paludis_cellar.objectives[0], marks = () => questTargets(wm).filter((t) => t.questId === 'paludis_cellar');
    assert.equal(objectiveText(obj), 'Find the cellar in the northwest quadrant');
    assert.deepEqual(marks().map((m) => [m.col, m.row, m.radius]), [[...town.cellarArea, PALUDIS.AREA]], 'a ring, and no house');
    assert.equal(at('1_1'), 'rug'); assert.equal(results(R.stages.rug.decisions[0])[0].payload.stageId, 'bare');
    assert.ok(results(R.stages.bare.decisions[0]).some((r) => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'PALUDIS_RUG_ASIDE'));
    assert.equal(at(home), 'draft'); assert.equal(R.stages.draft.text, R.stages.rug.text, 'nothing to tell it by'); assert.ok(cellarUnder(home) && !cellarUnder('1_1'));
    const rs = results(R.stages.down.decisions[0]); for (const [t, p] of [['GRANT_MILESTONE', 'paludis_cellar_found'], ['COMPLETE_QUEST', 'paludis_cellar'], ['REPLACE_OBJECT', 'PALUDIS_CELLAR']]) assert.ok(rs.some((r) => r.type === t && Object.values(r.payload).includes(p)), t);
    // found: the house itself, which in a save from before may be another
    w.changes['story:paludis_cellar_found'] = true; assert.deepEqual(cellarArea(), { at: town.cellarDoor });
    w.changes['INT_7_9_1,-6'] = 'PALUDIS_CELLAR'; assert.deepEqual(cellarArea(), { at: [7, 9] }); delete w.changes['INT_7_9_1,-6']; delete w.changes['story:paludis_cellar_found'];
    assert.equal(D.PALUDIS_CELLAR.interaction.roomType, 'PALUDIS_CELLAR_TUNNEL');
    assert.deepEqual([D.PALUDIS_CELLAR_STAIRS.interaction.roomType, D.PALUDIS_CELLAR_STAIRS.interaction.through], ['MANSION_INTERIOR', 'PALUDIS_MANSION_DOOR']);
    // the rug in the room behind the hall, planks under it, and floor to stand on below it
    for (let s = 1; s <= 40; s++) {
        const g = quiet(() => InteriorFactory.create(s * 7919, 'PALUDIS_CELLAR_HOUSE', `${s}_7`)), F = g.furniture, [c, r] = g.rugAt;
        assert.equal(F.items.get(`${c},${r}`), 'PALUDIS_RUG'); assert.equal(g.roomAt(c, r), 1); assert.ok(F._connected(), `house ${s}`);
        assert.ok(!g.letterAt && g.getTileAt(c, r) === g.TILES.LAYER_2 && F.walk(c, r + 1) && !F.solid.has(`${c},${r + 1}`), `house ${s}`);
    }
    // at any other time it is a rug and no more
    gameState.milestones = gameState.milestones.filter((m) => m !== 'paludis_sneak'); delete w.changes['story:paludis_sneak'];
    const g = quiet(() => InteriorFactory.create(3 * 7919, 'PALUDIS_CELLAR_HOUSE', '3_7')); assert.equal(g.furniture.items.get(g.rugAt.join(',')), 'PALUDIS_RUG_STILL'); assert.ok(!D.PALUDIS_RUG_STILL.interaction);
}));

test('the square: the guards seen while the houses are searched or the player sneaks in, nobody walks round them; stormed, they are fought group by group', () => keeping(() => {
    const wm = found(4242, 'arc_knight_slain', 'stranger_to_altar'); gameState.world.strangerHome = '0_0';
    const town = wm.noticePaludis(), [gc, gr] = town.gateway, door = [town.mansionDoor[0], town.mansionDoor[1] + 2], square = [town.c, town.r + PALUDIS.SQUARE.y1 - 2], away = [town.c, town.r + 24];
    assert.equal(paludisWave(gc, gr + 2), null, 'not before the search'); assert.equal(paludisWave(...square), null);
    flag(wm, 'paludis_search');
    const edge = [town.c, town.r + PALUDIS.SQUARE.y1 - 1];
    for (let r = gr + 6; r >= edge[1]; r--) assert.equal(paludisWave(town.c, r), null, 'in by the gate, up the street and into the square: nothing stops to be told about');
    for (let n = 0; n < 3; n++) assert.equal(paludisWave(...square), 'paludis_barred', 'near the guards, every time');
    assert.equal(paludisWave(...door), 'paludis_barred');
    // whoever tries, from any side, is put back where they came from: nobody gets onto the ground the guards hold
    const at = (x, y) => [town.c + x, town.r + y], start = at(0, 12), seen = new Set([String(start)]), todo = [start]; let barred = 0;
    while (todo.length) { const [c, r] = todo.pop(); for (const [dir, dx, dy] of [['UP', 0, -1], ['DOWN', 0, 1], ['LEFT', -1, 0], ['RIGHT', 1, 0]]) {
        const C = c + dx, R = r + dy; if (seen.has(`${C},${R}`) || Math.abs(C - town.c) > 30 || Math.abs(R - town.r) > 24 || !wm.canMove(c, r, C, R, dir)) continue;
        if (paludisWave(C, R, { col: c, row: r }) === 'paludis_barred') { barred++; continue; } seen.add(`${C},${R}`); todo.push([C, R]); } }
    assert.ok(barred >= 20 && seen.size > 500 && seen.has(String(at(-8, 3))) && seen.has(String(at(7, 3))) && seen.has(String(at(-8, -4))), `round the mansion, and up to the guards on every side: ${barred}, ${seen.size}`);
    for (let y = 1; y <= 10; y++) for (let x = -7; x <= 6; x++) assert.ok(!seen.has(String(at(x, y))), `${x},${y}`);
    assert.equal(paludisWave(...at(0, 9), { col: town.c, row: town.r + 8 }), null, 'a step away from the doors is let go');
    flag(wm, 'paludis_sneak'); assert.equal(paludisWave(...edge), null); assert.equal(paludisWave(...square), 'paludis_front'); assert.equal(paludisWave(...door), 'paludis_front'); assert.equal(paludisWave(...away), null); assert.equal(paludisWave(town.cellarDoor[0], town.cellarDoor[1] + 1), null, 'the house is out of their sight');
    const over = results(E.paludis_front.stages.front.decisions[1]); assert.ok(over.some((r) => r.payload.id === 'paludis_storm') && over.some((r) => r.payload.stageId === 'horn') && E.paludis_front.stages.horn.decisions[0].outcomes[0].results[0].type === 'START_BATTLE');
    flag(wm, 'paludis_storm'); assert.equal(paludisWave(gc, gr), null); assert.equal(paludisWave(...square), 'paludis_square');
    flag(wm, 'paludis_storm', 'paludis_square_taken'); paludisWave(...away); assert.equal(paludisWave(...square), null); assert.equal(paludisWave(...door), 'paludis_steps');
    flag(wm, 'paludis_storm', 'paludis_square_taken', 'paludis_steps_taken'); assert.equal(paludisWave(...door), null);
    // the fights: three at a time, those who are seen to come, no running once they are on, and each leads to what takes the place
    const fight = (id) => Object.values(E[id].stages).flatMap((s) => s.decisions).flatMap((d) => results(d)).find((r) => r.type === 'START_BATTLE').payload;
    for (let [id, won, n] of [['paludis_square', 'paludis_square_2', 1], ['paludis_square_2', 'paludis_square_won', 6], ['paludis_steps', 'paludis_steps_2', 11], ['paludis_steps_2', 'paludis_steps_won', 15]]) {   // (one fight for each group)
        const f = fight(id);
        assert.ok(f.noEscape && f.bgm && f.enemies.length === 3, id); for (const e of f.enemies) assert.equal(e.id, D[`PALUDIS_GUARD_${n++}`].character.entity, id);
        assert.equal(f.afterVictory.encounterId, won); assert.ok(E[won]);
    }
    for (const [id, f] of [['paludis_square_won', 'paludis_square_taken'], ['paludis_steps_won', 'paludis_steps_taken']]) assert.ok(results(E[id].stages.won.decisions[0]).some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === f));
}));

test('the cellar is a place of its own: steps up at either end, all of it joined, dark, with nobody alive in it', () => {
    const sides = new Set();
    for (let s = 1; s <= 60; s++) {
        const g = quiet(() => InteriorFactory.create(s * 7919, 'PALUDIS_CELLAR_TUNNEL', `${s}_7_2_-5`)), F = g.furniture, L = g.layoutState, ids = [...F.items.values()], open = (c, r) => F.walk(c, r) && !F.solid.has(`${c},${r}`);
        assert.ok(F._connected(), `cellar ${s}`); sides.add(L.dir);
        for (const [at, id] of [[L.exit, 'PALUDIS_CELLAR_EXIT'], [L.stairs, 'PALUDIS_CELLAR_STAIRS']]) {
            assert.equal(g.getObjectIdAt(at.col - 1, at.row), id); assert.ok(g.isDoorway(at.col, at.row) && g._kind(at.col, at.row - 2) === 'W', 'in a north wall');
            for (let r = 0; r <= 2; r++) for (let c = -1; c <= 1; c++) assert.ok(open(at.col + c, at.row + r), `cellar ${s}: ${id} stands clear`);
        }
        assert.deepEqual(g.getEntrySpawnPoint(), { col: L.exit.col, row: L.exit.row + 1 });
        const far = Math.hypot(L.stairs.col - L.exit.col, L.stairs.row - L.exit.row); assert.ok(far > 14 && far < 40, `cellar ${s}: ${far}`);
        assert.ok(ids.filter((id) => /^DEAD_FOLK_/.test(id)).length >= 4 && ids.includes('WOODEN_CHEST') && ids.filter((id) => id === 'TENT_BEDROLL').length >= 3, `cellar ${s}`);
        assert.ok(!ids.some((id) => /NPC|MADMAN|STANDING_TORCH|^CANDELABRA$|SKULL/.test(id)), `cellar ${s}: ${ids}`);
    }
    // the quest's marker, in it: the far steps
    const g = quiet(() => InteriorFactory.create(7919, 'PALUDIS_CELLAR_TUNNEL', '1_7_2_-5')), q = gameState.quests, inside = gameState.world.isInterior;
    try { gameState.quests = { active: {}, completed: [] }; gameState.world.isInterior = true; QuestModel.startQuest(gameState, 'shackled8'); assert.deepEqual(questTargets({ terrain: g, objects: new Map() }).map((t) => [t.questId, t.col, t.row]), [['shackled8', g.layoutState.stairs.col, g.layoutState.stairs.row]]); }
    finally { gameState.quests = q; gameState.world.isInterior = inside; }
    assert.equal(sides.size, 2); assert.equal(InteriorFactory.create(1, 'PALUDIS_CELLAR_TUNNEL', '1_1').getBiomeAt(0, 0).battles.rate, 0);
});

test('the mansion over the cellar: come in by it, the trapdoor is open and the front doors barred until Darius is dead; come in by the doors, it lies under a rug', () => keeping(() => {
    const w = gameState.world, make = (s) => quiet(() => InteriorFactory.create(s * 7919, 'MANSION_INTERIOR', `${s}_1`));
    for (let s = 1; s <= 30; s++) {
        w.changes = {}; w.savedOverworld = { seed: 1, front: { col: 1, row: 1 } };
        const m = make(s), [c, r] = m.trapdoorAt, door = `0,${m.layoutState.room1.maxR + 1}`;
        assert.equal(m.getObjectIdAt(c, r), 'PALUDIS_CELLAR_TOP'); assert.deepEqual(m.cellarSpawn(), { col: c, row: r + 1 }); assert.ok(m.furniture._connected(), `mansion ${s}`);
        assert.equal(m.storyObjects().get(door), 'MANSION_DOOR_BARRED'); w.changes['story:darius_slain'] = true; assert.equal(m.storyObjects().get(door), 'HOUSE_EXIT_DOOR');
        w.changes = {}; w.savedOverworld = { seed: 1 };
        const f = make(s); assert.deepEqual(f.trapdoorAt, [c, r]); assert.equal(f.getObjectIdAt(c, r), 'RUG_GREEN'); assert.equal(f.storyObjects().size, 0);
        assert.deepEqual([...f.furniture.items].filter(([at]) => at !== `${c},${r}`), [...m.furniture.items].filter(([at]) => at !== `${c},${r}`), `mansion ${s}: the same rooms either way`);
    }
    assert.ok(D.PALUDIS_CELLAR_TOP.interaction.below && !D.MANSION_DOOR_BARRED.interaction);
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

test('the mad in the streets: each has something of their own to be dealt with, and seen first there is the fight', () => {
    for (const [id, scene, who] of [['PALUDIS_MADMAN', 'paludis_mad_man', 'MAD_MAN'], ['PALUDIS_MADWOMAN', 'paludis_mad_woman', 'MAD_WOMAN']]) {
        const o = D[id]; assert.ok(o.wander && o.interaction.sight < D.WATCHMAN_PATROL.interaction.sight, 'they walk, and see less than the watch'); assert.equal(o.character.entity, who);
        assert.deepEqual([o.interaction.id, o.interaction.seenId], [scene, `${scene}_sees`]);
        const rolls = E[scene].stages.unseen.decisions.filter((x) => x.type === 'skill_check'); assert.equal(rolls.length, 3); for (const x of rolls) assert.equal(x.failureOutcomes[0].results[0].payload.stageId, 'turned');
        for (const s of [E[scene].stages.turned, E[`${scene}_sees`].stages.spotted]) assert.deepEqual(results(s.decisions[0]).find((r) => r.type === 'START_BATTLE').payload.enemies, [{ id: who }]);
    }
    const ways = (id) => E[id].stages.unseen.decisions.map((d) => d.text); assert.ok(!ways('paludis_mad_man').filter((t) => /^\[/.test(t)).some((t) => ways('paludis_mad_woman').includes(t)));
});

test('the way barred: the three nearest guards stand across it, the player steps back the way they came, and the guards go back and stand as they stood', () => {
    const spots = [...PALUDIS.GUARDS.square, ...PALUDIS.GUARDS.steps], posts = new Set(spots.map(String));
    for (const [hero, from] of [[[0, 10], [0, 11]], [[-7, 5], [-8, 5]], [[6, 3], [7, 3]], [[-2, 10], [-2, 11]], [[-7, 1], [-7, 0]]]) {
        const near = spots.map(([col, row]) => ({ col, row, sprite: 'watchmanSprite', facing: 'DOWN', d: Math.hypot(col - hero[0], row - hero[1]) })).sort((a, b) => a.d - b.d);
        const gone = new Set(near.slice(0, 3).map((g) => `${g.col},${g.row}`)), free = (c, r) => (r >= 2 || c === -7) && !(posts.has(`${c},${r}`) && !gone.has(`${c},${r}`));
        const dir = hero[0] > from[0] ? 'RIGHT' : hero[0] < from[0] ? 'LEFT' : hero[1] < from[1] ? 'UP' : 'DOWN';
        const s = new Staging({ cast: E.paludis_barred.cast, world: { canMove: (c, r, C, R) => free(C, R) }, hero: { col: hero[0], row: hero[1], dir }, from: { col: from[0], row: from[1] }, find: (ids, nth) => (ids.length === 18 ? near[nth] : null) });
        s.open('barred', E.paludis_barred.stages.barred);
        const run = (t) => { for (let i = 0; i < t * 30; i++) s.update(1 / 30); }, men = ['b1', 'b2', 'b3'].map((n) => s.get(n));
        run(1.35);
        assert.ok(men.every((m) => Math.hypot(m.x - hero[0], m.y - hero[1]) < 2.9), `${hero}: they are upon the player`);
        assert.ok(men.some((m) => Math.abs(m.x - hero[0]) + Math.abs(m.y - hero[1]) < 1.3), `${hero}: one right in the way`);
        run(6);
        assert.deepEqual([s.get('hero').col, s.get('hero').row], from); assert.ok(s.still);
        for (const m of men) assert.ok(m.col === m.post.col && m.row === m.post.row && m.dir === 'DOWN', `${hero}: back at his post, as he stood`);
    }
});
