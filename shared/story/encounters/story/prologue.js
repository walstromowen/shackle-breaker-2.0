/* The Prologue: the first thing a new game plays, straight after the character is made (see SceneManager: CHANGE_SCENE from the creator).
 *
 * It is watched, not told. A convoy of madmen and magic addicts chained together marches south, laughing, with legionaries who are as shackled as they are,
 * and hollow, ahead and at their sides; the player is one of the line. The man ahead drops dead, and nobody takes any notice: they drag him on, laughing. Then the player's own chain glows and breaks,
 * by itself, and the rest walk past and are gone (the shackles stay locked on the player's wrists).
 *
 * So there is no narrator, and nobody says what can be seen: the madmen laugh (it is heard, and drifts off them as they
 * walk) or talk to the player, the guards never make a sound, and most screens have no words at all (text: ""). What the player does or says is a choice. Nobody has a name. The madmen have the voice of the cursed madmen of the world (voiceLines.js).
 *
 * It plays on a map of its own, seen from above like the overworld (frontend/src/screens/encounter/convoyScene.js draws the road and moves them all); it is the
 * same in every world. A stage with an `image` is one where somebody speaks: they come in at the right, the player's character at the left. `scene`:
 *   beat:   which moment of it this screen is, and where the camera looks (BEATS there; they go in that order)
 *   at:     the second of the screen at which it happens (the fall, the break), with its sound `sfx` (and `volume`)
 *   hold:   the choices wait until this second, so that it is seen
 *   dead:   the man ahead has already fallen (a beat that comes earlier in the list, seen again)
 *   yank:   the player had stopped: the chain pulls them on
 *   shows:  the same in words, for the writer (the Word script: tools/storyScript.mjs); never shown in the game
 *
 * Besides these and the usual stage fields this encounter uses a few that only the encounter scene reads (all optional on any stage):
 *   tone:     'cold'  words glow pale green and the embers turn cold (the cursed road); the default is warm ember
 *   ambience: a looping bed that starts when the stage opens    (asset key, or 'none' to stop the current one)
 *   bgm:      a track to switch to, or 'none' to stop the music (silence is part of the scene)
 * Its old pictures (assets/icons/encounters/story/prologue.png, `encounter_prologue`: a 4 x 4 grid of 128 px cells) are still used by the Shackling.
 */
const go = (text, stageId) => ({ text, outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }] });

export const prologue = {
    id: "prologue",
    title: "Shackled",
    background: "blightedMarchBattleNightBg",   // the Blighted March by night, whatever the hour and place of the new world
    weather: "thunderstorm",                    // and the March's storm, which never ends
    tone: "cold",
    initialStage: "iron",
    stages: {
        iron: {
            displayText: "Shackled",
            scene: { beat: "enter", hold: 12, shows: "An empty road by night, from above. Two hollow legionaries come down it, then the madmen and magic addicts chained behind them, laughing, more legionaries at their sides, and you in the line" },
            bgm: "plainsBgmDay",
            ambience: "convoyLaughing",   // the march and the wind, and all of them laughing: it lasts until they are gone
            text: "",
            decisions: [go("Look at the man in front of you.", "mad_turn"), go("Look ahead.", "the_guards")]
        },

        // the man chained ahead of you
        mad_turn: {
            displayText: "The Prisoners",
            scene: { beat: "turn", shows: "The madman ahead of you looks round at you, walking on" },
            image: { sheet: "madmanPortrait", col: 0, row: 0 },
            text: "\"New one! Hee hee! New one hears it too, yes? The whispers?\"",
            decisions: [go("\"Hears what?\"", "mad_whispers"), go("\"Leave me alone.\"", "mad_alone")]
        },
        mad_whispers: {
            displayText: "The Prisoners",
            scene: { beat: "turn", shows: "The madman ahead of you, still looking at you" },
            image: { sheet: "madmanPortrait", col: 0, row: 0 },
            text: "\"Shhh! Magic tell me where we go! [pause] Nowhere! We go nowhere! Hahaha!\"",
            decisions: [go("Look ahead.", "the_guards")]
        },
        mad_alone: {
            displayText: "The Prisoners",
            scene: { beat: "turn", shows: "The madman ahead of you, still looking at you" },
            image: { sheet: "madmanPortrait", col: 0, row: 0 },
            text: "\"Alone? Hahaha! Never alone! Magic always listening!\"",
            decisions: [go("Look ahead.", "the_guards")]
        },

        // the ones who lead: they never make a sound
        the_guards: {
            displayText: "The Guards",
            scene: { beat: "guards", hold: 4, shows: "The two legionaries at the head of the line, chained to it, their shackles glowing. They say nothing" },
            text: "",
            decisions: [go("\"Where are you taking us?\"", "guard_ask"), go("Keep walking.", "the_fall")]
        },
        guard_ask: {
            displayText: "The Guards",
            scene: { beat: "stare", hold: 4, shows: "Closer on the two legionaries. Neither turns his head. One of the magic addicts answers" },
            image: { sheet: "magicAddictPortrait", col: 4, row: 0 },
            text: "\"Where?! Hahaha! Where iron go! Where iron always go!\"",
            decisions: [go("Keep walking.", "the_fall")]
        },

        the_fall: {
            displayText: "The Road",
            scene: { beat: "fall", at: 4.6, sfx: "bodyDrop", hold: 7.5, shows: "The madman ahead of you laughs, staggers, stops laughing and drops dead. The line does not even slow down" },
            text: "",
            decisions: [go("\"He's dead!\"", "no_one"), go("Stop walking.", "pulled"), go("Keep walking.", "the_chain")]
        },
        no_one: {
            displayText: "The Road",
            scene: { beat: "guards", dead: true, hold: 4.5, shows: "The guards and the others walk on. Nobody turns round" },
            text: "",
            decisions: [go("Keep walking.", "the_chain")]
        },
        pulled: {
            displayText: "The Road",
            scene: { beat: "drag", yank: true, hold: 3.5, shows: "You stop: the chain goes tight and pulls you on, behind the dead man they are dragging" },
            text: "",
            decisions: [go("Keep walking.", "the_chain")]
        },

        the_chain: {
            displayText: "The Chain",
            scene: { beat: "snap", at: 3.4, sfx: "chainSnap", hold: 6.5, shows: "The music stops. The chain between you and the dead man starts to glow, and breaks by itself. You stand still; they walk on" },
            bgm: "none",
            text: "",
            decisions: [go("Stand still.", "left_behind"), go("\"Wait!\"", "left_behind")]
        },
        left_behind: {
            displayText: "Left Behind",
            scene: { beat: "pass", hold: 7, shows: "The madmen behind you walk past you, laughing, and then the last hollow guard. None of them sees you" },
            text: "",
            decisions: [go("Let them go.", "awake")]
        },
        awake: {
            displayText: "Awake",
            tone: "warm",
            scene: { beat: "alone", sfx: "heartbeat", at: 0.5, hold: 4, shows: "The last of them walk into the dark. You are alone on the road, the broken chain hanging from your shackles" },
            ambience: "prologueWind",
            text: "",
            decisions: [{ text: "\"What happened to me?\"", outcomes: [{ weight: 1, results: [{ type: "END_ENCOUNTER", payload: null }] }] }]
        }
    }
};
