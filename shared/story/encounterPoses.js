/* ENCOUNTER POSES - who is shown, and how, on each stage of the encounters: a character seen at the angle and in the pose of what is being said
   (his back as he saws, turned to you when he turns, sitting, rising, bowing...), a scene seen as it unfolds. Each set of poses is one sheet,
   one row of 128 px cells in the order below (frontend/src/assets/icons/encounters/poses/<set>.png, registered as `poses_<set>`; PixelLab
   pictures: tools/art/encounterPoses.py). A character keeps one face through every pose: Nikoli's, Jaeger's, Kagerou's and Codey's poses are each
   edited from one picture of them (PixelLab edit-image), so the face never turns into someone else's. Nikoli and Jaeger wear the same closed
   horned helm at their first meetings (the snow, the tomb), so the player has to tell the brothers apart by what they say; after, Nikoli shows
   his black-bearded face and Jaeger his colder copy of it. A stage shows a pose of its own encounter's set by name, or
   another set's as 'set:pose' (Jaeger and the Hooded Stranger speak in Nikoli's scenes). applyEncounterPoses (encounterDefinitions.js) sets each
   listed stage's `image`; a stage not listed keeps the one it names. */

/** each set's poses, in their sheet's order */
export const POSE_SETS = {
    garrick: ["back", "shoulder", "listen", "front", "fallen"],   // Surgeon Garrick
    kagerou: ["sit", "pat", "hat", "hand", "dream", "stand", "polish"],   // Kagerou (stand: on his feet, his hat on: he never takes it off)
    osric: ["sharpen", "look", "tap", "chuckle", "grief", "rise", "give", "weigh"],   // Senior Surgeon Osric
    nikoli: ["h_back", "h_shoulder", "h_wipe", "h_talk", "h_laugh", "h_give", "h_kneel", "talk", "kneel", "laugh", "pack", "chain", "story", "alarm", "weary", "give", "stand", "helm", "cats"],   // Nikoli: helmed (h_) at the first meeting in the snow, his black-bearded face after (stand: standing still, bare-headed, the big black beard; helm: the same, his great helm on, for the first meeting; cats: helmed, his back to us, greatsword ready, facing the snow leopards beyond the firelight)
    jaeger: ["seat", "smile", "study", "rise", "gauntlet", "door", "wounded", "captive", "stand", "helm", "sit"],   // Jaeger, Nikoli's twin: helmed as Nikoli at his first meeting (seat .. gauntlet), his own colder face after (stand: Nikoli's standing picture, his face and hair, the skin pale and frozen; helm: the very same helmed picture as Nikoli's; sit: helmed, seated on a stone chest in the hoard, his greatsword across his knees)
    stranger: ["lean", "wrists", "listen", "anvil", "stone", "door", "forge", "bowed", "cloth", "sword", "salute", "chained", "stand"],   // the Hooded Stranger (stand: the lean without the workbench, his picture for all his dialogue)
    arc_knight: ["gate", "turn", "throat", "knee"],   // the Arc Knight: the vigil (sword planted, helm bowed), the helm raised, the blade at your throat, fallen
    codey: ["watch", "wounded", "sign", "sand", "rise", "crossed"],   // Codey (sand: dropped by the kraken; rise: up again, a nod; crossed: arms folded as the hooded man stands)
    bear: ["grub", "charge", "watch", "rear"],   // the grizzly
    frostbitten: ["back", "noise", "front", "grab", "dead"],   // a frozen warrior on watch
    quicksand: ["sink", "haul", "crawl", "float", "rope", "deep"],   // the quicksand
    cyclone: ["arm", "eye", "thrown", "struck", "swarm", "shelter", "gift"],   // the cyclone
    carriage: ["body", "ring", "signet", "journal", "steeds", "strongbox", "purse"],   // the ruined carriage
    betrayal: ["lying", "stare", "rise"],   // the shackled companion
    scarecrow: ["stir", "behind"],   // the peculiar scarecrow (its first and its waking pictures are its own sheet's)
};

/** encounter id -> { stage id -> pose (or set:pose) }, by set */
export const ENCOUNTER_POSES = {
    garrick: {
        "amputator_garrick": { g_meet: "back", g_2: "shoulder", g_2b: "listen", g_3: "front", fallen: "fallen" },
    },
    kagerou: {
        "kagerou": { meet: "sit", meet_2: "sit", meet_2b: "pat", meet_4: "sit", meet_4b: "hat", meet_5: "dream", lore: "hat", lore_1: "hat",
            lore_2: "sit", task: "sit", task_2: "sit", sent: "hat", later: "pat", again: "hat", waiting: "sit", "return": "hand", return_2: "hand",
            return_3: "hand", return_4: "hand", reveal: "sit", reveal_2: "sit", reveal_3: "dream", reveal_4: "sit", reveal_5: "dream",
            sent_castle: "hat", waiting_castle: "sit", castle_back: "stand", castle_back_2: "stand", thanks: "stand", after: "polish",
            offer: "hat", offer_2: "dream", not_yet: "sit", joined: "stand", joined_2: "hat", member: "hat", renounce_ask: "dream", renounced: "sit",
            rejoined: "hat" },
    },
    osric: {
        "amputator_osric": { meet: "sharpen", meet_2: "look", meet_3: "look", meet_key: "chuckle", meet_4: "tap", meet_5: "tap", lore: "sharpen",
            lore_1: "chuckle", lore_ranks: "tap", lore_2: "look", task: "look", task_1: "grief", task_2: "grief", task_3: "grief", sent: "tap",
            later: "sharpen", again: "look", waiting: "look", "return": "grief", offer: "rise", offer_again: "sharpen", not_yet: "sharpen",
            joined: "give", joined_2: "rise", member: "look", renounce_ask: "weigh", renounced: "weigh", rejoined: "give" },
    },
    jaeger: {
        "jaeger": { waiting: "sit", cold: "sit", greet: "helm", smile: "helm", remember: "helm", host: "helm", ask: "helm", debt: "helm",
            told: "helm", told_2: "helm", told_3: "helm", dunno: "helm", dunno_2: "helm", again: "sit", again_told: "helm" },
        "pursuer": { captive: "stand", captive_2: "stand", captive_3: "stranger:chained", captive_4: "stand", freed_again: "stranger:stand" },
        "pursuer_won": { fled: "stand" },
    },
    nikoli: {
        "nikoli": { meet: "cats", meet_2: "helm", walk_away: "cats", after: "helm", after_2: "helm", ask: "helm", told: "helm",
            told_2: "helm", dunno: "helm", beast: "helm", beast_2: "helm", beast_3: "helm", told_later: "stand", told_later_2: "stand",
            beast_later: "stand", beast_later_2: "stand", beast_later_3: "stand", beast_waiting: "stand", beast_done: "stand", again: "stand",
            told_again: "stand", workshop: "stand", workshop_2: "stand", reunion: "stand", reunion_2: "stand", reunion_2n: "stand", reunion_3: "stand", reunion_4: "stand", reunion_4u: "stand",
            reunion_m1: "stranger:stand", reunion_5: "stand", reunion_m2: "stranger:stand", reunion_6: "codey:sign", reunion_7: "stand", reunion_7u: "stand",
            friends_after: "stand", brothers: "stand", brothers_2: "stand", brothers_door: "jaeger:stand", brothers_door_2: "jaeger:stand",
            brothers_3: "stand", brothers_j1: "jaeger:stand", brothers_4: "stand", brothers_m1: "stranger:stand", brothers_j2: "jaeger:stand",
            won: "jaeger:stand", won_j1: "jaeger:stand", won_2: "jaeger:stand", won_3: "stand", won_4: "stand", won_m1: "stranger:stand",
            won_5: "stand", won_m2: "stranger:stand", won_6: "stand" },
    },
    stranger: {
        "hooded_stranger": { meet: "stand", meet_2: "stand", meet_3: "stand", meet_4: "stand", meet_5: "stand", waiting_garb: "stand", offer_shackled1: "stand", offer_shackled1_2: "stand", offer_shackled1_3: "stand",
            give_shackled1: "stand", waiting_shackled1: "stand",
            turnin_shackled1: "stand", lore_shackled1: "stand", lore_shackled1_2: "stand", lore_shackled1_3: "stand", lore_shackled1_4: "stand", lore_shackled1_5: "stand", lore_shackled1_6: "stand", lore_shackled1_7: "stand", lore_shackled1_8: "stand",
           
            offer_shackled3: "stand",
            offer_shackled3_2: "stand", give_shackled3_pre: "stand", give_shackled3: "stand", waiting_shackled3: "stand",
           
            knight_at_gate: "stand", knight_waits: "stand",
            waiting_shackled7: "stand",
            turnin_shackled7: "stand", lore_shackled7: "stand",
            lore_shackled7_2: "stand", lore_shackled7_3: "stand", lore_shackled7_4: "stand", offer_shackled8: "stand", offer_shackled8_2: "stand", give_shackled8: "stand", waiting_shackled8: "stand",
            waiting_shackled8_2: "stand", waiting_shackled8_3: "stand", stone_given: "stand", turnin_shackled8: "stand",
            after_darius: "stand", after_darius_2: "stand", after_darius_3: "stand",
            desert_meet_2: "stand", desert_meet_3: "stand", desert_meet_4: "stand", desert_who: "stand", waiting_codey_cape: "stand",
            turnin_codey_cape: "stand", lore_codey_cape: "stand", offer_codey1: "stand", offer_codey1_2: "stand", give_codey1: "stand",
            waiting_codey1: "stand", turnin_codey1: "stand", lore_codey1: "stand", lore_codey1_2: "stand", lore_codey1_3: "stand", lore_codey1_4: "stand",
            offer_codey3: "stand", offer_codey3_2: "stand", give_codey3: "stand", waiting_codey3: "stand",
            turnin_codey3: "stand", codey_back: "stand", codey_back_2: "codey:crossed",
            codey_back_3: "stand", codey_back_4: "stand", codey_back_5: "stand", after_codey: "stand",
            friends_m: "stand", rescued_m: "stand", after_codey_2: "stand", after_codey_3: "stand" },
    },
    arc_knight: {
        "arc_knight": { ak_meet: "gate", ak_hold: "turn", ak_4: "throat", fallen: "knee", fallen_2: "knee",
            fallen_m1: "stranger:stand", fallen_m2: "stranger:stand", fallen_m3: "stranger:stand", fallen_m4: "stranger:stand" },
    },
    codey: {
        "codey": { standoff: "crossed", idle: "watch", taken: "wounded", taken_2: "wounded", taken_3: "sign", taken_waiting: "sign" },
        "codey_freed": { landed: "sand", rises: "rise" },
    },
    bear: {
        "bear_patrol": { spotted: "grub", charge: "charge", backed_off: "watch", driven_off: "rear" },
    },
    frostbitten: {
        "frostbitten_warrior_patrol": { unseen: "back", slain: "dead", distracted: "noise", robbed: "back", caught: "grab", turned: "front" },
        "frostbitten_warrior_spots_you": { spotted: "front" },
    },
    quicksand: {
        "quicksand": { sinking: "sink", hauled: "haul", crawled: "crawl", floated: "float", roped: "rope", deeper: "deep" },
    },
    cyclone: {
        "cyclone": { seized: "arm", eye: "eye", calm: "gift", thrown: "thrown", struck: "struck", swarm: "swarm", shelter: "shelter" },
    },
    carriage: {
        "ruined_carriage": { body: "body", body_loose: "body", ring_noble: "ring", ring_signet: "signet", bone_snap: "ring", journal: "journal",
            hunt: "steeds", steeds: "steeds", strongbox_noise: "steeds", found_gold: "purse", strongbox_open: "strongbox" },
    },
    betrayal: {
        "shackled_betrayal": { awake: "lying", awake_2: "lying", awake_3: "stare", rises: "rise", rises_2: "rise" },
    },
    scarecrow: {
        "peculiar_scarecrow": { discovery_2: "stir", pass_by: "behind" },
    },
};

/** The picture of a pose: 'pose' of the set `set`, or 'other:pose' of another set. Throws on a pose no set has (a typo would show nothing). */
export function poseImage(set, pose) {
    const [s, p] = pose.includes(':') ? pose.split(':') : [set, pose];
    const col = (POSE_SETS[s] || []).indexOf(p);
    if (col < 0) throw new Error(`[encounterPoses] no pose "${p}" in set "${s}"`);
    return { sheet: `poses_${s}`, col, row: 0 };
}

/** Sets the pictures of the encounters' stages (encounterDefinitions: id -> definition). Throws on a stage that is not there. */
export function applyEncounterPoses(definitions) {
    for (const [set, encounters] of Object.entries(ENCOUNTER_POSES)) {
        for (const [id, stages] of Object.entries(encounters)) {
            const def = definitions[id];
            if (!def) throw new Error(`[encounterPoses] no encounter "${id}"`);
            for (const [stageId, pose] of Object.entries(stages)) {
                const stage = def.stages && def.stages[stageId];
                if (!stage) throw new Error(`[encounterPoses] no stage "${stageId}" in "${id}"`);
                stage.image = poseImage(set, pose);
            }
        }
    }
    return definitions;
}
