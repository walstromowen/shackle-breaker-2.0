// shared/abilities/forbiddenTruths.js: what an Insight shows whoever it comes to. An Insight is not a thing somebody hands over: it is something nobody
// was meant to know (shown by frontend: ui/revelation.js). Two kinds of telling:
//  - one that is GAINED whispers something of its element (FORBIDDEN_TRUTHS), and what sends it is not said;
//  - one that is LET IN calls (the incantation), and under the calling the next line of the true story is told (THE_TRUTH): of the artifact, and of Dolos.
//    Always in this order, whichever Insight it is and whoever of the party takes it in.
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

/** The true story, a line for every Insight let in, in this order (docs/story.md: "The truth the Insights tell"). Short: it is heard, not read.
 *  gameState.truths is how many of them this player has been told. Jacob is never named in it: that is the end of the story's to tell. */
export const THE_TRUTH = [
    // the stone
    'It did not begin here.',
    'There is another world. It has another sky.',
    'Something was shut away there, in a plate of stone.',
    'The stone fell out of that world, and into yours.',
    // the two lands
    'Two lands saw it come down.',
    'One raised an open hand to it, and said: enough.',
    'The other knelt. Its name was Infernus.',
    'Infernus asked, and the stone gave. It always gives.',
    'Someone must always pay. The land that refused paid first.',
    'Its people are shadows now, burnt where they stood.',
    'Then Infernus began to laugh, and could not stop.',
    // the king
    'The dead kept the stone, in the dark under Altus.',
    'Ten years ago, a king went down and took it from them.',
    'A son went down with him. The stone kept the son.',
    'The king called it a gift, and built a palace for it.',
    'Every Insight is a piece of it, let into you.',
    'That is the madness. It was never a fever.',
    // the one inside
    'There is someone inside the stone.',
    'He spoke to the king, in the king\'s own voice.',
    'No one wanted the war. He did.',
    'Now every side of it moves when he moves.',
    'His name is Dolos.',
    'The stone will not break. But the door it fell through is still open.',
    'He is almost out. Every Insight has helped him.',
    'Who did you think was telling you this?'
];

/** The next line of the true story, for whoever lets an Insight in; it counts as told. '' once all of it has been. */
export function tellTruth(state) {
    const told = Number.isInteger(state.truths) && state.truths > 0 ? state.truths : 0;
    if (told >= THE_TRUTH.length) return '';
    state.truths = told + 1;
    return THE_TRUTH[told];
}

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
