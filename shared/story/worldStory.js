// shared/story/worldStory.js: the story's state that belongs to the WORLD, not to a player (multiplayer option 3, like Dark Souls): where the story's
// characters are and what has become of them is the same for everyone in a world, and it is the host's world that holds it. A guest's choices change
// the host's world, and are not carried home to their own.
//
// A world flag is kept in gameState.world.changes as "story:<id>": true, so it is saved with the world and sent to every player like any other change
// to the world (worldSync). For compatibility, and for the player's own world, a player's own milestones and finished quests still count when the
// world is theirs (single player, or the host): a save from before the flags moved needs no migration. ActSystem.hasMilestone / grantMilestone
// route these ids here, so every story check (`has_milestone` conditions, the acts, story/heroes.js) asks the world.
import { gameState } from '../core/gameState.js';
import { worldSync } from '../core/worldSync.js';

export const WORLD_FLAGS = new Set([
    'darius_slain', 'kraken_slain', 'council_held', 'namuh_reached',   // the acts (story/actDefinitions.js: II, III, its later half, IV)
    'act2', 'act3',                      // what older saves called them (OLD_NAMES)
    'gwen_letter',                       // the King's letter to Darius has been read: Gwen Mentoras is alive, held in the capital (story/encounters/story/gwenLetter.js)
    'mentoras_parted',                   // ... he has given his name and gone north (actTwo.js); in an older world he never did (heroes.js oldRoad)
    'mentoras_north',                    // ... to meet the player at Nikolai's camp (nikolaiCamp.js); for a while he went to look for her instead, and is not there
    'nikolai_camp_found', 'nikolai_camp_cleared', 'nikolai_orders_read',   // Nikolai's camp in the snow: come to, its leopards dead, Jaeger's order read (story/encounters/story/nikolaiCamp.js)
    'frozen_sign_1', 'frozen_sign_2', 'frozen_sign_3',   // the three frozen towns (world/frozenTowns.js): Nikolai's sign in each has been read
    'frozen_down_1', 'frozen_down_2', 'frozen_down_3', 'frozen_rest_1',   // ... those who still moved there were put down; the woodcutter lay down by himself
    'stranger_met',                      // someone has met the Hooded Stranger (what Nikolai and Jaeger can be told)
    'codey_back',                        // Codey has been brought back to Mentoras (act 3: they go north)
    'nikoli_met', 'nikoli_told',         // Nikolai
    'jaeger_met', 'jaeger_told',         // Jaeger
    'mentoras_taken', 'pursuer_done',    // "pursuer": Jaeger takes Mentoras; he is freed
    'friends_met', 'brothers_done',      // "friends" / "brothers": the reunion; Jaeger beaten in Mentoras's camp
    'nikoli_arrived',                    // "pursuer": Nikolai has tracked his brother to Mentoras's camp (story/heroes.js)
    'outpost_breached',                  // act III: through the outpost's gate; its garrison to cut down (heroesNorth.js outpost_breach)
    'outpost_stormed', 'hatch_found',    // act III: the outpost by the camp taken; the iron hatch to the halls under it found (heroesNorth.js)
    'jaeger_halls_won',                  // act III, in the halls (story/encounters/story/maulwurf.js): Jaeger beaten on the Great Bridge
    'maulwurf_found', 'nikoli_down', 'maulwurf_heart', 'jaeger_spared', 'jaeger_dead', 'maulwurf_fire', 'maulwurf_water', 'maulwurf_awake', 'dig_done',
    'nikolai_freed', 'halls_first_look',   // act II, the one trip (story/encounters/story/roadNorth.js): the city under the outpost first seen with Mentoras; Nikolai let out of his cage
    'glacier_open',                      // a way through the Glass Glacier (nothing opens it yet: a later act; fast travel, worldMapController.js)
    'arc_knight_roused', 'arc_knight_slain',   // an Arc Knight paces outside the Stranger's workshop; put down (story/encounters/story/arcKnight.js)
    'stranger_to_altar',                       // after the knight, the Stranger has gone ahead to his camp by Vicus Paludis (world/paludis.js)
    'paludis_search',                          // Vicus Paludis: he has asked for its houses to be searched (hoodedStranger.js camp_ask_2)
    ...[1, 2, 3, 4, 5, 6].map((n) => `paludis_letter_${n}`),   // the governor's letters, one in each of six houses (story/encounters/story/paludisLetters.js)
    'paludis_storm', 'paludis_sneak',          // how the player means to get into his mansion (hoodedStranger.js quiet_choice): one of the two
    'paludis_cellar_found',                    // sneaking in: the cellar under one of the houses (story/encounters/story/paludisCellar.js)
    'paludis_square_taken', 'paludis_steps_taken',   // the storming, group by group (story/encounters/story/paludis.js)
    'altar_followers_listened', 'altar_followers_heard', 'altar_followers_slain',   // Darius's two followers before the altar in the plains cave (story/encounters/story/altarFollowers.js)
    'weeping_woman_looked', 'weeping_woman_listened', 'weeping_woman_asked', 'weeping_woman_seen', 'weeping_woman_heard',   // what has been tried with her, and what it told
    'weeping_woman_turned', 'weeping_woman_done',   // the madwoman near where a new game begins has shown what she is; is dead (story/encounters/weepingWoman.js)
    'osric_met', 'garrick_slain',        // the Amputators: Senior Surgeon Osric met; Surgeon Garrick put to rest (story/encounters/story/amputators.js)
    'headhunter_met', 'nightmare_sign_3', 'nightmare_slain',   // Ignacio Cuervo met; the kill on the Nightmare's trail has been come to; it is dead (story/encounters/story/headhunter.js)
    'nightmare_told',                    // ... it has been watched going by: how it hunts is known
    'headhunter_bait', 'headhunter_bait_named',   // ... the badges on his rack have told what Ignacio uses for bait; he has been told that it is known
    'kagerou_met'                        // Kagerou met, by his great bones in the desert (story/encounters/story/kagerou.js)
]);

const KEY = (id) => `story:${id}`;
const questDone = (state, q) => Array.isArray(state.quests?.completed) && state.quests.completed.includes(q);
// flags older saves never recorded, read from what they did record (only for the player's own world)
const LEGACY = {
    stranger_met: (s) => questDone(s, 'shackled_stranger'),
    codey_back: (s) => questDone(s, 'codey3')
};

/* Before the acts moved (act II at the first Arc Knight), Darius's death was recorded as 'act2' and the Kraken's as 'act3': a world or a save
   that has the old name has the new one. */
const OLD_NAMES = { darius_slain: 'act2', kraken_slain: 'act3' };

export const isWorldFlag = (id) => WORLD_FLAGS.has(id);

/** Is this flag set in the world being played? */
export function hasWorldFlag(id, state = gameState) {
    const changes = state.world && state.world.changes;
    if (changes && changes[KEY(id)] === true) return true;
    if (OLD_NAMES[id] && hasWorldFlag(OLD_NAMES[id], state)) return true;
    if (!worldSync.ownsWorld) return false;
    if (Array.isArray(state.milestones) && state.milestones.includes(id)) return true;
    return !!(LEGACY[id] && LEGACY[id](state));
}

/** Sets a flag in the world being played (and, in the player's own world, among their milestones too). True the first time. */
export function setWorldFlag(id, state = gameState) {
    const first = !hasWorldFlag(id, state);
    if (!state.world) state.world = {};
    if (!state.world.changes) state.world.changes = {};
    state.world.changes[KEY(id)] = true;
    if (worldSync.ownsWorld) {
        if (!Array.isArray(state.milestones)) state.milestones = [];
        if (!state.milestones.includes(id)) state.milestones.push(id);
    }
    if (worldSync.onLocalChange) worldSync.onLocalChange(KEY(id), true);
    return first;
}

/** Takes a flag back (the console's /milestone remove: to play its scenes again), under its old name too. */
export function clearWorldFlag(id, state = gameState) {
    for (const f of [id, OLD_NAMES[id]].filter(Boolean)) {
        if (state.world && state.world.changes) delete state.world.changes[KEY(f)];
        if (Array.isArray(state.milestones)) state.milestones = state.milestones.filter(m => m !== f);
        if (worldSync.onLocalChange) worldSync.onLocalChange(KEY(f), '__deleted__');
    }
}
