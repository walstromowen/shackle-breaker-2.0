/* Two of Darius's followers, magic addicts, before the altar over the catacombs (quest shackled3, "Sparks of the Mad"; map objects DARIUS_FOLLOWER, DARIUS_FOLLOWER_2, in the
   cave the hooded man marks on the map: InteriorFactory.altarFollowers, WorldManager.noticeAltarCave). Coming within 3 tiles of them starts it; backed away from, they are still
   at it, and it starts again. They have to die: that is the quest, and one of them carries the orders (questDefinitions.js `find`).
     found    [ATN] listen (once, for good): they are saying their orders over, in turns, and the rhythm of it makes a knife easier to place
              [DEX] the nearest one quietly: he falls, and the other fights alone (nobody gets away from that one). Clumsily: both turn round
              or draw: a fight with both (nobody gets away from that either: world/patrols.js nobodyFlees)
   Afterwards they lie where they fell (altar_followers_slain). */
import { act, go, grant, on, off, backAway, END } from '../stageKit.js';

const TITLE = 'Before the Altar', SLAIN = 'altar_followers_slain', LISTENED = 'altar_followers_listened', HEARD = 'altar_followers_heard';
const SPARKS = '150, 110, 255', SHACKLES = '45, 85, 115';
const face = (col, row) => ({ sheet: 'magicAddictPortrait', col, row });
const CALM = face(0, 0), WILD = face(0, 1), HURT = face(12, 0);
const stage = (image, text, scene, play, decisions, more = {}) => ({ displayText: TITLE, image, text, scene, play, decisions, ...more });
const fight = (n, more = {}) => ({ type: 'START_BATTLE', payload: { enemies: Array.from({ length: n }, () => ({ id: 'MAGIC_ADDICT' })), bgm: 'caveBattleBgm', ...more, afterVictory: { encounterId: 'altar_followers_won' } } });
const roll = (tag, attribute, threshold, text, won, lost, more = {}) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold,
    successOutcomes: [{ weight: 100, results: won }], failureOutcomes: [{ weight: 100, results: lost }], ...more });

const CHOICES = [
    roll('ATN', 'attunement', 11, 'Listen to them.', [grant(LISTENED), grant(HEARD), go('hears')], [grant(LISTENED), go('hears_nothing')], { conditions: [off(LISTENED)] }),
    roll('DEX', 'dexterity', 14, 'Take the nearest one quietly.', [go('quiet')], [go('turn')], { conditions: [off(HEARD)] }),
    roll('DEX', 'dexterity', 10, 'Take the nearest one while they speak.', [go('quiet')], [go('turn')], { conditions: [on(HEARD)] }),
    act('Draw your weapon.', [go('turn')]),
    { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] },
    act('Back away.', [go('back')])
];
const spark = (who, t) => [[t, who, 'glow', SPARKS, 1], [t, who, 'shake', 0.4]];
const cast = {
    addict: { find: ['DARIUS_FOLLOWER'], sprite: 'magicAddictSprite', lies: 'DARIUS_FOLLOWER_DEAD', at: [2, 0] },
    addict2: { find: ['DARIUS_FOLLOWER_2'], sprite: 'magicAddictSprite', lies: 'DARIUS_FOLLOWER_DEAD', at: [2, 2] }
};

export const altarFollowers = {
    id: 'altar_followers', title: TITLE, imageSheet: 'magicAddictPortrait', personal: false, tone: 'cold', ambience: 'altarDrone', initialStage: 'found', cast,
    stages: {
        found: stage(CALM, 'Two of them sway before an altar of dark stone. Sparks run out of their fingers, and the stone drinks every one.', { hold: 1.2 },
            [[0, 'party', 'look', 'addict'], ...spark('addict', 0.2), ...spark('addict2', 0.9), ...spark('addict', 1.8), ...spark('addict2', 2.5)], CHOICES),
        hears: stage(CALM, '"A man in a hood," says the one. "A workshop on the plains," says the other. And both together: "Find him. Kill him." Then they begin again.', { hold: 0.6 },
            [[0, 'hero', 'glow', SHACKLES, 2], [0.3, 'hero', 'sfx', 'heartbeat', 0.6], [0.6, 'hero', 'mark', '!'], ...spark('addict', 0.8), ...spark('addict2', 1.6)], CHOICES),
        hears_nothing: stage(CALM, 'They are whispering, both at once. You cannot make out a word of it.', { hold: 0.6 }, [[0.3, 'hero', 'mark', '...'], ...spark('addict2', 0.6)], CHOICES),
        back: backAway(CALM, TITLE),
        quiet: stage(HURT, '', { hold: 4.4, auto: true, shows: 'One step behind him, a hand over his mouth, and he is let down to the floor. The other one goes on alone for a word or two, and turns round' },
            [[0, 'hero', 'walk', { before: 'addict', by: 1 }], [1, 'hero', 'look', 'addict'], [1.1, 'hero', 'hop'], [1.2, 'hero', 'sfx', 'quickStabSfx', 0.7], [1.3, 'addict', 'fall'], [2.9, 'addict2', 'look', 'hero'], [3, 'addict2', 'mark', '!'], [3.1, 'addict2', 'glow', SPARKS],
                [3.1, 'hero', 'look', 'addict2'], [3.2, 'addict2', 'sfx', 'magicAddictCry', 0.8], [3.3, 'addict2', 'shake', 0.8]],
            [act('Face the other one!', [{ type: 'RECORD_KILL', payload: { enemyId: 'MAGIC_ADDICT', amount: 1 } }, fight(1, { noEscape: true })])], { bgm: 'caveBattleBgm', tone: 'blood' }),
        turn: stage(WILD, '', { hold: 2.8, auto: true, shows: 'The sparks stop. Both of them turn round' },
            [[0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.4, 'addict', 'look', 'hero'], [0.5, 'addict', 'mark', '!'], [0.7, 'addict2', 'look', 'hero'], [0.8, 'addict2', 'mark', '!'], [1, 'addict', 'glow', SPARKS], [1.2, 'addict2', 'glow', SPARKS],
                [1.1, 'addict', 'sfx', 'magicAddictCry', 0.8], [1.3, 'addict', 'shake', 0.8], [1.5, 'addict2', 'shake', 0.8]],
            [act('Draw your weapon!', [fight(2)])], { bgm: 'caveBattleBgm', tone: 'blood' })
    }
};

export const altarFollowersWon = {
    id: 'altar_followers_won', title: TITLE, imageSheet: 'magicAddictPortrait', personal: false, tone: 'cold', ambience: 'altarDrone', initialStage: 'still',
    cast: { addict: { ...cast.addict, dead: true }, addict2: { ...cast.addict2, dead: true } },
    stages: {
        still: stage(HURT, '', { hold: 2.4, auto: true, shows: 'They lie where they fell. The last spark goes out on the stone' }, [[0, 'hero', 'look', 'addict'], ...spark('addict2', 0.4), [1.2, 'hero', 'mark', '...']],
            [act('Leave.', [grant(SLAIN), ...['DARIUS_FOLLOWER', 'DARIUS_FOLLOWER_2'].map((objectId) => ({ type: 'REMOVE_STORY_NPC', payload: { objectId } })), END])])
    }
};
