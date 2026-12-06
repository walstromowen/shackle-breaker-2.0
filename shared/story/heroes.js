// shared/story/heroes.js: how the stories of Mentoras (the Hooded Stranger), Nikoli and Jaeger come together, and where each of them stands, for
// this player (milestones and quests are each player's own: in a party, two players can find the same room holding different people).
//
// Who the player told where Commander Mentoras is:   Nikoli (nikoli_told)   Jaeger (jaeger_told, at the catacombs; never met counts as not told)
//   friends    Nikoli, or       Nikoli has found them: the three heroes in the camp's tent (friends_met once the reunion has played). Told by the
//              neither          player, he thanks them with an Insight of Ice; never told, he found Mentoras on his own, and the player goes without
//                               it (as without the one for telling him, story/encounters/story/nikoli.js).
//   pursuer    Jaeger only      the camp's tent wrecked, Codey wounded, Mentoras taken (quest the_pursuer): Jaeger holds him in the hoard of the
//                               catacombs where the player first met him. Won, Mentoras is freed (pursuer_done) and goes back; he never blames the player.
//   brothers   both             Jaeger followed his brother: in the camp's tent the player and Nikoli fight him (brothers_done), then the three heroes.
//
// When: act 3 begins when the Dry Kraken dies (kraken_slain). Codey makes his own way back to the desert tent, and the two wait there, face to face,
// until codey3 is handed in (the reunion, where he tells the player his name and sends them to his camp); after that, between visits, they are in
// Mentoras's camp: a crafting tent with a campfire outside the walls of the Panzerian outpost nearest the desert tent (world.mentorasCamp,
// WorldManager.noticeMentorasCamp), the desert workshop left empty but for a mark scratched into its anvil. Nobody ever vanishes in front of the player: they are simply somewhere else the next time.
import { ActSystem } from './actSystem.js';

// every flag here belongs to the WORLD (story/worldStory.js): in a party everyone sees the same people in the same places
export const has = (id) => ActSystem.hasMilestone(id);

/** Codey is back with Mentoras (the reunion handed in, by anyone in this world): from now on they are in his camp. */
export const movedNorth = () => has('kraken_slain') && has('codey_back');

/** 'friends' | 'pursuer' | 'brothers': what the player's answers to the two brothers have made of it (neither told: friends, Nikoli untold). */
export function heroesOutcome() {
    const n = has('nikoli_told'), j = has('jaeger_told');
    return n && j ? 'brothers' : j ? 'pursuer' : 'friends';
}

/** Mentoras taken by Jaeger, not yet freed. */
export const mentorasTaken = () => movedNorth() && heroesOutcome() === 'pursuer' && !has('pursuer_done');

/** Who stands in the tent of Mentoras's camp (map object ids, in the order they are placed), or [] when it is not theirs yet. Nikoli is there
 *  in every outcome but "pursuer" (never told, he is still by his own fire). */
export function snowHouseResidents() {
    if (!movedNorth()) return [];
    const o = heroesOutcome();
    if (o === 'pursuer') return has('pursuer_done') ? ['HOODED_STRANGER_NPC', 'CODEY_NPC'] : ['CODEY_NPC_WOUNDED'];
    if (o === 'brothers') return [has('brothers_done') ? 'NIKOLI_NPC' : 'NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'];
    return [has('friends_met') ? 'NIKOLI_NPC' : 'NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'];
}

/** Who is in the hoard of Jaeger's catacombs: Jaeger (until met), or, while Mentoras is his prisoner, Jaeger and the chained Mentoras. */
export function catacombResidents() {
    if (has('mentoras_taken') && !has('pursuer_done')) return ['JAEGER_CAPTOR', 'MENTORAS_CHAINED'];
    if (!has('jaeger_met')) return ['JAEGER_NPC'];
    return [];
}
