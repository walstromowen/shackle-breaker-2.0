import { gameState } from '../core/gameState.js';
import { ActSystem } from '../story/actSystem.js';
import { QuestDefinitions } from '../story/questDefinitions.js';
import { QuestModel } from '../story/questModel.js';
import { objectiveText, returnText, nextObjective } from '../story/questWords.js';
import { movedNorth } from '../story/heroes.js';
import { LAND } from './landPlan.js';

/* WHERE THE MAIN STORY GOES NEXT - questTarget(worldManager): the place on the overworld the main quest under way sends the player to, or null where it
 * names no place (the madmen, sand stalkers and miragewrights are met anywhere). Shown as a golden diamond, for this player alone: on the world map
 * (screens/worldMap), on the minimap's rim, and on the overworld as an arrow at the edge of the view, or over the place itself once it is in view
 * (screens/overworld/overworldUIRenderer.js). It is no pin (world/mapMarkers.js): nothing is kept, and it cannot be moved or taken off.
 * A quest not listed in PLACES (the side quests) has none. Of several under way, the one furthest on in the story is shown. */

const has = (id) => ActSystem.hasMilestone(id);
/* a place of the world's ("col_row" or "col,row") as [col, row], or null */
const cell = (s) => { const [c, r] = String(s || '').split(/[_,]/).map(Number); return s && Number.isFinite(c) && Number.isFinite(r) ? [c, r] : null; };
const nearest = (from, list) => list.filter(Boolean).reduce((b, p) => (!b || Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(b[0] - from[0], b[1] - from[1]) ? p : b), null);
const me = () => [gameState.player?.col | 0, gameState.player?.row | 0];
/* the doorway of a cave known by its mouth's anchor */
const mouth = (s) => { const at = cell(s); return at && [at[0] + 1, at[1]]; };

/* The nearest town of a biome's (landPlan.js TOWN) to `from`: a village, or in the desert a fort. Looked for ring by ring of the plan's squares, and one ring
   more once there is one; kept for the session, so that the arrow does not swing about as the player walks. [col, row] of its middle, or null. */
const RINGS = 45;
const towns = new WeakMap();   // terrain -> biome -> [col, row] | null
function townOf(wm, biome, from) {
    const terrain = wm.terrain, land = terrain && terrain.land;
    if (!land || !land.node) return null;
    if (!towns.has(terrain)) towns.set(terrain, new Map());
    const kept = towns.get(terrain);
    if (kept.has(biome)) return kept.get(biome);
    const gx = Math.floor(from[0] / LAND.CELL), gy = Math.floor(from[1] / LAND.CELL), found = [];
    for (let k = 0, left = -1; k <= RINGS && left !== 0; k++) {
        for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
            // (the land at the square's middle first: most squares are ruled out by that alone)
            if (k > 1 && terrain._naturalBiomeAt((gx + x + 0.5) * LAND.CELL | 0, (gy + y + 0.5) * LAND.CELL | 0).id !== biome) continue;
            const n = land.node(gx + x, gy + y);
            if (n.kind === 'TOWN' && n.biome === biome) found.push([Math.round(n.x), Math.round(n.y)]);
        }
        left = left > 0 ? left - 1 : found.length ? 1 : -1;
    }
    const at = nearest(from, found);
    kept.set(biome, at);
    return at;
}

/* the door of a town once the ground round it has been made (`re`: the object's id), else the town's middle */
function doorIn(wm, at, re) {
    if (!at || !wm.objects || Math.hypot(at[0] - me()[0], at[1] - me()[1]) > 90) return at;
    const doors = [];
    for (const o of wm.objects.values()) if (o && re.test(o.id) && Math.hypot(o.col - at[0], o.row - at[1]) < 60) doors.push([o.col, o.row]);
    return nearest(at, doors) || at;
}

/* the hooded man's workshop, or while he has none (the first workshop walked into is his) the nearest village */
const workshop = (wm) => cell(gameState.world.strangerHome) || doorIn(wm, townOf(wm, 'PLAINS', me()), /^WORKSHOP_DOOR/);
const altarCave = () => mouth(gameState.world.strangerAltarCave);
const fort = (wm) => cell(gameState.world.strangerDesertHome) || doorIn(wm, townOf(wm, 'DESERT', altarCave() || me()), /^FORT_CRAFT_TENT_DOOR/);
const camp = () => cell(gameState.world.mentorasCamp);
const hatch = () => cell(gameState.world.outpostHatch);
/* the way down to where Jaeger waits: the cave of the catacombs already entered, else the nearest cave whose altar has given way to its hidden stair */
const catacombs = () => {
    if (gameState.world.jaegerCatacomb) return mouth(gameState.world.jaegerCatacomb);
    const stairs = Object.entries(gameState.world.changes || {}).filter(([, id]) => id === 'CATACOMBS_STAIRS').map(([k]) => /^INT_(-?\d+_-?\d+)_/.exec(k));
    return nearest(me(), stairs.map((m) => m && mouth(m[1])));
};
/* where the hooded man is, to hand a quest in to him */
const stranger = (wm) => (movedNorth() ? camp() : has('darius_slain') ? fort(wm) : has('stranger_to_altar') ? altarCave() : workshop(wm));

const graves = () => (has('stranger_stone_dug') ? null : nearest(me(), [gameState.world.strangerGrave, ...(gameState.world.strangerGraveDecoys || [])].map(cell)));
/* Quest -> where its marker stands, from the start of the story to its end. The marker says what the quest itself says (story/questWords.js): the first
   objective not done yet, or the one named here where the place is that one's alone. */
const PLACES = {
    shackled_stranger: workshop,
    stranger_garb_iron: workshop,
    stranger_garb_cloth: workshop,
    stranger_garb_leather: workshop,
    shackled1: null,
    shackled3: null,
    shackled7: [graves, 'obj_dig_stone'],
    shackled_knight: workshop,
    shackled_altar: altarCave,
    shackled8: altarCave,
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

/** { questId, name (the quest's), label (the words of what it asks for next), col, row }, or null (also inside a house or a cave: the places are the overworld's). */
export function questTarget(worldManager) {
    const active = gameState.quests && gameState.quests.active;
    if (!active || !worldManager || gameState.world.isInterior) return null;
    for (let i = MAIN_LINE.length - 1; i >= 0; i--) {
        const id = MAIN_LINE[i];
        if (!active[id]) continue;
        const def = QuestDefinitions[id], back = def && def.turnIn && QuestModel.checkCompletion(gameState, id);
        const [place, only] = [PLACES[id]].flat(), at = back ? stranger(worldManager) : place ? place(worldManager) : null;
        if (!at || !def) return null;
        const next = def.objectives.find((o) => o.id === only) || nextObjective(def, active[id].progress);
        return { questId: id, name: def.name, label: back || !next ? returnText(def) : objectiveText(next), col: at[0], row: at[1] };
    }
    return null;
}
