/* IGNACIO CUERVO OF THE HEADHUNTERS, and the hunt he sets (objects HEADHUNTER_NPC_WAITING / HEADHUNTER_NPC, entity HEADHUNTER_IGNACIO). A bounty hunter in a long crimson coat,
   camped in the Marionette Forest beside a rack of heads; where he is, and the trail from his fire to the cave, is world/headhunter.js.

   WHO HE IS. Charming, unhurried, vain of his work, and quite without pity. The Headhunters take the head of whatever everyone else is afraid of, and when there is nothing worse
   about, each other's (the covenant of the hunt between players: story/covenants.js, engine/multiplayerSocial.js). He is after the Poacher's Nightmare, and he has been finding out
   where it goes by paying poachers to walk ahead of him: nine of them, who were not told what for. Nobody is made to find that out, and he will not say it unless he is asked.

   HOW HE TALKS. Low and warm, as if every sentence were a glass of wine; "amigo", "si"; he never raises his voice and never hurries. Spanish is his first tongue.
   Not recorded yet, and no voice made for him. It is to be an original one (nobody real's): a man in his late forties, English with a warm Castilian Spanish accent; deep, husky, velvety, close
   to the ear, unhurried and amused, rolling the r's he likes; every so often the smile goes out of it and there is something very cold underneath.

   HOW IT GOES (world flag headhunter_met; quest headhunters_trial, handed in to him):
     headhunter          calls .. task_3: he hears you coming; who he is (lore), his rack (rack, [ATN] count), what he is hunting (task). "I'll bring you its head" starts the hunt.
                         waiting: not done yet. return ..: the head goes on the rack; the quest is handed in; the oath is offered.
                         member / after / renounce_ask ..: as Kagerou's and Osric's.
                         bait ..: once a dying poacher has told (headhunter_bait), he can be asked about it, once.
     nightmare_snare     the first sign: a sprung snare with a boot in it
     nightmare_poacher   the second: the last of the nine, still on his feet. He can be saved with a healing tonic (nightmare_poacher_saved); he tells how the beast hunts (nightmare_told)
     nightmare_kill      the third: a bear it has opened and not eaten, and its tracks going round behind yours
     poachers_nightmare  the cave: it is asleep before its nest. Come at quietly, it starts the fight bleeding (easier for who knows how it hunts)
   Reading a sign shows the next part of the trail (flags nightmare_sign_1..3); leaving one unread is always allowed. */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { toStage, next, act, go, grant, on, off, backAway, END } from '../stageKit.js';
import { Covenants, COVENANTS } from '../../covenants.js';
import { HUNT } from '../../../world/headhunter.js';

const TITLE = 'Ignacio Cuervo', IMG = { col: 0, row: 0 };
const COVENANT = COVENANTS.headhunters;
const MET = 'headhunter_met', BAIT = 'headhunter_bait', NAMED = 'headhunter_bait_named', SAVED = 'nightmare_poacher_saved', TOLD = 'nightmare_told', SLAIN = 'nightmare_slain';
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
        meet: stage('"You walk like a cow, amigo. I have been listening to you since the stream. So has everything else in this forest."',
            next('meet_2'), { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'all'], [0.3, 'ignacio', 'look', 'hero'], [0.4, 'hero', 'walk', ['ignacio', -2, 0]]] }),
        meet_2: stage('"Ignacio Cuervo, of the Headhunters. You have not heard of us? Good. Then everyone who could have told you is dead, and I did my work well."', ASK),
        lore: stage('"There are orders in this land for saving people. Very noble. Very poor. We are the other kind. We find the thing that everyone is afraid of, and we take off its head."', next('lore_2')),
        lore_2: stage('"A beast, a knight, a king... to the rope it is all the same. And when there is nothing worse left to hunt?" [pause] "Then, amigo, we hunt each other. One must stay sharp."', ASK),
        rack: stage('"My saints. I say good night to every one of them. That one took a village. That one took two. And this hook, here, in the middle, is empty."',
            [roll('ATN', 'attunement', 12, 'Look closer at the lowest row.', [go('rack_seen')], [go('rack_unseen')]), ...ASK], { play: [[0, 'ignacio', 'look', 'rack'], [0.2, 'camera', 'on', 'rack'], ['+0.3', 'ignacio', 'look', 'hero']] }),
        rack_seen: stage('Under the skulls, where the firelight barely reaches, hang nine little tin badges: the licence a poacher buys from a warden who does not ask. Each has been scratched through, neatly, with a knife.',
            next('rack_seen_2'), { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'rack'], [0.2, 'hero', 'mark', '!']] }),
        rack_seen_2: stage('"You count. Good. Most people only look."', ASK, { play: [[0, 'camera', 'on', 'all'], [0, 'ignacio', 'look', 'hero']] }),
        rack_unseen: stage('"Careful. She still bites."', ASK, { scene: { hold: 0.6 }, play: [[0, 'hero', 'hop'], [0.2, 'hero', 'mark', '...'], [0.3, 'camera', 'on', 'all']] }),
        task: stage('"Listen. Do you hear it? No birds. No crickets. Something lives in these woods that wears the skull of a stag for a face."',
            next('task_2'), { scene: { hold: 1.6 }, play: [[0, 'ignacio', 'look', 'away'], [0.5, 'hero', 'look', 'UP'], [1.1, 'hero', 'look', 'ignacio'], [1.3, 'hero', 'mark', '...']] }),
        task_2: stage('"The Poacher\'s Nightmare. The poachers named it. It was the last thing most of them did. It does not eat what it kills, you know. It only likes to be feared." [pause] "We have this in common."',
            next('task_3'), { play: [[0, 'ignacio', 'look', 'hero']] }),
        task_3: stage('"Its tracks begin just there. Follow them, all the way, however long the way is. Somewhere at the end there is a hole in the ground, and it is asleep in it. Bring me that head, and there is gold for you, and perhaps a place at this fire."',
            [takeHunt, act('"Why not go yourself?"', [flag('asked_why'), go('why')], [once('asked_why')]), notNow]),
        why: stage('"Because I have heads enough, amigo. What I am short of is hands. I want to see what yours do in the dark."', [takeHunt, notNow]),
        sent: stage('"Sí. I had a feeling about you. Three signs it will leave you, maybe four. When you cannot hear your own feet any more, stop admiring the trees."', [leave('Follow the tracks.')]),
        later: stage('"Of course. It has waited for you this long, and it is very patient. So am I. Only one of us will be polite about it."', [leave()]),
        again: stage('"The cow returns. Have you come for the hunt, or for the company?"', [takeHunt, askBait, leave('"Neither."')]),
        waiting: stage('"Still breathing? Then you have not found it. Or it has not finished with you. The tracks, amigo. They do not follow themselves."', [askBait, leave()]),

        // ---- what he used for bait: asked once the last of them has told it ----
        bait: stage('"Ah. One of them still had a tongue. That is careless of me."', next('bait_2'), { tone: 'blood', scene: { hold: 1 }, play: [[0, 'ignacio', 'mark', '...'], [0.3, 'ignacio', 'look', 'away'], ['+0.2', 'ignacio', 'look', 'hero']] }),
        bait_2: stage('"I paid them, and I paid first. Ten silver, to walk where I pointed. I did not say what was at the end of it, no. Bait that knows it is bait walks badly."', [
            roll('STR', 'strength', 15, 'Step in close. "Their families get the rest."', [grant(NAMED), soul(-5), { type: 'MODIFY_CURRENCY', payload: { amount: 90 } }, go('bait_paid')], [grant(NAMED), go('bait_laughs')]),
            act('"You\'re no better than it is."', [grant(NAMED), soul(-2), go('bait_same')]),
            act('"It worked, didn\'t it?"', [grant(NAMED), soul(4), go('bait_worked')])
        ], { tone: 'blood' }),
        bait_paid: stage('"Ten silver each, nine of them. Here. You see? I even remember the sum." [pause] "You have a hard hand, amigo. Do not put it on my coat again."', [leave()],
            { scene: { hold: 1.8 }, play: [[0, 'hero', 'walk', ['ignacio', -2, 0]], [0.3, 'ignacio', 'mark', '!'], [0.9, 'ignacio', 'back', ['ignacio', 1, 0]], [1.5, 'hero', 'sfx', 'pickupSound', 0.6]] }),
        bait_laughs: stage('"Oh, that was good. Once more, and this time mean it." [pause] "No? Then mind the rack on your way out. The loud ones hang lowest."', [leave()],
            { scene: { hold: 1.2 }, play: [[0, 'hero', 'walk', ['ignacio', -2, 0]], [0.7, 'ignacio', 'hop'], [1, 'ignacio', 'hop']] }),
        bait_same: stage('"No. I am much better than it is. It has had these woods for ten years, and I shall have its head by Sunday."', [leave()]),
        bait_worked: stage('"There it is. I have been waiting for that, since you came out of the trees." [pause] "Do not look so pale. It only hurts the first time."', [leave()], { tone: 'blood', play: [[0.2, 'hero', 'glow', '45, 85, 115', 1.6], [0.3, 'hero', 'sfx', 'heartbeat', 0.6]] }),

        // ---- the head ----
        return: stage('"Do not speak. I can smell the moss on you. And under the moss..."', next('return_2'), { scene: { hold: 1.2 }, play: [[0, 'hero', 'walk', ['ignacio', -2, 0]], [0.6, 'ignacio', 'mark', '!'], [0.8, 'ignacio', 'look', 'hero']] }),
        return_2: stage('', [act('Hand it over.', [{ type: 'COMPLETE_QUEST', payload: { questId: HUNT } }, go('return_3')])],
            { scene: { hold: 2.6, auto: true, shows: 'The skull is as wide as the two of you. He takes it in both hands' }, play: [[0.1, 'hero', 'hop'], [0.3, 'hero', 'sfx', 'pickupSound', 0.6], [0.5, 'ignacio', 'glow', '200, 40, 50', 1.6], [1.2, 'ignacio', 'look', 'rack'], [1.9, 'ignacio', 'hop']] }),
        return_3: stage('"Look at you, ugly one. Eleven weeks I have dreamed of this face. There. In the middle, with the fire on you."', next('return_4'), { scene: { hold: 0.8 }, play: [[0, 'camera', 'on', 'rack'], [0, 'ignacio', 'look', 'rack']] }),
        return_4: stage('"It screamed at the end, no? They do. And you?" [pause] "It does not matter. When they ask me, I will say that you did not."', [askBait, act('Continue.', [go('offer')])], { play: [[0, 'camera', 'on', 'all'], [0, 'ignacio', 'look', 'hero']] }),

        // ---- the Headhunters ----
        offer: stage('"I will say this once, because I like you. We do not recruit. We notice. And I have noticed you, all the way there and all the way back."', next('offer_2'), { play: [[0, 'ignacio', 'look', 'hero']] }),
        offer_2: stage('"Our law is short. Take the greatest head in the room. If it sits on the shoulders of another hunter, take it just the same. Swear that, and I will dress you, and arm you, and send you after everything that thinks it is the top of the world."',
            [takeOath, retakeOath, SWITCH, act('"Not yet."', [go('not_yet')])]),
        not_yet: stage('"No? Then sleep on it. Lightly, if you take my advice."', [leave()]),
        joined: stage('"Every terror has a neck. Sí. Welcome, Hound. The greater the head, the higher you will stand with us, so do not waste my time with wolves."', next('joined_2'), { play: [[0, 'ignacio', 'look', 'hero'], [0.2, 'hero', 'glow', '200, 40, 50', 1.6]] }),
        joined_2: stage('"One thing more. There are other hunters under this moon, and there is a purse on every neck of them. Find one, and you need not ask. A hunt is not a duel: nobody has to say yes." [pause] "And now there is a purse on yours."',
            [shop, leave()], { tone: 'blood' }),
        member: stage('"Ah, my Hound. Come, warm your hands, let me see whose blood that is."', [askBait, shop, takeOath, retakeOath, renounce, SWITCH, leave()], { play: [[0, 'ignacio', 'look', 'hero']] }),
        renounce_ask: stage('"You want your neck back?" [pause] "I will not stop you. But what you have hunted for me stays on my rack, and your name comes down off it. If you come back, you come back a Hound."', [
            act('[Renounce] "Keep your rack."', [{ type: 'RENOUNCE_COVENANT', payload: { covenantId: COVENANT.id } }, go('renounced')]),
            act('"No. I\'m still hunting."', [go('member')])
        ]),
        renounced: stage('"Then go with God, amigo. And keep off the paths a while. I have some very ambitious friends."', [leave()], { play: [['+0.2', 'ignacio', 'look', 'away']] }),
        rejoined: stage('"I kept your hook warm. Begin again, Hound. At the bottom, where it is honest."', [shop, leave()]),
        after: stage('"Listen to that. Birds. I had forgotten how loud they are." [pause] "I liked it better before."', [askBait, takeOath, retakeOath, renounce, shop, SWITCH, leave()])
    }
};

/* ---------------------------------------------- THE SIGNS ALONG THE TRAIL ---------------------------------------------- */
const sign = (id, title, sheet, cast, stages, initialStage = 'found') => ({ id, title, imageSheet: sheet, personal: false, tone: 'cold', initialStage, cast, stages });
const see = (title, image) => (text, decisions, extra = {}) => ({ displayText: title, image, text, decisions, ...extra });
const thing = (sheet, size, col = 0) => ({ sheet, col, row: 0, size });

const SNARE = thing('objNightmareSnare', 64), TRACKS = thing('objNightmareTracks', 32), snareStage = see('The Snare', SNARE);
const onFrom = (n, text = 'Follow the tracks.') => act(text, [grant(`nightmare_sign_${n}`), END]);
const SNARE_CHOICES = [
    roll('DEX', 'dexterity', 12, 'Work the trap loose, and keep it.', [flag('snare_tried'), give('bear_trap'), go('taken')], [flag('snare_tried'), { type: 'MODIFY_VITALS', payload: { hp: -12, isPercentageOfMax: true, spares: true } }, go('bitten')], { conditions: [once('snare_tried')] }),
    roll('ATN', 'attunement', 11, 'Read the ground round it.', [flag('snare_read'), go('read')], [flag('snare_read'), go('read_nothing')], { conditions: [once('snare_read')] }),
    onFrom(1), SWITCH, act('Turn back.', [go('back')])
];
export const nightmareSnare = sign('nightmare_snare', 'The Snare', 'objNightmareSnare', { snare: { met: true } }, {
    found: snareStage('A snare, sprung and torn out of the ground with its stake still on the chain. There is a boot in it. Nobody came back for the boot.', SNARE_CHOICES, { scene: { hold: 1 }, play: [[0, 'hero', 'look', 'snare'], [0.4, 'hero', 'mark', '!']] }),
    taken: snareStage('The jaws come open with a groan. The trap is sound: whoever set it knew his business, and it made no difference.', SNARE_CHOICES, { scene: { hold: 1 }, play: [[0, 'hero', 'walk', 'snare'], [0.6, 'hero', 'hop'], [0.7, 'hero', 'sfx', 'pickupSound', 0.6]] }),
    bitten: snareStage('There was still a little spring left in it.', SNARE_CHOICES, { scene: { hold: 1 }, tone: 'blood', play: [[0, 'hero', 'walk', 'snare'], [0.5, 'camera', 'jolt'], [0.5, 'hero', 'shake', 0.6], [0.5, 'hero', 'sfx', 'twigSnap', 1]] }),
    read: snareStage('One man went to his knees here. Something stood over him until the mud had set around its feet. Then it walked on, slowly, and he was not with it.', SNARE_CHOICES, { image: TRACKS, scene: { hold: 0.8 }, play: [[0, 'hero', 'look', 'DOWN'], [0.5, 'hero', 'mark', '...']] }),
    read_nothing: snareStage('Leaves, mud, and the same broad prints going on into the trees.', SNARE_CHOICES, { image: TRACKS, scene: { hold: 0.6 }, play: [[0, 'hero', 'look', 'DOWN'], [0.5, 'hero', 'mark', '?']] }),
    back: backAway(SNARE, 'The Snare')
});

const MAN = { sheet: 'poses_headhunter', col: 6, row: 0 }, poacherStage = see('The Last Poacher', MAN);
const TONIC = 'healing_tonic';
export const nightmarePoacher = sign('nightmare_poacher', 'The Last Poacher', 'poses_headhunter', { man: { met: true } }, {
    found: poacherStage('"Don\'t. Don\'t shout. It likes it when you shout."', next('tells'), { scene: { hold: 1.6 }, play: [[0, 'man', 'look', 'hero'], [0.2, 'man', 'shake', 0.6], [0.4, 'hero', 'mark', '!'], [0.6, 'hero', 'walk', ['man', -2, 0]], [1.2, 'man', 'shake', 0.5]] }),
    tells: poacherStage('"Man in a red coat. Ten silver, he gave us, in the hand, to go and lay snares by the old cave. Nine of us. He never said." [pause] "He knew. He was counting us out on his fingers."',
        next('hurt'), { scene: { hold: 0.4 }, play: [[0, 'man', 'look', 'hero'], ['+0.1', 'man', 'shake', 0.5]] }),
    hurt: poacherStage('He has both arms wrapped round his middle, and it is not enough.', [
        act('[Healing Tonic] Make him drink it.', [{ type: 'REMOVE_ITEM', payload: { itemId: TONIC, qty: 1 } }, grant(BAIT), grant(SAVED), grant(TOLD), soul(-8), go('drinks')], [{ type: 'has_item', itemId: TONIC, qty: 1 }]),
        roll('INT', 'intelligence', 12, '"How does it hunt?"', [grant(BAIT), grant(TOLD), go('hunts')], [grant(BAIT), go('wanders')]),
        act('Stay with him.', [grant(BAIT), soul(-3), go('stays')]), SWITCH, act('Turn back.', [go('back')])
    ], { scene: { hold: 0.5 }, play: [[0, 'man', 'look', 'DOWN'], [0.2, 'man', 'shake', 0.8]] }),
    hunts: poacherStage('"It don\'t see you. Not if you\'re still. It hears your heart going. Breathe slow, and it\'ll walk right by." [pause] "I couldn\'t breathe slow."', next('falls'), { play: [[0, 'man', 'look', 'hero']] }),
    wanders: poacherStage('"My brother\'s got the other lamp. He\'ll be along. He\'ll be along in a minute."', next('falls'), { play: [[0, 'man', 'look', 'away']] }),
    stays: poacherStage('"Ten silver." [pause] "I never even spent it. Here, you have it."', [act('Continue.', [{ type: 'MODIFY_CURRENCY', payload: { amount: 10 } }, go('falls')])], { play: [[0, 'hero', 'walk', 'man'], [0, 'man', 'look', 'hero']] }),
    falls: poacherStage('', [onFrom(2)], { scene: { hold: 3, auto: true, shows: 'He lets go of his middle, and falls' }, play: [[0, 'man', 'look', 'DOWN'], [0.5, 'man', 'fall'], [2.4, 'hero', 'mark', '...']] }),
    drinks: poacherStage('"Oh, that\'s... oh. I can feel my feet." [pause] "It hears hearts. It don\'t see you, it hears your heart going. Breathe slow. I\'m going home, and I\'m going to be a baker."',
        next('goes'), { scene: { hold: 1.2 }, play: [[0, 'hero', 'walk', 'man'], [0.4, 'man', 'glow', '120, 220, 140', 1.6], [0.9, 'man', 'hop'], [1, 'man', 'look', 'hero']] }),
    goes: poacherStage('', [onFrom(2)], { scene: { hold: 2.6, auto: true, shows: 'He goes back the way he came, as fast as he is able' }, play: [[0, 'man', 'mark', 'heart'], [0.5, 'man', 'run', 'off']] }),
    back: backAway(MAN, 'The Last Poacher')
});

const BEAR = { sheet: 'bearPortrait', col: 0, row: 0 }, killStage = see('The Kill', BEAR);
const KILL_CHOICES = [
    roll('ATN', 'attunement', 13, 'Hold still, and breathe slowly.', [go('passes')], [go('flushed')]),
    roll('DEX', 'dexterity', 11, 'Take what hide is left, quickly.', [flag('hide_taken'), give('leather', 4), go('hide')], [flag('hide_taken'), go('flushed')], { conditions: [once('hide_taken')] }),
    act('Go on after it.', [go('flushed')]), SWITCH, act('Turn back.', [go('back')])
];
export const nightmareKill = sign('nightmare_kill', 'The Kill', 'bearPortrait', {
    bear: { met: true, dead: true }, beast: { sprite: 'poachersNightmareSprite', at: [7, 2], out: true, frame: { w: 96, h: 96, feetPad: 11 } }, stag: { sprite: 'grimStagSprite', at: [7, -2], out: true, frame: { w: 64, h: 64, feetPad: 1 } }
}, {
    found: killStage('A bear, and a big one, opened from the throat down. Nothing has been eaten. The tracks go once round it, and then they go round behind you.', KILL_CHOICES,
        { scene: { hold: 1.4 }, play: [[0, 'hero', 'look', 'bear'], [0.7, 'hero', 'look', 'away'], [0.8, 'hero', 'mark', '!'], [1, 'hero', 'sfx', 'heartbeat', 0.6]] }),
    hide: killStage('You are quick about it. The blood is still warm.', KILL_CHOICES, { scene: { hold: 1 }, play: [[0, 'hero', 'walk', 'bear'], [0.6, 'hero', 'hop'], [0.7, 'hero', 'sfx', 'pickupSound', 0.6]] }),
    passes: { ...killStage('', [onFrom(3)], { tone: 'blood', scene: { hold: 6, auto: true, shows: 'It comes out of the trees on long arms, stops, and turns the skull from side to side. It goes by within reach of you, and away towards its cave' },
        play: [[0, 'screen', 'dark', 1, 0.4], [0.2, 'hero', 'sfx', 'heartbeat', 0.9], [0.8, 'beast', 'show', [5, 2]], [1, 'beast', 'look', 'hero'], [1.8, 'beast', 'walk', [2, 2]], [3, 'beast', 'mark', '?'], [3.9, 'beast', 'look', 'away'], [4.2, 'beast', 'walk', 'off'], [5.2, 'hero', 'mark', '...'], [5.3, 'screen', 'light', 1]] }), image: { sheet: 'poachersNightmarePortrait', col: 0, row: 0, size: 192 } },
    flushed: { ...killStage('', [act('Draw your weapon!', [grant('nightmare_sign_3'), { type: 'START_BATTLE', payload: { enemies: [{ id: 'GRIM_STAG' }], bgm: 'plainsBattleBgm' } }])], { tone: 'blood', bgm: 'plainsBattleBgm',
        scene: { hold: 4, auto: true, shows: 'Something screams in the trees, and a stag comes out of them mad with fear, straight at you' },
        play: [[0, 'beast', 'sfx', 'poachersNightmareCry', 0.7], [0.1, 'camera', 'jolt'], [0.4, 'hero', 'mark', '!'], [0.9, 'stag', 'come', [7, -2], [3, -1]], [1.8, 'stag', 'sfx', 'grimStagCry', 1], [2.4, 'stag', 'shake', 0.6], [3, 'stag', 'run', 'hero']] }), image: { sheet: 'grimStagPortrait', col: 0, row: 0 } },
    back: backAway(BEAR, 'The Kill')
});

/* ---------------------------------------------- THE OVERGROWN CAVE ---------------------------------------------- */
const LAIR = 'The Overgrown Cave', FACE = { sheet: 'poachersNightmarePortrait', col: 0, row: 0, size: 192 }, lair = see(LAIR, FACE);
const beastCast = { find: ['POACHERS_NIGHTMARE_NPC'], sprite: 'poachersNightmareSprite', frame: { w: 96, h: 96, feetPad: 11 }, at: [3, 0], lies: 'POACHERS_NIGHTMARE_DEAD' };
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
