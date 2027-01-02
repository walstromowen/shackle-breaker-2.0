/* ENCOUNTER POSES - who is shown, and how, on each stage of the encounters: a character seen at the angle and in the pose of what is being said
   (his back as he saws, turned to you when he turns, sitting, rising, bowing...), a scene seen as it unfolds. Each set of poses is one sheet,
   one row of 128 px cells in the order below (frontend/src/assets/icons/encounters/poses/<set>.png, registered as `poses_<set>`; PixelLab
   pictures: tools/art/encounterPoses.py). A character keeps one face through every pose: Nikolai's, Jaeger's, Kagerou's and Codey's poses are each
   edited from one picture of them (PixelLab edit-image), so the face never turns into someone else's. Nikolai and Jaeger are twins: the same
   face, Jaeger's paler, flecked with frost and more serious; the player has to tell the brothers apart by that and by what they say. A stage shows a pose of its own encounter's set by name, or
   another set's as 'set:pose' (Jaeger and the Hooded Stranger speak in Nikolai's scenes). applyEncounterPoses (encounterDefinitions.js) sets each
   listed stage's `image`; a stage not listed keeps the one it names. */

/** each set's poses, in their sheet's order */
export const POSE_SETS = {
    garrick: ["back", "front", "clear", "fallen"],   // Surgeon Garrick (each edited from his battle portrait; clear: his last sane moment)
    kagerou: ["sit", "pat", "hat", "hand", "dream", "stand", "polish"],   // Kagerou (stand: on his feet, his hat on: he never takes it off)
    headhunter: ["front", "hand", "fang", "cold", "bow", "lean"],   // Ignacio Cuervo of the Headhunters (cold: no longer smiling)
    osric: ["sharpen", "look", "tap", "chuckle", "grief", "rise", "give", "weigh"],   // Senior Surgeon Osric (only `rise` is shown)
    nikoli: ["h_back", "h_shoulder", "h_wipe", "h_talk", "h_laugh", "h_give", "h_kneel", "talk", "kneel", "laugh", "pack", "chain", "story", "alarm", "weary", "give", "stand", "cats"],   // Nikolai: bare-headed, his black-bearded face, from the first meeting in the snow on (the h_ poses, helmed, are no longer shown; stand: standing still, the big black beard; cats: his back to us, facing the snow leopards beyond the firelight: the first frame of his battle sheet's back view, tools/art/brothersBattleSheets.py)
    jaeger: ["seat", "smile", "study", "rise", "gauntlet", "door", "wounded", "captive", "stand", "sit"],   // Jaeger, Nikolai's twin, bare-headed from his first meeting on (the older poses, seat .. gauntlet, helmed, are no longer shown; stand: Nikolai's standing picture, the expression serious, frost specks on his skin; sit: the same, seated on a burial chest in the hoard, his greatsword across his knees)
    stranger: ["lean", "wrists", "listen", "anvil", "stone", "door", "forge", "bowed", "cloth", "sword", "salute", "chained", "stand", "dagger"],   // the Hooded Stranger (stand: the lean without the workbench, his picture for all his dialogue; dagger, and a hand on his sheathed sword: the first meeting)
    arc_knight: ["gate", "turn", "throat", "beaten"],   // the Arc Knight: the vigil (sword planted, helm bowed), the helm raised, the blade at your throat, beaten and facing you
    codey: ["watch", "wounded", "sign", "sand", "rise", "crossed"],   // Codey (sand: dropped by the kraken; rise: up again, a nod; crossed: arms folded as the hooded man stands)
    bear: ["grub", "charge", "watch", "rear"],   // the grizzly
    frozen: ["chop", "cloak", "fiddle", "dance", "hands", "block", "mug", "hearth", "fire", "mead"],   // the frozen townsfolk of Panzeria, what Nikolai left among them (story/frozenTowns.js), and a mead hall's hearth (meadHearth.js)
    frostbitten: ["back", "noise", "front", "grab", "dead"],   // a frozen warrior on watch
    quicksand: ["sink", "haul", "crawl", "float", "rope", "deep"],   // the quicksand
    cyclone: ["arm", "eye", "thrown", "struck", "swarm", "shelter", "gift"],   // the cyclone
    carriage: ["body", "ring", "signet", "journal", "steeds", "strongbox", "purse", "ring_poison", "ring_burn", "ring_frost", "ring_wind", "ring_shock"],   // the ruined carriage, and the rings on the dead man
    betrayal: ["lying", "stare", "rise"],   // the shackled companion
    scarecrow: ["stir", "behind"],   // the peculiar scarecrow (its first and its waking pictures are its own sheet's)
    cold: ["hermit_sit", "hermit_cup", "hermit_fist", "coldfire", "iced_back", "iced_break", "iced_pack", "ice_shape", "ice_eye", "ice_break", "ice_chest"],   // met in the snow (encounters/snowAndCaves.js)
    caves: ["lamp_sit", "lamp_lit", "lamp_wild", "satchel", "web_chest", "web_open", "web_burned", "web_owner"],   // met under the ground (the same)
    outpost: ["gate", "horn", "breach", "beast", "open"],   // the storming of the Panzerian outpost, and the hatch in its yard
    dig: ["cabin", "torn", "wedge", "frieze", "shackle", "rift", "sit", "coat", "coal", "cist_kneel", "cist_fold"],   // the halls' fire and water, and the ride in the Maulwurf
    found: ["hands", "cape", "tracks", "tracks_blood"],   // things found: the hands in the glacier, Codey's cape, tracks in the snow
    forest: ["still", "awake", "down", "tag"],   // the hanged of the Marionette Forest (encounters/hangingShroud.js)
};

/** encounter id -> { stage id -> pose (or set:pose) }, by set */
export const ENCOUNTER_POSES = {
    garrick: {   // (his back until he gets up and comes over to you)
        "amputator_garrick": { g_meet: "back", g_2: "back", g_2b: "back", g_3: "front", back_away: "front", fallen: "clear", fallen_2: "fallen" },
    },
    kagerou: {
        "kagerou": { meet: "sit", meet_2: "sit", meet_2b: "pat", meet_4: "sit", meet_4b: "hat", meet_5: "dream", lore: "hat", lore_1: "hat",
            lore_2: "sit", task: "sit", task_2: "sit", sent: "hat", later: "pat", again: "hat", waiting: "sit", "return": "hand", return_2: "hand",
            return_3: "hand", return_4: "hand", reveal: "sit", reveal_2: "sit", reveal_3: "dream", reveal_4: "sit", reveal_5: "dream",
            sent_castle: "hat", waiting_castle: "sit", castle_back: "stand", castle_back_2: "stand", thanks: "stand", after: "polish",
            offer: "hat", offer_2: "dream", not_yet: "sit", joined: "stand", joined_2: "hat", member: "hat", renounce_ask: "dream", renounced: "sit",
            rejoined: "hat" },
    },
    headhunter: {   // (one picture of him for most of what he says; the others where he does something)
        "headhunter": { calls: "lean", meet: "lean", meet_2: "hand", lore: "front", lore_2: "front", rack: "fang", rack_seen: "fang", rack_seen_2: "cold", rack_unseen: "fang", task: "front", task_2: "front", task_3: "front",
            why: "front", sent: "front", later: "front", again: "lean", waiting: "lean", bait: "cold", bait_2: "cold", bait_paid: "cold", bait_laughs: "front", bait_same: "cold", bait_worked: "cold", "return": "front", return_2: "front",
            return_3: "fang", return_4: "front", offer: "front", offer_2: "front", not_yet: "front", joined: "bow", joined_2: "cold", member: "front", renounce_ask: "cold", renounced: "front", rejoined: "front", after: "front" },
    },
    osric: {   // (one picture of him for everything he says: on his feet, leaning on his cane)
        "amputator_osric": { meet: "rise", meet_3: "rise", meet_key: "rise", meet_4: "rise", meet_5: "rise", lore: "rise",
            lore_1: "rise", lore_ranks: "rise", lore_2: "rise", task: "rise", task_1: "rise", task_2: "rise", task_3: "rise", sent: "rise",
            later: "rise", again: "rise", waiting: "rise", "return": "rise", gift: "rise", offer: "rise", offer_again: "rise", not_yet: "rise",
            joined: "rise", joined_2: "rise", member: "rise", renounce_ask: "rise", renounced: "rise", rejoined: "rise" },
    },
    jaeger: {
        "jaeger": { waiting: "sit", cold: "sit", greet: "stand", smile: "stand", remember: "stand", host: "stand", ask: "stand", debt: "stand",
            told: "stand", told_2: "stand", told_3: "stand", dunno: "stand", dunno_2: "stand", gift: "stand", goes: "stand" },
        "pursuer": { captive: "stand", captive_2: "stand", captive_3: "stranger:chained", captive_4: "stand", freed_again: "stranger:stand" },
        "pursuer_won": { fled: "stand" },
    },
    nikoli: {
        "nikoli": { meet: "cats", meet_2: "stand", walk_away: "cats", after: "stand", after_2: "stand", ask: "stand", told: "stand",
            told_2: "stand", dunno: "stand", beast: "stand", beast_2: "stand", beast_3: "stand", told_later: "stand", told_later_2: "stand",
            beast_later: "stand", beast_later_2: "stand", beast_later_3: "stand", beast_waiting: "stand", beast_done: "stand", again: "stand",
            told_again: "stand", workshop: "stand", workshop_2: "stand", reunion: "stand", reunion_2: "stand", reunion_2n: "stand", reunion_3: "stand", reunion_4: "stand", reunion_4u: "stand",
            reunion_m1: "stranger:stand", reunion_5: "stand", reunion_m2: "stranger:stand", reunion_6: "codey:sign", reunion_7: "stand", reunion_7u: "stand",
            friends_after: "stand", brothers: "stand", brothers_2: "stand", brothers_door: "jaeger:stand", brothers_door_2: "jaeger:stand",
            brothers_3: "jaeger:stand", brothers_j1: "jaeger:stand", brothers_4: "jaeger:stand", brothers_m1: "stranger:stand", brothers_j2: "jaeger:stand",
            won: "jaeger:stand", won_j1: "jaeger:stand", won_2: "jaeger:stand", won_3: "stand", won_4: "stand", won_m1: "stranger:stand",
            won_5: "stand", won_m2: "stranger:stand", won_6: "stand" },
    },
    stranger: {
        "hooded_stranger": { forge: "dagger", forge_3: "dagger", forge_thanks: "stand", forge_watch: "dagger", forge_throat: "dagger", forge_back: "stand", forge_disarm: "dagger", forge_mad: "stand", forge_leave: "stand", forge_neighbors: "stand", forge_drawn: "dagger", forge_fair: "stand", meet_2: "stand", meet_3: "stand", meet_5: "stand", waiting_garb: "stand", offer_shackled1: "stand", offer_shackled1_2: "stand", offer_shackled1_3: "stand",
            give_shackled1: "stand", waiting_shackled1: "stand",
            turnin_shackled_return: "stand", lore_shackled1: "stand", lore_shackled1_2: "stand", lore_shackled1_3: "stand", lore_shackled1_4: "stand", lore_shackled1_5: "stand", lore_shackled1_6: "stand", lore_shackled1_8: "stand", lore_darius_who: "stand", quiet_papers: "stand", lore_darius: "stand", lore_darius_2: "stand", lore_darius_3: "stand", lore_darius_4: "stand", lore_darius_5: "stand", lore_darius_6: "stand", lore_darius_7: "stand", lore_darius_8: "stand", lore_darius_9: "stand", lore_darius_10: "stand",
           
            offer_shackled3: "stand",
            offer_shackled3_2: "stand", give_shackled3: "stand", waiting_shackled3: "stand",
           
            turnin_shackled3: "stand", lore_shackled3: "stand", lore_shackled3_2: "stand", knock: "stand", knight_at_gate: "stand", knight_waits: "stand", camp_meet: "stand", camp_orders: "stand", camp_seal: "stand", camp_listen: "stand", camp_decree: "stand", camp_why: "stand", camp_city: "stand", camp_choice: "stand", camp_go: "stand",
            waiting_shackled7: "stand",
            turnin_shackled7: "stand", lore_shackled7: "stand",
            lore_shackled7_2: "stand", lore_shackled7_3: "stand", lore_shackled7_4: "stand", offer_shackled8: "stand", offer_shackled8_2: "stand", give_shackled8: "stand",
            waiting_shackled8_2: "stand", waiting_shackled8_3: "stand", stone_given: "stand", turnin_shackled8: "stand", darius_why: "stand", darius_why_2: "stand", sands_meet: "stand", old_letter: "stand", old_letter_3: "stand", old_letter_4: "stand", old_letter_5: "stand", old_letter_6: "stand",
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
        "arc_knight": { ak_meet: "gate", ak_hold: "turn", ak_4: "throat", fallen: "beaten", fallen_2: "beaten", fallen_3: "beaten",
            fallen_m1: "stranger:stand", fallen_m2: "stranger:stand", fallen_m3: "stranger:stand" },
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
        "ruined_carriage": { body: "body", body_loose: "body", ring_nobles_ring: "ring", ring_royal_guards_signet: "signet", bone_snap: "ring", journal: "journal",
            ring_poisonous_ring: "ring_poison", ring_burning_ring: "ring_burn", ring_frozen_ring: "ring_frost", ring_gusting_ring: "ring_wind", ring_shocking_ring: "ring_shock",
            hunt: "steeds", steeds: "steeds", strongbox_noise: "steeds", found_gold: "purse", strongbox_open: "strongbox" },
    },
    betrayal: {
        "shackled_betrayal": { awake: "lying", awake_2: "lying", awake_3: "stare", rises: "rise", rises_2: "rise" },
    },
    scarecrow: {
        "peculiar_scarecrow": { back_away: "behind" },
    },
    cold: {
        "hermits_fire": { discovery: "hermit_sit", beside_him: "hermit_sit", something_hot: "hermit_cup", cold_fire: "coldfire", the_lesson: "hermit_fist", seen: "hermit_sit",
            walk_on: "hermit_sit" },
        "iced_patrol": { discovery: "iced_back", pack_out: "iced_pack", broken_free: "iced_break", stands_down: "frostbitten:back", a_crack: "iced_break", left_standing: "iced_back" },
        "under_the_ice": { discovery: "ice_shape", softly: "ice_chest", still: "ice_eye", it_breaks: "ice_break" },
    },
    caves: {
        "lamp_in_the_dark": { discovery: "lamp_sit", lamp_lit: "lamp_lit", he_listens: "lamp_sit", satchel: "satchel", lamp_out: "lamp_wild", count_goes_on: "lamp_sit" },
        "webbed_chest": { discovery: "web_chest", cut_free: "web_open", burned: "web_burned", the_owner: "web_owner", left_it: "web_chest" },
        "webbed_chest_won": { won: "web_open" },
        "cave_in": { spider_nest: "web_owner" },
    },
    outpost: {
        "outpost_storm": { gate: "gate", gate_n1: "nikoli:stand", gate_m1: "stranger:stand", gate_horn: "horn" },
        "outpost_breach": { breach: "breach", breach_m1: "stranger:stand" },
        "outpost_yard": { yard: "stranger:bowed" },
        "outpost_taken": { taken: "beast", taken_n1: "nikoli:stand", taken_m1: "stranger:stand", taken_n2: "nikoli:stand" },
        "halls_hatch": { hatch: "nikoli:pack", hatch_n1: "nikoli:pack", hatch_m1: "stranger:stand", hatch_n2: "nikoli:stand", opened: "open", opened_n1: "nikoli:stand", opened_m1: "stranger:stand",
            opened_n2: "nikoli:stand", waiting: "open" },
    },
    dig: {
        "great_forge_won": { coal: "coal" },
        "halls_cistern": { kneels: "cist_kneel" },
        "halls_cistern_won": { folds: "cist_fold" },
        "maulwurf": { dig: "cabin", claws: "torn" },
        "dig_kennels": { wedge: "wedge", slows: "cabin" },
        "dig_engines": { drive: "cabin", blocks: "frieze" },
        "dig_deep": { tick: "sit", knife: "sit", knife_m1: "sit", coat: "coat", steps: "shackle", slip: "rift", fall: "rift" },
    },
    found: {
        "glass_hands": { prints: "hands", cold: "hands" },
        "codey_cape": { found: "cape" },
        "tracks_in_the_snow": { discovery: "tracks", tracks_lost: "tracks", tracks_continue: "tracks", tracks_lost_again: "tracks", crimson_snow: "tracks_blood" },
    },
};

/** The picture of a pose: 'pose' of the set `set`, or 'other:pose' of another set. Throws on a pose no set has (a typo would show nothing). */
export function poseImage(set, pose) {
    const [s, p] = pose.includes(':') ? pose.split(':') : [set, pose];
    const col = (POSE_SETS[s] || []).indexOf(p);
    if (col < 0) throw new Error(`[encounterPoses] no pose "${p}" in set "${s}"`);
    return { sheet: `poses_${s}`, col, row: 0 };
}

/** The picture a stage's `left` names (the character in the player's place; EncounterModel.getLeft): null when it is the player; {} when it is nobody. */
export function leftPicture(left) {
    if (!left || left === 'player') return null;
    if (left === 'none') return {};
    return typeof left === 'string' ? poseImage(null, left) : { col: 0, row: 0, ...left };
}

/** a voice (voiceLines.js SPEAKERS) -> the set of poses of whoever it belongs to, or their battle portrait */
const FACE_OF = { MADMAN: 'madmanPortrait', MAGIC_ADDICT: 'magicAddictPortrait', NIKOLI: 'nikoli', JAEGER: 'jaeger', STRANGER: 'stranger', OSRIC: 'osric', GARRICK: 'garrick', KAGEROU: 'kagerou', HEADHUNTER: 'headhunter', ARC_KNIGHT: 'arc_knight' };

/** With a character on each side: which of them is speaking, 'left' or 'right'; null when neither is (the narrator, or someone not in the picture). */
export function speakingSide(speaker, text, left, right) {
    const face = FACE_OF[speaker], sheet = /Portrait$/.test(face) ? face : `poses_${face}`;
    if (!FACE_OF[speaker] || !left || !right || !/^\s*(\[[^\]]*\]\s*)*"/.test(text || '')) return null;
    if ((left.sheet === sheet) === (right.sheet === sheet)) return null;
    return left.sheet === sheet ? 'left' : 'right';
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
