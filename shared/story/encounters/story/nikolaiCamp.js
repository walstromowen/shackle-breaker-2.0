/* Nikolai's camp (world/nikolaiCamp.js; quest nikolai_camp, "An Old Acquaintance", given by Mentoras as they part ways: actTwo.js).
     nikolai_camp        coming near: three snow leopards are at the bodies of three Panzerian warriors by a cold fire. Crept up on, one of them starts the fight bleeding; frightened off,
                         there is one fewer. Both are rolls.
     nikolai_camp_won    they lie dead, and nobody comes out of the tent
     nikolai_hunters     the dead, looked at: every one of them felled by one blow of a great sword; and the order they came with, from Jaeger Ironson: Nikolai is to be hunted down and
                         killed as a traitor to Panzeria. None of the dead is he. The quest is done.
   World flags: nikolai_camp_found, nikolai_camp_cleared, nikolai_orders_read (worldStory.js).
   NOT VOICED YET (voiceLines.js): the narrator, and Jaeger's letter in Jaeger's voice. */
import { poseImage } from '../../encounterPoses.js';
import { ActSystem } from '../../actSystem.js';
import { say, act, go, grant, END, backAway } from '../stageKit.js';
import { LETTER_SHEET } from './gwenLetter.js';

const hasRead = () => ActSystem.hasMilestone('nikolai_orders_read');
const TITLE = "Nikolai's Camp", CAT = { sheet: 'snowLeopardPortrait', col: 0, row: 0 }, BGM = 'snowyMountainsBattleBgm';
const CATS = ['SNOW_LEOPARD_FEEDING_RIGHT', 'SNOW_LEOPARD_FEEDING_LEFT'], DEAD = (at) => [1, 2, 3].map((n) => `NIKOLAI_HUNTER_${at}_${n}`);
const cats = say(CAT, TITLE), dead = say(poseImage('frostbitten', 'dead'), TITLE);
const cat = (nth, at, more = {}) => ({ find: CATS, nth, sprite: 'snowLeopardSprite', at, lies: 'SNOW_LEOPARD_DEAD', ...more });
const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };
const roll = (tag, attribute, threshold, text, won, lost) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold, successOutcomes: [{ weight: 100, results: won }], failureOutcomes: [{ weight: 100, results: lost }] });
const fight = (enemies) => ({ type: 'START_BATTLE', payload: { enemies, bgm: BGM, noEscape: true, afterVictory: { encounterId: 'nikolai_camp_won' } } });
const LEOPARD = { id: 'SNOW_LEOPARD' };

export const nikolaiCamp = {
    id: 'nikolai_camp', title: TITLE, imageSheet: 'snowLeopardPortrait', personal: false, tone: 'cold', initialStage: 'feeding',
    cast: { cat1: cat(0, [4, 0]), cat2: cat(1, [5, 2]), cat3: cat(2, [5, -2]), body: { find: DEAD('EATEN'), dead: true } },
    stages: {
        feeding: cats('A cold fire, and a tent nobody has come out of for days. Three Panzerian warriors lie in the snow around it, and three snow leopards are eating them.', [
            roll('DEX', 'dexterity', 14, 'Creep up on the nearest.', [go('strike')], [go('turn')]),
            roll('STR', 'strength', 13, 'Beat your weapon on your armor, and roar.', [go('scatter')], [go('turn')]),
            act('Draw your weapon.', [go('turn')]), SWITCH, act('Back away.', [go('back')])
        ], { scene: { hold: 1.8 }, ambience: 'none', play: [[0, 'hero', 'mark', '!'], [0.1, 'camera', 'on', 'cat1'], [0.5, 'cat1', 'hop'], [0.9, 'cat2', 'shake', 0.5], [1.5, 'camera', 'on', 'all']] }),
        strike: cats('', [act('Now!', [grant('nikolai_camp_found'), fight([{ ...LEOPARD, startingStatuses: [{ id: 'bleed', duration: 4 }] }, LEOPARD, LEOPARD])])],
            { bgm: BGM, tone: 'blood', scene: { hold: 3, auto: true, shows: 'It does not hear you until the blade is in it' },
                play: [[0, 'hero', 'walk', 'cat1'], [1.4, 'hero', 'hop'], [1.5, 'hero', 'sfx', 'quickStabSfx', 0.9], [1.6, 'cat1', 'shake', 0.9], [1.7, 'cat1', 'sfx', 'snowLeopardCry', 0.9], [2, 'cat2', 'look', 'hero'], [2.1, 'cat3', 'look', 'hero'], [2.2, 'cat2', 'mark', 'anger']] }),
        scatter: cats('', [act('Draw your weapon!', [grant('nikolai_camp_found'), fight([LEOPARD, LEOPARD])])],
            { bgm: BGM, scene: { hold: 3.6, auto: true, shows: 'One of them runs. The other two are too hungry' },
                play: [[0, 'hero', 'hop'], [0.1, 'hero', 'sfx', 'chainSnap', 0.9], [0.2, 'camera', 'jolt'], [0.6, 'cat1', 'look', 'hero'], [0.7, 'cat2', 'look', 'hero'], [0.8, 'cat3', 'mark', '!'], [1.1, 'cat3', 'run', 'off'], [2.2, 'cat1', 'sfx', 'snowLeopardCry', 0.9], [2.4, 'cat1', 'mark', 'anger'], [2.8, 'cat1', 'run', 'hero'], [2.9, 'cat2', 'run', 'hero']] }),
        turn: cats('', [act('Draw your weapon!', [grant('nikolai_camp_found'), fight([LEOPARD, LEOPARD, LEOPARD])])],
            { bgm: BGM, scene: { hold: 2.8, auto: true, shows: 'Three heads come up out of the snow, red to the eyes' },
                play: [[0.1, 'hero', 'sfx', 'twigSnap', 0.8], [0.5, 'cat1', 'look', 'hero'], [0.6, 'cat2', 'look', 'hero'], [0.7, 'cat3', 'look', 'hero'], [0.8, 'cat1', 'mark', '!'], [1.3, 'cat1', 'sfx', 'snowLeopardCry', 0.9], [1.8, 'cat2', 'run', 'hero'], [1.9, 'cat3', 'run', 'hero'], [2, 'cat1', 'run', 'hero']] }),
        back: backAway(CAT, TITLE)
    }
};
export const nikolaiCampWon = {
    id: 'nikolai_camp_won', title: TITLE, imageSheet: 'snowLeopardPortrait', personal: false, tone: 'cold', initialStage: 'still',
    cast: { cat1: cat(0, [2, 0], { dead: true }), cat2: cat(1, [3, 2], { dead: true }), cat3: cat(2, [3, -2], { dead: true }), fire: { find: ['CAMPFIRE_OUT'] }, body: { find: DEAD('EATEN'), dead: true } },
    stages: {
        still: cats('It is quiet again. Nobody comes out of the tent to see who won.', [act('Continue.', [grant('nikolai_camp_cleared'), END])],
            { bgm: 'none', scene: { hold: 1.6 }, play: [[0.3, 'hero', 'look', 'fire'], [1.2, 'hero', 'look', 'body']] })
    }
};

/* the order Jaeger's men came with: read again by whoever looks at the dead once more */
const ORDER = '"By order of General Jaeger Ironson. Nikolai Ironson is a traitor to Panzeria, and no longer a brother of mine. He camps alone at the edge of the snow. Hunt him down, and kill him. Do not stop to hear what he has to say: he will make you laugh, and then he will make you doubt."';
export const nikolaiHunters = {
    id: 'nikolai_hunters', title: TITLE, imageSheet: 'encounterGovernorsLetter', personal: false, tone: 'cold',
    initialStage: () => (hasRead() ? 'again' : 'found'),
    cast: { body: { met: true, dead: true }, fire: { find: ['CAMPFIRE_OUT'] } },
    stages: {
        found: dead('Panzerian warriors, frozen through before the cats ever found them. It was not the cold that killed them. Each one fell to a single blow, from a very large sword.',
            [act('Search the bodies.', [go('glove')]), act('Leave them.', [END])], { scene: { hold: 1 }, play: [[0, 'hero', 'look', 'body'], [0.5, 'hero', 'mark', '...']] }),
        glove: dead('A sheet of paper has frozen to the palm of one of their gloves. The seal on it is a pouncing tiger.',
            [act('Read it.', [go('order')])], { scene: { hold: 0.8 }, play: [[0, 'hero', 'hop'], [0.1, 'hero', 'sfx', 'pickupSound', 0.6], [0.4, 'hero', 'mark', '!']] }),
        order: { displayText: 'The Order', image: LETTER_SHEET, sfx: 'pageTurn', sfxVolume: 0.7, text: ORDER, decisions: [act('Continue.', [go('gone')])] },
        gone: say({ sheet: 'objCampfireOut', col: 0, row: 0, size: 32 }, TITLE)('You turn over the last of the dead. None of them is Nikolai. His fire has been cold for days.',
            [act('Keep the order.', [grant('nikolai_orders_read'), END])], { scene: { hold: 1 }, play: [[0, 'camera', 'on', 'fire'], [0.2, 'hero', 'look', 'fire'], [0.8, 'camera', 'on', 'all']] }),
        again: { displayText: 'The Order', image: LETTER_SHEET, sfx: 'pageTurn', sfxVolume: 0.7, text: ORDER, decisions: [act('Fold it away.', [END])] }
    }
};
