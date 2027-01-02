import { forgeEnemyWeapons } from '../../../shared/battle/enemyArms.js';
import { events } from '../../../shared/core/eventBus.js';
import { Input } from './input.js';
import { UIInteractionManager } from './UIInteractionManager.js';

// --- CONTROLLERS ---
import { BootController } from '../screens/boot/bootController.js';
import { TitleController } from '../screens/title/titleController.js';
import { OverworldController } from '../screens/overworld/overworldController.js';
import { EncounterController } from '../screens/encounter/encounterController.js';
import { CharacterCreatorController } from '../screens/characterCreator/characterCreatorController.js';
import { PartyController } from '../screens/party/partyController.js';
import { CharacterSummaryController } from '../screens/characterSummary/characterSummaryController.js';
import { BattleController } from '../screens/battle/battleController.js';
import { LevelUpController } from '../screens/levelUp/levelUpController.js';
import { JournalController } from '../screens/journal/journalController.js';
import { WorldMapController } from '../screens/worldMap/worldMapController.js';
import { ShopController } from '../screens/shop/shopController.js';
import { WorkshopController } from '../screens/workshop/workshopController.js'; // <-- NEW
import { SavesController } from '../screens/saves/savesController.js';
import { SettingsController } from '../screens/settings/settingsController.js';
import { MultiplayerController } from '../screens/multiplayer/multiplayerController.js';
import { TradeController } from '../screens/trade/tradeController.js';

// --- RENDERERS ---
import { BootRenderer } from '../screens/boot/bootRenderer.js';
import { bootSplash } from '../ui/loadingScreen.js';
import { TitleRenderer } from '../screens/title/titleRenderer.js';
import { MapRenderer } from '../screens/overworld/mapRenderer.js';
import { PartyFollowers } from '../screens/overworld/partyFollowers.js';
import { LightingRenderer } from '../screens/overworld/lightingRenderer.js';
import { WeatherRenderer } from '../screens/overworld/weatherRenderer.js';
import { OverworldUIRenderer } from '../screens/overworld/overworldUIRenderer.js';
import { EncounterRenderer } from '../screens/encounter/encounterRenderer.js';
import { TransitionRenderer } from './transitionRenderer.js';
import { CharacterCreatorRenderer } from '../screens/characterCreator/characterCreatorRenderer.js';
import { PartyRenderer } from '../screens/party/partyRenderer.js';
import { CharacterSummaryRenderer } from '../screens/characterSummary/characterSummaryRenderer.js';
import { BattleRenderer } from '../screens/battle/battleRenderer.js';
import { LevelUpRenderer } from '../screens/levelUp/levelUpRenderer.js';
import { JournalRenderer } from '../screens/journal/journalRenderer.js';
import { WorldMapRenderer } from '../screens/worldMap/worldMapRenderer.js';
import { ShopRenderer } from '../screens/shop/shopRenderer.js';
import { WorkshopRenderer } from '../screens/workshop/workshopRenderer.js';
import { SavesRenderer } from '../screens/saves/savesRenderer.js';
import { SettingsRenderer } from '../screens/settings/settingsRenderer.js';
import { MultiplayerRenderer } from '../screens/multiplayer/multiplayerRenderer.js';
import { TradeRenderer } from '../screens/trade/tradeRenderer.js';
import { CanvasUI } from '../ui/canvasUI.js';
import { UITheme } from '../ui/UITheme.js';
import { TutorialOverlay } from '../ui/tutorialOverlay.js';
import { Revelation } from '../ui/revelation.js';
import { MenuHub, menuTabFor, stepMenuTab, drawMenuTabs } from '../ui/menuTabs.js';
import { UI_SFX, UI_SFX_VOLUME, uiPitch } from '../ui/uiSfx.js';

// Screens that used to be left only by right-click / Esc get the standard Back button (UITheme.backButton). It is drawn and hit-tested here,
// after the screen has drawn, so every screen shows the same button; clicking it does exactly what right-click does on that screen.
// Every screen's Back button is in the same place: the standard bottom-left corner (UITheme.backButtonBox()). A screen that draws its own
// (Saves, Settings, Multiplayer, Trade, Level Up) puts it there too.
/* The screens the game menu stays open across (its tabs, and the ones they lead to: Level Up from Party, Settings from System). */
const MENU_HUB_SCENES = new Set(['party', 'character_summary', 'journal', 'world_map', 'workshop', 'saves', 'settings', 'level_up']);

const SHARED_BACK_BUTTON = {
    party: null,
    journal: null,
    world_map: null,
    shop: null,
    workshop: null,
    character_summary: null,
    'character-creator': null
};

import { PartyManager } from '../../../shared/characters/partyManager.js';
import { WorldManager } from '../../../shared/world/worldManager.js';
import { TimeSystem } from '../../../shared/world/timeSystem.js';
import { placeWaypoint, frontTile, getWaypoints, findWaypoint, landingTile } from '../../../shared/world/waypoints.js';
import { ActSystem } from '../../../shared/story/actSystem.js';
import { QuestSystem } from '../../../shared/story/questSystem.js';
import { QuestDefinitions } from '../../../shared/story/questDefinitions.js';
import { mirageVortexDue } from '../../../shared/story/storyAmbush.js';
import { hasWorldFlag } from '../../../shared/story/worldStory.js';
import { paludisPlan } from '../../../shared/world/paludis.js';
import { asOutside } from '../../../shared/world/outside.js';
import { ItemFactory } from '../../../shared/items/itemFactory.js';
import { ItemDefinitions } from '../../../shared/items/itemDefinitions.js';
import { InventorySystem } from '../../../shared/items/inventorySystem.js';
import { QuestModel } from '../../../shared/story/questModel.js';
import { gameState } from '../../../shared/core/gameState.js';
import { AbilitySystem } from '../../../shared/abilities/abilitySystem.js';
import { DIFFICULTY_MODIFIERS, DEV_CONSOLE } from '../../../shared/core/constants.js';
import { DevConsole } from '../ui/devConsole.js';
import { EntityFactory } from '../../../shared/characters/entityFactory.js';
import { CorruptionSystem } from '../../../shared/characters/corruptionSystem.js';
import { SaveManager, AUTOSAVE_SLOT } from './saveManager.js';
import { debugOverlay, DebugOverlayRenderer } from '../ui/debugOverlay.js';
import { multiplayerSession } from './multiplayerSession.js';
import { multiplayerSocial } from './multiplayerSocial.js';
import { multiplayer } from './multiplayerClient.js';
import { activePlayPrompt, playPromptHit, playPromptKey, drawPlayPrompt } from '../ui/playPrompt.js';
import { respawnPatrols } from '../../../shared/world/patrols.js';
import { EncounterLogic } from '../screens/encounter/encounterLogic.js';
import { PARTY_SCALING, bossHpFactor } from '../../../shared/battle/spawnTableFactory.js';
import { Dolos } from '../../../shared/story/dolos.js';
import { VoicesPlayer } from './voicesPlayer.js';
import { ENTITY_DEFINITIONS } from '../../../shared/characters/entityDefinitions.js';
import { dropGrave } from '../../../shared/world/graves.js';
import { encounterDefinitions } from '../../../shared/story/encounterDefinitions.js';
import { audioManager } from './audioManager.js';
import { StatusTips } from '../ui/statusTooltip.js';
import { coins } from '../../../shared/items/shortfall.js';
import { companionAllies } from '../../../shared/story/companions.js';

export class SceneManager {
    constructor(canvas, assetLoader, config) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.loader = assetLoader;
        this.config = config;

        // Systems
        this.input = new Input(this.canvas);
        this.worldManager = null;
        this.timeSystem = new TimeSystem();
        this.uiInteractionManager = new UIInteractionManager();

        console.log(`%c[SceneManager] Init. Seed: ${gameState.seed}`, 'color: #00aaaa');
        window.SaveManager = SaveManager;   // console access: SaveManager.downloadCurrent(), SaveManager.loadFromSlot('previous')...
        // a save never holds half a village: the structure being planned ahead of the player is finished first (StructureSpawner.prepareAhead)
        SaveManager.beforeSnapshot = () => {
            if (this.worldManager && !gameState.world.isInterior && this.worldManager.finishPendingWork) this.worldManager.finishPendingWork();
        };

        SaveManager.isBusy = () => !!this.worldManager && !gameState.world.isInterior && !!this.worldManager.hasPendingWork && this.worldManager.hasPendingWork();

        // multiplayer: the shared world needs the current map, the player on it and the screen that is up (engine/multiplayerSession.js)
        multiplayerSession.attach({
            config: this.config,
            getWorldManager: () => this.worldManager,
            getLocalPlayer: () => (this.overworldController ? this.overworldController.player : null),
            getScene: () => this.currentScene,
            getOverworld: () => this.overworldController,   // (tests and the debug overlay)
            getBattle: () => this.battleController,
            getEncounter: () => this.encounterController,   // (tests and the debug overlay)
        });
        multiplayerSocial.wire();   // trading, parties and duels between players in a shared world

        // --- CONTROLLERS ---
        this.bootController = new BootController(this.input, this.loader);
        this.titleController = new TitleController(this.input);
        this.characterCreatorController = new CharacterCreatorController();
        this.partyController = new PartyController(this.input);
        this.levelUpController = new LevelUpController(this.input);
        this.journalController = new JournalController(this.input);
        this.worldMapController = new WorldMapController(this.input);
        this.shopController = new ShopController(this.input);
        this.workshopController = new WorkshopController(this.input); // <-- NEW
        this.savesController = new SavesController(this.input);
        this.settingsController = new SettingsController(this.input);
        this.multiplayerController = new MultiplayerController(this.input);
        this.tradeController = new TradeController(this.input);

        this.overworldController = null;
        this.encounterController = null;
        this.battleController = null;
        this.characterSummaryController = null;

        // --- RENDERERS ---
        this.bootRenderer = new BootRenderer(this.canvas, this.loader, bootSplash());
        this.titleRenderer = new TitleRenderer(this.canvas, this.config, this.loader);
        this.mapRenderer = new MapRenderer(this.canvas, this.loader, this.config);
        this.lightingRenderer = new LightingRenderer(this.config);
        this.weatherRenderer = new WeatherRenderer(this.canvas, this.ctx, this.config, this.loader);
        this.overworldUIRenderer = new OverworldUIRenderer(this.config, this.loader);
        this.encounterRenderer = new EncounterRenderer(this.config, this.loader);
        // for an encounter that plays on a map of its own (screens/encounter/prologueMarch.js): the map's renderers, a set for itself
        this.encounterRenderer.mapRenderers = () => {
            const config = { ...this.config };
            return { config, map: new MapRenderer(this.canvas, this.loader, config), rain: new WeatherRenderer(this.canvas, this.ctx, config, this.loader), night: new LightingRenderer(config) };
        };
        this.transitionRenderer = new TransitionRenderer(this.config); this.transitionRenderer.loader = this.loader;   // the loading screen shows an item's icon
        this.characterCreatorRenderer = new CharacterCreatorRenderer(this.config, this.loader);
        // the voices: whispers of madness on the overworld, as loud as Dolos makes them (engine/voicesPlayer.js, story/voices.js). Sound only
        this.voices = new VoicesPlayer();
        this.partyRenderer = new PartyRenderer(this.ctx, this.loader);
        this.characterSummaryRenderer = new CharacterSummaryRenderer(this.ctx, this.loader);
        this.levelUpRenderer = new LevelUpRenderer(this.ctx, this.config, this.loader);
        this.battleRenderer = new BattleRenderer(this.ctx, this.config, this.loader);
        this.journalRenderer = new JournalRenderer(this.config, this.loader);
        this.worldMapRenderer = new WorldMapRenderer(this.config, this.loader);
        this.shopRenderer = new ShopRenderer(this.ctx, this.loader);
        this.workshopRenderer = new WorkshopRenderer(this.ctx, this.loader); // <-- NEW
        this.savesRenderer = new SavesRenderer(this.config, this.loader);
        this.settingsRenderer = new SettingsRenderer(this.config, this.loader);
        this.multiplayerRenderer = new MultiplayerRenderer(this.config, this.loader);
        this.tradeRenderer = new TradeRenderer(this.config, this.loader);

        // State
        this.currentScene = 'boot';

        // --- NEW: Audio Memory Cache ---
        this.activeBattleBGM = null;
        this.pendingAfterVictory = null;   // { encounterId, context } to play when the battle in progress is won, see the START_BATTLE handler
        this.activeEncounterBGM = null;

        // First-visit control tips (see ui/tutorialOverlay.js). Off until the player reaches the overworld after the prologue (or loads a save),
        // and off again on the title screen, so the prologue, the character creator and the title menus never show one.
        this.tutorial = new TutorialOverlay();
        this.revelation = new Revelation();
        // The debug overlay ("~" on any screen; main.js hands it the game loop for its frame timing)
        this.debugOverlayRenderer = new DebugOverlayRenderer();
        this._tipsReady = false;

        // The developer console ("/" in the overworld, see ui/devConsole.js). While it is open the game lets go of every key, so nothing walks while you type.
        this.devConsole = DEV_CONSOLE.ENABLED ? new DevConsole({
            host: {
                lockWorld: () => this.overworldController.devLockWorld(),
                battleSetup: () => this.overworldController.devBattleSetup(),
                teleport: (target) => this._devTeleport(target),
                questTargets: () => this.overworldController.getQuestTargets(),
                battle: () => (this.currentScene === 'battle' ? this.battleController.devBattle() : null),
            },
            onOpen: () => this.input.reset(),
            onClose: () => this.input.reset(),
            // it is the chat in a multiplayer world (T); commands still need a game made with Cheats on
            allowCommands: () => gameState.cheats === true,
            chatActive: () => multiplayerSession.active,
            onChat: (text) => multiplayerSocial.sendChat(text),
        }) : null;
        events.on('MP_CHAT', ({ name, text }) => { if (this.devConsole) this.devConsole.showChat(name, text); });

        this._handleGlobalKeydown = this._handleGlobalKeydown.bind(this);
        this.setupInputRouting();
        this.setupEventListeners();
    }

    /* The music for an encounter that follows a won fight (START_BATTLE afterVictory): { bgm } with the overworld's track, or nothing when the
       encounter's opening stage chooses its own music or silence (stage.bgm), which it then plays as usual. */
    _afterBattleBgm(encounterId) {
        const def = encounterDefinitions[encounterId];
        let first = null;
        try {
            const id = def && (typeof def.initialStage === 'function' ? def.initialStage() : def.initialStage);
            first = def && def.stages ? def.stages[id] : null;
        } catch (e) { first = null; }
        if (first && first.bgm) return {};
        const bgm = this.resolveTargetBGM('overworld');
        return bgm ? { bgm } : {};
    }

    _showDolosSign() {
        if (!this.pendingDolosSign || !this.overworldController) return;
        this.overworldController.showNotice(this.pendingDolosSign, 'warning', 7000);
        this.pendingDolosSign = null;
    }

    resolveTargetBGM(targetScene, sceneContext = {}) {
        // 1. Explicit scene context overrides
        if (sceneContext.bgm) return sceneContext.bgm;

        // 2. Main menu and Boot exceptions
        if (targetScene === 'boot') return null;
        if (targetScene === 'title' || targetScene === 'multiplayer') return 'shackle_breaker_theme_1';
        if (targetScene === 'character-creator') return null;

        // 3. Cached Battle/Encounter overrides
        if (targetScene === 'battle' && this.activeBattleBGM) return this.activeBattleBGM;
        if (targetScene === 'encounter' && this.activeEncounterBGM) return this.activeEncounterBGM;
        // the encounter's stage on screen chooses its own music (a patrol that has seen you: the battle track before the battle), and the
        // screen opening does not drown it in the overworld's (EncounterController.updateBGM has already started it; 'none' is its silence)
        if (targetScene === 'encounter' && this.encounterController && this.encounterController.model && this.encounterController.model.getBgm) {
            const stageBgm = this.encounterController.model.getBgm();
            if (stageBgm === 'none') return null;
            if (stageBgm) return EncounterLogic.resolveBattleBgm(stageBgm, this.worldManager);
        }
        
        // --- FIX: Preserve active encounter BGM if battle specifies no custom BGM ---
        if (targetScene === 'battle' && this.currentScene === 'encounter' && gameState.world?.currentBgm) {
            return gameState.world.currentBgm;
        }

        // 4. Overworld/Battle default biome resolution
        if (!gameState.player || gameState.player.col === undefined) return null;
        if (!this.worldManager) return null;

        const playerCol = gameState.player.col;
        const playerRow = gameState.player.row;
        const currentHour = (gameState.world.time || 0) / 60;
        const biome = this.worldManager.getBiomeAt(playerCol, playerRow);

        if (targetScene === 'battle') return biome.getMusic(currentHour, true);
        if (targetScene === 'overworld') return biome.getMusic(currentHour, false);

        return null;
    }

    resolveTargetAmbience(targetScene) {
        // <-- ADDED 'workshop' to keep whatever background ambience is currently playing
        if (['party', 'character_summary', 'level_up', 'shop', 'workshop', 'saves', 'settings', 'trade'].includes(targetScene)) return null;

        // a fight keeps its weather's sound for as long as it lasts (WeatherDefinitions battleAmbience; battleWeather.js draws the rest)
        if (targetScene === 'battle') {
            const w = this.battleController && this.battleController.state && this.battleController.state.weather;
            return (w && w.id !== 'clear' && (w.battleAmbience || w.audioEffect)) || 'none';
        }
        const onMap = targetScene === 'encounter' && this.encounterController && this.encounterController.map;      // (out on the map its weather goes on, but for a sound of its own)
        if (onMap && this.encounterController.model.ambience) return null;
        if (!onMap && ['encounter', 'character-creator', 'title', 'boot', 'multiplayer'].includes(targetScene)) return 'none';

        if (gameState.world && gameState.world.currentWeather) {
            return gameState.world.currentWeather.audioEffect || 'none';
        }

        return 'none';
    }

    /** The night's sound bed for a scene (the plains' crickets: BiomeModel.getNightAmbience), 'none', or null to keep what plays (the menus). Only
     *  out on the map: indoors, in an encounter and in a fight it is quiet. */
    resolveNightBed(targetScene) {
        if (['party', 'character_summary', 'level_up', 'shop', 'workshop', 'saves', 'settings', 'trade'].includes(targetScene)) return null;
        if (targetScene === 'encounter') return this.encounterController?.model?.getBed?.() || (this.encounterController?.map ? this.resolveNightBed('overworld') : 'none');   // (an encounter's own second bed: the convoy's march under the rain)
        if (targetScene !== 'overworld' || !this.worldManager || !gameState.world || gameState.world.isInterior) return 'none';
        const biome = this.worldManager.getBiomeAt(gameState.player.col, gameState.player.row);
        const weather = gameState.world.currentWeather && gameState.world.currentWeather.id;
        return (biome && biome.getNightAmbience && biome.getNightAmbience((gameState.world.time || 0) / 60, weather)) || 'none';
    }

    /** About once a second on the map: the night's sound bed follows the clock, the weather and the biome underfoot, and a quest step that
     *  finishes by itself is settled (_settleQuests). */
    _updateNightBed(dt) {
        if (this.currentScene === 'overworld' && this.worldManager && this.worldManager.noticeAltarCave) this.worldManager.noticeAltarCave();   // the cave he tells of (shackled3): looked for a little at a time
        this._nightBedIn = (this._nightBedIn || 0) - dt;
        if (this._nightBedIn > 0) return;
        this._nightBedIn = 1;
        const bed = this.resolveNightBed(this.currentScene);
        if (bed !== null) audioManager.setNightBed(bed);
        this._settleQuests();
    }

    /** A step that finishes by itself (questDefinitions.js autoComplete: the magic addicts, Darius, the camp) is completed once the player is on the
     *  map, its rewards paid and the next step given at once, and the map says so. Never in a fight: a step done there finishes as it ends. */
    _settleQuests() {
        if (this.currentScene !== 'overworld') return;
        // the hooded man's neighbours, in the three houses nearest his workshop ("Our Neighbors"; not as the scene opens: coming out of a house, the village is not loaded yet)
        if (this.worldManager && this.worldManager.noticeNeighbors) this.worldManager.noticeNeighbors();
        // what a quest finished out of a won fight (after a retreat, say) has you find on the dead (questDefinitions.js `find`; a won fight: among its spoils)
        for (const itemId of QuestModel.findsOwed(gameState)) {
            InventorySystem.addItem(itemId, 1);
            if (this.overworldController && this.overworldController.showNotice) this.overworldController.showNotice(`Found: ${ItemDefinitions[itemId].name}.`, 'success', 5000);
        }
        for (const d of QuestSystem.settle()) {
            const name = (id) => (QuestDefinitions[id] && QuestDefinitions[id].name) || id;
            const next = d.started.map(name);
            if (this.overworldController && this.overworldController.showNotice)
                this.overworldController.showNotice(`Quest complete: ${name(d.questId)}.${next.length ? ` New quest: ${next.join(', ')}.` : ''}`, 'success', 5000);
        }
    }

    /* An encounter begins. On the map it goes on where the party stands (screens/encounter/mapScene.js), so nothing hides it: the map's own screen gives way, and it plays.
       After a fight, or from any other screen, that screen's last picture melts into the map: never through black (only an encounter on a map of its own, the prologue, is faded to). */
    _openEncounter(id, context, mp, bgm) {
        if (this.overworldController) this.overworldController.isLocked = true;
        const open = () => {
            const o = this.overworldController;
            const lineup = () => PartyFollowers.lineup(gameState.party.members, (key) => !!this.loader.get(key));   // who is on the map: the leader and the two behind
            this.encounterController.mapHost = () => o && { world: this.worldManager, player: o.player, lineup, followers: o.followers.entities.slice(0, lineup().length - 1), companions: o.companionsHere(), biomeAt: (c, r) => this.worldManager.getBiomeAt(c, r), sheet: (key) => this.loader.get(key) };
            this.encounterController.start(id, context, mp);
            this.activeEncounterBGM = bgm;
            this.changeScene('encounter', { bgm });
        };
        const def = encounterDefinitions[id];
        const t = this.transitionRenderer, covering = t.isActive && t.state !== 'IN';   // (a door's fade that is only clearing by now is no reason for another one)
        if (!def || def.ownMap || covering) t.start(open, 'fade');
        else if (this.currentScene === 'overworld') { this.input.reset(); open(); }
        else { const last = this._layer('_lastPicture'); last.getContext('2d').drawImage(this.canvas, 0, 0); t.start(open, 'melt', { picture: last }); }
    }

    /** The scene on the map is over: whoever was in it is the map's again, and the party goes on from where it stands. */
    _closeMap(sceneName) {
        const map = this.encounterController.map, to = sceneName !== 'title' && map.ended();
        map.close(); this.encounterController.map = null;
        if (to && this.overworldController) this.overworldController.standAt(to.col, to.row, to.dir);
    }

    /* An encounter that was acted out on the map ends there too: no fade, the words go and the camera pans back to the party (MapScene.leave). Only one that plays on a map of its
       own (the prologue), or ends somewhere else (the ride in the Maulwurf), goes dark. `run` is the change to the overworld; it waits for whoever is still on the way (WAIT). */
    _leaveEncounter(run) {
        if (this._leaving) return;
        const map = this.encounterController.map;
        this._leaving = { run, map, party: [...map.party], waited: map.host.shared ? Infinity : 0 };   // (a shared one is let go of at once: the others' characters are theirs again)
    }
    _updateLeaving(dt) {
        const l = this._leaving;
        if (l) {
            const moved = this.currentScene !== 'encounter' || this.encounterController.map !== l.map || (this.transitionRenderer.isActive && this.transitionRenderer.state === 'OUT');
            if (moved) { this._leaving = null; return; }   // (something else has taken the screen: a defeat, another player's fight)
            l.waited += dt;
            if (!l.map.staging.still && l.waited < 1.5) return;
            this._leaving = null;
            const words = this._layer('_wordsLayer'), state = this.encounterController.getState();
            l.map.party = l.party;
            this.encounterRenderer.render(words.getContext('2d'), { ...state, onLayoutUpdate: null, hoveredElement: null });
            l.run();
            if (this.currentScene !== 'overworld') return;
            const o = this.overworldController;
            o.syncFollowers(0);
            l.map.leave([o.player, ...o.followers.entities], Object.fromEntries(o.companionsHere().map((c, i) => [c.name, o.followers.entities.filter((e) => e.remote && e.spriteKey)[i]])));
            this._parting = l.map;
        }
        const map = this._parting;
        if (map && !map.partFor(dt, this.overworldController.player.x, this.overworldController.player.y)) this._parting = null;
    }
    /** a clear sheet the size of the screen */
    _layer(name) {
        const c = this[name] || (this[name] = document.createElement('canvas'));
        c.width = this.canvas.width; c.height = this.canvas.height;
        return c;
    }

    changeScene(sceneName, sceneContext = {}) {
        if ((sceneName === 'overworld' || sceneName === 'battle' || sceneName === 'title') && this.encounterController && this.encounterController.map) this._closeMap(sceneName);
        if (this._parting) { this._parting.partFor(Infinity, 0, 0); this._parting = null; }   // (on to something else before the camera was back)
        if (this.currentScene === 'encounter' && sceneName !== 'encounter') audioManager.stopVoice();   // a voice never follows you out of an encounter
        console.log(`[SceneManager] Switching to: ${sceneName}`);
        this.currentScene = sceneName;
        // the game menu closes when the player is back in the world (or a fight, an encounter, a shop, the title...)
        if (!MENU_HUB_SCENES.has(sceneName)) MenuHub.active = false;
        if (sceneName === 'workshop' && this.workshopController && this.workshopController.stationId !== 'any') MenuHub.active = false;

        // First-visit control tips: a card for this screen if it has not been seen (the scene beneath is paused until it is dismissed)
        this.tutorial.cancel();
        if (sceneName === 'title') this._tipsReady = false;
        if (sceneName === 'overworld') this._tipsReady = true;
        // (not over the party screen when it is only a pick: a swap in a fight, a switch in an encounter; its card is about managing the party)
        const isPick = sceneName === 'party' && this.partyController && this.partyController.mode !== 'DEFAULT';
        if (this._tipsReady && !isPick) this.tutorial.show(sceneName);

        // Every arrival on the overworld (a new game, after a battle, an encounter, a shop, the menus) is a safe moment to save.
        // Saves from inside a house or cave too (SaveManager keeps the way back out), so loading returns to the same room.
        if (sceneName === 'overworld') SaveManager.autosaveSoon();
        if (sceneName === 'overworld') this._showDolosSign();
        // story characters on the map follow the player's story: after meeting Nikolai the cats are gone and he turns to face you (WorldManager)
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.refreshStoryObjects) this.worldManager.refreshStoryObjects();
        // patrols killed or sent off in an earlier act are back on their rounds (world/patrols.js): the act was reached here, by another player, or before a load
        if (sceneName === 'overworld' && this.worldManager) respawnPatrols(this.worldManager);
        // a patrol held still for its encounter walks its round again (WorldManager.holdWanderer)
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.releaseWanderers) this.worldManager.releaseWanderers();
        // the madwoman near where a new game begins (encounter weeping_woman): picked as the player first stands there
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeWeepingWoman) this.worldManager.noticeWeepingWoman();
        // the Stranger's grave (his quest shackled7): picked and pinned on the map the first time the player is back outside with it
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeStrangerGrave) this.worldManager.noticeStrangerGrave();
        // Vicus Paludis and the hooded man's camp by it, from the Arc Knight's death: founded, kept as the story has it, and pinned on the map until Darius is dead
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticePaludis) this.worldManager.noticePaludis();
        // the tracks from the desert fort's gate to the sand cave where a strip of Codey's cape lies (codey_cape)
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeCodeyTracks) this.worldManager.noticeCodeyTracks();
        // before that, the fort he waits in to clear (stranger_fort): its walls noted for the hunt, its hostiles counted (story/hunts.js)
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeDesertFort) this.worldManager.noticeDesertFort();
        // where the miragewright's sand gathered (codey3): picked near the player and pinned on the map, the pin gone once the Dry Kraken is dead
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeKrakenSand) this.worldManager.noticeKrakenSand();
        // act 3: Mentoras's camp outside a Panzerian outpost (claimed once, then pinned)
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeMentorasCamp) this.worldManager.noticeMentorasCamp();
        if (sceneName === 'overworld' && this.worldManager && this.worldManager.noticeCampOutpost) this.worldManager.noticeCampOutpost();   // the outpost to storm, its hatch

        const targetBGM = this.resolveTargetBGM(sceneName, sceneContext);
        if (targetBGM !== null) {
            if (gameState.world.currentBgm !== targetBGM) {
                gameState.world.currentBgm = targetBGM;
                events.emit('PLAY_MUSIC', { id: targetBGM, fadeTime: 1.0 });
            }
        }

        if (sceneName === 'overworld') this._settleQuests();   // a step finished in the fight just won: the next one, at once
        const nightBed = this.resolveNightBed(sceneName);
        if (nightBed !== null) audioManager.setNightBed(nightBed, nightBed === 'none' ? 1.0 : 3.0);
        const targetAmbience = this.resolveTargetAmbience(sceneName);
        if (targetAmbience !== null) {
            if (targetAmbience === 'none') {
                events.emit('STOP_AMBIENCE', { fadeTime: 1.0 });
            } else {
                events.emit('PLAY_AMBIENCE', { id: targetAmbience, fadeTime: 2.0 });
            }
        }
    }

    setupEventListeners() {
        events.on('PLAY_MUSIC', (data) => {
            if (gameState && gameState.world) {
                gameState.world.currentBgm = data.id;
            }
        });

        // the music changes within a fight (a boss's next phase: battle/bossPhases.js), and stays so if the fight is left and come back to
        events.on('BATTLE_MUSIC', ({ id }) => {
            if (!this.currentScene || this.currentScene !== 'battle') return;
            this.activeBattleBGM = id;
            events.emit('PLAY_MUSIC', { id, fadeTime: 1.5 });
        });

        // A stage that calls for silence (bgm: 'none', see the prologue's broken chain) stops the music, so nothing is "current" any more: the next scene
        // (the overworld) must start its own track again even when it is the very track that was playing before the silence.
        events.on('STOP_MUSIC', () => {
            if (gameState && gameState.world) {
                gameState.world.currentBgm = null;
            }
        });

        // GAME_OVER: the whole party has fallen (a lost battle, a deadly encounter), alone or in a multiplayer world: never the title screen. Its bag and
        // coin stay behind in a grave where it fell (world/graves.js), and it wakes at its last rest point (a bonfire, a bedroll; the world's
        // starting spot when it has never rested) with a quarter of its health.
        // Anything that used to emit CHANGE_SCENE { scene: 'game_over' } ends up here too.
        events.on('GAME_OVER', () => {
            if (this.gameOverActive) return;
            this.gameOverActive = true;
            this.transitionRenderer.start(() => {
                this.input.reset();
                this.activeBattleBGM = null;
                this.activeEncounterBGM = null;
                const p = gameState.player;
                const shared = multiplayerSession.active;
                const me = shared ? multiplayerSocial.me : null;
                const leader = (gameState.party.members || [])[0];
                const grave = this.worldManager ? dropGrave(this.worldManager, p.col, p.row, me, me ? multiplayerSocial.nameOf(me) : (leader && leader.name) || null) : null;
                for (const m of gameState.party.members || []) {
                    if (!m) continue;
                    if (m.clearAllStatusEffects) m.clearAllStatusEffects();
                    m.hp = Math.max(1, Math.ceil((m.maxHp || 1) / 4));
                }
                if (gameState.world.isInterior) this._leaveInterior();
                const spot = p.respawn || this.worldManager.findSpawnPoint();
                this.overworldController.warpTo(spot.col, spot.row);
                this.overworldController.isLocked = false;
                this._prebuildWorld(spot.col, spot.row);
                const who = shared ? 'Your party was' : 'You were';
                multiplayerSession._say(grave
                    ? `${who} beaten. Your bag${grave.currency ? ` and ${coins(grave.currency)}` : ''} lie in a grave where you fell.`
                    : `${who} beaten, but woke where you last rested.`);
                this.changeScene('overworld');   // (which saves the game: what was lost stays lost)
                this.gameOverActive = false;
            }, 'fade', { speed: 0.5, color: '#000000' });
        });

        events.on('CHANGE_SCENE', ({ scene, data }) => {
            if (scene === 'game_over') { events.emit('GAME_OVER'); return; }
            const run = () => {
                this.input.reset();
                if (data && data.menu) MenuHub.active = true;   // into the game menu (the Menu button, a menu shortcut, a tab)

                // Back on the overworld (after a battle, an encounter, a menu): a fallen member must never be left in the first slot
                if (scene === 'overworld') PartyManager.ensureLivingLeader();

                // A New Game replaces the autosave: keep the old one as 'previous'
                const mpJoin = !!(data && data.mpJoin);   // a multiplayer guest stepping into the host's world: not a new game of their own
                if (this.currentScene === 'character-creator' && scene === 'overworld' && !mpJoin) {
                    SaveManager.backupAutosave();
                    gameState.world.discoveredChunks = [];   // a new world has been seen by no one
                    gameState.world.waypoints = [];          // ... and holds no banners
                    gameState.world.mapMarkers = [];         // ... and no pins on the map
                    this.tutorial.store.reset();   // every new game shows each screen's control card again (Settings > Replay Tips does the same by hand)
                }

                // A new game (coming from the character creator) or a loaded one (LOAD_GAME passes buildWorld) builds the world from gameState.seed
                if ((this.currentScene === 'character-creator' || (data && data.buildWorld)) && scene === 'overworld') {
                    console.log(`%c[SceneManager] Generating World with finalized seed: ${gameState.seed}`, 'color: #00ff00');
                    if (this.worldManager && this.worldManager.dropPendingWork) this.worldManager.dropPendingWork();   // the old world is gone: never finish its plans in the new one
                    this.worldManager = new WorldManager();
                    this.outsideWorld = null;
                    this._worldOutside();   // (a save made indoors: the land outside is made now, while the screen loads, for the world map)
                    this.overworldController = new OverworldController(this.input, this.config, this.worldManager);
                    this.encounterController = new EncounterController(this.input, this.config, this.worldManager);
                    this.battleController = new BattleController(this.input, this.config, this.worldManager);
                    if (!gameState.world.isInterior && this.worldManager.terrain && this.worldManager.terrain.castles) this.worldManager.terrain.castles.castles.prepare();   // (the capital's plan, a second's work, while the screen is dark)
                    this._prebuildWorld(gameState.player.col, gameState.player.row);
                }

                // A NEW game opens with the prologue, an encounter that plays on the fresh world and ends on the overworld (the encounter
                // is started here, not by an object on the map, so it has no col / row to clear afterwards).
                // (A multiplayer guest whose character was made for a world started new together, `prologue`, plays it too, in the host's world.)
                if (scene === 'overworld' && ((this.currentScene === 'character-creator' && !mpJoin) || (mpJoin && data && data.prologue))) {
                    this.overworldController.isLocked = true;
                    this.activeEncounterBGM = null;
                    // a world started together: the host's prologue is shared, and every player who arrives while it plays is let in at the
                    // stage it has reached (each guest plays it alone until the host's answer comes: multiplayerSocial.askToJoin, auto)
                    const sharedPrologue = multiplayerSession.takeSharedPrologue();
                    this.encounterController.start('prologue', {}, sharedPrologue ? multiplayerSocial.startPrologue() : null);
                    this.changeScene('encounter');
                    if (mpJoin && data && data.prologue) {
                        const host = multiplayer.room && multiplayer.room.players.find(p => p.isHost);
                        if (host && host.id !== multiplayerSocial.me) multiplayerSocial.askToJoin(host.id, { auto: true, retry: 10 });
                    }
                    return;
                }

                if (scene === 'overworld') {
                    this.overworldController.isLocked = false;

                    // Fast travel from the world map (WorldMapController.fastTravel): the party has paid; put it down beside the banner and move the clock by the tiles it crossed
                    if (data && data.fastTravel) {
                        const wp = findWaypoint(data.fastTravel.id);   // mine, or a party member's (shared/world/waypoints.js)
                        if (wp && this.worldManager) {
                            const at = landingTile(this.worldManager, wp);
                            this.overworldController.warpTo(at.col, at.row);
                            TimeSystem.advance(data.fastTravel.minutes || 0);
                            events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.6 });
                        }
                    }
                    
                    // a story that carries the party off (TRAVEL: maulwurf.js): out of whatever they are in, and down at the place, where they
                    // wake from now on when they are beaten
                    if (data && data.travel) this._travelTo(data.travel);

                    // --- FIX: Check for the map object destruction payload ---
                    if (data && data.col !== undefined && data.row !== undefined) {
                        console.log(`[SceneManager] Removing object at ${data.col}, ${data.row} after encounter.`);
                        this.worldManager.modifyWorld(data.col, data.row, null);
                    }
                }

                if (scene === 'character_summary') {
                    this.characterSummaryController = new CharacterSummaryController(this.input, data);
                }
                if (scene === 'level_up') {
                    this.levelUpController.init(data);
                }
                if (scene === 'party') {
                    this.partyController.init(data || {});
                }
                if (scene === 'title') {
                    this.titleController.refreshSaveState();   // "Load Game" is greyed out until a save exists
                }
                if (scene === 'journal') {
                    this.journalController.init();
                }
                if (scene === 'world_map') {
                    this.worldMapController.init({ ...(data || {}), worldManager: this.worldManager, outside: this._worldOutside() });
                }
                if (scene === 'shop') {
                    this.shopController.init(data || {});
                }
                if (scene === 'workshop') {                 // <-- NEW
                    this.workshopController.init(data || {});
                }
                if (scene === 'saves') {
                    this.savesController.init(data || {});   // { mode: 'game' | 'title' }
                }
                if (scene === 'settings') {
                    this.settingsController.init(data || {});   // { from: 'game' | 'title' }
                }
                if (scene === 'multiplayer') {
                    this.multiplayerController.init(data || {});
                }
                if (scene === 'trade') {
                    this.tradeController.init(data || {});
                }

                this.changeScene(scene);
            };
            // a tab of the game menu: straight to the other screen, no fade
            if (data && data.menuTab) run();
            else if (scene === 'overworld' && this.currentScene === 'encounter' && this.encounterController.map && !(data && data.travel)) this._leaveEncounter(run);
            else this.transitionRenderer.start(run, 'fade');
        });

        // the game menu (the overworld's Menu button, Esc, or a menu shortcut): opens on the tab asked for
        events.on('OPEN_MENU', ({ tab } = {}) => { this.openMenuTab(tab || 'party', false); });

        // EXPLICT OPEN_SHOP LISTENER
        events.on('OPEN_SHOP', (data) => {
            console.log("1. EVENT RECEIVED DATA:", data);
            events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.6 });
            this.transitionRenderer.start(() => {
                this.shopController.init(data || {});
                this.changeScene('shop', data);
            }, 'wipe', { speed: 3.5 });
        });

        // EXPLICT OPEN_WORKSHOP LISTENER <-- NEW
        events.on('OPEN_WORKSHOP', (data) => {
            const run = () => {
                this.input.reset();
                if (data && data.menu) MenuHub.active = true;   // the Crafting tab of the game menu (a station's workshop is not part of it)
                this.workshopController.init(data || {});
                this.changeScene('workshop', data);
            };
            if (data && data.menuTab) { run(); return; }
            events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.6 });
            this.transitionRenderer.start(run, 'wipe', { speed: 3.5 });
        });

        // Overworld abilities that need the live scene hand it over here (AbilitySystem.worldActionHandler). An Escape Rope is the same as walking out of the interior:
        // lock the player, then run the normal exit-door warp (sound, fade, restore the saved overworld and the spot just outside the entrance).
        // The Waypoint item plants its banner on the tile in front of the player (not indoors, not where something stands); nothing is spent when it cannot
        AbilitySystem.waypointPlacer = () => {
            if (!this.worldManager || gameState.world.isInterior) return { success: false, message: 'A banner needs open ground: not in here.' };
            const p = gameState.player;
            const at = frontTile(p.col, p.row, p.direction);
            const r = placeWaypoint(this.worldManager, at.col, at.row, this.worldManager.getElevation(p.col, p.row));
            if (r.success) events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.5 });
            return r;
        };
        AbilitySystem.worldActionHandler = (action) => {
            if (action.type === 'exit_interior' && gameState.world.isInterior && gameState.world.savedOverworld) {
                this.overworldController.isLocked = true;
                events.emit('INTERACT', { type: 'WARP', id: 'exit_interior', context: { toWorld: true } });   // all the way out, from however deep
            } else if (action.type === 'start_encounter' && action.encounterId) {
                // A bedroll (or any item that opens an encounter): lock the player and open it like an object's encounter. Ending it returns to the overworld, which unlocks.
                this.overworldController.isLocked = true;
                events.emit('INTERACT', { type: 'ENCOUNTER', id: action.encounterId, context: action.context || {} });
            } else if (action.type === 'advance_time') {
                // a rest out in the open is where a beaten party wakes in a multiplayer world (GAME_OVER)
                if (!gameState.world.isInterior) gameState.player.respawn = { col: gameState.player.col, row: gameState.player.row };
                // A bedroll: fade to black, move the clock while the screen is dark (the light, the music and the buffs follow it), fade back in. The player stays
                // locked until the picture is back. Used from a menu, the fade covers the menu and the player is left as they were.
                const onOverworld = this.currentScene === 'overworld';
                if (onOverworld) this.overworldController.isLocked = true;
                events.emit('PLAY_SFX', { id: 'restSfx', volume: 0.7 });
                this.transitionRenderer.start(() => {
                    TimeSystem.advance(action.minutes);
                }, 'fade', {
                    speed: 0.9,
                    hold: 0.8,
                    onDone: () => { if (onOverworld) this.overworldController.isLocked = false; }
                });
            } else {
                console.warn('[SceneManager] Unhandled world action:', action);
            }
        };

        events.on('INTERACT', (data) => {
            if (data.type === 'ENCOUNTER') {
                // a chest, a gravestone, a stranger, a line of sight... In a party of players, the ones near me are pulled in and vote; I lead it
                // (the same shared encounter as a random one, START_ENCOUNTER below)
                // an encounter marked `personal` (the quest giver: it is about this player's own quests) is never shared
                const personal = !!(encounterDefinitions[data.id] && encounterDefinitions[data.id].personal);
                // a map character or object already in another player's encounter (a bear, a madman, a chest): left to them
                const ctx = data.context || {};
                // (a wanderer is known by its home, the cell every screen agrees on while it walks its round)
                const there = ctx.objectId && this.worldManager && this.worldManager.getObject ? this.worldManager.getObject(ctx.col, ctx.row) : null;
                const [hc, hr] = there && there._home ? there._home : [ctx.col, ctx.row];
                const holder = ctx.objectId && multiplayerSocial.claimedBy(hc, hr);
                if (holder) {
                    multiplayerSocial._say(`${holder} is already facing that.`);
                    if (this.overworldController) this.overworldController.isLocked = false;
                    return;
                }
                if (ctx.objectId) multiplayerSocial.claimObject(hc, hr, there && there.wander ? [there.col, there.row] : null);
                // a wanderer stops where it stands while its encounter (and any fight) is on, and the encounter knows it by its home (DESTROY_OBJECT)
                if (there && there._home && there.wander) {
                    data = { ...data, context: { ...ctx, home: [hc, hr] } };
                    if (this.worldManager.holdWanderer) this.worldManager.holdWanderer(there);
                }
                const mp = multiplayerSocial.sharesEncounter(data.id) && !personal && !data.noShare
                    ? multiplayerSocial.startPartyEncounter({ encounterId: data.id, context: data.context || {}, bgm: data.context?.bgm || null, quiet: true })
                    : null;
                this._openEncounter(data.id, data.context, mp, data.context?.bgm || null);
            } else if (data.type === 'WARP') {
                events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.8 });
                this.transitionRenderer.start(() => {
                    if (data.id === 'procedural_room_trigger') {
                        // a village being planned ahead is finished now, while the overworld is still the world (inside, cells are keyed to the room)
                        if (this.worldManager && this.worldManager.finishPendingWork) this.worldManager.finishPendingWork();
                        const w = gameState.world;
                        // (`through`: a second way into a house, known by its front door's id: the cellar of the governor's mansion, under the floor of another house. Its rooms are
                        // those behind that door, and until Darius is dead the way out is back by the cellar; then, by the front.
                        // `returnDy`: back up that many rows below the way down itself, which is wider than whoever walks into it)
                        const town = data.through === 'PALUDIS_MANSION_DOOR' ? paludisPlan() : null, door = town ? { col: town.mansionDoor[0], row: town.mansionDoor[1] } : data.context;
                        if (w.isInterior && w.savedOverworld) {
                            // A way further down from inside an interior (the hidden staircase in a cave, down into the catacombs): the interior we are in
                            // goes on a stack, with the spot at the foot of the stairs, so climbing back up returns to it (the overworld stays saved below it).
                            // The deeper interior's id is the outer one's plus the stair's cell, so its changes are its own and it is the same on every visit.
                            if (!Array.isArray(w.interiorStack)) w.interiorStack = [];
                            w.interiorStack.push({ type: w.interiorType, id: w.interiorId, seed: gameState.seed, ...(data.returnDy ? { returnCol: data.context.col, returnRow: data.context.row + data.returnDy } : { returnCol: gameState.player.col, returnRow: gameState.player.row + 1 }) });
                            gameState.seed = town ? w.savedOverworld.seed + (door.col * 73856) + (door.row * 19349) : gameState.seed + (data.context.col * 73856) + (data.context.row * 19349) + 104729;
                            w.interiorId = town ? `${door.col}_${door.row}` : `${w.interiorId}_${data.context.col}_${data.context.row}`;
                            if (town) w.savedOverworld.front = { col: door.col, row: door.row + 1 };
                        } else {
                            // the biome of the village the door stands in (a workshop's resident can depend on it: InteriorFactory.workshopResident)
                            try { const biome = this.worldManager && this.worldManager.getBiomeAt(data.context.col, data.context.row); w.interiorBiome = (biome && biome.id) || null; }
                            catch (e) { w.interiorBiome = null; }
                            // Save Overworld state
                            // out again a row below the door (`returnDy` on the warp: another row, the keep's door standing on the terrace itself)
                            w.savedOverworld = {
                                seed: gameState.seed,
                                returnCol: data.context.col,
                                returnRow: data.context.row + (data.returnDy ?? 1)
                            };
                            w.interiorStack = [];
                            this.outsideWorld = this.worldManager;   // (kept for the world map, which can be looked at from inside: _worldOutside)
                            // Shift into interior state
                            gameState.seed = gameState.seed + (door.col * 73856) + (door.row * 19349);
                            w.interiorId = `${door.col}_${door.row}`;
                        }
                        w.isInterior = true;
                        // (`roomTypes`: the kind of room by the biome the door stands in, a cave mouth in the snow leading into an ice cave)
                        w.interiorType = (data.roomTypes && !w.interiorStack.length && data.roomTypes[w.interiorBiome]) || data.roomType || 'HOUSE_INTERIOR';
                        w.interiorMapId = null;   // a map read in an earlier visit is spent

                        // Generate the interior map
                        this.worldManager = new WorldManager();

                        // --- FIX: Give the interior map to ALL controllers! ---
                        this.overworldController.worldManager = this.worldManager;
                        this.encounterController.worldManager = this.worldManager;
                        this.battleController.worldManager = this.worldManager;

                        const interiorSpawn = (data.through && this.worldManager.terrain.cellarSpawn && this.worldManager.terrain.cellarSpawn()) || this.worldManager.findSpawnPoint() || { col: 3, row: 5 };
                        this.overworldController.warpTo(interiorSpawn.col, interiorSpawn.row);
                        this.overworldController.isLocked = false;
                    } else if (data.id === 'exit_interior' && !(data.context && data.context.toWorld) && (gameState.world.interiorStack || []).length && (data.below || !(gameState.world.savedOverworld.front && hasWorldFlag('darius_slain')))) {
                        // up the stairs out of a deeper interior (the catacombs): back into the one above it, at the foot of the stairs
                        const back = this._leaveToOuterInterior();
                        this.overworldController.warpTo(back.returnCol, back.returnRow);
                        this.overworldController.isLocked = false;
                    } else if (data.id === 'exit_interior') {
                        const saved = this._leaveInterior();
                        if (saved) {
                            const at = saved.front && hasWorldFlag('darius_slain') ? saved.front : { col: saved.returnCol, row: saved.returnRow };
                            this.overworldController.warpTo(at.col, at.row);
                            this.overworldController.isLocked = false;
                            this._prebuildWorld(at.col, at.row);
                        }
                    }

                    this.activeEncounterBGM = null;
                    this.changeScene('overworld');
                }, 'fade', { speed: 2.0 });
            }
        });

        events.on('START_ENCOUNTER', (data) => {
            if (!data.quiet) events.emit('PLAY_SFX', { id: 'cinematicBoom', volume: 1.0 });   // quiet: an encounter the party walked up to (a chest...)
            // a party of players: an encounter I start pulls in the party near me (I lead it, everyone votes: engine/multiplayerSocial.js, EncounterController)
            // (an encounter marked `personal` is this player's own, never shared: the quest giver, the end of act 1 that every player plays for themselves)
            const personal = !!(encounterDefinitions[data.encounterId] && encounterDefinitions[data.encounterId].personal);
            // (`players`: the players of the fight it follows, who are in it whatever screen they are on; `noShare`: this player's alone, the
            // encounter after a fight whose leader's never came, or A Dark Truth owed to an old save)
            const wanted = (data.players && data.players.length > 1) || multiplayerSocial.sharesEncounter(data.encounterId);
            const mp = data.mp || (wanted && !personal && !data.noShare && multiplayerSession.active ? multiplayerSocial.startPartyEncounter(data) : null);
            this._openEncounter(data.encounterId, data.context || {}, mp, data.bgm || data.context?.bgm || null);
        });

        events.on('START_BATTLE', (data) => {
            events.emit('PLAY_SFX', { id: 'battleStart', volume: 0.9 });
            const difficulty = gameState.difficulty || 'normal';
            const globalOffset = DIFFICULTY_MODIFIERS[difficulty]?.enemyLevelOffset || 0;
            // The act (story/actDefinitions.js) makes every enemy a little stronger: more levels, and a few extra abilities and traits for each kind
            // A party of several players meets stronger enemies (PARTY_SCALING.LEVELS_PER_PLAYER for every player beyond the first)
            const playerLevels = (multiplayerSocial.playerCount() - 1) * PARTY_SCALING.LEVELS_PER_PLAYER;
            const baseLevel = PartyManager.getHighestLevel() + globalOffset + ActSystem.getEnemyLevelOffset() + playerLevels;
            // Dolos's attention (story/dolos.js): his gaze makes the world's enemies stronger, his respite weaker. Never a boss or its limbs.
            const dolosLevel = Dolos.effects(gameState, ActSystem.isBloodMoon((gameState.world.time || 0) / 60)).enemyLevel;

            // `afterVictory: { encounterId }`: an encounter that plays when this fight is won, in place of going straight back to the overworld
            this.pendingAfterVictory = data.afterVictory && data.afterVictory.encounterId
                ? { encounterId: data.afterVictory.encounterId, context: { ...(data.context || {}) } }
                : null;

            const scaledEnemies = [];
            
            for (const enemyData of data.enemies) {
                if (enemyData.stats || enemyData.state) {   // already a built entity (a shackled companion who turned on the party)
                    scaledEnemies.push(enemyData);
                    continue;
                }
                
                const enemyId = typeof enemyData === 'string' ? enemyData : enemyData.id;
                let finalLevel = Math.max(1, baseLevel);
                let factoryOverrides = { level: finalLevel };

                if (typeof enemyData === 'object') {
                    const specificOffset = enemyData.levelOffset || 0;
                    finalLevel = Math.max(1, baseLevel + specificOffset);
                    const { id, levelOffset, outnumbered, ...restOfProperties } = enemyData;
                    factoryOverrides = { level: finalLevel, ...restOfProperties };
                }

                // a boss is tuned for three players: with fewer it has a share of its health (PARTY_SCALING.BOSS_HP_BY_PLAYERS)
                const enemyDef = ENTITY_DEFINITIONS[enemyId];
                // ... and so do its limbs (an enemy that `fallsWith` a boss: the Dry Kraken's tentacles)
                const bossOrLimb = enemyDef && ((enemyDef.tags || []).includes('BOSS') || (enemyDef.fallsWith && (ENTITY_DEFINITIONS[enemyDef.fallsWith]?.tags || []).includes('BOSS')));
                if (!bossOrLimb && dolosLevel) factoryOverrides.level = Math.max(1, factoryOverrides.level + dolosLevel);
                if (bossOrLimb) {
                    const factor = bossHpFactor(multiplayerSocial.playerCount());
                    if (factor !== 1) {
                        const base = { ...(enemyDef.baseStats || {}), ...(factoryOverrides.baseStats || {}) };
                        factoryOverrides = { ...factoryOverrides, baseStats: { ...base, maxHpMultiplier: (base.maxHpMultiplier || 1) * factor } };
                    }
                }

                const upgrade = ActSystem.getEnemyUpgrade(enemyId);
                if (upgrade) {
                    factoryOverrides = {
                        ...factoryOverrides,
                        abilities: [...(factoryOverrides.abilities || []), ...upgrade.abilities],
                        traits: [...(factoryOverrides.traits || []), ...upgrade.traits]
                    };
                }

                const enemyEntity = EntityFactory.create(enemyId, factoryOverrides);
                if (bossOrLimb) enemyEntity.state.bossShare = bossHpFactor(multiplayerSocial.playerCount());   // (its later phases get the same share: battle/bossPhases.js)
                // its moves come with the act, not its level (EntityModel.abilities): a level 12 madman in act I swings his weapon's first moves only
                if (!bossOrLimb) enemyEntity.state.actAbilityCap = ActSystem.getAct();
                // statuses it starts the fight with (an encounter's `enemyStatuses`: battle/combatantModel.js _applyStartingStatuses)
                if (typeof enemyData === 'object' && Array.isArray(enemyData.startingStatuses)) enemyEntity.startingStatuses = enemyData.startingStatuses;
                const makeItem = (defId, level) => {
                    const def = ItemDefinitions[defId];
                    return def ? ItemFactory.createItem(defId, { level: Math.min(def.maxLevel || 1, level) }) : null;
                };
                // its weapon grows with it, as a player's does (battle/enemyArms.js: a level 10 legionary carries a level 3 sword; never a boss)
                forgeEnemyWeapons(enemyEntity, makeItem, ItemDefinitions);
                // the acts deepen the Insights it knows (actDefinitions.js enemyInsightRanks: a rank-1 fire caster knows rank 2 in act II)
                ActSystem.scaleEnemyInsights(enemyEntity);
                // the act may make it stronger still: one more trait, better gear (actDefinitions.js enemyBoosts; never a boss)
                ActSystem.boostEnemy(enemyEntity, { makeItem });
                // and Dolos may have readied it against this party: a trait against its damage, armour, a weapon forged to its level (story/dolos.js)
                // (an outnumbered ambusher, SpawnTableFactory OUTNUMBERED, always: better equipped and trained, not given more health)
                Dolos.counter(enemyEntity, { makeItem, bossOrLimb, outnumbered: (typeof enemyData === 'object' && enemyData.outnumbered) || 0 }, gameState, ActSystem.isBloodMoon((gameState.world.time || 0) / 60));
                scaledEnemies.push(enemyEntity);
            }
            
            // where someone goes with the party for a stretch of the story (story/companions.js), every fight is fought with them, one of them on the field at a time beside two of the party
            if (!(data.allies && data.allies.length)) { const along = companionAllies(); if (along.length) data = { ...data, allies: along, allySlots: 1 }; }
            // `allies: [{ id, levelOffset }]`: fighters who stand with the party this once (Nikolai against the trappers), at the party's own level
            // (no difficulty or act offset: those make the enemies harder, not the friends)
            const allies = (data.allies || []).map(a => {
                const id = typeof a === 'string' ? a : a.id;
                if (!ENTITY_DEFINITIONS[id]) { console.warn(`[SceneManager] no entity "${id}" to fight beside the party`); return null; }
                const level = Math.max(1, PartyManager.getHighestLevel() + ((a && a.levelOffset) || 0));
                return EntityFactory.create(id, a && a.name ? { level, name: a.name } : { level });
            }).filter(Boolean);

            // a party of players: a fight I start pulls in the party near me (a fight out of a shared encounter: that encounter's players), played on
            // every one of their screens (engine/multiplayerSocial.js)
            const encMp = this.currentScene === 'encounter' && this.encounterController && this.encounterController.mp;
            const fromEncounter = encMp && encMp.players && encMp.players.length > 1 ? encMp.players : null;
            // (in a party of players every fight is a shared one, even with nobody near: a party member can walk up and ask to join it)
            if (fromEncounter || multiplayerSocial.sharesFights || (multiplayerSession.active && multiplayerSocial.partyPlayers().length > 0)) {
                multiplayerSocial.startPartyBattle(scaledEnemies, { background: data.background, weather: data.weather || null, bgm: data.bgm || (data.context && data.context.bgm) || null, noEscape: !!data.noEscape, betrayal: data.betrayal || null, players: fromEncounter, afterVictory: this.pendingAfterVictory, allies, allySlots: Number.isInteger(data.allySlots) ? data.allySlots : null });
                return;
            }

            const isFromOverworld = this.currentScene === 'overworld';
            const transitionType = isFromOverworld ? 'blade' : 'ethereal';
            const transitionSpeed = isFromOverworld ? 1.5 : 2.5;

            this.transitionRenderer.start(() => {
                console.log("[SceneManager] Handing off scaled entities to BattleController:", scaledEnemies);
                const context = data.context || {};
                context.backgroundId = data.background;
                context.weather = data.weather;
                if (data.noEscape) context.noEscape = true;   // a betrayal (or a story fight that says so): no Retreat
                context.allies = allies;
                if (Number.isInteger(data.allySlots)) context.allySlots = data.allySlots;   // only so many allies on the field (battleState.createBattleState)
                this.battleController.start(scaledEnemies, context);
                
                // --- FIX: Fallback to currently playing encounter music if no explicit BGM was passed ---
                const currentBGM = gameState.world?.currentBgm || null;
                const customBGM = data.bgm || context.bgm || (this.currentScene === 'encounter' ? currentBGM : null);
                this.activeBattleBGM = customBGM;

                this.changeScene('battle', { bgm: customBGM });
            }, transitionType, { speed: transitionSpeed, color: '#0a0a12' });
        });

        // LOAD_GAME { slot? }: restores a save into gameState, then enters the overworld with a freshly built world.
        events.on('LOAD_GAME', async ({ slot, fromGame } = {}) => {
            this.revelation.clear();
            // Loading from inside a running game: first keep the current position in the autosave, so nothing played since the last
            // autosave is lost (SaveManager.loadFromSlot then copies that autosave into the 'previous' slot).
            if (fromGame && slot && slot !== AUTOSAVE_SLOT && SaveManager.canSaveNow()) await SaveManager.autosave();
            SaveManager.loadFromSlot(slot).then(result => {
                if (!result.ok) {
                    events.emit('LOAD_FAILED', { error: result.error });
                    return;
                }
                events.emit('CHANGE_SCENE', { scene: 'overworld', data: { buildWorld: true } });
            });
        });

        // Closing the tab or switching away still saves the current position (localStorage writes are synchronous, so this is in time).
        const saveOnLeave = () => {
            if (this.currentScene === 'overworld' && this.overworldController && !this.overworldController.isLocked) SaveManager.autosave(5000);
        };
        window.addEventListener('pagehide', saveOnLeave);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveOnLeave(); });

        // a shared multiplayer fight (a duel, or a party's fight) starts on this player's screen (engine/multiplayerSocial.js)
        events.on('MP_START_BATTLE', ({ enemies, context, bgm, afterVictory }) => {
            events.emit('PLAY_SFX', { id: 'battleStart', volume: 0.9 });
            // what plays when this fight is won (the end of Darius: A Dark Truth), on every player's screen, not only on the one who started it
            if (afterVictory && afterVictory.encounterId) this.pendingAfterVictory = { encounterId: afterVictory.encounterId, context: { ...(afterVictory.context || {}) } };
            // a shared encounter that turned into this fight is over: its players, dice and vote must not outlive it (or every later fight and
            // encounter would pull in only the players of this one: multiplayerSocial.nearbyParty)
            if (this.encounterController && this.encounterController.mp) this.encounterController._leaveShared();
            if (this.overworldController) this.overworldController.isLocked = true;
            const fromOverworld = this.currentScene === 'overworld';
            this.transitionRenderer.start(() => {
                this.battleController.start(enemies, context);
                this.activeBattleBGM = bgm || null;
                this.changeScene('battle', { bgm: bgm || null });
            }, fromOverworld ? 'blade' : 'ethereal', { speed: fromOverworld ? 1.5 : 2.5, color: '#0a0a12' });
        });

        // the omens of Dolos's attention (story/dolos.js): a line on the overworld, kept until the party is back out on it
        events.on('DOLOS_SIGN', ({ text }) => {
            this.pendingDolosSign = text;
            if (this.currentScene === 'overworld') this._showDolosSign();
        });

        events.on('BATTLE_ENDED', (data) => {
            this.activeBattleBGM = null;
            // a duel is for nothing: both parties are put back as they were, win or lose, and nobody falls for good (after a hunt the loser pays the bounty)
            if (data.mp && multiplayerSocial.battleEnded(data.mp, data)) {
                this.pendingAfterVictory = null;
                events.emit('CHANGE_SCENE', { scene: 'overworld' });
                return;
            }
            const after = this.pendingAfterVictory;
            this.pendingAfterVictory = null;
            {
                const members = (gameState.party.members || []).filter(Boolean);
                const hp = members.reduce((s, m) => s + Math.max(0, m.hp || 0), 0), max = members.reduce((s, m) => s + (m.maxHp || 0), 0);
                Dolos.recordFight({ victory: !!data.victory, fled: !!data.fled, hpLeft: max ? hp / max : 1, fallen: members.filter(m => (m.hp || 0) <= 0).length });
            }
            if (data.victory && !data.fled && after) {
                // e.g. the end of Darius the Groveler: the act changes in an encounter of its own. The fight is over, so its music is too: unless the
                // encounter's opening stage picks its own (or silence), the overworld's music comes back (Nikolai thanking you after the snow leopards)
                const music = this._afterBattleBgm(after.encounterId);
                // a party's fight: ONE encounter after it, led by the fight's leader, with every player of the fight in it (on the others'
                // screens it comes from the leader: multiplayerSocial.awaitAfterFight; alone if it never comes)
                const def = encounterDefinitions[after.encounterId];
                const mp = data.mp;
                const shared = !!(mp && mp.kind === 'party' && Array.isArray(mp.players) && mp.players.length > 1 && !(def && def.personal) && multiplayerSession.active);
                const solo = () => events.emit('START_ENCOUNTER', { encounterId: after.encounterId, context: after.context, noShare: true, ...music });
                if (shared && mp.authority !== mp.me && multiplayerSocial.awaitAfterFight(after.encounterId, solo)) return;
                events.emit('START_ENCOUNTER', { encounterId: after.encounterId, context: after.context, players: shared ? mp.players : undefined, ...music });
            } else if (data.victory && !data.fled && mirageVortexDue()) {
                // "Behind the Mirage": the miragewright died in this fight; its body bursts into sand that gathers in the distance (story/storyAmbush.js)
                events.emit('START_ENCOUNTER', { encounterId: 'mirage_vortex', noShare: true, ...this._afterBattleBgm('mirage_vortex') });
            } else if (data.victory) {
                events.emit('CHANGE_SCENE', { scene: 'overworld' });
            } else {
                console.log("[SceneManager] Game Over...");
                events.emit('GAME_OVER');
            }
        });

        events.on('REQUEST_PARTY_SWAP', (data) => {
            this.transitionRenderer.start(() => {
                this.partyController.init({
                    mode: data.mode || 'BATTLE_SELECT',
                    activeIndices: data.activeIndices,
                    pickable: data.pickable,
                    callback: data.callback,
                    members: data.members, owners: data.owners, title: data.title
                });
                this.changeScene('party');
            }, 'wipe', { speed: 3.0 });
        });

        events.on('CHARACTER_RECRUITED', (data) => {
            // An enemy that joins the party loses the enemy-only level HP bonus, so an ally is exactly as tough as a player-built character of the same level.
            EntityFactory.removeLevelEdge(data.character);
            CorruptionSystem.cleanseNatural(data.character);   // one of the shackled who joins is no longer born cursed

            this.transitionRenderer.start(() => {
                this.characterSummaryController = new CharacterSummaryController(this.input, {
                    character: data.character
                });
                this.changeScene('character_summary');
            }, 'wipe', { speed: 3.0 });
        });

        events.on('TOGGLE_CHARACTER_SUMMARY', (data) => {
            events.emit('PLAY_SFX', { id: 'cinematicBoom', volume: 0.7 });
            this.transitionRenderer.start(() => {
                this.characterSummaryController = new CharacterSummaryController(this.input, {
                    character: data.combatant,
                    returnScene: 'battle',
                    phase: data.phase,
                    onItemSelected: data.onItemSelected
                });
                this.changeScene('character_summary');
            }, 'wipe', { speed: 4.0 });
        });
    }

    setupInputRouting() {
        window.addEventListener('keydown', this._handleGlobalKeydown);
    }

    _handleGlobalKeydown(e) {
        // "~" (Backquote) shows / hides the debug overlay on any screen, even under a tip card or a fade. Not while the developer console is being typed in.
        if (e.code === 'Backquote' && !e.repeat && !(this.devConsole && this.devConsole.isOpen)) {
            if (e.preventDefault) e.preventDefault();
            debugOverlay.toggle();
            return;
        }
        if (this.transitionRenderer.isActive && this.transitionRenderer.state === 'FADE_OUT') return;

        if (this.revelation.blocking) {
            if (e.preventDefault) e.preventDefault();
            if (!e.repeat && !/^(Shift|Control|Alt|Meta|CapsLock)/.test(e.code)) this.revelation.press();
            return;
        }

        // A tip card is up: it takes every key. Any key but a bare modifier (or a held key repeating) eases it out once it has been up a moment.
        if (this.tutorial.blocking) {
            const modifier = /^(Shift|Control|Alt|Meta|CapsLock)/.test(e.code);
            if (e.code !== 'Backquote' && !modifier && !e.repeat && this.tutorial.canDismiss) {
                if (e.preventDefault) e.preventDefault();
                this._dismissTutorial();
            }
            return;
        }

        // "/" opens the developer console (in a game with cheats on, or as the chat in a multiplayer world) and T opens the chat, in the overworld when
        // nothing else has the screen (a scene is not loading, no menu is up). With cheats on, "/" opens it in a battle too (/kill and the like)
        const keyFree = this.devConsole && !this.devConsole.isOpen && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !this.transitionRenderer.isActive && !multiplayerSocial.prompt;
        const consoleFree = keyFree && this.currentScene === 'overworld' && !this.overworldController.isLocked;
        const inBattle = keyFree && gameState.cheats === true && this.currentScene === 'battle' && !!this.battleController.devBattle();
        if ((inBattle || (consoleFree && (gameState.cheats === true || multiplayerSession.active))) && e.code === 'Slash' && this.devConsole) {
            e.preventDefault();
            this.devConsole.open('/');
            return;
        }
        if (consoleFree && multiplayerSession.active && e.code === 'KeyT') {
            e.preventDefault();
            this.devConsole.open('');
            return;
        }

        // a player asks to join this encounter or fight (ui/playPrompt.js): the question has the keys while it is up
        const asked = activePlayPrompt(this.currentScene);
        if (asked) {
            if (e.preventDefault) e.preventDefault();
            if (!e.repeat) playPromptKey(asked, e.code);
            return;
        }

        // the game menu: Tab / Shift+Tab go to the next / previous tab
        if (e.code === 'Tab' && this._menuTab() && !e.ctrlKey && !e.altKey && !e.metaKey) {
            if (e.preventDefault) e.preventDefault();
            if (!e.repeat && !this.transitionRenderer.isActive) this._stepMenuTab(e.shiftKey ? -1 : 1);
            return;
        }

        const activeController = this._getActiveController();
        // the game menu's tab row, reached with Up / W from the top of a menu screen: Left / Right pick a tab, Enter opens it, Down goes back
        if (this._menuRowKey(e, activeController)) return;
        const before = this._menuRowCandidate(e, activeController);
        if (activeController && activeController.handleKeyDown) {
            activeController.handleKeyDown(e.code, e);
        }
        if (before) this._menuRowAfterUp(before, activeController);
    }

    /* Typing a name (a save, a character): every key is a letter, none moves to the tabs. */
    _typingName(controller) {
        return !!(controller && (controller.isEditingName || (controller.logic && controller.logic.isEditingName)));
    }

    /** Up / W on a menu screen (not the map, whose keys pan it): what the screen's cursor was on, so _menuRowAfterUp can tell whether it
     *  was already at the top. Null when this key cannot reach the tab row. */
    _menuRowCandidate(e, controller) {
        if (this._menuRow || !(e.code === 'ArrowUp' || e.code === 'KeyW') || e.ctrlKey || e.altKey || e.metaKey) return null;
        const tab = this._menuTab();
        if (!tab || tab === 'map' || !controller || !controller.getFocusId || this._typingName(controller) || this.transitionRenderer.isActive) return null;
        return { focus: controller.getFocusId(), mode: controller.inputMode };
    }

    /** After the screen had its Up: the cursor did not move (it was at the top), or it wrapped round to the bottom - go up to the tabs instead. */
    _menuRowAfterUp(before, controller) {
        if (before.mode !== 'keyboard') return;   // that Up only woke the keyboard cursor
        const now = controller.getFocusId();
        let wrapped = false;
        if (now !== before.focus && before.focus) {
            const boxes = (controller.getHitboxes && controller.getHitboxes()) || [];
            const a = boxes.find(b => b.id === before.focus), b = boxes.find(h => h.id === now);
            wrapped = !!(a && b && b.y > a.y);
            if (wrapped && controller.setFocusFromPointer) controller.setFocusFromPointer(before.focus, now);   // put the cursor back for Down
        }
        if (now !== before.focus && !wrapped) return;
        this._menuRow = this._menuTab();
        this._menuRowScene = this.currentScene;
        events.emit('PLAY_SFX', { id: UI_SFX.hover, volume: UI_SFX_VOLUME.hover, pitch: uiPitch() });
    }

    /** A key while the tab row has the keyboard. Returns true when the row took it. */
    _menuRowKey(e, controller) {
        if (!this._menuRow) return false;
        const tab = this._menuTab();
        if (!tab || !controller || controller.inputMode === 'mouse' || this._typingName(controller)) { this._menuRow = null; return false; }
        const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
        if (step) {
            if (e.preventDefault) e.preventDefault();
            const off = this._menuDisabled();
            let next = stepMenuTab(this._menuRow, step);
            while (off.has(next) && next !== this._menuRow) next = stepMenuTab(next, step);
            if (next !== this._menuRow) {
                this._menuRow = next;
                events.emit('PLAY_SFX', { id: UI_SFX.hover, volume: UI_SFX_VOLUME.hover, pitch: uiPitch() });
            }
            return true;
        }
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
            if (e.preventDefault) e.preventDefault();
            if (e.repeat || this.transitionRenderer.isActive) return true;
            if (this._menuRow === tab) { this._menuRow = null; return true; }   // the open one: back down into it
            const id = this._menuRow;
            if (this._pickMenuTab(id) === true) this._menuRow = id;   // the new screen opens with the row still selected
            return true;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            if (e.preventDefault) e.preventDefault();
            this._menuRow = null;
            controller.focusParked = false;
            events.emit('PLAY_SFX', { id: UI_SFX.hover, volume: UI_SFX_VOLUME.hover, pitch: uiPitch() });
            return true;
        }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { if (e.preventDefault) e.preventDefault(); return true; }
        this._menuRow = null;   // Esc and the rest: the screen has them as usual
        controller.focusParked = false;
        return false;
    }

    // ========================================================
    // THE GAME MENU (ui/menuTabs.js)
    // ========================================================
    /** The tab of the game menu on screen now, or null when the menu is not open or this screen is not one of its tabs. */
    _menuTab() {
        if (!MenuHub.active) return null;
        return menuTabFor(this.currentScene, {
            partyMode: this.partyController && this.partyController.mode,
            station: this.workshopController && this.workshopController.stationId,
            savesMode: this.savesController && this.savesController.mode
        });
    }

    /** The tabs that cannot be opened from here. */
    _menuDisabled() {
        const off = new Set();
        if (!this.overworldController) off.add('map');
        return off;
    }

    /** The overworld while the party is inside (the world map is looked at from there): the one they left by the door, or, in a save loaded indoors, made again. */
    _worldOutside() {
        if (!gameState.world.isInterior || !gameState.world.savedOverworld) return null;
        if (!this.outsideWorld) {
            this.outsideWorld = asOutside(() => new WorldManager());
            const castles = this.outsideWorld.terrain && this.outsideWorld.terrain.castles;
            if (castles) asOutside(() => castles.castles.prepare());
        }
        return this.outsideWorld;
    }

    /** Opens a screen of the game menu. viaTab: from another menu screen (no fade); otherwise from the world. Returns false when it cannot open. */
    openMenuTab(id, viaTab = true) {
        const flags = viaTab ? { menu: true, menuTab: true } : { menu: true };
        const ow = this.overworldController;
        if (ow) { ow.isMenuOpen = false; ow.isLocked = true; }
        switch (id) {
            case 'party':
                events.emit('CHANGE_SCENE', { scene: 'party', data: { ...flags } });
                return true;
            case 'character': {
                const members = (gameState.party && gameState.party.members) || [];
                const i = Math.min(this._menuCharacter || 0, Math.max(0, members.length - 1));
                events.emit('CHANGE_SCENE', { scene: 'character_summary', data: { memberIndex: i, character: members[i], returnScene: 'overworld', ...flags } });
                return true;
            }
            case 'levelup': {
                // whoever has points to spend, else whoever was last looked at (the screen opens with none to spend too)
                const members = (gameState.party && gameState.party.members) || [];
                if (!members.length) return false;
                const ready = members.findIndex(m => m && m.skillPoints > 0);
                const i = ready >= 0 ? ready : Math.min(this._menuCharacter || 0, members.length - 1);
                events.emit('CHANGE_SCENE', { scene: 'level_up', data: { memberIndex: i, character: members[i], returnScene: 'overworld', ...flags } });
                return true;
            }
            case 'journal':
                events.emit('CHANGE_SCENE', { scene: 'journal', data: { ...flags } });
                return true;
            case 'map': {
                const at = ow && ow.worldMapData();
                if (!at) { if (ow && !viaTab) ow.isLocked = false; return false; }
                events.emit('CHANGE_SCENE', { scene: 'world_map', data: { ...at, ...flags } });
                return true;
            }
            case 'crafting':
                events.emit('OPEN_WORKSHOP', { station: 'any', title: 'Crafting Bag', ...flags });
                return true;
            case 'system':
                events.emit('CHANGE_SCENE', { scene: 'saves', data: { mode: 'game', ...flags } });
                return true;
        }
        return false;
    }

    /** A click on a tab (from the hitbox the tab row adds; see UIInteractionManager). Returns false when nothing happened. */
    _pickMenuTab(id) {
        const here = this._menuTab();
        if (!here || id === here || this.transitionRenderer.isActive) return false;
        if (this._menuDisabled().has(id)) { events.emit('PLAY_SFX', { id: UI_SFX.error, volume: UI_SFX_VOLUME.error, pitch: uiPitch() }); return 'silent'; }
        this._rememberMenuCharacter();
        return this.openMenuTab(id, true);
    }

    /** Tab / Shift+Tab: the next tab along that can be opened. */
    _stepMenuTab(step) {
        const here = this._menuTab();
        const off = this._menuDisabled();
        let next = stepMenuTab(here, step);
        while (off.has(next) && next !== here) next = stepMenuTab(next, step);
        if (next === here) return;
        this._rememberMenuCharacter();
        events.emit('PLAY_SFX', { id: UI_SFX.hover, volume: UI_SFX_VOLUME.hover, pitch: uiPitch() });
        this.openMenuTab(next, true);
    }

    /* The Character tab (and Level Up, when nobody has points to spend) opens on whoever was last looked at. */
    _rememberMenuCharacter() {
        const cs = this.characterSummaryController;
        if (this.currentScene === 'character_summary' && cs && cs.logic && Number.isInteger(cs.logic.memberIndex)) this._menuCharacter = cs.logic.memberIndex;
        const lu = this.levelUpController;
        if (this.currentScene === 'level_up' && lu && lu.member) {
            const i = ((gameState.party && gameState.party.members) || []).indexOf(lu.member);
            if (i >= 0) this._menuCharacter = i;
        }
    }

    /** Draws the tab row over a menu screen and adds its hitboxes to the screen's (after the screen has drawn, like the Back button). */
    _drawMenuTabs() {
        const tab = this._menuTab();
        const controller = this._getActiveController();
        if (!tab) { if (controller) controller.focusParked = false; this._menuRow = null; return; }
        if (!controller) return;
        const members = (gameState.party && gameState.party.members) || [];
        const pulse = new Set();   // tabs with something waiting glow
        if (members.some(m => m && m.skillPoints > 0)) pulse.add('levelup');   // a point to spend
        if (this.overworldController && this.overworldController.hasQuestReady()) pulse.add('journal');   // a quest to hand in
        if (this._menuRow && this._menuRowScene !== this.currentScene) {
            // a tab opened from the row: the new screen carries on in keyboard mode, with the row still selected
            this._menuRowScene = this.currentScene;
            if (controller.noteKeyboardInput) controller.noteKeyboardInput();
        }
        if (this._menuRow && controller.inputMode === 'mouse') this._menuRow = null;   // the mouse took over
        controller.focusParked = !!this._menuRow;   // while the row has the keyboard the screen shows no cursor (or card) of its own
        const focusId = this._menuRow ? `menutab_${this._menuRow}` : (controller.getFocusId ? controller.getFocusId() : controller.hoveredHitboxId);
        const rects = drawMenuTabs(new CanvasUI(this.ctx), this.loader, { active: tab, focusId, disabled: this._menuDisabled(), pulse });
        const list = controller.getHitboxes ? controller.getHitboxes() : null;
        if (Array.isArray(list)) {
            for (let i = list.length - 1; i >= 0; i--) if (typeof list[i].id === 'string' && list[i].id.startsWith('menutab_')) list.splice(i, 1);
            for (const r of rects) list.push({ id: r.hitId, x: r.x, y: r.y, w: r.w, h: r.h, zIndex: 1001, sharedAction: () => this._pickMenuTab(r.id) });
        }
    }

    _getActiveController() {
        switch (this.currentScene) {
            case 'boot': return this.bootController;
            case 'title': return this.titleController;
            case 'overworld': return this.overworldController;
            case 'encounter': return this.encounterController;
            case 'battle': return this.battleController;
            case 'character-creator': return this.characterCreatorController;
            case 'party': return this.partyController;
            case 'character_summary': return this.characterSummaryController;
            case 'level_up': return this.levelUpController;
            case 'journal': return this.journalController;
            case 'world_map': return this.worldMapController;
            case 'shop': return this.shopController;
            case 'workshop': return this.workshopController; // <-- NEW
            case 'saves': return this.savesController;
            case 'settings': return this.settingsController;
            case 'multiplayer': return this.multiplayerController;
            case 'trade': return this.tradeController;
            default: return null;
        }
    }

    _getActiveRenderer() {
        switch (this.currentScene) {
            case 'boot': return this.bootRenderer;
            case 'title': return this.titleRenderer;
            case 'overworld': return this.mapRenderer;
            case 'encounter': return this.encounterRenderer;
            case 'battle': return this.battleRenderer;
            case 'character-creator': return this.characterCreatorRenderer;
            case 'party': return this.partyRenderer;
            case 'character_summary': return this.characterSummaryRenderer;
            case 'level_up': return this.levelUpRenderer;
            case 'journal': return this.journalRenderer;
            case 'world_map': return this.worldMapRenderer;
            case 'shop': return this.shopRenderer;
            case 'workshop': return this.workshopRenderer; // <-- NEW
            case 'saves': return this.savesRenderer;
            case 'settings': return this.settingsRenderer;
            case 'multiplayer': return this.multiplayerRenderer;
            case 'trade': return this.tradeRenderer;
            default: return null;
        }
    }

    /** Starts easing the tip card out; the clicks / keys that were held for the screen underneath are dropped so none of them acts on it. */
    _dismissTutorial() {
        this.tutorial.dismiss();
        this.input.reset();
    }

    update(dt) {
        multiplayerSession.update(dt);   // positions, the clock and saves go on under menus and tip cards too
        if (this.currentScene === 'overworld' || this.currentScene === 'encounter') this._updateNightBed(dt);
        if (multiplayerSession.active) multiplayerSocial.update(dt);
        let click = this.input.getAndResetClick();
        let rightClick = this.input.getAndResetRightClick();
        let scroll = this.input.getAndResetScroll();

        // A tip card waits for the screen to be fully visible, then eases in. While it is up the screen underneath waits (no controller
        // update, no clock, no weather): only the fade and the card move on. When it has finished easing out, the screen takes over again.
        // A player who has beaten Darius but never saw A Dark Truth (an old save, a party member before every screen played it) sees it now, on the
        // map, once nothing else has the screen: it grants their act 2 and the next step (ActSystem.owesDarkTruth). Once per loaded game.
        if (this.currentScene === 'overworld' && this._darkTruthFor !== gameState.quests && !this.transitionRenderer.isActive && !this.tutorial.blocking
            && this.overworldController && !this.overworldController.isLocked && !multiplayerSocial.prompt && ActSystem.owesDarkTruth()) {
            this._darkTruthFor = gameState.quests;
            events.emit('START_ENCOUNTER', { encounterId: 'act_two', context: {}, noShare: true });   // (this player's own: the party saw it already)
        }

        // an Insight came: it is revealed before anything else goes on (ui/revelation.js), and the screen underneath waits as it does for a tip card
        const seen = this.revelation.blocking;
        if (!this.tutorial.blocking) this.revelation.update(dt, { scene: this.currentScene, busy: this.transitionRenderer.isActive });
        if (this.revelation.blocking) {
            if (click || rightClick) this.revelation.press();
            this.transitionRenderer.update(dt);
            return;
        }
        const cardWasUp = this.tutorial.blocking || seen;
        this.tutorial.update(dt, { sceneBusy: this.transitionRenderer.isActive });
        if (this.tutorial.blocking) {
            if ((click || rightClick) && this.tutorial.canDismiss) this._dismissTutorial();
            this.transitionRenderer.update(dt);
            return;
        }
        if (cardWasUp) { // the card just finished leaving: nothing pressed meanwhile may act on the screen
            this.input.reset();
            click = null; rightClick = null; scroll = 0;
        }

        // While a transition is fading the old screen out, keys are ignored (see _handleGlobalKeydown); the mouse is ignored too,
        // so a double click can not fire on a screen that is already leaving.
        const inputLocked = this.transitionRenderer.isActive && this.transitionRenderer.state === 'FADE_OUT';
        if (inputLocked) {
            click = null;
            rightClick = null;
            scroll = 0;
        }
        const mousePos = this.input.getMousePosition();
        const isMouseDown = this.input.getIsMouseDown ? this.input.getIsMouseDown() : false;

        // a player asks to join this encounter or fight (ui/playPrompt.js): the question has the mouse while it is up
        const asked = activePlayPrompt(this.currentScene);
        if (asked) {
            const o = click && playPromptHit(asked, this.canvas.width, this.canvas.height, click.x, click.y);
            if (o) { events.emit('PLAY_SFX', { id: 'cinematicBoom', volume: 0.6 }); multiplayerSocial.pickPrompt(o.i); }
            click = null; rightClick = null; scroll = 0;
        }

        const activeController = this._getActiveController();
        const activeRenderer = this._getActiveRenderer();

        if (activeController) {
            const inputProxy = {
                getMousePosition: () => mousePos,
                getIsMouseDown: () => isMouseDown,
                getAndResetClick: () => click,
                getAndResetRightClick: () => rightClick
            };

            // The wheel is mouse input: the mouse takes control back from the keyboard cursor.
            if (scroll !== 0 && activeController.notePointerInput) activeController.notePointerInput();

            const uiResult = this.uiInteractionManager.update(inputProxy, activeController);

            if (uiResult) {
                if (uiResult.handledClick) click = null;
                if (uiResult.handledRightClick) rightClick = null;
            }

            if (activeController.handleMouseMove) {
                activeController.handleMouseMove(mousePos.x, mousePos.y, isMouseDown, activeRenderer);
            }
            if (click && activeController.handleMouseDown) {
                activeController.handleMouseDown(click.x, click.y, activeRenderer);
            }
            if (rightClick && activeController.handleRightClick) {
                activeController.handleRightClick(rightClick.x, rightClick.y);
            }
            if (scroll !== 0 && activeController.handleScroll) {
                activeController.handleScroll(scroll);
            }
            if (this.currentScene === 'encounter') {   // (a new game's prologue opens under the loading screen: its clock starts when it can be seen)
                const t = this.transitionRenderer;
                activeController.covered = t.isActive && (t.state === 'HOLD' || (t.state === 'IN' && t.progress > 0.5));
            }
            if (activeController.update) {
                activeController.update(dt);
            }
        }

        this._updateLeaving(dt);
        this.transitionRenderer.update(dt);

        // Autosave about once a minute of walking around, so a closed tab or crash never costs more than that.
        this._autosaveTimer = (this._autosaveTimer || 0) + dt;
        if (this._autosaveTimer >= 60) {
            this._autosaveTimer = 0;
            if (this.currentScene === 'overworld' && this.overworldController && !this.overworldController.isLocked) SaveManager.autosaveSoon();
        }
        if (this.currentScene === 'overworld') SaveManager.tickAutosave();

        if (['overworld', 'encounter', 'battle'].includes(this.currentScene)) {
            if (this.currentScene === 'overworld') {
                this.timeSystem.update(dt);
                if (this.overworldController && !this.overworldController.isLocked && !this.tutorial.blocking) this.voices.update(dt);
            }
            const map = this.currentScene === 'encounter' ? this.encounterController.map : this.currentScene === 'overworld' && this._parting, camera = map ? map.cam : this.overworldController.getState().camera;
            if (this.weatherRenderer.update && camera) {
                this.weatherRenderer.update(dt, camera);
            }
        }
    }

    render(interpolation, totalTime) {
        if (!this.loader.isDone() && this.currentScene !== 'boot') return;

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        switch (this.currentScene) {
            case 'boot':
                const bootState = this.bootController.getState();
                this.bootRenderer.render(this.ctx, bootState);
                break;
            case 'title':
                const titleState = this.titleController.getState();
                this.titleRenderer.render(this.ctx, titleState, this.titleController);
                break;
            case 'character-creator':
                const ccState = this.characterCreatorController.getState();
                this.characterCreatorRenderer.render(this.ctx, ccState);
                break;
            case 'overworld':
                this.renderOverworld(interpolation, totalTime);
                break;
            case 'journal':
                const journalState = this.journalController.getState();
                this.journalRenderer.render(this.ctx, journalState);
                break;
            case 'world_map':
                this.worldMapRenderer.render(this.ctx, this.worldMapController.getState());
                break;
            case 'shop':
                const shopState = this.shopController.getState();
                this.shopRenderer.render(shopState);
                break;
            case 'workshop':                                         // <-- NEW
                if (this.workshopController) {
                    const workshopState = this.workshopController.getState();
                    const hitboxes = this.workshopRenderer.render(workshopState);
                    this.workshopController.updateHitboxes(hitboxes);
                }
                break;
            case 'party':
                const pState = this.partyController.getState();
                this.partyRenderer.render(pState);
                break;
            case 'encounter':
                const encState = this.encounterController.getState();
                // (an encounter with a map of its own hides the world: that is drawn once, to have it ready, and then not)
                const acted = encState.scene && encState.scene.map;
                if (acted || !encState.scene || !this._worldHidden) this.renderOverworld(interpolation, totalTime, acted);
                this._worldHidden = !!encState.scene && !acted;
                this.encounterRenderer.render(this.ctx, encState);
                this._drawMultiplayerMessages();
                break;
            case 'battle':
                this.renderOverworld(interpolation, totalTime);
                const batState = this.battleController.getState();
                this.battleRenderer.render(batState);
                this._drawMultiplayerMessages();
                break;
            case 'character_summary':
                if (this.characterSummaryController) {
                    const csState = this.characterSummaryController.getState();
                    this.characterSummaryRenderer.render(csState);
                }
                break;
            case 'saves':
                this.savesRenderer.render(this.ctx, this.savesController.getState());
                break;
            case 'settings':
                this.settingsRenderer.render(this.ctx, this.settingsController.getState());
                break;
            case 'multiplayer':
                this.multiplayerRenderer.render(this.ctx, this.multiplayerController.getState());
                break;
            case 'trade':
                this.tradeRenderer.render(this.ctx, this.tradeController.getState());
                break;
            case 'level_up':
                const luState = this.levelUpController.getState();
                this.levelUpRenderer.render(luState);
                break;
        }

        this._drawMenuTabs();
        this._drawSharedBackButton();

        const asked = activePlayPrompt(this.currentScene);
        if (asked) drawPlayPrompt(this.ctx, asked, this.input.getMousePosition());

        this.revelation.render(this.ctx, this.loader);
        this.tutorial.render(this.ctx, this.loader);

        // the status effect icon under the mouse, on whatever screen drew it this frame: what it does (ui/statusTooltip.js)
        if (this.tutorial.active || this.revelation.blocking || this.transitionRenderer.isActive) StatusTips.clear();   // not over a tips card or a scene change
        else StatusTips.drawHovered(this.ctx, this.input.getMousePosition());

        this.transitionRenderer.render(this.ctx);

        if (debugOverlay.visible) {
            this.debugOverlayRenderer.render(this.ctx, { scene: this.currentScene, canvas: this.canvas, worldManager: this.worldManager, player: gameState.player });
        }
    }

    /** Builds the world around (col, row) while the screen is covered: a loading screen at the midpoint of the current transition (see
        WorldManager.prebuildSteps), so the first steps on a new, loaded or re-entered overworld do not stall on generating it. */

    /** Out of the house or cave the party is in, onto the overworld it came from (the door or Escape Rope, and a defeat inside in a multiplayer
     *  world): the world state and the map are put back. Returns the saved overworld ({ returnCol, returnRow }), or null when there is none. */
    /** The dev console's /tp: { col, row, world } (world: out of the interior to that spot on the overworld) or { player: name }. Lands on the
     *  nearest free tile to the one asked for. Returns { ok, message }. */
    _devTeleport(target = {}) {
        let col = target.col, row = target.row, outside = !!target.world;
        if (target.player) {
            const key = String(target.player).toLowerCase();
            const r = [...multiplayerSession.remotes.values()].find(x => x && x.placed && String(x.username || '').toLowerCase().startsWith(key));
            if (!r) return { ok: false, message: `No player "${target.player}" in this world.` };
            const here = gameState.world.isInterior ? `INT_${gameState.world.interiorId}` : 'world';
            if (r.map !== here && r.map !== 'world') return { ok: false, message: `${r.username} is inside somewhere else: go through the same door.` };
            col = r.col; row = r.row; outside = r.map === 'world';
        }
        if (!Number.isFinite(col) || !Number.isFinite(row)) return { ok: false, message: 'Usage: /tp <col> <row>  |  /tp world <col> <row>  |  /tp <player>' };
        if (outside && gameState.world.isInterior && !this._leaveInterior()) return { ok: false, message: 'There is no way back out from here.' };
        const wm = this.worldManager;
        // the land there has to be built before it can be stood on (a far tile, or the overworld just after leaving an interior)
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (wm.ensureChunkLoaded) wm.ensureChunkLoaded(col + dc * 16, row + dr * 16);
        let spot = null;
        for (let r = 0; r <= 8 && !spot; r++) {
            for (let dr = -r; dr <= r && !spot; dr++) for (let dc = -r; dc <= r && !spot; dc++) {
                if (Math.max(Math.abs(dr), Math.abs(dc)) !== r) continue;
                if (wm.isTileFree(col + dc, row + dr)) spot = { col: col + dc, row: row + dr };
            }
        }
        if (!spot) spot = { col, row };   // nothing free nearby (deep water, the void of an interior): the tile asked for, as asked
        this.overworldController.warpTo(spot.col, spot.row);
        this.overworldController.isLocked = false;
        if (!gameState.world.isInterior) this._prebuildWorld(spot.col, spot.row);
        const where = gameState.world.isInterior ? 'in this interior' : 'on the overworld';
        return { ok: true, message: `Teleported to ${spot.col}, ${spot.row} ${where}${spot.col !== col || spot.row !== row ? ` (the nearest free tile to ${col}, ${row})` : ''}.` };
    }

    _travelTo(to) {
        if (gameState.world.isInterior && !this._leaveInterior()) return;
        const at = this.worldManager.travelSpot(to);
        if (!at) { console.warn(`[SceneManager] nowhere to travel to: ${to}`); return; }
        this.overworldController.warpTo(at[0], at[1]);
        gameState.player.respawn = { col: at[0], row: at[1] };
        this._prebuildWorld(at[0], at[1]);
    }

    /* Out of a deeper interior (the catacombs) into the one it was entered from (the cave): its seed, type and id come off the stack. Returns the stack entry. */
    _leaveToOuterInterior() {
        const back = gameState.world.interiorStack.pop();
        if (gameState.world.savedOverworld) delete gameState.world.savedOverworld.front;   // (out of the mansion by its cellar)
        gameState.seed = back.seed;
        gameState.world.interiorType = back.type;
        gameState.world.interiorId = back.id;
        gameState.world.interiorMapId = null;
        this.worldManager = new WorldManager();
        this.overworldController.worldManager = this.worldManager;
        this.encounterController.worldManager = this.worldManager;
        this.battleController.worldManager = this.worldManager;
        return back;
    }

    _leaveInterior() {
        const saved = gameState.world.savedOverworld;
        if (!saved) return null;
        gameState.seed = saved.seed;
        gameState.world.interiorStack = [];   // out of every interior at once (an Escape Rope from the catacombs, a teleport)
        gameState.world.isInterior = false;
        gameState.world.interiorType = null;
        gameState.world.interiorId = null;
        gameState.world.interiorMapId = null;   // the interior map ends when you leave
        this.outsideWorld = null;
        this.worldManager = new WorldManager();
        // every controller gets the overworld map back
        this.overworldController.worldManager = this.worldManager;
        this.encounterController.worldManager = this.worldManager;
        this.battleController.worldManager = this.worldManager;
        return saved;
    }

    _prebuildWorld(col, row) {
        const wm = this.worldManager;
        if (!wm || !wm.prebuildSteps || gameState.world.isInterior) return;
        this.transitionRenderer.setWork(wm.prebuildSteps(col, row), 'Building the world');
    }

    /** The Back button of the screens in SHARED_BACK_BUTTON: draws it and adds its hitbox to the screen's (see UIInteractionManager for the click). */
    _drawSharedBackButton() {
        if (SHARED_BACK_BUTTON[this.currentScene] === undefined) return;
        const controller = this._getActiveController();
        if (!controller) return;

        const box = UITheme.backButtonBox();
        const list = controller.getHitboxes ? controller.getHitboxes() : null;
        if (Array.isArray(list)) {
            for (let i = list.length - 1; i >= 0; i--) if (list[i].id === 'btn_back') list.splice(i, 1);
            list.push({ id: 'btn_back', ...box, zIndex: 1000, sharedBack: true });
        }
        new CanvasUI(this.ctx).drawBackButton(controller.getFocusId ? controller.getFocusId() : null, box);
    }

    /* "Bob lost their connection." and the like, over an encounter or a fight as over the map. */
    _drawMultiplayerMessages() {
        const messages = multiplayerSession.active ? multiplayerSession.visibleMessages() : [];
        if (messages.length) this.overworldUIRenderer.drawMultiplayerMessages(this.ctx, new CanvasUI(this.ctx), messages, 128);   // (under the title)
    }

    /* `acted`: the encounter that is acted out on it (screens/encounter/mapScene.js): its people and its camera in place of the party's own, and nothing of the map's own screen over it */
    renderOverworld(interpolation, totalTime, acted = null) {
        const state = this.overworldController.getState();
        if (acted) Object.assign(state, acted.view());
        const parting = !acted && this.currentScene === 'overworld' && this._parting;   // (the camera is on its way back to the party)
        if (parting) { state.camera = { x: parting.cam.x, y: parting.cam.y }; state.entities = [...state.entities, ...parting.ghosts()]; }
        this.overworldController._aheadSpent = 0;   // (a new picture: the world may be planned ahead again)
        const ambientColor = this.timeSystem.getCurrentColorData();

        this.mapRenderer.renderMap(
            this.worldManager,
            state.camera,
            state.entities,
            interpolation,
            totalTime,
            this.lightingRenderer,
            ambientColor,
            this.weatherRenderer
        );
        
        if (acted) acted.drawOver(this.ctx, this.mapRenderer.seen, this.config.GAME_SCALE * this.mapRenderer.resScale, this.canvas.width, this.canvas.height);
        else if (parting) this._drawParting(parting, state);
        else this.overworldUIRenderer.render(this.ctx, state);
    }

    /** the words of the encounter go, what was dark in it clears, and the map's own screen comes up */
    _drawParting(map, state) {
        const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height, u = map.share || 0, hud = Math.max(0, (u - 0.4) / 0.6), words = Math.max(0, 1 - u * 2.5);
        ctx.save();
        if (map.staging.dark > 0 && u < 1) { ctx.globalAlpha = map.staging.dark * (1 - u); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
        if (words > 0) { ctx.globalAlpha = words; ctx.drawImage(this._wordsLayer, 0, 0); }
        if (hud > 0) { const layer = this._layer('_hudLayer'); this.overworldUIRenderer.render(layer.getContext('2d'), state); ctx.globalAlpha = hud; ctx.drawImage(layer, 0, 0); }
        ctx.restore();
    }

    destroy() {
        this.input.destroy();
        window.removeEventListener('keydown', this._handleGlobalKeydown);
    }
}
