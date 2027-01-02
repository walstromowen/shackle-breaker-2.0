/* Nikolai's camp (world/nikolaiCamp.js; quest nikolai_camp, "An Old Acquaintance", given by Mentoras as they part ways: actTwo.js).
     nikolai_camp        coming near: three snow leopards are at the bodies of three Panzerian warriors by a cold fire. Crept up on, one of them starts the fight bleeding; frightened off,
                         there is one fewer. Both are rolls.
     nikolai_camp_won    they lie dead, and nobody comes out of the tent
     nikolai_hunters     the dead, looked at: every one of them felled by one blow of a great sword; and the order they came with, from Jaeger Ironson: Nikolai is to be hunted down and
                         killed as a traitor to Panzeria. None of the dead is he. Then Mentoras comes, as he said he would (mentoras_north): Nikolai killed these
                         three, and more of them dragged him off alive, along a road with three towns on it. The player is to look for him there (frozenTowns.js) while Mentoras finds out where the road ends.
                         Looked at again with the war beast dead that Nikolai set the player on in act I (nikoli.js): what he promised for it lies there, ready (owed).
   In act I he is at this fire himself (world/nikolaiCamp.js, nikoli.js).
   World flags: nikolai_camp_found, nikolai_camp_cleared, nikolai_orders_read (worldStory.js).
   NOT VOICED YET (voiceLines.js): the narrator, Jaeger's letter in Jaeger's voice, and Mentoras (the _m stages). */
import { poseImage } from '../../encounterPoses.js';
import { ActSystem } from '../../actSystem.js';
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { say, act, go, grant, on, off, END, backAway } from '../stageKit.js';
import { LETTER_SHEET } from './gwenLetter.js';

const hasRead = () => ActSystem.hasMilestone('nikolai_orders_read');
/* the war beast he asked the player to hunt (nikoli.js) is dead, and he is not here to pay for it */
const BEAST = 'panzerian_war_beast', owed = () => !!gameState.quests?.active?.[BEAST] && QuestModel.checkCompletion(gameState, BEAST);
const TITLE = "Nikolai's Camp", CAT = { sheet: 'snowLeopardPortrait', col: 0, row: 0 }, BGM = 'snowyMountainsBattleBgm';
const CATS = ['SNOW_LEOPARD_FEEDING_RIGHT', 'SNOW_LEOPARD_FEEDING_LEFT'], DEAD = (at) => [1, 2, 3].map((n) => `NIKOLAI_HUNTER_${at}_${n}`);
const cats = say(CAT, TITLE), dead = say(poseImage('frostbitten', 'dead'), TITLE);
const cat = (nth, at, more = {}) => ({ find: CATS, nth, sprite: 'snowLeopardSprite', at, lies: 'SNOW_LEOPARD_DEAD', ...more });
const mentoras = say(poseImage('stranger', 'stand'), 'Mentoras');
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
    initialStage: () => (!hasRead() ? 'found' : owed() ? 'owed' : 'again'),
    cast: { body: { met: true, dead: true }, fire: { find: ['CAMPFIRE_OUT'] }, stranger: { sprite: 'hoodedStrangerSprite', at: [-10, 2], out: true } },
    stages: {
        found: dead('Panzerian warriors, frozen through before the cats ever found them. It was not the cold that killed them. Each one fell to a single blow, from a very large sword.',
            [act('Search the bodies.', [go('glove')]), act('Leave them.', [END])], { scene: { hold: 1 }, play: [[0, 'hero', 'look', 'body'], [0.5, 'hero', 'mark', '...']] }),
        glove: dead('A sheet of paper has frozen to the palm of one of their gloves. The seal on it is a pouncing tiger.',
            [act('Read it.', [go('order')])], { scene: { hold: 0.8 }, play: [[0, 'hero', 'hop'], [0.1, 'hero', 'sfx', 'pickupSound', 0.6], [0.4, 'hero', 'mark', '!']] }),
        order: { displayText: 'The Order', image: LETTER_SHEET, sfx: 'pageTurn', sfxVolume: 0.7, text: ORDER, decisions: [act('Continue.', [go('gone')])] },
        gone: say({ sheet: 'objCampfireOut', col: 0, row: 0, size: 32 }, TITLE)('You turn over the last of the dead. None of them is Nikolai. His fire has been cold for days.',
            [act('Keep the order.', [go('comes_m1')], [on('mentoras_north')]), act('Keep the order.', [grant('nikolai_orders_read'), END], [off('mentoras_north')])], { scene: { hold: 1 }, play: [[0, 'camera', 'on', 'fire'], [0.2, 'hero', 'look', 'fire'], [0.8, 'camera', 'on', 'all']] }),
        // ---- Mentoras, who went ahead by another way (actTwo.js) ----
        comes_m1: mentoras('"You found it before I did." [pause] "Good enough."', [act('Hand him the order.', [go('brother_m1')])],
            { play: [[0, 'stranger', 'come', [10, 0], 'hero'], [0.4, 'hero', 'look', 'stranger'], [0.5, 'hero', 'mark', '!']] }),
        brother_m1: mentoras('"Jaeger Ironson. His own brother." [pause] "He signed it all the same."', [act('"So Nikolai is dead?"', [go('his_work_m1')])],
            { sfx: 'pageTurn', sfxVolume: 0.7, scene: { hold: 1 }, play: [[0, 'hero', 'walk', 'stranger'], [0.7, 'stranger', 'look', 'DOWN']] }),
        his_work_m1: mentoras('"These three are. That is his work. He swings that sword once, and then he apologizes."', [act('Continue.', [go('dragged_m1')])],
            { play: [[0.2, 'stranger', 'look', 'body'], [0.3, 'hero', 'look', 'body']] }),
        dragged_m1: mentoras('"But look at the snow. Somebody heavy was dragged away from here, and it took four men to do it." [pause] "You do not drag a dead man that far."', [act('"They were told to kill him."', [go('need_m1')])],
            { play: [[0, 'camera', 'on', 'all'], [0.2, 'stranger', 'look', 'away'], [0.6, 'stranger', 'mark', '!'], [0.9, 'hero', 'look', 'stranger']] }),
        need_m1: mentoras('"And they took him alive. So somebody needs him for something, and that is the only luck he has."', [act('Continue.', [go('towns_m1')])], { play: [[0, 'stranger', 'look', 'hero']] }),
        towns_m1: mentoras('"The snow has filled the rest. But there is one road a cart can take from here, and three towns on it. Holzheim, Aschfeld, Hohenfest." [pause] "Somebody there will have seen him."', [act('"And if nobody did?"', [go('worse_m1')])],
            { play: [[0, 'camera', 'on', 'all'], [0.3, 'stranger', 'look', 'away'], [1.2, 'stranger', 'look', 'hero']] }),
        worse_m1: mentoras('"Then he will have left something behind. He cannot help himself." [pause] "I should warn you. Panzeria is no better off than Altus. They are laughing up here too, and it is a good deal colder."', [act('Continue.', [go('split_m1')])]),
        split_m1: mentoras('"You take the towns. I will go over the ridge and find out where that road ends."', [act('"Be careful."', [go('ahead')])]),
        ahead: mentoras('', [act('Continue.', [grant('nikolai_orders_read'), END])], { scene: { hold: 2.6, auto: true, shows: 'He climbs toward the ridge, and the snow closes behind him' }, play: [[0.2, 'stranger', 'walk', 'off'], [1, 'hero', 'look', 'stranger']] }),
        owed: say({ sheet: 'objCampfireOut', col: 0, row: 0, size: 32 }, TITLE)('Half under the snow by the fire lies a bundle tied with cord. Somebody has cut words into the strap with a knife: "For friend who hunt beast. Nikolai always pay."',
            [act('Take it.', [{ type: 'COMPLETE_QUEST', payload: { questId: BEAST } }, END])], { scene: { hold: 1 }, play: [[0, 'hero', 'look', 'fire'], [0.5, 'hero', 'mark', '!']] }),
        again: { displayText: 'The Order', image: LETTER_SHEET, sfx: 'pageTurn', sfxVolume: 0.7, text: ORDER, decisions: [act('Fold it away.', [END])] }
    }
};
