/* The Hooded Stranger (object HOODED_STRANGER_NPC): the quest giver of the Shackled questline. There is only ever one of him, standing in one village
   workshop (InteriorFactory picks it: world.strangerHome), and the player comes back to him after every step.

   Who he is: shackled like the player, further along, and slowly losing his mind to it. Genuine, and very hard on himself; never cruel to the player.
   He tells only what is needed for the next step, and nothing of his own story outright: the player pieces it together. A dry, dark humour, always at
   his own expense (the weather, the anvil, the voices he hears), closes every step he gives.

   What he says depends on the player's quests (initialStage below):
     shackled_stranger active          forge .. forge_fair, meet_2, meet_3, meet_5: the first meeting (its own encounter, stranger_forge: a few steps into
                                        his workshop it starts, one of the madmen is what is met: map objects FORGE_MADMAN, FORGE_MADMAN_2).
                                        Two madmen have come to bring him back. Help him (the fight, him beside you; won: stranger_forge_won,
                                        forge_thanks), or stay back: he needs nobody (forge_watch), and then he comes straight down the room
                                        and his dagger is at your throat (he works before the table, face to face with the doorway: craftingHouseGenerator.js).
                                        "Get off me!": he sees the shackles and backs off (forge_back, meet_2, meet_3); a weapon drawn (DEX 15):
                                        fast enough, he backs off and is impressed (forge_drawn, forge_fair: "Still determined, are we?", and experience); too slow, he takes it off you,
                                        half your health with it (forge_disarm, forge_mad). Only who helped him is given anything (meet_5): the materials
                                        for a chest piece of the player's choosing (iron, cloth or leather) and its stranger_garb_ quest. Whoever watched is
                                        sent away with nothing (forge_leave, forge_neighbors), and shackled1 starts there and
                                        then. Either way "find him" is handed in
     helped, the chest piece not made   waiting_garb: "The bench is in the back."
     made                               offer_shackled1 .. give_shackled1: "Still determined, are we?", the garb quest handed in, gives shackled1
     a step active, objectives done     turnin_<step>: he hears the report (COMPLETE_QUEST: its rewards), lore_<step> and lore_<step>_2: a piece
                                        of the story, then give_<next>: the next step (START_QUEST). After Darius: turnin, lore, lore_2, lore_3, the end.
     a step active, not done yet        waiting_<step> .. waiting_<step>_3: small talk and a reminder of what he asked
     a step not yet given               offer_<step>, offer_<step>_2, then give_<step> (an old save, or a step handed in before he existed)
     every step handed in, act 1        after_darius .. after_darius_3
   Act 2, in the desert workshop (world.strangerDesertHome): "The Hands That Speak", the search for Codey (codey_cape, codey1, codey3, all turnIn
   HOODED_STRANGER): turnin_shackled8, then desert_meet_2 .. desert_meet_4 and give_codey1 the first time; then waiting_ / turnin_ / lore_ / give_ as above. codey3's last
   objective is the Dry Kraken, which rises where the dead miragewright's sand gathered, a spot pinned on the map (story/storyAmbush.js,
   story/encounters/story/codey.js); the hand-in is the reunion (Codey is already back in the tent, the two of them face to face): codey_back_4
   tells the player his name, Mentoras (from then on he is shown as Mentoras), and codey_back_5 sends the player to his camp outside a
   Panzerian outpost (act 3, from the Kraken's death: WorldManager.noticeMentorasCamp); after_codey .. after_codey_3 afterwards, there.
   A visit before the step is done can be one stage; a hand-in as long as the story needs. He does not know what causes the curse: he notices things (the clever ones went first) and shrugs.
   The chain, in order: shackled_stranger (and the chest piece), shackled1 (his three neighbours), shackled_return (back to the hooded man), shackled3 (two magic addicts,
   and the orders one of them carries), shackled_knight (the Arc Knight at his gate), shackled_altar (speak to him in his camp by Vicus Paludis), shackled8 (Darius),
   shackled_sands (meet him in the sands); the journal always holds one of them, and nothing is ever collected from it
   (backend/test/mainquest.test.js) (questDefinitions.js: every step is handed in to him, turnIn: "HOODED_STRANGER", or finishes by itself,
   autoComplete: the neighbours and Darius).
   The magic addicts: before the altar in the cave he marks on the map (lore_darius_10; altarFollowers.js), one of them carries orders to kill a man in a hood (items kill_orders; questDefinitions.js `find`). Shown to
   him (turnin_shackled3), he wants to leave at once, and a fist pounds on the door (knock). That hand-in rouses the King's Arc Knight at his gate
   (knight_at_gate: he only knows that someone is there, not who, nor who sent him), and until he is dead he only says so (knight_waits). He
   fights beside the player (arcKnight.js, HOODED_STRANGER_ALLY), and after it (fallen_m1 .. m3: Dolos has woken, the player hears the voices now)
   goes ahead of the player to a camp in the Marionette Forest, which is marked on the map, his home from then on in act 1 (stranger_to_altar; world/paludis.js). An old save that
   killed the knight before that scene gets it here (offer_shackled8).
   In the camp's tent (camp_meet .. camp_choice): the orders were signed by Darius the Groveler, whose decree he reads out; Darius sits in the mansion at
   the heart of Vicus Paludis, the walled town north of the camp, and the player chooses to storm its gate (story/encounters/story/paludis.js) or to sneak in.
   His stone (shackled7, dug up from one of three marked graves) is no longer a step of the story: only a save that was already on that search
   finishes it (waiting_shackled7, turnin_shackled7, then the same knock), and only one that dug it up can show it to him in the camp (camp_go).
   He asks for the stone (waiting_shackled8_2, _3): a distraction, to get away. Given or kept, it is nothing to Darius (story/encounters/story/mysteriousAltar.js).
   Then he only sends you on (stone_given), and once Darius is dead he is gone from the camp and leaves no word anywhere. Darius's
   step finishes with the scene after the fight (actTwo.js, the end of act 1), at which he reads the King's letter about Gwen Mentoras (gwenLetter.js), and which gives the next at once, shackled_sands: he is next met in the
   first crafting tent of a desert fort entered (interiorFactory.js workshopResident), where that step is handed in (turnin_shackled8), straight on
   into the search for Codey (desert_meet_2 ..).
   At first he is a man who has accepted his own madness to come,
   with a dry, morbid humour about it.
   What he lets slip, visit by visit: the shackles count you; the brightest stone (the artifact) came before the war and the king called it a gift, the rest kept falling all through the war;
   the ones who could work a spell went strange first (he does not know why, and would rather not); the king gave one of the stones to Darius, a
   governor and one of his advisers, to keep until he came back, and Darius lost it (his soldiers in the old colors search for it still) and he
   found it.
   He is Cornelius Mentoras, once commander of the royal guard (docs/story.md): never said, and nothing he says may give it away before the story does. (The end of act 1, story/encounters/story/actTwo.js, shows the rest.)
   His grief (his son, docs/story.md) is never spoken of. Once only, when Codey comes back alive, it slips out: "Unlike someone else."

   Shared: in a party of players he is met together, like every encounter (the party near you is pulled in, and votes; one further off
   can walk up and ask to join). He
   opens on what the leader's quests have reached (engine/multiplayerSocial.js startPartyEncounter `stage`), and a step the leader hands in is
   handed in by everyone in it, with its rewards (encounterLogic COMPLETE_QUEST): the party goes through his story as one.
   Art: assets/icons/encounters/story/hooded_stranger.png registered as `encounter_hooded_stranger` (one 128 px picture). */
import { gameState } from '../../../core/gameState.js';
import { QuestModel } from '../../questModel.js';
import { QuestDefinitions } from '../../questDefinitions.js';
import { movedNorth, heroesOutcome, campSettled, newRoad, has as hasMilestone } from '../../heroes.js';
import { toStage, next } from '../stageKit.js';
import { lettersFound, PALUDIS_LETTERS } from '../../../world/paludis.js';
import { poseImage } from '../../encounterPoses.js';
import { LETTER_SHEET, KINGS_LETTER, GOT_AWAY, KNOW_HER, HER_HUSBAND, DONE_RUNNING, BREAK_IN } from './gwenLetter.js';
import { MUST_MOVE, MY_CAMP, TO_THE_CAMP } from './arcKnight.js';
import { COUNCIL_STAGES, councilOpening } from './heroesNorth.js';
import { ARMOR_MATERIALS } from '../../../items/craftingRecipeDefinitions.js';

const CHAIN = ['shackled_stranger', 'shackled1', 'shackled_return', 'shackled3', 'shackled_knight', 'shackled_altar', 'paludis_survivors', 'shackled8', 'shackled_sands'];
const BRIDGES = ['shackled_knight', 'shackled_altar', 'paludis_survivors'];   // the steps between the orders and Darius: the knight at his gate, finding him in his camp, and the houses of Vicus Paludis
const TOWN = ['shackled_altar', 'paludis_survivors', 'shackled8'];   // the steps he is met on by Vicus Paludis
const GARB = ['stranger_garb_iron', 'stranger_garb_cloth', 'stranger_garb_leather'];   // the first meeting's chest piece, one of them
const DESERT = ['stranger_fort', 'codey_cape', 'codey1', 'codey3'];   // act 2: the fort he waits in cleared, then the search for Codey
const IMG = poseImage('stranger', 'stand');
const TITLE = "The Hooded Stranger";

const leave = (text = "Leave him to his work.") => ({ text, outcomes: [{ weight: 100, results: [{ type: "END_ENCOUNTER", payload: null }] }] });
const stage = (text, decisions, extra = {}) => ({ displayText: TITLE, image: IMG, text, decisions, ...extra });
// told his name at the reunion (codey_back_4): Mentoras to the player from then on
const NAME = "Mentoras";
const named = (text, decisions, extra = {}) => stage(text, decisions, { displayText: NAME, ...extra });

/** The stage he opens with, from the player's quests (and, in act 2, the desert search). */
function opening() {
    const q = gameState.quests || {};
    const active = (id) => !!(q.active && q.active[id]);
    const done = (id) => Array.isArray(q.completed) && q.completed.includes(id);
    if (active('shackled_stranger')) return 'forge';
    // the chest piece he gave the materials for comes first: until it is made, he sends you to the back
    if (GARB.some(id => active(id) && !QuestModel.checkCompletion(gameState, id))) return 'waiting_garb';
    // a save already on the search for his stone, from when it was a step: finished as it was
    if (active('shackled7')) return QuestModel.checkCompletion(gameState, 'shackled7') ? 'turnin_shackled7' : 'waiting_shackled7';
    for (const id of CHAIN.slice(1)) {
        if (done(id)) continue;
        // (the knight's and the altar's steps: a save already further on, from before these steps existed, goes straight past them)
        if (BRIDGES.includes(id) && !active(id) && CHAIN.slice(CHAIN.indexOf(id) + 1).some(x => active(x) || done(x))) continue;
        // back from the neighbours, where the player is looked over: never offered (a save from before it is past it)
        if (id === 'shackled_return') { if (active(id)) return 'turnin_shackled_return'; continue; }
        // the knight at the gate: until he is dead, only "he is still out there" (which gives the step to an old save that never had it)
        if (id === 'shackled_knight') { if (hasMilestone('arc_knight_slain')) continue; return 'knight_waits'; }
        // in his camp by Vicus Paludis (he is only ever there after the knight): what the orders meant, and, until it is settled, how to get in
        // (a save on Darius from before there was a camp is taken there first)
        // what he asks first is a report of the village (camp_ask, which a party member who never heard it is asked too); that answered, how to get in
        if (TOWN.includes(id) && active(id)) {
            if (!hasMilestone('stranger_to_altar')) return 'offer_shackled8';
            if (hasMilestone('stone_to_stranger')) return 'stone_given';
            if (hasMilestone('paludis_storm') || hasMilestone('paludis_sneak')) return active('shackled8') ? 'camp_go' : 'camp_choice';
            if (!hasMilestone('paludis_search')) return 'camp_meet';
            return lettersFound() >= PALUDIS_LETTERS ? 'quiet_met' : id === 'shackled_altar' ? 'camp_ask' : 'quiet_waiting';
        }
        // Darius dead: met in the sands, where the step is handed in (a save that handed Darius in before this step existed goes straight past it)
        if (id === 'shackled_sands') { if (active(id)) return hasMilestone('gwen_letter') ? 'sands_meet' : 'turnin_shackled8'; continue; }
        if (active(id) && QuestModel.checkCompletion(gameState, id) && QuestDefinitions[id].turnIn) return `turnin_${id}`;
        if (active(id)) return `waiting_${id}`;
        // the way to the camp, and Darius, only for someone who has faced the King's knight at his gate (story/encounters/story/arcKnight.js);
        // an old save that killed him before the scene after the fight existed is given the way here (offer_shackled8 .. give_shackled8)
        if (id === 'shackled_altar') return 'offer_shackled8';
        return `offer_${id}`;
    }
    if (!hasMilestone('darius_slain')) return 'after_darius';
    // act 2, on the new road (story/encounters/story/roadNorth.js): at his fire by the outpost's gate, until they go in together; and in the hangar, once the Maulwurf is awake
    if (newRoad()) return hasMilestone('maulwurf_awake') ? 'north_mole' : 'north_fire';
    // act 2, on the old road: the desert
    for (const id of DESERT) {
        if (done(id)) continue;
        // (a save already on the sand stalkers when the tracks came in: the tracks are behind it; one already searching for Codey when the fort
        // came in: the fort is behind it)
        if ((id === 'codey_cape' || id === 'stranger_fort') && DESERT.slice(DESERT.indexOf(id) + 1).some(x => active(x) || done(x))) continue;
        if (active(id)) return QuestModel.checkCompletion(gameState, id) ? `turnin_${id}` : `waiting_${id}`;
        // (desert_meet_2: also a save that handed Darius in before he moved to the desert; the fort cleared and handed in: on to Codey)
        if (id === 'stranger_fort') return 'desert_meet_2';
        return id === 'codey_cape' ? 'desert_meet_3' : `offer_${id}`;
    }
    // act 3, in his camp's tent by the Panzerian outpost (story/heroes.js)
    if (movedNorth()) {
        // what waited in the camp is over: the three of them together, and the council (story/encounters/story/heroesNorth.js heroes_council),
        // then act III: the outpost to take, and the hatch under it
        if (campSettled()) {
            if (!hasMilestone('council_held')) return councilOpening();
            if (hasMilestone('dig_done')) return 'dug_m';
            if (hasMilestone('maulwurf_awake')) return 'awake_m';
            if (hasMilestone('nikoli_down')) return 'below_m';
            return hasMilestone('outpost_stormed') ? 'halls_m' : 'storm_m';
        }
        const o = heroesOutcome();
        if (o === 'friends' || o === 'brothers') return 'friends_m';
        if (o === 'pursuer' && hasMilestone('pursuer_done')) return 'rescued_m';
    }
    return 'after_codey';
}

/* The steps up to this one handed in (also by a party member who never had one of them handed in), each of which gives the next (QuestDefinitions: rewards.quests) */
const behind = (...ids) => ids.map((questId) => ({ type: "COMPLETE_QUEST", payload: { questId, force: true } }));
/* How the player means to get into the governor's mansion: the world's flag for it; and the search of the houses handed in, which gives Darius (shackled8) */
const chosen = (flag, then, quest = null) => [{ weight: 100, results: [
    { type: "GRANT_MILESTONE", payload: { id: flag } },
    ...behind("shackled_knight", "shackled_altar", "paludis_survivors"),
    ...(quest ? [{ type: "START_QUEST", payload: { questId: quest } }] : []),
    { type: "ADVANCE_STAGE", payload: { stageId: then } }
] }];
/* the way in for whoever sneaks */
const CELLAR = "\"Then stay away from the doors. There is an old cellar that runs beneath the square and comes up inside the mansion. The way down is under the floor of one of the houses.\"";
const WHICH = "\"I do not know which one, only that it is somewhere in the northwest quadrant of the city. Look under the rugs.\"";
/* what the seal is on, in the governor's own words */
export const DECREE = "[in Darius the Groveler's voice] \"I, Darius, the King's advisor and governor of the southern Alterian province, hereby decree that all accursed found to have escaped the line are to be brought to Vicus Paludis, where I will interrogate them personally. All other accursed are to be brought to their designated locations, by order of the King.\"";

/* the tracks (desert_meet_4, desert_who): the player's word starts the search */
const LOOK_FOR_HIM = { text: "\"I'll look for him.\"", outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId: "codey_cape" } }, { type: "END_ENCOUNTER", payload: null }] }] };

/* The step handed in that brings the King's knight to his gate, and the journal's next step: face him */
const KNIGHT_COMES = (questId) => [
    { type: "COMPLETE_QUEST", payload: { questId } },
    { type: "GRANT_MILESTONE", payload: { id: "arc_knight_roused" } },
    { type: "START_QUEST", payload: { questId: "shackled_knight" } }
];

/* A step handed out: his words, then the player's word starts it. */
const give = (questId, text, answer = "\"I'll see it done.\"") => stage(text, [{
    text: answer,
    outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId } }, { type: "END_ENCOUNTER", payload: null }] }]
}]);

/* A step handed in: his words, its rewards, then on to what he lets slip this time. */
const turnIn = (questId, text, then, { force, ...extra } = {}) => stage(text, [{   // (`force`: talking to him is all it asked)
    text: "Continue.",
    outcomes: [{ weight: 100, results: [{ type: "COMPLETE_QUEST", payload: { questId, ...(force && { force }) } }, { type: "ADVANCE_STAGE", payload: { stageId: then } }] }]
}], extra);

/* A visit before the step is done: three stages of talk (or one), the last one lets you go. */
const waiting = (id, a, b, c) => (b ? {
    [`waiting_${id}`]: stage(a, next(`waiting_${id}_2`)),
    [`waiting_${id}_2`]: stage(b, next(`waiting_${id}_3`)),
    [`waiting_${id}_3`]: stage(c, [leave()])
} : { [`waiting_${id}`]: stage(a, [leave()]) });

/* A step he has not given yet (an old save, or a conversation left half way): he notices you, then gives it. `to` is the stage that gives it. */
const offer = (id, to = `give_${id}`) => ({
    [`offer_${id}`]: stage("\"You. I wondered when you would come back.\"", next(`offer_${id}_2`)),
    [`offer_${id}_2`]: stage("\"Listen.\"", next(to))
});

// the two who came for him, in the workshop until he has been met (generators/craftingHouseGenerator.js config.intruders)
const DREW_XP = 40;   // besides what the roll itself is worth: for a weapon drawn faster than his hand (a hard roll for anyone at the start)
const FORGE_MADMEN = ['FORGE_MADMAN', 'FORGE_MADMAN_2'];
const SHACKLES = "45, 85, 115";   // their light

/* the first meeting's last choice (meet_5): iron, cloth or leather (a chest piece's worth: ARMOR_MATERIALS, the same for every kind), to use as the
   player sees fit, and the quest to make something of it ("garb"), then the meeting ends as it always has: "find him" handed in. shackled1 waits for
   the next visit (offer_shackled1) */
const metHim = () => [
    { type: "COMPLETE_QUEST", payload: { questId: "shackled_stranger", force: true } },
    { type: "GRANT_MILESTONE", payload: { id: "stranger_met" } },   // the world's: Nikolai and Jaeger can be told of him now
    ...FORGE_MADMEN.map(objectId => ({ type: "REMOVE_STORY_NPC", payload: { objectId } }))   // the two dead in his workshop (they lie there still: cast `lies`)
];
const garb = (kind, what, questId, items) => ({
    text: `${kind}: ${what}.`,
    outcomes: [{ weight: 100, results: [
        { type: "GIVE_ITEM", payload: { items } },
        { type: "START_QUEST", payload: { questId } },
        ...metHim(),
        { type: "END_ENCOUNTER", payload: null }
    ] }]
});

// a chest piece's worth of one kind of armour's materials (items/craftingRecipeDefinitions.js ARMOR_MATERIALS.<kind>.torso), and how to make it
const gift = (kind) => [...Object.entries(ARMOR_MATERIALS[kind].torso).map(([id, qty]) => ({ id, qty })), { id: { iron: 'recipe_iron_armor', cloth: 'recipe_cloth_robe', leather: 'recipe_leather_armor' }[kind], qty: 1 }];

export const STRANGER_CHAIN = CHAIN;
export const STRANGER_DESERT = DESERT;

// Codey's own picture (the Namuh nightblade's portrait stands in for him) for the stages he is in
const CODEY_IMG = poseImage('codey', 'crossed');

export const hoodedStranger = {
    id: "hooded_stranger",
    // (Codey back: he has told the player his name)
    get title() { return hasMilestone('codey_back') ? NAME : TITLE; },
    imageSheet: "encounter_hooded_stranger",
    personal: false,   // met together: see the note at the top
    tone: "cold",
    initialStage: opening,
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: {
        stranger: { met: true, sprite: "hoodedStrangerSprite", at: [2, 0] },
        codey: { find: ["CODEY_NPC", "CODEY_NPC_RIGHT", "CODEY_NPC_WOUNDED"], sprite: "nightbladeHeroSprite", at: ["stranger", 0, -2], out: true },
        nikoli: { find: ["NIKOLI_NPC", "NIKOLI_NPC_WATCHING", "NIKOLI_NPC_REUNION"], sprite: "warlordHeroSprite", at: ["stranger", -1, 2], out: true },
        // (only in the first meeting, below)
        madman: { find: ["FORGE_MADMAN"], sprite: "madmanSprite", lies: "FORGE_MADMAN_DEAD", at: ["stranger", -2, 0], out: true },
        madman2: { find: ["FORGE_MADMAN_2"], sprite: "madmanSprite", lies: "FORGE_MADMAN_DEAD", at: ["stranger", 0, -2], out: true }
    },
    stages: {
        // ---- the first meeting: two of the shackled have come to take him back (stranger_forge, below) ----
        forge: stage("",
            next("forge_2"), { scene: { hold: 3.2, auto: true, shows: "Inside the workshop, the forge burning. A hooded man stands with a dagger in his hand. Two madmen close in on him, their shackles glowing" },
                play: [[0, "madman", "show"], [0, "madman2", "show"], [0, "camera", "on", "all"], [0, "madman", "look", "stranger"], [0, "madman2", "look", "stranger"], [0, "stranger", "look", "madman"],
                    [0.3, "madman", "glow", SHACKLES], [0.3, "madman2", "glow", SHACKLES], [0.5, "stranger", "sfx", "unsheathSwordSfx", 0.5], [1.2, "madman2", "shake", 0.5], [1.7, "stranger", "look", "madman2"], [2.3, "madman", "shake", 0.5], [2.8, "stranger", "look", "madman"]] }),
        forge_2: stage("[a sudden explosion of fast, hysterical, howling laughter] \"Hahaha! [snarling, baffled, leaning in] You don't laugh? [frantic, panting, gleeful, extremely fast] Magic make you laugh too! [shrieking, hysterical, rapid-fire cackling] Hahaha!\"",
            next("forge_3"), { displayText: "Madman", left: "none", image: { sheet: "encounter_a_disturbing_sight", col: 1, row: 0 },
                play: [[0, "camera", "on", "madman"], [0, "madman", "look", "stranger"], [0.1, "madman", "shake", 1.6], [0.2, "madman", "mark", "!"], [0.5, "madman", "hop"], [1, "madman", "hop"], [1.1, "madman2", "shake", 1], ["+0", "madman2", "hop"]] }),
        forge_3: stage("The hooded man adjusts his stance and places a hand on the hilt of his sheathed sword.", [
            { text: "Draw your weapon and help him.", outcomes: [{ weight: 100, results: [{ type: "START_BATTLE", payload: {
                enemies: [{ id: "MAD_MAN" }, { id: "MAD_MAN" }], allies: [{ id: "HOODED_STRANGER_ALLY" }], bgm: "plainsBattleBgm", noEscape: true,
                afterVictory: { encounterId: "stranger_forge_won" } } }] }] },
            { text: "Stay back and watch.", outcomes: toStage("forge_watch") }
        ], { play: [[0, "camera", "on", "all"], [0, "stranger", "look", "madman"], [0.3, "hero", "mark", "!"], ["+0", "hero", "look", "stranger"]] }),
        // he was helped (stranger_forge_won: after the fight, the two of them on the floor)
        forge_thanks: stage("[catching his breath, sincere] \"Thank you.\"",
            next("meet_5"), { play: [[0, "stranger", "look", "hero"], [0.2, "hero", "look", "stranger"]] }),
        // he was watched: he does not need help
        forge_watch: stage("", next("forge_throat"), {
            scene: { hold: 7, auto: true, shows: "The first madman runs at him from one side. He turns to face him. One cut, and it is over. He turns round to the second, coming at him from the other side, and cuts him down as well. He is not even breathing hard" },
            play: [[0, "camera", "on", "all"], [0.3, "madman", "sfx", "madmanCry", 0.6], [0.3, "madman", "run", ["stranger", 0, -1]], [0.3, "madman", "look", "stranger"], [0.3, "stranger", "look", "madman"], [1, "madman", "look", "stranger"], [1, "stranger", "look", "madman"], [1.1, "stranger", "hop"], [1.15, "stranger", "sfx", "slashSfx", 0.8], [1.2, "madman", "shake", 0.35],
                [1.5, "madman", "glow", null], [1.5, "madman", "fall"], [2.2, "madman", "sfx", "bodyDrop", 0.8],
                [2.8, "stranger", "look", "madman2"], [3.2, "madman2", "sfx", "madmanCry", 0.6], [3.2, "madman2", "run", ["stranger", 0, 1]], [3.2, "madman2", "look", "stranger"], [3.9, "madman2", "look", "stranger"], [3.9, "stranger", "look", "madman2"], [4, "stranger", "hop"], [4.05, "stranger", "sfx", "slashSfx", 0.7], [4.1, "madman2", "shake", 0.5],
                [4.5, "madman2", "glow", null], [4.5, "madman2", "fall"], [5.3, "madman2", "sfx", "bodyDrop", 0.5], [6, "stranger", "look", "hero"], [6, "stranger", "mark", "..."]] }),
        forge_throat: stage("Before you can take a step he has crossed the room, and the dagger is at your throat.", [
            { text: "\"Get off me!\"", outcomes: toStage("forge_back") },
            { text: "[DEX] Draw your weapon.", type: "skill_check", attribute: "dexterity", threshold: 15,
                successOutcomes: [{ weight: 100, results: [
                    { type: "AWARD_XP", payload: { amount: DREW_XP } },
                    { type: "ADVANCE_STAGE", payload: { stageId: "forge_drawn" } }] }],
                failureOutcomes: toStage("forge_disarm") }
        ], { play: [[0, "camera", "on", "all"], [0, "stranger", "run", "hero"], [0.5, "stranger", "sfx", "unsheathSwordSfx", 0.7], [0.6, "camera", "jolt"], [0.6, "hero", "shake", 0.5], [0.6, "hero", "mark", "!"]] }),
        // "Get off me!": one of his own, by the wrists
        forge_back: stage("", next("meet_2"), { scene: { hold: 4.2, auto: true, shows: "He looks at your eyes, then down at the shackles on your wrists. The dagger comes away, and he backs away up the room, to stand before his table again" },
            play: [[0, "stranger", "look", "hero"], [0.3, "hero", "glow", SHACKLES, 2.4], [0.9, "stranger", "mark", "!"], [2, "stranger", "back", "post"], [2.4, "stranger", "mark", "..."]] }),
        // a weapon drawn on him too slowly: he takes it off the player, and half of what health they have, and takes them for one more madman
        forge_disarm: stage("Your weapon is barely out before he has taken it from you.", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
            { type: "MODIFY_VITALS", payload: { hp: -50, isPercentageOfCurrent: true, damageType: "true", spares: true } },
            { type: "ADVANCE_STAGE", payload: { stageId: "forge_mad" } }
        ] }] }], { scene: { hold: 3, auto: true, shows: "He knocks the weapon out of your hand before it is up. Then he steps back, and waits" },
            play: [[0, "hero", "sfx", "unsheathSwordSfx", 0.8], [0.35, "stranger", "hop"], [0.4, "stranger", "sfx", "slashSfx", 0.8], [0.45, "camera", "jolt"], [1.6, "stranger", "back", "post"]] }),
        forge_mad: stage("[dry chuckle] \"You are a different kind of mad, the kind that will get us both killed.\"",
            next("forge_leave"), { play: [[0, "stranger", "look", "hero"], [0.6, "hero", "look", "stranger"]] }),
        // whoever only watched is sent away, with nothing but a warning, which is the next step of the quest (Our Neighbors) at once: no materials,
        // no chest piece to make first
        forge_leave: stage("\"If you have any sanity left, you should leave.\"",
            next("forge_neighbors"), { play: [[0, "stranger", "look", "away"]] }),
        forge_neighbors: stage("\"Lest you end up like our neighbors.\"",
            [{ text: "Leave.", outcomes: [{ weight: 100, results: [...metHim(), { type: "START_QUEST", payload: { questId: "shackled1" } }, { type: "END_ENCOUNTER", payload: null }] }] }], { play: [[0, "stranger", "look", "madman"], [1.2, "stranger", "look", "hero"]] }),
        // ... or fast enough: it is up before he can take it, and he backs off, all the way to his table; only then he speaks, impressed
        forge_drawn: stage("", next("forge_fair"), { scene: { hold: 2.2, auto: true, shows: "Your weapon is up before he can take it. He backs away up the room, to stand before his table again" },
            play: [[0, "hero", "sfx", "unsheathSwordSfx", 0.8], [0.1, "hero", "look", "stranger"], [0.2, "stranger", "mark", "!"], [0.6, "stranger", "back", "post"]] }),
        forge_fair: stage("[hmph] \"Still determined, are we? Fair enough.\"",
            next("forge_leave"), { play: [[0, "stranger", "look", "hero"], [0.1, "hero", "look", "stranger"]] }),
        // he takes the player for one more doomed man, and is sorry for it; but help he has none
        meet_2: stage("[weary chuckle] \"No lock, I take it? Neither does mine. It seems we share the same fate.\"",
            next("meet_3"), { play: [[0, "stranger", "look", "hero"]] }),
        meet_3: stage("\"Forgive me, I am rather pessimistic these days, yet we all end up laughing sooner or later.\"",
            next("forge_leave")),
        // helped (forge_thanks): he gives the materials for one chest piece of the player's choosing, and the quest to make it at his stations (the anvil, the tailor's bench)
        meet_5: stage("\"Take what you like and fashion yourself something useful in the back. My shop is your shop.\" [weary chuckle] \"It wasn't mine to begin with.\"",
            [garb("Iron", "iron ingots, fur and a recipe, for the anvil", "stranger_garb_iron", gift('iron')),
             garb("Cloth", "linen, cotton and a recipe, for the tailor's bench", "stranger_garb_cloth", gift('cloth')),
             garb("Leather", "leather, fur and a recipe, for the tailor's bench", "stranger_garb_leather", gift('leather'))], { play: [[0, "stranger", "look", "away"], [1.4, "stranger", "look", "hero"]] }),

        // ---- shackled1 (Our Neighbors): the player comes back, still determined; he sends them to meet the madmen ----
        waiting_garb: stage("\"The bench is in the back. Go on. I will still be here, sadly.\"", [leave()]),
        // the chest piece made: its quest is handed in as he greets you (it has no hand-in of its own), on the screen every greeting goes through
        offer_shackled1: stage("[hmph] \"Still determined, are we? Fair enough.\"", next("offer_shackled1_2")),
        offer_shackled1_2: stage("\"You may have escaped the line, Shackle Breaker,\" [almost mockingly] \"but what does that mean exactly?\"", [{ text: "Continue.", outcomes: [{ weight: 100, results: [
            ...GARB.map(questId => ({ type: "COMPLETE_QUEST", payload: { questId } })),
            { type: "ADVANCE_STAGE", payload: { stageId: "offer_shackled1_3" } }] }] }]),
        offer_shackled1_3: stage("\"We are not the first, you and I.\"", next("offer_shackled1_4")),
        offer_shackled1_4: stage("\"Perhaps it's time to acquaint you with our neighbors.\"", next("give_shackled1")),
        give_shackled1: give("shackled1", "\"And when you meet them,\" [pause] \"make it quick.\""),
        ...waiting('shackled1', "\"I'm not quite fond of the neighbors, though I must admit they seem overly fond of me.\""),
        turnin_shackled_return: turnIn("shackled_return", "He looks at your wrists, then at your face. Longer, this time.", "lore_shackled1", { force: true, scene: { hold: 2.6, auto: true }, play: [[0, "stranger", "look", "hero"], [0.6, "stranger", "mark", "..."], [1.4, "stranger", "walk", "hero"]] }),
        lore_shackled1: stage("\"...You are still yourself. Most are not, by now.\"", next("lore_shackled1_2")),
        lore_shackled1_2: stage("\"Strange, isn't it? How the shackles seem familiar by now.\" [pause] \"Some would even say ...comforting.\"", next("lore_shackled1_3")),
        lore_shackled1_3: stage("[dry chuckle] \"Never mind that. So you met the neighbors? Lively company, are they not?\"", next("lore_shackled1_4")),
        // the artifact: the mad speak of it, and he steers the player off it (he has the stone buried: shackled7)
        lore_shackled1_4: stage("\"Still, even the mad say true things.\" [pause] \"Just louder than most. They speak of an artifact, do they not?\"", next("lore_shackled1_5")),
        // (the plate: a stone tablet from another world. What it is, is for later: here he only curses it)
        lore_shackled1_5: stage("[with resentment] \"That cursed plate should have never been found.\"", next("lore_shackled1_6"), { play: [[0, "stranger", "look", "away"]] }),
        lore_shackled1_6: stage("\"A younger me would have sought to destroy such a thing.\" [pause] \"I have since given up on that hope.\"", next("lore_shackled1_8")),
        lore_shackled1_8: stage("\"No, what motivates me is more selfish in nature.\"", next("lore_darius")),

        // ---- shackled3: Darius, whom he wants dead (why, he does not say yet), and the mad who still obey him ----
        ...offer('shackled3', 'lore_darius'),
        lore_darius: stage("\"Darius the Groveler, perhaps you have heard of him?\"", [
            { text: "\"I know of Darius. What of him?\"", outcomes: toStage("lore_darius_7") },
            { text: "\"Darius the Groveler?\"", outcomes: toStage("lore_darius_2") }
        ], { play: [[0, "stranger", "look", "hero"]] }),
        lore_darius_2: stage("[surprised] \"You haven't heard of him? I am touched.\"", next("lore_darius_3"), { play: [[0, "stranger", "mark", "!"]] }),
        lore_darius_3: stage("\"Darius is the regional governor of this province, and the King's former lapdog.\"", next("lore_darius_4")),
        lore_darius_4: stage("\"He was originally tasked with executing all of those who showed signs of madness. But these days, he seems to only execute those who have not gone mad.\"", next("lore_darius_5")),
        lore_darius_5: stage("\"Gone shackled, they say, named for the unnatural shackles placed across the accursed's wrists.\"", next("lore_darius_6")),
        lore_darius_6: stage("\"The same shackles that bind you and I this day.\"", next("lore_darius_7"), { play: [[0, "hero", "glow", SHACKLES, 2.6], [0, "stranger", "glow", SHACKLES, 2.6]] }),
        lore_darius_7: stage("\"It is no secret that I want him dead. He has taken more from me than most.\"", next("lore_darius_who")),
        // (why he looks for Darius at all: no more than this until the King's letter, actTwo.js)
        lore_darius_who: stage("\"He is also the only lead I have. I am looking for someone.\" [pause] \"Someone important to me. If the King has them, Darius was told where.\"", next("lore_darius_8"), { play: [[0, "stranger", "look", "away"], [0.6, "stranger", "mark", "..."]] }),
        lore_darius_8: stage("He looks into your eyes for a moment.", next("lore_darius_9"), { play: [[0, "stranger", "look", "hero"], [0.5, "stranger", "mark", "..."]] }),
        lore_darius_9: stage("\"Good enough. If you too want him killed, then you will need to help me find him.\"", next("lore_darius_10")),
        // the cave is found and marked as the player comes out of the workshop (WorldManager.noticeAltarCave)
        lore_darius_10: stage("\"His followers meet in a cave on the plains, before an altar of dark stone. Who raised it, nobody can tell me.\" [pause] \"Here. I have marked it on your map.\"", next("give_shackled3"), { play: [[0, "stranger", "look", "hero"], [0.3, "hero", "mark", "..."]] }),
        give_shackled3: give("shackled3", "\"Though mad, his followers still seem to obey him blindly. You will find two of them down there. Put them down. It will be a mercy.\""),
        ...waiting('shackled3', "[solemnly] \"Curse that plate. It should never have been found.\""),

        // both of them dead: the orders one of them carried, shown to him. He wants to leave at once, and it is too late for that: the hand-in rouses
        // an Arc Knight, who stands in the gate of this workshop's yard from then on (story/encounters/story/arcKnight.js)
        turnin_shackled3: stage("\"Did you find them? What did you learn?\"", [{
            text: "Show him the orders.",
            outcomes: [{ weight: 100, results: [
                { type: "REMOVE_ITEM", payload: { itemId: "kill_orders", qty: 1, party: "all" } },   // (everyone who was in on it has a copy)
                ...KNIGHT_COMES("shackled3"),
                { type: "ADVANCE_STAGE", payload: { stageId: "lore_shackled3" } }
            ] }]
        }], { play: [[0, "stranger", "look", "hero"]] }),
        lore_shackled3: stage("", next("lore_shackled3_2"), { scene: { hold: 2.8, auto: true }, play: [[0, "hero", "walk", "stranger"], [1, "stranger", "mark", "..."], [2.2, "stranger", "mark", "!"]] }),
        lore_shackled3_2: stage("[seriously] \"Gather your things, we need to leave.\"", next("knock"), { play: [[0, "stranger", "look", "away"], [1, "stranger", "look", "hero"]] }),
        // the music cuts out with the first blow
        knock: stage("A fist pounds on the door, hard enough to shake dust from the rafters.", next("knight_at_gate"), { bgm: "none", play: [
            [0, "stranger", "sfx", "doorPound", 1], [0.1, "camera", "jolt"], [0.5, "camera", "jolt"], [0.3, "stranger", "look", "DOWN"], [0.3, "stranger", "mark", "!"], [0.4, "hero", "look", "DOWN"]
        ] }),
        knight_at_gate: stage("[with haste] \"Someone is at the door. Prepare yourself.\"", [leave("Leave.")], { bgm: "none", play: [[0.6, "stranger", "look", "hero"], [0.6, "hero", "look", "stranger"]] }),

        // ---- shackled7: his stone, no longer a step (a save already searching for it: world.strangerGrave, story/encounters/oldGravestone.js) ----
        waiting_shackled7: stage("[solemnly] \"Curse that rock. It should never have been found.\"", [leave()]),
        turnin_shackled7: stage("\"You're back, and with your sanity intact.\" [dry chuckle] \"Good enough.\"", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [
                ...KNIGHT_COMES("shackled7"),
                { type: "ADVANCE_STAGE", payload: { stageId: "lore_shackled7" } }
            ] }]
        }]),
        // the stone shown: the first he knows of it being found
        lore_shackled7: stage("", next("lore_shackled7_2"), { scene: { hold: 2.6, auto: true }, play: [[0, "hero", "walk", "stranger"], [0.8, "hero", "glow", "255, 170, 90", 2], [1.2, "stranger", "mark", "!"], [1.3, "stranger", "back", [3, 0]]] }),
        lore_shackled7_2: stage("[seriously] \"What did you find?\"", next("lore_shackled7_3")),
        lore_shackled7_3: stage("", next("lore_shackled7_4"), { scene: { hold: 3, auto: true }, play: [[0, "hero", "sfx", "obeliskHum", 0.7], [0, "hero", "glow", "255, 170, 90", 8], [1.2, "stranger", "shake", 0.6], [1.6, "stranger", "walk", "hero"]] }),
        lore_shackled7_4: stage("\"That... can't be...\"", next("knock")),

        // ---- shackled8: Darius, once you have killed the King's knight at his gate ----
        knight_waits: stage("\"He is still out there. The gate is the only way out.\"", [{ text: "Leave.", outcomes: [{ weight: 100, results: [
            { type: "START_QUEST", payload: { questId: "shackled_knight" } }, { type: "END_ENCOUNTER", payload: null }] }] }]),
        // the old saves' way to the camp (the knight killed before the scene after his fight existed: arcKnight.js fallen_m3, fallen_m4)
        ...offer('shackled8'),
        give_shackled8: stage(MUST_MOVE, next("give_shackled8_2"), { play: [[0, "stranger", "look", "away"], [1.2, "stranger", "look", "hero"]] }),
        give_shackled8_2: stage(MY_CAMP, [{ text: "\"I'll meet you there.\"", outcomes: [{ weight: 100, results: [...TO_THE_CAMP, { type: "REMOVE_STORY_NPC", payload: { objectId: "HOODED_STRANGER_NPC" } }, { type: "END_ENCOUNTER", payload: null }] }] }],
            { play: [["+0.6", "stranger", "walk", "door"]] }),
        // in the tent of his camp, by Vicus Paludis (world/paludis.js): what the orders meant, and the one who signed them. The player chooses how to go in, once and for all
        // (paludis_storm, paludis_sneak: the town stands accordingly), which hands in the search for him and gives Darius (shackled_altar's rewards start shackled8)
        camp_meet: stage("\"You made it. Good, we have much to discuss.\"", next("camp_orders"), { play: [[0, "stranger", "look", "hero"], [0.3, "hero", "walk", "stranger"]] }),
        camp_orders: stage("\"The orders you gave me called for the execution of anyone found escaping the prison convoys.\"", next("camp_seal")),
        camp_seal: stage("\"Normally I would pay no notice, except that the seal of approval was signed by Darius the Groveler himself.\"", next("camp_listen")),
        camp_listen: stage("\"Listen to this.\"", next("camp_decree"), { play: [[0.2, "stranger", "mark", "..."]] }),
        // (one stage, as long as it is: he reads it out as it stands)
        camp_decree: stage(DECREE, next("camp_why")),
        camp_why: stage("\"Which brings us to why we are here, at Vicus Paludis.\"", next("camp_city"), { play: [[0, "stranger", "look", "hero"]] }),
        camp_city: stage("\"What once was a thriving settlement is now the center of an ongoing massacre, and at the heart of such a vile place is where our target resides.\"", next("camp_ask")),
        // (first, a report of the village, and of anything in it that catches the eye: the quiet houses, story/encounters/story/paludisLetters.js)
        camp_ask: stage("\"Before we deal with him, I need to know what we are walking into.\"", next("camp_ask_2"), { play: [[0, "stranger", "look", "away"]] }),
        camp_ask_2: stage("\"Walk through the village, look inside the houses, and give me a report. Take note of anything that catches your eye.\"", [{ text: "\"I'll take a look around.\"", outcomes: [{ weight: 100, results: [
            { type: "GRANT_MILESTONE", payload: { id: "paludis_search" } }, ...behind("shackled_knight", "shackled_altar"), { type: "END_ENCOUNTER", payload: null }] }] }], { play: [[0, "stranger", "look", "hero"]] }),
        // (a visit before all six have been searched)
        quiet_waiting: stage("\"That is not much of a report. Keep looking.\"", [leave("Leave.")], { play: [[0, "stranger", "look", "hero"]] }),
        // all six searched: he has come into the town, and waits in the main street (world/paludis.js MEET)
        quiet_met: stage("\"Well? What is your report?\"", [
            { text: "\"They have all gone mad. But I found these.\"", outcomes: toStage("quiet_letters") },
            { text: "Hand him the letters.", outcomes: toStage("quiet_letters") }
        ], { play: [[0, "stranger", "look", "hero"], [0.2, "hero", "look", "stranger"]] }),
        quiet_letters: stage("He reads the letters where he stands, one after the other. At the last one he stops, and folds it up very small.", next("quiet_enough"),
            { scene: { hold: 2.4 }, play: [[0, "stranger", "walk", "hero"], [1.2, "stranger", "look", "DOWN"], [1.6, "stranger", "mark", "..."]] }),
        quiet_enough: stage("\"He was told to keep them safe.\" [quietly] \"I have read enough.\"", next("quiet_papers")),
        quiet_papers: stage("\"The King still writes to him. Whatever he wrote last, do not let it burn.\" [pause] \"I need to see it.\"", next("quiet_guards"), { play: [[0, "stranger", "look", "hero"]] }),
        quiet_guards: stage("\"The mansion is up ahead, and every blade he has left is standing in front of it.\"", next("quiet_choice"), { play: [[0, "stranger", "look", "UP"], [0.6, "hero", "look", "UP"]] }),
        quiet_choice: stage("\"Getting inside will not be easy, but I will let you choose how to proceed.\"", [
            { text: "Storm the mansion.", outcomes: chosen("paludis_storm", "quiet_go") },
            { text: "Sneak in.", outcomes: chosen("paludis_sneak", "quiet_sneak", "paludis_cellar") }
        ], { play: [[0, "stranger", "look", "hero"], [0.2, "hero", "look", "stranger"]] }),
        // (the cellar: story/encounters/story/paludisCellar.js)
        quiet_sneak: stage(CELLAR, next("quiet_sneak_2")),
        quiet_sneak_2: stage(WHICH, next("quiet_go")),
        quiet_go: stage("\"Put an end to Darius's groveling. I will find you when it is done.\"", [leave("Leave.")], { play: [["+0.6", "stranger", "walk", "off"]] }),
        // (a party member who was not there when it was settled)
        camp_choice: stage("\"Getting inside will not be easy, but I will let you choose how to proceed.\"", [
            { text: "Storm the mansion.", outcomes: chosen("paludis_storm", "camp_go") },
            { text: "Sneak in.", outcomes: chosen("paludis_sneak", "camp_sneak", "paludis_cellar") }
        ]),
        camp_sneak: stage(CELLAR, next("camp_sneak_2")),
        camp_sneak_2: stage(WHICH, next("camp_go")),
        // (and every later visit, until Darius is dead) a save that dug up his stone is asked for it
        camp_go: stage("\"Put an end to Darius's groveling. I will find you when it is done.\"", [
            { text: "Show him the stone.", conditions: [{ type: "has_item", itemId: "grave_meteorite", qty: 1 }], outcomes: toStage("waiting_shackled8_2") },
            leave("Leave.")
        ], { play: [[0, "stranger", "look", "away"], [1, "stranger", "look", "hero"]] }),
        // the stone: his plan for it. Given or kept, Darius has no part in it
        waiting_shackled8_2: stage("\"Good, do not take it out. I did not want to come here, but we need a distraction if we are to escape.\"", next("waiting_shackled8_3")),
        waiting_shackled8_3: stage("\"Give me the stone, and put an end to Darius's groveling.\"", [
            { text: "Give him the stone.", outcomes: [{ weight: 100, results: [
                { type: "REMOVE_ITEM", payload: { itemId: "grave_meteorite", qty: 1 } },
                { type: "GRANT_MILESTONE", payload: { id: "stone_to_stranger" } },
                { type: "ADVANCE_STAGE", payload: { stageId: "stone_given" } }
            ] }] },
            { text: "Keep the stone.", outcomes: [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId: "stone_given" } }] }] }
        ], { play: [[0, "stranger", "look", "away"], [1, "stranger", "look", "hero"]] }),
        // the stone given (or kept: either way it is up to you now): Darius is yours, and he goes on ahead to the desert; he leaves no word
        // behind (no note in his workshop: the player may well wonder whether he was tricked), and is next met in a desert fort's crafting
        // tent (interiorFactory.js workshopResident), where Darius is handed in to him (turnin_shackled8)
        stone_given: stage("\"Go, put an end to it. I will find you when it is done.\"", [leave("Leave.")]),
        // met in the desert by a save on its way there from before the King's letter was in the story (the others: sands_meet, below): the step handed in (and Darius, for a
        // save from before that step finished by itself), the letter read here, then on into the search for Codey
        turnin_shackled8: stage("\"So the Groveler is dead, then?\"", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [
                { type: "COMPLETE_QUEST", payload: { questId: "shackled8", force: true } },
                { type: "COMPLETE_QUEST", payload: { questId: "shackled_sands", force: true } },
                { type: "ADVANCE_STAGE", payload: { stageId: "darius_why" } }
            ] }]
        }], { ambience: "none", play: [[0, "camera", "on", "stranger"], [0.6, "hero", "walk", "stranger"]] }),
        // (the nearest he comes to saying that he meant well too, once: docs/story.md)
        darius_why: stage("\"Did he say why?\"", [{ text: "\"He thought he was saving them.\"", outcomes: toStage("darius_why_2") }]),
        darius_why_2: stage("[quietly, after a while] \"So did we all.\"", next("old_letter"), { play: [[0, "stranger", "look", "away"], [0.4, "stranger", "mark", "..."], ["+0.6", "stranger", "look", "hero"]] }),

        // (the letter that is otherwise found in Darius's sleeve: gwenLetter.js. He has been there and taken it)
        old_letter: stage("He takes a letter from his coat, creased and torn across, with the King's seal on it. He holds it out, and looks at the wall of the tent while you read.", next("old_letter_2"), { sfx: "pageTurn", sfxVolume: 0.7, play: [[0, "stranger", "look", "hero"], [1.4, "stranger", "look", "away"]] }),
        old_letter_2: stage(KINGS_LETTER, next("old_letter_3"), { displayText: "The King's Letter", image: LETTER_SHEET }),
        old_letter_3: stage(GOT_AWAY, [{ text: KNOW_HER, outcomes: toStage("old_letter_4") }, { text: "Say nothing.", outcomes: toStage("old_letter_5") }]),
        old_letter_4: stage(HER_HUSBAND, next("old_letter_5")),
        old_letter_5: stage(DONE_RUNNING, next("old_letter_6"), { play: [["+0.4", "stranger", "look", "hero"]] }),
        old_letter_6: stage(BREAK_IN, [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "gwen_letter" } }, { type: "ADVANCE_STAGE", payload: { stageId: "desert_meet_2" } }] }] }]),
        // the letter read over Darius's body (actTwo.js): they regroup here, and the step is handed in
        sands_meet: stage("\"You made it. Good.\" [pause] \"Every night we lose is one more night she is in there.\"", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [
                { type: "COMPLETE_QUEST", payload: { questId: "shackled8", force: true } },
                { type: "COMPLETE_QUEST", payload: { questId: "shackled_sands", force: true } },
                { type: "ADVANCE_STAGE", payload: { stageId: "desert_meet_2" } }
            ] }]
        }], { ambience: "none", play: [[0, "camera", "on", "stranger"], [0.2, "stranger", "look", "hero"], [0.6, "hero", "walk", "stranger"]] }),

        // ---- every step handed in, still act 1 (a party's world where the Groveler still kneels) ----
        after_darius: stage("\"Whatever he was holding back, it is loose now. You feel it in the iron.\"", next("after_darius_2")),
        after_darius_2: stage("\"I do not know what comes next. ...I rarely do. I simply hide it better than most.\"", next("after_darius_3")),
        after_darius_3: stage("\"Go carefully.\"", [leave("Leave.")]),

        // ==== act 2, the desert workshop: "The Hands That Speak" ====
        // ---- the first visit (after the hand-in, turnin_shackled8): the quiet voices, and Codey ----
        desert_meet_2: stage("\"Darius won't be missed. Nevertheless, his death will distract the realm.\"", next("desert_fort")),
        // "Unwelcome Company" (stranger_fort): the legionaries still walking the fort, every one inside its walls killed (shared/story/hunts.js), then Codey
        desert_fort: stage("[glancing at the tent flap] \"Before anything else. The legionaries out there still walk this fort as though it were theirs. They have not found me yet.\"", next("desert_fort_2"), { play: [[0, "stranger", "look", "DOWN"], [1, "stranger", "look", "hero"]] }),
        desert_fort_2: stage("\"I would rather they never do. Clear them out, every one inside these walls. Then we talk.\"", [{
            text: "\"Consider it done.\"",
            outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId: "stranger_fort" } }, { type: "END_ENCOUNTER", payload: null }] }]
        }]),
        ...waiting('stranger_fort', "[quietly] \"They are still out there. I can hear their boots.\""),
        turnin_stranger_fort: turnIn("stranger_fort", "The fort is quiet when you step back into the tent. He has heard it too.", "lore_stranger_fort", { scene: { hold: 2, auto: true }, play: [[0, "stranger", "look", "away"], [1.2, "stranger", "look", "hero"]] }),
        lore_stranger_fort: stage("\"Good.\" [pause] \"Now. The reason I came.\"", next("desert_meet_3")),
        desert_meet_3: stage("\"We will not get into the capital alone. I need someone found, a young Namuh.\"", next("desert_meet_4")),
        // the tracks from the gate to the nearest sand cave (codey_cape: WorldManager.noticeCodeyTracks), a strip of his cape in it
        desert_meet_4: stage("\"I told him to meet me here, but he has not returned. Search for him, he should not be far.\"", [
            LOOK_FOR_HIM,
            { text: "\"Who is he to you?\"", outcomes: toStage("desert_who") }
        ]),
        desert_who: stage("\"A former adversary, now a friend. It is a complicated relationship, though he has my respect.\"", [LOOK_FOR_HIM]),
        ...waiting('codey_cape', "\"He should not be far. Look outside the gate.\""),
        turnin_codey_cape: stage("You lay a strip of black cloth before him, stiff with dried blood. He studies it, then sets it down.", [{
            text: "Continue.",
            outcomes: [{ weight: 100, results: [
                { type: "REMOVE_ITEM", payload: { itemId: "codey_cape_scrap", qty: 1 } },
                { type: "COMPLETE_QUEST", payload: { questId: "codey_cape" } },
                { type: "ADVANCE_STAGE", payload: { stageId: "lore_codey_cape" } }
            ] }]
        }], { scene: { hold: 3, auto: true }, play: [[0, "hero", "walk", "stranger"], [0.9, "hero", "sfx", "pickupSound", 0.5], [1, "stranger", "mark", "!"], [1.8, "stranger", "mark", "..."]] }),
        lore_codey_cape: stage("\"Blood.\" [pause] \"Not his.\" [pause] \"And fresh.\"", next("give_codey1")),
        ...offer('codey1'),
        give_codey1: give("codey1", "\"Sand stalkers. They must be close. Find them quickly.\"", "\"I'll find him.\""),

        // ---- codey1: the sand stalkers ----
        ...waiting('codey1', "\"The stalkers. Go.\""),
        turnin_codey1: turnIn("codey1", "You tell the man of your encounter with the stalkers.", "lore_codey1", { scene: { hold: 2.4, auto: true }, play: [[0, "hero", "walk", "stranger"], [0.8, "hero", "mark", "..."], [1.6, "stranger", "mark", "?"]] }),
        lore_codey1: stage("\"So he is still hidden from us.\" [pause] [inquisitively, as if realizing something] \"Perhaps literally.\"", next("lore_codey1_2")),

        // ---- codey3: the miragewrights (and, waiting in the open sand, the Dry Kraken) ----
        // (offered later, if it was not taken then: "Listen." and on into the tales)
        ...offer('codey3', 'lore_codey1_2'),
        lore_codey1_2: stage("\"There are tales of powerful sand stalkers, miragewrights as they are called, with the power of illusion.\"", next("lore_codey1_3")),
        lore_codey1_3: stage("[dry chuckle] \"There was a time I wouldn't believe in such things, but a man will believe anything if he is desperate enough.\"", next("lore_codey1_4")),
        lore_codey1_4: stage("\"Legend has it that killing said creature will reveal the desert as it once was.\"", next("give_codey3")),
        give_codey3: give("codey3", "[dry chuckle] \"Listen to me. I'll never see him again, will I?\"", "\"You will.\""),
        ...waiting('codey3', "\"Do not trust what you see out there. I stopped trusting my eyes years ago. They have yet to notice.\""),
        // the reunion: Codey is back (the Dry Kraken is dead). The one time his grief slips out.
        // (handing it in also tells the world Codey is back: codey_back, below in codey_back's button)
        // the player has only seen the man in black, in the kraken's grip: the hooded man names him (codey_intro) before anyone calls him Codey
        turnin_codey3: turnIn("codey3", "He is on his feet before you are through the door. The man in black from the desert is already here. Neither goes to the other. They stand across the room like two soldiers deciding whether to salute.", "codey_intro", { image: CODEY_IMG, ambience: "none", scene: { hold: 3.4, auto: true },
            play: [[0, "codey", "show"], [0, "codey", "look", "stranger"], [0, "stranger", "look", "codey"], [0.6, "camera", "on", "codey"], [2.2, "camera", "on", "stranger"]] }),
        codey_intro: stage("[flatly] \"Codey.\" [pause] \"The one I sent you for. Codey.\"", next("codey_back"), { image: CODEY_IMG, play: [[0, "camera", "on", "all"], [0, "codey", "show"], [0, "stranger", "look", "codey"], ["+0.1", "codey", "look", "stranger"]] }),
        codey_back: stage("\"You took your time.\"",
            [{ text: "Continue.", outcomes: [{ weight: 100, results: [{ type: "GRANT_MILESTONE", payload: { id: "codey_back" } }, { type: "ADVANCE_STAGE", payload: { stageId: "codey_back_2" } }] }] }], { image: CODEY_IMG, play: [[0, "codey", "show"], [0, "codey", "look", "stranger"], [0.4, "codey", "sfx", "punchSfx", 0.35], [0.4, "codey", "hop"], [0.9, "codey", "sfx", "punchSfx", 0.35], [0.9, "codey", "hop"], [1.8, "stranger", "sfx", "punchSfx", 0.25], [1.8, "stranger", "hop"]] }),
        codey_back_2: stage("", next("codey_back_3"), { scene: { hold: 2.8, auto: true }, play: [[0, "camera", "on", "codey"], [0, "codey", "show"], [0.2, "codey", "mark", "anger"], [0.8, "codey", "shake", 0.8], [1.8, "codey", "look", "away"]] }),
        codey_back_3: stage("[talking to the player now] \"...You... came back!\" [pause] [annoyed] \"Unlike someone else.\"", next("codey_back_4"), { play: [[0, "stranger", "look", "hero"], ["+0", "stranger", "look", "codey"]] }),
        // his name, at last: from here on the player knows him as Mentoras (NAMED)
        codey_back_4: named("\"Thank you... I mean it...\" [uncomfortably] \"My name is Mentoras, by the way.\" [pause] \"You can call me that.\"", [{ text: "\"Mentoras. Like the name in the letter.\"", conditions: [{ type: "has_milestone", id: "gwen_letter" }], outcomes: toStage("codey_back_gwen") }, ...next("codey_back_5")], { play: [[0, "stranger", "walk", "hero"]] }),
        codey_back_gwen: named("[quietly] \"She is my wife.\" [pause] \"So now you know why I am in such a hurry.\"", next("codey_back_5"), { play: [[0, "stranger", "look", "away"], [0.6, "codey", "look", "stranger"], ["+0.4", "stranger", "look", "hero"]] }),
        // act 3 (the Kraken dead): he and Codey leave the sands for his camp by a Panzerian outpost (WorldManager.noticeMentorasCamp)
        codey_back_5: named("\"We are done with these sands. There is a Panzerian outpost in the snowy mountains. Meet me at the tent outside its walls. Look for the fire.\"",
            [{ text: "\"I'll be there.\"", outcomes: [{ weight: 100, results: [{ type: "START_QUEST", payload: { questId: "mentoras_camp" } }, { type: "END_ENCOUNTER", payload: null }] }] }]),

        // ---- afterwards ----
        after_codey: named("\"...You again. Good.\"", next("after_codey_2")),
        // act 3: with Nikolai there ("friends", "brothers"); back from the catacombs ("pursuer")
        friends_m: named("\"He cheats at cards. In three languages.\"", [leave("Leave.")]),
        rescued_m: named("\"Codey has forgiven me for being caught. I have not.\"", [leave("Leave.")]),
        // ==== act III: the council around the fire (heroesNorth.js COUNCIL_STAGES, where Nikolai speaks too), then the outpost ====
        ...COUNCIL_STAGES,
        storm_m: named("\"Before the outpost's gate, when you are ready. We will be there.\"", [leave("Leave.")]),
        halls_m: named("\"Nikolai says the lock will open. Nikolai also says he is good at cards.\"", [leave("Leave.")]),
        // on the new road: by his fire, and beside the Maulwurf
        north_fire: named("\"Sit. It is a small fire, but it is the only one on this side of the wall.\" [pause] \"When you are warm, we go in by the gate.\"", [leave("Leave.")]),
        north_mole: named("\"Rest while you can. When it moves, we move.\" [pause] \"He has given it a name. I did not ask what it was.\"", [leave("Leave.")]),
        // while the Maulwurf is woken, and after the dig (maulwurf.js)
        below_m: named("\"He has been down there an hour. I can hear him talking to it from up here. Go. Before it starts answering.\"", [leave("Leave.")]),
        awake_m: named("\"I have been in worse machines. I have been in worse company.\" [pause] \"Not both at once.\"", [leave("Leave.")]),
        dug_m: named("\"You can hear it from here, if you stop talking.\" [pause] \"So keep talking. All of you. Even Nikolai.\"", [leave("Leave.")]),
        after_codey_2: named("\"He keeps watch at the door. So do I. Between the two of us and the voices, it is getting crowded in here.\"", next("after_codey_3")),
        after_codey_3: named("\"The voices are louder these days. One of them sounds like me. It is more optimistic. I do not trust it.\"", [leave("Leave.")])
    }
};

/* The first meeting, as it is walked in on (map objects FORGE_MADMAN: triggerRadius, onArrival): the same screens, begun by one of the madmen */
const FIRST = { ...hoodedStranger.cast, stranger: { find: ["HOODED_STRANGER_NPC"], sprite: "hoodedStrangerSprite", at: [2, 0] }, madman: { met: true, sprite: "madmanSprite", lies: "FORGE_MADMAN_DEAD", at: [2, -1] } };
export const strangerForge = {
    ...hoodedStranger, id: "stranger_forge", title: TITLE, initialStage: "forge",
    cast: { ...FIRST, madman2: { find: ["FORGE_MADMAN_2"], sprite: "madmanSprite", lies: "FORGE_MADMAN_DEAD", at: [2, 1] } }
};
/* Played when the fight beside him is won (START_BATTLE afterVictory): the two of them lie where they stood */
export const strangerForgeWon = {
    ...hoodedStranger, id: "stranger_forge_won", title: TITLE, initialStage: "forge_thanks",
    cast: { ...FIRST, madman: { ...FIRST.madman, dead: true }, madman2: { find: ["FORGE_MADMAN_2"], sprite: "madmanSprite", lies: "FORGE_MADMAN_DEAD", at: [2, 1], dead: true } }
};
