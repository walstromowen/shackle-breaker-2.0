/* Nikolai (object NIKOLI_NPC): a general of the Panzerians, the good one of two brothers (Jaeger Ironson, the corrupted one, comes later: docs/story.md). Both are hunting for
   Commander Mentoras, who is the Hooded Stranger: nobody knows that, and nothing here may say it outright. Nikolai and Mentoras are old friends,
   though they did not always agree (docs/story.md); they have not met again yet, and the Stranger does not know he is being looked for.

   Where he is (WorldManager and InteriorFactory put him there, from this player's milestones):
     act 1, told or not          at his camp, in the first clearing of the snowy mountains the player came near (world/nikolaiCamp.js)
     act 2 on                    gone: his brother's men have taken him, and his camp is found as they left it (nikolaiCamp.js)
   and on the old road, for older saves (story/heroes.js oldRoad):
     act 1, or never told        beside the first campfire of the snowy mountains the player came upon (world.nikoliCampfire)
     act 2 and told              in the Hooded Stranger's old workshop (world.strangerHome), one step behind him: the Stranger has gone to the
                                 first desert workshop the player walks into in act 2 (world.strangerDesertHome). They are never in one place.
     act 3                       in the tent of Mentoras's camp (story/heroes.js), whether told or not; only if Jaeger alone was told
                                 ("pursuer") is he still by his own fire. Told, he thanks the player with an Insight of Ice at the reunion;
                                 never told, he found Mentoras himself and has nothing for them (reunion_4u, reunion_7u).

   How it goes (milestones: nikoli_met, nikoli_told):
     meet .. meet_2              the first time: starving snow leopards close in on his fire, and he asks you to stand with him (or you
                                 walk away: the meeting waits for another night, walk_away). The fight
                                 (Nikolai an ally, battleState context.allies) is followed by nikoli_after_battle: his thanks, his name, his
                                 hunt, and the question.
     ask                         "Have you seen Commander Mentoras?" Telling him about the hooded man in the workshop needs the Stranger met
                                 (quest shackled_stranger handed in); it earns an Insight of Ice. "I don't know" leaves the question open.
     beast .. beast_3            either way he then mentions, in passing, why the cats are so hungry: a Panzerkamfer, one of the many war
                                 beasts Panzeria sent into the war, gone wild, hunts the peaks. Asking about it starts the quest panzerian_war_beast (kill one, then come
                                 back to him); it can also be asked about on any later visit, until it is taken.
     beast_done                  the beast is dead: he hears it, and the quest pays a second Insight of Ice (questDefinitions.js).
     beast_waiting               the quest taken, the beast still alive.
     again                       a later visit by the fire while he has not been told: he asks again.
     told_again                  told, still act 1: the snow is not letting him leave.
     workshop .. workshop_3      act 2, told: he stands where the Stranger used to, and has just missed him.

   How he talks (docs/story.md, Nikolai Ironson): witty, a boyish gap-toothed grin, speaks of himself in the third person in broken Alterian
   (no articles, a northern cadence, "da", "my friend"), yet now and then a word from his two universities slips out.

   The world's: his story belongs to the world being played (story/worldStory.js), so in a party everyone meets the same Nikolai in the same
   place, the players near the one who talks to him are pulled in, and what he is told is voted on. A guest's choices change the host's world.
   Art: the Panzerian warlord's portrait for now (entity NIKOLI); his brother Jaeger looks the same (story/encounters/story/jaeger.js). */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { ActSystem } from '../../actSystem.js';
import { movedNorth, heroesOutcome } from '../../heroes.js';
import { toStage, next } from '../stageKit.js';

const TITLE = "Nikolai";
const IMG = { col: 0, row: 0 };
const LEOPARDS_IMG = { sheet: "snowLeopardPortrait", col: 0, row: 0 };
const BEAST_QUEST = "panzerian_war_beast";
// the snowy mountains' battle music, from the moment the scene opens (he only ever meets you there) and on into the fight, unbroken
const BATTLE_BGM = "snowyMountainsBattleBgm";
const STRANGER_IMG = { sheet: "encounter_hooded_stranger", col: 0, row: 0 };
const CODEY_IMG = { sheet: "nightbladeHeroPortrait", col: 0, row: 0 };

/* two ways on from a stage: `yes` when the world has the milestone `id`, `no` when it has not (each with its own results) */
const either = (id, yes, no, yesResults = [], noResults = []) => [
    { text: "Continue.", conditions: [{ type: "has_milestone", id }], outcomes: [{ weight: 100, results: [...yesResults, { type: "ADVANCE_STAGE", payload: { stageId: yes } }] }] },
    { text: "Continue.", conditions: [{ type: "lacks_milestone", id }], outcomes: [{ weight: 100, results: [...noResults, { type: "ADVANCE_STAGE", payload: { stageId: no } }] }] }
];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });

// his story belongs to the world (story/worldStory.js): in a party everyone meets the same Nikolai
const has = (id) => ActSystem.hasMilestone(id);

/** The stage he opens with, from this player's milestones and quests. */
function opening() {
    // act 3: he has found Mentoras, in the tent of his camp (story/heroes.js), told by the player or not ("friends"; only in "pursuer" is he
    // still by his own fire, until Mentoras is freed: then he has followed his brother's trail there): the reunion, or his brother's arrival,
    // then the old friends
    if (movedNorth() && (heroesOutcome() !== 'pursuer' || has('pursuer_done'))) {
        if (heroesOutcome() === 'brothers' && !has('brothers_done')) return 'brothers';
        if (heroesOutcome() === 'friends' && !has('friends_met')) return 'reunion';
        const bq = gameState.quests || {};
        if (bq.active && bq.active[BEAST_QUEST] && QuestModel.checkCompletion(gameState, BEAST_QUEST)) return 'beast_done';
        return 'friends_after';
    }
    if (!has('nikoli_met')) return 'meet';
    const q = gameState.quests || {};
    if (q.active && q.active[BEAST_QUEST] && QuestModel.checkCompletion(gameState, BEAST_QUEST)) return 'beast_done';
    if (has('nikoli_told')) return has('darius_slain') ? 'workshop' : 'told_again';
    if (q.active && q.active[BEAST_QUEST]) return 'beast_waiting';
    return 'again';
}

/* The answer that tells him: only once the player has met the Hooded Stranger, and only while he has not been told. */
const tellHim = {
    text: "[Hooded Stranger] \"There's a hooded man in a village workshop. He might be the one.\"",
    conditions: [{ type: "has_milestone", id: "stranger_met" }, { type: "lacks_milestone", id: "nikoli_told" }],   // someone in this world has met the Stranger
    outcomes: toStage("told")
};
/* (on a later visit the same answers lead to the same words, in stages of their own: told_later ... beast_later_3, copies of the first
   meeting's stages: LATER below) */
const tellHimLater = { ...tellHim, outcomes: toStage("told_later") };
/* Asking about the war beast he mentioned, on a later visit: until the quest is taken. */
const askBeast = {
    text: "[Panzerkamfer] \"Tell me about that war beast.\"",
    conditions: [{ type: "quest_not_started", id: BEAST_QUEST }],
    outcomes: toStage("beast_later_2")
};

const STAGES = {
    // ---- the first meeting: starving snow leopards come for his fire ----
    meet: stage("A broad man in dark Panzerian armour stands with his back to the campfire, a greatsword in his hands. Beyond the light, pale shapes slink through the snow: snow leopards, starved thin, their eyes on the fire.",
        next("meet_2"), { image: LEOPARDS_IMG, bgm: BATTLE_BGM, scene: { hold: 3, auto: true }, play: [[0, "nikoli", "look", "away"], [0.3, "cat1", "show"], [0.5, "cat2", "show"], [0.7, "cat3", "show"], [0.8, "camera", "on", "all"], [1, "cat2", "sfx", "snowLeopardCry", 0.7], [1.4, "cat1", "walk", ["nikoli", 2, -1]], [1.6, "cat3", "walk", ["nikoli", 2, 1]], [2, "hero", "mark", "!"]] }),
    meet_2: stage("\"Three cats, one Nikolai. Is bad arithmetic, even for general.\" [pause] \"You have weapon, da? Then stand with Nikolai.\"",
        [{
            text: "Draw your weapon.",
            outcomes: [{ weight: 100, results: [
                { type: "START_BATTLE", payload: {
                    enemies: ["SNOW_LEOPARD", "SNOW_LEOPARD", "SNOW_LEOPARD"],
                    allies: [{ id: "NIKOLI" }],
                    bgm: BATTLE_BGM,
                    noEscape: true,
                    afterVictory: { encounterId: "nikoli_after_battle" }
                } }
            ] }]
        }, {
            // walking away: he holds the fire alone, and the meeting waits for another night (no milestone, so the next visit starts here again)
            text: "Walk away.",
            outcomes: toStage("walk_away")
        }], { bgm: BATTLE_BGM, play: [[0, "camera", "on", "nikoli"], ["+0", "nikoli", "look", "hero"], ["+0.4", "nikoli", "hop"]] }),
    walk_away: stage("",
        [{ text: "Keep walking.", outcomes: end() }], { bgm: "none", scene: { hold: 3, auto: true }, play: [[0, "hero", "back", "from"], [0.1, "party", "back", "from"], [0.8, "cat2", "sfx", "snowLeopardCry", 0.8], [1, "cat2", "run", "nikoli"], [1.2, "cat1", "run", "nikoli"], [1.4, "nikoli", "hop"], [1.6, "screen", "dark", 0.8, 1]] }),

    // ---- after the fight: thanks, who he is, and who he is looking for ----
    // (in a party of players everyone who fought beside him plays this on their own screen: they have met him now too)
    after: stage("\"Thank you, stranger. Nikolai like cat, but only when cat does not eat Nikolai.\"",
        [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "nikoli_met" } }, { type: "ADVANCE_STAGE", payload: { stageId: "after_2" } }] }] }], { scene: { hold: 2.4 }, play: [[0, "cat1", "show"], [0, "cat1", "fall"], [0, "cat2", "show"], [0, "cat2", "fall"], [0.2, "cat3", "show"], [0.3, "cat3", "fall"], [1.2, "nikoli", "look", "hero"], [1.3, "nikoli", "walk", "hero"]] }),
    after_2: stage("\"Nikolai was general of Panzeria, when Panzeria still have army worth name. Now Nikolai walk long way to find Alterian Commander: Mentoras, of Altus royal guard.\"",
        next("ask")),
    ask: stage("\"Old friend of Nikolai. Friends, not always agreeing. He know thing Nikolai must know. You have seen him? Tired eyes, sharp tongue, melancholic disposition, as professors in Altus say.\"",
        [tellHim, { text: "\"I don't know anyone by that name.\"", outcomes: toStage("dunno") }]),
    told: stage("\"Hood. Da. This is like him.\"",
        next("told_2"), { scene: { hold: 0.8 }, play: [[0, "nikoli", "mark", "..."]] }),
    told_2: stage("\"You do Nikolai great kindness, stranger. Take. Ice remember what rest of us forget.\"",
        [{ text: "Look into it.", outcomes: [{ weight: 100, results: [
            { type: "GIVE_ITEM", payload: { itemId: "insight_of_ice", qty: 1 } },
            { type: "GRANT_MILESTONE", payload: { id: "nikoli_told" } },
            { type: "ADVANCE_STAGE", payload: { stageId: "beast" } }
        ] }] }]),
    dunno: stage("\"No? Few do, these days. If you hear name, come find Nikolai. Nikolai wait here, by fire, until Nikolai has reason to leave.\"",
        next("beast")),

    // ---- the war beast, mentioned in passing ----
    beast: stage("\"Careful in high passes, my friend. Cats are not hungry for nothing. Something bigger eat their game. Panzerkamfer, if Nikolai know tracks. And Nikolai know tracks.\"",
        [{ text: "[Panzerkamfer] \"A Panzerkamfer?\"", conditions: [{ type: "quest_not_started", id: BEAST_QUEST }], outcomes: toStage("beast_2") }, { text: "Leave him to the fire.", outcomes: end() }], { play: [[0, "nikoli", "look", "DOWN"], [0.2, "nikoli", "sfx", "fireCrackle", 0.5], ["+0.4", "nikoli", "look", "hero"]] }),
    beast_2: stage("\"War beast of Nikolai's people. In war, Panzeria send many into battle: snow tigers raised on iron, bound in plate, bred to break shield walls. When army break, they go wild. This is one of them.\"",
        next("beast_3")),
    beast_3: stage("\"It hunt these peaks now, wilder every winter. Follow tracks through snow, kill it, come back to Nikolai. Nikolai make it worth your while. Is promise.\"",
        [
            { text: "\"I'll hunt it.\"", conditions: [{ type: "quest_not_started", id: BEAST_QUEST }], outcomes: end([{ type: "START_QUEST", payload: { questId: BEAST_QUEST } }]) },
            { text: "\"Not today.\"", outcomes: end() }
        ]),
    beast_waiting: stage("\"Beast still live. Nikolai smell it on wind. Follow tracks through high snow, my friend.\"",
        [tellHimLater, { text: "Leave him to the fire.", outcomes: end() }], { ambience: "fireCrackle", play: [[0, "nikoli", "look", "hero"]] }),
    beast_done: stage("\"You smell of iron and blood. Beast is dead, then. Good! Take, as Nikolai promise.\"",
        [{ text: "Take it.", outcomes: end([{ type: "COMPLETE_QUEST", payload: { questId: BEAST_QUEST } }]) }], { play: [[0, "nikoli", "look", "hero"], [0.2, "nikoli", "mark", "!"], [0.6, "nikoli", "hop"]] }),

    // ---- later visits by the fire ----
    again: stage("\"Back again! Fire is free, company is poor. Any word of Commander Mentoras?\"",
        [tellHimLater, askBeast, { text: "\"Not yet.\"", outcomes: end() }], { ambience: "fireCrackle", play: [[0, "nikoli", "look", "hero"], [0.2, "nikoli", "hop"]] }),
    told_again: stage("\"Nikolai leave when snow let him. Workshop, you say. Nikolai will find it.\"",
        [askBeast, { text: "Leave him to his packing.", outcomes: end() }], { ambience: "fireCrackle", play: [[0, "nikoli", "look", "DOWN"]] }),

    // ---- act 2: the Stranger's old workshop, a step too late ----
    workshop: stage("\"He was here. Ashes still warm when Nikolai come.\"",
        next("workshop_2"), { ambience: "none", scene: { hold: 1.2 }, play: [[0, "nikoli", "look", "away"], [0.6, "nikoli", "sfx", "chainSnap", 0.3], [1, "nikoli", "look", "hero"]] }),
    workshop_2: stage("\"He leave in hurry, and he leave this.\" [pause] \"To desert, Nikolai think. Some village with forge, like this one. Always one step ahead of Nikolai, that one.\"",
        [askBeast, { text: "Leave him to his hunt.", outcomes: end() }]),

    // ==== act 3, the tent of Mentoras's camp (story/heroes.js). A stage id ending _m1 / _m2 is Mentoras speaking, _j1 / _j2 Jaeger (voiceLines.js SPEAKERS) ====
    // ---- "Old Friends": Jaeger was not told. Nikolai found Mentoras: told by the player (reunion_4, and an Insight of Ice to thank them, reunion_7),
    //      or on his own (reunion_4u: nothing for the player, reunion_7u). A player who never met him by his fire meets him here (reunion_2n) ----
    reunion: stage("There is a third man in the workshop tonight. A broad Panzerian sits on an upturned crate by the forge, a greatsword across his knees, and he is talking. By the look of things, he has been talking for some time.",
        either("nikoli_met", "reunion_2", "reunion_2n", [], [{ type: "GRANT_MILESTONE", payload: { id: "nikoli_met" } }]), { ambience: "fireCrackle", scene: { hold: 2.6, auto: true }, play: [[0, "nikoli", "show"], [0, "mentoras", "show"], [0, "nikoli", "look", "mentoras"], [0.4, "nikoli", "hop"], [1, "nikoli", "mark", "note"], [1.6, "mentoras", "mark", "..."]] }),
    reunion_2: stage("\"...and Nikolai say to colonel, is not bad arithmetic, is Panzerian arithmetic. Ah! Is you!\"", next("reunion_3"), { play: [["+1.4", "nikoli", "look", "hero"], ["+1.5", "nikoli", "mark", "!"]] }),
    reunion_2n: stage("\"...and Nikolai say to colonel, is not bad arithmetic, is Panzerian arithmetic.\" [pause] \"Ah! You are friend Commander talk about. Nikolai is Nikolai. Is pleasure.\"", next("reunion_3"), { play: [["+1.4", "nikoli", "look", "hero"], ["+1.5", "nikoli", "mark", "!"]] }),
    reunion_3: stage("", either("nikoli_told", "reunion_4", "reunion_4u"), { scene: { hold: 2, auto: true }, play: [[0.2, "mentoras", "look", "hero"], [0.6, "mentoras", "mark", "heart"], [0.8, "nikoli", "look", "mentoras"]] }),
    reunion_4: stage("\"You find him for Nikolai. Tired eyes, sharp tongue, da? Exactly as Nikolai say.\"", next("reunion_m1")),
    reunion_4u: stage("\"Nikolai climb every mountain in snow to find him, and here he sit, by Panzerian outpost, under Nikolai's nose. Nobody tell Nikolai anything.\"", next("reunion_m1")),
    reunion_m1: stage("\"He has not stopped talking since he arrived. I had forgotten. ...I had not forgotten. I had hoped.\"", next("reunion_5"), { displayText: "Mentoras", image: STRANGER_IMG, play: [[0, "mentoras", "look", "nikoli"]] }),
    reunion_5: stage("\"Nikolai and Commander walk together now. Old friends, old arguments. Nikolai is right about all of them.\"", next("reunion_m2")),
    reunion_m2: stage("\"He is not.\"", next("reunion_6"), { displayText: "Mentoras", image: STRANGER_IMG, play: [[0, "mentoras", "look", "nikoli"]] }),
    reunion_6: stage("", either("nikoli_told", "reunion_7", "reunion_7u"), { image: CODEY_IMG, scene: { hold: 2.8, auto: true }, play: [[0, "codey", "show"], [0.1, "camera", "on", "codey"], [0.6, "codey", "hop"], [1, "codey", "mark", "..."], [1.8, "mentoras", "look", "away"]] }),
    reunion_7: stage("\"Take. For finding him. Ice remember what rest of us forget.\"", [{ text: "Look into it.", outcomes: end([
        { type: "GIVE_ITEM", payload: { itemId: "insight_of_ice", qty: 1 } },
        { type: "GRANT_MILESTONE", payload: { id: "camp_heard" } },
        { type: "COMPLETE_QUEST", payload: { questId: "mentoras_camp", force: true } },
        { type: "START_QUEST", payload: { questId: "heroes_council" } },
        { type: "GRANT_MILESTONE", payload: { id: "friends_met" } }
    ]) }]),
    reunion_7u: stage("\"Next time you see old friend of Nikolai, you tell Nikolai, da? Is how friends work.\"", [{ text: "Leave them to it.", outcomes: end([
        { type: "GRANT_MILESTONE", payload: { id: "camp_heard" } },
        { type: "COMPLETE_QUEST", payload: { questId: "mentoras_camp", force: true } },
        { type: "START_QUEST", payload: { questId: "heroes_council" } },
        { type: "GRANT_MILESTONE", payload: { id: "friends_met" } }
    ]) }]),
    friends_after: stage("\"Nikolai and Commander argue about everything. Is wonderful.\"",
        [askBeast, { text: "Leave them to it.", outcomes: end() }], { ambience: "fireCrackle", play: [[0, "nikoli", "look", "mentoras"], [0.3, "nikoli", "hop"], [0.8, "nikoli", "look", "hero"]] }),

    // ---- "Brothers": both were told. Jaeger followed Nikolai here ----
    brothers: stage("There is a third man in the workshop tonight: a broad Panzerian with a gap-toothed grin, a greatsword across his knees. He is mid-story, and the hooded man is almost smiling.",
        next("brothers_2"), { ambience: "fireCrackle", scene: { hold: 2.2, auto: true }, play: [[0, "nikoli", "show"], [0, "mentoras", "show"], [0, "nikoli", "look", "mentoras"], [0.4, "nikoli", "hop"], [1, "nikoli", "mark", "note"]] }),
    brothers_2: stage("\"Ah! Is you! You find him for Nikolai. Tired eyes, sharp tongue, exactly as Nikolai...\"", next("brothers_door")),
    brothers_door: stage("", next("brothers_door_2"), { effect: "shake", sfx: "whispers", sfxVolume: 0.5, ambience: "none", bgm: "none", scene: { hold: 2.2, auto: true }, play: [[0.3, "screen", "dark", 0.6, 0.5], [0.6, "nikoli", "look", "hero"], [0.8, "hero", "sfx", "ambushColdBreath", 0.8], [1, "nikoli", "mark", "!"], [1, "mentoras", "mark", "!"]] }),
    brothers_door_2: stage("", next("brothers_3"), { scene: { hold: 3, auto: true }, play: [[0, "jaeger", "come", [-5, 0], [-3, 0]], [0.4, "camera", "on", "jaeger"], [0.6, "jaeger", "glow", "150, 205, 255"], [1, "hero", "look", "jaeger"], [1.2, "party", "look", "jaeger"], [1.6, "nikoli", "look", "jaeger"]] }),
    brothers_3: stage("\"...Jaeger.\"", next("brothers_j1"), { left: "nikoli:stand" }),
    brothers_j1: stage("\"Brother. Always you leave trail child could follow.\"", next("brothers_4"), { displayText: "Jaeger", left: "nikoli:stand" }),
    brothers_4: stage("\"Nikolai lead you here.\"", next("brothers_m1"), { left: "nikoli:stand" }),
    brothers_m1: stage("\"Not your fault. It never is, with him.\"", next("brothers_j2"), { displayText: "Mentoras", image: STRANGER_IMG, left: "nikoli:stand" }),
    brothers_j2: stage("\"Commander. You look tired.\"", [{
        text: "Draw your weapon.",
        outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
            enemies: ["JAEGER_BOSS"], allies: [{ id: "NIKOLI" }], bgm: "apexPredatorBgm", noEscape: true,
            afterVictory: { encounterId: "brothers_won" }
        } }] }]
    }], { displayText: "Jaeger", bgm: "apexPredatorBgm", play: [["+1", "jaeger", "walk", "hero"], ["+1", "jaeger", "sfx", "unsheathSwordSfx", 0.7]] }),
    // after the fight (brothers_won): Jaeger beaten, gone into the night; the old friends
    won: stage("", next("won_j1"), { bgm: "none", left: "nikoli:stand", scene: { hold: 3, auto: true }, play: [[0, "jaeger", "show"], [0, "nikoli", "show"], [0, "mentoras", "show"], [0.2, "jaeger", "back", [-3, 0]], [1, "jaeger", "shake", 0.8], [1.4, "nikoli", "look", "jaeger"], [1.6, "jaeger", "look", "nikoli"]] }),
    won_j1: stage("\"Is not finished, brother.\"", next("won_2"), { displayText: "Jaeger", left: "nikoli:stand" }),
    won_2: stage("", next("won_3"), { scene: { hold: 2.2, auto: true }, play: [[0, "jaeger", "run", "off"], [0.6, "nikoli", "walk", [-1, 1]]] }),
    won_3: stage("\"No. Is not.\"", next("won_4")),
    won_4: stage("", next("won_m1"), { scene: { hold: 4, auto: true }, play: [[0, "nikoli", "walk", "mentoras"], [1.4, "nikoli", "look", "mentoras"], [2.4, "mentoras", "look", "nikoli"], [2.8, "nikoli", "mark", "..."]] }),
    won_m1: stage("\"We leave at first light. Both of us.\"", next("won_5"), { displayText: "Mentoras", image: STRANGER_IMG }),
    won_5: stage("\"Old friends, old arguments. Nikolai is right about all of them.\"", next("won_m2")),
    won_m2: stage("\"He is not.\"", next("won_6"), { displayText: "Mentoras", image: STRANGER_IMG }),
    won_6: stage("\"Take. For finding him.\"", [{ text: "Look into it.", outcomes: end([
        { type: "GIVE_ITEM", payload: { itemId: "insight_of_ice", qty: 1 } },
        { type: "GRANT_MILESTONE", payload: { id: "camp_heard" } },
        { type: "COMPLETE_QUEST", payload: { questId: "mentoras_camp", force: true } },
        { type: "START_QUEST", payload: { questId: "heroes_council" } },
        { type: "GRANT_MILESTONE", payload: { id: "brothers_done" } }
    ]) }])
};

/* The first meeting is in the snow, his face bare to the cold (story/encounterPoses.js: the same face the player will meet again on Jaeger, his twin,
   in the tomb). The stages a later visit shares with the first meeting are copied for it, so each can show him as he is then. */
const LATER = { told: "told_later", told_2: "told_later_2", beast: "beast_later", beast_2: "beast_later_2", beast_3: "beast_later_3" };
for (const [from, to] of Object.entries(LATER)) STAGES[to] = JSON.parse(JSON.stringify(STAGES[from]), (k, v) => (k === "stageId" && LATER[v]) ? LATER[v] : v);

export const nikoli = {
    id: "nikoli",
    title: TITLE,
    imageSheet: "warlordHeroPortrait",
    personal: false,   // the world's story (story/worldStory.js): in a party, the players near you are pulled in and vote on what is said
    tone: "cold",
    ambience: "fireCrackle",
    initialStage: opening,
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        nikoli: { met: true, find: ["NIKOLI_NPC", "NIKOLI_NPC_WATCHING", "NIKOLI_NPC_REUNION"], sprite: "warlordHeroSprite", at: [2, 0] },
        cat1: { find: ["SNOW_LEOPARD_STALKING"], nth: 0, sprite: "snowLeopardSprite", at: ["nikoli", 4, -2], out: true },
        cat2: { find: ["SNOW_LEOPARD_STALKING"], nth: 1, sprite: "snowLeopardSprite", at: ["nikoli", 4, 0], out: true },
        cat3: { find: ["SNOW_LEOPARD_STALKING"], nth: 2, sprite: "snowLeopardSprite", at: ["nikoli", 4, 2], out: true },
        mentoras: { find: ["HOODED_STRANGER_NPC", "HOODED_STRANGER_NPC_LEFT", "MENTORAS_CHAINED"], sprite: "hoodedStrangerSprite", at: ["nikoli", 1, -2], out: true },
        codey: { find: ["CODEY_NPC", "CODEY_NPC_RIGHT", "CODEY_NPC_WOUNDED"], sprite: "nightbladeHeroSprite", at: ["nikoli", 2, 2], out: true },
        jaeger: { sprite: "warlordHeroSprite", at: [-3, 0], out: true }
    },
    stages: STAGES
};

/* Played when the fight against his brother is won (act 3, "Brothers"): the same conversation, from after that fight. */
export const nikoliBrothersWon = {
    ...nikoli,
    id: "brothers_won",
    initialStage: "won"
};

/* Played when the fight beside him is won (START_BATTLE afterVictory): the same conversation, from after the fight. */
export const nikoliAfterBattle = {
    ...nikoli,
    id: "nikoli_after_battle",
    initialStage: "after"
};
