/* Act 4: where the stories of Mentoras (the Hooded Stranger), Nikoli and Jaeger come together (story/heroes.js says which outcome a player has, and who
   stands where). Here are the scenes that are not Nikoli's or the Stranger's own (those are in nikoli.js and hoodedStranger.js):

     codey            Codey back in the desert tent before the reunion: arms crossed, facing Mentoras across it (standoff); then in Mentoras's camp
                      by the Panzerian outpost: a nod; or, Mentoras taken ("pursuer"), the wrecked tent, Codey wounded, his signs, the quest the_pursuer.
     stranger_mark    the desert workshop once they have gone north: Codey's mark scratched into the anvil, and mountains under snow.
     pursuer          "pursuer": in the hoard of the catacombs, Jaeger and his prisoner; the fight (a boss, no escape), then pursuer_won.
     pursuer_won      Jaeger flees into the dark; the chains broken; Mentoras's thanks. He never blames the player: he does not know.

   Nobody ever vanishes in front of the player: whoever leaves does it as the scene tells it (REMOVE_STORY_NPC takes them off this player's map only).
   Voiced (shared/story/voiceLines.js): the narrator, the Stranger, and Jaeger. The world's: their story belongs to the world being played (story/worldStory.js);
   in a party the players near you are pulled in and vote. */
import { mentorasTaken, movedNorth, has } from '../../heroes.js';
import { toStage, next } from '../stageKit.js';

const end = (text = "Leave.", results = []) => [{ text, outcomes: [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }] }];
const CODEY_IMG = { sheet: "nightbladeHeroPortrait", col: 0, row: 0 };
const JAEGER_IMG = { sheet: "warlordHeroPortrait", col: 0, row: 0 };
const STRANGER_IMG = { sheet: "encounter_hooded_stranger", col: 0, row: 0 };

export const codey = {
    id: "codey",
    title: "Codey",
    imageSheet: "nightbladeHeroPortrait",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    // the wrecked house is found once, for the world (mentoras_taken); after that Codey only points the way again
    initialStage: () => (!movedNorth() ? 'standoff' : mentorasTaken() ? (has('mentoras_taken') ? 'taken_waiting' : 'taken') : 'idle'),
    stages: {
        // back from the kraken, in the desert tent, until the player hands in codey3 to the hooded man (hoodedStranger.js turnin_codey3)
        standoff: { displayText: "Codey", image: CODEY_IMG, text: "Codey stands across the tent from the hooded man, arms crossed. He does not take his eyes off him, not even for you.", decisions: end() },
        idle: { displayText: "Codey", image: CODEY_IMG, text: "Codey sits with his back to the wall, facing the door. He gives you a short nod, and goes back to watching it.", decisions: end() },
        taken: { displayText: "The Tent", image: CODEY_IMG, ambience: "none", sfx: "whispers", sfxVolume: 0.4,
            text: "The tent flap hangs torn. Inside, frost has crept over everything: the anvil, the tools, the canvas walls. Someone fought here, and lost.",
            decisions: next("taken_2") },
        taken_2: { displayText: "Codey", image: CODEY_IMG,
            text: "Codey sits against the far wall, one arm held tight to his side. He is bleeding, and does not seem to care. He raises his hands as you come in.",
            decisions: next("taken_3") },
        taken_3: { displayText: "Codey", image: CODEY_IMG,
            text: "He signs slowly. A big man. A greatsword. A hood, drawn low. Hands bound at the wrist. Then a skull, and steps going down into the dark.",
            decisions: end("\"I'll bring him back.\"", [{ type: "START_QUEST", payload: { questId: "the_pursuer" } }, { type: "GRANT_MILESTONE", payload: { id: "mentoras_taken" } }]) },
        taken_waiting: { displayText: "Codey", image: CODEY_IMG,
            text: "Codey has not moved from the wall. When he sees you, he signs the skull and the steps again, slower.",
            decisions: end() }
    }
};

export const strangerMark = {
    id: "stranger_mark",
    title: "The Anvil",
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: "mark",
    stages: {
        mark: { displayText: "The Anvil", image: STRANGER_IMG, ambience: "none",
            text: "The forge is cold. Scratched into the anvil is a mark you have seen before: a hand, fingers spread, then closed into a fist. Beneath it, a crude drawing of mountains under snow.",
            decisions: end() }
    }
};

export const pursuer = {
    id: "pursuer",
    title: "The Pursuer",
    imageSheet: "warlordHeroPortrait",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: () => (has('pursuer_done') ? 'freed_again' : 'captive'),
    stages: {
        captive: { displayText: "The Pursuer", image: JAEGER_IMG, bgm: "apexPredatorBgm",
            text: "Among the hoard, a broad man in dark Panzerian armour stands waiting, a greatsword in his hands. At his feet, chained and silent, kneels the hooded man.",
            decisions: next("captive_2") },
        captive_2: { displayText: "Nikoli", image: JAEGER_IMG, text: "\"You come. Good. Nikoli hate to wait.\"", decisions: next("captive_3") },
        captive_3: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"That is not Nikoli. ...Nikoli has fewer teeth.\"", decisions: next("captive_4") },
        captive_4: { displayText: "Nikoli", image: JAEGER_IMG, text: "\"Quiet, Commander.\"", decisions: [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: { enemies: ["JAEGER_BOSS"], bgm: "apexPredatorBgm", noEscape: true, afterVictory: { encounterId: "pursuer_won" } } }] }]
        }] },
        // talked to again after he is freed, before the player has gone
        freed_again: { displayText: "Mentoras", image: STRANGER_IMG, text: "\"Go on. I know the way back. I usually do.\"", decisions: end() }
    }
};

export const pursuerWon = {
    id: "pursuer_won",
    title: "The Pursuer",
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // the world's story: shared with the party near you, who vote
    tone: "cold",
    initialStage: "fled",
    stages: {
        fled: { displayText: "The Pursuer", image: JAEGER_IMG, bgm: "none",
            text: "He staggers back between the graves, frost bleeding from his wounds, and is gone into the dark.",
            decisions: [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_CAPTOR" } }, { type: "ADVANCE_STAGE", payload: { stageId: "chains" } }] }] }] },
        chains: { displayText: "Mentoras", image: STRANGER_IMG,
            text: "You break the chains. The hooded man rises slowly, rubbing his wrists. \"You came. ...I did not expect anyone to.\" [pause] \"Thank you.\"",
            decisions: end("Leave.", [
                { type: "COMPLETE_QUEST", payload: { questId: "the_pursuer", force: true } },
                { type: "GRANT_MILESTONE", payload: { id: "pursuer_done" } }
            ]) }
    }
};
