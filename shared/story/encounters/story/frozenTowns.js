/* THE THREE FROZEN TOWNS (world/frozenTowns.js; quest frozen_towns, "Nobody Goes Inside"). Nikolai was dragged through them in chains, and the player follows what he left behind.
   Panzeria went mad as Altus did, laughing; its people went on with their work, laughing, and when the cold came nobody went inside. Most of them stand where it took them. Some still move.
     holzheim      the woodcutters. Firewood to the roofs, and not one fire. His sign is cut into a chopping block; and behind the player an axe comes down. The woodcutter can be stopped (STR),
                   laughed with (ATN), fought or left
     aschfeld      they burnt their houses to keep warm, and knelt down by the ashes. An old woman sits on a step in a general's cloak, his note in its collar; and the hands that were held out to
                   the ashes are held out to the player, who is warm. The rafters can be lit for them (INT), or the player slips out between them (DEX), or fights
     hohenfest     a wedding, still going on. His mug stands on the table; and the fiddler strikes up. One dances a round (DEX), stops the strings (STR), or fights. Then Mentoras comes: he has read the
                   three orders, and knows where the road ends (the outpost, and the halls under it). The main story stops there for now
     ..._won       the same, after the fight
     frozen_folk   anyone standing in the streets of any town up here, looked at: a line each (`initialStage` by the one that was looked at)
     jaeger_notice the three orders General Jaeger had nailed up, one in each town's square: a careful man's, and then not
   World flags: frozen_sign_1 .. 3 (what each town had to tell is known), frozen_down_1 .. 3 (fought: they lie there), frozen_rest_1 (the woodcutter lay down).
   NOBODY HERE knows what the madness is, and nobody says. NOT VOICED YET (voiceLines.js). */
import { poseImage } from '../../encounterPoses.js';
import { ActSystem } from '../../actSystem.js';
import { say, act, go, grant, on, off, END, backAway } from '../stageKit.js';
import { LETTER_SHEET } from './gwenLetter.js';

const BGM = 'snowyMountainsBattleBgm', pose = (p) => poseImage('frozen', p);
const WAKERS = ['MAN', 'WOMAN'].flatMap((who) => ['UP', 'DOWN', 'LEFT', 'RIGHT'].map((way) => `FROZEN_WAKER_${who}_${way}`));
const waker = (nth, more = {}) => ({ find: WAKERS, nth, ...more });
const MAN = { id: 'FROZEN_TOWNSMAN' }, WOMAN = { id: 'FROZEN_TOWNSWOMAN' };
const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };
const roll = (tag, attribute, threshold, text, won, lost) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold, successOutcomes: [{ weight: 100, results: won }], failureOutcomes: [{ weight: 100, results: lost }] });
const fight = (enemies, won) => ({ type: 'START_BATTLE', payload: { enemies, bgm: BGM, noEscape: true, afterVictory: { encounterId: won } } });
const signed = (n) => ActSystem.hasMilestone(`frozen_sign_${n}`);
const town = (id, title, initialStage, cast, stages) => ({ id, title, imageSheet: 'poses_frozen', personal: false, tone: 'cold', initialStage, cast, stages });

/* ---- Holzheim ---- */
const WOOD = 'Holzheim', block = say(pose('block'), WOOD), cutter = say(pose('chop'), WOOD), stacks = say({ sheet: 'objFirewoodStack', col: 0, row: 0, size: 64 }, WOOD);
const CARVED = '"Nikolai was here. He told them his best joke. They were laughing already."';
const tracks = { tracks: stacks('Past the last woodpile something heavy was dragged through the drifts, with two men on either side of it. The tracks keep to the road for Aschfeld.', [act('Follow them.', [grant('frozen_sign_1'), END])],
    { scene: { hold: 1 }, play: [[0, 'camera', 'on', 'all'], [0.2, 'hero', 'look', 'away'], [0.8, 'hero', 'mark', '!']] }) };
export const holzheim = town('holzheim', WOOD, () => (signed(1) ? 'again' : 'square'), { block: { met: true }, cutter: waker(0), two: waker(1), three: waker(2) }, {
    square: stacks('The firewood stands higher than the windows here, and there is no smoke over a single roof. They split wood all winter. Nobody stopped to light any of it.',
        [act('Look at the chopping block.', [go('block')]), act('Leave.', [END])], { scene: { hold: 1.2 }, play: [[0, 'hero', 'look', 'block'], [0.5, 'hero', 'mark', '...']] }),
    block: block(`Someone has cut words into the wood with a nail. ${CARVED} An opened link of chain is hammered in underneath.`, [act('Pull out the link.', [go('axe')])], { scene: { hold: 0.6 }, play: [[0, 'hero', 'hop']] }),
    axe: cutter('', [act('Turn around.', [go('alive')])], { scene: { hold: 3.2, auto: true, shows: 'Behind you, an axe comes down. Then it comes down again' },
        play: [[0.1, 'hero', 'sfx', 'chainSnap', 0.5], [0.8, 'cutter', 'sfx', 'axeBlock', 0.9], [0.8, 'cutter', 'hop'], [1.1, 'hero', 'mark', '!'], [1.4, 'hero', 'look', 'cutter'], [1.6, 'camera', 'on', 'cutter'], [2.2, 'cutter', 'sfx', 'axeBlock', 0.9], [2.2, 'cutter', 'hop']] }),
    alive: cutter('"One more! [laughs] One more, and then we all go in. [laughs] One more!"', [
        roll('STR', 'strength', 14, 'Catch the axe on its way down.', [go('caught')], [go('swing')]),
        roll('ATN', 'attunement', 13, 'Laugh with him.', [go('laughed')], [go('swing')]),
        act('Draw your weapon.', [go('swing')]), SWITCH, act('Back away.', [go('back')])
    ], { play: [[0, 'cutter', 'look', 'hero'], [0.3, 'cutter', 'shake', 0.6], [0.5, 'cutter', 'walk', 'hero']] }),
    swing: cutter('', [act('Draw your weapon!', [fight([MAN, MAN, WOMAN], 'holzheim_won')])], { bgm: BGM, tone: 'blood', scene: { hold: 2.8, auto: true, shows: 'The others put down their wood, and pick up what they cut it with' },
        play: [[0, 'cutter', 'sfx', 'madmanCry', 0.9], [0.2, 'cutter', 'hop'], [0.3, 'camera', 'on', 'all'], [0.8, 'two', 'shake', 0.6], [1, 'three', 'shake', 0.6], [1.5, 'two', 'run', 'hero'], [1.6, 'three', 'run', 'hero'], [1.8, 'cutter', 'run', 'hero']] }),
    caught: cutter('He pulls twice, and then he lets go. He looks at his empty hands for a while, still laughing, but there is not much left in it.', [act('Lay the axe down.', [go('rests')])], { play: [[0, 'cutter', 'shake', 0.5], [0.5, 'hero', 'hop'], [1, 'cutter', 'look', 'DOWN']] }),
    laughed: cutter('You laugh. He laughs. He claps you on the shoulder with a hand as hard as a board, and holds the axe out to you: your turn.', [act('Take it from him.', [go('rests')])], { play: [[0, 'hero', 'hop'], [0.3, 'cutter', 'hop'], [0.8, 'cutter', 'mark', 'heart']] }),
    rests: cutter('', [act('Continue.', [grant('frozen_rest_1'), go('tracks')])], { scene: { hold: 3, auto: true, shows: 'With nothing left to do, he lies down in the snow' }, play: [[0.6, 'cutter', 'fall']] }),
    ...tracks,
    again: block(CARVED, [act('Leave it.', [END])], { play: [[0, 'hero', 'look', 'block']] }),
    back: backAway(pose('chop'), WOOD)
});
export const holzheimWon = town('holzheim_won', WOOD, 'still', { cutter: waker(0, { dead: true }), two: waker(1, { dead: true }), three: waker(2, { dead: true }) }, {
    still: cutter('Nobody is splitting wood in Holzheim any more.', [act('Continue.', [grant('frozen_down_1'), go('tracks')])], { bgm: 'none', scene: { hold: 1.4 }, play: [[0.3, 'hero', 'look', 'cutter']] }),
    ...tracks
});

/* ---- Aschfeld ---- */
const ASH = 'Aschfeld', cloak = say(pose('cloak'), ASH), hands = say(pose('hands'), ASH), ruin = say({ sheet: 'objBurntHouse1', col: 0, row: 0, size: 160 }, ASH);
const COLLAR = '"She says she is not cold. Nikolai says, wear it anyway."', WALL = '"Nikolai came for soup. There is no soup. There is no kitchen. Next town has wedding."';
const soup = { soup: ruin(`There is writing on the last wall standing, in charcoal. ${WALL}`, [act('On to Hohenfest.', [grant('frozen_sign_2'), END])], { scene: { hold: 1 }, play: [[0, 'camera', 'on', 'all'], [0.2, 'hero', 'look', 'UP'], [0.7, 'hero', 'mark', '!']] }) };
export const aschfeld = town('aschfeld', ASH, () => (signed(2) ? 'again' : 'step'), { old: { met: true }, one: waker(0), two: waker(1), three: waker(2), four: waker(3) }, {
    step: cloak('There is no firewood in Aschfeld. They burned the tables first, then the floors, and then the houses. An old woman sits on the step of one of them, in a cloak that was made for a general.',
        [act('Look at the cloak.', [go('collar')]), act('Leave.', [END])], { scene: { hold: 1.2 }, play: [[0, 'hero', 'look', 'old'], [0.5, 'hero', 'mark', '...']] }),
    collar: cloak(`It is lined with white fur, and there is a golden tiger at the throat. Somebody has pinned a note inside the collar. ${COLLAR}`, [act('Close it around her.', [go('turn')])], { play: [[0, 'hero', 'hop']] }),
    turn: hands('', [act('Turn around.', [go('warm')])], { scene: { hold: 3, auto: true, shows: 'One after another, the hands by the ashes turn from them, and toward you' },
        play: [[0.3, 'camera', 'on', 'all'], [0.6, 'one', 'look', 'hero'], [1, 'two', 'look', 'hero'], [1.3, 'three', 'look', 'hero'], [1.5, 'hero', 'mark', '!'], [1.6, 'four', 'look', 'hero'], [1.8, 'hero', 'look', 'one'], [2.2, 'one', 'walk', 'hero'], [2.4, 'three', 'walk', 'hero']] }),
    warm: hands('"Warm! [laughs] This one is warm! [laughs] Come and feel, it is still warm!"', [
        roll('INT', 'intelligence', 14, 'Set light to the rafters behind you.', [go('fire')], [go('grab')]),
        roll('DEX', 'dexterity', 15, 'Slip out between the hands.', [go('slip')], [go('grab')]),
        act('Draw your weapon.', [go('grab')]), SWITCH
    ], { play: [[0, 'one', 'shake', 0.5], [0.4, 'two', 'walk', 'hero']] }),
    grab: hands('', [act('Draw your weapon!', [fight([WOMAN, MAN, WOMAN, MAN], 'aschfeld_won')])], { bgm: BGM, tone: 'blood', scene: { hold: 2.4, auto: true, shows: 'They only want to hold on to you. All of them, at once' },
        play: [[0, 'two', 'sfx', 'madwomanCry', 0.9], [0.3, 'one', 'run', 'hero'], [0.4, 'two', 'run', 'hero'], [0.5, 'three', 'run', 'hero'], [0.6, 'four', 'run', 'hero'], [1.2, 'hero', 'shake', 0.6]] }),
    fire: hands('The old beams catch. Every one of them turns from you to the fire, kneels down in front of it, and laughs like somebody who has come home.', [act('Look at what it lights up.', [go('soup')])],
        { scene: { hold: 1.6 }, play: [[0, 'hero', 'look', 'UP'], [0.2, 'hero', 'sfx', 'burnSfx', 0.8], [0.3, 'old', 'glow', '255, 140, 50', 6], [0.8, 'one', 'look', 'old'], [0.9, 'two', 'look', 'old'], [1, 'three', 'look', 'old'], [1.1, 'four', 'look', 'old']] }),
    slip: hands('Cold fingers go over your sleeves, your collar, your hair, and close on nothing. Behind the house they have already forgotten you.', [act('Catch your breath.', [go('soup')])],
        { scene: { hold: 1.4 }, play: [[0, 'hero', 'run', [-3, 2]], [0.9, 'one', 'look', 'DOWN'], [1, 'two', 'look', 'DOWN'], [1.1, 'three', 'look', 'DOWN'], [1.2, 'four', 'look', 'DOWN']] }),
    ...soup,
    again: cloak(COLLAR, [act('Leave her the cloak.', [END])], { play: [[0, 'hero', 'look', 'old']] })
});
export const aschfeldWon = town('aschfeld_won', ASH, 'still', { one: waker(0, { dead: true }), two: waker(1, { dead: true }), three: waker(2, { dead: true }), four: waker(3, { dead: true }) }, {
    still: hands('They lie in the ashes they knelt by. The old woman on the step has not looked up once.', [act('Continue.', [grant('frozen_down_2'), go('soup')])], { bgm: 'none', scene: { hold: 1.4 }, play: [[0.3, 'hero', 'look', 'one']] }),
    ...soup
});

/* ---- Hohenfest ---- */
const WEDDING = 'Hohenfest', dance = say(pose('dance'), WEDDING), mug = say(pose('mug'), WEDDING), fiddle = say(pose('fiddle'), WEDDING), mentoras = say(poseImage('stranger', 'stand'), 'Mentoras');
const MUG = '"Nikolai drank to the bride. Nobody else would. So Nikolai drank to the groom."', KEEP = 'Keep the mug.';
const STRANGER = { sprite: 'hoodedStrangerSprite', at: [-10, 2], out: true };
/* he was to find out where the road ends, and has come down it (or, in a world where he went elsewhere, only the tracks are there) */
const meets = (results) => [act('Continue.', [...results, go('comes_m1')], [on('mentoras_north')]), act('Continue.', [...results, go('alone')], [off('mentoras_north')])];
const together = {
    alone: dance('The tracks leave the square by the far end, and climb toward the banners of a Panzerian outpost.', [act('Continue.', [grant('frozen_sign_3'), END])], { scene: { hold: 1 }, play: [[0, 'camera', 'on', 'all'], [0.2, 'hero', 'look', 'UP']] }),
    comes_m1: mentoras('"I heard a fiddle." [pause] "I had hoped it was the wind."', [act('Show him the mug.', [go('orders_m1')])], { play: [[0, 'camera', 'on', 'all'], [0.1, 'stranger', 'come', [10, 0], 'hero'], [0.6, 'hero', 'look', 'stranger'], [0.7, 'hero', 'mark', '!']] }),
    orders_m1: mentoras('"That is Nikolai. In chains, freezing, and making jokes on the furniture." [pause] "So he is alive, and he wants us to know it."', [act('"And his brother?"', [go('careful_m1')])], { play: [[0, 'stranger', 'hop']] }),
    careful_m1: mentoras('"Jaeger had his orders nailed up in all three towns. I read them one after another. It is the same hand, over a single winter, and you can watch it go." [pause] "He was the careful one. He used to count the blankets before a march."', [act('"Where does the road end?"', [go('road_m1')])],
        { play: [[0, 'stranger', 'look', 'DOWN'], [1, 'stranger', 'look', 'hero']] }),
    road_m1: mentoras('"At a Panzerian outpost, with old halls under it. That is where they have him." [pause] "I will see how many still guard the gate. Then we go in together."', [act('"Together, then."', [go('ahead')])], { play: [[0, 'stranger', 'look', 'away'], [1, 'stranger', 'look', 'hero']] }),
    ahead: mentoras('', [act('Continue.', [grant('frozen_sign_3'), END])], { scene: { hold: 2.6, auto: true, shows: 'He goes on ahead, past the bride and the groom, and does not look at them' }, play: [[0.2, 'stranger', 'walk', 'off'], [1, 'hero', 'look', 'stranger']] })
};
export const hohenfest = town('hohenfest', WEDDING, () => (signed(3) ? 'again' : 'table'),
    { table: { met: true }, fiddler: { find: ['FROZEN_FOLK_FIDDLE'] }, one: waker(0), two: waker(1), three: waker(2), four: waker(3), stranger: STRANGER }, {
        table: dance('The table is laid, and the goose has frozen to its dish. Around the pole the bride and the groom are still dancing, with half the town around them. There was a wedding in Hohenfest, and nobody has sat down since.',
            [act('Look at the table.', [go('mug')]), act('Leave.', [END])], { scene: { hold: 1.2 }, play: [[0, 'hero', 'look', 'table'], [0.5, 'hero', 'mark', '...']] }),
        mug: mug(`One of the mugs is empty. A few words have been scratched into it. ${MUG}`, [act(KEEP, [go('strikes')])], { play: [[0, 'hero', 'hop'], [0.1, 'hero', 'sfx', 'pickupSound', 0.6]] }),
        strikes: fiddle('', [act('Turn around.', [go('music')])], { scene: { hold: 3.4, auto: true, shows: 'Somewhere behind you, a bow is drawn across a frozen string' },
            play: [[0.1, 'camera', 'on', 'fiddler'], [0.2, 'fiddler', 'sfx', 'frozenFiddle', 0.9], [0.8, 'hero', 'mark', '!'], [1, 'hero', 'look', 'fiddler'], [1.4, 'fiddler', 'shake', 0.6], [2, 'camera', 'on', 'all'], [2.2, 'one', 'hop'], [2.4, 'two', 'hop'], [2.5, 'three', 'hop'], [2.7, 'four', 'hop']] }),
        music: fiddle('"Dance! [laughs] You will catch your death, standing there! [laughs] Dance!"', [
            roll('DEX', 'dexterity', 15, 'Dance.', [go('danced')], [go('reel')]),
            roll('STR', 'strength', 14, 'Lay your hand on the strings.', [go('hush')], [go('reel')]),
            act('Draw your weapon.', [go('reel')]), SWITCH
        ], { play: [[0, 'one', 'look', 'hero'], [0.2, 'two', 'look', 'hero'], [0.4, 'one', 'walk', 'hero']] }),
        reel: dance('', [act('Draw your weapon!', [fight([WOMAN, MAN, MAN, WOMAN], 'hohenfest_won')])], { bgm: BGM, tone: 'blood', scene: { hold: 2.6, auto: true, shows: 'They take hands, and the ring closes around you' },
            play: [[0, 'two', 'sfx', 'madmanCry', 0.9], [0.3, 'one', 'run', 'hero'], [0.4, 'two', 'run', 'hero'], [0.5, 'three', 'run', 'hero'], [0.6, 'four', 'run', 'hero'], [1.3, 'hero', 'shake', 0.5]] }),
        danced: dance('You go once around the pole with somebody whose fingers do not bend. At the end of the tune she lets you go, and bows, and something in her back cracks.', meets([]),
            { scene: { hold: 2.4 }, play: [[0, 'hero', 'hop'], [0.4, 'one', 'hop'], [0.8, 'hero', 'look', 'LEFT'], [1, 'one', 'look', 'RIGHT'], [1.2, 'hero', 'hop'], [1.4, 'hero', 'look', 'UP'], [1.6, 'one', 'hop'], [1.8, 'hero', 'look', 'one'], [2, 'one', 'look', 'DOWN']] }),
        hush: fiddle('The bow stops. One after another the dancers stop with it, each with a foot in the air, and wait for the next tune.', meets([]), { scene: { hold: 1.4 }, play: [[0, 'hero', 'walk', 'fiddler'], [1.2, 'one', 'look', 'DOWN'], [1.3, 'two', 'look', 'DOWN']] }),
        ...together,
        again: mug(MUG, [act('Leave the table.', [END])], { play: [[0, 'hero', 'look', 'table']] })
    });
export const hohenfestWon = town('hohenfest_won', WEDDING, 'still',
    { one: waker(0, { dead: true }), two: waker(1, { dead: true }), three: waker(2, { dead: true }), four: waker(3, { dead: true }), stranger: STRANGER }, {
        still: fiddle('The fiddle has stopped. The bride and the groom have not noticed.', meets([grant('frozen_down_3')]), { bgm: 'none', scene: { hold: 1.4 }, play: [[0.3, 'hero', 'look', 'one']] }),
        ...together
    });

/* ---- anyone in the streets, looked at ---- */
const NAMES = 'Frozen Townsfolk', own = (id) => ({ sheet: `objFrozen${id}`, col: 0, row: 0, size: 64 });
const LOOKS = {
    chop: [pose('chop'), 'The axe is still raised, and his hands have frozen to it. The log on the block has not been touched.'],
    bucket: [own('Bucket1'), 'The water froze in the buckets, and then the cold went on up the yoke.'],
    shovel: [own('Shovel1'), 'All the snow on this side of the street has been shoveled onto the other side, and back again. It must have been very funny.'],
    sweep: [own('Sweep1'), 'She has swept her own two feet out of the snow so often that the broom is worn down to the handle.'],
    slump: [own('Slump2'), 'She sat down to get her breath back from laughing. There is a little snow in her open mouth.'],
    sit: [own('Sit1'), 'He leans back on his stool with a mug in his hand, as people do on a summer evening.'],
    toast: [own('Toast2'), 'The ale froze on its way out of the mug. Whatever he was drinking to, he meant it.'],
    dance: [pose('dance'), 'They are only still on their feet because each of them is holding the other up.'],
    hands: [pose('hands'), 'The fire in front of him went out long ago. His hands are still held out to it.'],
    fiddle: [pose('fiddle'), 'The bow hangs full of icicles. Now and then the wind finds one of the strings.'],
    smith: [own('Smith'), 'The iron on the anvil is as cold as he is. His own forge is ten steps away.'],
    cloak: [pose('cloak'), 'An old woman sits on the step, in a cloak that was made for somebody else.'],
    waker: [pose('hands'), 'You take this one for frozen like the others. Then you see the breath.']
};
const looked = (objectId = '') => (/WAKER/.test(objectId) ? 'waker' : /CLOAK/.test(objectId) ? 'cloak' : String(objectId).replace('FROZEN_FOLK_', '').replace(/_\d$/, '').toLowerCase());
export const frozenFolk = { id: 'frozen_folk', title: NAMES, imageSheet: 'poses_frozen', personal: false, tone: 'cold', initialStage: (ctx) => { const id = looked(ctx && ctx.objectId); return LOOKS[id] ? id : 'chop'; },
    cast: { who: { met: true } },
    stages: Object.fromEntries(Object.entries(LOOKS).map(([id, [image, text]]) => [id, say(image, NAMES)(text, [act('Leave.', [END])], { play: [[0, 'hero', 'look', 'who'], [0.4, 'hero', 'mark', '...']] })])) };

/* ---- the orders of General Jaeger, nailed up in each town's square ---- */
const ORDERS = [
    '"By order of General Jaeger Ironson. All work stops at dusk. You will light your hearths, bar your doors, and sleep under a roof. I do not know why you are laughing. It is going to be a hard winter."',
    '"By order of General Jaeger Ironson. You will stop burning your houses. There is firewood in Holzheim, more than I have ever seen, and nobody has gone to fetch it. The last man I sent to read you this came back laughing. I will not send another."',
    '"By order of General Jaeger Ironson. Nobody is to go inside. Nobody is cold. My brother is cold, and so I am having him brought home."'
];
export const jaegerNotice = { id: 'jaeger_notice', title: 'The Notice', imageSheet: 'encounterGovernorsLetter', personal: false, tone: 'cold',
    initialStage: (ctx) => `notice_${(/JAEGER_NOTICE_(\d)/.exec((ctx && ctx.objectId) || '') || [0, 1])[1]}`, cast: { board: { met: true } },
    stages: Object.fromEntries(ORDERS.map((text, i) => [`notice_${i + 1}`, { displayText: 'The Notice', image: LETTER_SHEET, sfx: 'pageTurn', sfxVolume: 0.7, text, decisions: [act('Leave it hanging.', [END])], play: [[0, 'hero', 'look', 'board']] }])) };

export const FROZEN_TOWN_SCENES = [holzheim, holzheimWon, aschfeld, aschfeldWon, hohenfest, hohenfestWon, frozenFolk, jaegerNotice];
