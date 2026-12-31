// "Someone Weeping" (quest weeping_woman, given with the first of the story): the madwoman near where a new game begins (WorldManager.noticeWeepingWoman; map objects
// WEEPING_WOMAN_NPC, WEEPING_WOMAN_DEAD). She kneels over a bundle and weeps, and everything about it, the quest in the journal too, says that she needs help. There is
// no child: she is a trap, and whoever holds out their arms for the bundle has her knife in them.
//   [INT] looking first      the tracks: many come to her, none leave. Then it is the player who strikes first
//   [ATN] listening          the voice in her shackles, and for one breath the woman under it. Then she fights her own arm as well
//   [INT] asking his name    there is none
// A roll that fails says nothing of the kind: only that she is alone and weeping. Each can be tried once; nobody has to go near her, and she stays until somebody has.
// Whoever runs from the fight finds her on her knees again, weeping. Beaten (weeping_woman_won), the blanket is open, and that ends the quest.
import { act, backAway, end, go, grant, next, off, on, toStage, END } from './stageKit.js';

const TITLE = 'Someone Weeping', SHEET = 'encounter_weeping_woman', SHACKLES = '45, 85, 115';   // their light
const at = (col, row = 0) => ({ sheet: SHEET, col, row });
const WEEPING = at(0), PLEADING = at(1), SMILING = at(2), KNIFE = at(3), DEAD = at(0, 1), BLANKET = at(1, 1);
const TURNED = 'weeping_woman_turned', DONE = 'weeping_woman_done';   // (she has shown what she is; she is dead)

const once = (flagId) => ({ type: 'context_flag_not_set', flagId });
/* a roll that can be tried once: `won` and `lost` are the stages it goes on to */
const roll = (tag, attribute, threshold, text, flagId, won, lost) => {
    const to = (id) => [{ weight: 100, results: [{ type: 'SET_CONTEXT_FLAG', payload: { flagId } }, go(id)] }];
    return { text: `[${tag}] ${text}`, type: 'skill_check', attribute, threshold, conditions: [once(flagId), off(TURNED)], successOutcomes: to(won), failureOutcomes: to(lost) };
};
const SWITCH = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };
const HER = [act('Go to her.', [go('pleads')], [off(TURNED)]), act('Draw your weapon.', [go('again')], [on(TURNED)])];
const LOOK = roll('INT', 'intelligence', 11, 'Look before you go any closer.', 'looked', 'tracks', 'nothing_seen');
const LISTEN = roll('ATN', 'attunement', 11, 'Listen to her weep.', 'listened', 'hears', 'only_weeping');
const TAKE = act('Take the bundle.', [go('takes')]), DRAW = act('Draw your weapon.', [go('stops')]), STEP_BACK = act('Step back.', [go('back')]), WALK_ON = act('Walk on.', [go('back')]);

/* the fight: `her`, how she comes into it. She is alone in it, whatever Dolos has in mind (fixed) */
const fight = (her = {}, hurt = null) => [grant(TURNED), ...(hurt ? [{ type: 'MODIFY_VITALS', payload: { hp: -hurt, isPercentageOfCurrent: true, spares: true } }] : []),
    { type: 'START_BATTLE', payload: { enemies: [{ id: 'MAD_WOMAN', ...her }], fixed: true, bgm: 'plainsBattleBgm', afterVictory: { encounterId: 'weeping_woman_won' } } }];
/* up from her knees with the knife, and at the hero */
const UP = [[0, 'woman', 'become', 'madwomanSprite'], [0.1, 'woman', 'hop'], [0.1, 'woman', 'sfx', 'madwomanCry', 0.8]];
const stage = (image, text, scene, play, decisions, extra = {}) => ({ displayText: TITLE, image, text, scene, play, decisions, ...extra });
const comes = (shows, play, results, hold = 1.9) => stage(KNIFE, '', { hold, auto: true, shows }, play, [act('Draw your weapon!', results)], { tone: 'blood', bgm: 'plainsBattleBgm' });

export const weepingWoman = {
    id: 'weeping_woman', title: TITLE, imageSheet: SHEET, personal: false, tone: 'cold', initialStage: 'weeping', cast: { woman: { met: true, sprite: 'madwomanKneelSprite' } },
    stages: {
        weeping: stage(WEEPING, 'Someone is weeping. A woman is on her knees in the grass, rocking a bundle of blankets. She does not look up.', { hold: 1.4 },
            [[0, 'camera', 'on', 'all'], [0, 'woman', 'look', 'DOWN'], [0.2, 'woman', 'sfx', 'madwomanWeep', 0.8], [0.9, 'woman', 'shake', 0.3]],
            [...HER, LOOK, LISTEN, SWITCH, WALK_ON]),

        // --- looking, and listening, before going near her ---
        tracks: stage(WEEPING, 'The grass around her is trodden flat. Many feet have come to this place, from every side. None of them lead away.', { hold: 1.6 },
            [[0.1, 'hero', 'look', 'LEFT'], [0.6, 'hero', 'look', 'RIGHT'], [1.1, 'hero', 'look', 'woman'], [1.2, 'hero', 'mark', '!']],
            [DRAW, act('Go to her anyway.', [go('pleads')]), WALK_ON]),
        nothing_seen: stage(WEEPING, 'She is thin, and barefoot, and alone. There is nothing else to see.', { hold: 0.8 }, [[0.2, 'woman', 'shake', 0.3]], [...HER, LISTEN, SWITCH, WALK_ON]),
        hears: stage(PLEADING, 'The iron on your wrists stirs, and under the blanket something answers it. For one breath the weeping is real. "Run," she whispers. "There is no child. Run."', { hold: 1.8 },
            [[0, 'hero', 'glow', SHACKLES, 1.2], [0.5, 'woman', 'glow', SHACKLES, 1.2], [1, 'woman', 'look', 'hero'], [1.1, 'woman', 'shake', 0.6]],
            [act('Draw your weapon.', [go('held')]), act('Run.', [go('back')])]),
        only_weeping: stage(WEEPING, 'The iron on your wrists lies still. There is only the weeping.', { hold: 0.8 }, [[0.1, 'woman', 'sfx', 'madwomanWeep', 0.6], [0.4, 'woman', 'shake', 0.3]], [...HER, LOOK, SWITCH, WALK_ON]),

        // --- before her ---
        pleads: stage(PLEADING, '"Please." She holds the bundle out. "He will not wake. He is so cold. You have kind hands. Take him, only for a moment."', { hold: 0.9 },
            [[0, 'woman', 'look', 'hero'], [0.4, 'woman', 'shake', 0.3]],
            [TAKE, roll('INT', 'intelligence', 12, 'Ask what his name is.', 'asked', 'no_name', 'a_name'), STEP_BACK]),
        no_name: stage(PLEADING, '"His name." She looks down into the blanket for a long time. "They all had names."', { hold: 1.4 },
            [[0, 'woman', 'look', 'DOWN'], [0.8, 'hero', 'mark', '!']], [DRAW, TAKE, STEP_BACK]),
        a_name: stage(PLEADING, '"Tomas," she says at once, and smiles through her hair. "Like his father. Take him. Please."', { hold: 0.6 }, [[0, 'woman', 'mark', 'heart']], [TAKE, STEP_BACK]),

        // --- the bundle ---
        takes: stage(SMILING, 'The bundle weighs nothing. Something in it rattles. She is not weeping any more.', { hold: 1.2 },
            [[0, 'hero', 'walk', 'woman'], [0.6, 'hero', 'sfx', 'blanketRattle', 0.9], [1.2, 'hero', 'mark', '?']], next('close_enough'), { close: true }),
        close_enough: stage(SMILING, '"There," she says. "Now you are close enough."', { hold: 0.5 }, [], next('knife')),
        knife: comes('She comes up off her knees with a knife, and it is in before the blanket has hit the ground',
            [...UP, [0.45, 'hero', 'sfx', 'quickStabSfx', 1], [0.45, 'hero', 'shake', 0.6], [0.45, 'camera', 'jolt'], [0.9, 'hero', 'back', ['hero', -1, 0]]], fight({}, 30)),

        // --- found out ---
        stops: stage(SMILING, 'The weeping stops, all at once. "Oh," she says. "You looked."', { hold: 1 }, [[0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.4, 'woman', 'look', 'hero']], next('struck')),
        struck: comes('She comes up off her knees with a knife. The first blow is not hers',
            [...UP, [0.5, 'hero', 'hop'], [0.6, 'hero', 'sfx', 'quickStabSfx', 1], [0.65, 'woman', 'shake', 0.6], [1, 'woman', 'back', ['woman', 1, 0]]], fight({ startingHpPercent: 0.7 })),
        held: comes('A knife comes out of the blanket. She has her own wrist in her other hand, and is holding it down. It does not hold',
            [[0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0, 'woman', 'become', 'madwomanSprite'], [0.2, 'woman', 'glow', SHACKLES, 2], [0.3, 'woman', 'shake', 1.4], [1.8, 'woman', 'sfx', 'madwomanCry', 0.8], [1.9, 'woman', 'hop']],
            fight({ startingHpPercent: 0.5 }), 2.5),
        again: comes('She does not stop weeping as she gets up', [[0, 'hero', 'sfx', 'unsheathSwordSfx', 0.8], [0.3, 'woman', 'look', 'hero'], ...UP.map(([t, ...cue]) => [t + 0.7, ...cue])], fight()),

        back: { ...backAway(WEEPING, TITLE, [[0.2, 'woman', 'look', 'DOWN'], [0.4, 'woman', 'sfx', 'madwomanWeep', 0.6]]) }
    }
};

const HERS = [grant(DONE), go('another')];
export const weepingWomanWon = {
    id: 'weeping_woman_won', title: TITLE, imageSheet: SHEET, personal: false, tone: 'cold', initialStage: 'still', cast: { woman: { met: true, sprite: 'madwomanSprite', dead: true } },
    stages: {
        still: stage(DEAD, '', { hold: 1.8, auto: true, shows: 'She lies where she fell. It is quiet in the grass' }, [[0, 'camera', 'on', 'all'], [0, 'hero', 'look', 'woman'], [0.3, 'hero', 'back', ['hero', -1, 0]]], next('blanket')),
        blanket: stage(BLANKET, 'The blanket has come open. There is no child in it. There are teeth, a great many of them, and the rings that came off with the fingers.', { hold: 0.8 },
            [[0.1, 'hero', 'sfx', 'blanketRattle', 0.7], [0.5, 'hero', 'mark', '...']], [
                act('Take the rings.', [{ type: 'MODIFY_CURRENCY', payload: { amount: 30 } }, ...HERS]),
                { ...act('Take the rings, and the gold teeth.', [{ type: 'MODIFY_CURRENCY', payload: { amount: 55 } }, ...HERS]), corruption: 3 },
                { ...act('Fold the blanket shut, and leave it in her arms.', HERS), corruption: -3 }
            ], { close: true }),
        another: stage(DEAD, 'Far off, behind the trees, someone else begins to weep.', { hold: 1.2 }, [[0.1, 'hero', 'sfx', 'madwomanWeep', 0.35], [0.5, 'hero', 'look', 'away'], [0.8, 'hero', 'mark', '...']], end('Walk on.'))
    }
};
