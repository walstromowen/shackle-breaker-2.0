import { UITheme } from './UITheme.js';
import { STATS, drawDamageTable, drawStatIcon, statName, typeName } from './statDisplay.js';
import { TRAIT_DEFINITIONS } from '../../../shared/abilities/traitDefinitions.js';
import { Formatting } from '../../../shared/core/formatting.js';
import { ItemDefinitions } from '../../../shared/items/itemDefinitions.js';
import { fieldAbilityOf, useOf, userOf, costOf } from '../../../shared/abilities/abilityUses.js';
import { AbilityDefinitions } from '../../../shared/abilities/abilityDefinitions.js';
import { requirementsOf, UNMET_REQUIREMENT_DAMAGE_SCALE } from '../../../shared/items/weaponRequirements.js';
import { StatCalculator } from '../../../shared/characters/statCalculator.js';
import { rankOf, maxRank } from '../../../shared/abilities/insights.js';
import { enchantmentOf, enchantedName, describeEnchantment } from '../../../shared/items/enchantments.js';
import { traitOf } from '../../../shared/items/weaponTraits.js';
import { rarityAt, rarityLabel } from '../../../shared/items/rarity.js';

export class TooltipSystem {
  constructor(ui, loader = null) {
    this.ui = ui;
    this.loader = loader;

    this.WIDTH = 528;
    this.PADDING = 29;
    this.ICON_SRC_SIZE = 64; // Icon sprite sheet cell size (upgraded from 32)
    this.ROW_H = 30;         // one row of the item card's tables
    this.SKILL_ICON = 64;    // a skill's picture, at its own size, in a frame
    this.SKILL_FRAME = 72;
    this.SKILL_GAP = 8;
  }

  render(state, hitboxes) {
    if (state && state.loader) {
      this.loader = state.loader;
    }

    let hovered = null;

    // 1. PRIORITIZE KEYBOARD STATE: Grab the actively focused hitbox ID from the controller
    if (state && state.hoveredHitboxId) {
      hovered = hitboxes.find(b => b.id === state.hoveredHitboxId);
    }

    // 2. FALLBACK TO MOUSE: If no active ID, check physical mouse collision
    if (!hovered && state.mouse) {
      const mx = state.mouse.x;
      const my = state.mouse.y;
      for (let i = hitboxes.length - 1; i >= 0; i--) {
        const b = hitboxes[i];
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
          hovered = b;
          break;
        }
      }
    }

    if (!hovered) return;

    let content = null;

    if (hovered.type === 'trait') {
      content = this._getTraitContent(hovered.id);
    } else if (hovered.type === 'inventory') {
      const item = state.filteredInventory[hovered.index];
      if (item) content = this._getItemContent(item, undefined, state.member);
    } else if (hovered.type === 'hotbar') {
      const field = fieldAbilityOf(hovered.defId);
      if (field) content = this._getFieldAbilityContent(field, state.member);
      else if (hovered.defId) content = this._getItemContent({ defId: hovered.defId }, undefined, state.member);
    } else if (hovered.type === 'slot') {
      const equip = (state.member.state && state.member.state.equipment) ? state.member.state.equipment : state.member.equipment;
      const item = equip ? equip[hovered.slotId] : null;
      content = this._getItemContent(item, hovered.slotId, state.member);
    }

    if (content) {
      // Anchor to the top-right corner of the actual slot
      const anchorX = hovered.x + hovered.w;
      const anchorY = hovered.y;
      this._drawTooltip(content, anchorX, anchorY, hovered);
    }
  }

  /* An ability on the hotbar (shared/abilities/abilityUses.js): what it does on the map, who does it, and what it costs them */
  _getFieldAbilityContent(ab, member) {
    const use = useOf(ab), who = userOf(ab), cost = costOf(ab, who || member);
    const lines = [{ text: ab.description, font: UITheme.fonts.cardItalic, color: UITheme.colors.textMuted }, { type: 'spacer' }];
    lines.push({ text: use.field, color: UITheme.colors.textMain });
    lines.push(who ? { text: `Used by ${who.name}`, color: UITheme.colors.textMain } : { text: 'Nobody in the party knows it now', color: UITheme.colors.failure });
    if (cost.stamina) lines.push({ text: `Stamina: ${cost.stamina}`, color: UITheme.colors.stm });
    if (cost.insight) lines.push({ text: `Insight: ${cost.insight}`, color: UITheme.colors.ins });
    lines.push({ text: `Cooldown: ${use.cooldown} seconds`, color: UITheme.colors.textMain });
    return { title: ab.name, type: 'Ability', color: UITheme.colors.borderHighlight, roomy: true, lines };
  }

  _chunkArray(arr, size) {
    const result = [];
    for (let i = 0; i < arr.length; i += size) {
      result.push(arr.slice(i, i + size));
    }
    return result;
  }

  // Helper: Formats numbers, adding + signs if requested, and converts decimals to percentages.
  _formatValue(val, forceSign = false) {
    if (typeof val !== 'number') return val;

    let isDecimal = val % 1 !== 0;
    let displayVal = isDecimal ? +(val * 100).toFixed(1) : val;

    let str = '';
    if (forceSign && displayVal > 0) str += '+';
    str += displayVal;
    if (isDecimal) str += '%';

    return str;
  }

  /* A combat bonus the way the character sheet shows the stat: speed as a number, accuracy / evasion / corruption as points of their
     percent (+15 accuracy is +15%, 100% being normal), crit chance as a share (+0.10 is +10%), crit damage as the multiplier's step (+0.5). */
  _formatCombat(key, val) {
    const sign = val > 0 ? '+' : '';
    if (key === 'accuracy' || key === 'evasion' || key === 'corruption') return `${sign}${+val.toFixed(1)}%`;
    if (key === 'critChance') return `${sign}${+(val * 100).toFixed(1)}%`;
    if (key === 'critMultiplier') return `${sign}${Math.round(val * 100)}%`;
    return `${sign}${+val.toFixed(1)}`;
  }

  /* A stat of the card by its shared name and picture (ui/statDisplay.js): 'speed', 'strength', or a damage type with what it does ('attack', 'fire') */
  _statLabel(key, category = null) {
    if (category === 'attack' || category === 'defense' || category === 'resistance') return `${typeName(key)} ${{ attack: 'attack', defense: 'defense', resistance: 'resist' }[category]}`;
    return STATS[key] ? statName(key) : this._titleCase(String(key).replace(/([a-z])([A-Z])/g, '$1 $2'));
  }

  // Helper: Gets color based on stat key/name
  _getStatColor(rawKey) {
    if (!rawKey) return UITheme.colors.textMain;
    const k = rawKey.toLowerCase();

    // Exact matches
    if (UITheme.colors[k]) return UITheme.colors[k];
    if (UITheme.colors.types && UITheme.colors.types[k]) return UITheme.colors.types[k];

    // Fuzzy matches for common attributes and resources
    if (k.includes('hp') || k.includes('health')) return UITheme.colors.hp || "#8c1c1c";
    if (k.includes('stm') || k.includes('stamina')) return UITheme.colors.stm || "#4a5d4e";
    if (k.includes('ins') || k.includes('insight')) return UITheme.colors.ins || "#4a5b70";
    if (k.includes('atk') || k.includes('attack') || k.includes('damage')) return UITheme.colors.attack || "#9e1a1a";
    if (k.includes('def') || k.includes('block')) return UITheme.colors.defense || "#4a5b70";
    if (k.includes('res')) return UITheme.colors.resistance || "#8a8578";

    return UITheme.colors.textMain;
  }

  _getTraitContent(traitId) {
    const def = TRAIT_DEFINITIONS[traitId] || { name: traitId, description: "Unknown trait." };
    const lines = [];

    // Pairs the stat blocks into a 2-column grid; returns the number of rows pushed
    const pushStatGrid = (items) => {
      this._chunkArray(items, 2).forEach(chunk => lines.push({ type: 'row', items: chunk }));
    };

    // Description first so the card reads "what it is" -> "what it does"
    if (def.description) {
      lines.push({ text: def.description, font: UITheme.fonts.cardItalic, color: UITheme.colors.textMuted });
    }

    const baseStats = this._collectTraitStats(def);
    if (baseStats.length > 0) {
      if (lines.length > 0) lines.push({ type: 'spacer' });
      pushStatGrid(baseStats);
    }

    if (def.conditionalStats) {
      if (lines.length > 0) lines.push({ type: 'spacer' });
      lines.push({
        text: this._formatCondition(def.conditionalStats.condition),
        font: UITheme.fonts.cardItalic,
        color: UITheme.colors.textHighlight
      });
      const condStats = this._collectTraitStats(def.conditionalStats);
      if (condStats.length > 0) pushStatGrid(condStats);
    }

    if (def.triggers) {
      for (const [triggerName, effectObj] of Object.entries(def.triggers)) {
        if (lines.length > 0) lines.push({ type: 'spacer' });
        const cleanTrigger = triggerName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        lines.push({ text: cleanTrigger, font: UITheme.fonts.cardItalic, color: UITheme.colors.textHighlight });
        const castAb = effectObj && typeof effectObj === 'object' && effectObj.ability ? (AbilityDefinitions && AbilityDefinitions[effectObj.ability]) : null;
        lines.push({ text: this._formatEffect(effectObj), color: UITheme.colors.textMain, ...(castAb ? { ability: castAb.icon || { col: 0, row: 0 } } : {}) });
      }
    }

    return {
      title: def.name,
      type: "Trait",
      color: UITheme.colors.borderHighlight,
      roomy: true,
      lines: lines
    };
  }

  // Flattens attributes + stats (combat/resources/attack/defense/resistance) into label/value pairs
  _collectTraitStats(src) {
    const statItems = [];

    if (src.attributes) {
      for (const [key, val] of Object.entries(src.attributes)) {
        if (typeof val !== 'number' || val === 0) continue;
        statItems.push({ label: this._statLabel(key), stat: key, val: this._formatValue(val, true) });
      }
    }

    if (src.stats) {
      const categories = ['combat', 'resources', 'attack', 'defense', 'resistance'];
      categories.forEach(cat => {
        if (!src.stats[cat]) return;
        for (const [key, val] of Object.entries(src.stats[cat])) {
          if (typeof val !== 'number' || val === 0) continue;
          statItems.push({ label: this._statLabel(key, cat), stat: key, val: cat === 'combat' ? this._formatCombat(key, val) : this._formatValue(val, true) });
        }
      });
    }

    return statItems;
  }

  _formatCondition(condition) {
    if (!condition) return "Conditional";
    const m = String(condition).match(/^hp_below_(\d+)_percent$/);
    if (m) return `While HP is below ${m[1]}%`;
    if (condition === 'hp_full') return "While at full HP";
    const clean = String(condition).replace(/_/g, ' ').replace(/\bpercent\b/g, '%');
    return `While ${clean}`;
  }

  _titleCase(str) {
    return String(str).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  _formatEffect(effectObj) {
    if (typeof effectObj === 'string') return effectObj;
    if (!effectObj) return '';

    // Trigger traits cast an ability - say which one and who it lands on
    if (effectObj.ability) {
      const abDef = AbilityDefinitions ? AbilityDefinitions[effectObj.ability] : null;
      const abName = (abDef && abDef.name) ? abDef.name : this._titleCase(effectObj.ability);
      const target = effectObj.target ? ` on a ${String(effectObj.target).replace(/_/g, ' ')}` : '';
      return `Casts ${abName}${target}.`;
    }

    const name = effectObj.effect ? this._titleCase(effectObj.effect) : 'Effect';
    const val = effectObj.value ? ` (${effectObj.value})` : '';
    return `${name}${val}`;
  }

  /* An item's numbers, laid out the way the character sheet lays out a character's: one TYPE / ATK / DEF / RES table with a row for each damage type the
     item touches, then short two-column blocks for what has no damage type (Attributes, Resources, Combat, Tool). Returns
     { table: { cols: ['atk', 'def', 'res'] (only those with a number), rows: [{ type, label, atk, def, res }] } | null,
       blocks: [{ title, items: [{ label, val, color }] }] }. */
  _groupStatSections(items) {
    const ORDER = ['blunt', 'slash', 'pierce', 'fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark', 'arcane'];
    const COL = { attack: 'atk', defense: 'def', resistance: 'res' };
    const plain = (i) => ({ label: i.abbr || i.label, stat: i.stat, val: i.val, color: i.color });
    const byType = new Map();
    for (const i of items) {
      const col = COL[i.group];
      if (!col || !i.typeKey) continue;
      if (!byType.has(i.typeKey)) byType.set(i.typeKey, { type: i.typeKey, label: typeName(i.typeKey), name: this._titleCase(i.typeKey) });
      const row = byType.get(i.typeKey);
      if (row[col] === undefined) row[col] = i.val;   // a shield's block shares the DEF column with its defense: the first figure stays
    }
    const rows = [...byType.values()].sort((x, y) => (ORDER.indexOf(x.type) + 1 || 99) - (ORDER.indexOf(y.type) + 1 || 99));
    const cols = ['atk', 'def', 'res'].filter(c => rows.some(r => r[c] !== undefined));
    const by = (g) => items.filter(i => i.group === g);
    const blocks = [];
    const add = (title, list) => { if (list.length) blocks.push({ title, items: list }); };
    add('Combat', items.filter(i => ((i.group === 'attack' || i.group === 'defense' || i.group === 'resistance') && !i.typeKey) || i.group === 'combat').map(plain));
    add('Attributes', by('attribute').map(plain));
    add('Resources', by('resource').map(plain));
    add('Tool', by('tool').map(plain));
    return { table: rows.length ? { cols, rows } : null, blocks };
  }

  /**
   * The weapon's attribute requirements as tooltip lines: a heading, then rows of two ("STR 12   DEX 12"). With a character (`member`) each requirement
   * they fall short of is red, and a last line says what that costs. [] for an item without requirements.
   */
  _requirementLines(item, member) {
    // an Insight (abilities/insights.js) asks nothing of its reader, but there is an end to what it can teach
    const insight = (ItemDefinitions[item.defId] || item.definition || {}).insight || null;
    if (insight) return member && rankOf(member, insight.element) >= maxRank(insight.element) ? [{ text: 'Fully learned', color: UITheme.colors.textMuted }, { type: 'spacer' }] : [];
    const reqs = requirementsOf(item);
    const keys = Object.keys(reqs);
    if (keys.length === 0) return [];

    let attrs = null;
    if (member && (member.attributes || member.state?.attributes)) {
      try { attrs = StatCalculator.calculate(member); } catch (e) { attrs = null; }
    }
    const items = keys.map(attr => {
      const met = !attrs || (attrs[attr] || 0) >= reqs[attr];
      return { label: this._statLabel(attr), stat: attr, val: reqs[attr], color: met ? UITheme.colors.textMain : UITheme.colors.failure, met };
    });

    const lines = [{ text: 'REQUIRES', font: UITheme.fonts.statHead, color: UITheme.colors.textMuted }];
    this._chunkArray(items, 2).forEach(pair => lines.push({ type: 'row', items: pair }));
    if (items.some(i => !i.met)) {
      const pct = Math.round((1 - UNMET_REQUIREMENT_DAMAGE_SCALE) * 100);
      lines.push({ text: `Requirements not met: ${pct}% less damage`, color: UITheme.colors.failure });
    }
    lines.push({ type: 'spacer' });
    return lines;
  }

  _getItemContent(item, slotName, member = null) {
    if (!item) {
      if (slotName) {
        return {
          title: "Empty Slot",
          type: slotName.toUpperCase(),
          color: UITheme.colors.textMuted,
          lines: ["No item equipped."]
        };
      }
      return null;
    }

    let def = item;
    if (item.defId) def = ItemDefinitions[item.defId];
    else if (item.definition) def = item.definition;
    if (!def) return null;

    const lines = [];

    // Who is wearing it (only set for equipped gear listed in the workshop)
    if (item.equippedBy) {
      const slotLabel = item.equippedSlot
        ? ` (${String(item.equippedSlot).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())})`
        : '';
      lines.push({ text: `Equipped by ${item.equippedBy}${slotLabel}`, font: UITheme.fonts.cardItalic, color: UITheme.colors.textHighlight });
      lines.push({ type: 'spacer' });
    }

    // 1. Title Meta Parsing
    // its rarity rises a tier with each upgrade (items/rarity.js), shown in the header's colour and on the type line
    const rarity = rarityAt(def, item.level || 1);
    let typeText = `${rarityLabel(rarity).toUpperCase()} ${(def.type || "Item").toUpperCase()}`;
    if (def.slot) typeText += ` - ${def.slot.toUpperCase()}`;

    const itemLevel = item.level || def.level || def.itemLevel;

    // 2. Data Gathering (Stats)
    const statItems = [];

    const getStatVal = (key) => {
      if (typeof item[key] === 'function') return item[key];
      if (item.stats && item.stats[key] !== undefined) return item.stats[key];
      if (item[key] !== undefined) return item[key];
      if (def.stats && def.stats[key] !== undefined) return def.stats[key];
      if (def[key] !== undefined) return def[key];
      return undefined;
    };

    // Abbreviated labels only (ATK / DEF / BLK) - never the spelled-out "ATTACK" / "DEFENSE"
    const primaryStats = [
      { key: 'damage', label: 'ATK' },
      { key: 'attack', label: 'ATK' },
      { key: 'defense', label: 'DEF' },
      { key: 'block', label: 'BLK' }
    ];

    primaryStats.forEach(stat => {
      const val = getStatVal(stat.key);
      if (val === undefined || val === null) return;
      if (typeof val === 'object' && typeof val.min === 'undefined' && Object.keys(val).length === 0) return;

      if (typeof val === 'object' && val.min === undefined) {
        // Per-type attack/defense tables are listed by the category pass below ("SLA ATK", "BLU DEF"),
        // so skip them here or every value would appear twice.
        if (stat.key === 'attack' || stat.key === 'defense') return;

        Object.keys(val).forEach(typeKey => {
          const typeAbbr = (Formatting.getAbbreviation ? Formatting.getAbbreviation(typeKey) : typeKey.substring(0, 3)).toUpperCase();
          statItems.push({
            label: `${typeAbbr} ${stat.label}`,
            val: this._formatValue(val[typeKey]),
            color: this._getStatColor(typeKey),
            group: stat.key === 'block' || stat.key === 'defense' ? 'defense' : 'attack', typeKey, abbr: typeAbbr
          });
        });
        return;
      }

      let valStr = val;
      if (typeof val === 'object' && val.min !== undefined) {
        valStr = `${this._formatValue(val.min)}-${this._formatValue(val.max)}`;
      } else {
        valStr = this._formatValue(val);
      }

      statItems.push({ label: stat.label, val: valStr, color: this._getStatColor(stat.key),
        group: stat.key === 'block' || stat.key === 'defense' ? 'defense' : 'attack', abbr: stat.label });
    });

    ['attack', 'defense', 'resistance'].forEach(category => {
      const catObj = getStatVal(category);
      if (!catObj || typeof catObj !== 'object') return;

      Object.keys(catObj).forEach(k => {
        if (k === 'min' || k === 'max' || catObj[k] === 0) return;

        const typeAbbr = (Formatting.getAbbreviation ? Formatting.getAbbreviation(k) : k.substring(0, 3)).toUpperCase();
        const catAbbr = category === 'resistance' ? 'RES' : (category === 'defense' ? 'DEF' : 'ATK');

        statItems.push({
          label: `${typeAbbr} ${catAbbr}`,
          val: this._formatValue(catObj[k]),
          color: this._getStatColor(k),
          group: category, typeKey: k, abbr: typeAbbr
        });
      });
    });

    const baseAttrs = def.attributes || (def.stats ? def.stats.attributes : {}) || {};
    const itemAttrs = item.attributes || (item.stats ? item.stats.attributes : {}) || {};
    const attributes = { ...baseAttrs, ...itemAttrs };

    const baseRes = def.resources || {};
    const itemRes = item.resources || {};
    const resources = { ...baseRes, ...itemRes };

    Object.keys(attributes).forEach(key => {
      const val = attributes[key];
      if (val === 0) return;
      const label = this._statLabel(key);
      statItems.push({ label: label, stat: key, val: this._formatValue(val, true), color: this._getStatColor(key), group: 'attribute', abbr: label });
    });

    Object.keys(resources).forEach(key => {
      const val = resources[key];
      if (val === 0) return;

      const label = this._statLabel(key);
      statItems.push({ label: label, stat: key, val: this._formatValue(val, true), color: this._getStatColor(key), group: 'resource', abbr: label });
    });

    // speed, accuracy, evasion, crit and corruption (the item's combat block)
    const combat = { ...(def.combat || {}), ...((item.stats && item.stats.combat) || {}) };
    Object.entries(combat).forEach(([key, val]) => {
      if (typeof val !== 'number' || val === 0) return;
      const label = this._statLabel(key);
      statItems.push({ label, stat: key, val: this._formatCombat(key, val), color: this._getStatColor(key), group: 'combat', abbr: label });
    });

    // ==========================================
    // Harvest Tool Extraction (harvestTool Array)
    // ==========================================
    const rawHarvestTools = item.harvestTool || def.harvestTool;
    if (rawHarvestTools && Array.isArray(rawHarvestTools) && rawHarvestTools.length > 0) {
      const formattedTools = rawHarvestTools
        .map(t => String(t).replace(/_/g, ' ').toUpperCase())
        .join(', ');

      statItems.push({
        label: 'Harvests',
        val: this._titleCase(formattedTools.toLowerCase()),
        color: UITheme.colors.textHighlight || "#ffd700",
        group: 'tool', abbr: 'Harvests'
      });
    }

    // 3. Data Gathering (Abilities)
    const abilityLines = [];
    // an Insight (abilities/insights.js) lists the spells its ranks teach, not the reading of it
    const insightSpells = def.insight ? Object.keys(def.insight.spells || {}).sort((a, b) => a - b).flatMap(r => def.insight.spells[r]) : null;
    const rawAbilities = insightSpells || item.grantedAbilities || def.grantedAbilities || item.abilities || def.abilities || (def.useAbility ? [def.useAbility] : null);

    if (rawAbilities && rawAbilities.length > 0) {
      rawAbilities.forEach(ab => {
        let name = "";
        let icon = null;
        let abColor = UITheme.colors.textMain;
        let abDef = null;

        if (typeof ab === 'object' && ab !== null) {
          name = ab.name || ab.id;
          icon = ab.icon || null;
          if (ab.id && AbilityDefinitions) abDef = AbilityDefinitions[ab.id];
        } else if (typeof ab === 'string') {
          if (AbilityDefinitions) abDef = AbilityDefinitions[ab];
          name = abDef?.name || ab;
          icon = abDef?.icon || null;
        }

        let typeFound = null;
        const sources = [abDef, ab];

        for (const src of sources) {
          if (!src) continue;

          if (src.damageType) { typeFound = src.damageType; break; }
          if (src.element) { typeFound = src.element; break; }

          if (src.effects && Array.isArray(src.effects)) {
            for (const eff of src.effects) {
              if (eff.damageType) { typeFound = eff.damageType; break; }
              if (eff.element) { typeFound = eff.element; break; }
            }
          }
          if (typeFound) break;
        }

        if (!typeFound) {
          for (const src of sources) {
            if (src && src.type) {
              typeFound = src.type;
              break;
            }
          }
        }

        if (typeFound && typeof typeFound === 'string') {
          const key = typeFound.toLowerCase();
          if (UITheme.colors.types && UITheme.colors.types[key]) {
            abColor = UITheme.colors.types[key];
          } else if (UITheme.colors.damageTypes && UITheme.colors.damageTypes[key]) {
            abColor = UITheme.colors.damageTypes[key];
          } else if (UITheme.colors[key]) {
            abColor = UITheme.colors[key];
          }
        }

        if (name) abilityLines.push({ name: name, icon: icon, color: abColor });
      });
    }

    // 4. Implement Stats (Left) / Abilities (Right) Split Grid
    if (statItems.length > 0 || abilityLines.length > 0) {
      lines.push({ type: 'sections', sections: this._groupStatSections(statItems), abilities: abilityLines });
      lines.push({ type: 'spacer' });
    }

    // 4a. The weapon's enchantment (items/enchantments.js)
    const ench = enchantmentOf(item);
    if (ench) {
      lines.push({ text: `${ench.name}: ${describeEnchantment(item)}`, color: UITheme.colors.textHighlight });
      lines.push({ type: 'spacer' });
    }

    // 4a2. The weapon's temper (items/weaponTraits.js; called a temper on screen, so it is not taken for a character's trait)
    const trait = traitOf(item);
    if (trait) {
      lines.push({ text: `Temper: ${trait.name}. ${trait.description}`, color: UITheme.colors.textHighlight });
      lines.push({ type: 'spacer' });
    }

    // 4b. Attribute requirements (weapons), at the item's own level
    lines.push(...this._requirementLines(item, member));

    // 5. Descriptions
    if (def.effectDescription) {
      lines.push({ text: def.effectDescription, color: UITheme.colors.textMain });
    }
    if (def.description) {
      lines.push({ text: `"${def.description}"`, font: UITheme.fonts.cardItalic, color: UITheme.colors.textMuted });
    }

    return {
      title: [trait?.name, (ench ? enchantedName(item) : null) || def.name || item.name].filter(Boolean).join(' '),
      type: typeText,
      color: this._getRarityColor(rarity),
      weight: def.weight,
      value: item.value !== undefined ? item.value : def.value,
      level: itemLevel,
      lines: lines
    };
  }

  _drawTooltip(content, anchorX, anchorY, hoveredHitbox) {
    const { title, type, color, weight, value, level, lines } = content;

    const headerFont = UITheme.fonts.cardTitle;
    const typeFont = UITheme.fonts.cardItalic;
    const bodyFont = UITheme.fonts.cardSmall;
    // "roomy" cards (traits) get looser leading, real gaps between sections and bottom padding
    const roomy = !!content.roomy;
    const lineHeight = roomy ? 33 : 28;
    const spacerHeight = roomy ? 16 : 8;

    this.ui.ctx.font = bodyFont;

    // 1. Calculate Height & Wrap Objects
    let contentHeight = 108 + (roomy ? 16 : 0);   // the header (title, type line, rule) and the padding under the last line
    const wrappedLines = [];

    lines.forEach(rawLine => {
      if (rawLine.type === 'row') {
        wrappedLines.push({ ...rawLine, isRow: true });
        contentHeight += lineHeight;
      } else if (rawLine.type === 'sections') {
        // the item's numbers in short labelled blocks, then its skills (see _drawSections)
        let gridHeight = 0;
        if (rawLine.sections.table) gridHeight += this._blockHeight(rawLine.sections.table.rows.length, this.ROW_H);
        for (const blk of rawLine.sections.blocks) gridHeight += this._blockHeight(Math.ceil(blk.items.length / this._blockCols(blk)), this.ROW_H);
        if (rawLine.abilities.length) gridHeight += this._skillsHeight(rawLine.abilities.length);
        wrappedLines.push({ ...rawLine });
        contentHeight += gridHeight;
      } else if (rawLine.type === 'spacer') {
        // Pushed so the gap is applied between sections (it used to only grow the card's bottom edge)
        wrappedLines.push({ isSpacer: true });
        contentHeight += spacerHeight;
      } else {
        let textStr = typeof rawLine === 'string' ? rawLine : rawLine.text;
        let f = (typeof rawLine === 'object' && rawLine.font) ? rawLine.font : bodyFont;
        let c = (typeof rawLine === 'object' && rawLine.color) ? rawLine.color : UITheme.colors.textMain;

        const iconed = typeof rawLine === 'object' && rawLine.ability;   // a line about an ability: its picture sits to the left
        const wLines = this.ui.getWrappedLines(textStr, this.WIDTH - (this.PADDING * 2) - (iconed ? this.SKILL_FRAME + 14 : 0), f);
        if (iconed) {
          const h = Math.max(wLines.length * lineHeight, this.SKILL_FRAME);
          wrappedLines.push({ skill: wLines, font: f, color: c, icon: rawLine.ability, h });
          contentHeight += h + 10;
        } else wLines.forEach((l) => {
          wrappedLines.push({ text: l, font: f, color: c });
          contentHeight += lineHeight;
        });
      }
    });

    // 2. Smart Dynamic Positioning
    const screenW = this.ui.ctx.canvas.width;
    const screenH = this.ui.ctx.canvas.height;
    const gap = 16;

    let tx = anchorX + gap;
    let ty = anchorY;

    if (tx + this.WIDTH > screenW) {
      tx = hoveredHitbox.x - this.WIDTH - gap;
    }
    if (ty + contentHeight > screenH) {
      ty = screenH - contentHeight - 24;
    }
    // a hitbox low on the screen can ask for its card over it instead (`cardAbove`: the y the card ends at): the battle's summary bar
    if (hoveredHitbox.cardAbove !== undefined) {
      tx = Math.max(24, Math.min(screenW - this.WIDTH - 24, hoveredHitbox.x + (hoveredHitbox.w - this.WIDTH) / 2));
      ty = hoveredHitbox.cardAbove - contentHeight;
    }
    if (ty < 24) ty = 24;

    // 3. Draw Gothic Panel
    this.ui.ctx.save();
    this.ui.ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
    this.ui.ctx.shadowBlur = 29;
    this.ui.ctx.shadowOffsetX = 10;
    this.ui.ctx.shadowOffsetY = 10;
    this.ui.drawPanel(tx, ty, this.WIDTH, contentHeight, "rgba(15, 15, 18, 0.98)");
    this.ui.ctx.restore();

    // 4. Draw Header Banner Background
    const inset = 10;
    this.ui.ctx.save();
    this.ui.ctx.fillStyle = color;
    this.ui.ctx.globalAlpha = 0.12;
    this.ui.ctx.fillRect(tx + inset + 2, ty + inset + 2, this.WIDTH - (inset * 2) - 4, 68);
    this.ui.ctx.restore();

    // 5. Draw Header Text
    // a long name is set smaller so it never runs into the level on its right
    let levelW = 0;
    if (level !== undefined) { this.ui.ctx.save(); this.ui.ctx.font = headerFont; levelW = this.ui.ctx.measureText(`Lv. ${level}`).width + 20; this.ui.ctx.restore(); }
    this.ui.drawText(title, tx + this.PADDING, ty + 42, this._fitFont(headerFont, title, this.WIDTH - this.PADDING * 2 - levelW), color, "left");

    if (level !== undefined) {
      this.ui.drawText(`Lv. ${level}`, tx + this.WIDTH - this.PADDING, ty + 42, headerFont, UITheme.colors.textHighlight, "right");
    }

    const rightMeta = [];
    if (weight !== undefined) rightMeta.push(`Wt: ${weight}`);
    if (value !== undefined) rightMeta.push(`Val: ${value}`);
    let metaW = 0;
    if (rightMeta.length) { this.ui.ctx.save(); this.ui.ctx.font = bodyFont; metaW = this.ui.ctx.measureText(rightMeta.join("   ")).width + 20; this.ui.ctx.restore(); }
    this.ui.drawText(type, tx + this.PADDING, ty + 70, this._fitFont(typeFont, type, this.WIDTH - this.PADDING * 2 - metaW), UITheme.colors.textMuted, "left");
    if (rightMeta.length) this.ui.drawText(rightMeta.join("   "), tx + this.WIDTH - this.PADDING, ty + 70, bodyFont, UITheme.colors.textMuted, "right");

    // Header Bottom Border Line
    this.ui.ctx.save();
    this.ui.ctx.strokeStyle = color;
    this.ui.ctx.globalAlpha = 0.6;
    this.ui.ctx.beginPath();
    this.ui.ctx.moveTo(tx + inset + 2, ty + 82);
    this.ui.ctx.lineTo(tx + this.WIDTH - inset - 2, ty + 82);
    this.ui.ctx.stroke();
    this.ui.ctx.restore();

    // 6. Draw Body Text & Grid Layout
    let curY = ty + 112;

    wrappedLines.forEach(lineObj => {
      if (lineObj.isSpacer) {
        curY += spacerHeight;
      } else if (lineObj.isRow) {
        const numCols = 2;
        const fullWidth = this.WIDTH - (this.PADDING * 2);
        // A lone item spans the whole card so its label and value can't collide in a half-width column
        const colWidth = lineObj.items.length === 1 ? fullWidth : fullWidth / numCols;

        lineObj.items.forEach((item, idx) => {
          const startX = tx + this.PADDING + (idx * colWidth);
          let endX = startX + colWidth;
          if (idx < numCols - 1 && lineObj.items.length > 1) endX -= 24;

          if (item.stat) drawStatIcon(this.ui, this.loader, item.stat, startX, curY - 8, 24);
          this.ui.drawText(item.label, startX + (item.stat ? 32 : 0), curY, this._fitFont(bodyFont, item.label, endX - startX - 32 - 44), UITheme.colors.textMuted, "left");
          this.ui.drawText(item.val.toString(), endX, curY, bodyFont, item.color || UITheme.colors.textMain, "right");
        });
        curY += lineHeight;
      } else if (lineObj.type === 'sections') {
        curY = this._drawSections(lineObj, tx, curY, bodyFont);
      } else if (lineObj.skill) {
        // the framed picture, and the words beside it, both centred on the same line
        const mid = curY - 20 + lineObj.h / 2, words = lineObj.skill;
        this._drawAbilityIcon(lineObj.icon, tx + this.PADDING, mid - this.SKILL_FRAME / 2);
        words.forEach((text, k) => this.ui.drawText(text, tx + this.PADDING + this.SKILL_FRAME + 14, mid + (k - (words.length - 1) / 2) * lineHeight, lineObj.font, lineObj.color, 'left', 'middle'));
        curY += lineObj.h + 10;
      } else if (lineObj.text) {
        this.ui.ctx.font = lineObj.font || bodyFont;
        this.ui.drawText(lineObj.text, tx + this.PADDING, curY, lineObj.font || bodyFont, lineObj.color || UITheme.colors.textMain, "left");
        curY += lineHeight;
      }
    });
  }

  /* An ability's picture from the ability sheet (the same cells the ability cards use), at its own 64 px in the middle of a thin frame whose corner is at x, y. An ability with no icon of its own gets the sheet's first cell, as on the cards. */
  _drawAbilityIcon(icon, x, y) {
    const sheet = this.loader && (this.loader.get('abilities') || this.loader.get('items'));
    if (!sheet) return;
    const ic = (icon && typeof icon === 'object' && icon.col !== undefined) ? icon : { col: 0, row: 0 };
    const ctx = this.ui.ctx, src = this.ICON_SRC_SIZE, size = this.SKILL_FRAME, at = (size - this.SKILL_ICON) / 2;
    x = Math.round(x); y = Math.round(y);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, y, size, size);
    ctx.drawImage(sheet, ic.col * src, ic.row * src, src, src, x + at, y + at, this.SKILL_ICON, this.SKILL_ICON);
    ctx.strokeStyle = 'rgba(194, 161, 79, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    ctx.restore();
  }

  // Height of one block of the item card: its heading and rule, `rows` rows, and the gap under it
  /* A block's stats go two to a row, or one to a row when a label and its value would not fit side by side in half the card */
  _blockCols(blk) {
    const ctx = this.ui.ctx, half = (this.WIDTH - this.PADDING * 2) / 2 - 28;
    ctx.save();
    ctx.font = UITheme.fonts.cardMono;
    const tight = blk.items.some(it => (it.stat ? 32 : 0) + ctx.measureText(String(it.label)).width + ctx.measureText(String(it.val)).width + 14 > half);
    ctx.restore();
    return tight ? 1 : 2;
  }

  /* The font for a header line: the given one, made smaller (to 65% at the least) until `text` fits in `room` px */
  _fitFont(font, text, room) {
    const ctx = this.ui.ctx;
    const m = /(\d+(?:\.\d+)?)px/.exec(font);
    if (!m) return font;
    ctx.save();
    ctx.font = font;
    const tw = ctx.measureText(String(text)).width;
    ctx.restore();
    if (tw <= room) return font;
    const px = Math.max(parseFloat(m[1]) * 0.65, Math.floor(parseFloat(m[1]) * room / tw));
    return font.replace(m[0], `${px}px`);
  }

  _blockHeight(rows, rowH) {
    return 38 + (rows - 1) * rowH + 36;
  }

  // The same for the skills: two to a row, each with its framed picture
  _skillsHeight(count) {
    return 26 + Math.ceil(count / 2) * (this.SKILL_FRAME + this.SKILL_GAP) + 18;
  }

  /* The item's numbers and skills, laid out like the character sheet's stat table. A block is a muted capitalised heading over a faint rule, then its rows:
       TYPE            ATK     DEF     RES          ATTRIBUTES
       Slash            3       -       -           Strength       +2      Vigor  +1
       Fire             -       2      5%
     Only the columns an item uses are shown, in the same places the sheet puts them. Skills follow, two to a row, each with its icon. */
  _drawSections(lineObj, tx, y, font) {
    const ctx = this.ui.ctx;
    const left = tx + this.PADDING;
    const inner = this.WIDTH - this.PADDING * 2;
    const ROW_H = this.ROW_H;
    const header = (cy, title) => {
      this.ui.drawText(title.toUpperCase(), left, cy + 4, UITheme.fonts.statHead, UITheme.colors.textMuted, 'left', 'alphabetic', undefined, 1.5);
      this.ui.drawRule(left, cy + 14, inner, UITheme.colors.borderHighlight, 'left');
    };
    const rowY = (cy, i, rowH = ROW_H) => cy + 38 + i * rowH;
    let cy = y;
    const sec = lineObj.sections;
    if (sec.table) {
      drawDamageTable(this.ui, this.loader, sec.table.rows, left, cy + 2, inner, { rowH: ROW_H, only: sec.table.cols });
      cy += this._blockHeight(sec.table.rows.length, ROW_H);
    }
    const colW = inner / 2;
    for (const blk of sec.blocks) {
      header(cy, blk.title);
      const cols = this._blockCols(blk), w = inner / cols;
      blk.items.forEach((it, i) => {
        const x = left + (i % cols) * w, by = rowY(cy, Math.floor(i / cols));
        const end = x + w - (cols > 1 ? 24 : 0), at = it.stat ? 32 : 0;
        if (it.stat) drawStatIcon(this.ui, this.loader, it.stat, x, by - 8, 24);
        this.ui.drawText(it.label, x + at, by, UITheme.fonts.cardSmall, UITheme.colors.textMuted, 'left');
        this.ui.drawText(String(it.val), end, by, UITheme.fonts.cardTitle.replace('29px', '24px'), UITheme.colors.textMain, 'right');
      });
      cy += this._blockHeight(Math.ceil(blk.items.length / cols), ROW_H);
    }
    if (lineObj.abilities.length) {
      header(cy, 'Skills');
      const S = this.SKILL_FRAME, room = colW - S - 12 - 6, LINE = 25;
      lineObj.abilities.forEach((ab, i) => {
        const x = left + (i % 2) * colW, top = cy + 26 + Math.floor(i / 2) * (S + this.SKILL_GAP);
        this._drawAbilityIcon(ab.icon, x, top);
        const words = this.ui.getWrappedLines(ab.name, room, font).slice(0, 2);   // beside the picture, over two lines when it is long
        words.forEach((text, k) => this.ui.drawText(text, x + S + 12, top + S / 2 + (k - (words.length - 1) / 2) * LINE, font, ab.color, 'left', 'middle', room));
      });
      cy += this._skillsHeight(lineObj.abilities.length);
    }
    return cy;
  }

  _getRarityColor(rarity) {
    switch ((rarity || "").toLowerCase()) {
      case 'common':    return "#ffffff";
      case 'uncommon':  return "#1eff00";
      case 'rare':      return "#0070dd";
      case 'epic':      return "#a335ee";
      case 'legendary': return "#ff8000";
      default:          return UITheme.colors.textMuted;
    }
  }
}