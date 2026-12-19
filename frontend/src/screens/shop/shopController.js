/**
 * frontend/src/screens/shop/shopController.js
 */
import { BaseController } from '../../engine/baseController.js';
import { UI_SFX } from '../../ui/uiSfx.js';
import { events } from '../../../../shared/core/eventBus.js';
import { DragAndDropManager } from '../../ui/dragAndDropManager.js';
import { ScrollManager } from '../../ui/scrollManager.js';
import { ContextMenuManager } from '../../ui/contextMenuManager.js';
import { ShopLogic } from './shopLogic.js';
import { ItemDefinitions } from '../../../../shared/items/itemDefinitions.js';
import { QuantityPrompt } from '../../ui/quantityPrompt.js';
import { BAG_TABS, filterBag, bagTabs, stepTab } from '../../ui/bagPanel.js';

export class ShopController extends BaseController {
    constructor(input, data) {
        super(input, data);
        
        this.config = data || {};
        this.returnScene = this.config.returnScene || 'overworld';
        this.logic = new ShopLogic(this.config);
        
        this.activePanel = 'vendor';
        this.vendorIndex = 0; // Professional UX: Always give keyboard users a default starting focus
        this.partyIndex = -1;
        this.COLS = 4;            // the grids' columns (the renderer's, see updateHitboxes)
        this.vendorTab = 'all';   // each side's open tab (ui/bagPanel.js BAG_TABS): the merchant's wares and the party's bag
        this.partyTab = 'all';
        this.extraBindings = { KeyQ: 'PREV_TAB', KeyE: 'NEXT_TAB' };   // Q / E: the open side's tab to the left / right
        
        this.layout = {
            vendorBounds: null, partyBounds: null,
            vendorMaxScroll: 0, partyMaxScroll: 0,
            viewportH: 300, itemHeight: 48
        };
        
        this.vendorScrollOffset = 0;
        this.partyScrollOffset = 0;
        
        this.dragAndDropManager = new DragAndDropManager();
        this.scrollManager = new ScrollManager();
        this.contextMenuManager = new ContextMenuManager({
            owner: this, // the menu plays its sounds through this controller
            onAction: (actionId, payload) => this.executeMenuAction(actionId, payload)
        });
        
        // "How many?" slider for Sell / Buy Multiple...
        this.quantity = new QuantityPrompt({ owner: this });

        this.currentHitboxes = [];
        
        this._syncScrollZones();
        this.setupInteractionHandlers();
    }

    init(data) {
        if (super.init) super.init(data);
        if (data) {
            this.config = data;
            this.returnScene = this.config.returnScene || 'overworld';
            this.logic = new ShopLogic(this.config);
            
            this.activePanel = 'vendor';
            this.vendorIndex = 0; // Reset focus to first item on re-open
            this.partyIndex = -1;
            
            this.vendorScrollOffset = 0;
            this.partyScrollOffset = 0;
            this.vendorTab = 'all';
            this.partyTab = 'all';
            
            this.dragAndDropManager.cancelDrag();
            if (this.contextMenuManager) this.contextMenuManager.close();
            this.quantity.close();
            
            this._syncScrollZones();
        }
    }

    update(dt) {
        if (super.update) super.update(dt);
        this.scrollManager.update(dt);
    }

    _syncScrollZones() {
        this.scrollManager.registerZone('vendor', {
            bounds: this.layout.vendorBounds,
            maxScroll: this.layout.vendorMaxScroll,
            viewportH: this.layout.viewportH,
            thumbIds: ['SCROLLBAR_THUMB_VENDOR'],
            onChange: (newOffset) => { this.vendorScrollOffset = newOffset; }
        });
        
        this.scrollManager.registerZone('party', {
            bounds: this.layout.partyBounds,
            maxScroll: this.layout.partyMaxScroll,
            viewportH: this.layout.viewportH,
            thumbIds: ['SCROLLBAR_THUMB_PARTY'],
            onChange: (newOffset) => { this.partyScrollOffset = newOffset; }
        });
    }

    setupInteractionHandlers() {
        this.handlers = {
            'BTN_LEAVE': () => this._handleBack()
        };
    }

    handleKeyDown(code, e) {
        // Also hands control to the keyboard (and keeps Tab away from the browser)
        const intent = this.resolveIntent(code, e);
        if (!intent) return;
        
        if (this.quantity.isOpen) {
            this.quantity.handleIntent(intent);
            return;
        }
        
        if (this.contextMenuManager.menu) {
            this.contextMenuManager.handleNavigation(intent);
            return;
        }
        
        if (intent === 'CANCEL') return this._handleBack();
        if (intent === 'PREV_TAB' || intent === 'NEXT_TAB') {
            const side = this.activePanel === 'party' ? 'party' : 'vendor';
            const cur = side === 'party' ? this.partyTab : this.vendorTab;
            this.setTab(side, stepTab(BAG_TABS, cur, intent === 'PREV_TAB' ? -1 : 1));
            return;
        }
        
        this.handleGridNavigation(intent);
    }

    /** The merchant's wares / the party's bag as their open tabs show them (VENDOR_ITEM_n / PARTY_ITEM_n is the n-th of these). */
    _vendorList() { return filterBag(this.logic.vendorWares, this.vendorTab); }
    _partyList() { return filterBag(this.logic.partyInventory, this.partyTab); }

    /** Opens a side's tab (side 'vendor' | 'party'). */
    setTab(side, tab) {
        if (!BAG_TABS.some(t => t[0] === tab)) return;
        if (side === 'vendor') { this.vendorTab = tab; this.vendorScrollOffset = 0; this.scrollManager.setOffset('vendor', 0, true); }
        else { this.partyTab = tab; this.partyScrollOffset = 0; this.scrollManager.setOffset('party', 0, true); }
        this.activePanel = side;
        const list = side === 'vendor' ? this._vendorList() : this._partyList();
        if (side === 'vendor') { this.vendorIndex = list.length ? 0 : -1; this.partyIndex = -1; }
        else { this.partyIndex = list.length ? 0 : -1; this.vendorIndex = -1; }
        this.playNavSound();
    }

    handleGridNavigation(intent) {
        const isVendor = this.activePanel === 'vendor';
        const list = isVendor ? this._vendorList() : this._partyList();
        let currentIndex = isVendor ? this.vendorIndex : this.partyIndex;
        
        if (this._vendorList().length === 0 && this._partyList().length === 0) return;
        
        if (list.length === 0) {
            if (intent === 'LEFT' || intent === 'RIGHT') {
                this._jumpToOppositePanel(0, intent === 'LEFT' ? this.COLS - 1 : 0);
            }
            return;
        }
        
        if (currentIndex === -1) {
            currentIndex = 0;
            this._setIndex(currentIndex);
            this.playNavSound();
            return;
        }
        
        const maxIndex = list.length - 1;
        const oldIndex = currentIndex;
        const row = Math.floor(currentIndex / this.COLS);
        const col = currentIndex % this.COLS;
        
        if (intent === 'UP') {
            currentIndex = Math.max(0, currentIndex - this.COLS);
        } else if (intent === 'DOWN') {
            currentIndex = Math.min(maxIndex, currentIndex + this.COLS);
        } else if (intent === 'LEFT') {
            if (col === 0) this._jumpToOppositePanel(row, this.COLS - 1);
            else currentIndex = currentIndex - 1;
        } else if (intent === 'RIGHT') {
            if (col === this.COLS - 1 || currentIndex === maxIndex) this._jumpToOppositePanel(row, 0);
            else currentIndex = currentIndex + 1;
        }
        
        if (currentIndex !== oldIndex) {
            this.playNavSound();
            this._setIndex(currentIndex);
            if (['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(intent)) {
                this.scrollToItem(this.activePanel, currentIndex);
            }
        }
        
        if (intent === 'CONFIRM') {
            const item = list[currentIndex];
            if (item) {
                this._openItemContextMenu(item, isVendor ? 'vendor' : 'party', currentIndex);
            }
        }
    }

    _jumpToOppositePanel(targetRow, targetCol) {
        const targetPanel = this.activePanel === 'vendor' ? 'party' : 'vendor';
        const targetList = targetPanel === 'vendor' ? this._vendorList() : this._partyList();
        
        if (targetList.length === 0) {
            const currentList = this.activePanel === 'vendor' ? this._vendorList() : this._partyList();
            const newCol = targetCol === 0 ? 0 : this.COLS - 1;
            let newIndex = (targetRow * this.COLS) + newCol;
            newIndex = Math.min(newIndex, currentList.length - 1);
            const currentIndex = this.activePanel === 'vendor' ? this.vendorIndex : this.partyIndex;
            
            if (newIndex !== currentIndex) {
                this.playNavSound();
                this._setIndex(newIndex);
                this.scrollToItem(this.activePanel, newIndex);
            }
            return;
        }
        
        let newIndex = (targetRow * this.COLS) + targetCol;
        if (newIndex >= targetList.length) newIndex = targetList.length - 1;
        
        this.playNavSound();
        this.activePanel = targetPanel;
        this._setIndex(newIndex);
        this.scrollToItem(this.activePanel, newIndex);
    }

    // The keyboard cursor, as a hitbox id (null when it is on neither list)
    getKeyboardFocusId() {
        if (this.activePanel === 'vendor' && this.vendorIndex !== -1) return `VENDOR_ITEM_${this.vendorIndex}`;
        if (this.activePanel === 'party' && this.partyIndex !== -1) return `PARTY_ITEM_${this.partyIndex}`;
        return null;
    }

    _setIndex(index) {
        if (this.activePanel === 'vendor') {
            this.vendorIndex = index;
            this.partyIndex = -1;
        } else {
            this.partyIndex = index;
            this.vendorIndex = -1;
        }
    }

    _validateIndices() {
        // Clamp Vendor Index
        if (this.vendorIndex >= this._vendorList().length) {
            this.vendorIndex = Math.max(0, this._vendorList().length - 1);
            if (this._vendorList().length === 0) this.vendorIndex = -1;
        }
        
        // Clamp Party Index
        if (this.partyIndex >= this._partyList().length) {
            this.partyIndex = Math.max(0, this._partyList().length - 1);
            if (this._partyList().length === 0) this.partyIndex = -1;
        }

        // AUTO-SWITCH FOCUS: If the active panel is empty but the other is not, jump over.
        if (this.activePanel === 'vendor' && this.vendorIndex === -1 && this._partyList().length > 0) {
            this.activePanel = 'party';
            this.partyIndex = 0;
        } else if (this.activePanel === 'party' && this.partyIndex === -1 && this._vendorList().length > 0) {
            this.activePanel = 'vendor';
            this.vendorIndex = 0;
        }

        this._updateScrollMaxes();
    }

    scrollToItem(panel, index, center = false) {
        const list = panel === 'vendor' ? this._vendorList() : this._partyList();
        this.scrollManager.scrollToIndex(panel, index, {
            totalItems: list.length,
            columns: this.COLS,
            itemHeight: this.layout.itemHeight || 48
        }, center);
    }

    // ========================================================
    // CONTEXT MENU
    // ========================================================
    _openItemContextMenu(item, source, index) {
        let x = this.mouse.x;
        let y = this.mouse.y;
        
        if (x === 0 && y === 0 && this.currentHitboxes) {
            const hitboxId = source === 'vendor' ? `VENDOR_ITEM_${index}` : `PARTY_ITEM_${index}`;
            const box = this.currentHitboxes.find(h => h.id === hitboxId);
            if (box) {
                x = box.x + box.w / 2;
                y = box.y + box.h / 2;
            }
        }
        
        const def = ItemDefinitions[item.defId || item.id] || {};
        const itemName = item.name || def.name || "Item";
        const options = [];
        
        if (source === 'vendor') {
            const cost = item.cost || def.cost || def.value || 10;
            options.push({ label: `Buy ${itemName} (${cost})`, actionId: 'BUY' });
            // More than one in stock and more than one affordable: a slider for how many
            if (this._maxBuyable(item) > 1) options.push({ label: 'Buy Multiple...', actionId: 'BUY_MANY' });
        } else {
            const value = this.logic.sellValue(item);
            options.push({ label: `Sell ${itemName} (${value})`, actionId: 'SELL' });
            if ((item.qty || 1) > 1) options.push({ label: 'Sell Multiple...', actionId: 'SELL_MANY' });
        }
        options.push({ label: "Cancel", actionId: 'CANCEL' });
        
        this.contextMenuManager.open(x, y, options, { item, source, index });
        this.playConfirmSound();
    }

    executeMenuAction(actionId, payload) {
        if (actionId === 'CANCEL') {
            this.playCancelSound();
            return;
        }
        const { item, source } = payload;
        
        if (actionId === 'BUY' && source === 'vendor') {
            this._transactionSound(this.logic.buyItem(item, 1));
        } else if (actionId === 'SELL' && source === 'party') {
            this._transactionSound(this.logic.sellItem(item, 1));
        } else if (actionId === 'SELL_MANY' && source === 'party') {
            this._openSellPrompt(item);
        } else if (actionId === 'BUY_MANY' && source === 'vendor') {
            this._openBuyPrompt(item);
        }
        this._validateIndices();
    }

    /** The most of this ware the party can buy right now: what is in stock, limited by the coin in the purse. */
    _maxBuyable(item) {
        const stock = item.qty || 1;
        const cost = Math.max(1, item.cost || 1);
        return Math.max(0, Math.min(stock, Math.floor(this.logic.getPartyCurrency() / cost)));
    }

    _openSellPrompt(item) {
        const each = this.logic.sellValue(item);
        const have = item.qty || 1;
        this.quantity.open({
            title: `Sell ${item.name || 'Item'}`,
            subtitle: `You have ${have}. Each sells for ${each}.`,
            max: have,
            value: 1,
            confirmLabel: n => `Sell ${n}`,
            detail: n => `${n * each} ${n * each === 1 ? 'coin' : 'coins'}`,
            onConfirm: n => {
                this._transactionSound(this.logic.sellItem(item, n));
                this._validateIndices();
            }
        });
    }

    _openBuyPrompt(item) {
        const each = item.cost || 1;
        const most = this._maxBuyable(item);
        this.quantity.open({
            title: `Buy ${item.name || 'Item'}`,
            subtitle: `In stock: ${item.qty || 1}. Each costs ${each}.`,
            max: most,
            value: 1,
            confirmLabel: n => `Buy ${n}`,
            detail: n => `${n * each} ${n * each === 1 ? 'coin' : 'coins'}`,
            onConfirm: n => {
                this._transactionSound(this.logic.buyItem(item, n));
                this._validateIndices();
            }
        });
    }

    // A purchase / sale sounds the same whether it came from the menu or from a drag
    _transactionSound(success) {
        if (success) this.playSfx(UI_SFX.reward, 0.7);
        else this.playErrorSound();
    }

    // The mouse moved onto something: the keyboard cursor follows it (silent; UIInteractionManager adds the hover tick)
    setFocusFromPointer(hitboxId) {
        // Don't process hovers if dragging or menus are active
        if (this.dragAndDropManager.dragState.active || this.contextMenuManager.menu || this.quantity.isOpen) return;

        if (hitboxId) {
            if (hitboxId.startsWith('VENDOR_ITEM_')) {
                const idx = parseInt(hitboxId.split('_')[2], 10);
                if (!isNaN(idx) && (this.vendorIndex !== idx || this.activePanel !== 'vendor')) {
                    this.activePanel = 'vendor';
                    this.vendorIndex = idx;
                    this.partyIndex = -1;
                }
            } else if (hitboxId.startsWith('PARTY_ITEM_')) {
                const idx = parseInt(hitboxId.split('_')[2], 10);
                if (!isNaN(idx) && (this.partyIndex !== idx || this.activePanel !== 'party')) {
                    this.activePanel = 'party';
                    this.partyIndex = idx;
                    this.vendorIndex = -1;
                }
            } else {
                this.vendorIndex = -1;
                this.partyIndex = -1;
            }
        }
    }

    onHover(hitboxId) {
        super.onHover(hitboxId);

        // The mouse left everything: clear the cursor (not while the keyboard is driving, a drag is held or a menu is open)
        if (!hitboxId && this.inputMode === 'mouse'
            && !this.dragAndDropManager.dragState.active && !this.contextMenuManager.menu && !this.quantity.isOpen) {
            this.vendorIndex = -1;
            this.partyIndex = -1;
        }
    }

    onClick(hitboxId) {
        if (this.quantity.isOpen) return this.quantity.onClick(hitboxId);

        if (!hitboxId) {
            if (this.contextMenuManager.menu) {
                this.contextMenuManager.close();
                this.playCancelSound();
            } else {
                this.vendorIndex = -1;
                this.partyIndex = -1;
                return false; // clicked on nothing: nothing happened, no sound
            }
            return;
        }
        
        if (this.contextMenuManager.menu) {
            if (hitboxId.startsWith('CTX_OPT_')) {
                const optIndex = parseInt(hitboxId.split('_')[2], 10);
                this.contextMenuManager.executeAction(optIndex);
                return;
            }
            this.contextMenuManager.close();
            this.playCancelSound();
            return;
        }
        
        if (this.handlers && this.handlers[hitboxId]) {
            this.handlers[hitboxId]();
            return;
        }

        // a tab: WARES_x over the merchant's side, BAG_x over the party's
        if (hitboxId.startsWith('WARES_')) return this.setTab('vendor', hitboxId.slice(6).toLowerCase());
        if (hitboxId.startsWith('BAG_')) return this.setTab('party', hitboxId.slice(4).toLowerCase());
        
        if (hitboxId.startsWith('VENDOR_ITEM_')) {
            const idx = parseInt(hitboxId.split('_')[2], 10);
            const item = this._vendorList()[idx];
            if (item) {
                this.activePanel = 'vendor';
                this.vendorIndex = idx;
                this._openItemContextMenu(item, 'vendor', idx);
            }
        } else if (hitboxId.startsWith('PARTY_ITEM_')) {
            const idx = parseInt(hitboxId.split('_')[2], 10);
            const item = this._partyList()[idx];
            if (item) {
                this.activePanel = 'party';
                this.partyIndex = idx;
                this._openItemContextMenu(item, 'party', idx);
            }
        }
    }

    onRightClick(hitboxId) {
        if (this.quantity.isOpen) return this.quantity.onRightClick();
        if (this.contextMenuManager.menu) {
            this.contextMenuManager.close();
            this.playCancelSound();
        } else {
            this._handleBack(); // plays its own cancel sound
        }
    }

    _handleBack() {
        if (this.dragAndDropManager.dragState.active) {
            this.dragAndDropManager.cancelDrag();
            this.playCancelSound();
            return;
        }

        this.playCancelSound();
        
        // --- MODIFIED: Pass the updated wares and ID back when leaving ---
        events.emit('CHANGE_SCENE', { 
            scene: this.returnScene,
            data: {
                encounterInstanceId: this.config.encounterInstanceId,
                updatedWares: this.logic.vendorWares
            }
        });
    }

    // ========================================================
    // DRAG AND DROP
    // ========================================================
    onDragStart(hitboxId) {
        if (this.quantity.isOpen) return this.quantity.onDragStart(hitboxId);
        if (!hitboxId || this.contextMenuManager.menu) return;
        
        if (hitboxId.includes('SCROLLBAR_THUMB')) {
            this.scrollManager.handleDragStart(hitboxId, this.mouse.y);
            return;
        }
        
        if (hitboxId.startsWith('VENDOR_ITEM_')) {
            const idx = parseInt(hitboxId.split('_')[2], 10);
            const item = this._vendorList()[idx];
            if (item) {
                this.activePanel = 'vendor';
                this.vendorIndex = idx;
                this.dragAndDropManager.startDrag(
                    item, 'vendor', idx, 
                    this.mouse.x, this.mouse.y, 
                    this._handleCommerceDrop.bind(this)
                );
            }
        } else if (hitboxId.startsWith('PARTY_ITEM_')) {
            const idx = parseInt(hitboxId.split('_')[2], 10);
            const item = this._partyList()[idx];
            if (item) {
                this.activePanel = 'party';
                this.partyIndex = idx;
                this.dragAndDropManager.startDrag(
                    item, 'party', idx, 
                    this.mouse.x, this.mouse.y, 
                    this._handleCommerceDrop.bind(this)
                );
            }
        }
    }

    onDragMove(x, y) {
        if (this.quantity.isOpen) { this.quantity.onDragMove(x); return; }
        if (this.scrollManager.isDragging) {
            this.scrollManager.handleDragMove(y);
        } else if (this.dragAndDropManager.dragState.active) {
            this.dragAndDropManager.updateDrag(x, y);
        }
    }

    onDrop(sourceHitboxId, targetHitboxId) {
        if (this.quantity.isOpen) return this.quantity.onDrop();
        if (this.scrollManager.isDragging) {
            this.scrollManager.handleDragEnd();
        } else if (this.dragAndDropManager.dragState.active) {
            this.dragAndDropManager.endDrag(targetHitboxId || 'EMPTY_SPACE');
        }
    }

    _handleCommerceDrop(item, source, originSlot, targetId) {
        let dropSide = null;
        if (targetId) {
            if (targetId.includes('PARTY')) dropSide = 'party';
            else if (targetId.includes('VENDOR')) dropSide = 'vendor';
        }
        if (!dropSide) {
            const partyStartX = this.layout.partyBounds?.x || 0;
            if (partyStartX > 0) {
                dropSide = this.mouse.x >= partyStartX ? 'party' : 'vendor';
            }
        }
        
        if (source === dropSide) return;
        
        if (source === 'vendor' && dropSide === 'party') {
            this._transactionSound(this.logic.buyItem(item, 1));
        } else if (source === 'party' && dropSide === 'vendor') {
            this._transactionSound(this.logic.sellItem(item, 1));
        }
        
        this._validateIndices();
    }

    handleScroll(delta) {
        if (this.quantity.isOpen) return;
        this.scrollManager.handleScrollWheel(this.mouse.x, this.mouse.y, delta);
    }

    updateHitboxes(hitboxes) {
        super.updateHitboxes(hitboxes);
        if (this.layout.cols) this.COLS = this.layout.cols;   // as many columns as the bag panels fit
        this.currentHitboxes = hitboxes; 
        this._updateScrollMaxes();
        this._syncScrollZones();
    }

    _updateScrollMaxes() {
        const ROW_H = this.layout.itemHeight || 48;
        const VIEW_H = this.layout.viewportH || 300;
        
        const vendorRows = Math.ceil(this._vendorList().length / this.COLS);
        const partyRows = Math.ceil(this._partyList().length / this.COLS);
        
        this.layout.vendorMaxScroll = Math.max(0, (vendorRows * ROW_H) - VIEW_H);
        this.layout.partyMaxScroll = Math.max(0, (partyRows * ROW_H) - VIEW_H);
    }

    getFocusedItem() {
        if (this.dragAndDropManager.dragState.active) {
            return this.dragAndDropManager.dragState.payload;
        }
        if (this.activePanel === 'vendor' && this.vendorIndex !== -1) {
            return this._vendorList()[this.vendorIndex] || null;
        }
        if (this.activePanel === 'party' && this.partyIndex !== -1) {
            return this._partyList()[this.partyIndex] || null;
        }
        return null;
    }

    getState() {
        // The hovered element in mouse mode, the keyboard cursor in keyboard mode. If the mouse is over something that is not an
        // item (a button, empty space) the tooltip still follows the cursor, as before.
        let activeTooltipId = this.getFocusId();
        if (!activeTooltipId || (!activeTooltipId.includes('VENDOR_ITEM_') && !activeTooltipId.includes('PARTY_ITEM_'))) {
            activeTooltipId = this.getKeyboardFocusId() || activeTooltipId;
        }
        
        return {
            vendorWares: this._vendorList(),
            partyInventory: this._partyList(),
            vendorTabs: bagTabs(this.logic.vendorWares),
            partyTabs: bagTabs(this.logic.partyInventory),
            vendorTab: this.vendorTab,
            partyTab: this.partyTab,
            partyCurrency: this.logic.getPartyCurrency(),
            sellPrice: (item) => this.logic.sellValue(item),
            shopName: this.logic.getShopName(),
            activePanel: this.activePanel,
            vendorIndex: this.activePanel === 'vendor' ? this.vendorIndex : -1,
            partyIndex: this.activePanel === 'party' ? this.partyIndex : -1,
            focusedItem: this.getFocusedItem(),
            vendorScrollOffset: this.vendorScrollOffset,
            partyScrollOffset: this.partyScrollOffset,
            mouse: this.mouse,
            hoveredHitboxId: activeTooltipId,
            heldItem: this.dragAndDropManager.dragState.active ? {
                item: this.dragAndDropManager.dragState.payload,
                source: this.dragAndDropManager.dragState.sourceId,
                originSlot: this.dragAndDropManager.dragState.originSlot
            } : null,
            dropTarget: this.dragAndDropManager.dragState.active ? this.hoveredHitboxId : null,
            layout: this.layout,
            contextMenu: this.contextMenuManager.menu,
            quantity: this.quantity.isOpen ? this.quantity : null,
            onLayoutUpdate: (hitboxes) => this.updateHitboxes(hitboxes)
        };
    }
}