import { events } from '../../../../shared/core/eventBus.js';
import { inCone, sightReach, facingOf } from './patrolSight.js';
import { depthOf, doorwayOf, entered, wayOf } from './doorways.js';
import { approachPath } from '../../../../shared/world/patrols.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { EntityFactory } from '../../../../shared/characters/entityFactory.js';
import { WeatherFactory } from '../../../../shared/world/weatherFactory.js';
import { TimeSystem } from '../../../../shared/world/timeSystem.js';
import { PartyManager } from '../../../../shared/characters/partyManager.js';
import { BaseController } from '../../engine/baseController.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { CONFIG, DIFFICULTY_MODIFIERS } from '../../../../shared/core/constants.js';
import { QuestDefinitions } from '../../../../shared/story/questDefinitions.js';
import { QuestModel } from '../../../../shared/story/questModel.js';
import { InventorySystem } from '../../../../shared/items/inventorySystem.js';
import { LootTableFactory } from '../../../../shared/items/lootTableFactory.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { AbilitySystem } from '../../../../shared/abilities/abilitySystem.js';
import { AbilityDefinitions } from '../../../../shared/abilities/abilityDefinitions.js';
import { ExploredMap } from '../../../../shared/world/exploredMap.js';
import { ActSystem } from '../../../../shared/story/actSystem.js';
import { PartyFollowers } from './partyFollowers.js';
import { multiplayerSession } from '../../engine/multiplayerSession.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';
import { collectGrave } from '../../../../shared/world/graves.js';
import { pullLever } from '../../../../shared/world/catacombPuzzle.js';
import { questTargets } from '../../../../shared/world/questMarkers.js';
import { paludisPlan } from '../../../../shared/world/paludis.js';
import { returnText } from '../../../../shared/story/questWords.js';
import { castleOf, pullSwitch, pushBlock } from '../../../../shared/world/sandCastlePuzzle.js';
import { hallsOf, pullHallsSwitch, pushHallsBlock } from '../../../../shared/world/hallsPuzzle.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../../../shared/world/mapObjectDefinitions.js';
import { iconSheetFor, pushItemToast } from '../../ui/toasts.js';
import { makeNotice, noticeView } from '../../ui/notice.js';
import { groundLightning } from './groundLightning.js';
import { headStatusText } from '../../ui/headLabel.js';
import { walkStep } from '../../../../shared/characters/walkRecovery.js';
import { tickTravel, staminaShare, travelRate, TRAVEL_STAMINA } from '../../../../shared/characters/travelStamina.js';
import { COMPANIONS, companions, waiting } from '../../../../shared/story/companions.js';
import { outpostGateAt } from '../../../../shared/story/storyAmbush.js';
import { USES, useOf, fieldAbilityOf, fieldEntry, hotbarDef, carriedTool, userOf, shortOf, payCost } from '../../../../shared/abilities/abilityUses.js';

/* Multiplayer: the question box (another player's request, or what to do with the player in front of you), centred on the screen */
const PROMPT = { w: 640, optH: 58, gap: 10, pad: 36 };

/* A world buff with a `light` (a torch: the ability `torchlight`, see abilityDefinitions.js) lasts a number of IN-GAME minutes. In its last TORCH_GUTTER_MINUTES the light shrinks back to normal. */
const TORCH_GUTTER_MINUTES = 30;
/* The colour is mixed in this many steps (not smoothly), so LightingRenderer's colour cache only ever holds a handful of entries. */
const TORCH_COLOR_STEPS = 8;
// milliseconds per logic step (60 a second) the world may spend planning what lies ahead of the party (WorldManager.prepareAhead), and per picture drawn: a slow
// computer runs several steps for each, and must not be made slower still
const AHEAD_BUDGET_MS = 6, AHEAD_FRAME_MS = 9;

/* Keyboard shortcuts of the game menu (ui/menuTabs.js). The number keys 1-9 and 0 belong to the hotbar (InventorySystem.HOTBAR_KEYS), so the menu uses letters.
   Esc (or the Menu button) opens it on Party; a letter opens it on that tab. Change a key here and the Menu button's badge follows. */
const MENU_KEYS = {
    toggle: 'Escape',   // open the menu (on Party)
    party: 'KeyP',
    character: 'KeyC',
    journal: 'KeyJ',
    map: 'KeyM',        // the world map: everything the party has seen so far
    crafting: 'KeyB',   // the crafting Bag
    system: 'KeyO'      // System: save / load / quit to title
};
const keyLabel = (code) => (code === 'Escape' ? 'Esc' : code.replace(/^Key|^Digit/, ''));

/* A door that swings open: the part of its animation (0..1) after which it is open enough to walk in */
const DOOR_AJAR = 0.5;

/* A patrol that sees the player: how long it stands with its "!" before it walks, and how long each step takes (seconds). */
const APPROACH_NOTICE = 0.6;
const APPROACH_STEP = 0.24;

/* The level of open ground for the eye: the dirt and the grass that lies a step over it (walked between freely: WorldManager.canMove) are the same */
const openLevel = (elev) => (elev === CONFIG.TILE_DEPTH[CONFIG.TILE_TYPES.LAYER_1] ? CONFIG.TILE_DEPTH[CONFIG.TILE_TYPES.LAYER_2] : elev);

/* Which zone an object's is (OverworldController.findEncounterZones): its cell, or for a wanderer (a patrol) its home, so a patrol that walks on
   while the player stays in its sight (after the encounter it started) does not count as a new pair of eyes on every step */
const zoneKey = (obj) => (obj._home ? `home:${obj._home[0]},${obj._home[1]}` : `${obj.col},${obj.row}`);

export class OverworldController extends BaseController {
    constructor(input, config, worldManager) {
        super(input);
        // The world has nothing to "go back" from: right-click only closes the menu when it is open, and is silent otherwise
        this.cancelSfxOnRightClick = false;
        this.config = config;
        this.worldManager = worldManager;
        this.player = this.createPlayerEntity();
        this.followers = new PartyFollowers(this.config.TILE_SIZE, PartyFollowers.COUNT + Object.keys(COMPANIONS).length); // the next two party members, walking behind the player (see partyFollowers.js), and whoever goes with them (story/companions.js)
        this.baseLight = { ...this.player.light }; // the player's own light; a burning torch lifts it every frame (see currentLight / update)
        this.camera = { x: 0, y: 0, prevX: 0, prevY: 0 };
        this.isLocked = false;
        this.isMenuOpen = false;

        // --- NEW: HARVEST STATE ---
        this.isHarvesting = false;
        this.harvestTimer = 0;
        this.harvestDuration = 0;
        this.harvestTarget = null;

        // --- The Menu button (top left): opens the game menu on Party; its tabs reach every other menu screen ---
        const MENU_X = 48;
        const MENU_Y = 48;
        const BTN_SIZE = 104; // Square width/height

        this.menuToggleHitbox = {
            id: 'btn_menu_toggle', x: MENU_X, y: MENU_Y, w: BTN_SIZE, h: BTN_SIZE,
            icon: 'menu', label: 'Menu', shortcut: keyLabel(MENU_KEYS.toggle), zIndex: 100
        };


        // --- HOTBAR: one clickable slot per key in InventorySystem.HOTBAR_KEYS. Positions here are only a first guess for a 1920x1080 screen:
        // OverworldUIRenderer.drawHotbar centres the row at the bottom of the real canvas every frame and moves these same objects, so clicks always match what is drawn.
        this.hotbarHitboxes = InventorySystem.HOTBAR_KEYS.map((key, i) => ({
            id: 'hotbar_' + i, x: 0, y: 0, w: 68, h: 68, zIndex: 100
        }));
        this.hotbarFlash = null; // { index, at, ok }: a short flash on the slot that was just used
        this.notice = null;      // ui/notice.js: a line shown above the hotbar ("You light a torch...")
    }

    getHitboxes() {
        const prompt = this._promptLayout();
        if (prompt) return prompt.options.map(o => ({ id: o.hitId, x: o.x, y: o.y, w: o.w, h: o.h, zIndex: 500 }));
        const plaque = this._partyPlaque();
        const extra = plaque ? [{ id: 'mp_leave', x: plaque.x, y: plaque.y, w: plaque.w, h: plaque.h, zIndex: 120 }] : [];
        return [this.menuToggleHitbox, ...this.hotbarHitboxes, ...extra];
    }

    onClick(hitboxId) {
        if (multiplayerSocial.prompt) {
            if (typeof hitboxId === 'string' && hitboxId.startsWith('mp_opt_')) { this.playConfirmSound(); multiplayerSocial.pickPrompt(parseInt(hitboxId.slice(7), 10)); }
            return;
        }
        if (this.isLocked) return false;

        if (hitboxId === 'mp_leave') { this.playConfirmSound(); this._askLeaveParty(); return; }

        if (typeof hitboxId === 'string' && hitboxId.startsWith('hotbar_')) {
            // Using a slot makes its own sound (or none for an empty slot), so no default confirm on top of it
            this.claimSfx();
            this.useHotbarSlot(parseInt(hitboxId.slice(7), 10));
            return;
        }

        switch (hitboxId) {
            case 'btn_menu_toggle':
                this.openMenu('party');
                break;
            default:
                return false;   // a click on nothing: nothing happened
        }
    }

    onRightClick(hitboxId) {
        return false;   // nothing to go back to out in the world
    }

    /* The game menu (ui/menuTabs.js), opened on one of its tabs: Party (the Menu button, Esc), Character, Journal, Map, Crafting or System. */
    openMenu(tab) {
        if (tab === 'map') { this.openWorldMap(); return; }
        this.playConfirmSound();
        this.isMenuOpen = false;
        this.isLocked = true;
        events.emit('OPEN_MENU', { tab });
    }

    /* Where the map screen opens: the party's spot, here (inside, on the map of this place; the world's map is opened at the door they came in by: WorldMapController). */
    worldMapData() {
        return { x: this.camera.x / this.config.TILE_SIZE + 0.5, y: this.camera.y / this.config.TILE_SIZE + 0.5, direction: this.player.direction };
    }

    /* The world map (screens/worldMap): the land the party has seen, with the party on it; from inside a house or a cave, too. */
    openWorldMap() {
        this.playConfirmSound();
        this.isLocked = true;
        events.emit('OPEN_MENU', { tab: 'map' });
    }

    /* Every step the party takes shows it more of the world: the blocks round the player's tile are added to the explored map (shared/world/exploredMap.js). */
    revealSurroundings() {
        if (gameState.world.isInterior) return;
        const col = gameState.player.col, row = gameState.player.row;
        if (!Number.isFinite(col) || !Number.isFinite(row)) return;
        const key = col + ',' + row;
        if (this._revealedAt === key && this._revealedMap === gameState.world.discoveredChunks) return;
        this._revealedAt = key;
        this._revealedMap = gameState.world.discoveredChunks;
        ExploredMap.of(gameState.world).reveal(col, row);
    }

    handleKeyDown(code, e) {
    if (multiplayerSocial.prompt) { this._promptKey(code, e); return; }
    if (this.isLocked) return;

    // Change interaction key to Spacebar (and prevent page scrolling)
    if (code === 'Space' || code === 'Enter') {
      if (e && e.preventDefault) e.preventDefault(); 
      this.interact();
    }

    // Esc: the game menu, on Party (a held key does not open it twice)
    if (code === MENU_KEYS.toggle && !(e && e.repeat)) { this.openMenu('party'); return; }
    // P / C / J / M / B: the game menu on Party, Character, Journal, the world Map or the crafting Bag
    if (code === MENU_KEYS.party) { this.openMenu('party'); return; }
    if (code === MENU_KEYS.character) { this.openMenu('character'); return; }
    if (code === MENU_KEYS.journal) { this.openMenu('journal'); return; }
    if (code === MENU_KEYS.map) { this.openWorldMap(); return; }
    if (code === MENU_KEYS.crafting) { this.openMenu('crafting'); return; }
    // L: leave a party of players (a leader breaks it up)
    if (code === 'KeyL' && multiplayerSocial.myGroup()) { this.playConfirmSound(); this._askLeaveParty(); }
    // O: System (save / load / quit to title)
    if (code === MENU_KEYS.system) { this.openMenu('system'); return; }

    // 1-9 and 0: use the item in that hotbar slot
    const hotbarIndex = InventorySystem.HOTBAR_KEYS.indexOf(code);
    if (hotbarIndex !== -1) this.useHotbarSlot(hotbarIndex);
  }

    /* ---------------------------------------------------------------- hotbar ----------------------------------------------------------------
       The slots live in gameState.player.hotbar (item definition ids, see InventorySystem.getHotbar) and are filled from the item menu of the character summary
       screen. Using a slot is the same as choosing "Use" there: the item's useAbility runs with { context: 'overworld' }, and one item is spent only when it worked. */

    /* Who an item's ability is aimed at when it is used from the hotbar: the most hurt living party member for a heal, the first fallen one for a revive, every living
       member for a whole-party ability. Abilities that aim at "self" go to the first living member, the one in front: a torch does not care who that is, a bear trap is theirs. */
    pickHotbarTargets(abilityId) {
        const members = (gameState.party && gameState.party.members) || [];
        const scope = AbilityDefinitions[abilityId] && AbilityDefinitions[abilityId].targeting && AbilityDefinitions[abilityId].targeting.scope;
        const dead = (m) => (m.hp !== undefined && m.hp <= 0);
        const living = members.filter(m => !dead(m));
        if (scope === 'self') return living.slice(0, 1);
        if (scope === 'dead_ally') return members.filter(dead).slice(0, 1);
        if (scope === 'all_allies' || scope === 'full_ally_party') return living;
        const share = (m) => (m.maxHp ? m.hp / m.maxHp : 1);
        const hurt = [...living].sort((a, b) => share(a) - share(b))[0];
        return hurt ? [hurt] : members.slice(0, 1);
    }

    /* Use what is in a hotbar slot, an item or an ability. Returns true when it worked. */
    useHotbarSlot(index) {
        if (this.isLocked || this.isHarvesting) return false;
        const entry = InventorySystem.getHotbar()[index];
        if (!entry) return false;
        const field = fieldAbilityOf(entry);
        return field ? this.useFieldAbility(field) : this._useConsumable(entry, index);
    }

    /* The slot refuses: why, over the hotbar, a red flash and the error sound. (index -1: used without its slot, with Space) */
    _hotbarFail(index, text) {
        this.showNotice(text, 'error');
        if (index >= 0) this.hotbarFlash = { index, at: performance.now(), ok: false };
        this.playErrorSound();
        return false;
    }

    /* Uses up one of an item, with the item's own ability. */
    _useConsumable(defId, index) {
        const def = ItemDefinitions[defId];
        const abilityId = def && def.useAbility;
        const fail = (text) => this._hotbarFail(index, text);

        if (!def || !abilityId) return fail('Nothing happens.');
        if (!InventorySystem.hasItem(defId)) return fail(`You have no ${def.name}.`);
        if (!AbilitySystem.usableIn(abilityId, 'overworld')) return fail('That can only be used in battle.');

        const { worked, world, text: message } = this._castOnParty(abilityId, null, defId);
        if (!worked) return fail(message || 'It has no effect.');

        InventorySystem.removeItem(defId, 1);
        this.showNotice(message || 'Used.', 'success');
        this.hotbarFlash = { index, at: performance.now(), ok: true };
        this.playSfx(UI_SFX.pickup, 0.7, world ? 0.8 : 1.2);
        return true;
    }

    // ---------------------------------------------------------------- abilities on the map (shared/abilities/abilityUses.js)
    /* An ability with a use on the map (Hide, a healing one...), from its slot. Whoever of the party knows it
       does it and pays its cost, the same as in a fight. Returns true when it did something. */
    useFieldAbility(ab) {
        const use = useOf(ab), index = InventorySystem.hotbarSlotOf(fieldEntry(ab.id));
        const fail = (text) => this._hotbarFail(index, text);
        const wait = this.fieldCooldown(ab.id);
        if (wait > 0) return fail(`${ab.name} is ready again in ${Math.ceil(wait)} s.`);
        const who = userOf(ab);
        if (!who) return fail(`Nobody in the party knows ${ab.name}.`);
        const short = shortOf(ab, who);
        if (short) return fail(short === 'insight' ? `${who.name} has too little insight for that. Walk or stand still a while.`
            : short === 'hp' ? `${who.name} is too badly hurt for that.` : `${who.name} is too tired for that. Walk or stand still a while.`);

        let said = '';
        if (use.does === 'gather') {
            const found = this._pickupsWithin(use.reach);
            if (!found.length) return fail(use.nothing);
            for (const obj of found) this.processPickup(obj);
        } else if (use.does === 'kindle') {
            const lit = AbilitySystem.kindle(ab.id, ab.name, use);
            if (!lit.success) return fail(lit.message);
            said = lit.message;
        } else if (use.does === 'hide') {
            this.hiddenFor = use.seconds;
            said = `The party keeps to the shadows. For ${use.seconds} seconds patrols see less than half as far.`;
        } else if (use.does === 'cast') {
            const cast = this._castOnParty(ab.id, who);
            if (!cast.worked) return fail(cast.text || 'It has no effect.');
            said = cast.text;
        } else return fail('Nothing happens.');
        if (said) this.showNotice(said, 'success');
        this.playSfx(UI_SFX.pickup, 0.7, 0.9);
        return this._spendField(ab, who);
    }

    /* Done: they pay, and the ability rests. */
    _spendField(ab, who) {
        if (who && who.modifyResource) payCost(ab, who);
        (this.fieldCooldowns ||= {})[ab.id] = useOf(ab).cooldown;
        const index = InventorySystem.hotbarSlotOf(fieldEntry(ab.id));
        if (index >= 0) this.hotbarFlash = { index, at: performance.now(), ok: true };
        return true;
    }

    /* An ability's own effects on whoever of the party it is for, outside a fight. `source`: who does it (none: each their own, as an item is used). */
    _castOnParty(abilityId, source = null, itemId = null) {
        const done = [];
        let failure = '', worked = false, world = false;
        for (const target of this.pickHotbarTargets(abilityId)) {
            const result = AbilitySystem.execute(abilityId, source || target, target, { context: 'overworld', itemId });
            const text = (result.message || '').trim();
            if (result.success) {
                worked = true;
                world = world || result.outcome === 'WORLD';
                if (text) done.push(text);
            } else if (!failure) failure = text;
        }
        return { worked, world, text: worked ? done.join(' ') : failure };
    }

    /* Seconds until an ability can be used again (0: now). */
    fieldCooldown(id) { return (this.fieldCooldowns && this.fieldCooldowns[id]) || 0; }

    _tickFieldCooldowns(dt) {
        if (this.hiddenFor > 0 && (this.hiddenFor -= dt) <= 0) this.showNotice('You step out of the shadows. Patrols see as far as before.');
        for (const e of [this.player, ...(this.followers?.entities || [])]) e.alpha = this.hiddenFor > 0 ? 0.6 : undefined;
        const c = this.fieldCooldowns;
        if (c) for (const id of Object.keys(c)) if ((c[id] -= dt) <= 0) delete c[id];
    }

    /* The loose things lying within `reach` tiles that can be picked up, nearest first: only on the player's own level, not up on a cliff. */
    _pickupsWithin(reach) {
        const { col, row } = gameState.player, wm = this.worldManager;
        const level = (c, r) => (wm.getElevation ? wm.getElevation(c, r) : 0), mine = level(col, row);
        const far = (o) => Math.max(Math.abs(o.col - col), Math.abs(o.row - row));
        return wm.getActiveObjects().filter(o => o.interaction?.type === 'PICKUP' && !o.isFading && far(o) <= reach && level(o.col, o.row) === mine)
            .sort((a, b) => far(a) - far(b));
    }

    showNotice(text, kind = 'info', ms = 3000) { this.notice = makeNotice(text, kind, ms); }

    /* One entry per hotbar slot for the HUD. */
    getHotbarInfo() {
        const now = performance.now();
        const bar = InventorySystem.getHotbar();
        return InventorySystem.HOTBAR_KEYS.map((_, i) => {
            const defId = bar[i];
            const def = hotbarDef(defId);
            const field = fieldAbilityOf(defId);
            const qty = field ? null : def ? InventorySystem.countItem(defId) : 0;   // how many are left; an ability has nothing to count
            const wait = field ? this.fieldCooldown(field.id) : 0;
            const flashAge = this.hotbarFlash && this.hotbarFlash.index === i ? now - this.hotbarFlash.at : Infinity;
            return {
                index: i,
                hitbox: this.hotbarHitboxes[i],
                key: InventorySystem.HOTBAR_LABELS[i],
                defId: def ? defId : null,
                name: def ? def.name : '',
                qty,
                ready: field ? !!userOf(field) : qty > 0,
                cooldown: wait, cooldownShare: field ? Math.min(1, wait / useOf(field).cooldown) : 0,
                icon: def ? { sheet: this.iconSheetFor(def), col: (def.icon && def.icon.col) || 0, row: (def.icon && def.icon.row) || 0 } : null,
                flash: flashAge < 300 ? 1 - flashAge / 300 : 0,
                flashOk: !!(this.hotbarFlash && this.hotbarFlash.ok)
            };
        });
    }

    /* ---------------------------------------------------------------- carried light (world buffs) ----------------------------------------------------------------
       Timed overworld states (a torch, later a lantern, levitation...) live in gameState.player.buffs and are started by abilities (see AbilitySystem._world_world_buff in
       shared/abilities/abilitySystem.js). This controller only READS them: every buff with a `light` lifts the player's light while it lasts. The renderer is not
       involved: it already draws `player.light`. */
    gameMinutes() {
        return AbilitySystem.worldNow();
    }

    /* The light with one buff's light mixed in. burn: 1 = fully lit, 0 = out. A buff never makes the light weaker, and any field it leaves out stays as it was. */
    liftLight(base, buff) {
        const T = buff.light || {};
        const burn = Math.max(0, Math.min(1, (buff.expiresAt - this.gameMinutes()) / TORCH_GUTTER_MINUTES));
        const lerp = (a, b, t) => a + (b - a) * t;
        const up = (name, fallback) => {
            const a = base[name] !== undefined ? base[name] : fallback;
            return lerp(a, T[name] !== undefined ? Math.max(a, T[name]) : a, burn);
        };
        const light = { ...base, hasLight: true, radius: up('radius', 4), maxAlpha: up('maxAlpha', 0.5), flickerAmp: up('flickerAmp', 0) };
        if (T.flickerSpeed !== undefined) light.flickerSpeed = T.flickerSpeed;
        if (T.color !== undefined) {
            const rgb = (c) => { const m = typeof c === 'string' && /(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : null; };
            const from = rgb(base.color), to = rgb(T.color), t = Math.round(burn * TORCH_COLOR_STEPS) / TORCH_COLOR_STEPS;
            light.color = from && to ? to.map((v, i) => Math.round(lerp(from[i], v, t))).join(', ') : (burn >= 0.5 ? T.color : base.color);
        }
        return light;
    }

    /* The player's light for this frame: the normal light, lifted by every running buff that carries a light. */
    currentLight() {
        let light = this.baseLight;
        for (const buff of AbilitySystem.getWorldBuffs()) {
            if (buff.light) light = this.liftLight(light, buff);
        }
        return light;
    }

    /* For a HUD: one entry per running buff, { id, name, remainingHours, fraction (1 = just started), guttering, hasLight }. */
    getBuffInfo() {
        const now = this.gameMinutes();
        return AbilitySystem.getWorldBuffs().map(b => {
            const left = Math.max(0, b.expiresAt - now);
            return { id: b.id, name: b.name, remainingHours: left / 60, fraction: left / b.durationMinutes, guttering: left < TORCH_GUTTER_MINUTES, hasLight: !!b.light };
        });
    }

    handleMouseDown(x, y, renderer) {
        if (this.isLocked) return;
    }

    update(dt) {
        super.update(dt);
        this.player.light = this.currentLight(); // LightingRenderer draws whatever light the player entity carries: a torch makes it wider, brighter and redder
        // a new day (a night's walk, a bedroll's sleep): what has had its time grows back (WorldManager.expireRespawns)
        if (this._respawnDay !== gameState.world.day) {
            this._respawnDay = gameState.world.day;
            this.worldManager.expireRespawns();
        }
        // villages and graveyards ahead of the party are planned a few milliseconds a frame, so walking up to one never freezes the game
        const spare = AHEAD_FRAME_MS - (this._aheadSpent || 0);
        if (this.worldManager.prepareAhead && spare > 1) {
            const from = performance.now();
            this.worldManager.prepareAhead(gameState.player.col, gameState.player.row, Math.min(AHEAD_BUDGET_MS, spare));
            this._aheadSpent = (this._aheadSpent || 0) + performance.now() - from;
        }
        this.revealSurroundings();   // the world map grows as the party walks
        this.validateBiomeWeather(); // every frame: the weather must fit the biome the player stands in even when no step ends (a warp, standing still)
        this.updateGroundLightning(dt);
        this.checkEnvironmentMusic();
        this.markClaimedObjects();   // (before the wanderers move: one in another player's fight stands still)
        if (this.worldManager.tickWanderers) this.worldManager.tickWanderers();   // an Arc Knight walking his beat (story/encounters/story/arcKnight.js)
        // the camp Mentoras sends the player to (world/nikolaiCamp.js), looked for a little at a time: until he has asked, only while the player stands still
        if (this.worldManager.noticeNikolaiCamp && (!this.player.isMoving || gameState.quests?.active?.nikolai_camp)) this.worldManager.noticeNikolaiCamp();
        // ... and the frozen towns Nikolai was dragged through from there (world/frozenTowns.js), each made over as it comes into the world
        if (this.worldManager.noticeFrozenTowns && (!this.player.isMoving || gameState.world.frozenTowns || gameState.quests?.active?.frozen_towns)) this.worldManager.noticeFrozenTowns();
        this.checkPatrolSight();
        if (!this.encounterZones) {
            // standing in a zone when the world opens: it does not fire, unless it is an ambush (interaction.onArrival: the Arc Knight waiting outside
            // the Hooded Stranger's door), which does, a moment after the world is there
            const zones = this.findEncounterZones(gameState.player.col, gameState.player.row);
            for (const [key, obj] of zones) if (obj.interaction && obj.interaction.onArrival) { zones.delete(key); this._arrivalAmbush = 0.6; }
            this.encounterZones = zones;
        } else if (this._zonesOn !== gameState.world.interiorId) {
            // through a door: what waits just inside for whoever comes in (onArrival: the madmen in the Hooded Stranger's workshop); the rest as ever, at the next step
            for (const [key, obj] of this.findEncounterZones(gameState.player.col, gameState.player.row)) if (obj.interaction && obj.interaction.onArrival) { this.encounterZones.delete(key); this._arrivalAmbush = 0.35; }
        }
        this._zonesOn = gameState.world.interiorId;
        if (this._arrivalAmbush !== undefined && !this.isLocked) {
            this._arrivalAmbush -= dt;
            if (this._arrivalAmbush <= 0) { this._arrivalAmbush = undefined; this.checkEncounterZones(); }
        }
        this._updateEntering(dt);

        this.worldManager.getActiveObjects().forEach(obj => {
            if (obj.isAnimating) {
                obj.animTimer = (obj.animTimer || 0) + dt;
                if (obj.animTimer >= (obj.speed || 0.15)) {
                    obj.animTimer = 0;
                    if (obj.currentFrame < obj.frames - 1) {
                        obj.currentFrame++;
                    } else {
                        obj.isAnimating = false;
                        if (obj.interaction?.type === 'WARP') {
                            events.emit('INTERACT', { ...obj.interaction, context: { col: obj.col, row: obj.row, objectId: obj.id } });
                        } else {
                            this.isLocked = false;
                        }
                    }
                }
            }
        });

        this.updateCharacterAnimation(dt);
        this._updateApproach(dt);
        this._tickFieldCooldowns(dt);

        // --- NEW: Process active harvesting sequence ---
        if (this.isHarvesting && this.harvestTarget) {
            this.harvestTimer += dt;
            if (this.harvestTimer >= this.harvestDuration) {
                this.completeHarvest();
            }
            this.syncFollowers(dt);
            return; // Block movement and other updates while harvesting
        }

        if (this.isLocked) { this.syncFollowers(dt); return; }
        this._updateStamina(dt);

        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
        this.camera.prevX = this.camera.x;
        this.camera.prevY = this.camera.y;

        if (this.player.isMoving) {
            this.continueMoving(dt);
        } else {
            this.checkForNewMove(dt);
        }

        this.updateCamera();
        this.syncFollowers(dt);
    }

    // ================================================================ MULTIPLAYER
    /** The id of the other player standing on the tile in front of this one, or null. */
    _playerInFront() {
        if (!multiplayerSession.active) return null;
        const { TILE_SIZE } = this.config;
        const step = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[this.player.direction] || [0, 1];
        const col = Math.round(this.player.x / TILE_SIZE) + step[0], row = Math.round(this.player.y / TILE_SIZE) + step[1];
        const here = gameState.world.isInterior ? `INT_${gameState.world.interiorId}` : 'world';
        for (const r of multiplayerSession.remotes.values()) {
            if (!r.placed || r.gone || r.map !== here) continue;
            const rc = Math.round(r.entity.x / TILE_SIZE), rr = Math.round(r.entity.y / TILE_SIZE);
            if ((rc === col && rr === row) || (r.col === col && r.row === row)) return r.id;
        }
        return null;
    }

    /* A party member walks behind the leader, on the tiles the leader walked: a step at a time while close, running to catch up, a jump when far. */
    _promptKey(code, e) {
        const p = multiplayerSocial.prompt;
        const intent = this.resolveIntent(code, e);
        if (!intent || !p) return;
        if (intent === 'UP' || intent === 'LEFT') { p.focus = (p.focus - 1 + p.options.length) % p.options.length; this.playNavSound(); }
        else if (intent === 'DOWN' || intent === 'RIGHT') { p.focus = (p.focus + 1) % p.options.length; this.playNavSound(); }
        else if (intent === 'CONFIRM') { this.playConfirmSound(); multiplayerSocial.pickPrompt(p.focus); }
        else if (intent === 'CANCEL') { this.playCancelSound(); multiplayerSocial.cancelPrompt(); }
    }

    /* L, or a click on the party plaque: leave the party (members get their own movement and party back), or break it up (the leader). */
    _askLeaveParty() {
        const g = multiplayerSocial.myGroup();
        if (!g) return;
        const leading = g.leader === multiplayerSocial.me;
        multiplayerSocial.prompt = {
            title: leading ? 'Break up the party?' : `Leave ${multiplayerSocial.nameOf(g.leader)}'s party?`,
            text: leading ? 'Everyone goes back to their own party and their own way.' : 'You go back to your own party and your own way.',
            options: [{ id: 'yes', label: leading ? 'Break Up' : 'Leave' }, { id: 'cancel', label: 'Stay' }], focus: 0,
            onPick: (id) => { if (id === 'yes') multiplayerSocial.leaveGroup(); },
        };
    }

    /** The party plaque, top centre under the multiplayer messages: who is in the party, and how to leave (null with no party). */
    _partyPlaque() {
        const g = multiplayerSocial.myGroup();
        if (!g || !multiplayerSession.active) return null;
        const me = multiplayerSocial.me;
        const names = [g.leader, ...g.members].map(id => (id === me ? 'You' : multiplayerSocial.nameOf(id)));
        const leading = g.leader === me;
        const text = `${leading ? 'Leading' : 'Party'}: ${names.join(', ')}   ·   [L] ${leading ? 'Break up' : 'Leave'}`;
        const w = Math.min(900, 120 + text.length * 13), h = 46;
        return { x: (1920 - w) / 2, y: 16, w, h, text, id: 'mp_leave' };
    }

    /** Where the question box and its buttons are (null when there is none). */
    _promptLayout() {
        const p = multiplayerSocial.prompt;
        if (!p) return null;
        const W = 1920, H = 1080;
        const h = PROMPT.pad * 2 + 110 + p.options.length * (PROMPT.optH + PROMPT.gap);
        const x = (W - PROMPT.w) / 2, y = (H - h) / 2;
        const options = p.options.map((o, i) => ({
            ...o, hitId: `mp_opt_${i}`, x: x + PROMPT.pad, y: y + PROMPT.pad + 110 + i * (PROMPT.optH + PROMPT.gap), w: PROMPT.w - PROMPT.pad * 2, h: PROMPT.optH,
        }));
        const hovered = this.hoveredHitboxId && options.find(o => o.hitId === this.hoveredHitboxId);
        return { x, y, w: PROMPT.w, h, title: p.title, text: p.text, options, focusId: hovered ? hovered.hitId : `mp_opt_${p.focus}` };
    }

    /* The other players in a multiplayer world who are on this map (engine/multiplayerSession.js), lit like the player so they show at night,
       each with the two members of their own party who walk behind them (as yours do) unless they are in a party of players. */
    _otherPlayers() {
        const out = [];
        for (const r of multiplayerSession.visibleRemotes()) {
            r.entity.light = this.player.light;
            out.push(r.entity);
            const line = this.remoteFollowers && this.remoteFollowers.get(r.id);
            if (line && !r.grouped) for (const f of line.entities) if (f.spriteKey) out.push(f);
        }
        return out;
    }

    /* Moves the follower lines of the other players along their steps (once an update; PartyFollowers keeps each line on its leader's trail). */
    _syncOtherPlayersFollowers(dt) {
        if (!multiplayerSession.active) { this.remoteFollowers = null; return; }
        if (!this.remoteFollowers) this.remoteFollowers = new Map();
        const seen = new Set();
        for (const r of multiplayerSession.visibleRemotes()) {
            seen.add(r.id);
            let line = this.remoteFollowers.get(r.id);
            if (!line) {
                line = new PartyFollowers(this.config.TILE_SIZE);
                line.entities.forEach(e => { e.id = `remote_${r.id}_${e.followerSlot}`; e.remote = true; });
                this.remoteFollowers.set(r.id, line);
            }
            line.entities.forEach((e, k) => { e.spriteKey = r.grouped ? null : (r.party[k] || null); });
            line.sync(r.entity, dt, (c0, r0, c1, r1, dir) => this.worldManager.canMove(c0, r0, c1, r1, dir, !!r.entity.under));
        }
        for (const id of [...this.remoteFollowers.keys()]) if (!seen.has(id)) this.remoteFollowers.delete(id);
    }

    /* The party members behind the player keep to its trail (PartyFollowers). They are only drawn: nothing in the world knows they are there. */
    syncFollowers(dt) {
        this.followers.sync(this.player, dt, (c0, r0, c1, r1, dir) => this.worldManager.canMove(c0, r0, c1, r1, dir, !!this.player.under));
        this._syncCompanions(dt);
        this._syncOtherPlayersFollowers(dt);
    }

    /* Those who go with the party for a while (story/companions.js) walk at the end of its line; at the outpost's gate they stop, and wait there until the player comes back in (`atGate`),
       when they catch up with the line (JOIN seconds). */
    _syncCompanions(dt) {
        const JOIN = 0.6, T = this.config.TILE_SIZE, own = Math.max(0, PartyFollowers.lineup(gameState.party.members, (key) => !this.hasSheet || this.hasSheet(key)).length - 1);
        const names = companions(), wait = waiting();
        this.followers.follow(own, names.map((n) => COMPANIONS[n].sprite));
        this.atGate = this.atGate || new Map();
        for (const n of Object.keys(COMPANIONS)) {
            const k = names.indexOf(n), e = k < 0 ? null : this.followers.entities[own + k];
            let w = this.atGate.get(n);
            if (e) {
                if (w && w.joined === undefined) w.joined = 0;
                if (w && (w.joined += dt) < JOIN && !gameState.world.isInterior) {
                    const u = w.joined / JOIN, dx = e.x - w.x, dy = e.y - w.y;
                    if (Math.hypot(dx, dy) > 1) Object.assign(e, { x: w.x + dx * u, y: w.y + dy * u, animState: 'run', animPhase: (w.joined * 2.4) % 1, direction: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP') });
                } else if (w) this.atGate.delete(n);
                this.walked = this.walked || {}; this.walked[n] = { x: e.x, y: e.y };
            } else if (wait.includes(n)) {
                if (!w || w.joined !== undefined) {
                    const gate = outpostGateAt(), last = this.walked && this.walked[n], i = Object.keys(COMPANIONS).indexOf(n), near = last && gate && Math.hypot(last.x / T - gate[0], last.y / T - gate[1]) < 8;
                    const at = near ? last : gate && { x: (gate[0] + i) * T, y: (gate[1] - 2) * T };
                    if (!at) continue;
                    w = { id: `waits_${n}`, remote: true, spriteKey: COMPANIONS[n].sprite, hitbox: { y: 0.5, h: 0.5 }, x: Math.round(at.x / T) * T, y: Math.round(at.y / T) * T, direction: 'DOWN', animState: 'idle', animPhase: 0, idleTimer: 0 };
                    this.atGate.set(n, w);
                }
                w.idleTimer += dt;
            } else this.atGate.delete(n);
        }
    }
    /** where those who go with the party are, for a scene on the map: [{ name, sprite, col, row, dir }] */
    companionsHere() {
        const T = this.config.TILE_SIZE, names = companions();
        return this.followers.entities.filter((e) => e.remote && e.spriteKey).slice(0, names.length).map((e, i) => ({ name: names[i], sprite: e.spriteKey, col: Math.round(e.x / T), row: Math.round(e.y / T), dir: e.direction }));
    }

    /* Which icon sheet an item's icon is on (toasts and the hotbar). */
    iconSheetFor(itemDef) { return iconSheetFor(itemDef); }

    // --- REUSABLE UI TOAST SYSTEM (ui/toasts.js) ---
    createItemToast(itemId, amount, label = null) { pushItemToast(itemId, amount, label); }

    /* How many a pickup or a harvest gives: `amount`, or anywhere from `amount` to `maxAmount` */
    _yieldOf(interaction) {
        const min = interaction.amount || 1, max = Math.max(min, interaction.maxAmount || min);
        return min + Math.floor(Math.random() * (max - min + 1));
    }

    processPickup(targetObj) {
        targetObj.isFading = true;
        // A pickup gives either one fixed item, or (interaction.lootTableId) whatever the loot table rolls: a stick is mostly soft wood, now and then hard wood
        // (interaction.maxAmount: a pickup that gives anywhere from `amount` to `maxAmount`; the herbs give 1 or 2)
        let gained = [{ id: targetObj.interaction.itemId, qty: this._yieldOf(targetObj.interaction) }];
        if (targetObj.interaction.lootTableId) {
            const rolled = LootTableFactory.generateLoot(targetObj.interaction.lootTableId, 1).items;
            if (rolled.length) gained = rolled;
        }
        for (const { id, qty } of gained) {
            for (const got of InventorySystem.addLoot(id, qty)) this.createItemToast(id, got.qty, got.name);   // (a weapon: its level and enchantment)
        }
        events.emit('PLAY_SFX', { id: UI_SFX.pickup, volume: 0.8, pitch: 1.0 });

        // --- FADE OUT MAP OBJECT ---
        targetObj.alpha = 1.0;
        const fadeSteps = 15;
        const fadeDuration = 300;
        const stepTime = fadeDuration / fadeSteps;
        const alphaDrop = 1.0 / fadeSteps;

        const fadeInterval = setInterval(() => {
            targetObj.alpha -= alphaDrop;
            if (targetObj.alpha <= 0) {
                this.worldManager.modifyWorld(targetObj.col, targetObj.row, null);
                this.worldManager.scheduleRespawn(targetObj.col, targetObj.row, targetObj.interaction?.respawnDays);
                clearInterval(fadeInterval);
            }
        }, stepTime);
    }

    /* Search a container on the map: what it holds comes from its own loot table (interaction.lootTableId), and it can only be searched once. */
    searchContainer(obj) {
        const name = obj.interaction.name || 'container';
        if (this.worldManager.isSearched(obj.col, obj.row)) {
            this.showNotice(`You already searched the ${name}.`, 'info');
            return;
        }
        this.worldManager.markSearched(obj.col, obj.row);
        this.worldManager.scheduleRespawn(obj.col, obj.row, obj.interaction.refillDays, 'searched:');
        // (`finds`: what it always holds, by the biome it lies in, e.g. the ancient skeleton's insight; otherwise its loot table is rolled)
        const biome = this.worldManager.getBiomeAt(obj.col, obj.row);
        const fixed = LootTableFactory.fixedFinds(obj.interaction, biome && biome.id);
        const found = fixed || LootTableFactory.searchContainer(obj.interaction.lootTableId);
        if (fixed && obj.interaction.message) this.showNotice(obj.interaction.message, 'info');
        if (!found.length) {
            this.showNotice(`The ${name} is empty.`, 'info');
            return;
        }
        for (const { id, qty } of found) {
            for (const got of InventorySystem.addLoot(id, qty)) this.createItemToast(id, got.qty, got.name);   // (a weapon: its level and enchantment)
        }
        events.emit('PLAY_SFX', { id: UI_SFX.pickup, volume: 0.8, pitch: 1.0 });
    }

    /* A tree or a rock is worked with Space on it: the tool it asks for, in the bag or in anyone's hands, is enough. */
    hasRequiredTool(requiredTool) { return !requiredTool || !!carriedTool(requiredTool); }

    // --- NEW: HARVESTING LOGIC ---
    /* Space on a tree or a rock (the same check as the prompt in getState). */
    startHarvest(targetObj) {
        const tool = targetObj.interaction.tool;
        if (!this.hasRequiredTool(tool)) { this._hotbarFail(-1, `You need ${/^[aeiou]/i.test(tool) ? 'an' : 'a'} ${tool} for that.`); return; }
        // Lock player and start harvesting timer
        this.isHarvesting = true;
        this.isLocked = true;
        this.harvestTarget = targetObj;
        this.harvestDuration = (targetObj.interaction.duration || 1.5);
        this.harvestTimer = 0;

        // Make the character face the object during animation
        this.player.animFrame = 0;
        events.emit('PLAY_SFX', { id: 'harvest_start', volume: 0.6 });
    }

    completeHarvest() {
        this.isHarvesting = false;
        this.isLocked = false;
        const obj = this.harvestTarget;
        this.harvestTarget = null;
        if (!obj) return;

        const itemId = obj.interaction.itemId;
        const amount = this._yieldOf(obj.interaction);   // (coal: 1 to 3)
        InventorySystem.addItem(itemId, amount);
        events.emit('PLAY_SFX', { id: UI_SFX.pickup, volume: 0.8, pitch: 1.0 });
        this.createItemToast(itemId, amount);
        // Check if object leaves a remnant behind (e.g. Tree -> Stump)
        if (obj.interaction.replaceWith) {
            // The remnant stands where the object's solid part stood: the bottom-left cell of its hitbox. The bottom-left of the *sprite* is
            // often empty ground the player can stand on (the left side of a wide tree), and a stump put there would land on top of them.
            const hb = (obj.hitboxes && obj.hitboxes[0]) || { xOffset: 0, yOffset: 0, w: 1, h: 1 };
            const remnantCol = obj.col + (hb.xOffset || 0);
            const remnantRow = obj.row + (hb.yOffset || 0) + Math.max(1, hb.h || 1) - 1;
            this.worldManager.modifyWorld(obj.col, obj.row, null);   // the tree is gone (this also frees its hitbox cells)
            this.worldManager.modifyWorld(remnantCol, remnantRow, obj.interaction.replaceWith);
            // it grows back: the stump goes and the tree returns
            this.worldManager.scheduleRespawn(obj.col, obj.row, obj.interaction.respawnDays);
            this.worldManager.scheduleRespawn(remnantCol, remnantRow, obj.interaction.respawnDays);
        } else {
            this.worldManager.modifyWorld(obj.col, obj.row, null);
            this.worldManager.scheduleRespawn(obj.col, obj.row, obj.interaction.respawnDays);
        }
    }

    interact() {
        if (this.player.isMoving || this.isLocked) return;
        // another player in front of you: trade, party up or duel (engine/multiplayerSocial.js)
        const other = this._playerInFront();
        if (other) { this.playConfirmSound(); multiplayerSocial.openPlayerMenu(other); return; }
        const obj = this.getFacedObject();
        if (obj && obj.interaction) {
            console.log(`[Overworld] Interacting with ${obj.id} at ${obj.col},${obj.row}`);
            // --- Intercept item pickups so the game doesn't freeze! ---
            if (obj.interaction.type === 'PICKUP') {
                this.processPickup(obj);
                return;
            }

            // --- A grave a beaten party left behind: its owner digs up their bag and coin ---
            if (obj.interaction.type === 'GRAVE') {
                const r = collectGrave(this.worldManager, obj.col, obj.row, multiplayerSocial.me, multiplayerSession.role === 'guest');
                if (!r.ok) { this.showNotice(r.message, false); return; }
                for (const { id, qty } of r.items) this.createItemToast(id, qty);
                this.showNotice(r.message, true);
                events.emit('PLAY_SFX', { id: UI_SFX.pickup, volume: 0.8, pitch: 1.0 });
                return;
            }

            // --- A lever of the catacombs' gate puzzle (world/catacombPuzzle.js): down for good, a brazier lights, the last one opens the gate ---
            if (obj.interaction.type === 'SWITCH') {
                // (inside the Sand Castle its levers raise its own gates: world/sandCastlePuzzle.js)
                // (and in the Panzerian halls, their levers, valves and resets: world/hallsPuzzle.js)
                const wm = this.worldManager;
                const r = (hallsOf(wm) ? pullHallsSwitch : castleOf(wm) ? pullSwitch : pullLever)(wm, obj.col, obj.row);
                this.showNotice(r.message, r.ok);
                if (r.ok) {
                    events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.7, pitch: 0.55 });
                    if (r.opened) events.emit('PLAY_SFX', { id: 'cinematicBoom', volume: 0.8 });
                }
                return;
            }

            // --- Search a crate, wardrobe or sacks (no encounter) ---
            if (obj.interaction.type === 'SEARCH') {
                this.searchContainer(obj);
                return;
            }

            // --- Intercept harvesting mechanics ---
            if (obj.interaction.type === 'HARVEST') {
                this.startHarvest(obj);
                return;
            }

            this.isLocked = true;
            this.player.animFrame = 0;

            // Handle custom workbench/station interactions
            if (obj.interaction.type === 'CRAFTING_STATION' || obj.interaction.type === 'WORKSHOP') {
                events.emit('CHANGE_SCENE', { scene: 'workshop', data: { station: obj.interaction.station || 'any', title: obj.interaction.title || obj.name || 'Workshop' } });
                return;
            }

            // Default interaction dispatch. One with eyes and a 'seen' encounter (a madman: `sight`, seenId): walked up to from behind, it is its own
            // (A Disturbing Sight); from in front of it, it has seen you, and it is the other (the fight)
            const seenBy = obj.interaction.seenId && obj.interaction.sight && this.seesPlayer(obj, 'ahead');
            events.emit('INTERACT', { ...obj.interaction, ...(seenBy ? { id: obj.interaction.seenId } : {}), context: { col: obj.col, row: obj.row, objectId: obj.id } });
        }
    }

    /* A step, from standing still or chained on from the last one (`chained`: a key still held as a step ends never pauses).
       Standing still, a press towards a new direction only turns the character on the spot: a tap turns, it does not walk. Held on for
       TURN_HOLD seconds, the walk starts that way. A press the way the character already faces walks at once. */
    checkForNewMove(dt = 0, chained = false) {
        if (multiplayerSocial.prompt) return;
        const dir = this.input.direction;
        if (!dir) { this._turnHold = null; return; }
        const TURN_HOLD = 0.12;
        if (!chained) {
            if (dir !== String(this.player.direction || '').toUpperCase()) {   // (a new character faces 'down')
                this.player.direction = dir;          // turn to face it
                this._turnHold = { dir, t: 0 };
                return;
            }
            if (this._turnHold && this._turnHold.dir === dir) {
                this._turnHold.t += dt;
                if (this._turnHold.t < TURN_HOLD) return;   // still deciding: a tap stops here
            }
        }
        this._turnHold = null;

        const { TILE_SIZE } = this.config;
        let nextX = this.player.x;
        let nextY = this.player.y;

        this.player.direction = dir;

        if (dir === "UP")    nextY -= TILE_SIZE;
        if (dir === "DOWN")  nextY += TILE_SIZE;
        if (dir === "LEFT")  nextX -= TILE_SIZE;
        if (dir === "RIGHT") nextX += TILE_SIZE;

        if (this.isSpaceFree(nextX, nextY)) {
            this.player.sliding = false;
            this.startMove(nextX, nextY);
        } else if (this.tryPush(dir)) {
            this.player.sliding = false;
            this.startMove(nextX, nextY);   // the block moved on: step after it
        }
    }

    /* Walking into a block that can be pushed (`pushable`: the Sand Castle's sand blocks) pushes it a cell that way, if there is room beyond it
       (world/sandCastlePuzzle.js decides, and opens a gate when the block presses a plate). True when it moved. */
    tryPush(dir) {
        const step = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[dir];
        if (!step) return false;
        const c = gameState.player.col + step[0], r = gameState.player.row + step[1];
        const obj = this.worldManager.getObjectAt(c, r);
        if (!obj || !(MAP_OBJECTS_DEFINITIONS[obj.id] && MAP_OBJECTS_DEFINITIONS[obj.id].pushable)) return false;
        const res = (hallsOf(this.worldManager) ? pushHallsBlock : pushBlock)(this.worldManager, c, r, step[0], step[1]);
        if (!res.ok) return false;
        events.emit('PLAY_SFX', { id: 'rockThud', volume: 0.55, pitch: 1.3 });
        if (res.sunk) {
            // into the lava: it hisses down and cools (the player steps up after it, as after any push)
            events.emit('PLAY_SFX', { id: 'burnSfx', volume: 0.6, pitch: 0.7 });
            this.showNotice(res.message, true);
            return true;
        }
        if (res.opened) {
            this.showNotice(res.message, true);
            events.emit('PLAY_SFX', { id: 'doorOpen', volume: 0.7, pitch: 0.55 });
        }
        return true;
    }

    /* Holding shift runs (Input.run), while the party has the breath for it. Read once per tile (in startMove), so a step is never half walk, half run. */
    isRunHeld() {
        return !!this.input.run && !this._winded;
    }

    /* Running and wading cost stamina, walking and standing give it back, by the stamina recovery of each (shared/characters/travelStamina.js). Spent, the party walks until the
       leader has some of it back. */
    _updateStamina(dt) {
        const p = this.player, how = { moving: p.isMoving, running: p.isRunning, wading: p.inWater, sliding: p.sliding };
        tickTravel(dt, how);
        const share = staminaShare();
        if (!this._winded && share <= 0) {
            this._winded = true;
            if (this.input.run) this.showNotice('Out of breath. Walk or stand still to get it back.', 'info');
        } else if (this._winded && share >= TRAVEL_STAMINA.SECOND_WIND) this._winded = false;
        // the bar over the hotbar: up while it is not full, and a moment longer
        this._staminaShown = share < 1 ? 1.2 : Math.max(0, (this._staminaShown || 0) - dt);
        this._staminaRate = travelRate(how, PartyManager.getPlayer());
    }

    /* For the HUD: the leader's stamina, or null when there is nothing to show. */
    getStaminaInfo() {
        const lead = PartyManager.getPlayer();
        if (!lead || !(this._staminaShown > 0)) return null;
        return { current: lead.stamina, max: lead.maxStamina, alpha: Math.min(1, this._staminaShown / 0.6), winded: !!this._winded, falling: this._staminaRate < 0 };
    }

    /* Seconds one tile takes: CONFIG.WALK_DURATION on foot, CONFIG.RUN_DURATION when running (default: a little over half the walking time). */
    getMoveDuration() {
        const walk = this.config.WALK_DURATION;
        if (this.player.sliding) return this.config.SLIDE_DURATION ?? walk * 0.5;   // across ice: quicker than a walk
        return this.player.isRunning ? (this.config.RUN_DURATION ?? walk * 0.55) : walk;
    }

    /* Back to the idle pose: the idle loop starts again from its first frame. */
    setAnimIdle() {
        this.player.animState = 'idle';
        this.player.animPhase = 0;
        this.player.idleTimer = 0;
    }

    /* Called every update. While standing still (also while the player is locked in a menu or harvesting) the idle clock runs; the walk / run phase is
       advanced by the movement itself, in continueMoving. MapRenderer turns the clock or the phase into a frame of the sheet. */
    updateCharacterAnimation(dt) {
        if (this.player.isMoving || (this._entering && !(this._entering.wait > 0))) return;
        if (this.player.animState !== 'idle') this.setAnimIdle(); // a move that ended without a follow-up (blocked, locked, warp...)
        this.player.idleTimer += dt;
    }

    startMove(nextX, nextY) {
        this.player.sourceX = this.player.x;
        this.player.sourceY = this.player.y;
        this.player.destX = nextX;
        this.player.destY = nextY;
        this.player.moveProgress = 0;
        this.player.isMoving = true;
        // on top of a natural bridge or beneath it (WorldManager.underAfter): `under` where the player is, `underNext` where this step ends
        const T = this.config.TILE_SIZE, cell = (v) => Math.floor(v / T);
        this.player.underNext = !!this.worldManager.underAfter && this.worldManager.underAfter(cell(this.player.x), cell(this.player.y), cell(nextX), cell(nextY), !!this.player.under);

        const wasIdle = this.player.animState === 'idle';
        // sliding on ice: no steps, the standing pose held as the player glides (its clock stands still while moving)
        this.player.isRunning = !this.player.sliding && this.isRunHeld();
        this.player.inWater = !this.player.sliding && !!this.worldManager.isWater && this.worldManager.isWater(cell(nextX), cell(nextY));
        this.player.animState = this.player.sliding ? 'idle' : this.player.isRunning ? 'run' : 'walk';
        if (wasIdle) this.player.animPhase = 0; // a fresh start; a chained step keeps the cycle going
    }

    continueMoving(dt) {
        const progressStep = dt / this.getMoveDuration();
        this.player.moveProgress += progressStep;

        /* Walk / run animation follows the distance covered, not the clock, so a faster step plays the same cycle faster and the feet keep to the tiles.
           animPhase runs 0..1 through one cycle of the sheet's 8 frames; one cycle spans this many tiles (8 frames = two footsteps, so 2 = a footstep per
           tile). Override with CONFIG.CHARACTER_ANIM = { walkTilesPerCycle, runTilesPerCycle }. */
        const ca = this.config.CHARACTER_ANIM || {};
        const tilesPerCycle = this.player.isRunning ? (ca.runTilesPerCycle ?? 3) : (ca.walkTilesPerCycle ?? 2);
        this.player.animPhase = (this.player.animPhase + progressStep / tilesPerCycle) % 1;

        if (this.player.moveProgress >= 1) {
            const overshoot = this.player.moveProgress - 1;
            this.finishMove();
            if (this.player.isMoving) {
                this.player.moveProgress = overshoot;
                this.player.x = this.player.sourceX + (this.player.destX - this.player.sourceX) * this.player.moveProgress;
                this.player.y = this.player.sourceY + (this.player.destY - this.player.sourceY) * this.player.moveProgress;
            }
        } else {
            this.player.x = this.player.sourceX + (this.player.destX - this.player.sourceX) * this.player.moveProgress;
            this.player.y = this.player.sourceY + (this.player.destY - this.player.sourceY) * this.player.moveProgress;
        }
    }

    /** the player stands there now (where an encounter acted out on the map has left them: SceneManager._closeMap); the followers line up behind */
    standAt(col, row, dir) {
        const p = this.player, T = this.config.TILE_SIZE;
        p.x = p.sourceX = p.destX = col * T; p.y = p.sourceY = p.destY = row * T; p.isMoving = false; p.moveProgress = 0; p.direction = dir || p.direction;
        gameState.player.col = col; gameState.player.row = row; gameState.player.direction = p.direction;
        // what no longer sees them from here is armed again: walking back in is met again
        if (this.encounterZones) { const now = this.findEncounterZones(col, row); this.encounterZones = new Map([...this.encounterZones].filter(([k]) => now.has(k))); }
    }

    finishMove() {
        this.player.x = Math.round(this.player.destX);
        this.player.y = Math.round(this.player.destY);
        this.player.isMoving = false;
        this.player.moveProgress = 0;

        this.cameFrom = { col: gameState.player.col, row: gameState.player.row };
        gameState.player.col = Math.floor(this.player.x / this.config.TILE_SIZE);
        gameState.player.row = Math.floor(this.player.y / this.config.TILE_SIZE);
        gameState.player.direction = this.player.direction;
        gameState.player.under = this.player.under = !!this.player.underNext;
        walkStep();   // walking slowly gives back insight (characters/walkRecovery.js)

        // the first clearing of the snow the player comes near is where Nikolai camps (WorldManager.noticeNikolaiFire); on the old road, the first snowy campfire (noticeNikoliCampfire)
        if (this.worldManager.noticeNikolaiFire) this.worldManager.noticeNikolaiFire(gameState.player.col, gameState.player.row);
        if (this.worldManager.noticeNikoliCampfire) this.worldManager.noticeNikoliCampfire(gameState.player.col, gameState.player.row);
        // and in act 1, the first small graveyard the player comes upon is where Senior Surgeon Osric waits (WorldManager.noticeAmputatorGraveyard)
        if (this.worldManager.noticeAmputatorGraveyard) this.worldManager.noticeAmputatorGraveyard(gameState.player.col, gameState.player.row);
        // and the first great skeleton of the desert the player comes near is where Kagerou sits (WorldManager.noticeKagerouBones)
        if (this.worldManager.noticeKagerouBones) this.worldManager.noticeKagerouBones(gameState.player.col, gameState.player.row);
        // and the first clearing of the Marionette Forest the player comes near is the headhunter's (WorldManager.noticeHeadhunter)
        if (this.worldManager.noticeHeadhunter) this.worldManager.noticeHeadhunter(gameState.player.col, gameState.player.row);
        const stepOnObj = this.worldManager.getObjectAt(gameState.player.col, gameState.player.row);
        // --- UPDATED: Handle Walk-Over Pickups ---
        if (stepOnObj && stepOnObj.interaction?.type === 'PICKUP' && !stepOnObj.isFading) {
            this.processPickup(stepOnObj);
        }
        // Existing Warp logic
        if (stepOnObj && stepOnObj.frames > 1 && !stepOnObj.interaction?.walkIn && stepOnObj.interaction?.type === 'WARP') {
            this.isLocked = true;
            stepOnObj.isAnimating = true;
            stepOnObj.currentFrame = 0;
            stepOnObj.animTimer = 0;
            // the door swings open, and the player walks in through it (the door's own animation warps when it ends)
            this._startEntering(stepOnObj, (stepOnObj.frames || 4) * (stepOnObj.speed || 0.15) * DOOR_AJAR, null);
            events.emit('PLAY_SFX', { id: 'door_open', volume: 0.6, pitch: 1.0 });
            return;
        }

        // Walk-in warps (cave mouths, `walkIn: true` on the WARP): a single-frame object has no door to open, so stepping onto its doorway cell warps at once (and one whose sheet holds other pictures too, PALUDIS_CELLAR, keeps its own)
        if (stepOnObj && stepOnObj.interaction?.type === 'WARP' && stepOnObj.interaction.walkIn) {
            this.isLocked = true;
            this.setAnimIdle();
            const warp = { ...stepOnObj.interaction, context: { col: stepOnObj.col, row: stepOnObj.row, objectId: stepOnObj.id } };
            this._startEntering(stepOnObj, 0, () => events.emit('INTERACT', warp));
            return;
        }

        // Walk-in encounters (`walkIn: true` on an ENCOUNTER, e.g. ANIMAL_TRACKS): stepping onto the object starts the encounter, no need to face it and press interact.
        // The object is not solid, so you are standing on its tile; INTERACT carries its col / row / id as the encounter context (DESTROY_OBJECT uses it).
        if (stepOnObj && !stepOnObj.isFading && stepOnObj.interaction?.type === 'ENCOUNTER' && stepOnObj.interaction.walkIn) {
            this.isLocked = true;
            this.setAnimIdle();
            events.emit('INTERACT', { ...stepOnObj.interaction, context: { col: stepOnObj.col, row: stepOnObj.row, objectId: stepOnObj.id } });
            return;
        }

        // stepping into the sight of a patrol or a scarecrow, or too near something, starts its encounter
        if (this.checkEncounterZones()) return;

        // ice (WorldManager.isIce, the ice caves' floor): a step onto it slides on the same way until something solid or land stops it; no fight
        // is rolled on the way
        if (this.continueSlide()) return;
        this.player.sliding = false;

        this.checkTileEvents();
        this.validateBiomeWeather();

        if (this.isLocked) return;

        if (this.input.direction) {
            this.checkForNewMove(0, true);   // walking on: no pause to turn
        } else {
            this.setAnimIdle();
        }
    }

    /* On ice, on the way the player is facing, if the next cell is free: start the next tile of the slide and return true. Off the ice (landed),
       or stopped by something solid: false, and the step ends as any other. Input is not read while sliding: the ice decides. */
    continueSlide() {
        const wm = this.worldManager;
        if (!wm || !wm.isIce || !wm.isIce(gameState.player.col, gameState.player.row)) return false;
        const step = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[String(this.player.direction || '').toUpperCase()];
        if (!step) return false;
        const { TILE_SIZE } = this.config;
        const nextX = this.player.x + step[0] * TILE_SIZE, nextY = this.player.y + step[1] * TILE_SIZE;
        if (!this.isSpaceFree(nextX, nextY)) return false;
        if (!this._slideHinted) {
            this._slideHinted = true;
            this.showNotice('You are on ice: you slide until something stops you.', true);
        }
        this.player.sliding = true;
        this.startMove(nextX, nextY);
        return true;
    }

    /* The ENCOUNTER objects the player is in reach or in sight of: a Map of "col,row" -> object. */
    findEncounterZones(col, row) {
        const zones = new Map();
        const wm = this.worldManager;
        if (!wm || !wm.getObject) return zones;
        /* Circles of unease (`triggerRadius` on an ENCOUNTER, e.g. MADMAN_NPC: 2): coming within that many tiles of the object, in any direction (a square around it,
           diagonals included), is in its zone. Measured from the edge of what it stands on (its hitbox).
           MAX_RADIUS is the largest triggerRadius in use (the deer: 5) plus one for a two-tile footprint. */
        const MAX_RADIUS = 6;
        if (wm.ensureChunkLoaded) {
            wm.ensureChunkLoaded(col - MAX_RADIUS, row - MAX_RADIUS);
            wm.ensureChunkLoaded(col + MAX_RADIUS, row - MAX_RADIUS);
            wm.ensureChunkLoaded(col - MAX_RADIUS, row + MAX_RADIUS);
            wm.ensureChunkLoaded(col + MAX_RADIUS, row + MAX_RADIUS);
        }
        for (let dy = -MAX_RADIUS; dy <= MAX_RADIUS; dy++) {
            for (let dx = -MAX_RADIUS; dx <= MAX_RADIUS; dx++) {
                const obj = wm.getObject(col + dx, row + dy);
                const radius = obj && !obj.isFading && obj.interaction && obj.interaction.type === 'ENCOUNTER' && !this.busyObject(obj) && obj.interaction.triggerRadius;
                if (!radius) continue;
                if (obj.interaction.sameRoom && !this.sameRoom(obj, col, row)) continue;
                const hb = obj.hitbox || { xOffset: 0, yOffset: 0, w: 1, h: 1 };
                const x0 = dx + hb.xOffset, y0 = dy + hb.yOffset;   // the footprint, relative to the player
                const gapX = Math.max(0, x0, -(x0 + hb.w - 1)), gapY = Math.max(0, y0, -(y0 + hb.h - 1));
                if (Math.max(gapX, gapY) <= radius && this.sameLevel(obj, col, row)) zones.set(zoneKey(obj), obj);
            }
        }
        /* Whoever lives in this house and was told to expect the player (`calls`, the quest that sends them, until they have been spoken to: the shopkeeper next door, "Our Neighbors") calls out once they are in the middle of his room */
        const home = gameState.world.isInterior && wm.terrain && wm.terrain.residentPos, host = home && wm.getObject(home[0], home[1]), calls = host && host.interaction && host.interaction.calls;
        if (calls && wm.terrain.calledAt(col, row) && gameState.quests && gameState.quests.active && gameState.quests.active[calls.quest] && !ActSystem.hasMilestone(calls.until) && !this.busyObject(host)) zones.set(zoneKey(host), host);
        /* Eyes (`sight` on an ENCOUNTER: the madmen, the Arc Knights on patrol, the bears, the scarecrow): it sees that many tiles ahead, in a cone the way it
           faces (seesPlayer, `ahead`), and nothing beside or behind it. In that cone, the player is in its zone: seen. */
        const MAX_SIGHT = 10;
        if (wm.ensureChunkLoaded) for (const [ex, ey] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) wm.ensureChunkLoaded(col + ex * MAX_SIGHT, row + ey * MAX_SIGHT);
        for (let dy = -MAX_SIGHT; dy <= MAX_SIGHT; dy++) {
            for (let dx = -MAX_SIGHT; dx <= MAX_SIGHT; dx++) {
                const obj = wm.getObject(col + dx, row + dy);
                if (this.sightOf(obj) && this.watches(obj, col, row)) zones.set(zoneKey(obj), obj);
            }
        }
        return zones;
    }

    /** Is the cell in the room `obj` stands in? (interaction.sameRoom: the madmen in the Hooded Stranger's workshop wait behind a wall from the shop.) And as far into it
     *  as the room asks (its `sceneRow`), so that whoever comes in behind the player has the floor to stand on. */
    sameRoom(obj, col, row) {
        const g = this.worldManager.terrain, here = g && g.roomAt ? g.roomAt(col, row) : undefined;
        if (g && g.sceneRow !== undefined && row > g.sceneRow) return false;
        return here === undefined || (here !== null && here === g.roomAt(obj.col, obj.row));
    }

    /** How many tiles ahead a map character sees now (its `sight`): less while the party hides (Hide: abilities/abilityUses.js); 0 for one with no
     *  eyes, or with them on something else (busy in an encounter, this player's or another's). */
    sightOf(obj) {
        const it = obj && !obj.isFading && obj.interaction;
        if (!it || it.type !== 'ENCOUNTER' || !it.sight || this.busyObject(obj)) return 0;
        return this.hiddenFor > 0 ? Math.max(1, Math.round(it.sight * USES.hide.sight)) : it.sight;
    }

    /** Would the player be seen by `obj` on the cell (col, row)? Within its sight, in the cone it faces, on its level, nothing between. One wider than a tile
     *  (the scarecrow) looks out from its whole width: it sees the strip of ground before it, as wide as itself. */
    watches(obj, col, row, sight = this.sightOf(obj)) {
        if (!(sight > 0) || !this.sameLevel(obj, col, row)) return false;
        for (let x = obj.col; x < obj.col + (obj.w || 1); x++) {
            if (Math.hypot(col - x, row - obj.row) <= sightReach(sight) && this.seesPlayer(obj, 'ahead', col, row, x) && this.sightClear(obj, col, row, x)) return true;
        }
        return false;
    }

    /* A patrol that stepped or turned this frame (WorldManager.tickWanderers: wanderersStirred) so that the player, standing still, is now in its
       sight: seen, as if the player had walked into it. Not mid-step (the step's end checks), nor while something else holds the player. */
    checkPatrolSight() {
        if (!this.worldManager || !this.worldManager.wanderersStirred || !this.encounterZones) return false;
        if (this.isLocked || (this.player && this.player.isMoving) || this._arrivalAmbush !== undefined) return false;
        return this.checkEncounterZones();
    }

    /* Called when a step ends. A line of sight fires once when the player steps into it; while the player stays inside (after the encounter, or after the
       fight it led to) it stays quiet, and it is armed again once the player has left. Returns true when an encounter was started. */
    checkEncounterZones() {
        const now = this.findEncounterZones(gameState.player.col, gameState.player.row);
        const before = this.encounterZones || new Map();
        this.encounterZones = now;
        for (const [key, obj] of now) {
            if (before.has(key)) continue;
            // (one that is come upon only once, the deer: backed away from, it is left to the player to walk up to it and interact with it)
            if (obj.interaction.nearOnce) { if (obj._comeUpon) continue; obj._comeUpon = true; }
            this.isLocked = true;
            this.setAnimIdle();
            // one that can see you coming (interaction.seenId: a madman): seen, it is the other encounter (seenId: the fight). One with `sight` is only
            // ever in a zone because it saw you (from behind it sees nothing: you must walk up and interact with it, which is its own encounter)
            const seen = obj.interaction.seenId && (obj.interaction.sight ? true : this.seesPlayer(obj));
            const interaction = seen ? { ...obj.interaction, id: obj.interaction.seenId } : obj.interaction;
            // a patrol that has seen you stops you where you stand and walks up to you first
            if (obj.wander && obj.interaction.sight && this.worldManager.stepWanderer) this.startApproach(obj, interaction);
            else events.emit('INTERACT', { ...interaction, context: { col: obj.col, row: obj.row, objectId: obj.id, from: this.stepBack() } });
            return true;
        }
        return false;
    }

    /** the tile the player stepped here from, for who backs away again; null when they did not walk here */
    stepBack() {
        const f = this.cameFrom, { col, row } = gameState.player;
        return f && Math.abs(f.col - col) + Math.abs(f.row - row) === 1 ? { ...f } : null;
    }

    /* The patrol halts, a "!" over its head, then walks to the player, who cannot move until its encounter has begun. */
    startApproach(obj, interaction) {
        this.isLocked = true;
        this.worldManager.holdWanderer(obj);
        obj._alert = true;
        this._approach = { obj, interaction, wait: APPROACH_NOTICE };
        this._facePatrol(obj);
        events.emit('PLAY_SFX', { id: 'unsheathSwordSfx', volume: 0.7 });
    }

    _facePatrol(obj) {
        const dx = obj.col - gameState.player.col, dy = obj.row - gameState.player.row;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP');
        this.player.direction = dir;
        gameState.player.direction = dir;
        this.setAnimIdle();
    }

    _updateApproach(dt) {
        const a = this._approach;
        if (!a) return;
        const wm = this.worldManager;
        // taken from the map, or let go (another screen came between, and the map let every wanderer walk again): no encounter
        if (!a.obj._held || wm.objects.get(wm._s(a.obj.col, a.obj.row)) !== a.obj) {
            a.obj._alert = false;
            this._approach = null;
            this.isLocked = false;
            return;
        }
        this.isLocked = true;
        a.wait -= dt;
        if (a.wait > 0) return;
        const to = [gameState.player.col, gameState.player.row];
        const free = (c, r, nc, nr, dir) => {
            const there = wm.getObject(nc, nr);
            return (!there || there === a.obj || (there.isGround && !there.isSolid)) && wm.canMove(c, r, nc, nr, dir);
        };
        const path = approachPath([a.obj.col, a.obj.row], to, free);
        if (path && path.length) {
            const [c, r, dir] = path[0];
            const moved = wm.stepWanderer(a.obj, c, r, dir, APPROACH_STEP * 1000);
            if (moved) {
                moved._alert = true;
                a.obj = moved;
                a.wait = APPROACH_STEP;
                return;
            }
        }
        // beside the player (or with no way there, across water or a ledge): the two face each other, and it begins
        const { obj, interaction } = this._approach;
        this._approach = null;
        obj._alert = false;
        obj._facing = Math.abs(to[0] - obj.col) > Math.abs(to[1] - obj.row) ? (to[0] > obj.col ? 'RIGHT' : 'LEFT') : (to[1] > obj.row ? 'DOWN' : 'UP');
        this._facePatrol(obj);
        events.emit('INTERACT', { ...interaction, context: { col: obj.col, row: obj.row, objectId: obj.id } });
    }

    /** The map characters in another player's encounter or fight (multiplayerSocial claims): held still on this screen too, on the cell they
     *  stood on on that player's screen when it began (the claim's `at`), with a note over them (MapRenderer) for whoever is watching. */
    markClaimedObjects() {
        const wm = this.worldManager;
        for (const o of this._claimedMarks || []) { o._claimed = false; o._busyNote = null; o._busyStatus = null; }
        this._claimedMarks = [];
        if (!wm || !multiplayerSocial.claims || !multiplayerSocial.claims.size) return;
        for (const c of multiplayerSocial.claimsHere()) {
            let o = (wm.wandererFrom && wm.wandererFrom(c.col, c.row)) || (wm.objects && wm.objects.get(wm._s(c.col, c.row))) || null;
            if (!o || !o.character) continue;   // (a chest, a grave: nothing walks, nothing to note)
            if (o.wander && c.at && (o.col !== c.at[0] || o.row !== c.at[1]) && wm._moveWanderer) {
                const there = wm.objects.get(wm._s(c.at[0], c.at[1]));
                const p = gameState.player || {};
                if ((!there || (there.isGround && !there.isSolid)) && !(p.col === c.at[0] && p.row === c.at[1])) o = wm._moveWanderer(o, c.at[0], c.at[1], o._facing || 'DOWN', 600) || o;
            }
            o._claimed = true;
            o._busyStatus = c.scene === 'battle' ? 'battle' : 'busy';
            o._busyNote = headStatusText(o._busyStatus, c.name);
            this._claimedMarks.push(o);
        }
    }

    /** Is the map object already in an encounter: this player's own (a patrol held still while its encounter starts: WorldManager.holdWanderer)
     *  or another player's (multiplayerSocial claims; a wanderer is known by its home)? Then no zone of it starts another. */
    busyObject(obj) {
        return !!(obj && (obj._held || multiplayerSocial.claimedBy(...(obj._home || [obj.col, obj.row]))));
    }

    /** Is the player at (col, row) on the same level of ground as the map object `obj` (the cell it stands on)? A zone (a circle, sight, a line)
     *  only reaches the player on its own level: a deer on the plateau above, or a madman below the cliff, does not start an encounter. On a
     *  stair (its walkway) the player is between two levels and counts as on either. Dirt and the grass a step up from it are one level. */
    sameLevel(obj, col, row) {
        const wm = this.worldManager;
        if (!wm || !wm.getElevation || !obj) return true;
        const hb = obj.hitbox || { xOffset: 0, yOffset: 0 };
        const mine = wm.levelOf ? wm.levelOf(col, row, gameState.player.under) : wm.getElevation(col, row), its = wm.getElevation(obj.col + (hb.xOffset || 0), obj.row + (hb.yOffset || 0));
        if (openLevel(mine) === openLevel(its)) return true;
        return !!(wm._stairAt && wm._stairAt(col, row)) && Math.min(Math.abs(mine - its), Math.abs(openLevel(mine) - openLevel(its))) <= 1;
    }

    /** Can the eyes at `obj` see the cell (col, row) past what stands between? Along the line between them (Bresenham, the two ends left out) a solid
     *  map object blocks it (a tree, a boulder, a house, a fence; not a character, not anything walked over), and so does a wall: ground rising
     *  higher than both of them, or a cliff face (a castle's walls are cliffs too). Water does not. */
    sightClear(obj, col, row, from = obj.col) {
        const wm = this.worldManager;
        if (!wm) return true;
        const objectAt = (c, r) => (wm.getObjectAt ? wm.getObjectAt(c, r) : (wm.getObject ? wm.getObject(c, r) : null));
        const elev = (c, r) => (wm.getElevation ? openLevel(wm.getElevation(c, r)) : 0);
        const top = Math.max(elev(from, obj.row), elev(col, row));
        let x = from, y = obj.row;
        const dx = Math.abs(col - x), dy = -Math.abs(row - y), sx = x < col ? 1 : -1, sy = y < row ? 1 : -1;
        let err = dx + dy;
        for (let guard = 0; guard < 64; guard++) {
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x += sx; }
            if (e2 <= dx) { err += dx; y += sy; }
            if (x === col && y === row) return true;
            const o = objectAt(x, y);
            if (o && o !== obj && o.isSolid && !o.isGround && !o.character) return false;
            if (elev(x, y) > top) return false;
            if ((wm.isCliffFace && wm.isCliffFace(x, y)) || (wm.isBlockedByFace && wm.isBlockedByFace(x, y))) return false;
        }
        return true;
    }

    /** Does a map character see the player: are they in front of it or beside it, not behind it? Behind is the quarter at its back (within
     *  45 degrees of straight behind), by the way it faces (a wanderer: the way it walks or looks, obj._facing). With `mode` 'ahead': only the
     *  cone in front of it (the eyes of `sight`: patrolSight.js inCone, about 40 degrees to either side of straight ahead; interaction.straight: straight
     *  ahead alone). */
    seesPlayer(obj, mode = 'around', col = gameState.player.col, row = gameState.player.row, from = obj.col) {
        const [fx, fy] = { DOWN: [0, 1], UP: [0, -1], LEFT: [-1, 0], RIGHT: [1, 0] }[facingOf(obj)] || [0, 1];
        const dx = col - from, dy = row - obj.row;
        const along = dx * fx + dy * fy, across = Math.abs(dx * fy - dy * fx);
        if (mode === 'ahead') return inCone(along, across, !!(obj.interaction && obj.interaction.straight));
        return !(along < 0 && across <= -along);
    }

    checkTileEvents() {
        const col = Math.floor(this.player.x / this.config.TILE_SIZE);
        const row = Math.floor(this.player.y / this.config.TILE_SIZE);
        const biome = this.worldManager.getBiomeAt(col, row);
        const currentHour = gameState.world.time / 60;
        // a party of players: every one of them rolls as they walk, so each roll is that much rarer (BiomeModel.getBattle)
        // a party walking together shares its fights (each player's chance is split among the players close enough to be pulled in); a player off on
        // their own (in a cave while the rest are outside) meets the full rate of where they are
        const rateScale = 1 / (1 + multiplayerSocial.nearbyParty().length);
        const encounterData = biome.getEncounter(currentHour, rateScale, this.cameFrom);

        if (encounterData) {
            console.log(`[Overworld] Encounter triggered in ${biome.id} at hour ${Math.floor(currentHour)}: ${encounterData.id}!`);
            this.isLocked = true;
            this.player.isMoving = false;
            this.player.moveProgress = 0;
            this.player.animFrame = 0;
            events.emit('START_ENCOUNTER', { encounterId: encounterData.id, context: encounterData.context, ...(encounterData.quiet && { quiet: true }) });
            return;
        }

        // The smoke bomb on the overworld (a world buff that grants 'no_ambush') keeps random battles away while it lasts; the roll is not even made
        if (AbilitySystem.hasWorldGrant('no_ambush')) return;

        const difficulty = gameState.difficulty || 'normal';
        // the hour picks the day / dusk / night (and blood moon) spawn table; the party's size, how big the group is
        const battleData = biome.getBattle(difficulty, currentHour, multiplayerSocial.partySize(), rateScale);
        if (!battleData) return;

        console.log(`[Overworld] Ambush triggered in biome: ${biome.id} on ${difficulty} difficulty!`);
        this.isLocked = true;
        this.player.isMoving = false;
        this.player.moveProgress = 0;
        this.player.animFrame = 0;

        const battleBgAsset = biome.getBattleBackground(currentHour);
        const battlePayload = {
            enemies: battleData.enemies,
            background: battleBgAsset,
            weather: gameState.world.currentWeather
        };
        events.emit('START_BATTLE', battlePayload);
    }

    /* The developer console (ui/devConsole.js, commands in shared/core/devCommands.js) starts scenes the way a step does (checkTileEvents): the world stops taking
       input first, and a battle gets the background and weather of where the player stands. */
    devLockWorld() {
        this.isLocked = true;
        this.player.isMoving = false;
        this.player.moveProgress = 0;
        this.player.animFrame = 0;
    }

    devBattleSetup() {
        const biome = this.worldManager.getBiomeAt(gameState.player.col, gameState.player.row);
        return { background: biome.getBattleBackground(gameState.world.time / 60), weather: gameState.world.currentWeather };
    }

    /* The Glass Glacier: lightning strikes the ground about the party (groundLightning.js). Not while something else has the player's attention. */
    updateGroundLightning(dt) {
        const { col, row } = gameState.player, wm = this.worldManager;
        const here = !gameState.world.isInterior && wm.getBiomeAt(col, row);
        const active = !!(here && here.groundLightning) && !this.isLocked;
        const lost = groundLightning.update(dt, active, col, row, (c, r) => { const b = wm.getBiomeAt(c, r); return !!b && b.groundLightning && !wm.isCliffFace(c, r); });
        if (lost > 0) this.showNotice(`Lightning strikes beside you! The party loses ${lost} health. Step away from the glow.`, 'warning', 3500);
    }

    /* Keeps gameState.world.currentBiome and the weather in step with where the player stands. The rules live in TimeSystem.syncBiomeWeather:
       weather the biome does not allow becomes CLEAR and its sound is stopped. Cheap (the biome lookup is cached), so it runs every frame. */
    validateBiomeWeather() {
        const biome = this.worldManager.getBiomeAt(gameState.player.col, gameState.player.row);
        TimeSystem.syncBiomeWeather(biome.id);
    }

    checkEnvironmentMusic() {
        const col = gameState.player.col;
        const row = gameState.player.row;
        const biome = this.worldManager.getBiomeAt(col, row);
        const currentHour = (gameState.world.time || 0) / 60;
        const targetTrack = biome.getMusic(currentHour, false);

        if (targetTrack && gameState.world.currentBgm !== targetTrack) {
            console.log(`[Overworld] Music shift to: ${targetTrack}`);
            gameState.world.currentBgm = targetTrack;
            events.emit('PLAY_MUSIC', { id: targetTrack, fadeTime: 4.0 });
        }
    }

    isSpaceFree(targetX, targetY) {
        const { TILE_SIZE } = this.config;
        const startCol = Math.floor(this.player.x / TILE_SIZE);
        const startRow = Math.floor(this.player.y / TILE_SIZE);
        const endCol = Math.floor(targetX / TILE_SIZE);
        const endRow = Math.floor(targetY / TILE_SIZE);

        return this.worldManager.canMove(startCol, startRow, endCol, endRow, this.player.direction, !!this.player.under);
    }

    updateCamera() {
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.camera.prevX = this.player.prevX;
        this.camera.prevY = this.player.prevY;
    }

    /* True when an active quest has every objective done and is waiting to be collected in the Journal (the Journal button shows a star, like the Party button does for a skill point). */
    hasQuestReady() {
        const active = gameState.quests && gameState.quests.active;
        if (!active) return false;
        for (const id of Object.keys(active)) {
            if (QuestModel.checkCompletion(gameState, id)) return true;
        }
        return false;
    }

    getTrackedQuests() {
        if (!gameState.quests || !gameState.quests.active) return [];
        const trackedIds = gameState.quests.trackedIds || [];
        const trackedQuests = [];

        for (const id of trackedIds) {
            const questState = gameState.quests.active[id];
            const def = QuestDefinitions[id];

            if (questState && def) {
                const formattedObjectives = def.objectives.map(obj => {
                    const current = questState.progress[obj.id] || 0;
                    const required = obj.amount || 1;
                    // (the tracker words it: shared/story/questWords.js)
                    return {
                        description: obj.description, // Only pass if hardcoded in the quest def
                        list: obj.list,
                        type: obj.type,
                        targetId: obj.targetId,
                        targetLevel: obj.targetLevel,
                        current: current,
                        required: required
                    };
                });
                // all done, and it is handed in to its giver: the tracker says where to go
                if (def.turnIn && formattedObjectives.every(o => o.current >= o.required)) {
                    formattedObjectives.push({ description: returnText(def), current: 0, required: 1 });
                }
                trackedQuests.push({ title: def.name, objectives: formattedObjectives });
            }
        }
        return trackedQuests;
    }

    getFacedObject() {
        if (this.player.isMoving || this.isLocked) return null;

        const { TILE_SIZE } = this.config;
        let targetX = this.player.x;
        let targetY = this.player.y;

        if (this.player.direction === "UP")    targetY -= TILE_SIZE;
        if (this.player.direction === "DOWN")  targetY += TILE_SIZE;
        if (this.player.direction === "LEFT")  targetX -= TILE_SIZE;
        if (this.player.direction === "RIGHT") targetX += TILE_SIZE;

        const lookCol = Math.floor(targetX / TILE_SIZE);
        const lookRow = Math.floor(targetY / TILE_SIZE);

        let obj = this.worldManager.getObjectAt(lookCol, lookRow);
        // over a shop's counter (`across`): the one who stands behind it, wherever along it the player is
        if (obj && obj.across) obj = [0, 1, -1, 2, -2, 3, -3].map((d) => this.worldManager.getObjectAt(2 * lookCol - gameState.player.col + d, 2 * lookRow - gameState.player.row)).find((o) => o && o.character) || obj;
        // Only return it if it has an interaction and isn't currently fading
        if (obj && obj.interaction && !obj.isFading) {
            return obj;
        }
        return null;
    }

    getState() {
        const buffInfo = this.getBuffInfo();
        let displayFacedObject = this.getFacedObject();
        // another player in front: an outline around them (MapRenderer measured their sprite), and what Space does
        if (!displayFacedObject && !this.player.isMoving && !this.isLocked) {
            const other = this._playerInFront();
            const r = other && multiplayerSession.remotes.get(other);
            if (r) displayFacedObject = { interaction: { type: 'PLAYER' }, _screenRect: r.entity._screenRect, _drawn: r.entity._drawn, col: r.col, row: r.row };
        }

        // --- NEW: Hide interaction prompt if missing required harvest tool ---
        if (displayFacedObject && displayFacedObject.interaction?.type === 'HARVEST') {
            if (!this.hasRequiredTool(displayFacedObject.interaction.tool)) {
                displayFacedObject = null; // Hide from UI
            }
        }

        return {
            // every player walks with their own party behind them (a party of players moves freely: engine/multiplayerSocial.js)
            entities: [this.player, ...this.followers.entities, ...(gameState.world.isInterior || !this.atGate ? [] : [...this.atGate.values()].filter((w) => w.joined === undefined)), ...this._otherPlayers()],   // the player, then the two party members who follow (MapRenderer draws the ones that are on their feet)
            camera: this.camera,
            worldManager: this.worldManager, // the minimap reads the terrain around the player from it
            questTargets: this.getQuestTargets(),   // where the quests lead (world/questMarkers.js)
            worldInfo: this.getWorldInfo(), // the status plaque: biome, day, clock, weather
            hoveredHitboxId: this.hoveredHitboxId,
            skillPointReady: !!gameState.party?.members?.some(m => m.skillPoints > 0),   // a skill point is waiting to be spent: the menu / Party buttons show a badge
            questReady: this.hasQuestReady(),   // a finished quest is waiting in the Journal: the Journal button (and the menu button while it is closed) show a badge
            menuToggleHitbox: this.menuToggleHitbox,
            trackedQuests: this.getTrackedQuests(),
            toasts: (gameState.ui && gameState.ui.toasts) ? gameState.ui.toasts : [],
            mpMessages: multiplayerSession.visibleMessages(),   // multiplayer: who joined or left the world
            mpPrompt: this._promptLayout(),                     // multiplayer: a request to answer, or the menu for the player in front
            mpParty: this._partyPlaque(),                       // multiplayer: the party of players this one is in, and how to leave it
            facedObject: displayFacedObject, // Passes null if they lack the tool!
            hotbar: this.getHotbarInfo(),
            stamina: this.getStaminaInfo(),
            notice: noticeView(this.notice),
            buffs: buffInfo, // running world buffs, for a HUD
            torch: buffInfo.find(b => b.hasLight) || null, // the first light buff (the old name for it)
            isHarvesting: this.isHarvesting,
            harvestTimer: this.harvestTimer,
            harvestDuration: this.harvestDuration,
            harvestTarget: this.harvestTarget
        };
    }

    /* Where the main quest under way leads, worked out again every half second. */
    getQuestTargets() {
        const now = performance.now();
        if (!this._questWay || now - this._questWay.at > 500 || this._questWay.wm !== this.worldManager) this._questWay = { at: now, wm: this.worldManager, targets: questTargets(this.worldManager) };
        return this._questWay.targets;
    }

    /* What the status plaque at the top of the screen shows: where the player stands, the day, the clock and the weather. */
    getWorldInfo() {
        const biome = this.worldManager.getBiomeAt(gameState.player.col, gameState.player.row);
        const weather = gameState.world.currentWeather;
        const minutes = gameState.world.time || 0;
        return {
            biomeName: !gameState.world.isInterior && paludisPlan() && paludisPlan().inWalls(gameState.player.col, gameState.player.row) ? 'Vicus Paludis' : biome.name,
            sheltered: !(biome.allowedWeather && biome.allowedWeather.length > 0),   // a house or a cave: no sky, no weather
            day: gameState.world.day || 1,
            minutes,
            weatherId: weather ? String(weather.id).toLowerCase() : 'clear',
            weatherName: weather ? weather.name : 'Clear Skies',
            bloodMoon: ActSystem.isBloodMoon(minutes / 60)
        };
    }

    /* Going in at a door, a cave mouth, a way out (doorways.js): the player walks on at their own pace into the opening of `obj`, hidden by whatever
       stands round it, and goes on walking until the new map is there (warpTo). `wait` seconds pass first, while a door swings open. `then` runs once
       they are well inside (a cave's warp; a door warps when its own animation ends). MapRenderer.drawEntity reads player.entering. */
    _startEntering(obj, wait, then) {
        const door = doorwayOf(obj, this.config.TILE_SIZE);
        this._entering = { door, wait, gone: 0, then };
        this.player.direction = wayOf(door);
        this.player.prevX = this.player.x; this.player.prevY = this.player.y;
        this.setAnimIdle();
        this.player.entering = entered(door, this.player.x, this.player.y, this.config.TILE_SIZE, 0);
    }

    _updateEntering(dt) {
        const e = this._entering;
        if (!e) return;
        if (e.wait > 0) { e.wait -= dt; return; }
        const T = this.config.TILE_SIZE, tiles = dt / this.getMoveDuration();
        e.gone += tiles * T;
        this.player.animState = 'walk';
        this.player.animPhase = (this.player.animPhase + tiles / ((this.config.CHARACTER_ANIM || {}).walkTilesPerCycle ?? 2)) % 1;
        this.player.entering = entered(e.door, this.player.x, this.player.y, T, e.gone);
        if (e.then && e.gone >= depthOf(e.door)) { const then = e.then; e.then = null; then(); }
    }

    warpTo(col, row) {
        const { TILE_SIZE } = this.config;
        this._entering = null;          // through the door: standing in the room (or out) as anyone would
        this.player.entering = null;
        gameState.player.col = col;
        gameState.player.row = row;
        gameState.player.under = this.player.under = this.player.underNext = false;
        this.player.x = col * TILE_SIZE;
        this.player.y = row * TILE_SIZE;
        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
        this.player.destX = this.player.x;
        this.player.destY = this.player.y;
        this.player.sourceX = this.player.x;
        this.player.sourceY = this.player.y;
        this.player.isMoving = false;
        this.player.moveProgress = 0;
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.camera.prevX = this.player.x;
        this.camera.prevY = this.player.y;

        this.validateBiomeWeather(); // a new map (a house, a cave, back outside): drop weather that does not belong there, and its sound, right now
    }

    createPlayerEntity() {
        let startX, startY;
        const savedCol = gameState.player.col;
        const savedRow = gameState.player.row;
        if (savedCol !== 0 || savedRow !== 0) {
            startX = savedCol * this.config.TILE_SIZE;
            startY = savedRow * this.config.TILE_SIZE;
        } else {
            const spawn = this.worldManager.findSpawnPoint();
            startX = spawn.col * this.config.TILE_SIZE;
            startY = spawn.row * this.config.TILE_SIZE;
            gameState.player.col = spawn.col;
            gameState.player.row = spawn.row;
        }

        return {
            id: "player",
            isPlayer: true,
            x: startX,
            y: startY,
            hitbox: { y: 0.5, h: 0.5 },
            direction: gameState.player.direction || "DOWN",
            under: !!gameState.player.under, underNext: !!gameState.player.under,   // beneath a natural bridge
            isMoving: false,
            isRunning: false,
            animState: 'idle', // 'idle' | 'walk' | 'run': which set of rows of the sheet MapRenderer draws
            animPhase: 0,      // 0..1 through the walk / run cycle
            idleTimer: 0,      // seconds spent standing still, for the idle loop
            animFrame: 0,      // no longer used by MapRenderer (it works the frame out from animPhase / idleTimer)
            light: {
                hasLight: true,
                radius: 4,
                color: '255, 200, 100',
                maxAlpha: 0.5,
                flickerAmp: 0.1
            }
        };
    }
}
