/* ACT II, THE ONE TRIP (docs/story.md; quests road_outpost, road_halls, road_maulwurf). On the new road (heroes.js newRoad) the player follows Nikolai through three frozen towns to a Panzerian outpost, and storms
   it with Mentoras; under it, in the halls, they free Nikolai, meet his brother on the Great Bridge, and wake the Maulwurf. Nobody is fetched and nobody waits above: whoever is there goes along
   (story/companions.js: they walk behind the party and fight beside it). Where each scene springs: story/storyAmbush.js. The machine itself is maulwurf.js (`north_*` stages), and so are its fire and its water.

     north_gate          Mentoras below the outpost's gate. Jaeger's own order held up to the sentries (INT), the horn-blower reached over the wall (DEX) or knocked off it with a stone (STR): two to fight
                         in place of three. Or swords. Or not yet: his fire is behind the rocks (WorldManager.noticeMentorasCamp)
     north_breach        through it (outpost_breached): every one of them inside the walls (encounters/outpostGarrison.js), Mentoras beside the player
     north_beast         the last of them down: the war beast, on a chain that will not hold. Its chain can be looped round a post (DEX) or taken hold of (STR)
     north_taken         on its collar hangs the key to the hatch (outpost_stormed). The hatch itself, and down, both of them (hatch_open): heroesNorth.js halls_hatch `north_key`
     north_landing       the foot of the ladder: it is a city
     north_cage          the barracks: a tiger's cage with Nikolai in it, and the tiger outside. The bars bent (STR) or the keys taken (DEX): he fights too; the tiger stared down (ATN): only its keeper fights
     north_cage_won, north_cage_tame   he comes out (nikolai_freed), the two old friends; what the Maulwurf wants
     north_bridge        Jaeger on the Great Bridge, two Arc Knights with him, and his brother and Mentoras with the player this time. His brother's voice (ATN), or his own order (INT), reaches him for a moment
     north_bridge_won    he is himself. The brothers, and the player decides (maulwurf_heart, and jaeger_spared or jaeger_dead)

   NOBODY HERE knows what the voice is, and nobody says. Stage ids ending _m1 are Mentoras's, _n1 Nikolai's, _j1 Jaeger's (voiceLines.js). NOT VOICED YET. */
import { poseImage } from '../../encounterPoses.js';
import { companionAllies } from '../../companions.js';
import { next, say, act, go, grant, on, off, END, story } from '../stageKit.js';

const MENTORAS = poseImage('stranger', 'stand'), NIKOLAI = poseImage('nikoli', 'stand'), JAEGER = poseImage('jaeger', 'stand');
const TAKEN = { sheet: 'jaegerShackledBattle', col: 0, row: 0 }, BEAST = poseImage('outpost', 'beast');
const TIGER = { sheet: 'tigerPortrait', col: 0, row: 0, size: 192 }, HANDLER = { sheet: 'beastHandlerPortrait', col: 0, row: 0, size: 192 };
const CAGED = { sheet: 'objHallsCageNikolai', col: 0, row: 0, size: 96 }, OPENED = { sheet: 'objHallsCageOpen', col: 0, row: 0, size: 96 }, KNIGHT = poseImage('arc_knight', 'gate');
const mentoras = say(MENTORAS, 'Mentoras'), nikolai = say(NIKOLAI, 'Nikolai'), caged = say(CAGED, 'Nikolai'), jaeger = say(JAEGER, 'Jaeger'), taken = say(TAKEN, 'Jaeger');
const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };
const roll = (tag, attribute, threshold, text, won, lost) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold, successOutcomes: [{ weight: 100, results: [go(won)] }], failureOutcomes: [{ weight: 100, results: [go(lost)] }] });
const fight = (enemies, won, more = {}) => ({ type: 'START_BATTLE', payload: { enemies, bgm: 'snowyMountainsBattleBgm', afterVictory: { encounterId: won }, ...more } });
const WITH_HIM = { allies: companionAllies(['mentoras']), allySlots: 1 }, WITH_BOTH = { allies: companionAllies(['mentoras', 'nikoli']), allySlots: 1 };
const mentorasHere = (at) => ({ sprite: 'hoodedStrangerSprite', at, walks: true }), nikolaiHere = (at) => ({ sprite: 'warlordHeroSprite', at, walks: true });
const picture = (sheet, size) => ({ sheet, col: 0, row: 0, size });

/* ---- the gate ---- */
const GATE = 'The Outpost', wall = say(poseImage('outpost', 'gate'), GATE), horn = say(poseImage('outpost', 'horn'), GATE), inside = say(poseImage('outpost', 'breach'), GATE);
const WARRIOR = { id: 'FROSTBITTEN_WARRIOR' }, TRAPPER = { id: 'FROZEN_TRAPPER' };
export const northGate = story('north_gate', GATE, 'nightbladeHeroPortrait', 'waits', {
    waits: wall('Mentoras is standing beside the road, close in under the wall, where nobody on the gate can see him. By the snow on his shoulders he has been there a good while.', next('waits_m1'),
        { bgm: 'none', scene: { hold: 1.6 }, play: [[0.2, 'camera', 'on', 'all'], [0.9, 'mentoras', 'look', 'hero'], [1, 'mentoras', 'mark', '!']] }),
    waits_m1: mentoras('"Two on the gate, and one with a horn. The rest are in the yard, walking in circles." [pause] "I have a fire going behind those rocks, if you want it first."', next('waits_m2')),
    waits_m2: mentoras('"They took him down there. Nikolai sings when he is cold, and when he is hungry, and when he is asked not to." [pause] "I have listened for two nights."', next('choice'), { play: [[0, 'mentoras', 'look', 'away'], ['+0.6', 'mentoras', 'look', 'hero']] }),
    choice: wall('Over the gate the banners hang stiff with ice. One of the sentries is laughing quietly at something, and has been for some time.', [
        roll('INTELLIGENCE', 'intelligence', 14, 'Hold up Jaeger\'s order, and walk in as the men he sent.', 'papers', 'horn'),
        roll('DEXTERITY', 'dexterity', 15, 'Go over the wall, and reach the horn before it is blown.', 'climbed', 'horn'),
        roll('STRENGTH', 'strength', 15, 'Knock the horn-blower off the wall with a stone.', 'thrown', 'horn'),
        act('Draw your weapon.', [go('horn')]), SWITCH, act('Not yet.', [END])
    ], { scene: { hold: 1 }, play: [[0, 'hero', 'look', 'foe1'], [0, 'foe1', 'show'], [0, 'foe2', 'show'], [0, 'foe3', 'show'], [0.5, 'foe1', 'hop'], [0.9, 'foe1', 'hop']] }),
    papers: horn('He reads it twice, and cannot have understood it either time. Then he laughs, and salutes, and waves you through. The one with the horn waves too.', next('papers_m1'),
        { sfx: 'pageTurn', sfxVolume: 0.7, scene: { hold: 2 }, play: [[0, 'hero', 'walk', 'foe1'], [0.4, 'mentoras', 'walk', 'hero'], [1.4, 'foe1', 'hop'], [1.8, 'foe3', 'hop']] }),
    papers_m1: mentoras('"Signed and sealed. He always did have lovely handwriting." [pause] "Now."', [act('Now.', [fight([WARRIOR, TRAPPER], 'north_breach', WITH_HIM)])], { play: [['+0.1', 'mentoras', 'sfx', 'unsheathSwordSfx', 0.7]] }),
    climbed: horn('', [act('Now the others.', [fight([WARRIOR, WARRIOR], 'north_breach', WITH_HIM)])], { scene: { hold: 4, auto: true, shows: 'You go over the wall without a sound. The man with the horn has just filled his chest' },
        play: [[0, 'hero', 'run', ['foe3', 0, 1]], [1.7, 'foe3', 'look', 'hero'], [1.8, 'foe3', 'mark', '!'], [2, 'hero', 'hop'], [2, 'hero', 'sfx', 'quickStabSfx', 0.8], [2.1, 'foe3', 'fall'], [3.2, 'foe1', 'look', 'hero'], [3.2, 'foe2', 'look', 'hero'], [3.3, 'foe1', 'mark', '!'], [3.3, 'mentoras', 'run', 'foe1']] }),
    thrown: horn('', [act('Now the others.', [fight([WARRIOR, WARRIOR], 'north_breach', WITH_HIM)])], { scene: { hold: 3.8, auto: true, shows: 'The stone rings on his helmet like a bell' },
        play: [[0.2, 'hero', 'throw', 'foe3'], [1.2, 'foe3', 'sfx', 'rockThud', 0.9], [1.3, 'foe3', 'fall'], [2.6, 'foe1', 'look', 'hero'], [2.6, 'foe2', 'look', 'hero'], [2.7, 'foe1', 'mark', '!'], [3, 'foe1', 'run', 'hero'], [3, 'mentoras', 'run', 'foe1']] }),
    horn: horn('', [act('Charge.', [fight([WARRIOR, WARRIOR, TRAPPER], 'north_breach', WITH_HIM)])], { effect: 'shake', scene: { hold: 2.8, auto: true, shows: 'The horn sounds on the wall, and the sentries come down to meet you' },
        play: [[0, 'foe3', 'sfx', 'frostbittenWarriorCry', 0.7], [0.1, 'foe1', 'show'], [0.1, 'foe2', 'show'], [0.1, 'foe3', 'show'], [0.4, 'hero', 'mark', '!'], [0.7, 'foe1', 'run', 'hero'], [0.8, 'foe2', 'run', 'hero'], [0.9, 'mentoras', 'sfx', 'unsheathSwordSfx', 0.7], [1, 'mentoras', 'run', 'foe1']] })
}, {
        mentoras: mentorasHere([1, 2]),
        foe1: { sprite: 'frostbittenWarriorSprite', at: [6, -1], out: true }, foe2: { sprite: 'frostbittenWarriorSprite', at: [6, 1], out: true }, foe3: { sprite: 'frozenTrapperSprite', at: [7, 0], out: true }
    });
northGate.heading = 'UP';   // (the gate is in the south wall, whichever way the player came)

export const northBreach = story('north_breach', GATE, 'nightbladeHeroPortrait', 'breach', {
    breach: inside('', next('breach_m1'), { bgm: 'none', scene: { hold: 3, auto: true }, play: [[0, 'foe1', 'fall'], [0.3, 'foe2', 'fall'], [0.4, 'camera', 'on', 'all'], [1.6, 'hero', 'sfx', 'frostbittenWarriorCry', 0.4], [1.9, 'mentoras', 'look', 'UP'], [2, 'hero', 'mark', '!']] }),
    breach_m1: mentoras('"Every one of them inside these walls, or they will be at our backs when we go below." [pause] "You choose the way. I will be behind you."', [act('Into the yard.', [grant('outpost_breached'), END])], { play: [[0, 'mentoras', 'look', 'hero']] })
}, {
        mentoras: mentorasHere([0, -1]), foe1: { sprite: 'frostbittenWarriorSprite', at: [2, 1] }, foe2: { sprite: 'frostbittenWarriorSprite', at: [3, -1] }
    });

/* ---- the yard ---- */
const yard = say(MENTORAS, GATE), beast = say(BEAST, 'The War Beast');
const beastFight = (statuses) => fight([statuses ? { id: 'PANZERKAMFER', startingStatuses: statuses } : { id: 'PANZERKAMFER' }], 'north_taken', { bgm: 'apexPredatorBgm', noEscape: true, ...WITH_HIM });
export const northBeast = story('north_beast', GATE, 'nightbladeHeroPortrait', 'quiet', {
    quiet: wall('The yard is quiet. Then, somewhere behind the tents, a chain is pulled tight, one link after another.', [act('Turn around.', [grant('outpost_garrison_cut'), go('comes')])],
        { bgm: 'none', scene: { hold: 1.8 }, play: [[0.3, 'hero', 'sfx', 'chainSnap', 0.3], [0.8, 'mentoras', 'look', 'hero'], [1, 'mentoras', 'mark', '?'], [1.4, 'hero', 'sfx', 'chainSnap', 0.5]] }),
    comes: beast('It is a tiger the size of a wagon, in plate, and it is dragging a post.', [
        roll('DEXTERITY', 'dexterity', 16, 'Loop its own chain round its legs.', 'looped', 'loose'),
        roll('STRENGTH', 'strength', 17, 'Take hold of the chain, and lean back.', 'held', 'loose'),
        act('Stand your ground.', [beastFight()]), SWITCH
    ], { effect: 'shake', scene: { hold: 2.6 }, play: [[0, 'hero', 'sfx', 'chainSnap', 1], [0.3, 'tiger', 'come', [9, 0], [4, 0]], [0.5, 'hero', 'mark', '!'], [0.8, 'camera', 'on', 'all'], [1.2, 'tiger', 'sfx', 'panzerkamferCry', 1], [1.4, 'camera', 'jolt']] }),
    looped: beast('', [act('Now.', [beastFight([{ id: 'slowed', duration: 4 }])])], { scene: { hold: 2.4, auto: true, shows: 'The chain bites. It cannot get more than two of its feet to agree' }, play: [[0, 'hero', 'run', ['tiger', 0, 2]], [1, 'hero', 'sfx', 'chainSnap', 0.9], [1.2, 'tiger', 'shake', 1], [1.3, 'tiger', 'mark', 'anger']] }),
    held: yard('', [act('Now.', [beastFight([{ id: 'weakened', duration: 4 }])])], { scene: { hold: 2.6, auto: true, shows: 'Mentoras takes the chain behind you without a word, and for as long as it takes to breathe in, it is the beast that is pulled' },
        play: [[0, 'hero', 'walk', 'tiger'], [0.6, 'mentoras', 'run', 'hero'], [1.2, 'hero', 'shake', 1.2], [1.3, 'mentoras', 'shake', 1.1], [1.3, 'tiger', 'sfx', 'chainSnap', 1], [1.6, 'tiger', 'mark', '!']] }),
    loose: beast('', [act('Stand your ground.', [beastFight()])], { effect: 'shake', scene: { hold: 2, auto: true, shows: 'The chain goes through your hands, and comes off the post' }, play: [[0, 'hero', 'walk', 'tiger'], [0.5, 'tiger', 'sfx', 'chainSnap', 1], [0.7, 'hero', 'back', [0, 0]], [0.9, 'tiger', 'sfx', 'panzerkamferCry', 1], [1, 'camera', 'jolt'], [1.1, 'tiger', 'walk', 'hero']] })
}, {
        mentoras: mentorasHere([-1, 1]), tiger: { picture: picture('sceneTiger', 96), at: [9, 0], out: true }
    });

export const northTaken = story('north_taken', GATE, 'nightbladeHeroPortrait', 'falls', {
    falls: beast('', next('collar'), { bgm: 'none', scene: { hold: 3, auto: true }, play: [[0, 'tiger', 'shake', 0.8], [0.8, 'tiger', 'sink', 60, 0.9], [0.9, 'tiger', 'sfx', 'bodyDrop', 1], [1, 'camera', 'jolt'], [1.8, 'mentoras', 'walk', 'tiger']] }),
    collar: yard('Mentoras puts a hand on its neck until it has stopped breathing. On the collar, under the frost, hangs an iron key as long as your forearm.', next('collar_m1'), { scene: { hold: 1.4 }, play: [[0, 'mentoras', 'look', 'tiger'], [1, 'mentoras', 'sfx', 'lockClick', 0.6], [1.2, 'mentoras', 'mark', '!']] }),
    collar_m1: mentoras('"The key to the halls. On the beast." [pause] "Nikolai used to say that Panzerians hide nothing. They only put it where you would rather not reach."', [act('Take the key.', [grant('outpost_stormed'), END])], { play: [[0, 'mentoras', 'look', 'hero'], [0.4, 'tiger', 'gone']] })
}, {
        mentoras: mentorasHere([0, -1]), tiger: { picture: picture('sceneTiger', 96), at: [3, 0] }
    });

/* ---- the halls ---- */
const city = say(MENTORAS, 'The Panzerian Halls');
export const northLanding = story('north_landing', 'The Panzerian Halls', 'nightbladeHeroPortrait', 'street', {
    street: city('The ladder ends in a street. There are lamps burning in it, and doors with names cut over them, and past the last of the roofs the dark is red from underneath.', next('street_m1'),
        { bgm: 'none', scene: { hold: 2 }, play: [[0.3, 'hero', 'look', 'LEFT'], [0.9, 'hero', 'look', 'RIGHT'], [1.3, 'mentoras', 'look', 'UP'], [1.5, 'mentoras', 'mark', '...']] }),
    street_m1: mentoras('"Old halls, he told me. A little draughty." [pause] "It is a city. In all these years he never once said that it was a city."', next('street_m2'), { play: [[0, 'mentoras', 'look', 'hero']] }),
    street_m2: mentoras('"A prisoner is kept near the soldiers, so that somebody remembers to feed him. That will be the barracks, to the west." [pause] "Keep your voice down. I can hear work going on."', [act('West, then.', [grant('halls_first_look'), END])], { play: [[0.4, 'mentoras', 'look', 'LEFT'], ['+0.6', 'mentoras', 'look', 'hero']] })
}, { mentoras: mentorasHere([0, 1]) });

/* ---- the cage ---- */
const CAGE = 'The Barracks', keeper = say(HANDLER, CAGE), out = say(OPENED, CAGE);
const KEEPER = { id: 'BEAST_HANDLER' }, CAT = { id: 'TIGER' };
const cageFight = (enemies, won, allies) => fight(enemies, won, { bgm: 'caveBattleBgm', noEscape: true, ...allies });
const cageCast = (more) => ({ cage: { find: ['NIKOLAI_CAGE', 'HALLS_CAGE_OPEN'], prop: 'NIKOLAI_CAGE', at: [5, 0], wide: 3 }, mentoras: mentorasHere([0, 1]), nikoli: { sprite: 'warlordHeroSprite', at: [3, 1], out: true }, ...more });
export const northCage = story('north_cage', CAGE, 'warlordHeroPortrait', 'cage', {
    cage: caged('A cage stands against the wall, built for a tiger. There is a man in it. The tiger is lying in front of the door, and looks as if it would like an explanation.', next('cage_n1'),
        { bgm: 'none', scene: { hold: 2 }, play: [[0.2, 'camera', 'on', 'cage'], [1, 'hero', 'mark', '!'], [1.4, 'mentoras', 'mark', '!']] }),
    cage_n1: caged('"Shh! You will wake tiger." [pause] "They put Nikolai in tiger cage. Tiger was very upset."', next('cage_m1'), { play: [[0, 'mentoras', 'look', 'cage']] }),
    cage_m1: mentoras('"Nikolai."', next('cage_n2')),
    cage_n2: caged('"Commander! Ha! They told Nikolai you are dead. Nikolai ask them, for how long?"', next('feeds'), { play: [['+0.2', 'tiger', 'hop'], ['+0.4', 'tiger', 'sfx', 'tigerCry', 0.5]] }),
    feeds: keeper('Somebody is squatting beside the animal, feeding it out of his hand and laughing under his breath, and he has not looked at any of you. Now there is nothing left in the hand. The tiger lifts its head.', [
        roll('STRENGTH', 'strength', 16, 'Bend the bars, and let Nikolai out.', 'bars', 'slips'),
        roll('DEXTERITY', 'dexterity', 16, 'Take the keys from the keeper\'s belt.', 'keys', 'slips'),
        roll('ATTUNEMENT', 'attunement', 16, 'Hold the tiger\'s eye, until it looks away.', 'eye', 'slips'),
        act('Draw your weapon.', [cageFight([KEEPER, CAT], 'north_cage_won', WITH_HIM)]), SWITCH
    ], { scene: { hold: 1.4 }, play: [[0, 'handler', 'show'], [0.1, 'camera', 'on', 'all'], [0.4, 'handler', 'sfx', 'beastHandlerCry', 0.4], [1, 'tiger', 'look', 'hero']] }),
    bars: caged('', [act('"Now!"', [cageFight([KEEPER, CAT], 'north_cage_won', WITH_BOTH)])], { effect: 'shake', scene: { hold: 3.2, auto: true, shows: 'The iron groans, and gives. Nikolai comes out of it shoulder first, and very pleased' },
        play: [[0, 'hero', 'run', 'cage'], [1, 'hero', 'shake', 1.1], [1.8, 'cage', 'sfx', 'stoneGrind', 0.9], [2, 'cage', 'become', 'HALLS_CAGE_OPEN'], [2, 'nikoli', 'show'], [2.2, 'nikoli', 'hop'], [2.3, 'tiger', 'mark', '!'], [2.5, 'handler', 'look', 'hero']] }),
    keys: caged('', [act('"Now!"', [cageFight([KEEPER, CAT], 'north_cage_won', WITH_BOTH)])], { scene: { hold: 3.2, auto: true, shows: 'The keys leave his belt without a sound. The lock is not so polite' },
        play: [[0, 'hero', 'walk', 'handler'], [1, 'hero', 'sfx', 'lockClick', 0.4], [1.2, 'hero', 'run', 'cage'], [2, 'cage', 'sfx', 'chestCreak', 0.9], [2.1, 'cage', 'become', 'HALLS_CAGE_OPEN'], [2.1, 'nikoli', 'show'], [2.4, 'nikoli', 'hop'], [2.6, 'handler', 'look', 'hero'], [2.6, 'handler', 'mark', '!']] }),
    eye: say(TIGER, CAGE)('It is a long look. Then the tiger yawns, turns its back on its keeper, and lies down again facing the wall. The keeper holds out his empty hand to it, and stops laughing.', [act('Draw your weapon.', [cageFight([KEEPER], 'north_cage_tame', WITH_HIM)])],
        { scene: { hold: 2 }, play: [[0, 'hero', 'walk', ['tiger', -2, 0]], [0.8, 'tiger', 'mark', '...'], [1.6, 'tiger', 'look', 'away'], [1.8, 'handler', 'mark', '?']] }),
    slips: say(TIGER, CAGE)('', [act('Hold them off.', [cageFight([KEEPER, CAT], 'north_cage_won', WITH_HIM)])], { effect: 'shake', scene: { hold: 2, auto: true }, play: [[0, 'hero', 'walk', 'tiger'], [0.5, 'tiger', 'sfx', 'tigerCry', 1], [0.6, 'camera', 'jolt'], [0.7, 'hero', 'back', [0, 0]], [0.9, 'handler', 'mark', '!'], [1.1, 'tiger', 'walk', 'hero']] })
}, cageCast({ tiger: { picture: picture('sceneTiger', 96), at: ['cage', 0, 2] }, handler: { picture: picture('sceneHandler', 64), at: ['cage', -2, 2], out: true } }));

const freed = {
    free: out('', next('free_n1'), { scene: { hold: 3, auto: true, shows: 'The cage stands open, and Nikolai stands in front of it, and seems to be finding out how tall he is' },
        play: [[0, 'hero', 'walk', 'cage'], [0.8, 'cage', 'sfx', 'chestCreak', 0.9], [0.9, 'cage', 'become', 'HALLS_CAGE_OPEN'], [0.9, 'nikoli', 'show'], [1.4, 'nikoli', 'hop'], [1.6, 'mentoras', 'walk', 'nikoli'], [2.4, 'nikoli', 'look', 'mentoras']] }),
    free_n1: nikolai('"So! Who is this, Commander? Quiet one. Hits like door." [pause] "Nikolai like quiet one."', next('free_m1'), { play: [[0, 'nikoli', 'look', 'hero']] }),
    free_m1: mentoras('"You are thinner."', next('free_n2'), { play: [[0, 'mentoras', 'look', 'nikoli'], [0, 'nikoli', 'look', 'mentoras']] }),
    free_n2: nikolai('"Is beautiful lie. Say again."', next('free_n3'), { image: poseImage('nikoli', 'laugh'), play: [[0, 'nikoli', 'hop']] }),
    free_n3: nikolai('"You find what Nikolai left? The carving, the cloak, the good mug?" [pause] "Three towns, and everybody laughing. Nikolai never before did not want anybody to laugh."', [
        act('"Your brother signed the order. Hunt him down, and kill him."', [go('order_n1')]), act('"We found all of it."', [go('found_n1')])
    ], { image: poseImage('nikoli', 'weary'), play: [[0, 'nikoli', 'look', 'hero'], ['+0.4', 'nikoli', 'mark', '...']] }),
    order_n1: nikolai('"Da. He sign it. Then he come himself, and he do not kill Nikolai. He put him in cage." [pause] "Every night he stand there, and look, and does not say why. Is not Jaeger who stand there. Only, some nights, little bit."', next('way_m1'), { image: poseImage('nikoli', 'weary') }),
    found_n1: nikolai('"Good. Then somebody was there." [pause] "Jaeger walk in front whole way, and never turn round. In cage, he come every night to look at Nikolai, and does not say why."', next('way_m1'), { image: poseImage('nikoli', 'weary') }),
    way_m1: mentoras('"The way up is behind us. We can be over the border in two days."', next('way_n1'), { play: [[0, 'mentoras', 'look', 'hero']] }),
    way_n1: nikolai('"Up is snow, and army that does not know it is dead." [pause] "You want to go in capital, da? Nobody walk in capital. But down here sleeps the Maulwurf. Big iron mole, nose of drill. She dig under wall of Altus like wall is cheese."', next('way_m2'), { play: [[0, 'nikoli', 'hop']] }),
    way_m2: mentoras('"You told me that was a children\'s story."', next('way_n2')),
    way_n2: nikolai('"Was war, Commander. Nikolai also told you halls are draughty." [pause] "She stand in hangar, north. To wake, she want three things: fire, from great forge in foundry, west. Water, from old cistern in clan halls, south-east."', [act('"And the third?"', [go('heart_n1')])], { image: poseImage('nikoli', 'laugh') }),
    heart_n1: nikolai('"Heart." [pause] "Of machine. Jaeger took it out of her, Nikolai saw him do it. He carry it in his coat."', next('heart_n2'), { play: [['+0.2', 'nikoli', 'look', 'away'], ['+1', 'nikoli', 'look', 'hero']] }),
    heart_n2: nikolai('"Pull that lever, and gate in the ward goes up. Nikolai watch them do it every morning. Then three valves, for great gate." [pause] "Come! Nikolai has been sitting for month."', [act('"Lead on."', [grant('nikolai_freed'), END])], { play: [[0, 'nikoli', 'hop']] })
};
const DOWN = [[0, 'handler', 'shake', 0.6], [0.6, 'handler', 'sink', 64, 0.8], [0.8, 'handler', 'sfx', 'bodyDrop', 0.8]];
export const northCageWon = story('north_cage_won', CAGE, 'warlordHeroPortrait', 'down', {
    down: keeper('', next('free'), { bgm: 'none', scene: { hold: 2.6, auto: true }, play: [...DOWN, [0.4, 'tiger', 'shake', 0.7], [1, 'tiger', 'sink', 96, 1], [1.2, 'tiger', 'sfx', 'bodyDrop', 1]] }),
    ...freed
}, cageCast({ tiger: { picture: picture('sceneTiger', 96), at: [3, -1] }, handler: { picture: picture('sceneHandler', 64), at: [2, 1] } }));
export const northCageTame = story('north_cage_tame', CAGE, 'warlordHeroPortrait', 'down', {
    down: keeper('', next('leaves'), { bgm: 'none', scene: { hold: 2.2, auto: true }, play: DOWN }),
    leaves: say(TIGER, CAGE)('The tiger gets up, steps over what is left of its keeper, and goes away down the street with its tail in the air. It is a very long time since anybody let it choose.', next('free'), { scene: { hold: 1.8 }, play: [[0, 'tiger', 'hop'], [0.4, 'tiger', 'walk', 'off'], [0.6, 'hero', 'look', 'tiger']] }),
    ...freed
}, cageCast({ tiger: { picture: picture('sceneTiger', 96), at: [3, -2] }, handler: { picture: picture('sceneHandler', 64), at: [2, 1] } }));

/* ---- the Great Bridge ---- */
const BRIDGE = 'The Great Bridge', knights = say(KNIGHT, BRIDGE), bridge = say(TAKEN, BRIDGE);
const bridgeFight = (statuses) => fight([statuses ? { id: 'JAEGER_SHACKLED', startingStatuses: statuses } : 'JAEGER_SHACKLED', { id: 'ARC_KNIGHT_ESCORT', levelOffset: -2 }, { id: 'ARC_KNIGHT_ESCORT', levelOffset: -2 }], 'north_bridge_won',
    { bgm: 'apexPredatorBgm', noEscape: true, ...WITH_BOTH });
const DRAW = [[0, 'jaeger', 'glow', '190, 90, 255'], [0.3, 'jaeger', 'shake', 1], [1.1, 'knight1', 'sfx', 'unsheathSwordSfx', 0.9], [1.2, 'knight1', 'walk', 'hero'], [1.2, 'knight2', 'walk', 'hero'], [1.3, 'mentoras', 'walk', 'knight1']];
export const northBridge = story('north_bridge', BRIDGE, 'warlordHeroPortrait', 'three', {
    three: knights("Three figures stand across the bridge, black against the fire below. The two on the outside wear plate that burns along its edges. Arc Knights. The king's own, who broke Panzeria's armies in the war.", next('three_n1'),
        { bgm: 'none', ambience: 'none', scene: { hold: 2.2 }, play: [[0.2, 'camera', 'on', 'jaeger'], [0.4, 'knight1', 'glow', '255, 130, 50'], [0.4, 'knight2', 'glow', '255, 130, 50'], [1.2, 'hero', 'mark', '!']] }),
    three_n1: nikolai('"The one in middle." [pause] "Nikolai knows how he stands."', next('steps'), { play: [[0, 'nikoli', 'walk', [2, 0]]] }),
    steps: bridge('', next('steps_j1'), { scene: { hold: 1.8, auto: true }, play: [[0, 'jaeger', 'glow', '175, 120, 255'], [0.4, 'jaeger', 'sfx', 'whispers', 0.4], [0.8, 'jaeger', 'look', 'nikoli'], [1.1, 'nikoli', 'mark', '...']] }),
    steps_j1: taken('"You are out. Good." [pause] "No. Not good. I was to say, not good."', next('steps_m1')),
    steps_m1: mentoras('"Those two at your side killed nine hundred of your men in one morning, Jaeger."', next('steps_j2'), { play: [[0, 'mentoras', 'walk', [1, 1]]] }),
    steps_j2: taken('"I counted them, Commander. Now these stand where I stand, and stop when I stop. I also found it strange. At first."', [
        act('Continue.', [go('told_j1')], [on('jaeger_told')]), act('Continue.', [go('met_j1')], [on('jaeger_met'), off('jaeger_told')]), act('Continue.', [go('tilt')], [off('jaeger_met'), off('jaeger_told')])
    ], { play: [['+0.2', 'jaeger', 'look', 'knight1'], ['+0.8', 'jaeger', 'look', 'hero']] }),
    told_j1: taken('"And you. You told me where he sleeps. I went there, and he was gone." [pause] "I put everything back where it was. I do not know why I tell you this."', next('tilt'), { play: [[0, 'jaeger', 'look', 'hero'], [0.6, 'mentoras', 'mark', '...']] }),
    met_j1: taken('"And you. I was Nikolai for you, one evening." [pause] "I made no jokes. I thought you would notice."', next('tilt'), { play: [[0, 'jaeger', 'look', 'hero'], [0.6, 'nikoli', 'look', 'hero']] }),
    tilt: say(poseImage('arc_knight', 'turn'), BRIDGE)('', next('voice_j1'), { sfx: 'whispers', sfxVolume: 0.5, scene: { hold: 2.4, auto: true }, play: [[0.2, 'jaeger', 'shake', 0.8], [0.8, 'knight1', 'look', 'jaeger'], [0.8, 'knight2', 'look', 'jaeger'], [0.9, 'knight1', 'mark', '...'], [0.9, 'knight2', 'mark', '...']] }),
    voice_j1: taken('"One voice. The towns, with the snow to their knees. My garrison, over our heads. These two." [pause] "In all of them, one voice, and I thought it was mine."', next('voice_j2'), { play: [[0, 'jaeger', 'look', 'hero'], [0, 'knight1', 'look', 'hero'], [0, 'knight2', 'look', 'hero']] }),
    voice_j2: taken('"It says the machine stays asleep. It says you stay here." [pause] "I told it no, once. I do not remember what came after."', next('hand')),
    hand: bridge('His hand is on his sword, and he is looking at it as though it belonged to somebody else.', [
        roll('ATTUNEMENT', 'attunement', 17, '"Talk to him, Nikolai. He can still hear you."', 'hears_n1', 'draw'),
        roll('INTELLIGENCE', 'intelligence', 17, '"You ordered him killed. Then you took him alive. Which of you did that?"', 'doubts', 'draw'),
        act('Draw your weapon.', [go('draw')]), SWITCH
    ], { scene: { hold: 1.2 }, play: [[0.2, 'jaeger', 'look', 'DOWN'], [0.8, 'jaeger', 'shake', 0.6]] }),
    hears_n1: nikolai('"Jaeger. Who push you in river, when we were six?"', next('hears_j1')),
    hears_j1: taken('"...You did." [pause] "You said it was a fish."', next('falters'), { play: [[0, 'jaeger', 'mark', '...']] }),
    doubts: bridge('', next('doubts_j1'), { sfx: 'pageTurn', sfxVolume: 0.7, scene: { hold: 2, auto: true }, play: [[0.5, 'jaeger', 'look', 'hero'], [0.9, 'jaeger', 'shake', 0.9], [1.1, 'jaeger', 'mark', '?']] }),
    doubts_j1: taken('"It wanted it signed. I signed it." [pause] "It did not say who should read it."', next('falters')),
    falters: bridge('', [act('Draw your weapon.', [bridgeFight([{ id: 'weakened', duration: 5 }])])], { effect: 'shake', sfx: 'whispers', sfxVolume: 0.7, scene: { hold: 2.4, auto: true, shows: 'For a moment the point of his sword goes down. Then something lifts it for him' }, play: DRAW }),
    draw: bridge('', [act('Draw your weapon.', [bridgeFight()])], { effect: 'shake', sfx: 'whispers', sfxVolume: 0.7, scene: { hold: 2.4, auto: true }, play: DRAW })
}, {
        mentoras: mentorasHere([-1, 1]), nikoli: nikolaiHere([-1, -1]),
        jaeger: { sprite: 'warlordHeroSprite', at: [6, 0] }, knight1: { sprite: 'arcKnightSprite', at: [7, -1] }, knight2: { sprite: 'arcKnightSprite', at: [7, 1] }
    });

const after = say(JAEGER, BRIDGE), GOOD = { type: 'MODIFY_CORRUPTION', payload: { amount: -5, target: 'active_character' } };
export const northBridgeWon = story('north_bridge_won', BRIDGE, 'warlordHeroPortrait', 'out', {
    out: say(poseImage('arc_knight', 'beaten'), BRIDGE)('', next('eyes'), { bgm: 'none', ambience: 'none', scene: { hold: 2.8, auto: true }, play: [[0, 'jaeger', 'shake', 0.8], [0.8, 'knight1', 'fall'], [0.8, 'knight2', 'fall'], [1, 'knight1', 'sfx', 'bodyDrop', 0.8], [1.1, 'camera', 'jolt']] }),
    eyes: after('', next('eyes_j1'), { scene: { hold: 2.2, auto: true }, play: [[0, 'jaeger', 'glow', '190, 90, 255', 1], [1.2, 'jaeger', 'look', 'hero'], [1.4, 'jaeger', 'mark', '...']] }),
    eyes_j1: jaeger('"It is quiet." [pause] "You do not know what that is. Quiet."', next('face')),
    face: after('Nikolai has walked out between you. Neither of them has said anything yet. You have known Nikolai for a day, and it is the longest he has been quiet.', next('face_n1'), { scene: { hold: 1.8 }, play: [[0, 'nikoli', 'walk', 'jaeger'], [0.8, 'jaeger', 'look', 'nikoli'], [1.6, 'nikoli', 'mark', '...']] }),
    face_n1: nikolai('"You look terrible."', next('face_j1')),
    face_j1: jaeger('"You look fat."', next('laugh'), { play: [[0, 'jaeger', 'look', 'nikoli']] }),
    laugh: say(poseImage('nikoli', 'laugh'), BRIDGE)('', next('laugh_n1'), { scene: { hold: 2.4, auto: true }, play: [[0.2, 'nikoli', 'hop'], [0.6, 'jaeger', 'hop'], [1.4, 'nikoli', 'mark', '...']] }),
    laugh_n1: nikolai('"Why, brother? The order. The towns. The cage. Why?"', next('laugh_j1')),
    laugh_j1: jaeger('"It never told me anything I was not already thinking. Only a little more of it. Every day, a little more." [pause] "You do not hear it come in."', next('heart')),
    heart: after('', next('heart_j1'), { scene: { hold: 2, auto: true }, play: [[0.2, 'jaeger', 'glow', '255, 110, 60', 2], [0.3, 'jaeger', 'sfx', 'heartbeat', 0.8], [1, 'nikoli', 'mark', '!']] }),
    heart_j1: jaeger('"It told me to take the heart out of her. Then it told me to throw it in the fire, and I put it in my coat." [pause] "I think that was me. I would like that to have been me."', next('comm_j1'), { play: [[0, 'jaeger', 'walk', 'nikoli']] }),
    comm_j1: jaeger('"Commander." [pause] "I still do not like you."', next('comm_m1'), { play: [[0, 'mentoras', 'walk', 'nikoli'], [0.2, 'jaeger', 'look', 'mentoras']] }),
    comm_m1: mentoras('"Good. Then it is you."', next('gives_j1'), { play: [[0, 'mentoras', 'look', 'jaeger']] }),
    gives_j1: jaeger('"It is on the stair already. I hear it. When it has me again I will kill you, Nikolai, and I will smile when I do it." [pause] "So finish it, brother. While it is me who asks."', next('grip'), { play: [[0, 'jaeger', 'look', 'nikoli'], ['+0.2', 'jaeger', 'sfx', 'whispers', 0.3]] }),
    grip: after('He turns the greatsword round and holds out the grip. Nikolai looks at it. Then Nikolai looks at you.', [
        act('"No. He lives."', [go('spare_n1')]), act('"Give him what he asks, Nikolai."', [go('mercy')]), act('"He\'s your brother. You choose."', [go('choose')])
    ], { scene: { hold: 2.2 }, play: [[0, 'jaeger', 'look', 'DOWN'], [0.8, 'nikoli', 'look', 'DOWN'], [1.4, 'nikoli', 'look', 'hero'], [1.6, 'nikoli', 'mark', '?']] }),
    // Nikolai's to decide: he cannot
    choose: after('', next('choose_n1'), { scene: { hold: 3.2, auto: true }, play: [[0, 'nikoli', 'look', 'jaeger'], [0.4, 'nikoli', 'sfx', 'unsheathSwordSfx', 0.5], [0.8, 'nikoli', 'shake', 1.4], [2.4, 'nikoli', 'mark', '...']] }),
    choose_n1: nikolai('"Nikolai cannot. Nikolai is sorry, brother. You will have to live."', next('spare_j1')),
    // spared
    spare_n1: nikolai('"You hear? You live. Is decided."', next('spare_j1'), { play: [[0, 'nikoli', 'look', 'jaeger']] }),
    spare_j1: jaeger('"It will come back."', next('spare_n2'), { play: [[0.4, 'jaeger', 'look', 'nikoli']] }),
    spare_n2: nikolai('"Then stand on bridge, and when it comes, tell it no. You are most stubborn man in Panzeria. Nikolai has been second for whole life."', next('stands')),
    stands: after('', [act('Continue.', [GOOD, grant('maulwurf_heart'), grant('jaeger_spared'), grant('jaeger_halls_won'), END])], { scene: { hold: 3.4, auto: true, shows: 'He puts the heart in his brother\'s hands, and goes to stand where the bridge ends' },
        play: [[0.2, 'jaeger', 'sfx', 'heartbeat', 0.6], [0.3, 'nikoli', 'glow', '255, 110, 60', 2.6], [0.8, 'jaeger', 'walk', 'off'], [1.2, 'nikoli', 'look', 'jaeger'], [1.2, 'mentoras', 'look', 'jaeger']] }),
    // what he asked for
    mercy: after('', next('mercy_j1'), { scene: { hold: 2.4, auto: true }, play: [[0, 'nikoli', 'walk', 'jaeger'], [1, 'jaeger', 'look', 'nikoli'], [1.2, 'nikoli', 'mark', '...']] }),
    mercy_j1: jaeger('"Da." [softly] "I remember."', next('mercy_2')),
    mercy_2: after('', next('mercy_n1'), { scene: { hold: 4.6, auto: true }, play: [[0, 'screen', 'dark', 0.8, 1], [1.2, 'nikoli', 'sfx', 'quickStabSfx', 0.5], [1.4, 'jaeger', 'fall'], [3, 'screen', 'light', 1.2], [3.6, 'nikoli', 'look', 'DOWN']] }),
    mercy_n1: nikolai('"Take sword. Nikolai has one already." [pause] "Nikolai has one just the same."',
        [act('Take it.', [{ type: 'GIVE_ITEM', payload: { itemId: 'panzerian_greatsword', qty: 1 } }, grant('maulwurf_heart'), grant('jaeger_dead'), grant('jaeger_halls_won'), go('mercy_m1')])]),
    mercy_m1: mentoras('"He was the only one who ever made me check my maps twice." [pause] "I am sorry, Nikolai."', [act('Cross the bridge.', [END])], { play: [[0, 'mentoras', 'look', 'nikoli']] })
}, {
        mentoras: mentorasHere([-1, 1]), nikoli: nikolaiHere([-1, -1]),
        jaeger: { sprite: 'warlordHeroSprite', at: [4, 0] }, knight1: { sprite: 'arcKnightSprite', at: [5, -1] }, knight2: { sprite: 'arcKnightSprite', at: [5, 1] }
    });

export const ROAD_NORTH_SCENES = [northGate, northBreach, northBeast, northTaken, northLanding, northCage, northCageWon, northCageTame, northBridge, northBridgeWon];
