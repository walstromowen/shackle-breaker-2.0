import { gameState } from '../core/gameState.js';
import { ActSystem } from '../story/actSystem.js';
import { QuestDefinitions } from '../story/questDefinitions.js';
import { QuestModel } from '../story/questModel.js';
import { objectiveText, returnText, nextObjective } from '../story/questWords.js';
import { movedNorth, oldRoad } from '../story/heroes.js';
import { LAND } from './landPlan.js';
import { NEIGHBORS } from './interiorFactory.js';
import { huntArea, trailPlan } from './headhunter.js';
import { campArea } from './nikolaiCamp.js';
import { townArea } from './frozenTowns.js';
import { paludisPlan, paludisMode, unsearchedHouses, cellarArea, lettersFound, PALUDIS_LETTERS } from './paludis.js';

/* WHERE THE QUESTS GO NEXT - questTargets(worldManager): the places on the overworld the quests under way send the player to, one for each quest that names
 * a place (the sand stalkers and miragewrights are met anywhere). Each is shown as a golden diamond, for this player alone: on the world map
 * (screens/worldMap), on the minimap's rim, and on the overworld as an arrow at the edge of the view, or over the place itself once it is in view
 * (screens/overworld/overworldUIRenderer.js). A place that is only known roughly is a ring of ground (`radius`, in tiles): drawn as one on the maps, and the arrow leads into it. It is no pin (world/mapMarkers.js): nothing is kept, and it cannot be moved or taken off.
 * The main story's come first, the one furthest on before the others; two that lead to the same place share its marker. A quest listed neither in PLACES
 * nor in SIDE (the errands of an origin, a hunt for whatever is met) has none. */

const has = (id) => ActSystem.hasMilestone(id);
/* a place of the world's ("col_row" or "col,row") as [col, row], or null */
const cell = (s) => { const [c, r] = String(s || '').split(/[_,]/).map(Number); return s && Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
const nearest = (from, list) => list.filter(Boolean).reduce((b, p) => (!b || Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(b[0] - from[0], b[1] - from[1]) ? p : b), null);
const me = () => [gameState.player?.col | 0, gameState.player?.row | 0];
/* the doorway of a cave known by its mouth's anchor */
const mouth = (s) => { const at = cell(s); return at && [at[0] + 1, at[1]]; };

/* The nearest place of a `kind` (landPlan.js) in a biome to `from`; a TOWN: a village, or in the desert a fort. Looked for ring by ring of the plan's squares, and one ring
   more once there is one; kept for the session, so that the arrow does not swing about as the player walks. [col, row] of its middle, or null. */
const RINGS = 45;
const towns = new WeakMap();   // terrain -> kind and biome -> [col, row] | null
function placeOf(wm, kind, biome, from) {
    const terrain = wm.terrain, land = terrain && terrain.land;
    if (!land || !land.node) return null;
    if (!towns.has(terrain)) towns.set(terrain, new Map());
    const kept = towns.get(terrain), key = `${kind}:${biome}`;
    if (kept.has(key)) return kept.get(key);
    const gx = Math.floor(from[0] / LAND.CELL), gy = Math.floor(from[1] / LAND.CELL), found = [];
    for (let k = 0, left = -1; k <= RINGS && left !== 0; k++) {
        for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
            // (the land at the square's middle first: most squares are ruled out by that alone)
            if (k > 1 && terrain._naturalBiomeAt((gx + x + 0.5) * LAND.CELL | 0, (gy + y + 0.5) * LAND.CELL | 0).id !== biome) continue;
            const n = land.node(gx + x, gy + y);
            if (n.kind === kind && n.biome === biome) found.push([Math.round(n.x), Math.round(n.y)]);
        }
        left = left > 0 ? left - 1 : found.length ? 1 : -1;
    }
    const at = nearest(from, found);
    kept.set(key, at);
    return at;
}
const townOf = (wm, biome, from) => placeOf(wm, 'TOWN', biome, from);

/* the door of a town once the ground round it has been made (`re`: the object's id), else the town's middle */
function doorIn(wm, at, re, within = 60) {
    if (!at || !wm.objects || Math.hypot(at[0] - me()[0], at[1] - me()[1]) > 90) return at;
    const doors = [];
    for (const o of wm.objects.values()) if (o && re.test(o.id) && Math.hypot(o.col - at[0], o.row - at[1]) < within) doors.push([o.col, o.row]);
    return nearest(at, doors) || at;
}

/* the hooded man's workshop, or while he has none (the first workshop walked into is his) the nearest village */
const workshop = (wm) => cell(gameState.world.strangerHome) || doorIn(wm, townOf(wm, 'PLAINS', me()), /^WORKSHOP_DOOR/);
/* the shopkeeper next door to it ("Our Neighbors"), and the doors of all three of the neighbours who have not been met yet */
let shopDoor = null;   // { key: the world and the workshop, at: his door, once seen }: from far off it is still his door that is meant, not the workshop's
const shopkeeper = (wm) => {
    const home = workshop(wm), at = doorIn(wm, home, /^SHOPKEEPER_HOUSE_DOOR$/, 90), key = `${gameState.seed}:${home}`;
    if (at !== home) shopDoor = { key, at };
    return at === home && shopDoor && shopDoor.key === key ? shopDoor.at : at;
};
const neighbors = (wm) => {
    const doors = [has('shopkeeper_asked') ? null : shopkeeper(wm), ...NEIGHBORS.map((n) => (has(n.met) ? null : cell(gameState.world[n.home])))].filter(Boolean);
    return doors.length ? doors : [workshop(wm)].filter(Boolean);
};
/* the carriage the shopkeeper's brother drove: the nearest to the workshop that nobody has emptied yet. Looked for square by square of the plan, a few milliseconds
   each time it is asked for (null until there is one), from the moment the neighbours are to be met, so that it is known when he asks; kept for the session. */
let hunt = null;   // { key: the world and the workshop, found: [[col, row, ring] ...], ring: the one looked through now, steps }
function* wreckSearch(land, from, h) {
    const gx = Math.floor(from[0] / LAND.CELL), gy = Math.floor(from[1] / LAND.CELL);
    for (h.ring = 0; h.ring <= 14; h.ring++) for (let k = h.ring, y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
        const at = yield* land.wreckSteps(gx + x, gy + y);
        if (at) h.found.push([...at, k]);
        yield;
    }
}
const carriage = (wm) => {
    const land = wm.terrain && wm.terrain.land, from = land && land.wreckSteps && cell(gameState.world.strangerHome);
    if (!from) return null;
    const key = `${gameState.seed}:${from}`, changes = gameState.world.changes || {};
    if (!hunt || hunt.key !== key) { hunt = { key, found: [], ring: 0 }; hunt.steps = wreckSearch(land, from, hunt); }
    const h = hunt, there = () => h.found.filter(([c, r]) => { const v = changes[`${c},${r}`]; return v === undefined || v === 'RUINED_CARRIAGE'; });
    // (the ring after the first one's is looked through too: it may hold a nearer one)
    for (const t0 = performance.now(); h.steps && !there().some((w) => h.ring > w[2] + 1) && performance.now() - t0 < 8;) if (h.steps.next().done) h.steps = null;
    const at = nearest(from, there());
    return at && [at[0], at[1]];
};
/* the cave where Darius's followers meet, the altar at its bottom (WorldManager.noticeAltarCave) */
const altarCave = (wm) => (wm.noticeAltarCave ? wm.noticeAltarCave(0) : null);
/* the hooded man by Vicus Paludis (paludis.js): in his camp, or, the houses searched, in the town's main street; the houses not searched yet, from outside the walls its gate;
   and the way to Darius: he has to be spoken to until the player has chosen how to go in, then the mansion's door */
const paludisCamp = () => { const town = paludisPlan(); return town && (paludisMode() === 'search' && lettersFound() >= PALUDIS_LETTERS ? town.meetAt : town.tentDoor); };
const quietHouses = () => {
    const town = paludisPlan(), left = town && paludisMode() === 'search' && lettersFound() < PALUDIS_LETTERS ? unsearchedHouses() : [], far = ([c, r]) => Math.hypot(c - me()[0], r - me()[1]);
    return !left.length ? paludisCamp() : town.inWalls(...me()) ? left.reduce((a, h) => (far(h) < far(a) ? h : a)) : town.gateway;   // (the nearest one at a time: six labels at once hide the street)
};
/* sneaking in: the ring the cellar is somewhere in, or, once it has been found, the house it is under */
const cellar = () => {
    const town = paludisPlan(); if (!town || paludisMode() !== 'sneak') return null;
    const { at, radius } = cellarArea();
    return town.inWalls(...me()) ? [...at, radius] : town.gateway;
};
const darius = () => {
    const town = paludisPlan(), mode = paludisMode();
    if (!town || mode === 'shut' || mode === 'search') return quietHouses();
    return mode === 'sneak' ? cellar() : town.inWalls(...me()) ? town.mansionDoor : town.gateway;
};
const fort = (wm) => cell(gameState.world.strangerDesertHome) || doorIn(wm, townOf(wm, 'DESERT', paludisCamp() || me()), /^FORT_CRAFT_TENT_DOOR/);
const camp = () => cell(gameState.world.mentorasCamp);
const hatch = () => cell(gameState.world.outpostHatch);
/* the way down to where Jaeger waits: the cave of the catacombs already entered, else the nearest cave whose altar has given way to its hidden stair, else the cave of
   the altar, and if the world has none, the nearest cave of the plains (the first one walked into is it: InteriorFactory.altarCave) */
const catacombs = (wm) => {
    if (gameState.world.jaegerCatacomb) return mouth(gameState.world.jaegerCatacomb);
    const stairs = Object.entries(gameState.world.changes || {}).filter(([, id]) => id === 'CATACOMBS_STAIRS').map(([k]) => /^INT_(-?\d+_-?\d+)_/.exec(k));
    const open = nearest(me(), stairs.map((m) => m && mouth(m[1])));
    return open || (gameState.world.strangerAltarCave ? mouth(gameState.world.strangerAltarCave) : doorIn(wm, placeOf(wm, 'HOLLOW', 'PLAINS', me()), /^CAVE_ENTRANCE/, 30));
};
/* where the hooded man is, to hand a quest in to him */
const stranger = (wm) => (movedNorth() ? camp() : has('darius_slain') ? (oldRoad() ? fort(wm) : null) : has('stranger_to_altar') ? paludisCamp() : workshop(wm));

const graves = () => (has('stranger_stone_dug') ? null : nearest(me(), [gameState.world.strangerGrave, ...(gameState.world.strangerGraveDecoys || [])].map(cell)));
/* Quest -> where its marker stands, from the start of the story to its end. The marker says what the quest itself says (story/questWords.js): the first
   objective not done yet, or the one named here where the place is that one's alone. */
const PLACES = {
    shackled_stranger: workshop,
    stranger_garb_iron: workshop,
    stranger_garb_cloth: workshop,
    stranger_garb_leather: workshop,
    shackled1: neighbors,
    shackled_return: workshop,
    shackled3: altarCave,
    shackled7: [graves, 'obj_dig_stone'],
    shackled_knight: workshop,
    shackled_altar: paludisCamp,
    paludis_survivors: quietHouses,
    shackled8: darius,
    paludis_cellar: cellar,
    nikolai_camp: campArea,   // (a wide ring, until it has been found)
    frozen_towns: townArea,   // (a ring round the town whose sign is still to be found)
    road_outpost: (wm) => (has('outpost_garrison_cut') ? hatch() : null) || (wm.campOutpostGate ? wm.campOutpostGate() : null),
    road_halls: hatch,
    road_maulwurf: hatch,
    shackled_sands: fort,
    stranger_fort: fort,
    codey_cape: fort,
    codey1: null,
    codey3: [() => cell(gameState.quests.active.codey3.krakenAt), 'obj_codey_found'],
    mentoras_camp: camp,
    the_pursuer: catacombs,
    heroes_council: camp,
    storm_outpost: (wm) => (wm.campOutpostGate ? wm.campOutpostGate() : null),
    halls_below: hatch,
    the_maulwurf: hatch,
    waking_the_maulwurf: hatch,
    the_dig: hatch,
};
export const MAIN_LINE = Object.keys(PLACES);

/* The side quests that send the player somewhere: `at`, where what they ask for is; `back`, whom they are handed in to. */
const osric = () => cell(gameState.world.amputatorGraveyard), kagerou = () => cell(gameState.world.kagerouBones), nikolai = () => (gameState.world.nikoliCampfire && !(has('darius_slain') && has('mentoras_parted')) ? cell(gameState.world.nikoliCampfire) : campArea());
const SIDE = {
    shopkeepers_brother: { at: carriage, back: shopkeeper },   // (the carriage he drove; then back to his brother)
    amputators_trial: { at: () => cell(gameState.world.amputatorQuarry), back: osric },
    panzerian_war_beast: { back: nikolai },   // (its tracks are come upon anywhere in the high snow; with Nikolai taken, what he owed is at his camp: nikolaiCamp.js `owed`)
    headhunters_trial: { at: (wm) => huntArea(wm.terrain), back: (wm) => { const p = trailPlan(wm.terrain); return p && p.npc; } },   // (a wide ring round its tracks, never where they end: world/headhunter.js)
    kagerou_stalkers: { back: kagerou },
    kagerou_castle: { at: (wm) => placeOf(wm, 'RUIN', 'DESERT', kagerou() || me()), back: kagerou },   // (where it rises, in a sandstorm)
};
export const SIDE_LINE = Object.keys(SIDE);

/* In the halls, on the new road: [quest, { col, row }, the objective it is for]: the cage; then the lever beside it, the fire, the water and the nearest valve still shut; then the bridge and the machine */
function hallsTargets(wm, active) {
    const T = wm.terrain, out = [], halls = T && T.halls;
    if (!halls) return out;
    const add = (questId, at, objective) => at && out.push([questId, { col: at.c, row: at.r }, objective]), shut = (o, id) => !!o && !!wm.getObject(o.c, o.r) && wm.getObject(o.c, o.r).id === id;
    if (active.road_halls && !has('nikolai_freed')) add('road_halls', T.cage && { c: T.cage.c + 1, r: T.cage.r }, 'obj_road_nikolai');
    else if (active.road_halls) {
        const lever = halls.levers.find((l) => l.gate === 'ward');
        if (halls.gates.ward && wm.getObject(halls.gates.ward.c, halls.gates.ward.r)?.id === 'CATACOMB_GATE') add('road_halls', lever, 'obj_road_valves');
        else {
            if (!has('maulwurf_fire')) add('road_halls', T.forge && { c: T.forge.c + 1, r: T.forge.r }, 'obj_road_fire');
            if (!has('maulwurf_water')) add('road_halls', T.cistern && { c: T.cistern.c + 1, r: T.cistern.r }, 'obj_road_water');
            const far = (v) => Math.hypot(v.c - me()[0], v.r - me()[1]);
            add('road_halls', halls.valves.filter((v) => shut(v, 'HALLS_VALVE')).sort((a, b) => far(a) - far(b))[0], 'obj_road_valves');
        }
    }
    if (active.road_maulwurf) add('road_maulwurf', has('maulwurf_heart') ? { c: T.maulwurf.c + 2, r: T.maulwurf.r } : { c: 0, r: -52 });
    return out;
}
/* Inside a house: whoever in it a quest under way is about ("Our Neighbors": the neighbour who lives there; the shopkeeper, when his brother has been found) */
function indoorTargets(wm, active) {
    const who = [], out = [], at = (id) => { for (const o of (wm.objects && wm.objects.values()) || []) if (o && o.id === id) return o; return null; };
    if (active.shackled1) who.push(...NEIGHBORS.filter((n) => !has(n.met)).map((n) => ['shackled1', n.npc]), ...(has('shopkeeper_asked') ? [] : [['shackled1', 'CRAZED_SHOPKEEPER_NPC']]));
    if (active.paludis_survivors) who.push(['paludis_survivors', 'PALUDIS_TABLE_LETTER']);
    if (active.paludis_cellar) who.push(['paludis_cellar', 'PALUDIS_RUG']); else if (active.shackled8) who.push(['shackled8', 'PALUDIS_CELLAR']);
    if (active.shopkeepers_brother && QuestModel.checkCompletion(gameState, 'shopkeepers_brother')) who.push(['shopkeepers_brother', 'CRAZED_SHOPKEEPER_NPC']);
    if (active.headhunters_trial) who.push(['headhunters_trial', 'POACHERS_NIGHTMARE_NPC']);
    // (at the bottom of the cave he told of, the two who meet there)
    const met = active.shackled3 && !QuestModel.checkCompletion(gameState, 'shackled3') && wm.terrain && wm.terrain.gatheredAt;
    if (met && met.length) who.push(['shackled3', { col: met[0][0], row: met[0][1] }]);
    // (in the cellar beneath the square, its far steps, from wherever one stands in it: generators/cellarGenerator.js)
    const steps = active.shackled8 && wm.terrain && wm.terrain.type === 'PALUDIS_CELLAR_TUNNEL' ? wm.terrain.layoutState.stairs : null;
    if (steps) who.push(['shackled8', steps]);
    who.push(...hallsTargets(wm, active));
    for (const [questId, id, only] of who) {
        const o = typeof id === 'string' ? at(id) : id, def = QuestDefinitions[questId], next = def.objectives.find((x) => x.id === only) || nextObjective(def, active[questId].progress);
        if (o) out.push({ questId, name: def.name, label: next ? objectiveText(next) : returnText(def), col: o.col, row: o.row });
    }
    return out;
}

/** [{ questId, name (the quest's), label (the words of what it asks for next), col, row, radius? }]: a quest with several places to go to (the neighbours) has one for each.
 *  Inside a house or a cave: only who in it is asked for (indoorTargets), the places are the overworld's. */
export function questTargets(worldManager) {
    const active = gameState.quests && gameState.quests.active, out = [];
    if (!active || !worldManager) return out;
    if (gameState.world.isInterior) return indoorTargets(worldManager, active);
    if (active.shackled1) carriage(worldManager);   // (looked for ahead of time)
    for (const id of [...MAIN_LINE].reverse().concat(SIDE_LINE)) {
        const def = active[id] && QuestDefinitions[id];
        if (!def) continue;
        const back = def.turnIn && QuestModel.checkCompletion(gameState, id), side = SIDE[id], [place, only] = side ? [side.at] : [PLACES[id]].flat();
        const go = back ? (side ? side.back : stranger) : place, spot = go && go(worldManager);
        const next = def.objectives.find((o) => o.id === only) || nextObjective(def, active[id].progress);
        for (const at of !spot ? [] : Array.isArray(spot[0]) ? spot : [spot]) if (!out.some((t) => t.col === at[0] && t.row === at[1]))
            out.push({ questId: id, name: def.name, label: back || !next ? returnText(def) : objectiveText(next), col: at[0], row: at[1], ...(at[2] ? { radius: at[2] } : {}) });
    }
    return out;
}
/** The first of them: where the main story goes, if it names a place. Or null. */
export const questTarget = (worldManager) => questTargets(worldManager)[0] || null;
