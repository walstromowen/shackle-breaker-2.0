// shared/abilities/forbiddenTruths.js: what an Insight shows whoever it comes to. An Insight is not a thing somebody hands over: it is something nobody
// was meant to know. Whenever one is gained, one of its element's truths is told (frontend: ui/revelation.js). Data only.
// What sends them is never said here: only that something does (docs/story.md: what the game does not explain).
export const FORBIDDEN_TRUTHS = {
    fire: ['The first fire was never lit. It was woken, and it has been hungry ever since.', 'Every flame is the same flame. It remembers everything it has eaten.'],
    water: ['The sea has no floor. There is only a place where the light gives up.', 'Something far below is counting the drowned. It has left room for you.'],
    earth: ['The mountains are not standing. They are lying very still.', 'The roots do not hold the earth together. They hold something down.'],
    lightning: ['The storm is not blind. Between the flashes, it has been learning your face.', 'The thunder is only the door closing. You have never asked who came in.'],
    ice: ['Nothing under the ice is dead. It is waiting to be remembered.', 'The cold came first. All the warmth there ever was is a short mistake.'],
    wind: ['The wind is a breath being drawn. It has not been let out yet.', 'The wind has only ever carried one word. It is almost finished saying it.'],
    arcane: ['There are words older than mouths. They have been speaking you.', 'The stars are not far away. They are very small, and very close, and awake.'],
    light: ['The light does not drive the dark away. It only shows you to it.', 'The sun is not the nearest light. It is only the one that wants to be seen.'],
    dark: ['You have always thought the dark was empty. It thinks the same of you.', 'You did not find this. It let you think you had been looking.']
};

/** What calls when an Insight is let in: the same calling for every element, in no known tongue, and then the name of what is called (spoken:
 *  assets/audio/sfx/voices/incantation_<element>.mp3, tools/voice/makeIncantations.sh). */
export const CALLING = 'Tho she-ath Katan';
export const CALLED = { fire: 'Azhur', water: 'Umareth', earth: 'Goroom', lightning: 'Khazir', ice: 'Iskael', wind: 'Vorun', arcane: 'Ithael', light: 'Oshiel', dark: 'Nultor' };
export const incantationOf = (element) => `${CALLING}. ${CALLED[element]}.`;

/** One of an element's truths (rand: 0 to 1), or '' for an element that has none. */
export function truthOf(element, rand = Math.random()) {
    const all = FORBIDDEN_TRUTHS[element] || [];
    return all[Math.min(all.length - 1, Math.floor(rand * all.length))] || '';
}
