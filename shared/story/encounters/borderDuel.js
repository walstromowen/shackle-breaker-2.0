/* The Last of the War (BORDER_DUEL_* in mapObjectDefinitions.js): at a crossing of the border river (world/borderWorks.js) a legionary and a Panzerian warrior are still
   at it, one swing after the other, for no one. They see nobody: this is walked up to and spoken to, never sprung.

     fighting    strike while they are busy [DEX], take the purses off their belts [DEX], draw a weapon, or leave them to it.
     struck      won: the fight, both of them bleeding.
     robbed      won: coins. Then both of them stop, and walk off, each his own way, as one; and are gone.
     turned      lost, or drawn on them: both blades stop at once, both heads turn together, and it is the two of them, side by side, against the hero. (Nobody says why: one will moves both.)
   The narrator only. NOT RECORDED YET (voiceLines.js). */
import { say, act, go, END, toStage } from './stageKit.js';

const TITLE = 'The Last of the War', BGM = 'snowyMountainsBattleBgm', SHEET = 'encounter_skirmish';
export const DUELLISTS = ['LEGIONARY', 'WARRIOR'].flatMap((who) => ['LEFT', 'RIGHT'].map((way) => `BORDER_DUEL_${who}_${way}`));
const both = say({ sheet: SHEET, col: 0, row: 0 }, TITLE);
const legionary = (col, row) => ({ image: { sheet: 'encounter_legionary_patrol', col, row } });
const bleeding = { startingStatuses: [{ id: 'bleed', duration: 4 }] };
const GONE = { type: 'DESTROY_OBJECT', payload: { beside: DUELLISTS } };   // (the two of them)
const fight = (more = {}) => [GONE,
    { type: 'START_BATTLE', payload: { enemies: [{ id: 'LEGIONARY', ...more }, { id: 'FROSTBITTEN_WARRIOR', ...more }], bgm: BGM, noEscape: true } }];
const roll = (threshold, text, won, more = {}) => ({ text: `[DEX] ${text}`, type: 'skill_check', attribute: 'dexterity', threshold, successOutcomes: toStage(won), failureOutcomes: toStage('turned'), ...more });
/* one swings, the other swings: from `t`, `n` times */
const swings = (t, n) => Array.from({ length: n }, (_, i) => [[t + i * 0.7, i % 2 ? 'other' : 'man', 'hop'], [t + 0.15 + i * 0.7, i % 2 ? 'man' : 'other', 'shake', 0.25], [t + 0.15 + i * 0.7, 'man', 'sfx', 'strikeSfx', 0.35]]).flat();

export const borderDuel = {
    id: 'border_duel', title: TITLE, imageSheet: SHEET, personal: false, tone: 'cold', initialStage: 'fighting',
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true }, other: { find: DUELLISTS, nth: 1 } },   // (the nearest of them is the one walked up to)
    stages: {
        fighting: both('A legionary and a Panzerian warrior, still fighting. Neither one guards himself. There are old wounds all over both of them, and none of them are bleeding.', [
            roll(13, 'Strike while they are busy with each other.', 'struck'),
            roll(12, 'Take the purses off their belts.', 'robbed'),
            act('Draw your weapon.', [go('turned')]),
            { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] },
            act('Leave them to it.', [END])
        ], { scene: { hold: 1.4 }, play: [[0, 'man', 'look', 'other'], [0, 'other', 'look', 'man'], ...swings(0.3, 6)] }),
        struck: both('', [act('Now!', fight(bleeding))],
            { ...legionary(0, 1), tone: 'blood', bgm: BGM, scene: { hold: 2.4, auto: true }, play: [[0, 'hero', 'walk', 'man'], [0.7, 'hero', 'hop'], [0.8, 'hero', 'sfx', 'quickStabSfx', 0.9], [0.9, 'man', 'shake', 0.6], [1.1, 'other', 'shake', 0.6], [1.5, 'man', 'look', 'hero'], [1.5, 'other', 'look', 'hero']] }),
        robbed: both('You cut one purse, and then the other. Nobody looks down. Then both of them lower their weapons, at the same moment, and walk away.', [act('Count your take.', [{ type: 'MODIFY_CURRENCY', payload: { amount: 30 } }, GONE, END])],
            { ...legionary(1, 1), scene: { hold: 3.4 }, play: [[0, 'hero', 'hop'], [0.1, 'hero', 'sfx', 'coinsJingle', 0.4], ...swings(0.2, 2), [1.9, 'man', 'walk', 'off'], [1.9, 'other', 'walk', 'off']] }),
        turned: both('Both of them stop at once. Both heads turn, together.', [act('Fight them both.', fight())],
            { ...legionary(1, 0), tone: 'blood', bgm: BGM, scene: { hold: 1.4 }, play: [[0.3, 'man', 'look', 'hero'], [0.3, 'other', 'look', 'hero'], [0.9, 'man', 'mark', '!'], [0.9, 'other', 'mark', '!'], [1.1, 'man', 'sfx', 'unsheathSwordSfx', 0.6]] })
    }
};
