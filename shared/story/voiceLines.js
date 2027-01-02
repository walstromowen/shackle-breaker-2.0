// shared/story/voiceLines.js: how encounter text is cut into voiced lines, and the key a recorded clip is filed under. Shared by the generation
// script (tools/voice/generateVoices.mjs, which records the clips with ElevenLabs) and the game (the encounter screen plays them), so both
// always agree on which clip belongs to which words.
//
// A stage's text becomes a list of segments: the narrator's words, a character's quoted words (`SPEAKERS` says whose), and pauses.
// The script's marks (docs/encounter-script.txt):
//   "words"          a quoted run: the speaker of this stage (SPEAKERS), else the narrator
//   [pause] [pause 3] a pause of about a second / that many seconds
//   (( words ))      shown on screen, never read
//   [Anything else]  an acting cue ("[weary chuckle]"): never shown, never read as words, but handed to ElevenLabs with the next words
//                    spoken (the segment's `said`), so the voice acts it; one with no words after it is dropped
//                    a speaker's screen whose whole text is one cue is a sound the speaker makes (Darius's "[Deep breathing]"), recorded in
//                    their voice like a line (voices.json gives the recording its acting); the screen shows "..."
// None of the marks are shown: the screen gets shownText(text).
// Quoted runs with no letters ("......") are silence.

const HIS = [[/_n\d$/, 'NIKOLI'], [/^camp_decree$/, 'DARIUS'], [/^forge_2$/, 'MADMAN'], [/./, 'STRANGER']];
const THREE = [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI'], [/_j\d$/, 'JAEGER']];
const HALLS_STORY = Object.fromEntries(['jaeger_bridge', 'jaeger_bridge_won', 'outpost_return', 'nikoli_halls', 'jaeger_halls', 'great_forge', 'great_forge_won',
    'halls_cistern', 'halls_cistern_won', 'maulwurf', 'dig_kennels', 'dig_engines', 'dig_deep', 'maulwurf_tunnel'].map((id) => [id, THREE]));

/* Which encounters are voiced (the generation script records only these, so a draft is never paid for), and who speaks the quoted words of
   each stage: a list of [stage id pattern, speaker]. Unquoted words are always the NARRATOR. */
export const VOICED = {
    prologue: [[/addict/, 'MAGIC_ADDICT'], [/./, 'MADMAN']],   // the prisoners of the convoy (and the narrator, where the player looks at something)
    hooded_stranger: HIS, stranger_forge: HIS, stranger_forge_won: HIS,   // (act III's council: Nikolai speaks in its council_*_n1 stages; the first meeting: a madman in forge_2)
    mysterious_altar: [[/^darius_/, 'DARIUS']],
    catacombs_altar: [],   // the narrator only
    act_two: [[/^long_dark$|^truth$/, 'DARIUS'], [/^the_mage$/, 'KING'], [/_m\d$/, 'STRANGER']],
    nikoli: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],   // act 3: _m1 / _m2 stages are Mentoras, _j1 / _j2 Jaeger
    nikoli_after_battle: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],   // the same stages as nikoli: the same clips
    brothers_won: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],
    codey: [], stranger_mark: [],   // the narrator only
    pursuer: [[/^captive_3$|^freed/, 'STRANGER'], [/./, 'JAEGER']],
    pursuer_won: [[/./, 'STRANGER']],
    // act III (story/encounters/story/heroesNorth.js): _m1 stages are Mentoras, _n1 Nikolai; Codey signs, and the narrator tells it
    outpost_storm: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']], outpost_breach: [[/_m\d$/, 'STRANGER']], outpost_yard: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']],
    outpost_taken: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']], halls_hatch: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']],
    // in the halls (story/encounters/story/maulwurf.js): _m1 Mentoras, _n1 Nikolai, _j1 Jaeger
    ...HALLS_STORY,
    mirage_vortex: [],       // the narrator only
    dry_kraken_ambush: [],   // the narrator only: Codey speaks with his hands
    codey_freed: [],
    jaeger: [[/./, 'JAEGER']],   // Nikolai's brother, posing as him: Nikolai's voice, played cold
    arc_knight: [[/_m\d$/, 'STRANGER'], [/./, 'ARC_KNIGHT']],   // an Arc Knight, act 1's mini boss (story/encounters/story/arcKnight.js; its fallen_m stages are the hooded man's)
    arc_knight_fallen: [[/_m\d$/, 'STRANGER'], [/./, 'ARC_KNIGHT']],   // fallen_m1 .. m4: the hooded man, after the fight
    arc_knight_patrol: [],                          // the narrator only: they say nothing
    amputator_osric: [[/./, 'OSRIC']],              // the Amputators: Senior Surgeon Osric (story/encounters/story/amputators.js)
    amputator_garrick: [[/./, 'GARRICK']],          // and Surgeon Garrick, going mad
    amputator_garrick_fallen: [[/./, 'GARRICK']],
    kagerou: [[/./, 'KAGEROU']],                    // Kagerou, the straw-hat swordsman in the desert (story/encounters/story/kagerou.js)
    // the world's encounters: the narrator, and the few who speak
    a_disturbing_sight: [[/./, 'MADMAN']],          // the cursed madmen of the grass and the villages
    madman_spots_you: [[/./, 'MADMAN']],            // one who sees you coming
    mead_hearth: [],                                // the hearth of a Panzerian mead hall: the narrator only
    hanging_shroud: [],                             // the hanged of the Marionette Forest: the narrator only
    legionary_patrol: [], legionary_spots_you: [],  // the legionaries on patrol: the narrator only
    paludis_mad_man: [], paludis_mad_man_sees: [], paludis_mad_woman: [], paludis_mad_woman_sees: [], paludis_rug: [], house_ambush: [],   // the mad in its streets, and the rugs the cellar may be under
    watchman_patrol: [], watchman_spots_you: [],    // the watch of Vicus Paludis, and the storming of it: the narrator only
    paludis_barred: [], paludis_front: [], paludis_square: [], paludis_square_2: [], paludis_square_won: [], paludis_steps: [], paludis_steps_2: [], paludis_steps_won: [], darius_ledger: [],
    paludis_letter: [[/^letter_/, 'DARIUS']],   // (his letters to the town)
    frozen_trapper_patrol: [], frozen_trapper_spots_you: [],  // the frozen trappers on the prowl: the narrator only
    frostbitten_warrior_patrol: [], frostbitten_warrior_spots_you: [],  // the outposts' frozen warriors on watch: the narrator only
    border_duel: [],             // the two still at it by the border river: the narrator (not recorded yet)
    patrol_down: [],             // a hunted patrol beaten (story/hunts.js): the narrator
    outpost_garrison_down: [],   // one of the besieged outpost's garrison beaten (encounters/outpostGarrison.js): the narrator
    sand_king: [], sand_king_fallen: [],  // the Sand Castle's king: the narrator only
    suspicious_merchant: [[/./, 'MADMAN']],         // the mad peddler, in the madmen's voice (and the giggling of his friends)
    crazed_shopkeeper: [[/./, 'SHOPKEEPER']],       // the village shopkeeper, terrified, and madder each act
    aftermath: [[/./, 'SURVIVOR']],                 // the legionary left standing
    wounded_mutt: [], bear_patrol: [], bonfire: [], wild_hunt: [], treasure_chest: [], strange_obelisk: [], iron_chest: [], tracks_in_the_snow: [], codey_cape: [],
    quicksand: [], cyclone: [], cyclone_heart: [], ruined_carriage: [], ruined_carriage_cleared: [], peculiar_scarecrow: [], old_gravestone: [],
    hermits_fire: [[/./, 'HERMIT']], iced_patrol: [], under_the_ice: [], lamp_in_the_dark: [[/./, 'LOST_MINER']], webbed_chest: [], webbed_chest_won: [],
    cave_in: [], arrow_trap: [], pit_trap: [], swinging_axes: [], catacomb_vault_door: [], infernus_sentinel: [], infernus_sentinel_fallen: [],
    // the houses by the workshop, the altar's two followers, the weeping woman, and the hunt in the Marionette Forest
    neighbor_madman: [[/./, 'MADMAN']], neighbor_addict: [[/^waits$|^comes$/, 'MADMAN'], [/./, 'MAGIC_ADDICT']], altar_followers: [[/^hears$/, 'MAGIC_ADDICT']],
    weeping_woman: [[/./, 'MADWOMAN']], weeping_woman_won: [], headhunter: [[/./, 'HEADHUNTER']], nightmare_kill: [], poachers_nightmare: [],
    shackled_betrayal: [], shackled_betrayal_end: []   // the narrator only (the carriage's journal and the sentinel's last whisper are read by him)
};

/* Who speaks the quoted words of a stage (also used by tools/dialogueScript.mjs for the script's NAME: tags) */
export const SPEAKERS = {
    prologue: [[/addict/, 'MAGIC_ADDICT'], [/./, 'MADMAN']],
    hooded_stranger: HIS, stranger_forge: HIS, stranger_forge_won: HIS,   // (act III's council: Nikolai speaks in its council_*_n1 stages; the first meeting: a madman in forge_2)
    mysterious_altar: [[/^darius_/, 'DARIUS']],
    // the three frozen towns (not recorded yet): Nikolai's words where he left them, Mentoras, and the townsfolk
    holzheim: [[/^alive$/, 'MADMAN'], [/./, 'NIKOLI']], aschfeld: [[/^warm$/, 'MADWOMAN'], [/./, 'NIKOLI']], aschfeld_won: [[/./, 'NIKOLI']],
    hohenfest: [[/_m1$/, 'STRANGER'], [/^music$/, 'MADMAN'], [/./, 'NIKOLI']], hohenfest_won: [[/_m1$/, 'STRANGER']], jaeger_notice: [[/./, 'JAEGER']],
    nikolai_hunters: [[/^order$|^again$/, 'JAEGER'], [/_m1$/, 'STRANGER']],   // the order his men came with, and Mentoras (not recorded yet)
    paludis_letter: [[/^letter_/, 'DARIUS']],   // his letters to the town
    act_two: [[/^long_dark$|^truth$/, 'DARIUS'], [/^the_mage$/, 'KING'], [/_m\d$/, 'STRANGER']],     // his own words: in the vision of his life, and as he dies
    nikoli: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],
    nikoli_after_battle: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],
    brothers_won: [[/_m\d$/, 'STRANGER'], [/_j\d$/, 'JAEGER'], [/./, 'NIKOLI']],
    pursuer: [[/^captive_3$|^freed/, 'STRANGER'], [/./, 'JAEGER']],
    pursuer_won: [[/./, 'STRANGER']],
    outpost_storm: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']], outpost_breach: [[/_m\d$/, 'STRANGER']], outpost_yard: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']],
    outpost_taken: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']], halls_hatch: [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI']],
    ...HALLS_STORY,
    // the outpost and the halls on the new road (story/encounters/story/roadNorth.js; not recorded yet)
    ...Object.fromEntries(['north_gate', 'north_breach', 'north_beast', 'north_taken', 'north_landing', 'north_cage', 'north_cage_won', 'north_cage_tame', 'north_bridge', 'north_bridge_won'].map((id) => [id, THREE])),
    jaeger: [[/./, 'JAEGER']],
    a_disturbing_sight: [[/./, 'MADMAN']],
    madman_spots_you: [[/./, 'MADMAN']],
    weeping_woman: [[/./, 'MADWOMAN']],
    altar_followers: [[/^hears$/, 'MAGIC_ADDICT']],
    neighbor_madman: [[/./, 'MADMAN']], neighbor_addict: [[/^waits$|^comes$/, 'MADMAN'], [/./, 'MAGIC_ADDICT']],
    suspicious_merchant: [[/./, 'MADMAN']],
    crazed_shopkeeper: [[/./, 'SHOPKEEPER']],
    aftermath: [[/./, 'SURVIVOR']],
    arc_knight: [[/_m\d$/, 'STRANGER'], [/./, 'ARC_KNIGHT']],
    arc_knight_fallen: [[/_m\d$/, 'STRANGER'], [/./, 'ARC_KNIGHT']],   // fallen_m1 .. m4: the hooded man, after the fight
    amputator_osric: [[/./, 'OSRIC']],
    amputator_garrick: [[/./, 'GARRICK']],
    amputator_garrick_fallen: [[/./, 'GARRICK']],
    kagerou: [[/./, 'KAGEROU']],
    headhunter: [[/./, 'HEADHUNTER']],
    hermits_fire: [[/./, 'HERMIT']],          // the old man by the fire that gives no heat
    lamp_in_the_dark: [[/./, 'LOST_MINER']]   // the man counting in the dark
};

/** Whose voice a speaker is read in, where it is not their own: in the prologue the magic addict has the madmen's. */
const READ_BY = { prologue: { MAGIC_ADDICT: 'MADMAN' } };

/** The voice a stage's quoted words are read in (segmentsOf, and so the clips and the recordings); speakerOf says who is talking, and whose picture is lit. */
export function voiceOf(encounterId, stageId) {
    const who = speakerOf(encounterId, stageId);
    return (READ_BY[encounterId] || {})[who] || who;
}

export function speakerOf(encounterId, stageId) {
    const rules = SPEAKERS[encounterId] || [];
    const hit = rules.find(([re]) => re.test(stageId || ''));
    return hit ? hit[1] : null;
}

/** The words as they are compared: straight quotes, single spaces, trimmed (a change of spacing or quote style is not a new line). */
export function normalize(text) {
    return String(text || '')
        .replace(/\bNikolai\b/g, 'Nikoli')   // (how he was spelled when he was recorded, and how he is said: the clips, and voices.json, are filed under it)
        .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, ' - ')
        .replace(/\s+/g, ' ').trim();
}

const CUE = /\[[^\]]*\]/g;
const isPause = (mark) => /^\[\s*pause(?:\s+[\d.]+)?\s*\]$/i.test(mark);

/** The words a text shows on screen: without its pauses and acting cues, and with the words of its (( )) marks but not the marks. A screen
 *  that is only marks shows "..." (Darius breathing). */
export function shownText(text) {
    const raw = String(text || '');
    if (!/[[(]/.test(raw)) return raw;
    const out = raw
        .replace(/\(\(\s*([\s\S]*?)\s*\)\)/g, '$1')
        .replace(CUE, ' ')
        .split('\n').map(l => l.replace(/[ \t]+/g, ' ').replace(/ ([,.!?;:])/g, '$1').replace(/(^|\s)" (?=\S)/g, '$1"').trim()).join('\n')
        .replace(/^\n+|\n+$/g, '');
    return out || (raw.trim() ? '...' : '');
}

/** The segments of a text: [{ speaker, text }] and [{ pause: seconds }], in order. A segment with an acting cue also has `said`: its words with
 *  the cues where they fall ("[weary chuckle] No lock, I take it?"), what ElevenLabs is given; `text` (its key) is the words alone. */
export function segmentsOf(encounterId, stageId, text) {
    const speaker = voiceOf(encounterId, stageId);
    const out = [];
    // a speaker's screen that is nothing but a direction ("[Deep breathing]"): a sound they make, voiced as they are
    const only = String(text || '').trim();
    if (speaker && /^\[[^\]]*\]$/.test(only) && !/^\[\s*pause\b/i.test(only)) return [{ speaker, text: normalize(only) }];
    let t = String(text || '').replace(/\(\([\s\S]*?\)\)/g, ' ');            // shown, not read
    let cue = '';                                                              // acting cues waiting for the next words spoken
    const push = (who, words) => {
        const w = normalize(words);
        if (!/[a-z0-9]/i.test(w)) return;                                      // punctuation only: silence
        const said = cue ? `${cue} ${w}` : w;
        const last = out[out.length - 1];
        if (last && last.speaker === who && !last.pause) {
            if (cue || last.said) last.said = normalize((last.said || last.text) + ' ' + said);
            last.text = normalize(last.text + ' ' + w);
        } else out.push(cue ? { speaker: who, text: w, said } : { speaker: who, text: w });
        cue = '';
    };
    // split into quoted / unquoted runs, then each run at its bracket marks
    for (const m of t.matchAll(/"([^"]*)"|([^"]+)/g)) {
        const quoted = m[1] !== undefined;
        const who = quoted ? (speaker || 'NARRATOR') : 'NARRATOR';
        const run = quoted ? m[1] : m[2];
        for (const part of run.split(/(\[[^\]]*\])/)) {
            const mark = part.match(/^\[\s*pause(?:\s+([\d.]+))?\s*\]$/i);
            if (mark) { out.push({ pause: Math.min(10, Number(mark[1] || 1)) }); continue; }
            if (/^\[[^\]]*\]$/.test(part)) { cue = normalize(cue + ' ' + part); continue; }   // an acting cue: with the next words
            push(who, quoted ? `"${part}"` : part);
        }
    }
    // a quoted segment is spoken without its quote marks
    for (const s of out) if (s.text) { s.text = normalize(s.text.replace(/"/g, '')); if (s.said) s.said = normalize(s.said.replace(/"/g, '')); }
    return out.filter(s => s.pause || s.text);
}

/** The key a clip is filed under: who says it and the exact words (cyrb53, a small fast string hash; 14 hex digits). */
export function lineKey(speaker, text) {
    const str = `${speaker}|${normalize(text)}`;
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** Every line of a voiced encounter: [{ encounterId, stageId, speaker, text, key, said? }] (stage texts and the lines choices say when picked). */
export function linesOf(encounterId, encounter) {
    const lines = [];
    for (const [stageId, stage] of Object.entries(encounter.stages || {})) {
        const texts = [stage.text, ...(stage.decisions || []).map(d => d.customActionText)].filter(Boolean);
        for (const text of texts) for (const s of segmentsOf(encounterId, stageId, text)) {
            if (s.text) lines.push({ encounterId, stageId, speaker: s.speaker, text: s.text, key: lineKey(s.speaker, s.text), ...(s.said ? { said: s.said } : {}) });
        }
    }
    return lines;
}
