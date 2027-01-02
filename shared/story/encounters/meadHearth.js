/* The hearth of a Panzerian village's mead hall (MEAD_HEARTH: world/generators/meadHallGenerator.js). It was laid for the winter and never lit: the village went on laughing at its work out in the snow,
   a few steps from its own door (world/frozenTowns.js). The player can light it, once, and sleep by it.
   The narrator only (voiceLines.js). */
import { poseImage } from '../encounterPoses.js';
import { END, say, act, go, story } from './stageKit.js';

const TITLE = 'The Hearth', COLD = poseImage('frozen', 'hearth'), TABLE = poseImage('frozen', 'mead'), LIT = poseImage('frozen', 'fire');
const burns = { type: 'REPLACE_OBJECT', payload: { objectId: 'MEAD_HEARTH_LIT' } };
// a night by the fire: as at any other (bonfire.js), and nobody comes
const RESTED = [
    { type: 'MODIFY_VITALS', payload: { hp: 50, target: 'entire_party', isPercentageOfMax: true, at: 2.4 } },
    { type: 'MODIFY_VITALS', payload: { stamina: 50, insight: 50, target: 'entire_party', isPercentageOfCurrent: true, at: 2.4 } },
    { type: 'ADVANCE_TIME', payload: { hours: 12, at: 2.4 } }
];

export const meadHearth = story('mead_hearth', TITLE, 'poses_frozen', 'laid', {
    laid: say(COLD, TITLE)('The fire has been laid with care: dry birch, a handful of moss, a flint left ready on the kerb. Snow has come down through the smoke hole and covered it. Nobody ever lit it.',
        [act('Light it.', [go('lit')]), act('Look at the tables.', [go('tables')]), act('Leave it.', [END])], { scene: { hold: 0.6 }, play: [[0, 'party', 'look', 'hearth']] }),
    tables: say(TABLE, 'The Tables')('There is a bowl for everyone in the village, and bread. The frost lies on it like flour. From here you can hear somebody outside, laughing.', [act('Go back to the hearth.', [go('laid')])], { play: [[0, 'hero', 'look', 'RIGHT'], [0.6, 'hero', 'mark', '...']] }),
    lit: say(LIT, TITLE)('It catches at once. The frost lets go of the rafters, and water begins to drip on the tables. Nobody comes in to it.', [
        act('Sleep beside it.', [go('sleep')]),
        act('Leave it burning.', [burns, END])
    ], { ambience: 'fireCrackle', scene: { hold: 1.8 }, play: [[0, 'hero', 'walk', 'hearth'], [0.6, 'hearth', 'become', 'MEAD_HEARTH_LIT'], [0.6, 'hearth', 'sfx', 'burnSfx', 0.6], [0.8, 'hearth', 'glow', '255, 140, 50', 4]] }),
    sleep: say(LIT, 'Rest')('', [act('Get up.', [...RESTED, burns, END])], { ambience: 'fireCrackle', scene: { hold: 4.2, auto: true },
        play: [[0, 'party', 'walk', 'hearth'], [0.8, 'hero', 'sfx', 'restSfx', 0.7], [1, 'screen', 'dark', 1.2], [2.8, 'screen', 'light', 1.2]] })
}, { hearth: { met: true } });
