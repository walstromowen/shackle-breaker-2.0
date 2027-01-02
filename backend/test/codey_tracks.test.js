// backend/test/codey_tracks.test.js: `npm test`. "Tracks in the Sand" (quest codey_cape): the hooded man sends you after a young Namuh who never
// came to the desert fort. Boot prints lead from the fort's gate to the nearest sand cave; in it lies a strip of his cape, taken back to him.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory, STORY_HOMES } from '../../shared/world/interiorFactory.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const results = (d) => d.outcomes.flatMap(o => o.results);

test('the prints, the cloth and its picture: map objects and an item the game draws', () => {
    const main = read('frontend/src/main.js');
    const registered = (key) => {
        const m = main.match(new RegExp(`\\b${key}: '([^']+)'`));
        return !!m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url));
    };
    for (const [n, dir] of ['UP', 'RIGHT', 'DOWN', 'LEFT'].entries()) {
        const def = D[`SAND_TRACKS_${dir}`];
        assert.ok(def && !def.isSolid && def.isGround && !def.interaction, `SAND_TRACKS_${dir}: marks on the ground, walked over`);
        assert.equal(def.spriteX, n);
    }
    assert.equal(D.CODEY_CAPE_SCRAP.interaction.id, 'codey_cape');
    assert.ok(D.CODEY_CAPE_SCRAP.interaction.walkIn && !D.CODEY_CAPE_SCRAP.isSolid, 'walked onto');
    for (const key of ['objSandTracks', 'objCodeyCapeScrap', 'iconCodeyCape', 'encounter_codey_cape']) assert.ok(registered(key), `${key} is registered and exists`);
    assert.equal(I.codey_cape_scrap.icon.sheet, 'iconCodeyCape');
    assert.ok(I.codey_cape_scrap.questItem, 'never stolen');
    assert.equal(Q.codey_cape.turnIn, 'HOODED_STRANGER');
    assert.equal(Q.codey_cape.objectives[0].targetId, 'codey_cape_scrap');
    assert.ok(STORY_HOMES.includes('codeyCave'));
    const take = results(encounterDefinitions.codey_cape.stages.found.decisions[0]);
    assert.ok(take.some(r => r.type === 'GIVE_ITEM' && r.payload.itemId === 'codey_cape_scrap'));
    assert.ok(take.some(r => r.type === 'DESTROY_OBJECT'), 'gone from the cave once taken');
});

test('from the fort\'s gate to the nearest sand cave, and the strip of his cape inside it, while he is being looked for', () => {
    const w = gameState.world;
    const keep = { seed: gameState.seed, quests: gameState.quests, inv: gameState.party.inventory, w: { ...w } };
    const lines = [], log = console.log, warn = console.warn;
    console.log = (...a) => lines.push(a.join(' ')); console.warn = () => {};
    try {
        Object.assign(w, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: {}, strangerDesertHome: null, codeyCave: null });
        gameState.seed = 777;
        gameState.party.inventory = [];
        gameState.quests = { active: {}, completed: [], trackedIds: [] };
        const wm = new WorldManager();
        for (let cx = -2; cx <= 14; cx++) for (let cy = -9; cy <= 9; cy++) wm._ensureStructuresSpawned(cx, cy);
        const fort = lines.map((l) => l.match(/Building a (\d+) x (\d+) desert fort at (-?\d+), (-?\d+)/)).filter(Boolean)
            .map((m) => ({ w: +m[1], h: +m[2], c: +m[3], r: +m[4] }))[0];
        assert.ok(fort, 'a desert fort near the origin');
        for (let y = fort.r - 16; y <= fort.r + fort.h + 16; y += 16) for (let x = fort.c - 16; x <= fort.c + fort.w + 16; x += 16) wm.ensureChunkLoaded(x, y);
        const inFort = ([c, r]) => c >= fort.c && c < fort.c + fort.w && r >= fort.r && r < fort.r + fort.h;
        const door = Object.entries(w.changes).filter(([, v]) => v === 'FORT_CRAFT_TENT_DOOR').map(([k]) => k.split(',').map(Number)).find(inFort);
        w.strangerDesertHome = `${door[0]}_${door[1]}`;

        assert.equal(wm.noticeCodeyTracks(), null, 'no tracks before he asks');
        assert.equal(w.codeyCave, null);
        QuestModel.startQuest(gameState, 'codey_cape');
        const at = wm.noticeCodeyTracks();
        assert.ok(at, 'a cave found');
        const [ac, ar] = w.codeyCave.split('_').map(Number);
        assert.deepEqual(at, [ac + 1, ar], 'its doorway');
        assert.ok(wm._isCaveMouth(ac, ar) && wm.getBiomeAt(ac, ar).id === 'DESERT', 'a sand cave');
        const prints = wm._codeyTracks.prints;
        assert.ok(prints.length >= 5, 'a trail');
        const [c0, r0] = prints[0];
        assert.ok(!inFort([c0, r0]) && r0 >= fort.r + fort.h && Math.abs(c0 - door[0]) <= 1, 'it starts outside the gate, below the tent\'s door');
        const [cl, rl] = prints.at(-1);
        assert.ok(Math.abs(cl - at[0]) + Math.abs(rl - at[1]) <= 3, 'and ends at the cave\'s mouth');
        for (const [c, r, dir] of prints) {
            assert.ok(!inFort([c, r]), 'never inside the walls');
            assert.ok(!wm.getSolidObjectAt(c, r), 'on open sand');
            assert.ok(['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(dir));
        }
        const story = wm._storyObjects();
        assert.equal(story.get(`${c0},${r0}`), `SAND_TRACKS_${prints[0][2]}`, 'on the map');
        wm.refreshStoryObjects();
        assert.equal(wm.objects.get(`${c0},${r0}`).id, `SAND_TRACKS_${prints[0][2]}`);
        assert.deepEqual(wm.noticeCodeyTracks(), at, 'the same cave every time');

        // the cave: the cloth lies on its floor, where it can be reached
        const seed = gameState.seed + ac * 73856 + ar * 19349;   // (as sceneManager makes it from the warp's col / row: the mouth's anchor)
        const cave = InteriorFactory.create(seed, 'DESERT_CAVE', w.codeyCave);
        assert.ok(cave.storyItemPos, 'the cloth is there');
        assert.equal(cave.objects.get(cave.storyItemPos.join(',')), 'CODEY_CAPE_SCRAP');
        assert.ok(cave._groundCell(...cave.storyItemPos), 'on ground the player can walk to');
        assert.equal(InteriorFactory.create(seed, 'DESERT_CAVE', `${ac + 4}_${ar}`).storyItemPos, undefined, 'only in that cave');

        // picked up: the quest's step is done, and the cave is empty of it
        gameState.party.inventory = [{ defId: 'codey_cape_scrap', qty: 1 }];
        assert.equal(InteriorFactory.create(seed, 'DESERT_CAVE', w.codeyCave).storyItemPos, undefined, 'not twice');
        gameState.party.inventory = [];
        // handed in: no more tracks
        gameState.quests = { active: {}, completed: ['codey_cape'], trackedIds: [] };
        wm.refreshStoryObjects();
        assert.ok(![...wm._storyObjects().values()].some(id => /SAND_TRACKS/.test(id)), 'the tracks are gone once he has the cloth');
        assert.equal(wm.objects.get(`${c0},${r0}`), undefined);
        assert.equal(InteriorFactory.create(seed, 'DESERT_CAVE', w.codeyCave).storyItemPos, undefined);
    } finally {
        console.log = log; console.warn = warn;
        gameState.seed = keep.seed; gameState.quests = keep.quests; gameState.party.inventory = keep.inv;
        Object.assign(w, keep.w);
    }
});

test('he sends you after the boy, and the cloth handed in sends you after the sand stalkers', () => {
    const S = encounterDefinitions.hooded_stranger;
    const keep = { quests: gameState.quests, ms: gameState.milestones };
    try {
        gameState.milestones = ['act2'];
        gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled2', 'shackled3', 'shackled7', 'shackled8'], trackedIds: [] };
        assert.equal(S.initialStage(), 'desert_meet_2');
        assert.match(S.stages.desert_meet_2.text, /Darius won't be missed\. Nevertheless, his death will distract the realm\./);
        assert.match(S.stages.desert_meet_3.text, /I need someone found, a young Namuh\./);
        assert.match(S.stages.desert_meet_4.text, /I told him to meet me here, but he has not returned\. Search for him, he should not be far\./);
        QuestModel.startQuest(gameState, 'codey_cape');
        assert.equal(S.initialStage(), 'waiting_codey_cape');
        QuestModel.updateProgress(gameState, 'codey_cape', 'obj_codey_cape', 1);
        assert.equal(S.initialStage(), 'turnin_codey_cape');
        const give = S.stages.give_codey1.decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results));
        assert.ok(give.some(r => r.type === 'START_QUEST' && r.payload.questId === 'codey1'));
        assert.equal(Q.codey1.objectives[0].targetId, 'SAND_STALKER', 'the sand stalkers');
    } finally { gameState.quests = keep.quests; gameState.milestones = keep.ms; }
});

test('the miragewright\'s sand gathers on open sand a walk away, pinned on the map until the Dry Kraken is dead', async () => {
    const { getMarkers } = await import('../../shared/world/mapMarkers.js');
    const { krakenAmbushDue } = await import('../../shared/story/storyAmbush.js');
    const w = gameState.world;
    const keep = { seed: gameState.seed, quests: gameState.quests, ms: gameState.milestones, player: { ...gameState.player }, w: { ...w } };
    const log = console.log, warn = console.warn;
    console.log = console.warn = () => {};
    try {
        Object.assign(w, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: {}, mapMarkers: [] });
        gameState.seed = 777;
        const wm = new WorldManager();
        // somewhere out on the sand: the first desert cell walking east from the origin
        let start = null;
        for (let c = 0; c < 400 && !start; c += 2) for (let r = -40; r <= 40 && !start; r += 2) {
            const b = wm.getBiomeAt(c, r);
            if (b && b.id === 'DESERT' && !wm.getObjectAt(c, r) && !wm.getSolidObjectAt(c, r)) start = [c, r];
        }
        assert.ok(start, 'a desert');
        Object.assign(gameState.player, { col: start[0], row: start[1] });
        gameState.milestones = [];
        gameState.quests = { active: {}, completed: [], trackedIds: [] };
        QuestModel.startQuest(gameState, 'codey3');
        assert.equal(wm.noticeKrakenSand(), null, 'nothing before the miragewright');
        for (const o of Q.codey3.objectives) if (o.id !== 'obj_codey_found') QuestModel.updateProgress(gameState, 'codey3', o.id, o.amount || 1);
        assert.equal(wm.noticeKrakenSand(), null, 'nor before its end is seen');
        gameState.milestones = ['mirage_vortex'];
        const at = wm.noticeKrakenSand();
        assert.ok(at, 'a spot');
        assert.equal(gameState.quests.active.codey3.krakenAt, `${at[0]},${at[1]}`, 'kept on the quest');
        assert.ok(Math.hypot(at[0] - start[0], at[1] - start[1]) >= 8, 'in the distance');
        for (let y = at[1] - 1; y <= at[1] + 1; y++) for (let x = at[0] - 1; x <= at[0] + 1; x++) {
            assert.equal(wm.getBiomeAt(x, y).id, 'DESERT', 'on the sand');
            assert.ok(!wm.getObjectAt(x, y) && !wm.objects.get(wm._s(x, y)), 'open: nothing standing there');
        }
        assert.ok(getMarkers().some(m => m.col === at[0] && m.row === at[1] && m.label === 'The sand gathers here'), 'pinned');
        Object.assign(gameState.player, { col: 0, row: 0 });
        assert.deepEqual(wm.noticeKrakenSand(), at, 'the same spot, wherever the player is later');
        assert.equal(krakenAmbushDue('DESERT', at[0], at[1]), true, 'the kraken rises there');
        QuestModel.updateProgress(gameState, 'codey3', 'obj_codey_found', 1);
        wm.noticeKrakenSand();
        assert.ok(!getMarkers().some(m => m.label === 'The sand gathers here'), 'the pin is gone once it is dead');
    } finally {
        console.log = log; console.warn = warn;
        gameState.seed = keep.seed; gameState.quests = keep.quests; gameState.milestones = keep.ms; Object.assign(gameState.player, keep.player);
        Object.assign(w, keep.w);
    }
});

test('act 4: Mentoras\'s camp, a crafting tent and a burning campfire outside the walls of the Panzerian outpost nearest his desert tent, pinned', async () => {
    const { getMarkers } = await import('../../shared/world/mapMarkers.js');
    const { CAMP, campRect } = await import('../../shared/world/worldManager.js');
    const w = gameState.world;
    const keep = { seed: gameState.seed, quests: gameState.quests, ms: gameState.milestones, w: { ...w } };
    const log = console.log, warn = console.warn;
    console.log = console.warn = () => {};
    try {
        Object.assign(w, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: {}, mapMarkers: [],
            strangerDesertHome: '300_-40', mentorasCamp: null, nikoliCampfire: null });
        gameState.seed = 777;
        const wm = new WorldManager();
        gameState.milestones = ['darius_slain', 'kraken_slain'];
        gameState.quests = { active: {}, completed: [], trackedIds: [] };
        assert.equal(wm.noticeMentorasCamp(), null, 'not before Codey is brought back');
        gameState.milestones.push('codey_back');
        const at = wm.noticeMentorasCamp();
        assert.ok(at, 'a camp');
        const [c, r] = at;
        assert.equal(w.mentorasCamp, `${c},${r}`, 'claimed for the world');
        const outposts = wm.terrain.castles.outposts;
        const site = outposts.siteAt(c, r);
        assert.ok(site, 'on an outpost\'s ground');
        const near = outposts.sitesIn(300 - 600, -40 - 600, 300 + 600, -40 + 600).sort((a, b) => Math.hypot(a.bx - 300, a.by + 40) - Math.hypot(b.bx - 300, b.by + 40))[0];
        assert.equal(site, near, 'the outpost nearest his desert tent');
        const [x0, y0, x1, y1] = campRect(c, r);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) assert.ok(!outposts.isCastleCell(x, y), 'outside the walls');
        assert.equal(wm.objects.get(wm._s(c + CAMP.TENT_DX, r)).id, 'OUTPOST_COMMAND_TENT');
        assert.equal(wm.objects.get(wm._s(c, r)).id, 'OUTPOST_COMMAND_TENT_DOOR');
        assert.equal(D.OUTPOST_COMMAND_TENT_DOOR.interaction.roomType, 'TENT_WORKSHOP_SNOW', 'a crafting tent');
        const fire = wm.objects.get(wm._s(c + CAMP.FIRE[0], r + CAMP.FIRE[1]));
        assert.equal(fire.id, 'CAMPFIRE');
        assert.ok(D.CAMPFIRE.light.hasLight, 'burning');
        // nothing else on its ground, and the way in is open
        const own = new Set([wm._s(c + CAMP.TENT_DX, r), wm._s(c, r), wm._s(c + CAMP.FIRE[0], r + CAMP.FIRE[1])]);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!own.has(wm._s(x, y))) assert.equal(wm.objects.get(wm._s(x, y)), undefined, `cleared at ${x},${y}`);
        assert.ok(!wm.getObjectAt(c, r + 1) && !wm.getSolidObjectAt(c, r), 'the door can be walked into');
        assert.equal(w.nikoliCampfire, null, 'its fire is never taken for Nikolai\'s');
        assert.ok(getMarkers().some(m => m.col === c && m.row === r + 1 && m.label === "Mentoras's camp"), 'pinned');
        // who is inside: the tent's interior id is its door's cell
        gameState.quests.completed = ['codey3'];
        assert.deepEqual(InteriorFactory.workshopResident(`${c}_${r}`, 'SNOWY_MOUNTAINS', 'TENT_WORKSHOP_SNOW'), ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'], 'Nikolai too, told or not');
        gameState.milestones.push('jaeger_told');
        assert.deepEqual(InteriorFactory.workshopResident(`${c}_${r}`, 'SNOWY_MOUNTAINS', 'TENT_WORKSHOP_SNOW'), ['CODEY_NPC_WOUNDED'], 'pursuer: Mentoras taken');
        // the same camp every time after, for everyone in the world (a new world manager: the same place, the same objects)
        const again = new WorldManager();
        assert.deepEqual(again.noticeMentorasCamp(), at);
        again.getObjectAt(c + CAMP.TENT_DX, r);
        assert.equal(again.objects.get(again._s(c + CAMP.TENT_DX, r)).id, 'OUTPOST_COMMAND_TENT');
        assert.deepEqual(Object.entries(w.changes).filter(([k, v]) => { const [x, y] = k.split(',').map(Number); return v !== null && x >= x0 && x <= x1 && y >= y0 && y <= y1; }), [],
            'nothing of the camp written into the world (story objects)');
    } finally {
        console.log = log; console.warn = warn;
        gameState.seed = keep.seed; gameState.quests = keep.quests; gameState.milestones = keep.ms;
        Object.assign(w, keep.w);
    }
});
