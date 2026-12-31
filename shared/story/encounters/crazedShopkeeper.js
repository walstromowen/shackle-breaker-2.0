// The Crazed Shopkeeper: a village shopkeeper who stayed when everyone else went shackled or ran, and kept his shop open behind a barred
// counter in one house of each village (world/villagePlanner.js _planShopkeeper; his door is SHOPKEEPER_HOUSE_DOOR). He is terrified of
// everyone who comes in, and above all of being spoken to. Act by act (story/actSystem.js) his fear wears through into madness: act 1
// frightened, act 2 fraying, act 3 unravelling, act 4 gone over the edge and smiling. His stock grows with the acts too (items/actStock.js).
// The bracketed cues are for his voice (tools/voice/voices.json SHOPKEEPER): never shown, never read as words.
import { ActSystem } from '../actSystem.js';
import { gameState } from '../../core/gameState.js';
import { next, act, grant, go, END } from './stageKit.js';

// what his shop always has: the tools a village can't do without, and something for the wounded
export const SHOPKEEPER_ALWAYS = [{ id: 'pickaxe', qty: 1 }, { id: 'handaxe', qty: 1 }, { id: 'healing_tonic', qty: 3 }];

const trade = (text = 'Buy something.') => ({
    text,
    conditions: [{ type: 'has_tag', tag: 'HUMANOID' }],
    type: 'open_shop',
    shopId: 'crazed_shopkeeper_shop',
    shopName: 'Crazed Shopkeeper',
    actStock: 'crazed_shopkeeper',   // 6 things in act 1, then 8, 10 and 12, and better each act
    wares: SHOPKEEPER_ALWAYS.map(w => ({ ...w })),   // and these whatever the act (the rolled stock never repeats them)
});
const speak = (stageId) => ({
    text: 'Speak to him.',
    conditions: [{ type: 'has_tag', tag: 'HUMANOID' }],
    outcomes: [{ weight: 100, results: [{ type: 'ADVANCE_STAGE', payload: { stageId } }] }],
});
// (nothing is told of the leaving: the player is still in his house)
const leave = () => ({ text: 'Leave him be.', outcomes: [{ weight: 100, results: [{ type: 'END_ENCOUNTER', payload: null }] }] });
const switchMember = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };

/* "Our Neighbors" (shackled1): the Hooded Stranger sends the player next door, and the shopkeeper speaks as they come in (map object CRAZED_SHOPKEEPER_NPC: onArrival,
   `calls`). He has madmen after him, and asks the player to be rid of them: that visit done (milestone shopkeeper_asked), his own quest begins,
   "Knock, Knock" (shackled_madmen: any three madmen, wherever they are met). Told that they are dead he trades (`shopOpen`), and not before: whoever comes in
   earlier is sent out (`closed`).
   Returns the stage he opens with, or null: nothing of it now. */
const quest = (id) => (gameState.quests && gameState.quests.active && gameState.quests.active[id]) || null;
const madmenDown = () => { const q = quest('shackled_madmen'); return q ? (q.progress && q.progress.obj_shop_madmen) || 0 : -1; };
const shopOpen = () => ActSystem.getAct() >= 2 || (!quest('shackled_madmen') && ((gameState.quests && gameState.quests.completed) || []).some((id) => id === 'shackled_madmen' || id === 'shackled1'));
const neighborsStage = () => {
    if (quest('shackled1') && !ActSystem.hasMilestone('shopkeeper_asked')) return 'neighbors_in';
    const down = madmenDown();
    if (down >= 0) return down >= 3 ? 'neighbors_done' : 'neighbors_waiting';
    return quest('shackled1') ? 'neighbors_waiting' : shopOpen() ? null : 'closed';
};
const HIDING = { col: 0, row: 0 };   // (behind his counter: the picture of act 1, the only act this is played in)

export const crazedShopkeeper = {
    id: 'crazed_shopkeeper',
    title: 'The Crazed Shopkeeper',
    imageSheet: 'encounter_crazed_shopkeeper',
    // what he is like depends on how far the world has gone: one opening per act
    initialStage: () => neighborsStage() || `act${Math.min(4, Math.max(1, ActSystem.getAct()))}`,
    ambience: 'none',
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { met: true, facing: "DOWN" } },
    stages: {
        // ---- "Our Neighbors", then "Knock, Knock": the madmen he wants gone ----
        // the player has come in, and walks up the room to him, until he cries out
        neighbors_in: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING, text: '',
            scene: { hold: 0.5, auto: true, shows: 'You walk in. Someone moves behind the counter' },
            play: [[0, "camera", "on", "all"], [0, "man", "look", "away"], [0.2, "hero", "walk", ["man", 0, 3]], [0.4, "party", "walk", ["man", 0, 4]]],
            decisions: next('neighbors'),
        },
        neighbors: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[terrified] D-don't come closer! ...You're not laughing.\" [pause] \"Why aren't you laughing?\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 2]],
            decisions: next('neighbors_2'),
        },
        neighbors_2: {
            displayText: 'A Barred Counter', image: HIDING,
            text: "\"[whispering] There are three of them. They come to my door at night, and they knock, and they laugh.\" [whimpering] \"They know my name.\"",
            play: [[0, "man", "look", "away"], [0.6, "man", "shake", 1.2], ["+0", "man", "look", "hero"]],
            decisions: next('neighbors_3'),
        },
        neighbors_3: {
            displayText: 'A Barred Counter', image: HIDING,
            text: "\"[pleading] Track them down. Please. They're out there in the grass, all three. Make them stop laughing.\"",
            play: [[0, "man", "look", "hero"], [0.2, "man", "hop"]],
            decisions: [act('"I will find them."', [grant('shopkeeper_asked'), END])],
        },
        neighbors_waiting: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[whispering] There were three. I counted. I can still hear them laughing.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.2, "man", "shake", 1.5]],
            decisions: [leave()],
        },
        // the three down: his quest is handed in, and the shop is open
        neighbors_done: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"It's quiet.\" [pause] \"It is never quiet.\"",
            scene: { hold: 1 },
            play: [[0, "man", "look", "away"], [0.2, "man", "mark", "..."], [1, "man", "look", "hero"]],
            decisions: [act('Continue.', [{ type: 'COMPLETE_QUEST', payload: { questId: 'shackled_madmen' } }, go('neighbors_open')])],
        },
        neighbors_open: {
            displayText: 'A Barred Counter', image: HIDING,
            text: "[nervous laugh] \"Thank you. Thank you. Now... buy something, and go.\"",
            play: [[0, "man", "look", "hero"], [0.1, "man", "hop"]],
            decisions: [trade(), switchMember, leave()],
        },
        // nobody has rid him of them yet, and he was not sent anyone: he keeps the shop shut
        closed: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[terrified] D-don't come closer! The shop is closed.\" [pause] \"[whispering] They will hear you. Go. Please, go.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 2]],
            decisions: [leave()],
        },

        // ---- act 1: frightened ----
        act1: {
            displayText: 'A Barred Counter',
            tone: 'cold',
            image: { col: 0, row: 0 },
            text: "\"[terrified] D-don't come closer! I've got nothing... no, I've got things. Things to sell. Buy something and go.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 2]],
            decisions: [trade(), speak('act1_spoken'), switchMember, leave()],
        },
        act1_spoken: {
            displayText: 'Don\'t Talk To Me',
            image: { col: 0, row: 0 },
            text: "\"[panicked] Don't say it! They talk first, the ones off the road, all friendly, and then... [whimpering] Just buy. Please, just buy.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "hop"], [0, "man", "mark", "!"], [0.3, "man", "shake", 2]],
            decisions: [trade(), switchMember, leave()],
        },

        // ---- act 2: fraying ----
        act2: {
            displayText: 'He Has Not Slept',
            tone: 'cold',
            image: { col: 1, row: 0 },
            text: "\"[hoarse, shaking] You're real? Nod if you're real. Don't speak. Everyone's shadow is wrong now. I counted mine. [nervous laugh] Still one.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.2, "man", "mark", "?"], [0.4, "man", "shake", 1.5]],
            decisions: [trade(), speak('act2_spoken'), switchMember, leave()],
        },
        act2_spoken: {
            displayText: 'Questions Open Doors',
            image: { col: 1, row: 0 },
            text: "\"[frantic] No questions! Questions open doors. The fellow in the cellar asked questions. [shouting] I DON'T HAVE A CELLAR!\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "hop"], [0, "man", "mark", "anger"], [0.3, "man", "look", "away"], [1.4, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave()],
        },

        // ---- act 3: unravelling ----
        act3: {
            displayText: 'Tally Marks',
            tone: 'cold',
            image: { col: 3, row: 0 },
            text: "\"[too fast] Forty-one days, or four, the sun lies to me. Don't speak. I heard you through the floor. [giggles] I've better things now, off the dead. They told me they don't need them.\"",
            scene: { hold: 1 },
            play: [[0, "man", "look", "away"], [0.2, "man", "sfx", "stoneGrind", 0.3], [0.2, "man", "shake", 0.8], [1.2, "man", "look", "hero"], [1.3, "man", "mark", "?"]],
            decisions: [trade(), speak('act3_spoken'), switchMember, leave()],
        },
        act3_spoken: {
            displayText: 'Minding the Shop',
            image: { col: 3, row: 0 },
            text: "\"[eerily calm] He isn't here. He went into the walls. I'm minding the shop. [sobbing] Don't say it again. It hurts.\"",
            scene: { hold: 1 },
            play: [[0, "man", "mark", "!"], [0.1, "man", "shake", 1.2], [0.8, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave()],
        },

        // ---- act 4: over the edge ----
        act4: {
            displayText: 'Everything Is For Sale',
            tone: 'blood',
            image: { col: 2, row: 0 },
            text: "\"[manic, delighted] A customer! I was so frightened, for so long, and then the fear went out like a candle! [giggling] Everything's for sale. Do you want my teeth?\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "heart"], [0.2, "man", "hop"], [0.7, "man", "hop"], [1.2, "man", "hop"]],
            decisions: [trade(), speak('act4_spoken'), switchMember, leave()],
        },
        act4_spoken: {
            displayText: 'They Look Through the Eyes',
            image: { col: 2, row: 0 },
            text: "\"[terrified whisper] Shh. They listen through the eyes. I drew them so I'd know where they are. [laughing and sobbing] Buy something, and they'll look at you instead.\"",
            scene: { hold: 0.8 },
            play: [[0, "man", "mark", "..."], [0.8, "man", "look", "LEFT"], [1.2, "man", "look", "RIGHT"], [1.6, "man", "look", "hero"], [1.7, "man", "shake", 1.5]],
            decisions: [trade(), switchMember, leave()],
        },
    },
};
