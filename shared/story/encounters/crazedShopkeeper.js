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

/* "Our Neighbors" (shackled1): the Hooded Stranger sends the player to the neighbours, and this one calls out to them when they are in the middle of his shop (map object
   CRAZED_SHOPKEEPER_NPC: `calls`): they stay where they are. That is one of the three met (milestone shopkeeper_asked), and his own quest begins, "Never Late"
   (shopkeepers_brother): his brother went for their magic tonics with the carriage, and has not come back (ruinedCarriage.js "brother"). Told of it he trades (`shopOpen`), and not
   before: whoever comes in earlier is sent out (`closed`). It is the tonics he misses: he keeps saying it is his brother.
   Returns the stage he opens with, or null: nothing of it now. */
const BROTHER = 'shopkeepers_brother', TONICS = 'magic_tonics';
const quest = (id) => (gameState.quests && gameState.quests.active && gameState.quests.active[id]) || null;
const done = (id) => ((gameState.quests && gameState.quests.completed) || []).includes(id);
const shopOpen = () => ActSystem.getAct() >= 2 || (!quest(BROTHER) && (done(BROTHER) || done('shackled1')));
const neighborsStage = () => {
    if (quest('shackled1') && !quest(BROTHER) && !done(BROTHER)) return 'neighbors';
    if (quest(BROTHER)) return ActSystem.hasMilestone('brother_found') ? 'brother_back' : 'neighbors_waiting';
    return shopOpen() ? null : 'closed';
};
const HIDING = { col: 0, row: 0 }, FRAYING = { col: 1, row: 0 }, GLAD = { col: 2, row: 0 };   // (behind his counter: the picture of act 1; what the want of it does to him; and what it does)
const VIOLET = '150, 110, 255';   // the light of the tonics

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
        // ---- "Our Neighbors", then "Never Late": his brother, and the tonics ----
        // the player is in the middle of the room: he calls out
        neighbors: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[high, frightened, hysterical giggling that he cannot stop] Heh... heh heh... ahahaha! [terrified] D-don't come closer! ...You're not laughing.\" [pause] \"Why aren't you laughing?\"",
            scene: { hold: 0.4 },
            play: [[0, "camera", "on", "all"], [0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 2]],
            decisions: next('neighbors_2'),
        },
        neighbors_2: {
            displayText: 'A Barred Counter', image: HIDING,
            text: "\"[whispering] My brother took the carriage to fetch the magic tonics. Days ago.\" [pause] \"He is never late. Not with those.\"",
            play: [[0, "man", "look", "away"], [0.6, "man", "shake", 1.2], ["+0", "man", "look", "hero"]],
            decisions: next('neighbors_3'),
        },
        neighbors_3: {
            displayText: 'A Barred Counter', image: FRAYING,
            text: "\"[pleading] Find the carriage. Find him.\" [pause] \"[whispering] And bring back the tonics. All of them. Count them.\"",
            play: [[0, "man", "look", "hero"], [0.2, "man", "hop"]],
            decisions: [act('"I will find him."', [grant('shopkeeper_asked'), { type: 'START_QUEST', payload: { questId: BROTHER } }, END])],
        },
        neighbors_waiting: {
            displayText: 'A Barred Counter', tone: 'cold', image: FRAYING,
            text: "\"[whispering] Where are the t...\" [pause] \"Where is my brother?\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 1.5]],
            decisions: [leave()],
        },
        // the carriage found: he hears the glass before he hears the news
        brother_back: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"You found the carriage.\" [pause] \"[whispering] You have them. I can hear the glass.\"",
            scene: { hold: 0.6 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.6, "man", "shake", 1.4]],
            decisions: [act('"Your brother is dead."', [go('brother_dead')]), act('Put the tonics on the counter.', [go('brother_tonics')])],
        },
        brother_dead: {
            displayText: 'A Barred Counter', image: FRAYING,
            text: "\"[distracted] Yes. Yes, he would be.\" [pause] \"Did any of them break?\"",
            play: [[0, "man", "look", "hero"], [0.5, "man", "shake", 0.6]],
            decisions: [act('Put the tonics on the counter.', [go('brother_tonics')])],
        },
        // he drinks the first of them where he stands
        brother_tonics: {
            displayText: 'A Barred Counter', image: FRAYING, text: '',
            scene: { hold: 4.4, auto: true, shows: 'The crate is barely on the counter before he has a bottle out of it. He turns his back to drink. Violet light runs up his arms. When he turns round again he has stopped shaking' },
            play: [[0, "hero", "sfx", "pickupSound", 0.8], [0.2, "man", "hop"], [0.7, "man", "look", "away"], [0.9, "man", "shake", 1], [1.8, "man", "sfx", "gemChime", 0.5], [1.9, "man", "glow", VIOLET, 2.2], [3.6, "man", "look", "hero"], [3.7, "man", "mark", "heart"]],
            decisions: [act('Continue.', [{ type: 'REMOVE_ITEM', payload: { itemId: TONICS, qty: 1 } }, go('brother_drinks')])],
        },
        brother_drinks: {
            displayText: 'A Barred Counter', image: GLAD,
            text: "\"[long, shaking breath] There. There it is. All of them.\" [pause] \"He was always so careful with the glass.\"",
            play: [[0, "man", "look", "hero"]],
            decisions: [act('"He was your brother."', [{ type: 'COMPLETE_QUEST', payload: { questId: BROTHER, force: true } }, go('neighbors_open')])],
        },
        neighbors_open: {
            displayText: 'A Barred Counter', image: GLAD,
            text: "\"[eerily calm] We always shared them. Half each.\" [pause] \"[pleased] I won't have to count so fast now.\" [pause] \"The shop is open.\"",
            play: [[0, "man", "look", "away"], [1.6, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave()],
        },
        // he was not sent anyone: he keeps the shop shut
        closed: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[high, frightened, hysterical giggling that he cannot stop] Ahaha... heh heh! [terrified] D-don't come closer! The shop is closed.\" [pause] \"[whispering] They will hear you. Go. Please, go.\"",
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
