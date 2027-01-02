/* Jaeger Ironson (object JAEGER_NPC): Nikolai's brother, a Panzerian general corrupted by the artifact (docs/story.md). He is hunting
   Commander Mentoras (the Hooded Stranger) to kill him, and passes himself off as Nikolai to find him. He looks like Nikolai and speaks like him, but more
   seriously: the player has to see through him themselves. Nothing points it out; the clues are all there before he asks:
     he has Nikolai's face, his twin's, only paler, flecked with frost, and more serious (story/encounterPoses.js); what comes
     from it is a breath through straight, even teeth (Nikolai's laugh whistles through the gaps in his); the torches burn low and frost rims his gauntlets; he does not
     move; he slips into "I" before catching himself (Nikolai never forgets his third person); and a player who has met Nikolai gets no sign that he
     remembers them (remember). Told nothing, he nearly says his own name ("Jae... Nikolai will find you"). Neither he nor the narrator ever names him.

   Where: among the hoard of the first catacombs the player walks into (InteriorFactory: world.jaegerCatacomb, CatacombGenerator config.storyNpc), until
   met. The player is never offered "you're not Nikolai": seeing through him means answering that they do not know the name, keeping Mentoras hidden
   on purpose. Told of the hooded man in the workshop (jaeger_told), he thanks the player with an Insight of Darkness: what has hold of him, offered as a kindness (gift). Either way he has no
   more reason to sit there: he gets up and walks out as the talk ends (told_3, goes), and is not there again (jaeger_met: heroes.js catacombResidents).
   What he was told changes nothing later on: he is next met on the Great Bridge of the Panzerian halls, before the Maulwurf, whatever was said here (maulwurf.js). Mentoras only has a word to
   say about it (actTwo.js, told_him_m1). (On the old road, for older saves, it did: heroes.js heroesOutcome.)

   Voiced in Nikolai's voice, played cold (tools/voice/voices.json JAEGER). The world's: shared with the party near you, who vote on what
   he is told (story/worldStory.js).
   Art: the Panzerian warlord's portrait, the same as Nikolai's. */
import { toStage, next } from '../stageKit.js';

const TITLE = "Nikolai";   // the name he gives
const IMG = { col: 0, row: 0 };

const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
// the meeting is over (and what the player did, remembered): he has walked out, and his place among the hoard is empty
const done = (text, milestones = []) => [{ text, outcomes: [{ weight: 100, results: [
    { type: "GRANT_MILESTONE", payload: { id: "jaeger_met" } },
    ...milestones.map(id => ({ type: "GRANT_MILESTONE", payload: { id } })),
    { type: "REMOVE_STORY_NPC", payload: { objectId: "JAEGER_NPC" } },
    { type: "END_ENCOUNTER", payload: null }
] }] }];

export const jaeger = {
    id: "jaeger",
    title: TITLE,
    imageSheet: "warlordHeroPortrait",
    personal: false,   // the world's story (story/worldStory.js): in a party, the players near you are pulled in and vote on what is said
    tone: "cold",
    ambience: "none",
    initialStage: "waiting",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true } },
    stages: {
        // ---- before the question: the clues ----
        waiting: stage("Among the hoard, a broad man in dark Panzerian armour sits on a burial chest, a greatsword across his knees. He does not rise. He has been watching the door.",
            next("cold"), { scene: { hold: 2.4, auto: true }, play: [[0.2, "camera", "on", "man"], [0.8, "man", "look", "hero"], [1.4, "hero", "mark", "!"]] }),
        cold: stage("",
            next("greet"), { scene: { hold: 2.6, auto: true }, play: [[0, "man", "sfx", "ambushColdBreath", 0.6], [0, "man", "glow", "150, 205, 255"], [0.3, "screen", "dark", 1, 0.35], [1.2, "hero", "shake", 0.6]] }),
        greet: stage("\"Ah. You are one who kill statue. Is good. Nikolai was tired of waiting for it to fall over.\"",
            next("smile")),
        smile: stage("A smile. Straight, even teeth.", [
            { text: "Continue.", conditions: [{ type: "has_milestone", id: "nikoli_met" }], outcomes: toStage("remember") },
            { text: "Continue.", conditions: [{ type: "lacks_milestone", id: "nikoli_met" }], outcomes: toStage("host") }
        ], { scene: { hold: 1.6 }, play: [[0.2, "man", "sfx", "ambushColdBreath", 0.5], [0.4, "man", "mark", "..."]] }),
        // only for a player who has met the real Nikolai: he does not know them
        remember: stage("\"You look at Nikolai as if you know him. Many people know Nikolai. Few remember him correctly.\"",
            next("host")),
        host: stage("\"Nikolai would offer you drink, but I... Nikolai has none. Tombs are poor hosts.\"",
            next("ask"), { play: [["+0.4", "hero", "back", [-1, 1]], ["+1.2", "man", "look", "hero"]] }),

        // ---- the question ----
        ask: stage("\"Nikolai search for old friend. Alterian Commander, Mentoras, of royal guard. Tired eyes. Sharp tongue. You have seen him, da?\"",
            next("debt")),
        debt: stage("\"He owe Nikolai a debt. Nikolai intends to collect it. In full.\"", [
            {
                text: "[Hooded Stranger] \"There's a hooded man in a village workshop. He might be the one.\"",
                conditions: [{ type: "has_milestone", id: "stranger_met" }],   // someone in this world has met the Stranger
                outcomes: toStage("told")
            },
            { text: "\"I don't know anyone by that name.\"", outcomes: toStage("dunno") }
        ]),

        // ---- told: he has what he came for ----
        told: stage("\"A workshop. Of course. He always did like to be near a fire.\"",
            next("told_2"), { play: [[0, "man", "mark", "..."]] }),
        told_2: stage("\"Thank you, my friend. You have been more helpful than you know.\"",
            next("gift")),
        // (his own corruption, let into somebody else: nothing changes hands, ui/revelation.js shows it)
        gift: stage("\"Come. Listen. In dark, it speak to Nikolai every night now.\" [pause] \"Listen long enough, and everything start to make sense.\"",
            [{ text: "Listen.", outcomes: [{ weight: 100, results: [{ type: "GIVE_ITEM", payload: { itemId: "insight_of_darkness", qty: 1 } }, { type: "ADVANCE_STAGE", payload: { stageId: "told_3" } }] }] }],
            { play: [[0, "man", "glow", "120, 60, 170"], [0.3, "man", "sfx", "ambushColdBreath", 0.5], [0.6, "hero", "shake", 0.4]] }),
        told_3: stage("",
            done("Let him pass.", ["jaeger_told"]), { scene: { hold: 3.4, auto: true, shows: "He takes up his sword, and walks out" }, play: [[0, "man", "sfx", "unsheathSwordSfx", 0.5], [0.5, "man", "walk", "off"], [1.3, "hero", "look", "man"], [2.2, "hero", "mark", "..."]] }),

        // ---- not told ----
        dunno: stage("\"No? Pity.\"",
            next("dunno_2"), { play: [["+0.2", "man", "walk", "hero"]] }),
        // the one slip of his own name, caught at once: never named, by him or by the narrator
        dunno_2: stage("\"Jae... Nikolai will find you. [pause] Nikolai always find people.\"",
            next("goes")),
        goes: stage("",
            done("Let him pass."), { scene: { hold: 3.2, auto: true, shows: "He walks out, and does not hurry" }, play: [[0.3, "man", "walk", "off"], [1.1, "hero", "look", "man"], [2, "hero", "mark", "..."]] })
    }
};
