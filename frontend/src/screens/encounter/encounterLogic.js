import { gameState } from "../../../../shared/core/gameState.js";
import { events } from "../../../../shared/core/eventBus.js";
import { InventorySystem } from "../../../../shared/items/inventorySystem.js";
import { PartyManager } from "../../../../shared/characters/partyManager.js";
import { ExperienceSystem } from '../../../../shared/characters/experienceSystem.js';
import { EncounterFactory } from "../../../../shared/story/encounterFactory.js";
import { DIFFICULTY_MODIFIERS } from '../../../../shared/core/constants.js';
import { rollModifier } from '../../../../shared/story/encounterRolls.js';
import { LootTableFactory } from "../../../../shared/items/lootTableFactory.js";
import { SpawnTableFactory } from "../../../../shared/battle/spawnTableFactory.js";
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { ActSystem } from '../../../../shared/story/actSystem.js';
import { EntityFactory } from '../../../../shared/characters/entityFactory.js';
import { CorruptionSystem } from '../../../../shared/characters/corruptionSystem.js';
import { rng, withoutSeed } from '../../../../shared/core/random.js';
import { Dolos } from '../../../../shared/story/dolos.js';
import { capPatrolFight, companyComes, nobodyFlees, patrolCompany, patrolEncounterIds } from '../../../../shared/world/patrols.js';
import { SCAR_TRAITS } from '../../../../shared/abilities/abilityTraits.js';
import { ENTITY_DEFINITIONS } from '../../../../shared/characters/entityDefinitions.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';
import { EncounterGains } from './encounterGains.js';
import { worldHasNamuh } from '../../../../shared/world/worldMap.js';
import { QuestDefinitions, STORY_QUESTS } from '../../../../shared/story/questDefinitions.js';
import { QuestModel } from '../../../../shared/story/questModel.js';
import { Covenants, COVENANTS } from '../../../../shared/story/covenants.js';
import { addMarker, getMarkers, removeMarker } from '../../../../shared/world/mapMarkers.js';
import { notePatrolFallen } from '../../../../shared/world/patrols.js';
import { equippedAmmo, spendAmmo } from '../../../../shared/items/ammo.js';
import { canUse, payCost } from '../../../../shared/abilities/abilityUses.js';
import { AbilityDefinitions } from '../../../../shared/abilities/abilityDefinitions.js';
import { coins } from '../../../../shared/items/shortfall.js';

/* the arrows in the bag (the items with `ammo`: hunting, broadhead, bodkin, fire, venom, frost), cheapest first */
const ARROW_IDS = Object.keys(ItemDefinitions).filter(id => ItemDefinitions[id].ammo);

/* A party of several players in one encounter (EncounterController, engine/multiplayerSocial.js): every member's browser plays it with the
   same roll (the leader's, sent with each choice: the one who started it) and the same seed, so every screen reaches the same outcome. Who a
   result is for (partyMode):
     split   shared out among the players in it: XP (the roll's too), found coin, found items (each to one player, by the shared dice)
     all     happens to each of them: anything for the "entire_party", time passing, quests and kills, and what an encounter marks
             `party: 'all'` (the exploding chest, the poison mist, the altar's smoke and light, the obelisk's bad traits)
     (none)  the active character's owner (what is aimed at {name}: a rock, a bite, a whisper, a moral choice, a good trait), or the leader
             (starting a fight, a recruit, a shop, a price, an object taken off the map). */
const LEADER_ONLY = new Set(['DESTROY_OBJECT', 'REPLACE_OBJECT', 'START_BATTLE', 'RECRUIT_CHARACTER', 'OPEN_SHOP', 'REMOVE_ITEM', 'TRIGGER_GAME_OVER']);
const ABOUT_THE_ROLLER = new Set(['ADD_TRAIT', 'REMOVE_TRAIT', 'MODIFY_CORRUPTION', 'MODIFY_VITALS', 'APPLY_STATUS_EFFECT', 'TAKE_DAMAGE', 'AWARD_XP']);
/* Whether this browser leaves a result to someone else. The active character (the one who rolls: any character in the party's line-up, the
   leader's lead to begin with, see EncounterController's switch) belongs to one player: what happens to them happens on that player's
   browser. What happens to the "entire_party" happens to every player's own party (XP included). The rest is the leader's. */
export function partyMode(type, payload = {}) {
    if (payload.party) return payload.party;
    if (type === 'AWARD_XP' || type === 'ROLL_LOOT_TABLE' || type === 'GIVE_ITEM' || type === 'ADD_ITEM') return 'split';
    if (type === 'MODIFY_CURRENCY') return (payload.amount || 0) > 0 ? 'split' : null;
    if (type === 'ADVANCE_TIME' || type === 'START_QUEST' || type === 'COMPLETE_QUEST' || type === 'RECORD_KILL') return 'all';
    if (payload.target === 'entire_party') return 'all';
    return null;
}
function notMine(type, payload) {
    const s = EncounterLogic.shared;
    const mode = partyMode(type, payload);
    if (mode === 'split' || mode === 'all') return false;   // every player's game plays it (its part of it)
    if (ABOUT_THE_ROLLER.has(type)) return !EncounterLogic.isActiveOwner();
    if (LEADER_ONLY.has(type)) return !s.isLeader;
    if (type === 'MODIFY_CURRENCY') return (payload.amount || 0) < 0 && !s.isLeader;   // a price or a theft is the leader's
    return false;
}

// The plains battle track is what encounter definitions name for "an ordinary fight". It stands in for the music of the biome the party is in
// (the cave's battle track in a cave, the desert's in the desert...). Tracks made for one scene (a boss, a creature's theme) are played as named.
const GENERIC_BATTLE_BGM = 'plainsBattleBgm';

export class EncounterLogic {
    /** The battle track to play for `bgmId`: the biome's own when `bgmId` is the generic one, else `bgmId` untouched. */
    static resolveBattleBgm(bgmId, worldManager) {
        if (bgmId !== GENERIC_BATTLE_BGM || !worldManager || !gameState.player) return bgmId;
        const biome = worldManager.getBiomeAt(gameState.player.col, gameState.player.row);
        return (biome && biome.getMusic && biome.getMusic(0, true)) || bgmId;
    }

    /** The painting of the place: its biome's, at this hour (biomeDefinitions.js battleBackgrounds). At the encounter's own cell, else where the party stands. Null: none known. */
    static placeBackground(worldManager, context = {}) {
        if (!worldManager || !worldManager.getBiomeAt) return null;
        const at = (k) => (context && context[k] !== undefined ? context[k] : (gameState.player && gameState.player[k]) || 0);
        const biome = worldManager.getBiomeAt(at('col'), at('row'));
        return (biome && biome.getBattleBackground && biome.getBattleBackground(gameState.world?.time ? gameState.world.time / 60 : 12)) || null;
    }

    /** The music of the stage on screen, when it is a real track (a stage may also call for 'none', silence): the battle that starts from it keeps it. */
    static stageBattleBgm(model) {
        const bgm = model && model.getBgm ? model.getBgm() : null;
        return bgm && bgm !== 'none' ? bgm : null;
    }

    static checkConditions(decision, context = {}) {
        if (!decision || !decision.conditions) return true;
        return decision.conditions.every(cond => {
            switch (cond.type) {
                case "has_other_party_members":
                    // a shared encounter: anyone else in the party's line-up (another player's character counts)
                    if (EncounterLogic.shared && EncounterLogic.shared.lineupSize) return EncounterLogic.shared.lineupLiving ? EncounterLogic.shared.lineupLiving() > 1 : EncounterLogic.shared.lineupSize > 1;
                    return (gameState.party?.members || []).slice(1).some(m => m && m.hp > 0);   // (one still standing: the fallen do not step forward)
                case "has_item":
                    return InventorySystem.hasItem(cond.itemId, cond.qty || 1);
                // an ability the character the encounter is about knows, and has the stamina or insight for (it costs them that: USE_ABILITY)
                case "has_ability":
                    return canUse(EncounterLogic.rollerEntity(), AbilityDefinitions[cond.abilityId]);
                // a shot takes an arrow: one in the ammo slot of the character the encounter is about, or any in the bag (SPEND_ARROW)
                case "has_arrow":
                    return !!equippedAmmo(EncounterLogic.rollerEntity()) || ARROW_IDS.some(id => InventorySystem.hasItem(id, 1));
                case "lacks_item":
                    return !InventorySystem.hasItem(cond.itemId, cond.qty || 1);
                case "has_currency":
                    return (gameState.party?.currency || 0) >= (cond.amount || 0);
                case "context_flag_set":
                    return !!context[cond.flagId];
                case "context_flag_not_set":
                    return !context[cond.flagId];
                // The acts (story/actDefinitions.js): a choice that only exists once the world has got harder, or only before
                case "act_at_least":
                    return ActSystem.getAct() >= (cond.act || 1);
                case "act_below":
                    return ActSystem.getAct() < (cond.act || 1);
                case "has_milestone":
                    return ActSystem.hasMilestone(cond.id);
                // a quest this player has handed in (the Hooded Stranger met: `shackled_stranger`), or not yet
                case "quest_completed":
                    return Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(cond.id);
                // a quest neither taken nor handed in (a giver offers it), or one being done right now
                case "quest_not_started":
                    return !(gameState.quests?.active && gameState.quests.active[cond.id]) && !(Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(cond.id));
                case "quest_active":
                    return !!(gameState.quests?.active && gameState.quests.active[cond.id]);
                case "quest_not_completed":
                    return !(Array.isArray(gameState.quests?.completed) && gameState.quests.completed.includes(cond.id));
                // (does the world being played have a Namuh at all? story/encounters/story/maulwurf.js dig_deep)
                case "world_has_namuh":
                    return worldHasNamuh();
                case "world_lacks_namuh":
                    return !worldHasNamuh();
                case "lacks_milestone":
                    return !ActSystem.hasMilestone(cond.id);
                // the place a story picked in the world (world[cond.key], "col,row": the Stranger's grave; or a list of them: the graves marked with it)
                // is where this encounter's object stands; questActive / lacksMilestone narrow it to while the story asks for it
                case "at_story_place":
                case "not_at_story_place": {
                    const placed = (gameState.world || {})[cond.key];
                    let here = (Array.isArray(placed) ? placed : [placed]).some(at => {
                        const [c, r] = String(at || '').split(',').map(Number);
                        return Number.isFinite(c) && Number.isFinite(r) && context.col === c && context.row === r;
                    });
                    if (here && cond.questActive) here = !!(gameState.quests?.active && gameState.quests.active[cond.questActive]);
                    if (here && cond.lacksMilestone) here = !ActSystem.hasMilestone(cond.lacksMilestone);
                    return cond.type === 'at_story_place' ? here : !here;
                }
                case "has_tag":
                case "has_trait": {
                    const activeCharacter = EncounterLogic.rollerEntity();
                    if (!activeCharacter) return false;
                    const targetTag = cond.tag || cond.traitId;
                    const hasTrait = activeCharacter.traits?.includes(targetTag);
                    const hasTag = activeCharacter.tags?.includes(targetTag);
                    return hasTrait || hasTag;
                }
                // a covenant (story/covenants.js) of the character the encounter is about: its own choices, as an origin has ([AMP] ...)
                case "in_covenant": {
                    const who = EncounterLogic.rollerEntity();
                    return cond.covenant ? Covenants.isMember(cond.covenant, who) : !!Covenants.of(who);
                }
                case "not_in_covenant": {
                    const who = EncounterLogic.rollerEntity();
                    return cond.covenant ? !Covenants.isMember(cond.covenant, who) : !Covenants.of(who);
                }
                // sworn to it once before (renounced since): the oath can be taken again, its gift is not given twice
                case "covenant_sworn_before":
                    return Covenants.swornBefore(cond.covenant, EncounterLogic.rollerEntity());
                case "covenant_never_sworn":
                    return !Covenants.swornBefore(cond.covenant, EncounterLogic.rollerEntity());
                case "has_any_trait": {
                    const activeCharacter = EncounterLogic.rollerEntity();
                    return !!(activeCharacter && activeCharacter.traits && activeCharacter.traits.length > 0);
                }
                default:
                    console.warn(`[EncounterLogic] Unknown condition type '${cond.type}'; treating as met.`);
                    return true;
            }
        });
    }

    /* Set while a party of players shares an encounter: { players: [ids], me, isLeader, roller: the active character's attributes (sent with each
       choice), active: { owner, idx, entity }: the line-up character the encounter is about } */
    static shared = null;

    /** How many of `qty` found items this player keeps: each item goes to one player in the encounter, picked by the shared dice. */
    static _keepOf(qty) {
        const s = EncounterLogic.shared;
        if (!s || !s.players || s.players.length < 2) return qty;
        let kept = 0;
        for (let i = 0; i < qty; i++) if (s.players[Math.floor(rng() * s.players.length)] === s.me) kept++;
        return kept;
    }

    /** This player's part of `amount` found coin: an even split, the odd coins to one player by the dice. */
    static _coinOf(amount) {
        const s = EncounterLogic.shared;
        if (!s || !s.players || s.players.length < 2 || amount <= 0) return amount;
        const each = Math.floor(amount / s.players.length);
        const odd = s.players[Math.floor(rng() * s.players.length)];
        return each + (odd === s.me ? amount - each * s.players.length : 0);
    }

    /** This player's share of `amount` XP (split evenly, rounded up so nobody gets nothing). */
    static _xpOf(amount) {
        const s = EncounterLogic.shared;
        if (!s || !s.players || s.players.length < 2) return amount;
        return Math.max(1, Math.ceil(amount / s.players.length));
    }

    /** Who of mine a result is about: in a shared encounter, one marked for everyone (partyMode 'all') lands on the active character if
     *  they are mine, else on my lead; otherwise only the active character's owner has one (activeMember). */
    static subject(payload = {}) {
        return EncounterLogic.shared && payload.party === 'all' ? EncounterLogic.myRewardee() : EncounterLogic.activeMember();
    }

    /** A shared encounter: the character of mine a reward for the whole party goes to (the active one if it is mine, else my lead). */
    static myRewardee() {
        return EncounterLogic.activeMember() || (gameState.party?.members || []).find(m => m && m.hp > 0) || null;
    }

    /** The character the encounter is about (who rolls, whose portrait shows): in a shared encounter the line-up's active character, on
     *  every screen; otherwise the party's lead. */
    static rollerEntity() {
        const s = EncounterLogic.shared;
        return (s && s.active && s.active.entity) || gameState.party?.members?.[0] || null;
    }

    /** Is the active character one of mine? (always, outside a shared encounter) */
    static isActiveOwner() {
        const s = EncounterLogic.shared;
        return !s || !s.active || s.active.owner === s.me;
    }

    /** The active character in MY party, for the results about them; null when they are another player's (their browser applies those). */
    static activeMember() {
        const s = EncounterLogic.shared;
        if (!s || !s.active) return gameState.party?.members?.[0] || null;
        return s.active.owner === s.me ? (gameState.party?.members?.[s.active.idx] || null) : null;
    }

    static calculateRoll(decision) {
        const roller = EncounterLogic.rollerEntity();
        const attributes = (EncounterLogic.shared && EncounterLogic.shared.roller) || roller?.attributes || {};
        const difficulty = gameState.difficulty || 'normal';
        // the attribute's bonus and the difficulty's (shared/story/encounterRolls.js, the one place the rule lives)
        const hasAttribute = !!(decision.attribute && decision.attribute !== 'none');
        const finalizedNightmareMod = rollModifier(hasAttribute ? (attributes[decision.attribute] || 0) : 0, difficulty, { attribute: hasAttribute });
        
        const d20 = Math.floor(rng() * 20) + 1;
        const total = d20 + finalizedNightmareMod;
        
        return {
            d20, mod: finalizedNightmareMod, total, dc: decision.threshold || 0,
            isSuccess: total >= (decision.threshold || 0), displayVal: "?"
        };
    }

    /** When the dice tick while they roll, in seconds from the click on Roll: a burst of fast ticks, then each gap a little longer than the
     *  last, so the numbers flash by and then slow down; the last time is when they land on the roll. The same on every screen. */
    static rollTickSchedule() {
        const times = [];
        let at = 0, gap = 0.05;
        for (let i = 0; i < 10; i++) { times.push(at); at += gap; }      // the burst: 10 numbers in half a second
        while (gap < 0.4) { times.push(at); gap *= 1.18; at += gap; }   // slowing down
        times.push(at);                                                  // the landing
        return times.map(t => Math.round(t * 1000) / 1000);
    }

    /** The XP a successful roll earns the one who rolled (party leader), as an AWARD_XP result; null when it is worth nothing (DC 0) */
    static rollXpResult(dc) {
        const roller = EncounterLogic.rollerEntity();
        const amount = ExperienceSystem.rollXp(roller?.level || 1, dc);
        // in a party of players the XP is split among everyone in the encounter (partyMode 'split', EncounterLogic.myRewardee)
        return amount > 0 ? { type: "AWARD_XP", payload: { amount, exact: true, target: "active_character" } } : null;
    }

    /* What happens to the party the moment a stage appears, not when its button is pressed: a stage with one way on (one decision, no roll, no
       conditions, one outcome) tells of harm or healing the player cannot avoid (the chest explodes, the axe cuts, the altar's glow), so its
       hp / stamina / insight changes and status effects land with the stage, the bars and icons changing as the words are read. The rest of
       the outcome (the stage it moves to, the end) waits for the button as before. One with a moment of its own (`at`, in seconds from the
       stage's opening: the hours of a night's rest, once the screen is dark) lands then, whatever its type. */
    static ENTRY_RESULTS = new Set(['MODIFY_VITALS', 'APPLY_STATUS_EFFECT', 'TAKE_DAMAGE']);
    static landsWithStage(r) { return EncounterLogic.ENTRY_RESULTS.has(r.type) || (r.payload && r.payload.at !== undefined); }
    static entryResults(stage) {
        const ds = (stage && stage.decisions) || [];
        if (ds.length !== 1) return [];
        const d = ds[0];
        if (d.type === 'skill_check' || (d.conditions && d.conditions.length) || (d.outcomes || []).length !== 1) return [];
        return (d.outcomes[0].results || []).filter(EncounterLogic.landsWithStage);
    }

    static selectOutcome(outcomes) {
        if (!outcomes || outcomes.length === 0) return null;
        const totalWeight = outcomes.reduce((sum, outcome) => sum + (outcome.weight || 1), 0);
        let roll = rng() * totalWeight;
        let selectedOutcome = null;
        
        for (const outcome of outcomes) {
            roll -= (outcome.weight || 1);
            if (roll <= 0) {
                selectedOutcome = outcome;
                break;
            }
        }
        return selectedOutcome || outcomes[0];
    }

   /* `gains`: what these results earn is added to it (a stage's own harm, already told apart: EncounterController._applyEntry), else to a new one */
   static resolveResults(resultsArray, model, worldManager, gains = new EncounterGains()) {
        const response = {
            messages: [],
            shouldEndEncounter: false,
            endEncounterPayload: null,
            modelChanged: false,
            newModel: null,
            stageChanged: false,
            newStageId: null,
            isGameOver: false,
            forceCharacterSwitch: false,
            isOpeningShop: false,
            isOpeningTempering: false,
            shopId: null,
            wares: [], 
            returnScene: 'encounter', // <--- ADD THIS HERE!
            gains              // XP, items, coin, levels, traits, statuses, quests: shown on one screen (encounterGains.js)
        };
        
        if (!resultsArray) return response;
        
        let generalMessages = [];   // what is told in words (an oath, a theft, corruption), not gained
        
        resultsArray.forEach(result => {
            const type = result.type;
            const payload = result.payload || {};
            if (EncounterLogic.shared && notMine(type, payload)) return;
            
            switch (type) {
                case "RECORD_KILL":
                    events.emit('ENEMY_KILLED', { 
                        enemyId: payload.enemyId, 
                        amount: payload.amount || 1 
                    });
                    break;
                case "PATROL_DEFEATED":
                    // a patrol on the map beaten, which a hunt counts (shared/story/hunts.js: quest objectives `defeat_patrol`)
                    events.emit('PATROL_DEFEATED', { objectId: payload.objectId || (model.context && model.context.objectId) || null });
                    break;
                case "GRANT_MILESTONE":
                    // A turning point of the game (story/actDefinitions.js): granting it moves the world into its next act
                    if (payload.id) ActSystem.grantMilestone(payload.id);
                    if (payload.id) QuestModel.noteMilestone(gameState, payload.id);   // a quest waiting on it (objective type 'milestone')
                    break;
                case "SET_CONTEXT_FLAG":
                    if (!model.context) model.context = {};
                    model.context[payload.flagId] = payload.value !== undefined ? payload.value : true;
                    break;
                case "ADVANCE_STAGE":
                    response.stageChanged = true;
                    response.newStageId = payload.stageId;
                    break;
                case "CHANGE_ENCOUNTER":
                    response.modelChanged = true;
                    response.newModel = EncounterFactory.create(payload.encounterId, model.context, payload.stageId);
                    break;
                // the encounter ends, and the party is somewhere else (WorldManager.travelSpot, SceneManager._travelTo)
                case "TRAVEL":
                    response.shouldEndEncounter = true;
                    response.endEncounterPayload = { travel: payload.to };
                    break;
                case "END_ENCOUNTER":
                    response.shouldEndEncounter = true;
                    response.endEncounterPayload = payload;
                    break;
                case "REPLACE_OBJECT": {
                    // the object this encounter is about becomes another, in the same cell: `{ objectId }` (the mysterious altar giving way to the hidden staircase)
                    const at = model.context;
                    if (at && at.col !== undefined && at.row !== undefined && payload.objectId) {
                        worldManager.modifyWorld(at.col, at.row, payload.objectId, at.mapId);
                        if (!at.mapId) worldManager._placeObject(at.col, at.row, payload.objectId);
                    }
                    break;
                }
                // a story character leaves, or a thing is taken, as the scene tells it: every object of that kind on this player's map goes, and nothing is
                // written into the shared world (in a party, the others' stories keep theirs). `{ objectId }` (story/encounters/story/heroesNorth.js)
                // Osric's quest: where Surgeon Garrick is (the world's, picked once: WorldManager.pickAmputatorQuarry), and a gold pin on this player's map
                case "AMPUTATOR_QUARRY": {
                    const at = worldManager && worldManager.pickAmputatorQuarry ? worldManager.pickAmputatorQuarry() : null;
                    if (at && !getMarkers().some(m => m.col === at[0] && m.row === at[1] && !m.map)) {
                        const m = addMarker(at[0], at[1], { color: 'gold' });
                        if (m) m.label = 'Surgeon Garrick';
                    }
                    if (worldManager && worldManager.refreshStoryObjects) worldManager.refreshStoryObjects();
                    break;
                }
                // swearing to a covenant (story/covenants.js): this player's own oath, breaking any other
                // the oath is the active character's own (each party member can be in a different covenant); on another player's character,
                // their browser applies it
                // the story is done with a place it picked (world[key]: the Stranger's grave, dug): this player's pin on it comes off the map, and the
                // story objects are brought up to date (the grave goes back to being nobody's)
                // A list of places (the graves marked with it): all of them, or with `here` only the one this encounter's object stands on, which
                // leaves the list
                case "CLEAR_STORY_PLACE": {
                    const w = gameState.world || {}, ctx = model.context || {};
                    const list = Array.isArray(w[payload.key]) ? w[payload.key] : [w[payload.key]];
                    const isHere = (at) => at === `${ctx.col},${ctx.row}`;
                    const gone = payload.here ? list.filter(isHere) : list;
                    if (payload.here && Array.isArray(w[payload.key])) w[payload.key] = list.filter(at => !isHere(at));
                    for (const at of gone) {
                        const [c, r] = String(at || '').split(',').map(Number);
                        for (const m of [...getMarkers()]) if (m.col === c && m.row === r && !m.map) removeMarker(m.id);
                    }
                    if (worldManager && worldManager.refreshStoryObjects) worldManager.refreshStoryObjects();
                    break;
                }
                case "JOIN_COVENANT": {
                    const who = EncounterLogic.activeMember();
                    if (who && payload.covenantId && Covenants.join(payload.covenantId, who)) generalMessages.push(`${who.name} joined the covenant: ${Covenants.label(who)}`);
                    break;
                }
                case "RENOUNCE_COVENANT": {
                    const who = EncounterLogic.activeMember();
                    const was = who && Covenants.of(who);
                    if (was && Covenants.renounce(who)) generalMessages.push(`${who.name} renounced the oath: ${COVENANTS[was].name}`);
                    break;
                }
                case "REMOVE_STORY_NPC": {
                    const objs = worldManager && worldManager.objects ? [...worldManager.objects.values()] : [];
                    for (const o of objs) if (o && o.type === payload.objectId && worldManager._unplaceObject) worldManager._unplaceObject(o.col, o.row);
                    break;
                }
                case "DESTROY_OBJECT":
                    const ctx = model.context;
                    // a wanderer (a madman, a legionary, an Arc Knight on patrol) is known by its home (the encounter's context has it: SceneManager),
                    // not by the cell it stood on when the encounter began: it is taken off wherever it walks now, and its home emptied
                    const home = ctx && Array.isArray(ctx.home) ? ctx.home : null;
                    if (home && worldManager.takeWanderer) {
                        const walker = worldManager.wandererFrom(home[0], home[1], ctx.objectId || null);
                        if (walker) worldManager.takeWanderer(walker, ctx.mapId);
                        else worldManager.modifyWorld(home[0], home[1], null, ctx.mapId);
                        const id = (walker && walker.id) || ctx.objectId;
                        if (id) notePatrolFallen(id, home[0], home[1], gameState.world.isInterior ? (gameState.world.interiorId || null) : null);
                    } else if (ctx && ctx.col !== undefined && ctx.row !== undefined) {
                        const o = worldManager.getObjectAt ? worldManager.getObjectAt(ctx.col, ctx.row) : null;
                        worldManager.modifyWorld(ctx.col, ctx.row, null, ctx.mapId);
                        // `beside`: and whoever of these ids stands on a cell next to it (the other of a pair: encounters/borderDuel.js)
                        if (payload && payload.beside && worldManager.getObjectAt) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
                            const n = worldManager.getObjectAt(ctx.col + x, ctx.row + y);
                            if (n && payload.beside.includes(n.id)) worldManager.modifyWorld(ctx.col + x, ctx.row + y, null, ctx.mapId);
                        }
                        // a patrol (a madman, a legionary, an Arc Knight, a bear) comes back when a new act begins (world/patrols.js)
                        if (o && o.id) { const home = o._home || [ctx.col, ctx.row]; notePatrolFallen(o.id, home[0], home[1], gameState.world.isInterior ? (gameState.world.interiorId || null) : null); }
                        // a wanderer (a madman, an Arc Knight on patrol) away from its home cell: the home is cleared too, or it would be made there again
                        if (o && o._home && (o._home[0] !== ctx.col || o._home[1] !== ctx.row)) worldManager.modifyWorld(o._home[0], o._home[1], null, ctx.mapId);
                    }
                    break;
                case "GIVE_ITEM":
                    let itemsToGive = [];
                    if (payload.items && Array.isArray(payload.items)) {
                        itemsToGive = [...payload.items];
                    } else if (payload.itemId) {
                        itemsToGive.push({ id: payload.itemId, qty: payload.qty || 1 });
                    }
                    itemsToGive.forEach(item => {
                        const qty = item.id ? EncounterLogic._keepOf(item.qty || 1) : 0;
                        if (item.id && qty > 0) {
                            InventorySystem.addItem(item.id, qty);
                            gains.item(item.id, qty);
                        }
                    });
                    break;
                case "START_QUEST":
                    if (payload.questId) {
                        // QuestSystem starts it (it listens for START_QUEST). A quest the party already has, or has finished, is not
                        // started again and is not announced again.
                        const questLog = gameState.quests || {};
                        const alreadyKnown = !!(questLog.active && questLog.active[payload.questId])
                            || (Array.isArray(questLog.completed) && questLog.completed.includes(payload.questId));
                        if (!alreadyKnown) {
                            events.emit('START_QUEST', { questId: payload.questId });
                            const questName = payload.questName || QuestDefinitions[payload.questId]?.name || payload.questId.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
                            gains.note(`New quest: ${questName}`, true);
                        }
                    }
                    break;
                case "COMPLETE_QUEST": {
                    // A quest turned in to the one who gave it (the Hooded Stranger): its rewards are handed out here, as the journal's COLLECT would.
                    // `force: true` counts its objectives done first (a "find him" quest, finished by the very talk that turns it in).
                    const qid = payload.questId;
                    const def = qid && QuestDefinitions[qid];
                    let quest = def && gameState.quests?.active?.[qid];
                    // a shared encounter (the Hooded Stranger, met by the party together): a step of the story the leader hands in is handed in by
                    // everyone in it, since they were there: one whose own objectives were not done, or who never had the step, too
                    const sh = EncounterLogic.shared;
                    const together = !!(sh && !sh.isLeader && def && (STORY_QUESTS.has(qid) || qid === 'shackled_stranger'));
                    if (together && !quest && !(gameState.quests?.completed || []).includes(qid)) {
                        events.emit('START_QUEST', { questId: qid });
                        quest = gameState.quests?.active?.[qid];
                    }
                    if (!quest) break;
                    if (payload.force || together) for (const o of def.objectives) quest.progress[o.id] = o.amount || 1;
                    if (!QuestModel.checkCompletion(gameState, qid)) break;
                    const r = def.rewards || {};
                    if (QuestModel.completeQuest(gameState, qid)) {
                        gains.note(`Quest complete: ${def.name}`, true);
                        gains.coin(r.currency || 0);
                        for (const it of r.items || []) gains.item(it.id, it.amount || 1);
                        events.emit('QUEST_COMPLETED', { questId: qid });
                    }
                    break;
                }
                case "ROLL_LOOT_TABLE":
                    if (payload.lootTableId) {
                        let actualTableId = payload.lootTableId;
                        if (actualTableId === "biome_default") {
                            const context = model.context || {};
                            const col = context.col !== undefined ? context.col : (gameState.player?.col || 0);
                            const row = context.row !== undefined ? context.row : (gameState.player?.row || 0);
                            const biome = worldManager.getBiomeAt(col, row);
                            if (biome && biome.defaultLootTable) {
                                actualTableId = biome.defaultLootTable;
                            } else {
                                console.warn(`No defaultLootTable found for biome at ${col},${row}.`);
                            }
                        }
                        let computedRolls = payload.rolls || 1;
                        if (payload.minRolls !== undefined && payload.maxRolls !== undefined) {
                            computedRolls = Math.floor(rng() * (payload.maxRolls - payload.minRolls + 1)) + payload.minRolls;
                        }
                        if (rng() < Dolos.effects().lootBonusChance) computedRolls += 1;   // Dolos (story/dolos.js): a gift in his respite, spoils in his gaze
                        // an encounter's reward (a chest's too) is never the common stuff: wood, stone, fibres, bones (lootTableDefinitions.js common_materials)
                        const exclude = [...(Array.isArray(payload.exclude) ? payload.exclude : payload.exclude ? [payload.exclude] : []), 'common_materials'];
                        const lootModel = LootTableFactory.generateLoot(actualTableId, computedRolls, payload.baseCurrency || 0, exclude);
                        if (lootModel.hasItems()) {
                            lootModel.items.forEach(item => {
                                const qty = EncounterLogic._keepOf(item.qty);
                                if (qty <= 0) return;
                                gains.loot(item.id, qty);
                            });
                        }
                        if (lootModel.hasCurrency()) {
                            if (typeof gameState.party.currency === 'undefined') {
                                gameState.party.currency = 0;
                            }
                            const coin = EncounterLogic._coinOf(lootModel.currency);
                            gameState.party.currency += coin;
                            gains.coin(coin);
                        }
                    }
                    break;
                case "REMOVE_ITEM":
                    InventorySystem.removeItem(payload.itemId, payload.qty || 1);
                    break;
                // a choice made with an ability (`has_ability`) was taken: the character pays for it
                case "USE_ABILITY": {
                    const who = EncounterLogic.activeMember(), def = AbilityDefinitions[payload.abilityId];
                    if (who && def) payCost(def, who);
                    break;
                }
                // an arrow shot (has_arrow): from the ammo slot of whoever shot, else the first arrows found in the bag
                case "SPEND_ARROW": {
                    if (spendAmmo(EncounterLogic.activeMember())) break;
                    const id = ARROW_IDS.find(a => InventorySystem.hasItem(a, 1));
                    if (id) InventorySystem.removeItem(id, 1);
                    break;
                }
                case "AWARD_XP":
                    const xpBase = payload.amount || 0;
                    if (xpBase <= 0) break;
                    // the amounts are written for the early game: they grow with the level like an enemy's XP does (ExperienceSystem.scaleReward)
                    if (payload.target === "entire_party") {
                        const xpAmount = EncounterLogic._xpOf(payload.exact ? Math.round(xpBase) : ExperienceSystem.scaleReward(xpBase, PartyManager.getHighestLevel()));   // a shared encounter: split
                        const top = PartyManager.getHighestLevel();
                        gameState.party?.members?.forEach(m => {
                            // whoever is behind the party's highest level gets more (ExperienceSystem.CATCH_UP_XP)
                            ExperienceSystem.addXp(m, ExperienceSystem.withCatchUp(xpAmount, m.level, top));
                        });
                    } else {
                        // a shared encounter: every player's share goes to their active character, or their lead (myRewardee)
                        const active = EncounterLogic.shared ? EncounterLogic.myRewardee() : EncounterLogic.activeMember();
                        if (active) {
                            const xpAmount = EncounterLogic._xpOf(payload.exact ? Math.round(xpBase) : ExperienceSystem.scaleReward(xpBase, active.level));
                            ExperienceSystem.addXp(active, xpAmount);
                        }
                    }
                    break;
               case "MODIFY_CURRENCY": {
                    if (typeof gameState.party.currency === 'undefined') gameState.party.currency = 0;

                    const amount = payload.amount || 0;
                    const purse = Math.max(0, gameState.party.currency);

                    if (amount >= 0) {
                        const coin = EncounterLogic._coinOf(amount);
                        gameState.party.currency = purse + coin;
                        gains.coin(coin);
                        break;
                    }

                    // A loss takes only what the party actually has, and the message reports what was really taken.
                    const demand = -amount;
                    const taken = Math.min(purse, demand);
                    gameState.party.currency = purse - taken;
                    const shortfall = demand - taken;
                    const lines = [];
                    if (taken > 0) lines.push(`Lost ${coins(taken)}!`);

                    // Optional (payload.stealItemOnShortfall): when the purse can't cover it, take the item whose value is
                    // closest to what is missing. Equipped gear isn't in the inventory, so it is never touched.
                    if (shortfall > 0 && payload.stealItemOnShortfall) {
                        const stealable = (gameState.party.inventory || []).filter(it => {
                            const id = it && (it.defId ?? (it.definition && it.definition.id));
                            const def = id && ItemDefinitions[id];
                            return def && (it.qty || 1) > 0 && !def.questItem && !def.unstealable;
                        });
                        if (stealable.length > 0) {
                            const idOf = (it) => it.defId ?? it.definition.id;
                            const gap = (it) => Math.abs((ItemDefinitions[idOf(it)].value || 0) - shortfall);
                            const best = Math.min(...stealable.map(gap));
                            const closest = stealable.filter(it => gap(it) === best);
                            const pickId = idOf(closest[Math.floor(Math.random() * closest.length)]);
                            InventorySystem.removeItem(pickId, 1);
                            const pickName = ItemDefinitions[pickId].name || pickId.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                            lines.push(`Lost ${pickName} x1!`);
                        }
                    }
                    if (lines.length === 0) lines.push("There was nothing to take.");
                    generalMessages.push(lines.join('\n'));
                    break;
                }
                case "MODIFY_VITALS":
                    const targetMembers = payload.target === "entire_party" ? (gameState.party?.members || []) : [EncounterLogic.subject(payload)].filter(Boolean);
                    targetMembers.forEach(char => {
                        let hpChange = payload.hp || 0;
                        let stamChange = payload.stamina || 0;
                        let insightChange = payload.insight || 0;
                        let isPct = payload.isPercentage || false;
                        
                        // `isPercentageOfMax: true` -- hp / stamina / insight are percentages of the character's MAX (PartyManager.modifyVitals does the sum): hp 50 heals half of their max HP
                        if (payload.isPercentageOfMax) {
                            isPct = true;
                        } else if (payload.isPercentageOfCurrent || isPct) {
                            hpChange = Math.floor(char.hp * (hpChange / 100));
                            stamChange = Math.floor(char.stamina * (stamChange / 100));
                            insightChange = Math.floor((char.insight || 0) * (insightChange / 100));
                            isPct = false;
                        }
                        if (payload.spares && !isPct) hpChange = Math.max(hpChange, 1 - (char.hp || 1));   // `spares: true`: it never kills
                        PartyManager.modifyVitals(char, hpChange, stamChange, insightChange, payload.damageType || 'true', isPct, payload.bypassDefense || false);
                    });
                    break;
                case "APPLY_STATUS_EFFECT": {
                    const effectTargets = payload.target === "entire_party" ? (gameState.party?.members || []) : [EncounterLogic.subject(payload)].filter(Boolean);
                    effectTargets.forEach(char => {
                        PartyManager.applyStatusEffect(char, payload.effectId, payload.charges);
                        gains.status(char, payload.effectId);
                    });
                    break;
                }
                case "ADD_TRAIT": {
                    // `chance` (0..1): only sometimes (encounterTraits.js). The seeded dice, so every screen in a party rolls the same
                    if (payload.chance !== undefined && payload.chance < 1 && rng() >= Dolos.traitChance(payload.traitId, payload.chance, SCAR_TRAITS)) break;   // weighed by Dolos
                    const traitTargets = payload.target === "entire_party" ? (gameState.party?.members || []) : [EncounterLogic.subject(payload)].filter(Boolean);
                    traitTargets.forEach(char => {
                        const alreadyHasTrait = char.traits && char.traits.includes(payload.traitId);
                        if (char.addTrait && !alreadyHasTrait) {
                            char.addTrait(payload.traitId);
                            gains.trait(char, payload.traitId);
                        }
                    });
                    break;
                }
                case "REMOVE_TRAIT": {
                    const removeTargets = payload.target === "entire_party" ? (gameState.party?.members || []) : [EncounterLogic.subject(payload)].filter(Boolean);
                    removeTargets.forEach(char => {
                        // { all: true } (or traitId "all") strips every trait the character has
                        if (payload.all || payload.traitId === "all") {
                            const toRemove = [...(char.traits || [])];
                            if (char.removeTrait && toRemove.length > 0) {
                                toRemove.forEach(id => char.removeTrait(id));
                                gains.lostTrait(char, null);
                            }
                            return;
                        }
                        const hasTrait = char.traits && char.traits.includes(payload.traitId);
                        if (char.removeTrait && hasTrait) {
                            char.removeTrait(payload.traitId);
                            gains.lostTrait(char, payload.traitId);
                        }
                    });
                    break;
                }
                case "START_BATTLE": {
                    // nobody is left to fight it (the same choice struck the last of them down): the party has lost already
                    if (gameState.party?.members?.length && !gameState.party.members.some(m => m && m.hp > 0)) { response.isGameOver = true; break; }
                    let enemyList = Array.isArray(payload.enemies) ? [...payload.enemies] : [];
                    const outnumber = (n) => (n > (gameState.party?.members || []).filter((m) => m && m.hp > 0).length ? -1 : 0);   // (more of them than of the party: each a level lower)
                    // whoever came to a patrol's help (world/patrols.js)
                    const onPatrol = patrolEncounterIds().has(model.id);
                    if (onPatrol && companyComes(payload)) { const more = patrolCompany(model.context); enemyList.push(...more.map((id) => ({ id, levelOffset: outnumber(1 + more.length) }))); }
                    // `gather: [map object ids]`: whoever of these is on this map fights (its character's entity), and is off it from now on (the lurkers in a house's corners).
                    if (Array.isArray(payload.gather)) {
                        const there = worldManager && worldManager.objects ? [...worldManager.objects.values()].filter((o) => o && payload.gather.includes(o.id) && o.character) : [];
                        enemyList.push(...there.map((o) => ({ id: o.character.entity, levelOffset: outnumber(there.length) })));
                        for (const o of there) worldManager.modifyWorld(o.col, o.row, null, model.context && model.context.mapId);
                    }
                    let betrayal = null;
                    // `betrayer: true`: the shackled member this encounter is about (model.context.betrayerIndex) leaves the party for good and is the enemy
                    // (shackled_betrayal.js). They fight at full health in whatever they still wear.
                    // In a party of players it can be another player's companion (context.betrayerOwner): the leader rebuilds them as the enemy and the
                    // owner's browser lets them go when the fight starts (multiplayerSocial._beginBattle). Nobody can run from a betrayal.
                    if (payload.betrayer) {
                        const members = gameState.party?.members || [];
                        const owner = model.context?.betrayerOwner;
                        let turned;
                        if (owner && owner !== multiplayerSocial.me) {
                            turned = multiplayerSocial.takeBetrayer(owner, model.context.betrayerIndex);
                            if (turned) betrayal = { owner, idx: model.context.betrayerIndex };
                        } else {
                            const named = members[model.context?.betrayerIndex];
                            turned = CorruptionSystem.turnAgainstParty(named && CorruptionSystem.isShackled(named) ? named : CorruptionSystem.pickBetrayer());
                        }
                        if (!turned) {
                            generalMessages.push("The chains hang still. Whatever stirred is gone.");
                            break;
                        }
                        model.updateContext({ betrayerName: turned.name, betrayerSprite: turned.spriteOverworld });
                        enemyList.push(turned);
                    }
                    const currentDifficulty = payload.difficulty || gameState.difficulty || 'normal';
                    if (payload.tableId) {
                        const spawnModel = SpawnTableFactory.generateBattle(payload.tableId, currentDifficulty, multiplayerSocial.partySize());
                        if (spawnModel && spawnModel.hasEnemies()) {
                            // `enemyStatuses: [id | { id, duration }]`: the table's enemies start the fight with these (Darius, when the player kept the stone)
                            const statuses = Array.isArray(payload.enemyStatuses) ? payload.enemyStatuses : null;
                            enemyList = [...enemyList, ...spawnModel.enemies.map(en => (statuses && en && typeof en === 'object' ? { ...en, startingStatuses: statuses } : en))];
                        }
                    }
                    // Dolos decides how many come (story/dolos.js): one fewer in his respite, more while he stirs or watches. A story set piece
                    // (a betrayal, a fight with allies, one there is no running from, a boss), and a patrol's, whose company was seen coming, is left as it is written.
                    {
                        const isBoss = (e) => {
                            const id = typeof e === 'string' ? e : (e && (e.id || e.templateId || (e.state && e.state.templateId)));
                            const def = id && ENTITY_DEFINITIONS[id];
                            const tags = (def && def.tags) || (e && e.state && e.state.tags) || [];
                            return tags.includes('BOSS') || !!(def && def.fallsWith);
                        };
                        enemyList = Dolos.adjustEncounterGroup(enemyList, { rand: rng, isBoss, fixed: !!(onPatrol || payload.fixed || payload.betrayer || payload.noEscape || (Array.isArray(payload.allies) && payload.allies.length)) });
                        enemyList = capPatrolFight(model.id, enemyList);   // a patrol's fight: never more than three (world/patrols.js)
                    }
                    const battleBgAsset = payload.background || EncounterLogic.placeBackground(worldManager, model.context) || 'default';
                    events.emit('START_BATTLE', {
                        enemies: enemyList, tableId: payload.tableId || null, difficulty: currentDifficulty,
                        background: battleBgAsset, weather: gameState.world?.currentWeather || 'clear',
                        context: model.context, bgm: EncounterLogic.resolveBattleBgm(payload.bgm || EncounterLogic.stageBattleBgm(model) || GENERIC_BATTLE_BGM, worldManager),   // the fight's own track, else the music already playing on the stage that led here (so it carries into the battle unbroken), else the biome's battle music
                        // `afterVictory: { encounterId }` plays that encounter when the fight is won, before the overworld (the end of Darius)
                        afterVictory: payload.afterVictory || null,
                        // `allies: [{ id, levelOffset }]`: who fights beside the party this once (Nikolai), built by the SceneManager at the party's level
                        allies: Array.isArray(payload.allies) ? payload.allies : null,
                        // `allySlots: n`: only n of them on the field at once, the rest in reserve (the Skirmish: a whole squad at your side)
                        allySlots: Number.isInteger(payload.allySlots) ? payload.allySlots : null,
                        noEscape: !!(payload.betrayer || payload.noEscape) || nobodyFlees(model.id), betrayal,   // (nobody gets away from a patrol, or from an enemy standing on the map)
                    });
                    break;
                }
                case "RECRUIT_CHARACTER": {
                    // A creature or person who joins the party: { entityId, overrides }. (This handler went missing in the encounter refactor, so
                    // every recruit -- the mutt, the snow leopard, the legionary, the madman -- silently did nothing.) The newcomer arrives rested,
                    // loses the enemy-only level edge, joins at the party's average level (PartyManager.recruit), and the player is told; a full party (6)
                    // leaves them behind.
                    const recruit = PartyManager.recruit(payload.entityId, payload.overrides || {});
                    if (recruit) {
                        gains.note(`${recruit.name} joined your party at level ${recruit.level}!`);
                    } else {
                        generalMessages.push(`Your party is full. There is no room for another companion.`);
                    }
                    break;
                }
                case "ADVANCE_TIME":
                    if (gameState.world && typeof gameState.world.time !== 'undefined') {
                        const minutesToAdvance = (payload.hours || 0) * 60 + (payload.minutes || 0);
                        gameState.world.time += minutesToAdvance;
                        while (gameState.world.time >= (24 * 60)) {
                            gameState.world.time -= (24 * 60);
                            gameState.world.day = (gameState.world.day || 1) + 1;
                        }
                        if (gameState.world.currentWeather) {
                            gameState.world.currentWeather.timeRemaining -= (minutesToAdvance / 60);
                        }
                        // a shared encounter: every player's clock moves (they all play this result); the host keeps the world's clock, so when
                        // the host is not in this encounter the leader tells them (multiplayerSession: time_add)
                        // a night's rest out in the open (a bonfire): where a beaten party wakes (SceneManager GAME_OVER)
                        if (minutesToAdvance >= 4 * 60 && !gameState.world.isInterior && gameState.player) {
                            gameState.player.respawn = { col: gameState.player.col, row: gameState.player.row };
                        }
                        const sh = EncounterLogic.shared;
                        if (sh && sh.isLeader && EncounterLogic.onSharedTime) EncounterLogic.onSharedTime(minutesToAdvance, sh.players);
                        if (payload.hours) {
                            response.messages.push(`${payload.hours} hours have passed.`);
                        } else if (payload.minutes) {
                            response.messages.push(`${payload.minutes} minutes have passed.`);
                        }
                    }
                    break;
                case "TAKE_DAMAGE":
                    events.emit("TAKE_DAMAGE", payload);
                    break;
                case "MODIFY_CORRUPTION": {
                    // { amount, target: 'active_character' (the leader, the default) | 'entire_party' }: cruel or magical choices add, kind ones take away (CorruptionSystem).
                    // Reaching the top shackles the character (down, like a fainted one): another member steps to the front, and with nobody left standing it is the end.
                    const members = gameState.party?.members || [];
                    const targets = payload.target === 'entire_party' ? [...members] : [EncounterLogic.subject(payload)].filter(Boolean);
                    targets.filter(Boolean).forEach(char => {
                        const change = CorruptionSystem.change(char, payload.amount || 0);
                        // Until the story reveals corruption (act 2) it builds quietly: nothing is said about it
                        if (CorruptionSystem.isRevealed()) {
                            if (change.amount > 0) generalMessages.push(`${char.name} feels the darkness take hold. (Corruption +${change.amount}%)`);
                            else if (change.amount < 0) generalMessages.push(`${char.name} feels a weight lift. (Corruption ${change.amount}%)`);
                        }
                        change.messages.forEach(line => generalMessages.push(line));
                        if (change.shackled) {
                            PartyManager.ensureLivingLeader();
                            if (!members.some(m => m.hp > 0)) response.isGameOver = true;
                        }
                    });
                    break;
                }

              case "OPEN_TEMPERING":
                response.isOpeningTempering = true;
                break;

              case "OPEN_SHOP":
                response.isOpeningShop = true;
                response.shopId = payload.shopId;
                response.encounterInstanceId = model.instanceId;
                // We generate the wares from the loot table every time the outcome is rolled.
                // We NO LONGER cache this in model.context.shopWares. 
                // ShopLogic will use the encounterInstanceId to ignore these new rolls 
                // if the player is just re-opening the shop during the same visit.
                let resolvedWares = payload.wares ? [...payload.wares] : [];
                
                if (payload.lootTableId) {
                    const rolls = payload.rolls || 5;
                    // a shop's wares are the leader's alone: rolled off the shared dice, so the others' dice stay in step
                    const lootModel = withoutSeed(() => LootTableFactory.generateLoot(payload.lootTableId, rolls));
                    if (lootModel.hasItems()) {
                        const generatedWares = lootModel.items.map(item => ({
                            id: item.id,
                            qty: item.qty
                        }));
                        resolvedWares = [...resolvedWares, ...generatedWares];
                    }
                }
                
                response.wares = resolvedWares;
                break;
                default:
                    events.emit(type, payload);
                    break;
            }
        });
        
        response.messages.push(...generalMessages);
        return response;
    }
}
