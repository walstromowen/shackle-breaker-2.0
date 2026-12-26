// backend/test/outposts.test.js: `npm test`. The Panzerian war outposts (structures.js PANZERIAN_OUTPOST, world/outpostSites.js): walled camps of the
// horde in the snowy mountains, their walls raised in the terrain and walked all round (stone flights up from the yard), watchtowers over the
// corners that the walk passes on the inside, the gatehouse's piers ending it at the south wall; inside, the war camp and its hostile garrison.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';
import { STRUCTURES } from '../../shared/world/structures.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { InteriorFactory, WORKSHOPS } from '../../shared/world/interiorFactory.js';
import { planOutpost, OUTPOST_SITES } from '../../shared/world/outpostSites.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ENTITY_DEFINITIONS as E } from '../../shared/characters/entityDefinitions.js';

WORLD_MAP.ON = false;   // (the lands laid by the climate, mountains by the start)
const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/* a world with its outposts round the origin built: { wm, O, sites } */
function world(seed) {
    Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: null, castlesBuilt: {} });
    gameState.seed = seed;
    const wm = quiet(() => new WorldManager());
    const O = wm.terrain.castles.outposts;
    const sites = [];
    for (let ry = -6; ry <= 6; ry++) for (let rx = -6; rx <= 6; rx++) { const s = O._site(rx, ry); if (s) sites.push(s); }
    for (const site of sites.slice(0, 3)) quiet(() => {
        for (let x = Math.floor(site.bx / 16) - 1; x <= Math.floor((site.bx + 64) / 16) + 1; x++) for (let y = Math.floor(site.by / 16) - 1; y <= Math.floor((site.by + 64) / 16) + 1; y++) wm._ensureStructuresSpawned(x, y);
    });
    return { wm, O, sites: sites.slice(0, 3) };
}
const W = world(4242);

/* every cell of the site the party can walk to from `start` (the stone flights climbed as the game climbs them: canMove), through doors */
function walkable(site, start) {
    const { wm, O } = W;
    const seen = new Set([start.join(',')]), q = [start];
    const steps = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
    while (q.length) {
        const [c, r] = q.pop();
        for (const [dc, dr, dir] of steps) {
            const n = [c + dc, r + dr], key = n.join(',');
            if (seen.has(key) || O.siteAt(...n) !== site || !wm.canMove(c, r, n[0], n[1], dir)) continue;
            const obj = wm.getObjectAt(...n);
            if (obj && obj.isSolid !== false && !/DOOR|PATROL/.test(gameState.world.changes[key] || '')) continue;
            seen.add(key); q.push(n);
        }
    }
    return seen;
}

test('they stand in the snowy mountains where the snowy forts stood, called Panzerian war outposts, irregular in outline', () => {
    const snow = BIOME_DEFINITIONS.SNOWY_MOUNTAINS.structures;
    assert.deepEqual(snow.pools.map((p) => p.id), ['ABANDONED_VILLAGE_SNOWY'], 'not rolled per chunk: they stand where outpostSites.js puts them');
    const spec = STRUCTURES.PANZERIAN_OUTPOST;
    assert.equal(spec.name, 'Panzerian war outpost');
    assert.ok(!STRUCTURES.SNOWY_FORT, 'no snowy fort any more');
    assert.equal(BIOME_DEFINITIONS.OUTPOST_GROUNDS.name, 'Panzerian War Outpost');
    assert.ok(!BIOME_DEFINITIONS.SNOW_CASTLE_GROUNDS);
    let notched = 0;
    for (let seed = 1; seed <= 16; seed++) { const p = planOutpost(seed * 7919); if (p.shape.size < p.w * p.h) notched++; }
    assert.ok(notched >= 8, `most outlines are irregular (${notched} of 16)`);
    assert.ok(W.sites.length >= 2, `outposts stand in the mountains (${W.sites.length})`);
    for (const s of W.sites) assert.equal(s.kind, 'outpost');
});

test('the walls are raised in the terrain, and walked: flights up from the yard, and the wall-walk right round past the towers', () => {
    const { wm, O } = W;
    for (const site of W.sites) {
        const { plan, ox, oy } = O._data(site);
        const cell = (x, y) => [ox + x, oy + y];
        const g = plan.gate, wall = O.wallLevel(site);
        for (const key of plan.shape) {
            const [x, y] = key.split(',').map(Number);
            if (!plan.isWall(x, y)) continue;
            const way = y >= plan.h - 3 && x >= g.col + 2 && x < g.col + 4;
            assert.equal(wm.terrain._getLevel(...cell(x, y)), way ? wall - 1 : wall, `${site.id}: the wall at ${x},${y}`);
            if (way) assert.ok(wm.isLevelPath(...cell(x, y)), `${site.id}: the way through the gate is cobbled`);
            assert.equal(wm.getBiomeAt(...cell(x, y)).id, 'OUTPOST_GROUNDS');
        }
        assert.equal(plan.stairs.length, 2, `${site.id}: two flights up onto the north wall`);
        for (const st of plan.stairs) {
            const s2 = wm.terrain.getStairAt(...cell(st.ox, st.oy + 1));
            assert.ok(s2 && s2.kind === 'C', `${site.id}: the terrain knows the flight at ${st.ox},${st.oy}`);
        }
        const seen = walkable(site, cell(g.col + 2, plan.h + 4));
        // up onto the walls, and right round them: every cell of the wall-walk but under the towers and the gatehouse, and but its lips (the row
        // over a south-facing face, where the battlements stand: never walked, as a castle's)
        const lvl = (x, y) => wm.terrain._getLevel(...cell(x, y));
        const inner = [];
        for (const key of plan.shape) {
            const [x, y] = key.split(',').map(Number);
            if (!plan.isWall(x, y) || plan.towerAt.has(key) || lvl(x, y) !== wall || lvl(x, y + 1) < wall) continue;
            if (y >= plan.h - 4 && x >= g.col - 1 && x <= g.col + g.w) continue;
            inner.push([x, y]);
        }
        const walked = inner.filter(([x, y]) => seen.has(cell(x, y).join(',')));
        assert.ok(walked.length >= inner.length * 0.9, `${site.id}: the wall-walk is walked right round (${walked.length} of ${inner.length} of its cells)`);
        for (const side of ['N', 'S', 'E', 'W']) {
            const on = walked.filter(([x, y]) => side === 'N' ? y < 3 : side === 'S' ? y >= plan.h - 3 : side === 'W' ? x < 3 : x >= plan.w - 3);
            assert.ok(on.length > 0, `${site.id}: up on its ${side} wall`);
        }
        // each tower's footprint is raised to the wall, and its picture's foot is cut away exactly where the wall-walk runs on south from it
        for (const t of plan.towers) {
            for (let y = t.row; y < t.row + 3; y++) for (let x = t.col; x < t.col + 3; x++) assert.equal(wm.terrain._getLevel(...cell(x, y)), wall, `${site.id}: tower cell ${x},${y} raised`);
            let want = 0;
            for (let k = 0; k < 3; k++) if (wm.terrain._getLevel(...cell(t.col + k, t.row + 3)) === wall) want |= 1 << k;
            assert.equal(t.frame, want, `${site.id}: the tower at ${t.col},${t.row} meets the walk below it`);
            assert.ok(D['OUTPOST_TOWER_' + t.frame], `OUTPOST_TOWER_${t.frame}`);
        }
        // and nobody walks through a tower or a pier of the gatehouse
        for (const key of plan.towerAt) {
            const [x, y] = key.split(',').map(Number);
            assert.ok(!seen.has(cell(x, y).join(',')), `${site.id}: through the tower at ${x},${y}`);
        }
        for (let y = plan.h - 3; y < plan.h; y++) for (const x of [g.col, g.col + 1, g.col + 4, g.col + 5])
            assert.ok(!seen.has(cell(x, y).join(',')), `${site.id}: over the gatehouse's pier at ${x},${y}`);
    }
});

test('its towers and gatehouse, its tents and the horde\'s banners and standing torches; every tent door reached', () => {
    const { O } = W;
    for (const site of W.sites) {
        const { plan, ox, oy } = O._data(site);
        const ids = (re) => Object.entries(gameState.world.changes).filter(([, v]) => v && re.test(v)).map(([k]) => k.split(',').map(Number))
            .filter(([c, r]) => O.siteAt(c, r) === site);
        for (const p of ['L', 'M', 'R']) assert.equal(ids(new RegExp(`^OUTPOST_GATE_${p}$`)).length, 1, `${site.id}: the gatehouse's ${p}`);
        assert.ok(ids(/^OUTPOST_TOWER_\d$/).length >= 4, `${site.id}: a tower over each outer corner`);
        assert.ok(ids(/^OUTPOST_BANNER$/).length >= 3 && ids(/^STANDING_TORCH$/).length >= 2, `${site.id}: banners and torches`);
        const seen = walkable(site, [ox + plan.gate.col + 2, oy + plan.h + 4]);
        const doors = ids(/^OUTPOST_(COMMAND_)?TENT_DOOR$/);
        assert.ok(doors.length >= 3, `${site.id}: the command tent and soldiers' tents (${doors.length} doors)`);
        for (const [c, r] of doors) assert.ok(seen.has(`${c},${r + 1}`) || seen.has(`${c},${r}`), `${site.id}: the tent door at ${c},${r} can be reached`);
    }
    assert.equal(D.OUTPOST_TENT_DOOR.interaction.roomType, 'TENT_INTERIOR_SNOW');
    assert.equal(D.OUTPOST_COMMAND_TENT_DOOR.interaction.roomType, 'TENT_WORKSHOP_SNOW');
    assert.ok(WORKSHOPS.has('TENT_WORKSHOP_SNOW'));
    assert.equal(InteriorFactory.create(9, 'TENT_INTERIOR_SNOW', '3_3').getBiomeAt().id, 'TENT_INTERIOR_SNOW');
    for (const id of ['OUTPOST_TOWER_0', 'OUTPOST_TOWER_3', 'OUTPOST_GATE_L', 'OUTPOST_GATE_R']) assert.ok(D[id].isSolid, `${id} is solid`);
    assert.ok(!D.OUTPOST_GATE_M.isSolid, 'the gateway is the way in');
    const main = read('frontend/src/main.js');
    for (const k of ['outpostCliffWall', 'outpostCliffFloor', 'outpostCliffFront', 'outpostCliffStairs', 'objOutpostTower', 'objOutpostGatehouse', 'objOutpostTent',
        'objOutpostCommandTent', 'objOutpostBanner', 'objStandingTorch', 'frostbittenWarriorSprite']) {
        const m = main.match(new RegExp(`${k}: '\\./([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), `${k} registered and there`);
    }
    assert.ok(!/SNOW_FORT_|snowCastle|objSnowFort/.test(main + read('shared/world/mapObjectDefinitions.js')), 'the snowy fort\'s pieces are gone');
});

test('its garrison is hostile: frozen warriors and trappers in the yard, sentries on the wall-walk', () => {
    const { wm, O } = W;
    assert.ok(E.FROSTBITTEN_WARRIOR.spriteOverworld, 'the frozen warrior walks the map');
    const P = D.FROSTBITTEN_WARRIOR_PATROL;
    assert.ok(P.wander && P.interaction.sight > 0, 'he walks his round and watches');
    for (const id of [P.interaction.id, P.interaction.seenId]) assert.ok(encounterDefinitions[id], `${id}`);
    const fight = JSON.stringify(encounterDefinitions[P.interaction.seenId]);
    assert.match(fight, /START_BATTLE/); assert.match(fight, /FROSTBITTEN_WARRIOR/);
    for (const site of W.sites) {
        const at = (re) => Object.entries(gameState.world.changes).filter(([, v]) => v && re.test(v)).map(([k]) => k.split(',').map(Number))
            .filter(([c, r]) => O.siteAt(c, r) === site);
        const warriors = at(/^FROSTBITTEN_WARRIOR_PATROL$/), trappers = at(/^FROZEN_TRAPPER_PATROL$/);
        assert.ok(warriors.length >= 2 && trappers.length >= 1, `${site.id}: its garrison (${warriors.length} warriors, ${trappers.length} trappers)`);
        const onWall = warriors.filter(([c, r]) => wm.terrain._getLevel(c, r) === O.wallLevel(site));
        assert.ok(onWall.length >= 1, `${site.id}: a sentry on the wall-walk`);
    }
});

test('a world saved with a snowy fort: the outpost built in its place clears what the fort left in the box', () => {
    const { wm, O } = W;
    const site = W.sites[0];
    const { plan, ox, oy } = O._data(site);
    Object.assign(gameState.world, { castlesBuilt: {} });
    const stale = `${ox + 3},${oy + plan.h - 6}`;
    gameState.world.changes[wm._s(ox + 3, oy + plan.h - 6)] = 'SNOW_FORT_TENT';
    quiet(() => wm._buildOutpostSite(site));
    assert.notEqual(gameState.world.changes[wm._s(ox + 3, oy + plan.h - 6)], 'SNOW_FORT_TENT', `the fort's tent at ${stale} is gone`);
});

test('the outposts\' and the desert forts\' camps are at the player\'s scale, and the same: torches a tile wide, tents and war machines alike', () => {
    assert.ok(D.STANDING_TORCH.width === 1 && D.STANDING_TORCH.height <= 2, 'a torch: a tile wide');
    assert.equal(D.OUTPOST_BRAZIER.sheet, D.STANDING_TORCH.sheet, 'a brazier an older save still has is drawn as a torch');
    assert.ok(D.OUTPOST_BANNER.height <= 3);
    for (const [a, b] of [['OUTPOST_TENT', 'FORT_TENT'], ['OUTPOST_COMMAND_TENT', 'FORT_CRAFT_TENT']]) {
        assert.deepEqual([D[a].width, D[a].height], [D[b].width, D[b].height], `${a} is ${b}'s size`);
        assert.ok(D[a].height <= 5, `${a}: no more than 5 tiles tall`);
    }
    const P = STRUCTURES.PANZERIAN_OUTPOST.pieces, Q = STRUCTURES.DESERT_FORT.pieces;
    assert.equal(P.trebuchet, Q.trebuchet, 'the same war machines');
    assert.deepEqual(P.ballista, Q.ballista);
    for (const id of [P.trebuchet, ...Object.values(P.ballista).flat()]) assert.ok(D[id].width <= 4 && D[id].height <= 5, `${id}: at the player's scale`);
    for (const k of ['tent', 'craftTent']) {
        const t = STRUCTURES.DESERT_FORT[k], o = STRUCTURES.PANZERIAN_OUTPOST[k];
        assert.deepEqual([t.w, t.h], [D[t.id].width, D[t.id].height], `the desert fort's ${k} spec matches its picture`);
        assert.deepEqual([o.w, o.h], [t.w, t.h], `the outpost's ${k} is the desert fort's size`);
    }
    // and what the layout puts down is these, with the tents' doors where the pictures' doors are (their middle column)
    for (const site of W.sites) {
        const at = (re) => Object.entries(gameState.world.changes).filter(([, v]) => v && re.test(v)).filter(([k]) => W.O.siteAt(...k.split(',').map(Number)) === site);
        for (const [k] of at(/^OUTPOST_TENT$/)) {
            const [c, r] = k.split(',').map(Number);
            assert.equal(gameState.world.changes[W.wm._s(c + 2, r)], 'OUTPOST_TENT_DOOR', `${site.id}: the tent at ${k} has its door in its middle`);
        }
    }
});
