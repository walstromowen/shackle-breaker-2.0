/* The siege of the outpost by Mentoras's camp ("Storm the Outpost", act III: story/encounters/story/heroesNorth.js). While it is on, every patrol whose
   home is inside the outpost's walls (story/storyAmbush.js siegeGarrisonAt: its frozen warriors and frozen trappers) is part of the garrison that
   has to be cut down to the last before its war beast comes (outpost_yard). So their scenes change:

     siege_unseen    walked up to from behind: the outpost is roused, there is no slipping past him or sending him off any more. Assassinate him
                     [DEX] (a kill all the same), fight him, or walk away for now (he is still there).
     siege_slain     the quiet kill: searched, and gone from the map.
     siege_rushed    you go for him: the fight.
     siege_turned    the assassination failed: the fight.
     siege_spotted   (the *_spots_you encounter) seen first: the fight.

   A garrison fight cannot be fled (noEscape), and the patrol leaves the map only once it is beaten (outpost_garrison_down, after the victory),
   so one that is run from or lost to is still standing there: a patrol gone from the map is a patrol killed, and the count is true
   (WorldManager.outpostGarrison). */
import { siegeGarrisonAt } from '../storyAmbush.js';

const HUMANOID = { type: "has_tag", tag: "HUMANOID" };
const toStage = (stageId) => [{ weight: 100, results: [{ type: "ADVANCE_STAGE", payload: { stageId } }] }];
const end = (results = []) => [{ weight: 100, results: [...results, { type: "END_ENCOUNTER", payload: null }] }];

/** The fight with one of the garrison: no running from it, and he is taken off the map only once he is beaten. */
export const garrisonFight = (enemyId, bgm) => [{ weight: 100, results: [
    { type: "START_BATTLE", payload: { enemies: [{ id: enemyId }], bgm, noEscape: true, afterVictory: { encounterId: "outpost_garrison_down" } } }
] }];

/** The opening stage of a patrol's encounter: its siege stage when it is one of the garrison under siege, its own otherwise. */
export const siegeOpening = (siegeStage, ownStage) => (ctx) => (siegeGarrisonAt(ctx) ? siegeStage : ownStage);

/** A patrol encounter's siege stages. `who`: { title, enemyId, bgm, images: { back, front, slain }, assassinate, threshold,
 *  currency, lootTableId } (`assassinate`: the choice in the patrol's own words). */
export function siegeStages(who) {
    const stage = (text, decisions, extra = {}) => ({ displayText: who.title, image: who.images.back, text, decisions, ...extra });
    const fight = garrisonFight(who.enemyId, who.bgm);
    return {
        siege_unseen: stage(who.unseen, [
            {
                text: who.assassinate,
                corruption: 2,   // a cruel act
                type: "skill_check",
                attribute: "dexterity",
                threshold: who.threshold,
                conditions: [HUMANOID],
                successOutcomes: toStage("siege_slain"),
                failureOutcomes: toStage("siege_turned")
            },
            { text: "Fight him.", outcomes: toStage("siege_rushed") },
            { text: "Switch party member.", type: "switch_character", conditions: [{ type: "has_other_party_members" }] },
            { text: "Walk away, for now.", outcomes: end() }
        ], { bgm: "aDisturbingSightBgm", scene: { hold: 1 }, play: [[0, "man", "look", "away"], [0.5, "man", "mark", "..."]] }),
        siege_slain: stage("", [{
            text: "Search the body.",
            outcomes: end([
                { type: "RECORD_KILL", payload: { enemyId: who.enemyId, amount: 1 } },
                { type: "MODIFY_CURRENCY", payload: { amount: who.currency } },
                { type: "ROLL_LOOT_TABLE", payload: { lootTableId: who.lootTableId, rolls: 1 } },
                { type: "DESTROY_OBJECT" }
            ])
        }], { image: who.images.slain, tone: "blood", effect: "blood", sfx: "quickStabSfx", scene: { hold: 2.8, auto: true }, play: [[0, "hero", "walk", "man"], [0.5, "hero", "hop"], [0.6, "hero", "sfx", "quickStabSfx", 0.9], [0.7, "man", "fall"], [2, "hero", "look", "man"]] }),
        siege_rushed: stage("", [{ text: "Fight.", outcomes: fight }], { image: who.images.front, tone: "blood", bgm: who.bgm, scene: { hold: 1.4, auto: true }, play: [[0, "hero", "sfx", "unsheathSwordSfx", 0.7], [0.1, "hero", "run", "man"], [0.7, "man", "look", "hero"], [0.7, "man", "mark", "!"]] }),
        siege_turned: stage("", [{ text: "Fight.", outcomes: fight }], { image: who.images.front, tone: "blood", effect: "jolt", bgm: who.bgm, scene: { hold: 1.8, auto: true }, play: [[0, "hero", "sfx", "twigSnap", 0.7], [0.4, "man", "look", "hero"], [0.4, "man", "mark", "!"], [0.9, "man", "sfx", "unsheathSwordSfx", 0.6], [1, "man", "run", "hero"]] })
    };
}

/** The `spotted` stage of a garrison patrol that sees you first, under siege. */
export const siegeSpotted = (who) => ({ displayText: "Seen", image: who.images.front, bgm: who.bgm, text: "", scene: { hold: 1.8, auto: true },
    play: [[0, "man", "look", "hero"], [0.1, "man", "mark", "!"], [0.6, "man", "sfx", "unsheathSwordSfx", 0.6], [0.7, "man", "run", "hero"], [0.9, "hero", "mark", "!"]], decisions: [{ text: "Draw your weapon.", outcomes: garrisonFight(who.enemyId, who.bgm) }] });

/* After a garrison fight is won: he is off the map for good (the battle's context is the patrol's cell), one fewer of them. */
export const outpostGarrisonDown = {
    id: "outpost_garrison_down",
    title: "The Outpost",
    imageSheet: "encounter_skirmish",
    initialStage: "down",
    // it is acted out on the map, where it happens (story/staging/staging.js)
    cast: { man: { find: ["FROZEN_TRAPPER_PATROL", "FROSTBITTEN_WARRIOR_PATROL"], sprite: "frostbittenWarriorSprite", at: [2, 0], dead: true } },
    stages: {
        down: {
            displayText: "The Garrison",
            image: { col: 3, row: 0 },
            tone: "cold",
            text: "",
            scene: { hold: 2.4, auto: true },
            play: [[0.3, "hero", "look", "man"], [1, "hero", "sfx", "unsheathSwordSfx", 0.4], [1.4, "party", "look", "UP"]],
            decisions: [{ text: "Find the next one.", outcomes: end([{ type: "DESTROY_OBJECT" }]) }]
        }
    }
};
