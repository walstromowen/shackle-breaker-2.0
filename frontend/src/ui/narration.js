/**
 * ui/narration.js
 *
 * The pacing of an encounter's text, in ONE place, shared by EncounterController (what a click / key may do right now) and
 * EncounterRenderer (what is on screen right now). They must agree to the millisecond, so neither keeps its own numbers.
 *
 * The text is told like the opening of a story: word by word, each word rising out of the dark, with the pause a narrator would
 * make at a comma, a full stop, an ellipsis or a new paragraph. The choices fade in beside it as it begins, one after another, and
 * can be picked before it is all said. The words themselves are not skipped by clicking: the player has to HOLD (see HOLD_TO_SKIP).
 *
 * Times are seconds on the controller's `textTimer`. A stage's words start at TEXT_START; a new stage begins the timer BEAT
 * seconds earlier, so there is a moment of darkness before its first word.
 */
export const NARRATION = {
    TEXT_START: 2.6,          // textTimer value at which the first word begins: just after the title / columns intro has finished fading in
    BEAT: 0.5,                // darkness between a stage change and its first word (the pictures finish their 0.4s cross-fade first)
    WORD_FADE: 1.1,           // how long one word takes to rise out of the dark
    WORD_RISE: 9,             // px a word travels upward while it appears
    EMBER_GLOW: 1.6,          // how long a fresh word keeps its warm ember tint

    BASE: 0.16,               // seconds before the next word, plus
    PER_CHAR: 0.011,          //   this much per letter of the word just shown
    PAUSE: {
        comma: 0.30,          // , ; :
        dash: 0.55,           // a dash
        sentence: 0.85,       // . ! ?
        ellipsis: 1.10,       // ... or the single character
        paragraph: 1.40       // a blank line between paragraphs (added to the sentence pause)
    },

    DWELL: 1.4,               // where the choices wait for the words (the prologue: EncounterController._choicesFrom): silence after the last one
    DECISION_FADE: 1.1,       // one choice fading in
    DECISION_STAGGER: 0.3,    // gap between one choice starting and the next
    DECISION_READY: 0.85,     // a choice can be picked once it is this visible

    HOLD_TO_SKIP: 0.8,        // seconds the button / Enter / Space must be held to skip ahead
    ACTION_PADDING: { min: 1.4, max: 3.2, perChar: 0.03 }   // a short rest after a typed result message before the story goes on
};

/** The timer value a new stage / message starts at (a beat of darkness, then the words). */
export const STAGE_START_TIMER = NARRATION.TEXT_START - NARRATION.BEAT;

const PLAN_CACHE = new Map();
const VOICE_TIMING = new Map();   // text -> its voiced parts, for a plan that keeps time with the recording (setVoiceTiming)

const bare = (w) => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');

/**
 * The words of `text` are about to be spoken by recorded clips: `parts` is the recording in order, [{ text, dur }] (a clip: its words and its
 * length in seconds) and [{ pause }]. The text's reveal then keeps time with it: each word appears as it is said (spread over its clip by the
 * letters before it), words that are not spoken (a stage direction) appear with the next spoken one, and the last word is not done before
 * the voice is. Clear it with clearVoiceTiming(text) (or call again with null).
 */
export function setVoiceTiming(text, parts) {
    const key = String(text || '');
    PLAN_CACHE.delete(key);
    if (parts && parts.some(p => p.text)) VOICE_TIMING.set(key, parts); else VOICE_TIMING.delete(key);
    if (VOICE_TIMING.size > 50) VOICE_TIMING.delete(VOICE_TIMING.keys().next().value);
}
export function clearVoiceTiming(text) { setVoiceTiming(text, null); }

function voicedPlan(key, parts) {
    // the spoken words, each with the time it is said
    const said = [];
    let t = 0, total = 0;
    for (const p of parts) {
        if (p.pause) { t += p.pause; continue; }
        const words = String(p.text).split(/\s+/).filter(Boolean);
        const letters = words.reduce((n, w) => n + w.length + 1, 0) || 1;
        let before = 0;
        // each word when it is said: the clip's own word timings (forced alignment, tools/voice) when it has them, else spread evenly by letters
        const timed = Array.isArray(p.w) && p.w.length === words.length;
        words.forEach((w, i) => { said.push({ w: bare(w), at: t + (timed ? p.w[i] : p.dur * 0.94 * (before / letters)) }); before += w.length + 1; });
        t += p.dur;
    }
    total = t;
    // the words on screen, matched in order to the spoken ones
    const starts = [];
    let k = 0;
    const shown = [];
    for (const paragraph of key.split('\n')) for (const w of paragraph.split(' ').filter(Boolean)) shown.push(w);
    for (let i = 0; i < shown.length; i++) {
        const b = bare(shown[i]);
        if (b && k < said.length && said[k].w === b) { starts.push(said[k].at); k++; continue; }
        // not said (a direction, punctuation): with the next spoken word, or at the end
        starts.push(k < said.length ? said[k].at : total);
    }
    for (let i = 1; i < starts.length; i++) if (starts[i] < starts[i - 1]) starts[i] = starts[i - 1];
    const lastStart = starts.length ? starts[starts.length - 1] : 0;
    return { starts, duration: Math.max(starts.length ? lastStart + NARRATION.WORD_FADE * 0.6 : 0, total), voiced: true };
}

/**
 * The reveal schedule of a text: `starts[i]` is when word i begins (seconds after TEXT_START), `duration` is when the last word has
 * finished appearing. Words are counted exactly as the renderer lays them out: paragraphs split at "\n", words split at spaces.
 */
export function narrationPlan(text) {
    const key = String(text || '');
    let plan = PLAN_CACHE.get(key);
    if (plan) return plan;
    if (VOICE_TIMING.has(key)) {
        plan = voicedPlan(key, VOICE_TIMING.get(key));
        PLAN_CACHE.set(key, plan);
        return plan;
    }

    const starts = [];
    let t = 0;
    const paragraphs = key.split('\n');
    paragraphs.forEach((paragraph, p) => {
        const words = paragraph.split(' ').filter(Boolean);
        words.forEach((word, w) => {
            starts.push(t);
            t += NARRATION.BASE + NARRATION.PER_CHAR * word.length;
            const last = w === words.length - 1;
            if (/(\.\.\.|…)["'”’)\]]*$/.test(word)) t += NARRATION.PAUSE.ellipsis;
            else if (/[.!?]["'”’)\]]*$/.test(word)) t += NARRATION.PAUSE.sentence;
            else if (/[—–-]$/.test(word)) t += NARRATION.PAUSE.dash;
            else if (/[,;:]["'”’)\]]*$/.test(word)) t += NARRATION.PAUSE.comma;
            if (last && p < paragraphs.length - 1) t += NARRATION.PAUSE.paragraph;
        });
    });

    const lastStart = starts.length ? starts[starts.length - 1] : 0;
    plan = { starts, duration: starts.length ? lastStart + NARRATION.WORD_FADE * 0.6 : 0 };
    if (PLAN_CACHE.size > 200) PLAN_CACHE.clear();
    PLAN_CACHE.set(key, plan);
    return plan;
}

/** textTimer value at which the last word of `text` has appeared. */
export function textEndTimer(text) {
    return NARRATION.TEXT_START + narrationPlan(text).duration;
}

/** How visible choice number `index` is (0..1, eased) at `timer`. `from`: when the first begins to appear, which is with the first word. */
export function decisionAlpha(timer, index, from = NARRATION.TEXT_START) {
    const start = from + index * NARRATION.DECISION_STAGGER;
    const raw = Math.max(0, Math.min(1, (timer - start) / NARRATION.DECISION_FADE));
    return raw * raw * (3 - 2 * raw);
}

/** textTimer value at which every word of `text` is there and every one of its `count` choices is fully visible. */
export function decisionsDoneTimer(text, count, from = NARRATION.TEXT_START) {
    return Math.max(textEndTimer(text), from + Math.max(0, count - 1) * NARRATION.DECISION_STAGGER + NARRATION.DECISION_FADE);
}

/** The rest after a typed result message ("Dusk falls as you rest...") before the story moves on. */
export function actionPadding(text) {
    const p = NARRATION.ACTION_PADDING;
    return Math.max(p.min, Math.min(p.max, String(text || '').length * p.perChar));
}
