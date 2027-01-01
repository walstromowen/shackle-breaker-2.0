// shared/story/covenants.js: the covenants, the sworn orders of the world (like Dark Souls' and Bloodborne's): each has a face who offers its
// oath, and a gift for whoever takes it. Each CHARACTER swears for themselves (the one the conversation is about: switch party member to choose),
// and belongs to one covenant at a time: swearing to one breaks the last. Party members can each be in a different one. Kept on the character
// (state.covenant: { id, rank }), shown on their character summary; renounced by talking to the covenant's face again. A covenant opens choices
// of its own in encounters (condition in_covenant: the Amputators can [AMP] intimidate the mad merchant), as an origin does.
//
//   amputators   THE AMPUTATORS. The not-yet-shackled who would stop the curse by cutting the shackles off the afflicted, and the limb with them when
//                the iron will not give. Most wear the proof of it (a stump, a hook, a wooden leg); all of them are a little mad, none shackled.
//                They call each other by the old surgical ranks (ranks: Orderly up to Chief Surgeon; "Doctor" for a surgeon).
//                Their face is Senior Surgeon Osric (story/encounters/story/amputators.js), in the first small graveyard the player comes upon in act 1;
//                he offers the oath once Surgeon Garrick, an Amputator going the way of the ones he cut, has been put to rest (quest amputators_trial).
//   dreamers     THE DREAMERS. Those who chase what the waking call a mirage, and dream of the gates of the Sand Castle. Their face is Kagerou, the
//                straw-hat swordsman by the great bones in the desert (story/encounters/story/kagerou.js); he offers the oath once his quests are
//                done (kagerou_stalkers, then kagerou_castle). They sell the insights of light, earth and wind, and the Dreamer's armour, his own.
//   headhunters  THE HEADHUNTERS. Bounty hunters who pride themselves on taking the head of whatever everyone else is afraid of; when there is nothing worse about, each other's.
//                Their face is Ignacio Cuervo, by his rack of heads in the Marionette Forest (story/encounters/story/headhunter.js); he offers the oath once the Poacher's Nightmare
//                is dead (headhunters_trial). They sell the insights of fire, lightning and darkness, and the Headhunter's armour. THE COVENANT OF THE HUNT BETWEEN PLAYERS: whoever's lead
//                is sworn to it can hunt another player of the world they are in, who cannot refuse (HUNT; engine/multiplayerSocial.js), for the bounty on them.
//
// REPUTATION: a sworn character earns reputation in their covenant for each enemy the party defeats while they stand (BattleRewardSystem: the
// enemy's level, at least 1, for each enemy), and climbs its ranks with it (REPUTATION_RANKS: the reputation each rank needs). It is kept with the
// oath (state.covenant.rep): renouncing it, or swearing to another, loses it ("rank's earned twice here"). The higher the rank, the more the
// covenant's face will sell: for now, more of each of its insights (INSIGHT_ALLOWANCE: how many of each a player may buy in all, by the rank of the
// character who asks; what was bought is kept with the party, gameState.party.covenantPurchases).
import { gameState } from '../core/gameState.js';

/** The reputation each rank needs, lowest first (a covenant's ranks are as many). */
export const REPUTATION_RANKS = [0, 100, 300, 700, 1500];
/** How many of each of its insights a covenant's face will sell, in all, by the asking character's rank (rank 5 of an insight is its last). */
export const INSIGHT_ALLOWANCE = [1, 2, 3, 4, 5];
/** What an insight costs from a covenant's face (they are rare elsewhere: found, or rewarded). */
export const INSIGHT_PRICE = 300;

export const COVENANTS = {
    amputators: {
        id: 'amputators',
        name: 'The Amputators',
        leader: 'AMPUTATOR_OSRIC',
        legacyMilestone: 'covenant_amputators',   // where an older save kept the oath (Covenants.migrate)
        creed: 'Cut the chain, spare the soul.',
        description: 'A college of surgeons, the not-yet-shackled, who would stop the curse by cutting the shackles off the afflicted, and the limb with them if the iron will not give.',
        gift: 'amputators_saw',   // given once, as the reward of Garrick's quest (amputators_trial), not with the oath
        // the old surgical ranks they call each other by, lowest first; whoever takes the oath starts at the first (no way up them yet)
        ranks: ['Orderly', 'Dresser', 'Surgeon', 'Senior Surgeon', 'Chief Surgeon'],
        // what its face sells, by act (from the act on, until a later act names its own): Osric's shop opens once Surgeon Garrick is at rest.
        // The armor set is the Amputators' own, sold nowhere else
        wares: {
            1: ['wooden_club', 'mace'],   // plain weapons, for now
            2: ['amputators_hood', 'amputators_apron', 'amputators_gloves', 'amputators_trousers', 'amputators_boots']
        },
        // the insights it sells, from the first act, as many of each as the asker's rank allows (INSIGHT_ALLOWANCE)
        insights: ['insight_of_arcane']
    },
    dreamers: {
        id: 'dreamers',
        name: 'The Dreamers',
        leader: 'KAGEROU',
        creed: 'What is not there is only waiting.',
        description: 'Wanderers who chase what the waking call a mirage, and dream each night of the gates of a castle of sand, and of someone waiting within.',
        gift: null,
        ranks: ['Sleeper', 'Dreamer', 'Wanderer', 'Lucid', 'Mirage'],
        // Kagerou's own attire, made over for whoever swears: sold from the oath on
        wares: {
            1: ['dreamers_hat', 'dreamers_coat', 'dreamers_wraps', 'dreamers_hakama', 'dreamers_tabi']
        },
        insights: ['insight_of_light', 'insight_of_earth', 'insight_of_wind']
    },
    headhunters: {
        id: 'headhunters',
        name: 'The Headhunters',
        leader: 'HEADHUNTER_IGNACIO',
        creed: 'Every terror has a neck.',
        description: "Bounty hunters who live for the fiercest heads in the land, and hang them up by the fire. When there is nothing worse left to hunt, they hunt other hunters.",
        gift: null,
        ranks: ['Hound', 'Tracker', 'Stalker', 'Slayer', 'Headtaker'],
        // the armour its hunters wear, sold nowhere else, from the oath on
        wares: {
            1: ['headhunters_mask', 'headhunters_coat', 'headhunters_gloves', 'headhunters_breeches', 'headhunters_boots']
        },
        insights: ['insight_of_fire', 'insight_of_lightning', 'insight_of_darkness'],
        greatHeads: 5,   // a boss or an elite counts this many times over toward its ranks (reputationFor)
        hunts: true      // its members can hunt other players (HUNT)
    }
};

/** The hunt between players, for whoever is sworn to a covenant that `hunts`: what the winner takes from the loser (20, and 10 more for each level of the hunted party's highest, never more
 *  than the loser carries), what the winner's standing grows by, by how many levels a party may be below the hunter's and still be hunted (`fair`), and how long before the same player can be hunted again. */
export const HUNT = { bounty: (level) => 20 + 10 * Math.max(1, Math.floor(level) || 1), reputation: 40, fair: 5, restMs: 10 * 60 * 1000 };

/* A character's own state (an EntityModel keeps it in .state; a line-up snapshot in a shared encounter is the state itself). */
const stateOf = (entity) => (entity && (entity.state || entity)) || null;

export const Covenants = {
    /** The covenant this character has sworn to (its id), or null. Each character swears for themselves: one covenant at a time. */
    of(entity) {
        const s = stateOf(entity);
        const id = s && s.covenant && s.covenant.id;
        return id && COVENANTS[id] ? id : null;
    },
    isMember(id, entity) {
        return !!id && this.of(entity) === id;
    },
    /** May whoever leads with this character hunt other players? */
    hunts(entity) { const id = this.of(entity); return !!id && !!COVENANTS[id].hunts; },
    /** The character's reputation in their covenant (0 when not sworn). */
    reputationOf(entity) {
        return this.of(entity) ? Math.max(0, stateOf(entity).covenant.rep || 0) : 0;
    },
    /** The index of the character's rank in their covenant (0 the lowest), from their reputation; -1 when not sworn. */
    rankIndex(entity) {
        const id = this.of(entity);
        if (!id) return -1;
        const ranks = COVENANTS[id].ranks || [];
        const rep = this.reputationOf(entity);
        let i = 0;
        while (i + 1 < ranks.length && i + 1 < REPUTATION_RANKS.length && rep >= REPUTATION_RANKS[i + 1]) i++;
        return i;
    },
    /** The character's rank in their covenant ('Orderly'...), or null. */
    rankOf(entity) {
        const id = this.of(entity);
        if (!id) return null;
        return (COVENANTS[id].ranks || [])[this.rankIndex(entity)] || null;
    },
    /** The reputation the character's next rank needs, or null at the top (or not sworn). */
    nextRankAt(entity) {
        const id = this.of(entity);
        if (!id) return null;
        const i = this.rankIndex(entity) + 1;
        return i < (COVENANTS[id].ranks || []).length && i < REPUTATION_RANKS.length ? REPUTATION_RANKS[i] : null;
    },
    /** Adds reputation to the character's covenant. Returns the new rank's name when it rose, else null. */
    addReputation(entity, amount) {
        const id = this.of(entity);
        if (!id || !(amount > 0)) return null;
        const before = this.rankIndex(entity);
        const cv = stateOf(entity).covenant;
        cv.rep = (cv.rep || 0) + Math.floor(amount);
        cv.rank = this.rankIndex(entity);
        return cv.rank > before ? this.rankOf(entity) : null;
    },
    /** "The Amputators (Orderly)", or null: what the character summary shows. */
    label(entity) {
        const id = this.of(entity);
        if (!id) return null;
        const rank = this.rankOf(entity);
        return rank ? `${COVENANTS[id].name} (${rank})` : COVENANTS[id].name;
    },
    /** Swears this character to covenant `id` at its first rank, breaking any other oath of theirs. True when it is a new oath. */
    join(id, entity) {
        const s = stateOf(entity);
        if (!COVENANTS[id] || !s || this.isMember(id, entity)) return false;
        s.covenant = { id, rank: 0, rep: 0 };   // from the bottom: reputation is kept with the oath
        s.swornBefore = [...new Set([...(s.swornBefore || []), id])];   // a covenant once sworn to (its gift is given only the first time)
        return true;
    },
    /** Has this character ever sworn to covenant `id` (even if they have renounced it since)? */
    swornBefore(id, entity) {
        const s = stateOf(entity);
        return !!(s && Array.isArray(s.swornBefore) && s.swornBefore.includes(id)) || this.isMember(id, entity);
    },
    /** Breaks this character's oath. True when there was one to break. They may swear again. */
    renounce(entity) {
        const s = stateOf(entity);
        if (!s || !this.of(entity)) return false;
        delete s.covenant;
        return true;
    },
    /** An older save kept the oath as the player's milestone (covenant_amputators): it goes to the party's lead, and the milestone away. */
    migrate(state = gameState) {
        const ms = Array.isArray(state.milestones) ? state.milestones : [];
        const lead = state.party && state.party.members && state.party.members[0];
        for (const cv of Object.values(COVENANTS)) {
            if (!cv.legacyMilestone || !ms.includes(cv.legacyMilestone)) continue;
            if (lead && !this.of(lead)) this.join(cv.id, lead);
            state.milestones = state.milestones.filter(m => m !== cv.legacyMilestone);
        }
    },
    /** What covenant `id`'s face sells in `act` to `entity` (the character who asks): the wares of the latest act at or before it that names
     *  any, as shop wares ([{ id }]), then its insights, as many of each as are left of what the asker's rank allows ([{ id, qty, cost,
     *  covenant }]: a bought one is counted in gameState.party.covenantPurchases, ShopLogic.buyItem). An insight none are left of is not shown. */
    waresFor(id, act, entity = null) {
        const cv = COVENANTS[id];
        const byAct = (cv && cv.wares) || {};
        const at = Object.keys(byAct).map(Number).filter(n => n <= act).sort((a, b) => b - a)[0];
        const wares = at ? byAct[at].map(itemId => ({ id: itemId })) : [];
        const rank = Math.max(0, this.isMember(id, entity) ? this.rankIndex(entity) : 0);
        for (const itemId of (cv && cv.insights) || []) {
            const left = this.insightsLeft(id, itemId, rank);
            if (left > 0) wares.push({ id: itemId, qty: left, cost: INSIGHT_PRICE, covenant: id });
        }
        return wares;
    },
    /** How many of insight `itemId` covenant `id` will still sell this player, at rank index `rank`. */
    insightsLeft(id, itemId, rank = 0, party = gameState.party) {
        const allowed = INSIGHT_ALLOWANCE[Math.max(0, Math.min(INSIGHT_ALLOWANCE.length - 1, rank))];
        const bought = (party && party.covenantPurchases && party.covenantPurchases[id] && party.covenantPurchases[id][itemId]) || 0;
        return Math.max(0, allowed - bought);
    },
    /** Counts `qty` of `itemId` bought from covenant `id`'s face (against its allowance). */
    recordPurchase(id, itemId, qty = 1, party = gameState.party) {
        if (!COVENANTS[id] || !party) return;
        party.covenantPurchases = party.covenantPurchases || {};
        const mine = party.covenantPurchases[id] = party.covenantPurchases[id] || {};
        mine[itemId] = (mine[itemId] || 0) + qty;
    }
};
