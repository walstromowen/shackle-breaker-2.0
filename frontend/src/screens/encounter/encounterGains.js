// screens/encounter/encounterGains.js: what an encounter's choice earned, gathered as its results are played (EncounterLogic.resolveResults) and shown on
// one screen (ui/rewardsBar.js) in the shape of a battle's summary (BattleRewardSystem).
import { gameState } from '../../../../shared/core/gameState.js';
import { ExperienceSystem } from '../../../../shared/characters/experienceSystem.js';
import { InventorySystem } from '../../../../shared/items/inventorySystem.js';
import { SCAR_TRAITS } from '../../../../shared/abilities/abilityTraits.js';
import { TRAIT_DEFINITIONS } from '../../../../shared/abilities/traitDefinitions.js';
import { StatusEffectDefinitions, HARMFUL_STATUS_IDS, statusDescription } from '../../../../shared/abilities/statusEffectDefinitions.js';
import { pushItemToast, pushTextToast } from '../../ui/toasts.js';
import { UITheme } from '../../ui/UITheme.js';
import { coins } from '../../../../shared/items/shortfall.js';

const titled = (id) => String(id).split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const traitName = (id) => TRAIT_DEFINITIONS[id]?.name || titled(id);

function memberOf(entity) {
    const level = entity.level || 1;
    return { combatant: { name: entity.name, originalEntity: entity }, xp: 0, xpBefore: entity.xp || 0, xpNow: 0, xpMax: 1, levelBefore: level, level, traits: [], extra: [], rank: null, fallen: false };
}

export class EncounterGains {
    /* Everyone's level and XP as they are now: what they have earned is measured from here (finish) */
    constructor() {
        this.currency = 0;
        this.items = [];
        this.notes = [];
        this.members = (gameState.party?.members || []).map(memberOf);
    }

    _of(entity) {
        let m = this.members.find(x => x.combatant.originalEntity === entity);
        if (!m) this.members.push(m = memberOf(entity));
        return m;
    }

    coin(n) { if (n > 0) this.currency += n; }

    /** `item`: the one now in the bag, for its card (found by its id when it is not given) */
    item(id, qty, item = null) {
        const inBag = item || (gameState.party.inventory || []).findLast(i => i.defId === id) || null;
        const same = !item && this.items.find(x => x.id === id && !x.own);
        if (same) same.qty += qty;
        else this.items.push({ id, qty, item: inBag, own: !!item });
    }

    /** Loot, which a weapon rolls its own level and enchantment for (items/dropVariants.js) */
    loot(id, qty) { for (const got of InventorySystem.addLoot(id, qty)) this.item(id, got.qty, got.name ? got.item : null); }

    trait(entity, id) { this._of(entity).traits.push({ id, bad: SCAR_TRAITS.includes(id) }); }

    lostTrait(entity, id) {
        const scar = SCAR_TRAITS.includes(id), name = id ? traitName(id) : 'every trait';
        this._of(entity).extra.push({ mark: scar ? 'good' : 'bad', text: `Lost ${name}`, about: `Lost ${id ? `the trait ${name}` : name}` });
    }

    status(entity, id) {
        const def = StatusEffectDefinitions[id] || {}, name = def.name || titled(id || 'a status effect');
        const good = !HARMFUL_STATUS_IDS.has(id), about = statusDescription(def);
        this._of(entity).extra.push({ mark: good ? 'good' : 'bad', text: name, about: `${name}${about ? `: ${about}` : ''}` });
    }

    note(text, quest = false) { this.notes.push({ text, quest }); }

    /** The summary to show, or null when there is nothing in it. Only the members something happened to are in it. */
    finish() {
        for (const m of this.members) {
            const e = m.combatant.originalEntity;
            m.level = e.level || 1;
            m.xpNow = e.xp || 0;
            m.xpMax = ExperienceSystem.getMaxXP(m.level);
            m.xp = m.xpNow - m.xpBefore;
            for (let l = m.levelBefore; l < m.level; l++) m.xp += ExperienceSystem.getMaxXP(l);
        }
        const members = this.members.filter(m => m.xp > 0 || m.level > m.levelBefore || m.traits.length || m.extra.length);
        if (!members.length && !this.items.length && !this.notes.length && !this.currency) return null;
        const xp = members.reduce((n, m) => n + m.xp, 0);
        const good = xp > 0 || this.currency > 0 || this.items.length || this.notes.length || members.some(m => m.traits.some(t => !t.bad) || m.extra.some(g => g.mark === 'good'));
        return { kind: good ? 'gained' : 'harm', xp, currency: this.currency, found: 0, given: 0, items: this.items, members, notes: this.notes };
    }

    /** Where the bar has no place (a fight or a shop opens at once): the XP, items and coin float up instead */
    toast() {
        const s = this.finish();
        if (!s) return;
        if (s.xp > 0) pushTextToast(`+${s.xp} XP`, UITheme.colors.textHighlight);
        s.items.forEach(({ id, qty }) => pushItemToast(id, qty));
        if (s.currency > 0) pushTextToast(`+${coins(s.currency)}`, UITheme.colors.textHighlight);
    }
}
