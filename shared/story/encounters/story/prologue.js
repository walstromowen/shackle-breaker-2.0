/* The Prologue: the first thing a new game plays, straight after the character is made (see SceneManager: CHANGE_SCENE from the creator).
 *
 * A convoy of madmen and magic addicts chained together marches south through the Blighted March by night, with legionaries who are as shackled as they are, and
 * hollow, ahead and at their sides; the player is one of the line. The madman and the magic addict ahead of the player talk, to each other: the player only
 * overhears it: they are on their way to Darius, who will save them. The madman starts to laugh, weakens as he laughs, and drops dead; nobody takes any notice. The player looks about them, at each thing once. Then the player's own chain breaks, by itself, the rest walk past, and
 * the player blacks out alone on the road (and wakes on the plains: the game begins).
 *
 * The prisoners tell it. The narrator speaks only when the player chooses to look at something (the guard, the chains), in the words he always had there. Nobody
 * there has a name; the one they speak of is Darius. Screens where nobody speaks have no words at all (text: "") and go on by themselves.
 *
 * It plays on a map of its own, seen from above, made and drawn as the overworld's March is (frontend/src/screens/encounter/convoyScene.js, prologueMarch.js); it
 * is the same in every game. Who speaks comes in at the sides: `left` the magic addict, `image` a madman (left: "none", nobody faces him). `scene`:
 *   beat:   which moment of it this screen is, and where the camera looks (BEATS there; they go in that order)
 *   at:     the second of the screen at which it happens (the fall, the break), with its sound `sfx` (and `volume`)
 *   hold:   the choices wait until this second, so that it is seen
 *   auto:   and then (once its words, if it has any, are said) its one choice is taken by itself: a screen that is only watched
 *   shows:  the same in words, for the writer (the Word script: tools/storyScript.mjs); never shown in the game
 *
 * Besides these and the usual stage fields this encounter uses a few that only the encounter scene reads (all optional on any stage):
 *   tone:     'cold'  words glow pale green and the embers turn cold (the cursed road); the default is warm ember
 *   ambience: a looping bed that starts when the stage opens    (asset key, or 'none' to stop the current one)
 *   bed:      a second one under it
 *   bgm:      a track to switch to, or 'none' to stop the music (silence is part of the scene)
 * Its old pictures (assets/icons/encounters/story/prologue.png, `encounter_prologue`: a 4 x 4 grid of 128 px cells) are still used by the Shackling.
 */
const go = (text, stageId) => ({ text, outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }] });
const then = (stageId) => [go("Continue.", stageId)];
/* a choice that is there once: gone when the player has made it */
const once = (text, stageId) => ({ text, conditions: [{ type: "context_flag_not_set", flagId: `prologue_${stageId}` }],
    outcomes: [{ weight: 1, results: [{ type: "SET_CONTEXT_FLAG", payload: { flagId: `prologue_${stageId}` } }, { type: "ADVANCE_STAGE", payload: { stageId } }] }] });
/* the two who talk, and the madmen farther back in the line (their portraits' own frames) */
const ADDICT = { sheet: "magicAddictPortrait", col: 0, row: 0 }, ADDICT_LAUGHS = { sheet: "magicAddictPortrait", col: 4, row: 0 }, ADDICT_RAVES = { sheet: "magicAddictPortrait", col: 2, row: 1 };
const MADMAN = { sheet: "madmanPortrait", col: 0, row: 0 }, MADMAN_LAUGHS = { sheet: "madmanPortrait", col: 5, row: 0 }, ANOTHER = { sheet: "madmanPortrait", col: 4, row: 1 };

export const prologue = {
    id: "prologue",
    ownMap: true,   // (its march is no part of the world: screens/encounter/convoyScene.js)
    title: "Shackled",
    background: "blightedMarchBattleNightBg",   // the Blighted March by night, whatever the hour and place of the new world
    weather: "thunderstorm",                    // and the March's storm, which never ends
    tone: "cold",
    bed: "prologueMarch",                       // the march, under the rain, until they are gone
    initialStage: "iron",
    stages: {
        iron: {
            displayText: "Shackled",
            scene: { beat: "enter", hold: 11, auto: true, shows: "An empty road by night, from above. Two hollow legionaries come down it, then the madmen and magic addicts chained behind them, more legionaries at their sides, and you in the line" },
            bgm: "plainsBgmDay",
            ambience: "thunderstormLoop", ambienceVolume: 1.6, ambienceClear: true,   // the storm, all the way through, over the march and the voices alike (its claps come with its lightning: prologueMarch.js)
            text: "",
            decisions: then("almost_there")
        },

        // a madman and a magic addict, side by side ahead of the player, to each other
        almost_there: {
            displayText: "The Prisoners",
            scene: { beat: "talk", shows: "A magic addict and a madman, chained side by side ahead of you. They talk to each other" },
            left: ADDICT, image: MADMAN,
            text: "[feverish, frantic, panting, words tumbling and growling together] \"Almost there, almost there, almost...\"",
            decisions: then("to_darius")
        },
        // (where the line is going, and why they go gladly: Darius has every one of them put to death. hoodedStranger.js lore_darius, paludis.js)
        to_darius: {
            displayText: "The Prisoners",
            scene: { beat: "talk", shows: "The madman, walking faster, pulling at his chain" },
            left: ADDICT, image: MADMAN,
            text: "[feverish, hopeful, panting, tripping over the words] \"We go to Darius! Darius save us. HE say so! Darius save all of us!\"",
            decisions: then("addict_hush")
        },
        addict_hush: {
            displayText: "The Prisoners",
            scene: { beat: "talk", shows: "The two of them, still walking" },
            left: ADDICT_LAUGHS, image: MADMAN,
            text: "[a savage, hissing snarl] \"Shhh! [extremely fast, frantic, panting, gleeful] Magic tell me things. Magic tell me where we go! We go nowhere! [completely unhinged, hysterical shrieking laughter, out of control, gasping for air] Ahahaha! Hahahaha! AHAHAHAHA!\"",
            decisions: then("last_laugh")
        },
        last_laugh: {
            displayText: "The Prisoners",
            scene: { beat: "weaken", hold: 3, auto: true, shows: "The madman laughs and cannot stop. The light in his shackles sputters, he staggers out of the line, and every laugh is weaker than the last" },
            left: ADDICT, image: MADMAN_LAUGHS,
            text: "[a sudden explosion of completely unhinged, hysterical laughter, shrieking, out of control] \"AHAHAHAHA! Hahahahaha! [screaming with laughter, gasping for air] AHAHAHA! Hahahaha! [the laughter cracking, suddenly weak, wheezing, choking for breath] Hahaha... haha... [barely alive, a faint, broken, rattling last breath] ha...\"",
            decisions: then("the_fall")
        },
        the_fall: {
            displayText: "The Prisoners",
            scene: { beat: "fall", at: 1.7, sfx: "bodyDrop", hold: 5.6, auto: true, shows: "He staggers out of the line and drops dead at its side. The light in his shackles goes out, and the convoy walks past him" },
            text: "",
            decisions: then("addict_laugh")
        },
        addict_laugh: {
            displayText: "The Prisoners",
            scene: { beat: "laugh", shows: "The magic addict, alone now, laughing" },
            left: ADDICT_RAVES,
            text: "[completely unhinged, hysterical laughter, shrieking with mad joy, out of control] \"Hee hee hee! AHAHAHAHA! [gasping for air, then screaming with laughter] Hahahahaha! AHAHAHAHA!\"",
            decisions: then("walking")
        },

        // the player's turn: what they look at comes back here, and cannot be chosen again; walking on breaks the chain
        walking: {
            displayText: "Shackled",
            scene: { beat: "march", hold: 0.8, shows: "You, walking in the line" },
            text: "",
            decisions: [once("Listen to the prisoners.", "listen_behind"), once("Look at the guard.", "the_guard"), once("Look at your chains.", "the_irons"), go("Keep walking.", "the_chain")]
        },
        listen_behind: {
            displayText: "The Prisoners",
            scene: { beat: "behind", shows: "A madman in the line behind you" },
            left: "none", image: ANOTHER,
            text: "[a panicked, growling whisper, frantic, extremely fast, panting] \"Who stopped? Nobody stops. Nobody stops!\"",
            decisions: then("listen_addict")
        },
        listen_addict: {
            displayText: "The Prisoners",
            scene: { beat: "talk", shows: "The magic addict ahead of you" },
            left: ADDICT,
            text: "[giddy, delighted, bursting with crazed happiness, giggling like a child between the words] \"HE say do not worry! [squealing with mad joy, breaking into gleeful giggles] HE say must be done!\"",
            decisions: then("walking")
        },
        the_guard: {
            displayText: "The Guards",
            scene: { beat: "beside", shows: "Closer on the hollow legionary walking beside you, his shackles glowing" },
            text: "A guard in dark armor walks beside you, his face hidden beneath his helmet. You try to catch a glimpse of his expression, but it remains obscured.",
            decisions: then("walking")
        },
        the_irons: {
            displayText: "Shackled",
            scene: { beat: "irons", shows: "Close on you, and the chain from your wrists to the prisoner ahead" },
            text: "Iron shackles bind your wrists, chained to the prisoner ahead of you.",
            decisions: then("the_irons_2")
        },
        the_irons_2: {
            displayText: "Shackled",
            scene: { beat: "irons", shows: "The same, still walking" },
            text: "It pulls, and you follow. You don't remember how you got here, or how long you have been walking.",
            decisions: then("walking")
        },

        the_chain: {
            displayText: "The Chain",
            scene: { beat: "snap", at: 3.4, sfx: "chainSnap", hold: 6, auto: true, shows: "The chain between you and the magic addict starts to glow, and breaks by itself. You stand still; they walk on" },
            text: "",
            decisions: then("another_madman")
        },
        another_madman: {
            displayText: "Left Behind",
            scene: { beat: "pass", shows: "Another madman, walking past you with the rest. None of them sees you" },
            left: "none", image: MADMAN,
            text: "[feverish, frantic, panting, muttering and growling under his breath] \"Almost there. HE say almost there...\"",
            decisions: then("left_behind")
        },
        left_behind: {
            displayText: "Left Behind",
            scene: { beat: "alone", at: 2.6, sfx: "heartbeat", hold: 4.2, auto: true, shows: "The last of them, and the last hollow guard, walk into the dark. You are alone on the road, the broken chain hanging from your shackles" },
            text: "",
            decisions: then("blackout")
        },
        blackout: {
            displayText: "Left Behind",
            scene: { beat: "faint", at: 1.2, sfx: "bodyDrop", hold: 4.4, auto: true, shows: "Your legs give, you fall as the madman did, and everything goes black" },
            bed: "none",
            text: "",
            decisions: [{ text: "Continue.", outcomes: [{ weight: 1, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        }
    }
};
