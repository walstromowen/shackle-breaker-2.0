/* shared/story/hunts.js: hunts, where the patrols on the map are what a quest counts.

   A patrol (world/patrols.js: a madman, a legionary on his round, a frozen warrior) is one map object, but its fight can bring up to three
   enemies. A quest that says "put three madmen down" or "eliminate all hostiles in the fort" counts the map objects, not the enemies of the
   fights: so while a hunt is on, a patrol of it is fought to the end.

     madmen        act 1, "Our Neighbors" (shackled1): three madmen on the map, beaten (objective `defeat_patrol`, MADMAN_NPC).
     desert_fort   act 2, "Unwelcome Company" (stranger_fort): every patrol whose home is inside the walls of the desert fort the hooded man waits in
                   (WorldManager.noticeDesertFort notes where it is, counts them on every return to the overworld, and grants
                   desert_fort_cleared once none is left).
     outpost       act IV, "Storm the Outpost": the garrison inside the outpost's walls (story/storyAmbush.js siegeGarrisonAt), whose encounters
                   have siege stages of their own (encounters/outpostGarrison.js).

   huntResults (EncounterController, before a choice's results are applied) changes a hunted patrol's fight: the stage that takes the patrol off
   the map and starts its fight (DESTROY_OBJECT with START_BATTLE) keeps it on the map instead, the fight cannot be fled (noEscape), and once it
   is won the hunt's `down` encounter plays (patrol_down: PATROL_DEFEATED, then DESTROY_OBJECT). Fled from or lost, the patrol is still standing
   there. A patrol killed outside a fight (RECORD_KILL with DESTROY_OBJECT: a quiet knife) is counted too (PATROL_DEFEATED). A patrol sent off
   any other way (scared away, robbed, recruited) is gone, uncounted; except in a hunt that `holdGround`s (the fort is to be cleared by killing):
   there he goes back to his round, still on the map. */
import { gameState } from '../core/gameState.js';
import { QuestModel } from './questModel.js';
import { siegeGarrisonAt } from './storyAmbush.js';
import { isPatrol } from '../world/patrols.js';

/* the desert fort's walls, [c0, r0, c1, r1] (WorldManager.noticeDesertFort), or null */
let fortRect = null;
export function noteDesertFortRect(rect) { fortRect = Array.isArray(rect) ? [...rect] : null; }
export const desertFortRect = () => fortRect;

const questOn = (id) => {
    const q = gameState.quests || {};
    return !!(q.active && q.active[id]) && !QuestModel.checkCompletion(gameState, id);
};
const inRect = (rect, c, r) => !!rect && c >= rect[0] && c <= rect[2] && r >= rect[1] && r <= rect[3];
const grown = (rect, n) => rect && [rect[0] - n, rect[1] - n, rect[2] + n, rect[3] + n];
const onOverworld = () => !(gameState.world && gameState.world.isInterior);

export const HUNTS = {
    madmen: { quest: 'shackled1', down: 'patrol_down', on: (ctx) => ctx.objectId === 'MADMAN_NPC' },
    // (a legionary walks a round of 6 cells about his home: one may be met just outside the walls, through the gate)
    desert_fort: { quest: 'stranger_fort', down: 'patrol_down', holdGround: true, on: (ctx) => isPatrol(ctx.objectId) && onOverworld() && inRect(grown(fortRect, 6), ctx.col, ctx.row) },
    outpost: { quest: 'storm_outpost', down: 'outpost_garrison_down', on: (ctx) => siegeGarrisonAt(ctx) },
};

/** The hunt the patrol of this encounter context ({ col, row, objectId }) is part of now: { id, quest, down }, or null. */
export function huntOf(ctx) {
    if (!ctx || !Number.isFinite(ctx.col) || !Number.isFinite(ctx.row)) return null;
    for (const [id, h] of Object.entries(HUNTS)) if (questOn(h.quest) && h.on(ctx)) return { id, ...h };
    return null;
}

/** A choice's results, as a hunt has them (see the top). Returns the same array when nothing changes. */
export function huntResults(results, ctx) {
    if (!Array.isArray(results) || !results.some((r) => r && r.type === 'DESTROY_OBJECT')) return results;
    const hunt = huntOf(ctx);
    if (!hunt) return results;
    const battle = results.find((r) => r && r.type === 'START_BATTLE');
    if (battle) {
        if (battle.payload && battle.payload.afterVictory) return results;   // (a fight that already says what follows it)
        return results.filter((r) => r.type !== 'DESTROY_OBJECT').map((r) => (r === battle
            ? { ...r, payload: { ...(r.payload || {}), noEscape: true, afterVictory: { encounterId: hunt.down } } } : r));
    }
    if (results.some((r) => r && r.type === 'RECORD_KILL') && !results.some((r) => r && r.type === 'PATROL_DEFEATED')) {
        const at = results.findIndex((r) => r.type === 'DESTROY_OBJECT');
        return [...results.slice(0, at), { type: 'PATROL_DEFEATED', payload: { objectId: ctx.objectId } }, ...results.slice(at)];
    }
    if (hunt.holdGround && !results.some((r) => r && r.type === 'RECORD_KILL')) return results.filter((r) => r.type !== 'DESTROY_OBJECT');
    return results;
}

/* After a hunted patrol's fight is won (its afterVictory: the battle's context is the patrol's cell): counted, and off the map for good. */
const down = (text, image) => ({
    displayText: "The Aftermath",
    image,
    tone: "blood",
    text,
    decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [
        { type: "PATROL_DEFEATED" },
        { type: "DESTROY_OBJECT" },
        { type: "END_ENCOUNTER", payload: null }
    ] }] }]
});
export const patrolDown = {
    id: "patrol_down",
    title: "The Aftermath",
    imageSheet: "encounter_a_disturbing_sight",
    initialStage: (ctx) => (huntOf(ctx) || {}).id === 'desert_fort' ? 'fort' : 'madman',
    stages: {
        madman: down("The laughter stops at last. He lies still in the grass, and the iron on his wrists is quiet. One fewer of them.", { col: 2, row: 2 }),
        fort: down("The legionary falls against the palisade and does not get up. The fort is a little quieter now.", { sheet: "encounter_legionary_patrol", col: 2, row: 0 }),
    }
};
