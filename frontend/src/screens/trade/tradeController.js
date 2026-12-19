/**
 * frontend/src/screens/trade/tradeController.js
 *
 * Trading with another player (engine/multiplayerSocial.js holds the trade and talks to the other player). Three panels, each in the
 * shared bag look (ui/bagPanel.js), like the shop's and the crafting screens':
 *   Your Bag       click an item to put it on the table (one at a time from a stack, a whole weapon or piece of armour); tabs; scrolls
 *   You Offer      click an item to take one back; coin is added and taken back with the buttons under it
 *   They Offer     what the other player has put on the table
 * Accept says yes to the table as it stands. Any change by either player takes both yeses back, so nobody can be surprised. When both
 * have accepted the same table, the items and coin change hands on both sides and the trade closes. Cancel (or Esc) calls it off.
 */
import { BaseController } from '../../engine/baseController.js';
import { events } from '../../../../shared/core/eventBus.js';
import { gameState } from '../../../../shared/core/gameState.js';
import { multiplayerSocial } from '../../engine/multiplayerSocial.js';
import { UITheme } from '../../ui/UITheme.js';
import { BAG_TABS, filterBag, bagTabs, bagLayout, stepTab } from '../../ui/bagPanel.js';

/** The three panels (the header above them is the shop's and the crafting screens'). The bag stops above the standard Back corner, where
 *  Cancel is; the offers leave room under them for the coin buttons and who has said yes. */
const BACK = UITheme.backButtonBox();
export const TRADE_LAYOUT = {
    bag: { x: 32, y: 132, w: 600, h: BACK.y - 16 - 132 },
    mine: { x: 656, y: 132, w: 604, h: 640 },
    theirs: { x: 1284, y: 132, w: 604, h: 640 },
    belowY: 132 + 640 + 16,   // the coin buttons, then who has said yes
};
const GOLD_STEPS = [-10, -1, 1, 10];

export class TradeController extends BaseController {
    constructor(input) {
        super(input);
        this.bagTab = 'all';     // the bag's open tab (ui/bagPanel.js BAG_TABS)
        this.bagScroll = 0;
        this.bagMaxScroll = 0;   // from the last frame (the renderer's)
        this.kbFocus = null;
        this.extraBindings = { KeyQ: 'PREV_TAB', KeyE: 'NEXT_TAB' };   // Q / E: the bag's tab to the left / right
        this.updateHitboxes([]);
    }

    init() {
        this.bagTab = 'all';
        this.bagScroll = 0;
        this.kbFocus = 'btn_accept';
        this.startInKeyboardMode();
        if (!multiplayerSocial.trade) events.emit('CHANGE_SCENE', { scene: 'overworld' });
    }

    getKeyboardFocusId() { return this.kbFocus; }
    setFocusFromPointer(id) { this.kbFocus = id; }

    _order() { return this.getHitboxes().map(h => h.id); }

    handleKeyDown(code, e) {
        const intent = this.resolveIntent(code, e);
        if (!intent) return;
        if (intent === 'CANCEL') { this.onRightClick(); return; }
        if (intent === 'CONFIRM') { if (this.kbFocus) this.onClick(this.kbFocus); return; }
        if (intent === 'PREV_TAB' || intent === 'NEXT_TAB') { this.setBagTab(stepTab(BAG_TABS, this.bagTab, intent === 'PREV_TAB' ? -1 : 1)); return; }
        const next = this.findSpatialNeighbor(intent, this.kbFocus);
        if (next) { this.kbFocus = next; this.playNavSound(); }
        else if ((intent === 'DOWN' || intent === 'UP') && String(this.kbFocus).startsWith('bag_') && this._scrollBag(intent === 'DOWN' ? 1 : -1)) {
            this.playNavSound();   // the rows past the bag's edge: scroll them in
        } else {
            const order = this._order();
            if (order.length) { this.kbFocus = order[(order.indexOf(this.kbFocus) + 1 + order.length) % order.length]; this.playNavSound(); }
        }
    }

    onClick(id) {
        if (!id || !multiplayerSocial.trade) return;
        this.kbFocus = id;
        if (id.startsWith('bag_')) { if (multiplayerSocial.offerItem(id.slice(4))) this.playConfirmSound(); else this.playErrorSound(); return; }
        if (id.startsWith('mine_')) { if (multiplayerSocial.withdrawItem(id.slice(5))) this.playCancelSound(); return; }
        if (id.startsWith('gold_')) { if (multiplayerSocial.offerGold(Number(id.slice(5)))) this.playNavSound(); else this.playErrorSound(); return; }
        if (id.startsWith('BAG_')) { this.setBagTab(id.slice(4).toLowerCase()); return; }
        if (id === 'btn_accept') { multiplayerSocial.toggleAccept(); this.playConfirmSound(); return; }
        if (id === 'btn_cancel') this.onRightClick();
    }

    setBagTab(tab) {
        if (!BAG_TABS.some(t => t[0] === tab)) return;
        this.bagTab = tab;
        this.bagScroll = 0;
        this.playNavSound();
    }

    /** Scrolls the bag a row (dir 1 down, -1 up); false when it is already at that end. */
    _scrollBag(dir) {
        const row = bagLayout(0, 0, TRADE_LAYOUT.bag.w, TRADE_LAYOUT.bag.h).itemH;
        const to = Math.max(0, Math.min(this.bagMaxScroll, this.bagScroll + dir * row));
        if (to === this.bagScroll) return false;
        this.bagScroll = to;
        return true;
    }

    handleScroll(delta) {
        const mx = this.mouse ? this.mouse.x : 0;
        const B = TRADE_LAYOUT.bag;
        if (mx >= B.x && mx <= B.x + B.w && delta) this._scrollBag(Math.sign(delta));
    }

    onRightClick() {
        this.playCancelSound();
        if (multiplayerSocial.trade) multiplayerSocial.cancelTrade();   // back to the world when it closes
        else events.emit('CHANGE_SCENE', { scene: 'overworld' });
    }

    getState() {
        const t = multiplayerSocial.trade;
        const L = TRADE_LAYOUT;
        const level = (lv) => (lv !== undefined && lv !== null ? lv : null);
        const bagAll = (t ? multiplayerSocial.tradeBag() : []).map(r => ({ iid: r.iid, defId: r.defId, qty: r.qty, level: r.stackable ? null : level(r.item.level) }));
        const offer = (o) => ({ iid: o.iid, defId: o.defId, qty: o.qty, level: o.data ? level(o.data.level) : null });

        // the buttons: coin under your offer, Accept in the middle of the bottom row, Cancel in the standard Back corner
        const buttons = [];
        const add = (id, label, x, y, w, h, extra = {}) => buttons.push({ id, label, x, y, w, h, zIndex: 10, ...extra });
        const gw = (L.mine.w - 3 * 10) / 4;
        GOLD_STEPS.forEach((step, i) => add(`gold_${step}`, step > 0 ? `+${step}` : `${step}`, L.mine.x + i * (gw + 10), L.belowY, gw, 56));
        const accepted = !!(t && t.iAccept);
        const back = UITheme.backButtonBox();
        add('btn_accept', accepted ? 'Take Back Yes' : 'Accept', 960 - 210, back.y, 420, back.h, { lit: accepted });
        add('btn_cancel', 'Cancel', back.x, back.y, back.w, back.h);

        return {
            layout: L, focusId: this.getFocusId(), open: !!t,
            partnerName: t ? t.partnerName : '',
            bag: filterBag(bagAll, this.bagTab), bagTabs: bagTabs(bagAll), bagTab: this.bagTab, bagScroll: this.bagScroll,
            mine: (t ? t.mine : []).map(offer), theirs: (t ? t.theirs : []).map(offer),
            buttons,
            myGold: t ? t.myGold : 0, theirGold: t ? t.theirGold : 0, purse: gameState.party.currency || 0,
            iAccept: accepted, theyAccept: !!(t && t.theyAccept),
            // the renderer lays the grids out (the shared bag look) and hands every hitbox back
            onLayoutUpdate: (hitboxes, bagMaxScroll) => {
                this.bagMaxScroll = bagMaxScroll || 0;
                this.bagScroll = Math.min(this.bagScroll, this.bagMaxScroll);
                this.updateHitboxes(hitboxes);
            },
        };
    }
}
