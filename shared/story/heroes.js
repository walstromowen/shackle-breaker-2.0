// shared/story/heroes.js: how the stories of Mentoras (the Hooded Stranger), Nikolai and Jaeger come together, and where each of them stands, for
// this player (milestones and quests are each player's own: in a party, two players can find the same room holding different people).
//
// Who the player told where Commander Mentoras is:   Nikolai (nikoli_told)   Jaeger (jaeger_told, at the catacombs; never met counts as not told)
//   friends    Nikolai, or       Nikolai has found them: the three heroes in the camp's tent (friends_met once the reunion has played). Told by the
//              neither          player, he thanks them with an Insight of Ice; never told, he found Mentoras on his own, and the player goes without
//                               it (as without the one for telling him, story/encounters/story/nikoli.js).
//   pursuer    Jaeger only      the camp's tent wrecked, Codey wounded, Mentoras taken (quest the_pursuer, "Jaeger"): Jaeger holds him in the hoard of the
//                               catacombs where the player first met him. Won, Mentoras is freed (pursuer_done) and goes back; he never blames the player.
//                               Nikolai, who followed his brother's trail, is waiting in the camp when they get back (nikoli_arrived once the
//                               council has told it: story/encounters/story/heroesNorth.js).
//   brothers   both             Jaeger followed his brother: in the camp's tent the player and Nikolai fight him (brothers_done), then the three heroes.
//
// When: act 3 begins when the Dry Kraken dies (kraken_slain). Codey makes his own way back to the desert tent, and the two wait there, face to face,
// until codey3 is handed in (the reunion, where he tells the player his name and sends them to his camp); after that, between visits, they are in
// Mentoras's camp: a crafting tent with a campfire outside the walls of the Panzerian outpost nearest the desert tent (world.mentorasCamp,
// WorldManager.noticeMentorasCamp), the desert workshop left empty but for a mark scratched into its anvil. Nobody ever vanishes in front of the player: they are simply somewhere else the next time.
//
// Act III's second half: once what waited in the camp is over (campSettled), the three of them, Mentoras, Nikolai and Codey, are there together whatever the
// outcome, and Mentoras calls the council (heroesNorth.js heroes_council, council_held).
import { ActSystem } from './actSystem.js';

// every flag here belongs to the WORLD (story/worldStory.js): in a party everyone sees the same people in the same places
export const has = (id) => ActSystem.hasMilestone(id);

/** THE OLD ROAD. Act II used to go on from Darius to the desert, with Mentoras, and everything above is that road's. Now Mentoras gives his name over the King's letter
 *  (mentoras_parted: story/encounters/story/actTwo.js) and goes ahead to Nikolai's camp, to meet the player there (world/nikolaiCamp.js). Only a world where Darius fell before that parting goes on
 *  with the old one.
 *  Act I is the same on both: Nikolai by his fire in the snow (told or not, he stays there until Darius is dead), Jaeger posing as him in the first catacombs. On the new road neither is where he was
 *  once Darius is dead: Nikolai has been taken (his camp: nikolaiCamp.js), and Jaeger has gone. What was said to them comes back in Mentoras's mouth (actTwo.js, known_m1 to told_him_m1). */
export const oldRoad = () => !has('mentoras_parted') && has('darius_slain');
/** THE NEW ROAD, act II: Nikolai's camp, the three frozen towns, and, where the road ends, one trip for all of it: the outpost stormed with Mentoras, Nikolai freed from a cage in the halls
 *  under it, his brother met on the Great Bridge, and the Maulwurf woken (story/encounters/story/roadNorth.js). Who walks with the party meanwhile: story/companions.js. */
export const newRoad = () => has('mentoras_parted');
/** ... the last of the towns behind them: Mentoras has his tent up by the outpost (world.mentorasCamp), and the way into it is open. */
export const roadNorth = () => newRoad() && has('frozen_sign_3');

/** Codey is back with Mentoras (the reunion handed in, by anyone in this world): from now on they are in his camp. */
export const movedNorth = () => has('kraken_slain') && has('codey_back');

/** 'friends' | 'pursuer' | 'brothers': what the player's answers to the two brothers have made of it (neither told: friends, Nikolai untold). */
export function heroesOutcome() {
    const n = has('nikoli_told'), j = has('jaeger_told');
    return n && j ? 'brothers' : j ? 'pursuer' : 'friends';
}

/** Mentoras taken by Jaeger, not yet freed. */
export const mentorasTaken = () => movedNorth() && heroesOutcome() === 'pursuer' && !has('pursuer_done');

/** What waited in the camp is over: Nikolai's reunion heard ("friends"), Jaeger beaten at the door ("brothers"), or Mentoras freed ("pursuer").
 *  From then on the three of them are in the camp together, and the council can be held. */
export function campSettled() {
    if (!movedNorth()) return false;
    const o = heroesOutcome();
    return o === 'brothers' ? has('brothers_done') : o === 'pursuer' ? has('pursuer_done') : has('friends_met');
}

/** Who stands in the tent of Mentoras's camp (map object ids, in the order they are placed), or [] when it is not theirs yet. Nikolai is there
 *  in every outcome; in "pursuer" (never told) only once Mentoras is freed: he followed his brother's trail there. */
export function snowHouseResidents() {
    if (newRoad()) return roadNorth() && !has('outpost_breached') ? ['HOODED_STRANGER_NPC'] : [];   // (from the gate on he is with the player)
    if (!movedNorth() || has('maulwurf_awake')) return [];   // (act III: the outpost given up, they are all in the halls: hallsPeople)
    if (has('nikoli_down')) return ['HOODED_STRANGER_NPC', 'CODEY_NPC'];
    const o = heroesOutcome();
    if (o === 'pursuer') return has('pursuer_done') ? ['NIKOLI_NPC', 'HOODED_STRANGER_NPC', 'CODEY_NPC'] : ['CODEY_NPC_WOUNDED'];
    if (o === 'brothers') return [has('brothers_done') ? 'NIKOLI_NPC' : 'NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'];
    return [has('friends_met') ? 'NIKOLI_NPC' : 'NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'];
}

/** In the hangar of the Panzerian halls (story/encounters/story/maulwurf.js; generators/hallsGenerator.js `spots`): { spot: map object id }.
 *  Jaeger, beaten on the bridge, waits by the machine, and, spared, holds the gateway; Nikolai comes down to it; Mentoras and Codey once it wakes. */
export function hallsPeople() {
    if (newRoad()) return { ...(has('jaeger_spared') ? { GATEWAY: 'JAEGER_HALLS' } : {}), ...(has('maulwurf_awake') ? { NIKOLI: 'NIKOLI_HALLS', MENTORAS: 'HOODED_STRANGER_NPC' } : {}) };
    const out = {}, gone = has('namuh_reached');   // (through the rift, in the Maulwurf: aboard it, in Namuh)
    if (has('jaeger_spared')) out.GATEWAY = 'JAEGER_HALLS';
    else if (has('jaeger_halls_won') && !has('jaeger_dead')) out.JAEGER = 'JAEGER_HALLS';
    if (has('nikoli_down') && !gone) out.NIKOLI = 'NIKOLI_HALLS';
    if (has('maulwurf_awake') && !gone) { out.MENTORAS = 'HOODED_STRANGER_NPC'; out.CODEY = 'CODEY_NPC'; }
    return out;
}

/** Who is in the hoard of Jaeger's catacombs: Jaeger (until met), or, while Mentoras is his prisoner, Jaeger and the chained Mentoras. */
export function catacombResidents() {
    if (has('mentoras_taken') && !has('pursuer_done')) return ['JAEGER_CAPTOR', 'MENTORAS_CHAINED'];
    if (!has('jaeger_met') && (!has('darius_slain') || oldRoad())) return ['JAEGER_NPC'];
    return [];
}
