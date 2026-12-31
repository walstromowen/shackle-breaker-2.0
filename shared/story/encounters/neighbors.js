// "Our Neighbors" (shackled1): the other two of the hooded man's neighbours, each in a house of his own by the workshop (InteriorFactory.neighborsIn; map objects
// NEIGHBOR_MADMAN, NEIGHBOR_ADDICT). The third is the shopkeeper (crazedShopkeeper.js), the only one of them who can still be talked to.
//   neighbor_madman   a madman knocking at nothing, and a rotter in the next room
//   neighbor_addict   a magic addict among his empty bottles, and a madman in the next room
// Walked up to, he does not turn round. The player makes it quick, or backs out and comes again. The fight won (`..._won`: he lies where he fell), he has been met:
// that milestone (neighbor_one_met, neighbor_two_met) is a third of the quest. Whoever runs from the fight finds him there again.
import { act, grant, END } from './stageKit.js';

const TITLE = 'A Neighbor';
const SHACKLES = '45, 85, 115';   // their light

function neighbor({ id, npc, sprite, body, cry, image, dead = image, wild, met, other, otherCry, enemies, scene, text, play, turns }) {
    const cast = { man: { met: true, sprite, lies: body } };
    const gone = [grant(met), { type: 'REMOVE_STORY_NPC', payload: { objectId: npc } }, END];
    const fight = { type: 'START_BATTLE', payload: { enemies, bgm: 'plainsBattleBgm', afterVictory: { encounterId: `${id}_won` } } };
    return [{
        id, title: TITLE, imageSheet: image.sheet, personal: false, tone: 'cold', initialStage: 'house', cast,
        stages: {
            house: { displayText: TITLE, image, text, scene, play, decisions: [
                act('Make it quick.', [{ type: 'ADVANCE_STAGE', payload: { stageId: 'turns' } }]),
                act('Back away.', [END])
            ] },
            // he turns round; and he is not alone in the house
            turns: { displayText: TITLE, image: wild, bgm: 'plainsBattleBgm', text: '', scene: { hold: 2.6, auto: true, shows: turns },
                play: [[0, 'man', 'glow', SHACKLES], [0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.5, 'man', 'look', 'hero'], [0.6, 'man', 'mark', '!'], [0.7, 'man', 'sfx', cry, 0.8], [0.8, 'man', 'shake', 0.8],
                    [1.5, 'man', 'sfx', otherCry, 0.55], [1.6, 'hero', 'mark', '!'], [2, 'man', 'hop']],
                decisions: [act('Draw your weapon!', [fight])] }
        }
    }, {
        id: `${id}_won`, title: TITLE, imageSheet: image.sheet, personal: false, tone: 'cold', initialStage: 'still', cast: { man: { ...cast.man, dead: true } },
        stages: {
            still: { displayText: TITLE, image: dead, text: '', scene: { hold: 2.4, auto: true, shows: `He lies where he fell, and ${other} in the doorway behind him. The house is quiet` },
                play: [[0, 'hero', 'look', 'man'], [0.3, 'hero', 'back', ['hero', -1, 0]], [1.3, 'hero', 'mark', '...']], decisions: [act('Leave.', gone)] }
        }
    }];
}

export const [neighborMadman, neighborMadmanWon] = neighbor({
    id: 'neighbor_madman', npc: 'NEIGHBOR_MADMAN', sprite: 'madmanSprite', body: 'FORGE_MADMAN_DEAD', met: 'neighbor_one_met',
    image: { sheet: 'encounter_a_disturbing_sight', col: 0, row: 1 }, dead: { sheet: 'encounter_a_disturbing_sight', col: 1, row: 2 }, wild: { sheet: 'encounter_a_disturbing_sight', col: 1, row: 0 },
    cry: 'madmanCry', other: 'the rotter', otherCry: 'rotterCry', enemies: [{ id: 'MAD_MAN' }, { id: 'ROTTER' }],
    text: 'He is knocking on a door that is not there. Three knocks, and he listens. Three knocks. Something wet is moving in the next room.',
    scene: { hold: 1 },
    play: [[0, 'camera', 'on', 'all'], [0, 'man', 'look', 'UP'], [0.2, 'man', 'shake', 0.3], [0.2, 'man', 'sfx', 'stoneGrind', 0.3], [1.4, 'man', 'shake', 0.3], [1.4, 'man', 'sfx', 'stoneGrind', 0.3]],
    turns: 'The knocking stops. The madman turns round, laughing. Behind him something wet drags itself to the doorway'
});

export const [neighborAddict, neighborAddictWon] = neighbor({
    id: 'neighbor_addict', npc: 'NEIGHBOR_ADDICT', sprite: 'magicAddictSprite', body: 'NEIGHBOR_ADDICT_DEAD', met: 'neighbor_two_met',
    image: { sheet: 'magicAddictPortrait', col: 0, row: 0 }, wild: { sheet: 'magicAddictPortrait', col: 0, row: 1 },
    cry: 'magicAddictCry', other: 'the madman', otherCry: 'madmanCry', enemies: [{ id: 'MAGIC_ADDICT' }, { id: 'MAD_MAN' }],
    text: 'He is counting bottles on a bare floor. Sparks run out of his fingers, and every one that goes out makes him whimper.',
    scene: { hold: 1 },
    play: [[0, 'camera', 'on', 'all'], [0, 'man', 'look', 'UP'], [0.2, 'man', 'glow', '150, 110, 255', 1], [0.2, 'man', 'shake', 0.4], [1.5, 'man', 'glow', '150, 110, 255', 0.8], [1.5, 'man', 'shake', 0.4]],
    turns: 'He looks at the hands of whoever has come in, for a bottle. There is none. The sparks climb his arms. In the next room somebody starts to laugh'
});
