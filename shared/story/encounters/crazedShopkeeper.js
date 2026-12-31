// The Crazed Shopkeeper: a village shopkeeper who stayed when everyone else went shackled or ran, and kept his shop open behind a barred
// counter in one house of each village (world/villagePlanner.js _planShopkeeper; his door is SHOPKEEPER_HOUSE_DOOR). He is terrified of
// everyone who comes in, and above all of being spoken to. Act by act (story/actSystem.js) his fear wears through into madness: act 1
// frightened, act 2 fraying, act 3 unravelling, act 4 gone over the edge and smiling. His stock grows with the acts too (items/actStock.js).
// The bracketed cues are for his voice (tools/voice/voices.json SHOPKEEPER): never shown, never read as words.
import { ActSystem } from '../actSystem.js';
import { gameState } from '../../core/gameState.js';
import { next, act, grant, go, END, backAway } from './stageKit.js';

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
const leave = (customActionText) => ({ text: 'Leave him be.', customActionText, outcomes: [{ weight: 100, results: [{ type: 'END_ENCOUNTER', payload: null }] }] });
const switchMember = { text: 'Switch party member.', type: 'switch_character', conditions: [{ type: 'has_other_party_members' }] };

/* "Our Neighbors" (shackled1): the Hooded Stranger sends the player to the shopkeeper next door. He has three madmen after him, and asks the player to track them
   down (milestone shopkeeper_asked, the quest's first objective; WorldManager.noticeShopMadmen then puts them in the grass round the village). He goes nowhere
   himself: the player finds and fights them, one by one (shopMadman, below). The three dead, the quest is handed in to the Stranger; he has a word of
   thanks for whoever looks in on the way. Returns the stage he opens with, or null: nothing of it now. */
const has = (id) => ActSystem.hasMilestone(id);
const madmenDown = () => { const q = gameState.quests && gameState.quests.active && gameState.quests.active.shackled1; return q ? (q.progress && q.progress.obj_kill_madmen_part_1) || 0 : -1; };
const neighborsStage = () => {
    const down = madmenDown();
    if (down < 0) return null;
    if (down >= 3) return 'neighbors_done';
    return has('shopkeeper_asked') ? 'neighbors_waiting' : 'neighbors';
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
        // ---- "Our Neighbors": the three madmen he wants gone ----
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
            decisions: [act('"I will find them."', [grant('shopkeeper_asked'), END]), trade(), switchMember, leave('You leave him behind his counter. He does not come out from it.')],
        },
        neighbors_waiting: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"[whispering] There were three. I counted. I can still hear them laughing.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.2, "man", "shake", 1.5]],
            decisions: [trade(), switchMember, leave()],
        },
        neighbors_done: {
            displayText: 'A Barred Counter', tone: 'cold', image: HIDING,
            text: "\"It's quiet.\" [pause] \"It is never quiet.\" [nervous laugh] \"Thank you. Thank you. Now... buy something, and go.\"",
            scene: { hold: 1 },
            play: [[0, "man", "look", "away"], [0.2, "man", "mark", "..."], [1, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave()],
        },

        // ---- act 1: frightened ----
        act1: {
            displayText: 'A Barred Counter',
            tone: 'cold',
            image: { col: 0, row: 0 },
            text: "\"[terrified] D-don't come closer! I've got nothing... no, I've got things. Things to sell. Buy something and go.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.2, "man", "shake", 2]],
            decisions: [trade(), speak('act1_spoken'), switchMember, leave('You back out of the door. Through the wall you hear him start to cry with relief.')],
        },
        act1_spoken: {
            displayText: 'Don\'t Talk To Me',
            image: { col: 0, row: 0 },
            text: "\"[panicked] Don't say it! They talk first, the ones off the road, all friendly, and then... [whimpering] Just buy. Please, just buy.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "hop"], [0, "man", "mark", "!"], [0.3, "man", "shake", 2]],
            decisions: [trade(), switchMember, leave('You leave him with his candle. The bar scrapes back across the door behind you.')],
        },

        // ---- act 2: fraying ----
        act2: {
            displayText: 'He Has Not Slept',
            tone: 'cold',
            image: { col: 1, row: 0 },
            text: "\"[hoarse, shaking] You're real? Nod if you're real. Don't speak. Everyone's shadow is wrong now. I counted mine. [nervous laugh] Still one.\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.2, "man", "mark", "?"], [0.4, "man", "shake", 1.5]],
            decisions: [trade(), speak('act2_spoken'), switchMember, leave('You go. Behind you he starts counting out loud.')],
        },
        act2_spoken: {
            displayText: 'Questions Open Doors',
            image: { col: 1, row: 0 },
            text: "\"[frantic] No questions! Questions open doors. The fellow in the cellar asked questions. [shouting] I DON'T HAVE A CELLAR!\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "hop"], [0, "man", "mark", "anger"], [0.3, "man", "look", "away"], [1.4, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave('You leave him with his hands still pressed to his ears.')],
        },

        // ---- act 3: unravelling ----
        act3: {
            displayText: 'Tally Marks',
            tone: 'cold',
            image: { col: 3, row: 0 },
            text: "\"[too fast] Forty-one days, or four, the sun lies to me. Don't speak. I heard you through the floor. [giggles] I've better things now, off the dead. They told me they don't need them.\"",
            scene: { hold: 1 },
            play: [[0, "man", "look", "away"], [0.2, "man", "sfx", "stoneGrind", 0.3], [0.2, "man", "shake", 0.8], [1.2, "man", "look", "hero"], [1.3, "man", "mark", "?"]],
            decisions: [trade(), speak('act3_spoken'), switchMember, leave('You leave. The scratching of the nail starts again before the door is shut.')],
        },
        act3_spoken: {
            displayText: 'Minding the Shop',
            image: { col: 3, row: 0 },
            text: "\"[eerily calm] He isn't here. He went into the walls. I'm minding the shop. [sobbing] Don't say it again. It hurts.\"",
            scene: { hold: 1 },
            play: [[0, "man", "mark", "!"], [0.1, "man", "shake", 1.2], [0.8, "man", "look", "hero"]],
            decisions: [trade(), switchMember, leave('You go quietly. He does not come up from behind the counter.')],
        },

        // ---- act 4: over the edge ----
        act4: {
            displayText: 'Everything Is For Sale',
            tone: 'blood',
            image: { col: 2, row: 0 },
            text: "\"[manic, delighted] A customer! I was so frightened, for so long, and then the fear went out like a candle! [giggling] Everything's for sale. Do you want my teeth?\"",
            scene: { hold: 0.4 },
            play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "heart"], [0.2, "man", "hop"], [0.7, "man", "hop"], [1.2, "man", "hop"]],
            decisions: [trade(), speak('act4_spoken'), switchMember, leave('You leave him smiling. He waves until the door is shut.')],
        },
        act4_spoken: {
            displayText: 'They Look Through the Eyes',
            image: { col: 2, row: 0 },
            text: "\"[terrified whisper] Shh. They listen through the eyes. I drew them so I'd know where they are. [laughing and sobbing] Buy something, and they'll look at you instead.\"",
            scene: { hold: 0.8 },
            play: [[0, "man", "mark", "..."], [0.8, "man", "look", "LEFT"], [1.2, "man", "look", "RIGHT"], [1.6, "man", "look", "hero"], [1.7, "man", "shake", 1.5]],
            decisions: [trade(), switchMember, leave('You leave. Through the door you hear him thanking the walls.')],
        },
    },
};

/* One of his three madmen (map object SHOP_MADMAN), come upon in the grass: what he says depends on how many are down already. A fight with him alone, that can be fled:
   he is counted, and off the map, only once he is beaten (patrol_down: story/hunts.js). */
const madman = (text) => ({
    displayText: 'Madman', tone: 'blood', image: { col: 1, row: 0 }, text, scene: { hold: 1 },
    play: [[0, "man", "look", "away"], [0.1, "man", "hop"], [0.5, "man", "look", "hero"], [0.5, "man", "mark", "!"], [0.6, "man", "sfx", "madmanCry", 0.5], ["+0", "man", "shake", 0.8]],
    decisions: [
        act('Draw your weapon.', [{ type: 'START_BATTLE', payload: { enemies: [{ id: 'MAD_MAN' }], fixed: true, bgm: 'plainsBattleBgm', afterVictory: { encounterId: 'patrol_down' } } }]),
        act('Back away.', [go('back_away')]),
    ],
});
export const shopMadman = {
    id: 'shop_madman',
    title: 'Our Neighbors',
    imageSheet: 'encounter_a_disturbing_sight',
    initialStage: () => ['first', 'second', 'third'][Math.min(2, Math.max(0, madmenDown()))],
    cast: { man: { met: true } },
    stages: {
        first: madman("\"[giggling] Knock, knock, shopkeeper! HE say knock until you laugh!\""),
        second: madman("\"[whispering] He hides behind his candles. HE say candles burn down.\""),
        third: madman("\"Where did the others go?\" [pause] \"[giggling] HE say they are still laughing. HE say you hear them too.\""),
        back_away: backAway({ col: 1, row: 0 }, 'Madman'),
    },
};
