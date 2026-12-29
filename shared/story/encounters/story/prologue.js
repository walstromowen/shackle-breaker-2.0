/* The Prologue: the first thing a new game plays, straight after the character is made (see SceneManager: CHANGE_SCENE from the creator).
 *
 * It tells the player nothing of the story. It only puts them in the moment: shackled in a line of cursed prisoners, led somewhere unknown,
 * until the chain that binds them to the line breaks (the shackles stay locked on their wrists, but they are free of the line), the convoy walks on
 * without them, and they come to their senses with one thing to find out: what happened. The madman chained ahead sets every scene in his own
 * words: there is no narration while the line is there (quoted words only, no customActionText). The narrator has only the two screens
 * where the player is alone. Nobody has a name; everyone but the player is mad, and the guards are the furthest gone: they never speak.
 *
 * The music is the plains daytime overworld track, started by the first stage and cut to silence when the chain breaks.
 *
 * The madman's voice is that of the cursed madmen of the world (voiceLines.js: the quoted words are the MADMAN's), frantic, laughing, a little beast.
 *
 * Besides the usual stage fields this encounter uses a few that only the encounter scene reads (all optional on any stage):
 *   tone:     'cold'  words glow pale green and the embers turn cold (the cursed road); the default is warm ember
 *   effect:   'snap'  a white flash and a jolt when the stage opens
 *   sfx:      a sound played once when the stage opens          (asset key)
 *   ambience: a looping bed that starts when the stage opens    (asset key, or 'none' to stop the current one)
 *   bgm:      a track to switch to, or 'none' to stop the music (silence is part of the scene)
 * Art: assets/icons/encounters/story/prologue.png registered as `encounter_prologue`, a 4 x 4 grid of 128 px cells (see encounter_prologue_template.png):
 *     (0,0) iron        (1,0) the_others   (2,0) the_guards   (3,0) the_road
 *     (0,1) slack       (1,1) still        (2,1) awake        (3,1) no_key (not painted yet: until it is, no_key shows the slack cell)
 *   (1,1) and (3,0) are the line of prisoners seen from behind, without the road (tools/art/encounterCutouts.py): not shown now, the
 *   convoy is in the background (prisonerConvoyBg), so those screens show the madmen, who are the ones talking
 */
/* the same field once the convoy has gone: every stage after the line has walked out of sight */
const EMPTY_ROAD = "blightedMarchBattleNightBg";

export const prologue = {
    id: "prologue",
    title: "Shackled",
    background: "prisonerConvoyBg",             // the Blighted March by night, the convoy on its road, whatever the hour and place of the new world
    weather: "thunderstorm",                    // and the March's storm, which never ends
    initialStage: "iron",
    stages: {
        iron: {
            displayText: "Shackled",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 0, row: 0 },
            bgm: "plainsBgmDay",
            ambience: "prologueMarchWind",   // the march, with the wind under it: the wind carries through the whole prologue
            text: "\"Clink, clink! Iron on you, iron on me! One chain, all of us! Hee hee!\"",
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "iron_2" } }] }]
                }
            ]
        },

        iron_2: {
            displayText: "Shackled",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 0, row: 0 },
            bgm: "plainsBgmDay",
            text: "\"It pulls, we walk! It pulls, we walk! How long? Nobody remembers! Nobody remembers coming here!\"",
            decisions: [
                {
                    text: "Walk.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_others" } }] }]
                }
            ]
        },
        the_others: {
            displayText: "The Prisoners",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            sfx: "magicAddictCry",   // one of the prisoners ahead: the magic addicts' cry
            sfxVolume: 0.55,
            text: "\"Laugh! Everybody laughs! Nothing is funny! Can't stop! Hahaha! Can't stop!\"",
            decisions: [
                {
                    text: "Listen to them.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "mad_turn" } }] }]
                },
                {
                    text: "Ignore them.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "mad_ignore" } }] }]
                }
            ]
        },
        // the prisoner chained ahead of you: one of the cursed madmen
        mad_turn: {
            displayText: "The Prisoners",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"New one! Hee hee! New one hears it too, yes? The whispers?\"",
            decisions: [
                {
                    text: "\"Hears what?\"",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "mad_whispers" } }] }]
                },
                {
                    text: "\"Leave me alone.\"",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "mad_alone" } }] }]
                }
            ]
        },
        mad_whispers: {
            displayText: "The Prisoners",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"Shhh! Magic tell me where we go! [pause] Nowhere! We go nowhere! Hahaha!\"",
            decisions: [
                {
                    text: "Pull away.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_guards" } }] }]
                }
            ]
        },
        mad_alone: {
            displayText: "The Prisoners",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"Alone? Hahaha! Never alone! Magic always listening!\"",
            decisions: [
                {
                    text: "Walk on.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_guards" } }] }]
                }
            ]
        },
        mad_ignore: {
            displayText: "The Prisoners",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"Eyes down, eyes down! Hee hee! No help. Magic see you anyway.\"",
            decisions: [
                {
                    text: "Walk on.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_guards" } }] }]
                }
            ]
        },
        the_guards: {
            displayText: "The Guards",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 2, row: 0 },
            text: "\"Shhh! Guard! Look, look, under the helmet! Nobody home! Hee hee! Nobody home!\"",
            decisions: [
                {
                    text: "Look closer.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "guard_look" } }] }]
                },
                {
                    text: "Keep your eyes on the ground.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "guard_down" } }] }]
                }
            ]
        },
        guard_look: {
            displayText: "The Guards",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 2, row: 0 },
            text: "\"See? See? He chained us! Who chained him? Hahaha! More shackled than us!\"",
            decisions: [
                {
                    text: "Walk on.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_road" } }] }]
                }
            ]
        },
        guard_down: {
            displayText: "The Guards",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 2, row: 0 },
            text: "\"Doesn't see you! Doesn't see anything! He walks, he walks, he walks!\"",
            decisions: [
                {
                    text: "Walk on.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "the_road" } }] }]
                }
            ]
        },
        the_road: {
            displayText: "The Road",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"No end! Walk and walk and no end! What did we do? What did we do? Nobody tells!\"",
            decisions: [
                {
                    text: "Walk.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "slack" } }] }]
                },
                {
                    text: "Ask where you are going.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "road_ask" } }] }]
                }
            ]
        },
        road_ask: {
            displayText: "The Road",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"Where?! Hahaha! Where iron go! Where iron always go!\"",
            decisions: [
                {
                    text: "Walk.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "slack" } }] }]
                }
            ]
        },
        slack: {
            displayText: "The Chain",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 0, row: 1 },
            effect: "snap",
            sfx: "chainSnap",
            bgm: "none",
            ambience: "prologueWind",
            text: "\"The bell! The bell under the water! Who rang it?! [pause] The chain! New one's chain broke!\"",
            decisions: [
                {
                    text: "Look down.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "no_key" } }] }]
                }
            ]
        },
        no_key: {
            displayText: "No Key",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 0, row: 1 }, // shares the chain's picture until its own cell (3,1) is painted
            text: "\"Still shackled! Look, look, still shackled! No key! No keyhole! Never comes off! Hee hee!\"",
            decisions: [
                {
                    text: "Look up.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "still" } }] }]
                }
            ]
        },
        still: {
            displayText: "Left Behind",
            tone: "cold",
            image: { sheet: "encounter_prologue", col: 1, row: 0 },
            text: "\"Walk, walk, iron walks! [pause] Where did new one go? [pause] Was there a new one? Hahaha!\"",
            decisions: [
                {
                    text: "Let them go.",
                    outcomes: [{ weight: 1, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "awake" } }] }]
                }
            ]
        },
        awake: {
            displayText: "Awake",
            background: EMPTY_ROAD,
            image: { sheet: "encounter_prologue", col: 2, row: 1 },
            sfx: "heartbeat",   // (the wind goes on: it lasts the whole prologue)
            text: "A steadying breath, and reality grounds you. Before you stretches a silent, hollow wasteland.",
            decisions: [
                {
                    text: "Continue.",
                    outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "awake_3" } }] }]
                }
            ]
        },

        awake_3: {
            displayText: "Awake",
            background: EMPTY_ROAD,
            image: { sheet: "encounter_prologue", col: 2, row: 1 },
            text: "But looking down at your wrists one thing is for certain: something is terribly wrong...",
            decisions: [
                {
                    text: "Draw a breath.",
                    outcomes: [{ weight: 1, results: [{ type: "END_ENCOUNTER", payload: null }] }]
                }
            ]
        }
    }
};
