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
    kagerou: ["sit", "pat", "hat", "hand", "dream", "stand", "polish"],   // Kagerou
    osric: ["sharpen", "look", "tap", "chuckle", "grief", "rise", "give", "weigh"],   // Senior Surgeon Osric
    nikoli: ["h_back", "h_shoulder", "h_wipe", "h_talk", "h_laugh", "h_give", "h_kneel", "talk", "kneel", "laugh", "pack", "chain", "story", "alarm", "weary", "give"],   // Nikoli: helmed (h_) at the first meeting in the snow, his black-bearded face after
    jaeger: ["seat", "smile", "study", "rise", "gauntlet", "door", "wounded", "captive"],   // Jaeger: helmed as Nikoli at his first meeting (seat .. gauntlet), his own colder face after
    stranger: ["lean", "wrists", "listen", "anvil", "stone", "door", "forge", "bowed", "cloth", "sword", "salute", "chained"],   // the Hooded Stranger
    arc_knight: ["gate", "turn", "throat", "knee"],   // the Arc Knight
    codey: ["watch", "wounded", "sign"],   // Codey
    bear: ["grub", "charge", "watch", "rear"],   // the grizzly
    frostbitten: ["back", "noise", "front", "grab", "dead"],   // a frozen warrior on watch
    quicksand: ["sink", "haul", "crawl", "float", "rope", "deep"],   // the quicksand
    cyclone: ["arm", "eye", "thrown", "struck", "swarm", "shelter", "gift"],   // the cyclone
    carriage: ["body", "ring", "signet", "journal", "steeds", "strongbox", "purse"],   // the ruined carriage
    betrayal: ["lying", "stare", "rise"],   // the shackled companion
    note: ["note"],   // the Stranger's note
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
            sent_castle: "hat", waiting_castle: "sit", castle_back: "stand", castle_back_2: "stand", thanks: "stand", after: "polish" },
    },
    osric: {
        "amputator_osric": { meet: "sharpen", meet_2: "look", meet_3: "look", meet_key: "chuckle", meet_4: "tap", meet_5: "tap", lore: "sharpen",
            lore_1: "chuckle", lore_ranks: "tap", lore_2: "look", task: "look", task_1: "grief", task_2: "grief", task_3: "grief", sent: "tap",
            later: "sharpen", again: "look", waiting: "look", "return": "grief", offer: "rise", offer_again: "sharpen", not_yet: "sharpen",
            joined: "give", joined_2: "rise", member: "look", renounce_ask: "weigh", renounced: "weigh", rejoined: "give" },
    },
    jaeger: {
        "jaeger": { waiting: "seat", cold: "seat", greet: "smile", smile: "smile", remember: "study", host: "smile", ask: "study", debt: "study",
            told: "study", told_2: "smile", told_3: "rise", dunno: "study", dunno_2: "study", again: "seat", again_told: "gauntlet" },
        "pursuer": { captive: "captive", captive_2: "captive", captive_3: "stranger:chained", captive_4: "captive", freed_again: "stranger:listen" },
    },
    nikoli: {
        "nikoli": { meet: "h_back", meet_2: "h_shoulder", walk_away: "h_back", after: "h_wipe", after_2: "h_talk", ask: "h_talk", told: "h_laugh",
            told_2: "h_give", dunno: "h_talk", beast: "h_kneel", beast_2: "h_kneel", beast_3: "h_talk", told_later: "laugh", told_later_2: "give",
            beast_later: "kneel", beast_later_2: "kneel", beast_later_3: "talk", beast_waiting: "kneel", beast_done: "laugh", again: "talk",
            told_again: "pack", workshop: "chain", workshop_2: "chain", reunion: "story", reunion_2: "story", reunion_3: "laugh", reunion_4: "talk",
            reunion_m1: "stranger:lean", reunion_5: "story", reunion_m2: "stranger:listen", reunion_6: "codey:sign", reunion_7: "give",
            friends_after: "story", brothers: "story", brothers_2: "story", brothers_door: "jaeger:door", brothers_door_2: "jaeger:door",
            brothers_3: "alarm", brothers_j1: "jaeger:door", brothers_4: "alarm", brothers_m1: "stranger:bowed", brothers_j2: "jaeger:door",
            won: "jaeger:wounded", won_j1: "jaeger:wounded", won_2: "jaeger:wounded", won_3: "weary", won_4: "weary", won_m1: "stranger:listen",
            won_5: "weary", won_m2: "stranger:listen", won_6: "give" },
    },
    stranger: {
        "hooded_stranger": { meet: "wrists", meet_2: "listen", meet_3: "bowed", meet_4: "lean", offer_shackled1: "lean", offer_shackled1_2: "listen",
            give_shackled1: "lean", waiting_shackled1: "lean", waiting_shackled1_2: "anvil", waiting_shackled1_3: "anvil",
            turnin_shackled1: "wrists", lore_shackled1: "listen", lore_shackled1_2: "listen", lore_shackled1_3: "listen", offer_shackled2: "lean",
            offer_shackled2_2: "listen", give_shackled2: "listen", waiting_shackled2: "lean", waiting_shackled2_2: "anvil",
            waiting_shackled2_3: "anvil", turnin_shackled2: "listen", lore_shackled2: "listen", lore_shackled2_2: "listen", offer_shackled3: "lean",
            offer_shackled3_2: "listen", give_shackled3_pre: "listen", give_shackled3: "listen", waiting_shackled3: "lean",
            waiting_shackled3_2: "anvil", waiting_shackled3_3: "anvil", turnin_shackled3: "bowed", lore_shackled3: "listen",
            lore_shackled3_2: "bowed", knight_at_gate: "door", knight_waits: "door", knight_waits_2: "door", knight_waits_3: "door",
            offer_shackled7: "lean", offer_shackled7_2: "listen", trust_shackled7: "door", give_shackled7: "stone", waiting_shackled7: "lean",
            waiting_shackled7_2: "anvil", waiting_shackled7_3: "anvil", turnin_shackled7: "stone", lore_shackled7: "stone",
            lore_shackled7_2: "stone", offer_shackled8: "lean", offer_shackled8_2: "listen", give_shackled8: "listen", waiting_shackled8: "lean",
            waiting_shackled8_2: "anvil", waiting_shackled8_3: "anvil", turnin_shackled8: "bowed", lore_shackled8: "listen",
            lore_shackled8_2: "bowed", lore_shackled8_3: "lean", after_darius: "listen", after_darius_2: "bowed", after_darius_3: "lean",
            desert_meet: "forge", desert_meet_2: "forge", desert_meet_3: "forge", desert_meet_4: "forge", desert_who: "bowed", give_codey1: "listen",
            waiting_codey1: "lean", waiting_codey1_2: "anvil", waiting_codey1_3: "anvil", turnin_codey1: "cloth", lore_codey1: "cloth",
            offer_codey2: "lean", offer_codey2_2: "listen", give_codey2: "listen", waiting_codey2: "lean", turnin_codey2: "listen",
            lore_codey2: "listen", offer_codey3: "lean", offer_codey3_2: "listen", give_codey3: "listen", waiting_codey3: "lean",
            turnin_codey3: "salute", codey_back: "salute", codey_back_2: "bowed", codey_back_3: "anvil", after_codey: "lean", sword: "sword",
            sword_2: "sword", sword_3: "sword", friends_m: "lean", rescued_m: "bowed", after_codey_2: "door", after_codey_3: "bowed" },
        "stranger_note": { note: "note:note", note_2: "note:note" },
    },
    arc_knight: {
        "arc_knight": { ak_meet: "gate", ak_hold: "turn", ak_4: "throat", fallen: "knee", fallen_2: "knee" },
    },
    codey: {
        "codey": { idle: "watch", taken: "wounded", taken_2: "wounded", taken_3: "sign", taken_waiting: "sign" },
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
