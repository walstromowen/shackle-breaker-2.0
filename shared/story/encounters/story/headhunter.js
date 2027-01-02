/* IGNACIO CUERVO OF THE HEADHUNTERS, and the hunt he sets (objects HEADHUNTER_NPC_WAITING / HEADHUNTER_NPC, entity HEADHUNTER_IGNACIO). He is walked up to and
   spoken to, met or not: coming near him starts nothing, and whoever talks to him stands beside him already. A bounty hunter in a long crimson coat,
   camped in the Marionette Forest beside a rack of heads; where he is, and the trail from his fire to the cave, is world/headhunter.js.

   WHO HE IS. Charming, unhurried, vain of his work, and quite without pity. The Headhunters take the head of whatever everyone else is afraid of, and when there is nothing worse
   about, each other's (the covenant of the hunt between players: story/covenants.js, engine/multiplayerSocial.js). He is after the Poacher's Nightmare, and he has been finding out
   where it goes by paying poachers to walk ahead of him: nine of them, who were not told what for. Nobody is made to find that out, and he will not say it unless he is asked.

   HOW HE TALKS. Low and warm, as if every sentence were a glass of wine; he never raises his voice and never hurries. Plain English: not a word of Spanish in it.
   Not recorded yet, and no voice made for him. It is to be an original one (nobody real's): a man in his late forties, English with a warm Castilian Spanish accent; deep, husky, velvety, close
   to the ear, unhurried and amused, rolling the r's he likes; every so often the smile goes out of it and there is something very cold underneath.

   HOW IT GOES (world flag headhunter_met; quest headhunters_trial, handed in to him):
     headhunter          calls .. task_3: he heard you coming; who he is (lore), his rack (rack, [ATN] count), what he is hunting (task). "I'll bring you its head" starts the hunt.
                         waiting: not done yet. return ..: the head goes on the rack; the quest is handed in; the oath is offered.
                         member / after / renounce_ask ..: as Kagerou's and Osric's.
                         bait ..: whoever has read the badges on his rack (rack_seen: headhunter_bait) can ask him about them later, once.
     nightmare_kill      most of the way along its tracks: a bear it has killed and not eaten. Who keeps still sees it go by between the trees, towards its cave, and has learned how it
                         hunts (nightmare_told)
     poachers_nightmare  the cave: it is asleep before its nest. Come at quietly, it starts the fight bleeding (easier for who knows how it hunts)
   Having been at the kill shows the rest of the trail (flag nightmare_sign_3: there were two more signs before it once); turning back from it is always allowed. */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { toStage, next, act, go, grant, on, off, backAway, END } from '../stageKit.js';
import { Covenants, COVENANTS } from '../../covenants.js';
import { HUNT, tracksLead } from '../../../world/headhunter.js';

const TITLE = 'Ignacio Cuervo', IMG = { col: 0, row: 0 };
const COVENANT = COVENANTS.headhunters;
const MET = 'headhunter_met', BAIT = 'headhunter_bait', NAMED = 'headhunter_bait_named', TOLD = 'nightmare_told', SLAIN = 'nightmare_slain';
const one = (results) => [{ weight: 100, results }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
const roll = (tag, attribute, threshold, text, won, lost, more = {}) => ({ text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold, successOutcomes: one(won), failureOutcomes: one(lost), ...more });
const flag = (flagId) => ({ type: 'SET_CONTEXT_FLAG', payload: { flagId } });
const once = (flagId) => ({ type: 'context_flag_not_set', flagId });
const give = (id, qty = 1) => ({ type: 'GIVE_ITEM', payload: { items: [{ id, qty }] } });
const soul = (amount) => ({ type: 'MODIFY_CORRUPTION', payload: { amount, target: 'active_character' } });
const leave = (text = 'Leave.') => act(text, [END]);
const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };

const active = () => !!gameState.quests?.active?.[HUNT];
const done = () => Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(HUNT);
/** The stage he opens with, from the world's flag and this player's quest. */
function opening() {
    if (active()) return QuestModel.checkCompletion(gameState, HUNT) ? 'return' : 'waiting';
    if (done()) return Covenants.isMember(COVENANT.id, (gameState.party?.members || [])[0]) ? 'member' : 'after';
    return ActSystem.hasMilestone(MET) ? 'again' : 'calls';
}

const takeHunt = act('"I\'ll bring you its head."', [grant(MET), { type: 'START_QUEST', payload: { questId: HUNT } }, go('sent')]);
const notNow = act('"Not now."', [grant(MET), go('later')]);
const askBait = act('"You sent those poachers in there."', [go('bait')], [on(BAIT), off(NAMED)]);

/* the oath, for the character the conversation is about, as with every covenant (kagerou.js) */
const oath = (words, when, to) => act(`[${words}] "${COVENANT.creed}"`, [{ type: 'JOIN_COVENANT', payload: { covenantId: COVENANT.id } }, go(to)], [{ type: 'not_in_covenant', covenant: COVENANT.id }, { type: when, covenant: COVENANT.id }]);
const takeOath = oath('Take the oath', 'covenant_never_sworn', 'joined'), retakeOath = oath('Swear again', 'covenant_sworn_before', 'rejoined');
const renounce = { text: '[Renounce your oath]', conditions: [{ type: 'in_covenant', covenant: COVENANT.id }], outcomes: toStage('renounce_ask') };
const shop = {
    text: '"What are you selling?"', conditions: [{ type: 'in_covenant', covenant: COVENANT.id }], type: 'open_shop', shopId: 'headhunters_shop', shopName: TITLE, covenant: COVENANT.id,
    get wares() { return Covenants.waresFor(COVENANT.id, ActSystem.getAct(), (gameState.party?.members || [])[0]); }
};

/* what can be asked him before the hunt is taken, in any order */
const ASK = [
    act('"Headhunters?"', [flag('asked_who'), go('lore')], [once('asked_who')]),
    act('"What is all that on the rack?"', [flag('asked_rack'), go('rack')], [once('asked_rack')]),
    act('"What are you hunting?"', [go('task')]), SWITCH
];

export const headhunter = {
    id: 'headhunter', title: TITLE, imageSheet: 'headhunterPortrait', personal: false, tone: 'cold', initialStage: opening,
    cast: { ignacio: { met: true }, rack: { find: ['TROPHY_RACK'] } },
    stages: {
        // ---- the first meeting ----
        calls: stage('Skulls hang from a rack beside a small fire: a bear, a wolf, something with too many teeth. The man in the crimson coat does not look round at you.',
            next('meet'), { scene: { hold: 1.6 }, play: [[0, 'ignacio', 'look', 'rack'], [0.3, 'camera', 'on', 'rack'], [0.9, 'hero', 'mark', '?']] }),
        meet: stage('"You walk like a cow, my friend. I have been listening to you since the stream. So has everything else in this forest."',
            next('meet_2'), { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'all'], [0.3, 'ignacio', 'look', 'hero']] }),
        meet_2: stage('"Ignacio Cuervo, of the Headhunters. You have not heard of us? Good. Then everyone who could have told you is dead, and I did my work well."', ASK),
        lore: stage('"There are orders in this land for saving people. Very noble. Very poor. We are the other kind. We find the thing that everyone is afraid of, and we take off its head."', next('lore_2')),
        lore_2: stage('"A beast, a knight, a king... to the rope it is all the same. And when there is nothing worse left to hunt?" [pause] "Then we hunt each other. One must stay sharp."', ASK),
        rack: stage('"My best work. I say good night to every one of them. That one took a village. That one took two. And this hook, here, in the middle, is empty."',
            [roll('ATN', 'attunement', 12, 'Look closer at the lowest row.', [go('rack_seen')], [go('rack_unseen')]), ...ASK], { play: [[0, 'ignacio', 'look', 'rack'], [0.2, 'camera', 'on', 'rack'], ['+0.3', 'ignacio', 'look', 'hero']] }),
        rack_seen: stage('Under the skulls, where the firelight barely reaches, hang nine little tin badges: the licence a poacher buys from a warden who does not ask. Each has been scratched through, neatly, with a knife.',
            [act('Continue.', [grant(BAIT), go('rack_seen_2')])], { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'rack'], [0.2, 'hero', 'mark', '!']] }),
        rack_seen_2: stage('"You count. Good. Most people only look."', ASK, { play: [[0, 'camera', 'on', 'all'], [0, 'ignacio', 'look', 'hero']] }),
        rack_unseen: stage('"Careful. She still bites."', ASK, { scene: { hold: 0.6 }, play: [[0, 'hero', 'hop'], [0.2, 'hero', 'mark', '...'], [0.3, 'camera', 'on', 'all']] }),
        task: stage('"Listen. Do you hear it? No birds. No crickets. Something lives in these woods that wears the skull of a stag for a face."',
            next('task_2'), { scene: { hold: 1.6 }, play: [[0, 'ignacio', 'look', 'away'], [0.5, 'hero', 'look', 'UP'], [1.1, 'hero', 'look', 'ignacio'], [1.3, 'hero', 'mark', '...']] }),
        task_2: stage('"The Poacher\'s Nightmare. The poachers named it. It was the last thing most of them did. It does not eat what it kills, you know. It only likes to be feared." [pause] "We have this in common."',
            next('task_3'), { play: [[0, 'ignacio', 'look', 'hero']] }),
        task_3: stage('"Its tracks begin just there. Follow them, all the way, however long the way is. Somewhere at the end there is a hole in the ground, and it is asleep in it. Bring me that head, and there is gold for you, and perhaps a place at this fire."',
            [takeHunt, act('"Why not go yourself?"', [flag('asked_why'), go('why')], [once('asked_why')]), notNow]),
        why: stage('"Because I have heads enough. What I am short of is hands. I want to see what yours can do."', [takeHunt, notNow]),
        sent: stage('"Good. I had a feeling about you. It walks a long way round, and it does not hurry. When you cannot hear your own feet any more, stop admiring the trees."', [leave('Follow the tracks.')]),
        later: stage('"Of course. It has waited for you this long, and it is very patient. So am I. Only one of us will be polite about it."', [leave()]),
        again: stage('"The cow returns. Have you come for the hunt, or for the company?"', [takeHunt, askBait, leave('"Neither."')]),
        waiting: stage('"Still breathing? Then you have not found it. Or it has not finished with you. The tracks, my friend. They do not follow themselves."', [askBait, leave()]),

        // ---- what he used for bait: asked by whoever has read the nine badges on his rack ----
        bait: stage('"Ah. You can count, and you can add. That is careless of me."', next('bait_2'), { tone: 'blood', scene: { hold: 1 }, play: [[0, 'ignacio', 'mark', '...'], [0.3, 'ignacio', 'look', 'away'], ['+0.2', 'ignacio', 'look', 'hero']] }),
        bait_2: stage('"I paid them, and I paid first. Ten silver, to walk where I pointed. I did not say what was at the end of it, no. Bait that knows it is bait walks badly."', [
            roll('STR', 'strength', 15, 'Step in close. "Their families get the rest."', [grant(NAMED), soul(-5), { type: 'MODIFY_CURRENCY', payload: { amount: 90 } }, go('bait_paid')], [grant(NAMED), go('bait_laughs')]),
            act('"You\'re no better than it is."', [grant(NAMED), soul(-2), go('bait_same')]),
            act('"It worked, didn\'t it?"', [grant(NAMED), soul(4), go('bait_worked')])
        ], { tone: 'blood' }),
        bait_paid: stage('"Ten silver each, nine of them. Here. You see? I even remember the sum." [pause] "You have a hard hand. Do not put it on my coat again."', [leave()],
            { scene: { hold: 1.8 }, play: [[0.3, 'ignacio', 'mark', '!'], [0.9, 'ignacio', 'back', ['ignacio', 1, 0]], [1.5, 'hero', 'sfx', 'pickupSound', 0.6]] }),
        bait_laughs: stage('"Oh, that was good. Once more, and this time mean it." [pause] "No? Then mind the rack on your way out. The loud ones hang lowest."', [leave()],
            { scene: { hold: 1.2 }, play: [[0.7, 'ignacio', 'hop'], [1, 'ignacio', 'hop']] }),
        bait_same: stage('"No. I am much better than it is. It has had these woods for ten years, and I shall have its head by Sunday."', [leave()]),
        bait_worked: stage('"There it is. I have been waiting for that, since you came out of the trees." [pause] "Do not look so pale. It only hurts the first time."', [leave()], { tone: 'blood', play: [[0.2, 'hero', 'glow', '45, 85, 115', 1.6], [0.3, 'hero', 'sfx', 'heartbeat', 0.6]] }),

        // ---- the head ----
        return: stage('"Do not speak. I can smell the moss on you. And under the moss..."', next('return_2'), { scene: { hold: 1.2 }, play: [[0, 'ignacio', 'look', 'hero'], [0.6, 'ignacio', 'mark', '!']] }),
        return_2: stage('', [act('Hand it over.', [{ type: 'COMPLETE_QUEST', payload: { questId: HUNT } }, go('return_3')])],
            { scene: { hold: 2.6, auto: true, shows: 'The skull is as wide as the two of you. He takes it in both hands' }, play: [[0.1, 'hero', 'hop'], [0.3, 'hero', 'sfx', 'pickupSound', 0.6], [0.5, 'ignacio', 'glow', '200, 40, 50', 1.6], [1.2, 'ignacio', 'look', 'rack'], [1.9, 'ignacio', 'hop']] }),
        return_3: stage('"Look at you, ugly one. Eleven weeks I have dreamed of this face. There. In the middle, with the fire on you."', next('return_4'), { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'rack'], [0, 'ignacio', 'look', 'rack']] }),
        return_4: stage('"It screamed at the end, no? They do. And you?" [pause] "It does not matter. When they ask me, I will say that you did not."', [askBait, act('Continue.', [go('offer')])], { play: [[0, 'camera', 'on', 'all'], [0, 'ignacio', 'look', 'hero']] }),

        // ---- the Headhunters ----
        offer: stage('"I will say this once, because I like you. We do not recruit. We notice. And I have noticed you, all the way there and all the way back."', next('offer_2'), { play: [[0, 'ignacio', 'look', 'hero']] }),
        offer_2: stage('"Our law is short. Take the greatest head in the room. If it sits on the shoulders of another hunter, take it just the same. Swear that, and I will dress you, and arm you, and send you after everything that thinks it is the top of the world."',
            [takeOath, retakeOath, SWITCH, act('"Not yet."', [go('not_yet')])]),
        not_yet: stage('"No? Then sleep on it. Lightly, if you take my advice."', [leave()]),
        joined: stage('"Every terror has a neck. Good. Welcome, Hound. The greater the head, the higher you will stand with us, so do not waste my time with wolves."', next('joined_2'), { play: [[0, 'ignacio', 'look', 'hero'], [0.2, 'hero', 'glow', '200, 40, 50', 1.6]] }),
        joined_2: stage('"One thing more. There are other hunters under this moon, and there is a purse on every neck of them. Find one, and you need not ask. A hunt is not a duel: nobody has to say yes." [pause] "And now there is a purse on yours."',
            [shop, leave()], { tone: 'blood' }),
        member: stage('"Ah, my Hound. Come, warm your hands, let me see whose blood that is."', [askBait, shop, takeOath, retakeOath, renounce, SWITCH, leave()], { play: [[0, 'ignacio', 'look', 'hero']] }),
        renounce_ask: stage('"You want your neck back?" [pause] "I will not stop you. But what you have hunted for me stays on my rack, and your name comes down off it. If you come back, you come back a Hound."', [
            act('[Renounce] "Keep your rack."', [{ type: 'RENOUNCE_COVENANT', payload: { covenantId: COVENANT.id } }, go('renounced')]),
            act('"No. I\'m still hunting."', [go('member')])
        ]),
        renounced: stage('"Then go. And keep off the paths a while. I have some very ambitious friends."', [leave()], { play: [['+0.2', 'ignacio', 'look', 'away']] }),
        rejoined: stage('"I kept your hook warm. Begin again, Hound. At the bottom, where it is honest."', [shop, leave()]),
        after: stage('"Listen to that. Birds. I had forgotten how loud they are." [pause] "I liked it better before."', [askBait, takeOath, retakeOath, renounce, shop, SWITCH, leave()])
    }
};

/* ---------------------------------------------- THE KILL ON THE TRAIL ---------------------------------------------- */
const sign = (id, title, sheet, cast, stages, initialStage = 'found') => ({ id, title, imageSheet: sheet, personal: false, tone: 'cold', initialStage, cast, stages });
const see = (title, image) => (text, decisions, extra = {}) => ({ displayText: title, image, text, decisions, ...extra });

const BEAST_FRAME = { w: 160, h: 160, feetPad: 8 };   // (as in mapObjectDefinitions.js)
const BEAR = { sheet: 'bearPortrait', col: 0, row: 0 }, killStage = see('The Kill', BEAR);
const KILL_CHOICES = [
    roll('ATN', 'attunement', 13, 'Hold still, and breathe slowly.', [grant(TOLD), go('passes')], [go('flushed')]),
    roll('DEX', 'dexterity', 11, 'Take the hide, quickly.', [flag('hide_taken'), give('leather', 4), go('hide')], [flag('hide_taken'), go('flushed')], { conditions: [once('hide_taken')] }),
    act('Go on after it.', [go('flushed')]), SWITCH, act('Turn back.', [go('back')])
];
/* the beast goes by a way off, and along its own tracks towards the cave (tracksLead), so that whoever watches it knows which way to go on */
const PASSING = { beside: [7, 3], near: [6, 0], on: [11, 0] };
export const nightmareKill = { ...sign('nightmare_kill', 'The Kill', 'bearPortrait', null, {
    found: killStage('A big bear lies dead across the tracks, severely slashed. Nothing of it has been eaten. The wood has gone quiet, and something heavy is walking in it.', KILL_CHOICES,
        { scene: { hold: 1.4 }, play: [[0, 'hero', 'look', 'bear'], [0.7, 'hero', 'look', 'away'], [0.8, 'hero', 'mark', '!'], [1, 'hero', 'sfx', 'heartbeat', 0.6]] }),
    hide: killStage('You are quick about it. It is still warm.', KILL_CHOICES, { scene: { hold: 1 }, play: [[0, 'hero', 'walk', 'bear'], [0.6, 'hero', 'hop'], [0.7, 'hero', 'sfx', 'pickupSound', 0.6]] }),
    passes: { ...killStage('', [act('Go the way it went.', [grant('nightmare_sign_3'), END])], { tone: 'blood', scene: { hold: 10, auto: true, shows: 'Some way off it comes out from between the trees, stops, and turns the skull from side to side. Then it walks on, away through the forest, towards its cave' },
        play: [[0, 'screen', 'dark', 1, 0.15], [0.1, 'hero', 'look', 'near'], [0.2, 'hero', 'sfx', 'heartbeat', 0.9], [0.5, 'camera', 'on', 'near'], [1.3, 'beast', 'show', 'beside'], [1.6, 'beast', 'walk', 'near'], [3.7, 'beast', 'look', 'hero'], [3.9, 'beast', 'mark', '?'], [4.1, 'hero', 'sfx', 'heartbeat', 0.9], [5.2, 'camera', 'on', 'beast'], [5.3, 'beast', 'walk', 'on'],
            [7.9, 'beast', 'gone'], [8.3, 'camera', 'on', 'all'], [8.6, 'screen', 'light', 1], [9, 'hero', 'mark', '...']] }), image: { sheet: 'poachersNightmarePortrait', col: 0, row: 0, size: 192 } },
    flushed: { ...killStage('', [act('Draw your weapon!', [grant('nightmare_sign_3'), { type: 'START_BATTLE', payload: { enemies: [{ id: 'GRIM_STAG' }], bgm: 'plainsBattleBgm' } }])], { tone: 'blood', bgm: 'plainsBattleBgm',
        scene: { hold: 4, auto: true, shows: 'Something screams in the trees, and a stag comes out of them mad with fear, straight at you' },
        play: [[0, 'beast', 'sfx', 'poachersNightmareCry', 0.7], [0.1, 'camera', 'jolt'], [0.4, 'hero', 'mark', '!'], [0.9, 'stag', 'come', [7, -2], [3, -1]], [1.8, 'stag', 'sfx', 'grimStagCry', 1], [2.4, 'stag', 'shake', 0.6], [3, 'stag', 'run', 'hero']] }), image: { sheet: 'grimStagPortrait', col: 0, row: 0 } },
    back: backAway(BEAR, 'The Kill')
}), get cast() {
    const way = tracksLead() || PASSING, place = (at) => ({ here: true, at });
    return { bear: { met: true, dead: true }, beast: { sprite: 'poachersNightmareSprite', at: way.beside, out: true, frame: BEAST_FRAME }, stag: { sprite: 'grimStagSprite', at: [7, -2], out: true, frame: { w: 64, h: 64, feetPad: 1 } },
        beside: place(way.beside), near: place(way.near), on: place(way.on) };
} };

/* ---------------------------------------------- THE OVERGROWN CAVE ---------------------------------------------- */
const LAIR = 'The Overgrown Cave', FACE = { sheet: 'poachersNightmarePortrait', col: 0, row: 0, size: 192 }, lair = see(LAIR, FACE);
const beastCast = { find: ['POACHERS_NIGHTMARE_NPC'], sprite: 'poachersNightmareSprite', frame: BEAST_FRAME, at: [3, 0], lies: 'POACHERS_NIGHTMARE_DEAD' };
const fight = (statuses) => ({ type: 'START_BATTLE', payload: { enemies: [statuses ? { id: 'POACHERS_NIGHTMARE', startingStatuses: statuses } : { id: 'POACHERS_NIGHTMARE' }], bgm: 'poachersNightmareBgm', noEscape: true, afterVictory: { encounterId: 'poachers_nightmare_won' } } });
export const poachersNightmareLair = sign('poachers_nightmare', LAIR, 'poachersNightmarePortrait', { beast: beastCast, nest: { find: ['NIGHTMARE_NEST'] } }, {
    found: lair('It sleeps on its feet before a nest of antlers and small bones. The long arms hang to the ground. Under the skull, something breathes in when you do.', [
        roll('DEX', 'dexterity', 17, 'Get close before it wakes.', [go('strike')], [go('wakes')], { conditions: [off(TOLD)] }),
        roll('DEX', 'dexterity', 13, 'Breathe slowly, and get close.', [go('strike')], [go('wakes')], { conditions: [on(TOLD)] }),
        act('Draw your weapon.', [go('wakes')]), SWITCH, act('Back away.', [go('back')])
    ], { scene: { hold: 2 }, ambience: 'none', play: [[0, 'camera', 'on', 'beast'], [0.4, 'hero', 'sfx', 'heartbeat', 0.8], [1.6, 'camera', 'on', 'all'], [1.7, 'hero', 'mark', '...']] }),
    strike: lair('', [act('Now!', [fight([{ id: 'bleed', duration: 4 }])])], { bgm: 'poachersNightmareBgm', tone: 'blood', scene: { hold: 3.2, auto: true, shows: 'You are under the arms of it before it knows, and the first blow goes in' },
        play: [[0, 'hero', 'walk', 'beast'], [1.4, 'hero', 'hop'], [1.5, 'hero', 'sfx', 'quickStabSfx', 0.9], [1.6, 'beast', 'shake', 1], [1.7, 'camera', 'jolt'], [1.8, 'beast', 'sfx', 'poachersNightmareCry', 1], [2.2, 'beast', 'look', 'hero'], [2.3, 'beast', 'mark', 'anger']] }),
    wakes: lair('', [act('Draw your weapon!', [fight()])], { bgm: 'poachersNightmareBgm', tone: 'blood', scene: { hold: 3, auto: true, shows: 'The breathing stops. The skull comes up, and round' },
        play: [[0, 'hero', 'sfx', 'twigSnap', 0.8], [0.6, 'beast', 'mark', '!'], [1, 'beast', 'look', 'hero'], [1.3, 'beast', 'sfx', 'poachersNightmareCry', 1], [1.3, 'camera', 'jolt'], [1.4, 'beast', 'shake', 0.9], [2.2, 'beast', 'run', 'hero']] }),
    back: backAway(FACE, LAIR)
});
export const poachersNightmareWon = sign('poachers_nightmare_won', LAIR, 'poachersNightmarePortrait', { beast: { ...beastCast, dead: true } }, {
    still: lair('', [act('Leave it there.', [grant(SLAIN), { type: 'REMOVE_STORY_NPC', payload: { objectId: 'POACHERS_NIGHTMARE_NPC' } }, END])],
        { scene: { hold: 2.6, auto: true, shows: 'Somewhere above the roots, for the first time since you came into the forest, a bird sings' }, play: [[0, 'hero', 'look', 'beast'], [0.8, 'hero', 'walk', 'beast'], [1.8, 'hero', 'mark', '...']] })
}, 'still');
