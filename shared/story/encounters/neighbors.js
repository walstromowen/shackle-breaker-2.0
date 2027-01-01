// "Our Neighbors" (shackled1): the other two of the hooded man's neighbours, each in a house of his own by the workshop (InteriorFactory.neighborsIn; map objects
// NEIGHBOR_MADMAN, NEIGHBOR_ADDICT). The third is the shopkeeper (crazedShopkeeper.js).
//   neighbor_madman   a madman knocking at a door that is not there; another in the next room
//   neighbor_addict   a magic addict among his empty bottles; a madman in the next room
// Come near (interaction.triggerRadius, nearOnce; afterwards he is walked up to), he does not turn round. Each can be dealt with in two ways, and each way has a reward of its own:
//   talk to him   [INT] to say the right thing: he gives what he has, and is gone from the house, and the other with him. The wrong thing: a fight with both
//   kill him quietly   [DEX]: what he had on him, with no fight. Clumsily: a fight with both
//   [ATN] listening to the house (once, for good) tells that he is not alone in it. Nothing else says so. Known, the other walks into the knife as well, once he is dead;
//         not known, he comes out of the next room, and has to be fought
// Dealt with, he has been met: that milestone (neighbor_one_met, neighbor_two_met) is a third of the quest. Whoever runs from the fight with both finds them there again.
import { act, go, grant, next, on, off, backAway, END } from './stageKit.js';

const TITLE = 'A Neighbor';
const SHACKLES = '45, 85, 115';   // their light
const MADMAN = { sheet: 'encounter_a_disturbing_sight', col: 1, row: 0 };
const KILLED = (enemyId) => ({ type: 'RECORD_KILL', payload: { enemyId, amount: 1 } });
const give = (...items) => ({ type: 'GIVE_ITEM', payload: { items: items.map(([id, qty]) => ({ id, qty })) } });
const roll = (tag, attribute, threshold, text, won, lost, more = {}) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold,
    successOutcomes: [{ weight: 100, results: won }], failureOutcomes: [{ weight: 100, results: lost }], ...more });

function neighbor({ id, npc, enemy, sprite, body, cry, image, wild, glad, met, key, text, play, turns, listen, talk, quiet, asks }) {
    const LISTENED = `${key}_listened`, HEARD = `${key}_heard`;
    const cast = { neighbor: { met: true, sprite, lies: body }, other: { sprite: 'madmanSprite', lies: 'FORGE_MADMAN_DEAD', at: ['neighbor', 0, 1], out: true } };
    const gone = [grant(met), { type: 'REMOVE_STORY_NPC', payload: { objectId: npc } }];
    const fight = (...enemies) => ({ type: 'START_BATTLE', payload: { enemies: enemies.map((e) => ({ id: e })), bgm: 'plainsBattleBgm', afterVictory: { encounterId: `${id}_won` } } });
    const stage = (picture, words, scene, cues, decisions, more = {}) => ({ displayText: TITLE, image: picture, text: words, scene, play: cues, decisions, ...more });
    const TALK = act('Talk to him.', [go('talk')]);
    const KILL = roll('DEX', 'dexterity', 12, 'Kill him quietly.', [go('quiet')], [go('turns')], { corruption: 2 });
    const LISTEN = roll('ATN', 'attunement', 10, 'Listen to the rest of the house.', [grant(LISTENED), grant(HEARD), go('hears')], [grant(LISTENED), go('hears_nothing')], { conditions: [off(LISTENED)] });
    const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] }, BACK = act('Back away.', [go('back')]);
    return [{
        id, title: TITLE, imageSheet: image.sheet, personal: false, tone: 'cold', initialStage: 'house', cast,
        stages: {
            house: stage(image, text, { hold: 1 }, [[0, 'camera', 'on', 'neighbor'], [0, 'neighbor', 'look', 'UP'], ...play], [TALK, KILL, LISTEN, SWITCH, BACK]),
            hears: stage(image, listen.heard, { hold: 0.8 }, [[0, 'hero', 'glow', SHACKLES, 2], [0.3, 'hero', 'sfx', 'heartbeat', 0.6], [0.6, 'hero', 'mark', '!']], [TALK, KILL, SWITCH, BACK]),
            hears_nothing: stage(image, listen.nothing, { hold: 0.6 }, [[0.3, 'hero', 'mark', '...']], [TALK, KILL, SWITCH, BACK]),
            back: backAway(image, TITLE),
            // --- talked to ---
            talk: stage(image, talk.says, { hold: 0.5 }, talk.play, [roll('INT', 'intelligence', 11, talk.answer, [go('answered')], [go('wrong')]), KILL, SWITCH, BACK]),
            wrong: stage(wild, talk.wrong, { hold: 0.5 }, [[0.1, 'neighbor', 'look', 'hero'], [0.2, 'neighbor', 'mark', 'anger']], next('turns')),
            answered: stage(glad, talk.right, { hold: 0.8 }, [[0.2, 'neighbor', 'look', 'hero'], ...talk.gift], [{ ...act(talk.take, [give(...talk.reward), go('leaves')]), corruption: -2 }]),
            leaves: stage(image, '', { hold: talk.hold, auto: true, shows: talk.shows }, talk.leaves, [act('Leave.', [...gone, END])]),
            // --- killed, before he knows that anyone is there ---
            quiet: stage(image, '', { hold: 2.8, auto: true, shows: `One step behind him, a hand over his mouth, and he is let down to the floor. ${quiet.shows}` },
                [[0, 'hero', 'walk', 'neighbor'], [0.9, 'hero', 'hop'], [1, 'hero', 'sfx', 'quickStabSfx', 0.7], [1.1, 'neighbor', 'fall'], [2.5, 'hero', 'look', 'neighbor']], [act('Search him.', [go('search')])]),
            search: stage(image, quiet.finds, { hold: 0.5 }, [[0.2, 'hero', 'mark', '...']], [
                act(quiet.take, [give(...quiet.reward), KILLED(enemy), ...gone, go('waits')], [on(HEARD)]),
                act(quiet.take, [give(...quiet.reward), KILLED(enemy), ...gone, go('comes')], [off(HEARD)])]),
            // the other one: waited for, or not
            waits: stage(MADMAN, asks, { hold: 0.5 }, [[0.2, 'hero', 'look', 'neighbor']], [act('Wait for him.', [go('second')])], { close: true }),
            second: stage(MADMAN, '', { hold: 3, auto: true, shows: 'He comes out of the next room to see, and never gets a word out' },
                [[0, 'other', 'come', 'next', 'hero'], ['+1.6', 'hero', 'look', 'other'], ['+1.8', 'hero', 'hop'], ['+1.9', 'hero', 'sfx', 'quickStabSfx', 0.7], ['+2', 'other', 'fall']], [act('Leave.', [KILLED('MAD_MAN'), END])]),
            comes: stage(MADMAN, asks, { hold: 0.8 }, [[0.1, 'hero', 'mark', '!'], [0.1, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.3, 'other', 'come', 'next', 'hero'], [0.4, 'other', 'sfx', 'madmanCry', 0.6]],
                [act('Draw your weapon!', [fight('MAD_MAN')])], { bgm: 'plainsBattleBgm', close: true }),
            // he turns round; and he is not alone in the house
            turns: stage(wild, '', { hold: 2.8, auto: true, shows: turns },
                [[0, 'neighbor', 'glow', SHACKLES], [0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.3, 'neighbor', 'look', 'hero'], [0.4, 'neighbor', 'mark', '!'], [0.5, 'neighbor', 'sfx', cry, 0.8], [0.6, 'neighbor', 'shake', 0.8],
                    [1.2, 'other', 'come', 'next', ['neighbor', 0, 1]], [1.3, 'other', 'sfx', 'madmanCry', 0.55], [1.5, 'hero', 'mark', '!'], [2, 'neighbor', 'hop']],
                [act('Draw your weapon!', [fight(enemy, 'MAD_MAN')])], { bgm: 'plainsBattleBgm' })
        }
    }, {
        id: `${id}_won`, title: TITLE, imageSheet: image.sheet, personal: false, tone: 'cold', initialStage: 'still',
        cast: { neighbor: { ...cast.neighbor, dead: true }, other: { ...cast.other, out: false, dead: true } },
        stages: {
            still: stage(image, '', { hold: 2.4, auto: true, shows: 'They lie where they fell. The house is quiet' },
                [[0, 'hero', 'look', 'neighbor'], [1, 'hero', 'mark', '...']], [act('Leave.', [...gone, END])])
        }
    }];
}

export const [neighborMadman, neighborMadmanWon] = neighbor({
    id: 'neighbor_madman', npc: 'NEIGHBOR_MADMAN', enemy: 'MAD_MAN', sprite: 'madmanSprite', body: 'FORGE_MADMAN_DEAD', met: 'neighbor_one_met', key: 'neighbor_one', cry: 'madmanCry',
    image: { sheet: 'encounter_a_disturbing_sight', col: 0, row: 1 }, wild: MADMAN, glad: { sheet: 'encounter_a_disturbing_sight', col: 0, row: 2 },
    text: 'He is knocking on a door that is not there. Three knocks, and he listens. Three knocks.',
    play: [[0.2, 'neighbor', 'shake', 0.3], [0.2, 'neighbor', 'sfx', 'stoneGrind', 0.3], [1.4, 'neighbor', 'shake', 0.3], [1.4, 'neighbor', 'sfx', 'stoneGrind', 0.3]],
    listen: { heard: 'Three knocks. And while he listens, something wet drags itself over the boards in the next room. When he knocks, it holds still.', nothing: 'Three knocks. Nothing else.' },
    talk: {
        says: '"Somebody is home," he says, and does not turn round. "I can hear them. I have been so polite, and nobody lets me in."', play: [[0.4, 'neighbor', 'shake', 0.3]],
        answer: '"Come in."', wrong: '"No." His hand stops in the air. "No, that is not how they say it."',
        right: '"Oh," he says. "Oh, thank you." He holds out a key as long as his hand. "Then I do not need this any more."', gift: [[0.6, 'neighbor', 'mark', 'heart']],
        take: 'Take the key.', reward: [['large_iron_key', 1]], hold: 4.2,
        shows: 'He steps through the door that is not there, walks past you, and goes out of the house. Another one comes out of the next room, and goes after him',
        leaves: [[0, 'neighbor', 'walk', 'door'], [1.4, 'other', 'come', 'next', 'door'], [1.7, 'hero', 'mark', '!'], [1.8, 'hero', 'look', 'other']]
    },
    quiet: { shows: 'The knocking stops', finds: 'There is a greasy cord around his neck, strung with teeth. Not all of them are his.', take: 'Take the necklace.', reward: [['madmans_tooth_necklace', 1]] },
    asks: '"Did they let you in?" somebody asks from the next room.',
    turns: 'The knocking stops. He turns round, laughing, and another one comes out of the next room behind him'
});

export const [neighborAddict, neighborAddictWon] = neighbor({
    id: 'neighbor_addict', npc: 'NEIGHBOR_ADDICT', enemy: 'MAGIC_ADDICT', sprite: 'magicAddictSprite', body: 'NEIGHBOR_ADDICT_DEAD', met: 'neighbor_two_met', key: 'neighbor_two', cry: 'magicAddictCry',
    image: { sheet: 'magicAddictPortrait', col: 0, row: 0 }, wild: { sheet: 'magicAddictPortrait', col: 0, row: 1 }, glad: { sheet: 'magicAddictPortrait', col: 12, row: 0 },
    text: 'He is counting bottles on a bare floor. Sparks run out of his fingers, and every one that goes out makes him whimper.',
    play: [[0.2, 'neighbor', 'glow', '150, 110, 255', 1], [0.2, 'neighbor', 'shake', 0.4], [1.5, 'neighbor', 'glow', '150, 110, 255', 0.8], [1.5, 'neighbor', 'shake', 0.4]],
    listen: { heard: 'Glass on wood, one, two, three. And behind the wall somebody is laughing, very softly, with a hand over his mouth.', nothing: 'Glass on wood, one, two, three. Nothing else.' },
    talk: {
        says: '"Nineteen," he says to the floor. "There were twenty. There were always twenty. Who drank it?"', play: [[0.4, 'neighbor', 'shake', 0.3]],
        answer: 'Count them with him.', wrong: '"Nineteen," he says. He looks at your hands. "It was you."',
        right: 'Twenty. It was in his own hand the whole time. He weeps for joy, and takes hold of your fingers, and the sparks run out of his and into yours.',
        gift: [[0.3, 'neighbor', 'glow', '150, 110, 255', 2.4], [0.9, 'hero', 'glow', '150, 110, 255', 2.4], [0.9, 'hero', 'sfx', 'heartbeat', 0.5]],
        take: 'Let them come.', reward: [['insight_of_arcane', 1]], hold: 5,
        shows: 'The last spark goes out of him. He lies down among the bottles, and does not get up. Somebody runs out of the next room, laughing, and out of the house',
        leaves: [[0.2, 'neighbor', 'look', 'DOWN'], [0.8, 'neighbor', 'fall'], [2.8, 'other', 'come', 'next', 'door'], [2.9, 'other', 'sfx', 'madmanCry', 0.5], [3, 'hero', 'mark', '!'], [3.1, 'hero', 'look', 'other']]
    },
    quiet: { shows: 'A bottle rolls away over the boards', finds: 'The bottles on the floor are empty. The ones sewn into his coat are not.', take: 'Take the bottles.', reward: [['illuminating_tonic', 3], ['invigorating_tonic', 2]] },
    asks: '"How many is it now?" somebody asks from the next room, and laughs.',
    turns: 'He looks at the hands of whoever has come in, for a bottle. There is none. The sparks climb his arms, and a madman comes laughing out of the next room'
});
