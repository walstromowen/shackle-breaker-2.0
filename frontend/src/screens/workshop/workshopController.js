import { BaseController } from '../../engine/baseController.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { events } from '../../../../shared/core/eventBus.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { CraftingManager } from '../../../../shared/items/craftingManager.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { InventorySystem } from '../../../../shared/items/inventorySystem.js';
import { ItemUpgradeSystem } from '../../../../shared/items/itemUpgradeSystem.js';
import { ScrollManager } from '../../ui/scrollManager.js';
import { QuestDefinitions } from '../../../../shared/story/questDefinitions.js';
import { QuestModel } from '../../../../shared/story/questModel.js';
import { canUpgradeAt, ENCHANTERS_TABLE } from '../../../../shared/items/workstations.js';
import { TEMPERING_STATION, canReroll, rerollFee, rerollTemper, canTemper, temperOffer, clearTemperOffer } from '../../../../shared/items/tempering.js';
import { WEAPON_TRAITS, traitOf } from '../../../../shared/items/weaponTraits.js';
import { canEnchant, makeEnchantment, enchantedName, describeEnchantment, enchantmentsOfElement, ENCHANTMENTS, PHYSICAL_TYPES } from '../../../../shared/items/enchantments.js';
import { elementOfInsight } from '../../../../shared/abilities/insights.js';
import { BAG_TABS, bagCategory } from '../../ui/bagPanel.js';
import { makeNotice, noticeView } from '../../ui/notice.js';
import { ExperienceSystem } from '../../../../shared/characters/experienceSystem.js';
import { shortfall } from '../../../../shared/items/shortfall.js';

/* The tabs over the recipe list and over the bag: [id, label, icon item]. A recipe tab is shown only when the station has recipes of that kind. */
export const RECIPE_TABS = [
    ['all', 'All', null],
    ['weapons', 'Weapons', 'shortsword'],
    ['armor', 'Armor', 'iron_helmet'],
    ['ammo', 'Ammo', 'hunting_arrows'],
    ['supplies', 'Supplies', 'healing_tonic'],
    ['materials', 'Materials', 'iron_ingot'],
];
export { BAG_TABS };   // the bag's tabs, as on every screen (ui/bagPanel.js)
export const ENCHANT_BAG_TABS = [['all', 'All', null], ['gear', 'Weapons', 'shortsword'], ['insights', 'Insights', 'insight_of_fire']];

/** Which recipe tab an item made by a recipe goes under. */
export function recipeCategory(recipe) {
    const def = recipe && ItemDefinitions[recipe.outputItemId];
    const type = (def && def.type) || '';
    if (type === 'weapon' || type === 'shield') return 'weapons';
    if (type === 'armor') return 'armor';
    if (type === 'ammo') return 'ammo';
    if (type === 'material') return 'materials';
    return 'supplies';
}

/** What a station is for: a line under its name. */
export const STATION_BLURBS = {
    any: 'Make supplies anywhere, and upgrade any gear you carry.',
    all: 'Every recipe and every upgrade.',
    anvil: 'Forge metal weapons, plate and arrowheads. Upgrade metal gear.',
    forge: 'Smelt ore into ingots.',
    carpenters_bench: 'Shape bows, crossbows and wooden shields. Upgrade wooden gear.',
    tailors_bench: 'Sew cloth and leather armor. Upgrade soft armor.',
    stone_banker: 'Cut waypoint stones.',
    enchanters_table: 'Spend an Insight to enchant a weapon.',
    tempering: 'Codey reworks a weapon\'s temper, for a fee.',
};

export class WorkshopController extends BaseController {
    constructor(input) {
        super(input);
        
        // Station properties
        this.stationId = 'any';
        this.stationTitle = 'Workshop';
        
        // Crafting State
        this.availableRecipes = [];
        this.selectedRecipe = null;
        this.canCraftSelected = false;
        this.temperChoice = null;   // a weapon about to be made: { offer: [tempers], id } (the one picked, or null), else null
        
        // Upgrading State
        this.selectedUpgradeItem = null;
        this.canUpgradeSelected = false;

        // Enchanting State (the Enchanter's Table: items/enchantments.js): the weapon is selectedUpgradeItem, the Insight to spend is chosen from the bag
        this.selectedEnchantInsight = null;   // an Insight's item id
        this.selectedEnchantId = null;        // the enchantment the player picked of that Insight's (items/enchantments.js ENCHANTMENTS)
        this.canEnchantSelected = false;
        
        this.notice = null;   // what the last craft, upgrade ... did, or why it could not be done (ui/notice.js)

        // Default to the description tab when opening the workshop
        this.activeTab = 'description';
        this.recipeTab = 'all';   // the recipe list's tab (RECIPE_TABS)
        this.bagTab = 'all';      // the bag's tab (BAG_TABS / ENCHANT_BAG_TABS)
        this.extraBindings = { KeyQ: 'PREV_TAB', KeyE: 'NEXT_TAB' };   // Q / E: the recipe tab to the left / right
        
        // --- Scroll & Layout Support ---
        this.scrollManager = new ScrollManager();
        this.recipeScrollOffset = 0;
        this.partyScrollOffset = 0;
        this.detailsScrollOffset = 0; // scroll position of the centre (stats / skills) panel
        
        this.layout = {
            recipeBounds: null,
            partyBounds: null,
            detailsBounds: null,
            recipeMaxScroll: 0,
            partyMaxScroll: 0,
            detailsMaxScroll: 0,
            viewportH: 300,
            itemHeight: 48,
            // set by the renderers every frame (the recipe list is shorter than the screen and its rows are not as tall as the inventory slots)
            recipeViewportH: 300,
            recipeItemH: 96,
            partyViewportH: 300,
            partyItemH: 115
        };
        
        this.currentHitboxes = [];
        this.focusId = null; // the keyboard cursor (a hitbox id)
        this._syncScrollZones();
    }

    // ========================================================
    // FOCUS & KEYBOARD (shared standard, see BaseController)
    // ========================================================
    // The things the keyboard cursor may land on
    static FOCUSABLE = /^(BTN_CLOSE|BTN_CRAFT|BTN_UPGRADE|BTN_ENCHANT|BTN_TEMPER|ENCH_INS_|ENCH_OPT_|TEMPER_OPT_|TAB_|CAT_|BAG_|RECIPE_|PARTY_ITEM_)/i;

    _focusables() {
        return this.currentHitboxes.filter(h => WorkshopController.FOCUSABLE.test(h.id));
    }

    getKeyboardFocusId() {
        return this.currentHitboxes.some(h => h.id === this.focusId) ? this.focusId : null;
    }

    // The mouse moved onto something: the keyboard cursor follows it (silent; UIInteractionManager adds the hover tick)
    setFocusFromPointer(hitboxId) {
        if (WorkshopController.FOCUSABLE.test(hitboxId)) this.focusId = hitboxId;
    }

    handleKeyDown(keyCode, e) {
        const intent = this.resolveIntent(keyCode, e);
        if (!intent) return;

        if (intent === 'CANCEL') {
            this._close();
        } else if (intent === 'PREV_TAB' || intent === 'NEXT_TAB') {
            const tabs = this.recipeTabs();
            if (tabs.length < 2) return;
            const at = Math.max(0, tabs.findIndex(t => t[0] === this.recipeTab));
            this.setRecipeTab(tabs[(at + (intent === 'NEXT_TAB' ? 1 : tabs.length - 1)) % tabs.length][0]);
            this.playNavSound();
        } else if (intent === 'CONFIRM') {
            const id = this.getKeyboardFocusId();
            if (id) this.onClick(id);
            else this._moveFocus('DOWN'); // nothing focused yet: the first press just shows the cursor
        } else {
            this._moveFocus(intent);
        }
    }

    _moveFocus(direction) {
        const next = this.findSpatialNeighbor(direction, this.getKeyboardFocusId(), this._focusables());
        if (next && next !== this.focusId) {
            this.focusId = next;
            this._revealRecipe(next);
            this.playNavSound();
        } else if (next === null) {
            this._scrollListAtEdge(direction);
        }
    }

    // At the end of the recipe / inventory list the next row is off screen (and so has no hitbox yet): scroll it into view.
    _scrollListAtEdge(direction) {
        if (direction !== 'UP' && direction !== 'DOWN') return;
        const id = (this.focusId || '').toUpperCase();
        const sign = direction === 'DOWN' ? 1 : -1;
        if (id.startsWith('RECIPE_')) {
            const step = (this.layout.recipeItemH || 96) * sign;
            this.scrollManager.setOffset('recipes', Math.max(0, Math.min(this.layout.recipeMaxScroll, this.recipeScrollOffset + step)), true);
        } else if (id.startsWith('PARTY_ITEM_')) {
            const step = (this.layout.partyItemH || this.layout.itemHeight || 48) * sign;
            this.scrollManager.setOffset('party', Math.max(0, Math.min(this.layout.partyMaxScroll, this.partyScrollOffset + step)), true);
        }
    }

    // The keyboard cursor moved onto a recipe row that is only partly on screen: scroll so the whole row shows.
    _revealRecipe(hitboxId) {
        if (!/^RECIPE_/i.test(hitboxId || '')) return;
        const recipeId = hitboxId.substring(7).toLowerCase();
        const rows = this.visibleRecipes(); // same list the renderer draws
        const index = rows.findIndex(r => String(r.id).toLowerCase() === recipeId);
        if (index < 0) return;

        const step = this.layout.recipeItemH || 96;
        const viewH = this.layout.recipeViewportH || 300;
        const top = index * step;
        const bottom = top + step - 6; // the rows are 6 px shorter than their step (the gap)
        const cur = this.recipeScrollOffset;
        let target = cur;
        if (top < cur) target = top;
        else if (bottom > cur + viewH) target = bottom - viewH;
        if (target !== cur) this.scrollManager.setOffset('recipes', target, true);
    }

    _close() {
        if (this.temperChoice) { this.temperChoice = null; this.detailsScrollOffset = 0; this.playCancelSound(); return; }   // (back from the tempers to the recipe)
        this.playCancelSound();
        events.emit('CHANGE_SCENE', { scene: 'overworld' });
    }

    init(data) {
        if (super.init) super.init(data);

        // Read station data passed in from the Overworld interaction via SceneManager
        this.stationId = data?.station || 'any';
        this.stationTitle = data?.title || 'Workshop';
        this.selectedUpgradeItem = null;
        this.selectedEnchantInsight = null;
        this.selectedEnchantId = null;
        this.canEnchantSelected = false;
        this.temperChoice = null;
        this.notice = null;
        this.recipeTab = 'all';
        this.bagTab = 'all';

        // Fetch all unlocked visible recipes, then filter based on station
        const allRecipes = CraftingManager.getVisibleRecipes(gameState);
        this.availableRecipes = allRecipes.filter(recipe => {
            // If we passed 'all' (e.g. from debug/menu), show everything.
            // Otherwise, only show recipes assigned to this exact station OR generic 'any' prep recipes.
            // (the Enchanter's Table crafts nothing: it enchants)
            if (this.isEnchanting || this.isTempering) return false;
            return this.stationId === 'all' || recipe.station === this.stationId || recipe.station === 'any';
        });

        if (this.availableRecipes.length > 0) {
            this.selectRecipe(this.availableRecipes[0]);
        } else {
            this.selectedRecipe = null;
            this.canCraftSelected = false;
        }

        // Back to the top (the scroll manager keeps its own offset and would hand the old one straight back)
        this._syncScrollZones();
        this.scrollManager.setOffset('recipes', 0, true);
        this.scrollManager.setOffset('party', 0, true);
        this.recipeScrollOffset = 0;
        this.partyScrollOffset = 0;
    }

    // --- TABS (the recipe list's, the bag's) ---
    /** The recipe tabs this station shows: All, and each kind it has recipes of. */
    recipeTabs() {
        const have = new Set(this.availableRecipes.filter(r => ItemDefinitions[r.outputItemId]).map(recipeCategory));
        return RECIPE_TABS.filter(([id]) => id === 'all' || have.has(id));
    }
    /** The recipes under the open tab, in the order they are listed. */
    visibleRecipes() {
        return this.availableRecipes.filter(r => ItemDefinitions[r.outputItemId] && (this.recipeTab === 'all' || recipeCategory(r) === this.recipeTab));
    }
    setRecipeTab(id) {
        if (!this.recipeTabs().some(t => t[0] === id)) return;
        this.recipeTab = id;
        this.scrollManager.setOffset('recipes', 0, true);
        this.recipeScrollOffset = 0;
        // the recipe shown follows the tab, unless a piece of gear from the bag is being worked
        const rows = this.visibleRecipes();
        if (!this.selectedUpgradeItem && rows.length && !rows.includes(this.selectedRecipe)) this.selectRecipe(rows[0]);
    }
    bagTabs() { return this.isEnchanting ? ENCHANT_BAG_TABS : this.isTempering ? BAG_TABS.slice(0, 1) : BAG_TABS; }
    setBagTab(id) {
        if (!this.bagTabs().some(t => t[0] === id)) return;
        this.bagTab = id;
        this.scrollManager.setOffset('party', 0, true);
        this.partyScrollOffset = 0;
    }
    /** Which bag tab an entry of the formatted bag goes under. */
    _bagCategory(entry) {
        const id = entry.defId || entry.id;
        if (this.isEnchanting) return entry._ref ? 'gear' : elementOfInsight(id) ? 'insights' : 'other';
        return bagCategory(entry);   // the bag's tabs, as on every screen
    }
    /** The bag as the open bag tab shows it (PARTY_ITEM_n is the n-th of these). */
    _bagItems(all = this._getFormattedInventory()) {
        return this.bagTab === 'all' ? all : all.filter(e => this._bagCategory(e) === this.bagTab);
    }
    /** For each recipe: { ready, need } (need: the first thing short, "2 Hard Wood", or the currency). */
    _recipeStatus() {
        const out = {};
        const coins = gameState.party.currency || 0;
        for (const r of this.availableRecipes) {
            let need = null;
            for (const [matId, n] of Object.entries(r.materials || {})) {
                const have = InventorySystem.countItem(matId);
                if (have < n) { need = `${n - have} ${(ItemDefinitions[matId] || {}).name || matId}`; break; }
            }
            if (!need && coins < (r.currencyCost || 0)) need = `${(r.currencyCost || 0) - coins} currency`;
            out[r.id] = { ready: !need, need };
        }
        return out;
    }

    update(dt) {
        if (super.update) super.update(dt);
        this.scrollManager.update(dt);
    }

    // --- SCROLL MANAGEMENT ---
    _syncScrollZones() {
        this.scrollManager.registerZone('recipes', {
            bounds: this.layout.recipeBounds,
            maxScroll: this.layout.recipeMaxScroll,
            viewportH: this.layout.recipeViewportH || this.layout.viewportH,
            thumbIds: ['SCROLLBAR_THUMB_RECIPES'],
            onChange: (newOffset) => {
                this.recipeScrollOffset = newOffset;
            }
        });

        this.scrollManager.registerZone('party', {
            bounds: this.layout.partyBounds,
            maxScroll: this.layout.partyMaxScroll,
            viewportH: this.layout.partyViewportH || this.layout.viewportH,
            thumbIds: ['SCROLLBAR_THUMB_PARTY'],
            onChange: (newOffset) => {
                this.partyScrollOffset = newOffset;
            }
        });
    }

    updateHitboxes(hitboxes) {
        super.updateHitboxes(hitboxes);
        this.currentHitboxes = hitboxes;

        // The renderers measure their own lists every frame (layout.recipeMaxScroll / partyMaxScroll, viewport and row heights),
        // so the scroll zones only need to pick those up.
        this._syncScrollZones();
    }

    handleScroll(delta) {
        // The centre panel (stats / skills) scrolls when its content is taller than the space
        // above the materials footer.
        const b = this.layout.detailsBounds;
        const maxScroll = this.layout.detailsMaxScroll || 0;
        if (b && maxScroll > 0 &&
            this.mouse.x >= b.x && this.mouse.x <= b.x + b.w &&
            this.mouse.y >= b.y && this.mouse.y <= b.y + b.h) {
            const step = 80 * Math.sign(delta || 0);
            this.detailsScrollOffset = Math.min(maxScroll, Math.max(0, this.detailsScrollOffset + step));
            return;
        }

        this.scrollManager.handleScrollWheel(this.mouse.x, this.mouse.y, delta);
    }

    /// --- ITEM SELECTION LOGIC ---
    selectRecipe(recipe) {
        this.detailsScrollOffset = 0;
        this.selectedUpgradeItem = null;
        this.temperChoice = null;
        this.selectedRecipe = recipe;
        this.checkCraftability();
    }

    selectUpgradeItem(item) {
        this.detailsScrollOffset = 0;
        this.selectedRecipe = null;
        this.temperChoice = null;
        this.selectedUpgradeItem = item;
        this.checkUpgradeability();
        this.checkEnchantability();
    }

    showNotice(text, kind = 'info', ms = 3500) { this.notice = makeNotice(text, kind, ms); }

    /* A button that cannot do its work: the error sound, and why */
    _refuse(text) {
        this.playErrorSound();
        this.showNotice(text, 'error');
    }

    // --- ENCHANTING (the Enchanter's Table) ---
    get isEnchanting() { return this.stationId === ENCHANTERS_TABLE; }
    get isTempering() { return this.stationId === TEMPERING_STATION; }

    executeTemper() {
        const item = this.selectedUpgradeItem;
        const done = item && rerollTemper(item);
        if (!done) {
            const short = item && canReroll(item) ? shortfall(rerollFee(item)) : '';
            this._refuse(!item ? 'Choose a weapon first.' : short ? `Not enough to rework: ${short}.` : 'This weapon has no temper to rework.');
            return;
        }
        this._refreshHolderStats(item);
        this.showNotice(`${done.before.name} is ground away. The new temper: ${done.after.name}.`, 'success');
        this.updateHitboxes(this.currentHitboxes);
        this.playConfirmSound();
        this.playSfx(UI_SFX.success, 0.8);
    }

    /* What Codey's whetstone shows for the chosen weapon */
    _temperInfo() {
        if (!this.isTempering) return null;
        const item = this.selectedUpgradeItem;
        const fee = item ? rerollFee(item) : 0;
        return {
            current: item ? traitOf(item) : null,
            fee,
            canPay: !!item && canReroll(item) && (gameState.party.currency || 0) >= fee,
        };
    }

    checkEnchantability() {
        const item = this.selectedUpgradeItem;
        const element = elementOfInsight(this.selectedEnchantInsight);
        // the enchantment picked must be one of the chosen Insight's; an Insight with only one (wind: its conversion) has it picked already
        const options = element ? enchantmentsOfElement(element) : [];
        if (!options.some(e => e.id === this.selectedEnchantId)) this.selectedEnchantId = options.length === 1 ? options[0].id : null;
        this.canEnchantSelected = !!(this.isEnchanting && item && canEnchant(item) && this.selectedEnchantInsight
            && InventorySystem.hasItem(this.selectedEnchantInsight, 1) && this.selectedEnchantId);
    }

    /* Step 2 and 3 at the table: the Insight to spend, and which of its enchantments to make */
    chooseEnchantInsight(insightId) {
        if (this.selectedEnchantInsight !== insightId) this.selectedEnchantId = null;
        this.selectedEnchantInsight = insightId;
        this.checkEnchantability();
    }

    chooseEnchantment(id) {
        this.selectedEnchantId = id;
        this.checkEnchantability();
    }

    /* The Insights in the bag that the table can spend (items/insights.js), each once with how many there are */
    _enchantInsights() {
        const out = new Map();
        for (const it of gameState.party.inventory || []) {
            const id = it && (it.defId || it.id);
            if (id && elementOfInsight(id)) out.set(id, (out.get(id) || 0) + (it.qty || 1));
        }
        return [...out].map(([id, qty]) => ({ id, qty, name: ItemDefinitions[id]?.name || id, element: elementOfInsight(id) }));
    }

    executeEnchant() {
        const item = this.selectedUpgradeItem;
        const element = elementOfInsight(this.selectedEnchantInsight);
        if (!this.canEnchantSelected || !element) {
            this._refuse(!item ? 'Choose a weapon first.' : !element ? 'Choose an Insight to spend first.' : 'Choose an enchantment first.');
            return;
        }
        const before = enchantedName(item);
        const rolled = makeEnchantment(this.selectedEnchantId);   // the one the player picked (a conversion's share is still rolled)
        if (!rolled) { this.playErrorSound(); return; }
        InventorySystem.removeItem(this.selectedEnchantInsight, 1);
        item.enchantment = rolled;
        this._refreshHolderStats(item);
        this.showNotice(`${before} becomes the ${enchantedName(item)}.`, 'success');
        // pick again before another one is spent (a second click on Enchant does nothing by accident); out of that Insight, pick another
        this.selectedEnchantId = null;
        if (!InventorySystem.hasItem(this.selectedEnchantInsight, 1)) this.selectedEnchantInsight = null;
        this.checkEnchantability();
        this.updateHitboxes(this.currentHitboxes);
        this.playConfirmSound();
        this.playSfx(UI_SFX.success, 0.8);
    }

    /* What the table shows: which step the player is on, the chosen weapon's enchantment now, the Insights they can spend, and the
       enchantments the chosen one offers (each to pick). */
    _enchantInfo() {
        if (!this.isEnchanting) return null;
        const item = this.selectedUpgradeItem;
        const element = elementOfInsight(this.selectedEnchantInsight);
        const insights = this._enchantInsights();
        const step = !item ? 1 : !this.selectedEnchantInsight ? 2 : !this.selectedEnchantId ? 3 : 4;
        const def = item && (item.definition || ItemDefinitions[item.defId || item.id]);
        const phys = def ? PHYSICAL_TYPES.filter(t => (def.attack || {})[t] > 0).map(t => t[0].toUpperCase() + t.slice(1)).join(' / ') : 'physical';
        return {
            step,
            weaponName: item ? enchantedName(item) : null,
            current: item && item.enchantment ? { name: enchantedName(item), text: describeEnchantment(item) } : null,
            insights,
            insightId: this.selectedEnchantInsight,
            insightName: this.selectedEnchantInsight ? (ItemDefinitions[this.selectedEnchantInsight]?.name || this.selectedEnchantInsight) : null,
            element,
            chosenId: this.selectedEnchantId,
            chosenName: this.selectedEnchantId ? ENCHANTMENTS[this.selectedEnchantId]?.name : null,
            options: element ? enchantmentsOfElement(element).map(e => ({
                id: e.id, name: e.name, kind: e.kind,
                text: e.kind === 'status' ? e.description
                    : `Its skills deal ${element} damage, and a quarter to a half (rolled) of its ${phys} attack turns to ${element}, so its ${element} spells hit harder.`
            })) : []
        };
    }

    // --- CRAFTING LOGIC ---
    checkCraftability() {
        if (!this.selectedRecipe) return;

        let canCraft = true;

        if ((gameState.party.currency || 0) < (this.selectedRecipe.currencyCost || 0)) {
            canCraft = false;
        }

        if (this.selectedRecipe.materials) {
            for (const [matId, amountNeeded] of Object.entries(this.selectedRecipe.materials)) {
                if (!InventorySystem.hasItem(matId, amountNeeded)) {
                    canCraft = false;
                    break;
                }
            }
        }

        this.canCraftSelected = canCraft;
    }

    /* Craft pressed. A weapon first asks for its temper: the ones offered are shown, nothing is spent until one is picked and Craft is pressed again. */
    startCrafting() {
        const r = this.selectedRecipe;
        if (!canTemper(r.outputItemId)) { this.executeCrafting(); return; }
        if (!this.temperChoice) {
            this.temperChoice = { offer: temperOffer(r.id), id: null };
            this.detailsScrollOffset = 0;
            this.playConfirmSound();
            return;
        }
        if (!this.temperChoice.id) { this._refuse('Choose a temper first.'); return; }
        const temper = this.temperChoice.id;
        clearTemperOffer(r.id);
        this.temperChoice = null; this.detailsScrollOffset = 0;
        this.executeCrafting(temper);
    }

    executeCrafting(temper = null) {
        // 1. Deduct Currency
        gameState.party.currency -= (this.selectedRecipe.currencyCost || 0);

        // 2. Remove Materials
        for (const [matId, amountNeeded] of Object.entries(this.selectedRecipe.materials || {})) {
            InventorySystem.removeItem(matId, amountNeeded);
        }

        // 3. Add Crafted Item
        const outputId = this.selectedRecipe.outputItemId;
        const outputQty = this.selectedRecipe.outputQuantity || 1;
        InventorySystem.addItem(outputId, outputQty, temper ? { trait: temper } : null);

        // 4. EMIT CRAFTING EVENT
        events.emit('ITEM_CRAFTED', { itemId: outputId, quantity: outputQty });

        // ---> NEW: DIRECT QUEST PROGRESSION FOR CRAFTING <---
        if (gameState.quests && gameState.quests.active) {
            Object.keys(gameState.quests.active).forEach(questId => {
                const questDef = QuestDefinitions[questId];
                if (questDef) {
                    questDef.objectives.forEach(obj => {
                        // Check if this quest needs THIS specific item to be crafted
                        if (obj.type === 'craft' && obj.targetId === outputId) {
                            const didUpdate = QuestModel.updateProgress(gameState, questId, obj.id, outputQty);
                            
                            // Check if this craft completed the quest
                            if (didUpdate && QuestModel.checkCompletion(gameState, questId)) {
                                console.log(`[Workshop] Quest Ready to Turn In: ${questDef.name}!`);
                                // If you want quests to auto-complete and give rewards instantly instead 
                                // of going to the Journal to collect them, uncomment the line below:
                                // QuestModel.completeQuest(gameState, questId);
                            }
                        }
                    });
                }
            });
        }

        const learned = ExperienceSystem.awardCraft(gameState.party.members, this.selectedRecipe.materials);
        this.showNotice(`Crafted ${temper ? `${WEAPON_TRAITS[temper].name} ` : ''}${ItemDefinitions[outputId]?.name || outputId}${outputQty > 1 ? ` x${outputQty}` : ''}.${learned.text}`, 'success');

        // 5. Refresh UI & Play Sound (the confirm click, then the crafting flourish on top of it)
        this.checkCraftability();
        this.updateHitboxes(this.currentHitboxes);
        this.playConfirmSound();
        this.playSfx(UI_SFX.success, 0.8);
    }

    // --- UPGRADING LOGIC ---
    checkUpgradeability() {
        if (!this.selectedUpgradeItem) return;
        if (this.isTempering) { this.canUpgradeSelected = false; return; }
        this.canUpgradeSelected = ItemUpgradeSystem.canUpgrade(this.selectedUpgradeItem);
        
        // Generate and attach projected stats for the renderer preview
        this._attachProjectedStats(this.selectedUpgradeItem);
    }

    _attachProjectedStats(item) {
        if (!item || item.isMaxLevel) return;
        
        try {
            // 1. Clone the item while keeping its class prototype (getters) intact
            const dummyItem = Object.assign(Object.create(Object.getPrototypeOf(item)), item);
            
            // 2. Increment the level. Because we kept the prototype, the getters will naturally scale!
            dummyItem.level = (dummyItem.level || 0) + 1;
            
            // 3. Explicitly map the evaluated stat groups to nextStats so the UI can read them
            item.nextStats = {
                attack: dummyItem.attack,
                defense: dummyItem.defense,
                resistance: dummyItem.resistance,
                attributes: dummyItem.attributes,
                value: dummyItem.value
            };
        } catch (e) {
            console.warn("WorkshopController: Could not project next level stats for preview.", e);
        }
    }

    executeUpgrade() {
        // 1. Grab the currently selected item
        const item = this.selectedUpgradeItem;
        if (!item) return;

        // 2. Delegate to your existing ItemUpgradeSystem!
        const { materials } = item.nextUpgradeCost || {};
        const success = ItemUpgradeSystem.upgradeItem(item);
        if (success) {
            this.showNotice(`${item.name} is now level ${item.level}.${ExperienceSystem.awardCraft(gameState.party.members, materials).text}`, 'success');
            // 2b. If a party member is wearing it, rebuild their stats right away
            this._refreshHolderStats(item);

            // 3. Re-run your upgrade check. Automatically generates the NEW nextStats for the preview!
            this.checkUpgradeability();
            
            // 4. Force a UI refresh and play a sound
            this.updateHitboxes(this.currentHitboxes);
            
            this.playConfirmSound();
            this.playSfx(UI_SFX.success, 0.8);
        } else {
            this.playErrorSound();
        }
    }

    // --- UI INTERACTION CALLBACKS ---
    // The mouse and the keyboard both arrive here, so every branch makes its own sound.
    onClick(hitboxId) {
        if (!hitboxId) return;

        const normalizedId = hitboxId.toUpperCase();

        if (normalizedId === 'BTN_CLOSE') {
            this._close();
            return;
        }

        if (normalizedId === 'BTN_CRAFT') {
            if (this.canCraftSelected) this.startCrafting();
            else {
                const r = this.selectedRecipe;
                const short = r ? shortfall(r.currencyCost, r.materials, id => InventorySystem.countItem(id)) : '';
                this._refuse(short ? `Not enough to craft: ${short}.` : 'Choose a recipe first.');
            }
            return;
        }

        // the table's choices in the middle panel: which Insight to spend, which of its enchantments to make
        if (normalizedId.startsWith('ENCH_INS_')) {
            this.chooseEnchantInsight(hitboxId.substring(9));
            this.playConfirmSound();
            return;
        }
        if (normalizedId.startsWith('ENCH_OPT_')) {
            this.chooseEnchantment(hitboxId.substring(9));
            this.playConfirmSound();
            return;
        }

        // the temper of the weapon about to be made
        if (normalizedId.startsWith('TEMPER_OPT_')) {
            const id = hitboxId.substring(11);
            if (this.temperChoice && this.temperChoice.offer.some(t => t.id === id)) { this.temperChoice.id = id; this.playConfirmSound(); }
            return;
        }

        if (normalizedId === 'BTN_ENCHANT') {
            this.executeEnchant();
            return;
        }

        if (normalizedId === 'BTN_TEMPER') {
            this.executeTemper();
            return;
        }

        if (normalizedId === 'BTN_UPGRADE') {
            if (this.canUpgradeSelected) this.executeUpgrade();
            else {
                const item = this.selectedUpgradeItem, cost = (item && item.nextUpgradeCost) || {};
                const short = item ? shortfall(cost.currency, cost.materials, id => ItemUpgradeSystem.countAvailable(id, item)) : '';
                this._refuse(!item ? 'Choose something to upgrade first.' : short ? `Not enough to upgrade: ${short}.` : 'This cannot be upgraded any further.');
            }
            return;
        }

        // --- The recipe list's tabs and the bag's ---
        if (normalizedId.startsWith('CAT_')) {
            this.setRecipeTab(normalizedId.slice(4).toLowerCase());
            this.playConfirmSound();
            return;
        }
        if (normalizedId.startsWith('BAG_')) {
            this.setBagTab(normalizedId.slice(4).toLowerCase());
            this.playConfirmSound();
            return;
        }

        // --- Handle Tab Selection ---
        if (normalizedId.startsWith('TAB_')) {
            const tabName = normalizedId.replace('TAB_', '').toLowerCase();
            if (['description', 'stats', 'skills'].includes(tabName)) {
                this.activeTab = tabName;
                this.detailsScrollOffset = 0;
                this.playConfirmSound();
            }
            return;
        }

        // --- Handle Recipe Selection ---
        if (normalizedId.startsWith('RECIPE_')) {
            const recipeId = hitboxId.substring(7);
            const recipe = this.availableRecipes.find(r => r.id === recipeId || r.id.toLowerCase() === recipeId.toLowerCase());
            
            if (recipe) {
                this.selectRecipe(recipe);
                this.playConfirmSound();
            }
            return;
        }

        // --- Handle Inventory Item Selection ---
        if (normalizedId.startsWith('PARTY_ITEM_')) {
            const index = parseInt(normalizedId.replace('PARTY_ITEM_', ''), 10);
            const inventoryList = this._bagItems();
            const selected = inventoryList[index];
            
            // at the Enchanter's Table an Insight in the bag is the one to spend, and the chosen weapon stays chosen
            if (selected && this.isEnchanting && !selected._ref && elementOfInsight(selected.id || selected.defId)) {
                this.chooseEnchantInsight(selected.id || selected.defId);
                this.playConfirmSound();
                return;
            }

            if (selected) {
                // Gear entries (carried OR equipped) carry a direct reference to the live item.
                // Stacked materials have no reference, so the formatted object is used as-is.
                const realItem = selected._ref
                    ? selected._ref
                    : (selected.instanceId
                        ? gameState.party.inventory.find(i => i.instanceId === selected.instanceId)
                        : selected);

                if (realItem) {
                    this.selectUpgradeItem(realItem);
                    this.playConfirmSound();
                }
            }
            return;
        }
    }

    onRightClick(hitboxId) {
        this._close();
    }
    

    // --- EQUIPPED GEAR HELPERS ---
    /**
     * Returns the equipment map of a party member (slot -> item).
     * Entities keep it either on member.state.equipment or member.equipment.
     */
    _getEquipmentMap(member) {
        return member?.state?.equipment || member?.equipment || null;
    }

    /**
     * Lists every item currently worn by a party member, with who holds it.
     * @returns {{item: object, member: object, memberIndex: number, slot: string}[]}
     */
    _getEquippedEntries() {
        const entries = [];
        const members = gameState.party?.members || [];

        members.forEach((member, memberIndex) => {
            const equipment = this._getEquipmentMap(member);
            if (!equipment) return;

            Object.entries(equipment).forEach(([slot, item]) => {
                if (item) entries.push({ item, member, memberIndex, slot });
            });
        });

        return entries;
    }

    /**
     * Finds which party member (if any) is wearing the given item instance.
     * @returns {{member: object, name: string, index: number, slot: string}|null}
     */
    _findHolder(item) {
        if (!item) return null;

        const entry = this._getEquippedEntries().find(e =>
            e.item === item || (item.instanceId && e.item.instanceId === item.instanceId)
        );
        if (!entry) return null;

        return {
            member: entry.member,
            name: entry.member.name || entry.member.id || `Member ${entry.memberIndex + 1}`,
            index: entry.memberIndex,
            slot: entry.slot
        };
    }

    /**
     * After upgrading worn gear, the holder's derived stats must be rebuilt so combat
     * and the character sheet pick up the new level immediately.
     */
    _refreshHolderStats(item) {
        const holder = this._findHolder(item);
        if (!holder) return;

        const member = holder.member;
        const refreshFns = ['recalculateStats', 'recalcStats', 'refreshStats', 'updateStats', 'calculateStats'];
        for (const fnName of refreshFns) {
            if (typeof member[fnName] === 'function') {
                member[fnName]();
                return;
            }
        }
    }

    // --- STATE FORMATTING ---
    _isGear(item) {
        const def = ItemDefinitions[item.defId || item.id] || {};
        const isEquipment = ['weapon', 'armor', 'shield'].includes((def.type || '').toLowerCase());
        return !!(item.isUpgradeable || isEquipment);
    }

    /**
     * Builds the flat UI object for a unique piece of gear.
     * `_ref` keeps a pointer to the live item so upgrades hit the real instance
     * (carried in the bag or worn by a member).
     */
    _formatGear(item, holder = null) {
        const itemId = item.defId || item.id;
        const def = ItemDefinitions[itemId] || {};

        return {
            ...item,
            defId: itemId,
            name: enchantedName(item) || item.name || def.name || itemId,   // "Searing Shortsword"
            type: item.type || def.type || 'item',
            slot: item.slot || def.slot || '',
            icon: item.icon || def.icon,
            // Explicitly evaluate the getters so the UI renderer can see them
            attack: item.attack,
            defense: item.defense,
            resistance: item.resistance,
            attributes: item.attributes,
            value: item.value,
            _ref: item,
            // Holder info (null/undefined when the item is just sitting in the bag)
            equippedBy: holder ? (holder.member.name || holder.member.id || `Member ${holder.memberIndex + 1}`) : null,
            equippedByIndex: holder ? holder.memberIndex : null,
            equippedSlot: holder ? holder.slot : null
        };
    }

    _getFormattedInventory() {
        const carriedGear = [];
        const stackables = new Map();

        // what this station can work: the Enchanter's Table enchants weapons (and spends Insights); every other station upgrades the gear of its trade
        // (items/workstations.js), with every material shown for reference
        const workable = (item) => this.isEnchanting ? canEnchant(item) : this.isTempering ? canReroll(item) : canUpgradeAt(item, this.stationId);

        gameState.party.inventory.forEach(item => {
            if (!item) return;

            if (this._isGear(item)) {
                if (workable(item)) carriedGear.push(this._formatGear(item));
            } else {
                const itemId = item.defId || item.id;
                const currentQty = stackables.get(itemId) || 0;
                stackables.set(itemId, currentQty + (item.qty || 1));
            }
        });

        // Gear currently worn by party members, so it can be upgraded without unequipping
        const equippedGear = this._getEquippedEntries()
            .filter(entry => typeof entry.item === 'object' && this._isGear(entry.item) && workable(entry.item))
            .map(entry => this._formatGear(entry.item, entry));

        const aggregated = Array.from(stackables, ([defId, qty]) => ({ defId, qty }))
            .filter(({ defId }) => !this.isTempering && (!this.isEnchanting || elementOfInsight(defId)))
            .map(({ defId, qty }) => {
            const def = ItemDefinitions[defId] || {};
            return {
                defId: defId,
                id: defId,
                qty: qty,
                name: def.name || defId,
                type: def.type || 'item',
                slot: def.slot || '',
                icon: def.icon || null,
                iconSheet: def.iconSheet || null,   // an Insight's art is on the weapons sheet
                description: def.description || '',
                cost: def.cost || def.value || 0
            };
        });

        return [...carriedGear, ...equippedGear, ...aggregated];
    }

    getState() {
        const inventory = this._getFormattedInventory();
        return {
            // Metadata exposed for the Renderer to use
            stationId: this.stationId,
            stationTitle: this.stationTitle,
            notice: noticeView(this.notice),
            
            // Recipe & Upgrade States
            availableRecipes: this.availableRecipes,
            selectedRecipe: this.selectedRecipe,
            canCraftSelected: this.canCraftSelected,
            temperChoice: this.temperChoice,
            asksTemper: !!(this.selectedRecipe && canTemper(this.selectedRecipe.outputItemId)),
            
            selectedUpgradeItem: this.selectedUpgradeItem,
            // Who is wearing the selected item (null if it's in the bag) - looked up live
            selectedUpgradeHolder: this._findHolder(this.selectedUpgradeItem),
            canUpgradeSelected: this.canUpgradeSelected,
            activeTab: this.activeTab,

            // Enchanting (the Enchanter's Table)
            isEnchanting: this.isEnchanting,
            selectedEnchantInsight: this.selectedEnchantInsight,
            selectedEnchantId: this.selectedEnchantId,
            canEnchantSelected: this.canEnchantSelected,
            enchantInfo: this._enchantInfo(),
            isTempering: this.isTempering,
            temperInfo: this._temperInfo(),
            
            // Layout & Scrolling Support
            layout: this.layout,
            recipeScrollOffset: this.recipeScrollOffset,
            partyScrollOffset: this.partyScrollOffset,
            detailsScrollOffset: this.detailsScrollOffset,
            onLayoutUpdate: (hitboxes) => this.updateHitboxes(hitboxes),
            
            // Tabs: the recipe list's (only the kinds this station makes) and the bag's
            recipeTabs: this.recipeTabs().map(([id, label, icon]) => ({ id, label, icon, count: id === 'all'
                ? this.availableRecipes.filter(r => ItemDefinitions[r.outputItemId]).length
                : this.availableRecipes.filter(r => ItemDefinitions[r.outputItemId] && recipeCategory(r) === id).length })),
            recipeTab: this.recipeTab,
            visibleRecipes: this.visibleRecipes(),
            recipeStatus: this._recipeStatus(),
            bagTabs: this.bagTabs().map(([id, label, icon]) => ({ id, label, icon, count: id === 'all' ? inventory.length : inventory.filter(e => this._bagCategory(e) === id).length })),
            bagTab: this.bagTab,
            bagItems: this._bagItems(inventory),
            stationBlurb: STATION_BLURBS[this.stationId] || '',

            // Interaction & Data
            hoveredHitboxId: this.getFocusId(), // the hovered element in mouse mode, the keyboard cursor in keyboard mode
            mouse: this.mouse,
            partyCurrency: gameState.party.currency,
            partyInventory: inventory
        };
    }
}