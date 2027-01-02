// frontend/src/engine/saveManager.js
//
// Turns the live `gameState` into a plain-JSON save and back again.
//
//   const save = SaveManager.createSnapshot();   // a plain object, safe to JSON.stringify / send to a server
//   SaveManager.applySnapshot(save);             // puts it back into `gameState` (in place; the gameState object itself is never replaced)
//
// WHERE a save lives is a separate, swappable thing: the SaveStore (see LocalSaveStore below). Every store method returns a Promise so a
// cloud store (login + server) can replace the local one without touching the game code:
//
//   SaveManager.setStore(myCloudStore);
//
// What is saved: the seed and difficulty, quests, the player's position / hotbar / world buffs, the world (time, day, weather, every change the
// player made to the map), the party (entities with gear, traits and status effects), the inventory (with item levels), currency, recipes, shops.
// What is NOT saved (rebuilt fresh on load): an encounter or battle in progress, open menus, toasts. Saves are made from the overworld or
// from inside a house / cave (see canSaveNow), never mid-encounter, so none of that transient state ever needs restoring.

import { gameState } from '../../../shared/core/gameState.js';
import { ActSystem } from '../../../shared/story/actSystem.js';
import { Covenants } from '../../../shared/story/covenants.js';
import { retireQuests } from '../../../shared/story/questSystem.js';
import { EntityModel } from '../../../shared/characters/entityModel.js';
import { ItemFactory } from '../../../shared/items/itemFactory.js';
import { InventorySystem } from '../../../shared/items/inventorySystem.js';
import { StatusEffectFactory } from '../../../shared/abilities/statusEffectFactory.js';
import { WeatherFactory } from '../../../shared/world/weatherFactory.js';

const SAVE_FORMAT = 'shackle-breaker-save';

/* Bump this when the saved shape changes and add a migration below, so saves from older builds keep loading. */
const SAVE_VERSION = 3;

/* MIGRATIONS[n] upgrades the `data` of a version-n save to version n + 1. Example for the day it is needed:
     MIGRATIONS[1] = (data) => { data.party.somethingNew = 0; return data; };                                                            */
const MIGRATIONS = {
    // v1 -> v2: the Bandage item was replaced by the Healing Herb. Every "bandage" in the save (inventory, hotbar, quest rewards) becomes "healing_herb".
    1: (data) => renameStrings(data, { bandage: 'healing_herb' }),
    // v2 -> v3: Insights are no longer held weapons but read (abilities/insights.js). An Insight a member held becomes their rank in its element (its
    // level), at no corruption: they had it already. One carried at level n becomes n Insights to read (the copies its upgrades used up).
    2: (data) => migrateInsights(data)
};

const INSIGHT_ELEMENT = {
    insight_of_fire: 'fire', insight_of_water: 'water', insight_of_earth: 'earth', insight_of_lightning: 'lightning', insight_of_ice: 'ice',
    insight_of_wind: 'wind', insight_of_arcane: 'arcane', insight_of_light: 'light', insight_of_darkness: 'dark'
};

/* Before the Glowing Meteorite (grave_meteorite) existed, the marked grave gave a plain Fallen Meteorite and the Darius quest asked for that.
   A save that dug it up and has not yet given it to the hooded man or finished Darius gets one of its Fallen Meteorites turned into the
   quest stone, so the quest still has its stone. */
export function migrateGraveStone(state) {
    const inv = state.party && state.party.inventory;
    if (!Array.isArray(inv) || inv.some(it => it && it.defId === 'grave_meteorite')) return false;
    if (!ActSystem.hasMilestone('stranger_stone_dug', state) || ActSystem.hasMilestone('stone_to_stranger', state)) return false;
    if (((state.quests && state.quests.completed) || []).includes('shackled8')) return false;
    const i = inv.findIndex(it => it && it.defId === 'meteorite');
    if (i < 0) return false;
    if ((inv[i].qty || 1) > 1) inv[i].qty -= 1; else inv.splice(i, 1);
    inv.push(ItemFactory.createItem('grave_meteorite'));
    return true;
}

function migrateInsights(data) {
    const idOf = (item) => (typeof item === 'string' ? item : item && item.defId);
    const asCopies = (list) => {
        const out = [];
        const counts = {};
        for (const item of list || []) {
            const id = idOf(item);
            if (INSIGHT_ELEMENT[id]) counts[id] = (counts[id] || 0) + (typeof item === 'object' ? Math.max(1, item.level || 1) * Math.max(1, item.qty || 1) : 1);
            else out.push(item);
        }
        for (const [id, qty] of Object.entries(counts)) out.push({ defId: id, qty, level: 1 });
        return out;
    };
    for (const m of (data.party && data.party.members) || []) {
        const insights = { ...(m.insights || {}) };
        for (const [slot, item] of Object.entries(m.equipment || {})) {
            const el = INSIGHT_ELEMENT[idOf(item)];
            if (!el) continue;
            insights[el] = Math.max(insights[el] || 0, Math.min(5, (typeof item === 'object' && item.level) || 1));
            m.equipment[slot] = null;
        }
        if (Object.keys(insights).length) m.insights = insights;
        if (Array.isArray(m.inventory)) m.inventory = asCopies(m.inventory);
    }
    if (data.party && Array.isArray(data.party.inventory)) data.party.inventory = asCopies(data.party.inventory);
    return data;
}

function renameStrings(node, map) {
    if (typeof node === 'string') return Object.prototype.hasOwnProperty.call(map, node) ? map[node] : node;
    if (Array.isArray(node)) return node.map(v => renameStrings(v, map));
    if (node && typeof node === 'object') {
        const out = {};
        for (const k of Object.keys(node)) out[k] = renameStrings(node[k], map);
        return out;
    }
    return node;
}

export const AUTOSAVE_SLOT = 'autosave';
export const BACKUP_SLOT = 'previous';   // the autosave that a New Game (or loading another save) replaced, so starting over never destroys progress for good

// Manual saves: any number of named slots, 's-' + a short id (the server accepts a-z, 0-9, '-' and '_', up to 32 characters)
export const MANUAL_SLOT_PREFIX = 's-';
export const MAX_MANUAL_SAVES = 15;          // the server keeps at most 20 slots per player (MAX_SAVES_PER_USER): these 15 + autosave + previous
export const MAX_SAVE_NAME = 30;
export const SAVE_NAME_KEY_PATTERN = /^[A-Za-z0-9 '\-_.,!:()#&]$/;   // keys the name box accepts while typing

export const isManualSlot = (slot) => typeof slot === 'string' && slot.startsWith(MANUAL_SLOT_PREFIX);

/** Tidies a name typed by the player: only the characters the name box allows, single spaces, trimmed, at most MAX_SAVE_NAME. */
export function cleanSaveName(name) {
    return String(name ?? '')
        .replace(/[^A-Za-z0-9 '\-_.,!:()#&]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_SAVE_NAME)
        .trim();
}

function newManualSlotId(taken) {
    let id;
    do {
        id = MANUAL_SLOT_PREFIX + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
    } while (taken.includes(id));
    return id;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------------------------------------

const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

/* Replaces the contents of `target` with `source` without replacing the object itself (other modules hold references to it). */
function replaceContents(target, source) {
    for (const key of Object.keys(target)) delete target[key];
    Object.assign(target, source);
}

function serializeStatusEffect(effect) {
    // A StatusEffectModel carries its whole definition (and who inflicted it, which leads back to an entity): save only what changes.
    return { id: effect.id, charges: effect.charges, stacks: effect.stacks || 1, turnsActive: effect.turnsActive || 0 };
}

export function serializeEntity(entity) {
    const state = { ...entity.state, statusEffects: (entity.state.statusEffects || []).map(serializeStatusEffect) };
    // JSON.stringify calls ItemModel.toJSON() for the equipped / carried items.
    const saved = clone(state);
    saved.templateId = entity.templateId || state.templateId || null;
    saved.definitionKey = entity.definitionKey || state.definitionKey || saved.templateId;
    return saved;
}

export function hydrateItem(saved) {
    if (!saved || !saved.defId) return null;
    return ItemFactory.createItem(saved.defId, saved);   // null (and a warning) if the item no longer exists in this build
}

/* An entity's gear / carried items are ItemModels, OR plain item-id strings: a companion defined in entityDefinitions.js with
   `equipment: { mainHand: "shortsword" }` keeps the string until a battle turns it into an item (see CombatantModel). Strings are kept as they are. */
function hydrateGear(value) {
    return typeof value === 'string' ? value : hydrateItem(value);
}

export function hydrateEntity(saved) {
    const state = clone(saved);

    // Gear and carried items go back to real ItemModels (an item that no longer exists in this build is dropped, not fatal).
    const equipment = {};
    for (const [slot, item] of Object.entries(state.equipment || {})) {
        equipment[slot] = hydrateGear(item);
    }
    state.equipment = equipment;
    state.inventory = (state.inventory || []).map(hydrateGear).filter(Boolean);

    const savedEffects = state.statusEffects || [];
    state.statusEffects = [];

    const entity = new EntityModel(state);

    // Properties EntityFactory sets on the model itself (they are also in `state`, but the combat code reads them off the model).
    entity.templateId = state.templateId || null;
    entity.definitionKey = state.definitionKey || entity.templateId;
    if (state.currencyReward) entity.currencyReward = state.currencyReward;
    if (state.xpReward) entity.xpReward = state.xpReward;

    // Status effects are rebuilt from their definitions, then given their saved charges / stacks.
    for (const saved of savedEffects) {
        const effect = StatusEffectFactory.createEffect(saved.id, saved.charges, null);
        if (!effect) continue;                       // the effect was removed from the game: skip it
        effect.stacks = saved.stacks || 1;
        effect.turnsActive = saved.turnsActive || 0;   // a bleed keeps getting worse across a save
        entity.state.statusEffects.push(effect);
    }
    return entity;
}

function serializeWeather(weather) {
    if (!weather) return null;
    return {
        id: weather.id,
        timeRemaining: weather.timeRemaining,
        totalDuration: weather.totalDuration,
        intensity: weather.intensity
    };
}

function hydrateWeather(saved) {
    if (!saved || !saved.id) return null;
    const weather = WeatherFactory.createWeather(saved.id);   // unknown id -> CLEAR (the factory warns)
    weather.timeRemaining = saved.timeRemaining;
    weather.totalDuration = saved.totalDuration;
    weather.intensity = saved.intensity;
    return weather;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Local storage (the default SaveStore)
// ---------------------------------------------------------------------------------------------------------------------------------

const LOCAL_PREFIX = 'shackle-breaker:save:';

/* The SaveStore contract (every method async):
     list()               -> [{ slot, summary, savedAt }]   (newest first)
     read(slot)           -> save | null
     write(slot, save)    -> true / false
     remove(slot)         -> true / false

   createLocalSaveStore(prefix) keeps saves in localStorage under `prefix`. A logged-in player gets their own prefix (one per account), so two
   people sharing a browser never see each other's saves. The cloud store (frontend/src/auth/cloudSaveStore.js) keeps a local copy this way too. */
export function createLocalSaveStore(prefix = LOCAL_PREFIX) {
    return {
        async list() {
            const found = [];
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (!key || !key.startsWith(prefix)) continue;
                    try {
                        const save = JSON.parse(localStorage.getItem(key));
                        found.push({ slot: key.slice(prefix.length), summary: save.summary || null, savedAt: save.savedAt || null });
                    } catch (e) { /* a corrupt slot is simply not listed */ }
                }
            } catch (e) {
                console.warn('[SaveManager] localStorage is not available:', e);
            }
            return found.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
        },

        async read(slot) {
            try {
                const raw = localStorage.getItem(prefix + slot);
                return raw ? JSON.parse(raw) : null;
            } catch (e) {
                console.warn(`[SaveManager] Could not read slot '${slot}':`, e);
                return null;
            }
        },

        async write(slot, save) {
            try {
                localStorage.setItem(prefix + slot, JSON.stringify(save));
                return true;
            } catch (e) {
                console.warn(`[SaveManager] Could not write slot '${slot}' (storage full or blocked):`, e);
                return false;
            }
        },

        async remove(slot) {
            try {
                localStorage.removeItem(prefix + slot);
                return true;
            } catch (e) {
                return false;
            }
        }
    };
}

export const LocalSaveStore = createLocalSaveStore();

// ---------------------------------------------------------------------------------------------------------------------------------
// SaveManager
// ---------------------------------------------------------------------------------------------------------------------------------

let store = LocalSaveStore;
const SAVE_WAIT_MS = 30000;
let autosaveDue = 0;   // an autosave waits for a quiet moment: until then at the latest (0: none does)
let lastAutosaveAt = 0;

export const SaveManager = {
    /* Set by engine/multiplayerSession.js while this player is a guest in someone else's world: (snapshot) => Promise<boolean>. Saves go to the host. */
    guestSink: null,

    SAVE_VERSION,

    /** Swap where saves go (e.g. a store that talks to the server). */
    setStore(newStore) { store = newStore || LocalSaveStore; },
    getStore() { return store; },

    /**
     * Saving is allowed with a started game, anywhere: on the overworld, or inside a house or cave. Inside, the world seed is temporarily shifted
     * (see SceneManager's WARP handling) and the way back out is kept in world.savedOverworld, so a snapshot keeps both (`world.interior`) and a load
     * puts the player back in the same room, with the door still leading out to the same spot.
     */
    canSaveNow() {
        if (gameState.seed === null || gameState.seed === undefined) return false;
        if (!gameState.party.members || gameState.party.members.length === 0) return false;
        if (gameState.world.isInterior && !gameState.world.savedOverworld) return false;   // inside, but with no way out recorded: a save could never find the door
        return true;
    },

    // ----- snapshot / restore -----------------------------------------------------------------------------------------------

    /** @param {{name?: string}} options  name: the player's name for a manual save (stored in summary.saveName) */
    createSnapshot(options = {}) {
        if (!gameState.party.members.length) throw new Error('[SaveManager] There is no party to save.');
        // a structure being planned ahead of the player is finished first, so a save never holds half a village (SceneManager sets this)
        if (typeof SaveManager.beforeSnapshot === 'function') SaveManager.beforeSnapshot();

        const members = gameState.party.members;
        const leader = members[0];
        const world = gameState.world;

        const data = {
            seed: gameState.seed,
            difficulty: gameState.difficulty,
            cheats: gameState.cheats === true,   // chosen when the game was created: may the developer console and the battle debugger be used
            milestones: clone(gameState.milestones || []),
            bestiary: clone(gameState.bestiary || {}),
            truths: gameState.truths || 0,   // how much of the true story has been told (abilities/forbiddenTruths.js)
            quests: clone({
                active: gameState.quests.active,
                completed: gameState.quests.completed,
                trackedIds: gameState.quests.trackedIds
            }),
            player: clone({
                col: gameState.player.col,
                row: gameState.player.row,
                direction: gameState.player.direction,
                under: !!gameState.player.under,   // beneath a natural bridge, not on it (WorldManager.underAfter)
                hotbar: gameState.player.hotbar || [],
                buffs: gameState.player.buffs || {},
                respawn: gameState.player.respawn || null   // the last rest out in the open (multiplayer: where a beaten party wakes)
            }),
            world: {
                time: world.time,
                day: world.day,
                currentBiome: world.currentBiome || null,
                changes: { ...(world.changes || {}) },   // (tens of thousands of plain ids: one flat copy, not a round trip through text)
                terrainOverrides: clone(world.terrainOverrides || {}),
                villageStairs: clone(world.villageStairs || []),
                levelPaths: clone(world.levelPaths || {}),
                waypoints: clone(world.waypoints || []),
                mapMarkers: clone(world.mapMarkers || []),   // the player's pins on the map (world/mapMarkers.js)
                strangerHome: world.strangerHome || null,   // the workshop the Hooded Stranger lives in (InteriorFactory)
                strangerDesertHome: world.strangerDesertHome || null,   // where he goes in act 2 (InteriorFactory.workshopResident)
                frozenTowns: world.frozenTowns || null,                 // the three towns he was dragged through (world/frozenTowns.js)
                nikolaiCamp: world.nikolaiCamp || null,                 // the camp he left, "col,row" of its cold fire (world/nikolaiCamp.js)
                nikoliCampfire: world.nikoliCampfire || null,           // Nikolai's camp, "col,row" of the campfire (WorldManager)
                jaegerCatacomb: world.jaegerCatacomb || null,           // the catacombs Jaeger waits in (InteriorFactory)
                strangerSnowHome: world.strangerSnowHome || null,       // (old saves: the snowy house act 3 used before Mentoras's camp)
                amputatorGraveyard: world.amputatorGraveyard || null,   // Senior Surgeon Osric's seat among the graves, "col,row" (WorldManager)
                amputatorQuarry: world.amputatorQuarry || null,         // where Surgeon Garrick is (WorldManager.pickAmputatorQuarry)
                neighborHouse1: world.neighborHouse1 || null, neighborHouse2: world.neighborHouse2 || null,   // the houses of the hooded man's other neighbours (WorldManager.noticeNeighbors)
                weepingWoman: world.weepingWoman || null,
                strangerGrave: world.strangerGrave || null,             // where the Stranger buried his stone (WorldManager.noticeStrangerGrave)
                strangerGraveDecoys: clone(world.strangerGraveDecoys || null),   // the two other old graves marked with it, not dug yet
                strangerAltarCave: world.strangerAltarCave || null,     // (old saves: the cave with the altar he used to send you to)
                paludis: world.paludis || null,                         // the middle of Vicus Paludis, "col,row" (WorldManager.claimPaludis)
                kagerouBones: world.kagerouBones || null,               // Kagerou's seat before his great bones in the desert, "col,row" (WorldManager)
                headhunterCamp: world.headhunterCamp || null,           // the headhunter's camp in the Marionette Forest, and the trail from it (world/headhunter.js)
                codeyCave: world.codeyCave || null,                     // the sand cave Codey's tracks lead to, its mouth's anchor (WorldManager.noticeCodeyTracks)
                mentorasCamp: world.mentorasCamp || null,               // act 3: Mentoras's camp, its tent door "col,row" (WorldManager.noticeMentorasCamp)
                outpostHatch: world.outpostHatch || null,               // act III: the hatch into the halls in that outpost's yard (WorldManager.noticeCampOutpost)
                discoveredChunks: clone(world.discoveredChunks || []),
                structureChunks: clone(world.structureChunks || {}),
                castlesBuilt: clone(world.castlesBuilt || {}),   // the castles whose objects are written into the world (StructureSpawner._buildCastle)
                guided: world.guided === true,   // whether its land is places joined by routes (landPlan.js)
                tallTerrain: world.tallTerrain === true,   // whether it has cliffs two levels tall (bluffs.js, bridgeSites.js)
                warBanks: world.warBanks === true,   // whether the banks at the border river's crossings were kept free for their battlements (borderWorks.js)
                meadowBelt: world.meadowBelt === true,   // whether the plains run between desert and snow (TerrainGenerator.meadowBelt)
                castleGatesOpened: clone(world.castleGatesOpened || {}),   // the castles whose inner gate has been opened
                weather: serializeWeather(world.currentWeather),
                biomeWeather: clone(world.biomeWeather || {}),   // each biome's remembered weather
                weatherBiome: world.weatherBiome || null,
                // inside a house or cave: which one, and the overworld seed and spot to return to (`data.seed` is then the interior's shifted seed)
                interior: world.isInterior ? clone({
                    type: world.interiorType,
                    id: world.interiorId,
                    mapId: world.interiorMapId || null,
                    biome: world.interiorBiome || null,   // the biome of the village the door is in
                    savedOverworld: world.savedOverworld,
                    ...((world.interiorStack || []).length ? { stack: world.interiorStack } : {})   // the cave above the catacombs, when saved down there
                }) : null
            },
            party: {
                members: members.map(serializeEntity),
                inventory: clone(gameState.party.inventory),   // ItemModel.toJSON() -> { defId, instanceId, qty, level }
                currency: gameState.party.currency || 0,
                unlockedCraftingRecipes: clone(gameState.party.unlockedCraftingRecipes || []),
                temperOffers: clone(gameState.party.temperOffers || {}),
                covenantPurchases: clone(gameState.party.covenantPurchases || {})   // the insights bought of each covenant (story/covenants.js)
            },
            shops: clone(gameState.shops || {}),
            // a world that has been played in multiplayer keeps each guest's party, inventory and position (shared/core/multiplayerSave.js)
            ...(gameState.multiplayer && gameState.multiplayer.guests && Object.keys(gameState.multiplayer.guests).length ? { multiplayer: clone(gameState.multiplayer) } : {})
        };

        return {
            format: SAVE_FORMAT,
            saveVersion: SAVE_VERSION,
            savedAt: new Date().toISOString(),
            summary: {
                name: leader.name,
                level: leader.level,
                partySize: members.length,
                day: world.day,
                difficulty: gameState.difficulty,
                ...(options.name ? { saveName: String(options.name).slice(0, 40) } : {})
            },
            data
        };
    },

    /** A save around a `data` put together elsewhere (a multiplayer guest's world and party, shared/core/multiplayerSave.js), ready for applySnapshot. */
    wrapData(data) {
        return { format: SAVE_FORMAT, saveVersion: SAVE_VERSION, savedAt: new Date().toISOString(), summary: {}, data };
    },

    /** Throws a readable Error if `save` is not something this build can load. Upgrades older saves. Returns the usable `data`. */
    validateAndMigrate(save) {
        if (!save || save.format !== SAVE_FORMAT) throw new Error('This is not a Shackle-breaker save file.');
        let version = save.saveVersion;
        if (!Number.isInteger(version) || version < 1) throw new Error('The save has no valid version.');
        if (version > SAVE_VERSION) throw new Error('This save was made by a newer version of the game. Refresh the page to get the latest build.');

        let data = clone(save.data);
        while (version < SAVE_VERSION) {
            const migrate = MIGRATIONS[version];
            if (!migrate) throw new Error(`No migration from save version ${version}.`);
            data = migrate(data);
            version++;
        }

        if (!data || typeof data.seed !== 'number') throw new Error('The save is missing its world seed.');
        if (!data.party || !Array.isArray(data.party.members) || data.party.members.length === 0) throw new Error('The save has no party.');
        return data;
    },

    /**
     * Puts a save into `gameState`. Everything that can fail (building entities and items) is built FIRST; gameState is only touched once
     * all of it worked, so a damaged save can never leave the game half-loaded.
     * The caller then has to build the world and enter the overworld (SceneManager does, on the 'LOAD_GAME' event).
     */
    applySnapshot(save) {
        const data = this.validateAndMigrate(save);

        const members = data.party.members.map(hydrateEntity);
        const inventory = InventorySystem.mergeStacks((data.party.inventory || []).map(hydrateItem).filter(Boolean));
        const weather = hydrateWeather(data.world && data.world.weather);

        // ---- commit -----------------------------------------------------------------------------------------------------
        gameState.seed = data.seed;
        gameState.mode = 'overworld';
        gameState.difficulty = data.difficulty || 'normal';
        gameState.cheats = data.cheats === true;   // a save from before the toggle has cheats off

        gameState.milestones = Array.isArray(data.milestones) ? data.milestones : [];   // a save from before the acts: act 1
        gameState.bestiary = data.bestiary && typeof data.bestiary === 'object' ? data.bestiary : {};
        gameState.truths = Number.isInteger(data.truths) ? data.truths : 0;

        gameState.quests = {
            active: data.quests?.active || {},
            completed: data.quests?.completed || [],
            trackedIds: data.quests?.trackedIds || []
        };
        retireQuests(gameState);       // a save on a quest that was cut picks up from the one that replaced it
        ActSystem.catchUp(gameState);   // a save that beat Darius but never saw A Dark Truth: it plays on the map (SceneManager), and grants act 2 there
        Covenants.migrate(gameState);   // an oath kept as the player's milestone (older saves) goes to the party's lead
        migrateGraveStone(gameState);   // the stone from the marked grave, once a plain Fallen Meteorite, is its own quest item now

        replaceContents(gameState.player, {
            col: data.player.col,
            row: data.player.row,
            direction: data.player.direction || 'DOWN',
            under: !!data.player.under,
            hotbar: data.player.hotbar || [],
            buffs: data.player.buffs || {},
            respawn: data.player.respawn || null
        });

        const interior = data.world.interior && data.world.interior.savedOverworld ? data.world.interior : null;   // saved inside a house or cave
        replaceContents(gameState.world, {
            currentBiomeId: null,
            currentBiome: data.world.currentBiome || null,
            isInterior: !!interior,
            interiorType: interior ? interior.type : null,
            ...(interior ? { interiorId: interior.id, interiorMapId: interior.mapId || null, savedOverworld: interior.savedOverworld, interiorBiome: interior.biome || null } : {}),
            interiorStack: interior && Array.isArray(interior.stack) ? interior.stack : [],
            time: data.world.time,
            day: data.world.day,
            changes: data.world.changes || {},
            terrainOverrides: data.world.terrainOverrides || {},
            villageStairs: data.world.villageStairs || [],
            levelPaths: data.world.levelPaths || {},
            waypoints: data.world.waypoints || [],
            mapMarkers: data.world.mapMarkers || [],
            strangerHome: data.world.strangerHome || null,
            strangerDesertHome: data.world.strangerDesertHome || null,
            nikoliCampfire: data.world.nikoliCampfire || null,
            nikolaiCamp: data.world.nikolaiCamp || null,
            frozenTowns: data.world.frozenTowns || null,
            jaegerCatacomb: data.world.jaegerCatacomb || null,
            strangerSnowHome: data.world.strangerSnowHome || null,
            amputatorGraveyard: data.world.amputatorGraveyard || null,
            amputatorQuarry: data.world.amputatorQuarry || null,
            neighborHouse1: data.world.neighborHouse1 || null, neighborHouse2: data.world.neighborHouse2 || null,
            weepingWoman: data.world.weepingWoman || null,
            strangerGrave: data.world.strangerGrave || null,
            strangerGraveDecoys: data.world.strangerGraveDecoys || null,
            strangerAltarCave: data.world.strangerAltarCave || null,
            paludis: data.world.paludis || null,
            kagerouBones: data.world.kagerouBones || null,
            headhunterCamp: data.world.headhunterCamp || null,
            codeyCave: data.world.codeyCave || null,
            mentorasCamp: data.world.mentorasCamp || null,
            outpostHatch: data.world.outpostHatch || null,
            discoveredChunks: data.world.discoveredChunks || [],
            // undefined in a save made before the record existed: WorldManager then works out which chunks already have their structure (see structureSpawner.js)
            structureChunks: data.world.structureChunks,
            castlesBuilt: data.world.castlesBuilt || {},
            guided: data.world.guided === true,
            tallTerrain: data.world.tallTerrain === true,
            warBanks: data.world.warBanks === true,
            meadowBelt: data.world.meadowBelt === true,   // (a save made before they did keeps the land it was played on)
            castleGatesOpened: data.world.castleGatesOpened || {},
            currentWeather: weather,           // null -> WorldManager creates clear skies
            biomeWeather: data.world.biomeWeather || {},
            weatherBiome: data.world.weatherBiome || null
        });

        replaceContents(gameState.party, {
            inventory,
            currency: data.party.currency || 0,
            unlockedCraftingRecipes: data.party.unlockedCraftingRecipes || [],
            temperOffers: data.party.temperOffers || {},
            covenantPurchases: data.party.covenantPurchases || {},
            members
        });

        gameState.shops = data.shops || {};
        gameState.multiplayer = data.multiplayer && typeof data.multiplayer === 'object' && data.multiplayer.guests ? data.multiplayer : { guests: {} };

        // Transient state always starts clean.
        gameState.encounter = { activeData: null, currentStageId: null, history: [], context: { col: null, row: null, objectId: null } };
        gameState.battle = { isActive: false, enemies: [], turnQueue: [], roundNumber: 1 };
        gameState.ui = { selectedDecisionIndex: 0, isMenuOpen: false };
        delete gameState.tempShopId;
        delete gameState.tempShopWares;

        return true;
    },

    // ----- saving / loading through the store -------------------------------------------------------------------------------

    /** Saves into `slot`. Resolves true on success. Never throws (a failed save must not crash the game). */
    async saveToSlot(slot = AUTOSAVE_SLOT) {
        if (!this.canSaveNow()) return false;
        // a guest in someone else's world: their characters are kept in the host's save, never in a slot of their own (engine/multiplayerSession.js)
        if (this.guestSink) {
            try { return await this.guestSink(this.createSnapshot()); } catch (e) { console.error('[SaveManager] Guest save failed:', e); return false; }
        }
        try {
            const ok = await store.write(slot, this.createSnapshot());
            if (ok) lastAutosaveAt = Date.now();
            return ok;
        } catch (e) {
            console.error('[SaveManager] Save failed:', e);
            return false;
        }
    },

    /** Autosave, at most once every `minGapMs` (a burst of scene changes does not rewrite the save each time). */
    async autosave(minGapMs = 0) {
        if (Date.now() - lastAutosaveAt < minGapMs) return false;
        autosaveDue = 0;
        return this.saveToSlot(AUTOSAVE_SLOT);
    },

    /** Autosave as soon as the world has a quiet moment: at once, or, while `isBusy()` (a village is being planned ahead of the party, which a save would have to
     *  finish on the spot: a freeze), when that is done, SAVE_WAIT_MS at the latest (see tickAutosave). */
    autosaveSoon(minGapMs = 0) {
        if (!this.isBusy || !this.isBusy()) return this.autosave(minGapMs);
        if (!autosaveDue) autosaveDue = Date.now() + SAVE_WAIT_MS;
        return Promise.resolve(false);
    },
    /** Called every frame out on the map: the autosave that was waiting for a quiet moment. */
    tickAutosave() {
        if (autosaveDue && (!this.isBusy || !this.isBusy() || Date.now() > autosaveDue)) this.autosave();
    },

    /** A suggestion for the name box: "Leader - Day 4". */
    defaultSaveName() {
        const leader = gameState.party.members && gameState.party.members[0];
        return cleanSaveName(`${leader ? leader.name : 'Save'} - Day ${gameState.world.day ?? 1}`);
    },

    /**
     * A manual, named save. With no `slot` it takes a new slot (refused past MAX_MANUAL_SAVES); with a manual `slot` it overwrites that one.
     * Resolves { ok: true, slot, name } or { ok: false, error } (never throws).
     */
    async saveManual(name, slot = null) {
        if (!this.canSaveNow()) return { ok: false, error: 'There is no game to save yet.' };
        if (this.guestSink) {
            const ok = await this.saveToSlot();
            return ok ? { ok: true, slot: null, name: 'the host\'s world' } : { ok: false, error: 'Your characters are saved in the host\'s world, and it could not be reached.' };
        }
        try {
            const entries = await store.list();
            let target = slot;
            if (target) {
                if (!isManualSlot(target)) return { ok: false, error: 'That slot cannot be overwritten.' };
            } else {
                if (entries.filter(e => isManualSlot(e.slot)).length >= MAX_MANUAL_SAVES) {
                    return { ok: false, error: `You can keep up to ${MAX_MANUAL_SAVES} saves. Delete one first.` };
                }
                target = newManualSlotId(entries.map(e => e.slot));
            }
            const finalName = cleanSaveName(name) || this.defaultSaveName();
            const ok = await store.write(target, this.createSnapshot({ name: finalName }));
            return ok ? { ok: true, slot: target, name: finalName } : { ok: false, error: 'The save could not be written (browser storage is full or blocked).' };
        } catch (e) {
            console.error('[SaveManager] Manual save failed:', e);
            return { ok: false, error: e.message || String(e) };
        }
    },

    /** Reads a slot and applies it. Resolves { ok: true } or { ok: false, error } (never throws). */
    async loadFromSlot(slot = AUTOSAVE_SLOT) {
        try {
            const save = await store.read(slot);
            if (!save) return { ok: false, error: 'There is no saved game.' };
            this.validateAndMigrate(save);   // refuse a damaged save before anything is touched
            // Loading another save is about to replace the autosave with it: keep what the autosave held in 'previous' first
            // (the save is already in memory, so loading 'previous' itself is safe).
            if (slot !== AUTOSAVE_SLOT) await this.backupAutosave();
            this.applySnapshot(save);
            return { ok: true };
        } catch (e) {
            console.error('[SaveManager] Load failed:', e);
            return { ok: false, error: e.message || String(e) };
        }
    },

    /** Keeps a copy of the current autosave in the 'previous' slot. Call it before a New Game starts writing autosaves. */
    async backupAutosave() {
        try {
            const current = await store.read(AUTOSAVE_SLOT);
            if (current) await store.write(BACKUP_SLOT, current);
        } catch (e) {
            console.warn('[SaveManager] Could not back up the autosave:', e);
        }
    },

    async hasSave(slot = AUTOSAVE_SLOT) {
        return !!(await store.read(slot));
    },

    list() { return store.list(); },

    deleteSlot(slot) { return store.remove(slot); },

    // ----- save files (browser only) ----------------------------------------------------------------------------------------

    /** Downloads the current game as a .json file (a backup, or something a tester can send you to reproduce a bug). */
    downloadCurrent(filename) {
        if (!this.canSaveNow()) return false;
        const save = this.createSnapshot();
        const name = filename || `shackle-breaker-${save.summary.name || 'save'}-day${save.summary.day}.json`.replace(/[^\w.\-]+/g, '_');
        const blob = new Blob([JSON.stringify(save)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    },

    /** Opens a file picker and resolves the parsed save (or null if cancelled). The caller applies it with applySnapshot(). */
    pickSaveFile() {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            input.onchange = () => {
                const file = input.files && input.files[0];
                if (!file) return resolve(null);
                file.text().then(text => {
                    try { resolve(JSON.parse(text)); } catch (e) { reject(new Error('That file is not valid JSON.')); }
                }, reject);
            };
            input.click();
        });
    }
};
