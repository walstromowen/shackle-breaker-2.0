import { AbilityDefinitions } from '../abilities/abilityDefinitions.js';
import { LOCKED_RECIPES } from './recipes.js';
// ITEM VALUES (currency): the scale is 5x the old one, so a Shortsword is 100. Every item keeps its price relative to the others.
// (artifact_of_the_dev, a test item, keeps its 9999.)
// UPGRADE COSTS (`upgradeCosts`): the materials were all cut by a quarter (rounded, at least 1) so gear can be raised more often; the coin is as it was.

// ARMOR TIERS. Tier 0 is the tattered starter gear. Tier 1 is cloth, leather and iron: the same tier, built for different characters, so a set is chosen
// by the build and not by which is "best":
//   cloth    high magic defense and resistance (all nine magic types), low physical, and Insight recovery          -> casters
//   leather  medium physical and medium magic defense and resistance, Stamina recovery, and light feet           -> quick fighters
//   iron     the highest physical defense and resistance in the game, low magic, at the cost of speed            -> front-liners
//   (whole-set resistance: cloth 3% physical / 15% magic, leather 9% physical / 8% magic, iron 15% physical / 3% magic)
const MAGIC_TYPES = ['fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark', 'arcane'];
const perMagicType = (n) => Object.fromEntries(MAGIC_TYPES.map(t => [t, n]));
const perPhysType = (n) => ({ blunt: n, slash: n, pierce: n });

/** how many of anything that stacks one stack holds */
export const MAX_STACK = 999;

export const ItemDefinitions = {
  // --- WEAPONS ---
  "wooden_club": {
    id: "wooden_club",
    name: "Wooden Club",
    slot: "oneHand",
    type: "weapon",
    description: "A thick length of hardwood, studded with iron nails at the head. It has no edge to dull and nothing to break, and it hits harder the more it is trusted.",
    value: 120,
    icon: { col: 11, row: 0 },
    attack: { blunt: 4 },                // below the two-handed warhammer (5)
    requirements: { strength: 8, vigor: 6 },
    grantedAbilities: ["strike"],
    maxLevel: 5,
    statGrowth: {
      attack: { blunt: 1 }
    },
    abilityUnlocks: {
      2: ["rally"],
      3: ["reckless_charge", "guard_break"],
      4: ["wild_swing"]
    },
    upgradeCosts: {   // (the first upgrade, to level 2, every weapon's: about a quarter fewer materials than it was, so the first one comes early)
      2: { currency: 30, materials: { "hard_wood": 2, "soft_wood": 4 } },
      3: { currency: 80, materials: { "hard_wood": 5, "stone": 6 } },
      4: { currency: 160, materials: { "iron_ingot": 2, "hard_wood": 6 } },
      5: { currency: 300, materials: { "bronze_ingot": 4, "iron_ingot": 4, "hard_wood": 8 } }
    }
  },
  "quarterstaff": {
    id: "quarterstaff",
    name: "Quarterstaff",
    slot: "twoHand",
    type: "weapon",
    description: "A straight pole of seasoned hardwood, banded with iron at both ends. A walking stick to anyone who asks, and it asks very little of whoever carries it.",
    value: 180,
    icon: { col: 16, row: 0 },
    attack: { blunt: 6 },                // two hands on plain wood: well under the warhammer (9), for anyone who can lift it
    requirements: { strength: 7 },
    grantedAbilities: ["strike", "draw_insight"],
    maxLevel: 5,
    statGrowth: {
      attack: { blunt: 3 }
    },
    abilityUnlocks: {
      2: ["guard_break"],
      3: ["bolster"]
    },
    upgradeCosts: {
      2: { currency: 30, materials: { "hard_wood": 3, "soft_wood": 4 } },
      3: { currency: 90, materials: { "hard_wood": 6, "stone": 6 } },
      4: { currency: 180, materials: { "iron_ingot": 2, "hard_wood": 8 } },
      5: { currency: 330, materials: { "bronze_ingot": 4, "iron_ingot": 4, "hard_wood": 10 } }
    }
  },
  "mace": {
    id: "mace",
    name: "Mace",
    slot: "oneHand",
    type: "weapon",
    description: "A plain iron mace with a flanged head. No edge to keep, and it finds the bone through any armor.",
    value: 375,
    icon: { col: 9, row: 0 },            // the flanged mace on the weapons sheet ((10, 0) beside it is a spiked morning star)
    attack: { blunt: 5, pierce: 1 },     // the club's weight, and the flanges bite
    requirements: { strength: 10, vigor: 6 },
    grantedAbilities: ["strike"],
    maxLevel: 5,
    statGrowth: {
      attack: { blunt: 1 }
    },
    abilityUnlocks: {
      2: ["guard_break"],
      3: ["reckless_charge"],
      4: ["wild_swing"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "iron_ingot": 2, "hard_wood": 1 } },
      3: { currency: 130, materials: { "iron_ingot": 3, "bronze_ingot": 2 } },
      4: { currency: 260, materials: { "iron_ingot": 5, "bronze_ingot": 3 } },
      5: { currency: 450, materials: { "steel_ingot": 3, "iron_ingot": 5 } }
    }
  },
  "dagger": {
    id: "dagger",
    name: "Dagger",
    slot: "oneHand",
    type: "weapon",
    description: 'A standard dagger, perfect for quick strikes.',
    value: 250,
    icon: { col: 0, row: 0 },
    attack: { pierce: 3, slash: 2 },
    requirements: { dexterity: 10, intelligence: 6 },
    grantedAbilities: ["slash", "quick_stab"],
    maxLevel: 5,
    statGrowth: {
      attack: { pierce: 1, slash: 1 }
    },
    abilityUnlocks: {
      2: ["eviscerate"],
      3: ["throw_poison_dagger", "low_sweep"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "shortsword": {
    id: "shortsword",
    name: "Shortsword",
    slot: "oneHand",
    type: "weapon",
    description: 'A standard shortsword. Standard issue shortsword of the Altus legion. "A shorter longsword is a faster longsword" - Commander Mentoras.',
    value: 275,
    icon: { col: 1, row: 0 },
    attack: { pierce: 3, slash: 3 },
    requirements: { strength: 8, dexterity: 8 },
    grantedAbilities: ["slash", "thrust"],
    maxLevel: 5,
    statGrowth: {
      attack: { pierce: 2, slash: 2 }
    },
    abilityUnlocks: {
      2: ["cleave", "low_sweep"],
      3: ["flurry", "leaping_slash"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  }, 
  "handaxe": {
    id: "handaxe",
    name: "Handaxe",
    slot: "oneHand",
    type: "weapon",
    description: 'A battered handaxe. After the fall of Altus kingdom, many common tools were repurposed as weapons much like this well worn axe. "An axe is a simple lever. The harder you pull the lever, the quicker your work becomes." - Commander Mentoras.',
    value: 250,
    icon: { col: 2, row: 0 },
    attack: { blunt: 2, slash: 2 },   // a tool first: clearly behind the shortsword (3 / 3, +2 / +2 per level)
    requirements: { strength: 10, dexterity: 6 },
    grantedAbilities: ["slash", "strike"],
    harvestTool: ["axe"],
    maxLevel: 5,
    statGrowth: {
      attack: { blunt: 1, slash: 1 }
    },
    abilityUnlocks: {
      2: ["cleave"],
      3: ["wild_swing", "leaping_slash"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "bronze_ingot": 8, "hard_wood": 11, "stone": 8 } },   // no iron: the handaxe is a tool first, like the pickaxe
      5: { currency: 500, materials: { "bronze_ingot": 11, "hard_wood": 15, "stone": 11 } }
    }
  },
  "pickaxe": {
    id: "pickaxe",
    name: "Pickaxe",
    slot: "oneHand",
    type: "weapon",
    description: 'A stout pickaxe with a stone head lashed to a wooden haft. Built to break rock, not men, though it will do in a pinch. "A pick is patient. Give it time and it will open any mountain." - Commander Mentoras.',
    value: 135,
    icon: { col: 13, row: 0 },            // PLACEHOLDER: unused cell on the weapon sheet; draw a pickaxe here
    attack: { pierce: 2, blunt: 1 },     // deliberately weak: handaxe is 3/3, dagger 3/2
    requirements: { strength: 7, vigor: 6 },
    grantedAbilities: ["strike"],
    abilityUnlocks: {
      2: ["guard_break"]
    },
    harvestTool: ["pickaxe"],            // objects that need it use interaction.tool: 'pickaxe'; carried by anyone of the party is enough
    maxLevel: 3,
    statGrowth: {
      attack: { pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 40, materials: { "hard_wood": 2, "stone": 5 } },
      3: { currency: 120, materials: { "iron_ingot": 2, "hard_wood": 4 } }
    }
  },
    "shortbow": {
    id: "shortbow",
    name: "Shortbow",
    slot: "twoHand",
    type: "weapon",
    description: 'A standard shortbow. Common bow used to hunt game and defend against threats. "Sometimes its better to end a fight from afar before it begins." - Commander Mentoras.',
    value: 250,
    icon: { col: 5, row: 0 },
    attack: { pierce: 7, slash: 4 },
    requirements: { dexterity: 10, attunement: 6 },
    grantedAbilities: ["loose_arrow", "quick_draw"],
    maxLevel: 5,
    statGrowth: {
      attack: { pierce: 4, slash: 2 }
    },
    abilityUnlocks: {
      3: ["triple_shot"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "crossbow": {
    id: "crossbow",
    name: "Crossbow",
    slot: "twoHand",
    type: "weapon",
    description: 'A standard crossbow. Standard issue crossbow of the Alterian watchmen. "A crossbow is the bow of a lazy man, and the weapon of an efficient adversary." - Commander Mentoras.',
    value: 300,
    icon: { col: 6, row: 0 },
    attack: { pierce: 8, slash: 3 },
    requirements: { dexterity: 8, intelligence: 8 },
    grantedAbilities: ["loose_arrow", "quick_draw"],
    maxLevel: 5,
    statGrowth: {
      attack: { pierce: 4, slash: 1 }
    },
    abilityUnlocks: {
      3: ["triple_shot"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "warhammer": {
    id: "warhammer",
    name: "Warhammer",
    slot: "twoHand",
    type: "weapon",
    description: 'A standard warhammer. Heavy and crushing.',
    value: 325,
    icon: { col: 3, row: 0 },
    attack: { blunt: 9 },
    requirements: { strength: 12, vigor: 10 },
    grantedAbilities: ["strike", "cleave"],
    harvestTool: ["hammer"],
    maxLevel: 5,
    statGrowth: {
      attack: { blunt: 4 }
    },
    abilityUnlocks: {
      2: ["wild_swing"],
      3: ["guard_break"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  // The greatsword of the Panzerian officers, forged in the cold: Nikolai carries one (entityDefinitions NIKOLI). A strength weapon whose steel bites
  // with frost as well as edge. (Icon: a placeholder on the weapon sheet, col 14.)
  "panzerian_greatsword": {
    id: "panzerian_greatsword",
    name: "Panzerian Greatsword",
    slot: "twoHand",
    type: "weapon",
    description: 'A long, heavy blade of northern steel, forged in the cold and quenched in snowmelt. Its edge carries the frost of the Panzerian passes.',
    value: 600,
    icon: { col: 14, row: 0 },
    attack: { slash: 7, blunt: 2, ice: 3 },
    requirements: { strength: 13, vigor: 10 },
    grantedAbilities: ["slash", "cleave"],
    maxLevel: 5,
    statGrowth: {
      attack: { slash: 3, ice: 2 }
    },
    abilityUnlocks: {
      2: ["wild_swing"],
      3: ["leaping_slash"]
    },
    upgradeCosts: {
      2: { currency: 75, materials: { "iron_ingot": 2, "leather": 2 } },
      3: { currency: 200, materials: { "iron_ingot": 5, "leather": 2 } },
      4: { currency: 400, materials: { "steel_ingot": 3, "iron_ingot": 5 } },
      5: { currency: 650, materials: { "steel_ingot": 6, "iron_ingot": 8 } }
    }
  },
  "spear": {
    id: "spear",
    name: "Spear",
    slot: "oneHand",
    type: "weapon",
    description: `A standard spear. Standard issue spear of the Altus legion. "Keep your enemies close and your friends at spear's length." - Commander Mentoras.`,
    value: 250,
    icon: { col: 4, row: 0 },
    attack: { pierce: 5},
    requirements: { dexterity: 9, strength: 8 },
    grantedAbilities: ["thrust"],
    maxLevel: 5,
    statGrowth: {
      attack: { pierce: 2 }
    },
    abilityUnlocks: {
      2: ["execute", "low_sweep"],
      3: ["leaping_slash"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "scythe": {
    id: "scythe",
    name: "Scythe",
    slot: "twoHand",
    type: "weapon",
    description: 'A repurposed farming tool with a wickedly curved blade. Originally forged to reap grain in the fertile valleys of Altus, it now harvests a far more grim crop. "The arc of a scythe is absolute. Do not swing at a single foe; swing to clear the field." - Commander Mentoras.',
    value: 325,
    icon: { col: 8, row: 0 },
    attack: { slash: 8, pierce: 2 },
    requirements: { strength: 10, attunement: 6 },
    grantedAbilities: ["slash"],
    harvestTool: ["sickle"],
    maxLevel: 5,
    statGrowth: {
      attack: { slash: 4, pierce: 1 }
    },
    abilityUnlocks: {
      2: ["execute"],
      3: ["low_sweep", "whirlwind_slash"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  // The castle executioners' axe (EXECUTIONER carries it, and now and then drops it): a long-hafted headsman's axe. (Icon: the handaxe's for now.)
  "executioners_axe": {
    id: "executioners_axe",
    name: "Executioner's Axe",
    slot: "twoHand",
    type: "weapon",
    description: 'A long-hafted headsman\'s axe, its broad blade notched from years at the block. It was never meant for a fair fight.',
    value: 550,
    icon: { col: 2, row: 0 },
    attack: { slash: 9, blunt: 3 },
    requirements: { strength: 13, vigor: 11 },
    grantedAbilities: ["slash", "cleave"],
    maxLevel: 5,
    statGrowth: {
      attack: { slash: 4, blunt: 1 }
    },
    abilityUnlocks: {
      2: ["guard_break"],
      3: ["execute"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  // The Amputators' saw (story/covenants.js): a toothed bone-saw on a hooked haft, made to take a shackle off and the hand with it if it must.
  // Given to whoever joins the covenant; Surgeon Garrick carries one.
  "amputators_saw": {
    id: "amputators_saw",
    name: "Amputator's Saw",
    slot: "oneHand",
    type: "weapon",
    description: 'A toothed bone-saw on a hooked haft, its teeth dark with old work. "Cut the chain and spare the soul. If the chain will not come, take what it holds." - the Amputators\' creed.',
    value: 550,
    icon: { col: 17, row: 0 },   // its own icon on the weapons sheet
    attack: { slash: 4, pierce: 1 },
    requirements: { strength: 9, dexterity: 10 },
    grantedAbilities: ["slash", "low_sweep"],
    maxLevel: 5,
    statGrowth: {
      attack: { slash: 2, pierce: 1 }
    },
    abilityUnlocks: {
      2: ["eviscerate"],
      3: ["flurry", "execute"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "glaive": {
    id: "glaive",
    name: "Glaive",
    slot: "twoHand",
    type: "weapon",
    description: 'A polearm tipped with a sweeping blade. Standard issue for vanguard elite units tasked with holding back swarms. "A spear thrusts to kill one; a glaive sweeps to remind an army why they fear the front line." - Commander Mentoras.',
    value: 375,
    icon: { col: 7, row: 0 },
    attack: { slash: 7, pierce: 4 },
    requirements: { strength: 10, dexterity: 10 },
    grantedAbilities: ["slash", "thrust"],
    maxLevel: 5,
    statGrowth: {
      attack: { slash: 4, pierce: 2 }
    },
    abilityUnlocks: {
      2: ["cleave", "whirlwind_slash"],
      3: ["execute", "leaping_slash"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 3, "stone": 6, "soft_wood": 6, "plant_fibers": 8 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },
  "wooden_buckler": {
    id: "wooden_buckler",
    name: "Wooden Buckler",
    slot: "oneHand",
    type: "shield",
    description: 'A wooden buckler. A buckler fashioned from hard wood. A blue and green symbol of unknown origin is painted on its front.',
    value: 200,
    icon: { col: 0, row: 2 },
    defense: { blunt: 2, slash: 2, pierce: 1 },
    resistance: { blunt: 0.02, slash: 0.03, pierce: 0.03},
    grantedAbilities: [],
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 2, pierce: 2 },
    },
    abilityUnlocks: {
      2: ["bolster"]
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "hard_wood": 4, "soft_wood": 8, "plant_fibers": 11 } },
      3: { currency: 150, materials: { "bronze_ingot": 4, "hard_wood": 8, "soft_wood": 11 } },
      4: { currency: 300, materials: { "iron_ingot": 4, "bronze_ingot": 8, "hard_wood": 11 } },
      5: { currency: 500, materials: { "steel_ingot": 4, "iron_ingot": 8, "bronze_ingot": 11 } }
    }
  },

  // --- INSIGHTS ---
  // Consumables: reading one raises the reader's rank in its element by one (AbilitySystem's `learn_insight`, abilities/insights.js). `insight` holds what
  // the ranks give: `spells` by rank (1: what the first one teaches), `attack` at rank 1 and `attackGrowth` for each rank above it. Anyone can
  // read one: they ask nothing of the reader's attributes, only their corruption. They were held weapons once (the icons are still on the
  // weapons sheet).
  "insight_of_fire": {
    id: "insight_of_fire",
    name: "Insight of Fire",
    type: "consumable",
    description: "A truth about fire that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 0, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_fire",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "fire",
      maxRank: 5,
      attack: { fire: 5 },
      attackGrowth: { fire: 3 },
      spells: { 1: ["fireball"], 2: ["flamethrower"], 3: ["meteor_shower"], 4: ["immolate"], 5: ["inferno"] }
    }
  },
  "insight_of_water": {
    id: "insight_of_water",
    name: "Insight of Water",
    type: "consumable",
    description: "A truth about water that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 1, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_water",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "water",
      maxRank: 5,
      attack: { water: 5 },
      attackGrowth: { water: 3 },
      spells: { 1: ["water_blast"], 2: ["waterfall"], 3: ["tidal_wave"], 4: ["mending_tide"], 5: ["maelstrom"] }
    }
  },
  "insight_of_earth": {
    id: "insight_of_earth",
    name: "Insight of Earth",
    type: "consumable",
    description: "A truth about the earth that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 2, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_earth",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "earth",
      maxRank: 5,
      attack: { earth: 5 },
      attackGrowth: { earth: 3 },
      spells: { 1: ["vine_lash"], 2: ["boulder_throw"], 3: ["earthquake"], 4: ["acid_pool"], 5: ["bear_form"] }
    }
  },
  "insight_of_lightning": {
    id: "insight_of_lightning",
    name: "Insight of Lightning",
    type: "consumable",
    description: "A truth about lightning that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 3, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_lightning",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "lightning",
      maxRank: 5,
      attack: { lightning: 5 },
      attackGrowth: { lightning: 3 },
      spells: { 1: ["shock"], 2: ["overload"], 3: ["chain_lightning"], 4: ["lightning_strike"], 5: ["thunderstorm"] }
    }
  },
  "insight_of_ice": {
    id: "insight_of_ice",
    name: "Insight of Ice",
    type: "consumable",
    description: "A truth about ice that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 4, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_ice",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "ice",
      maxRank: 5,
      attack: { ice: 5 },
      attackGrowth: { ice: 3 },
      spells: { 1: ["ice_shard"], 2: ["frigid_gale"], 3: ["glacial_spike"], 4: ["frost_ward"], 5: ["blizzard"] }
    }
  },
  "insight_of_wind": {
    id: "insight_of_wind",
    name: "Insight of Wind",
    type: "consumable",
    description: "A truth about the wind that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 5, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_wind",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "wind",
      maxRank: 5,
      attack: { wind: 5 },
      attackGrowth: { wind: 3 },
      spells: { 1: ["gust"], 2: ["downwind"], 3: ["tempest"], 4: ["storm_front"], 5: ["hurricane"] }
    }
  },
  "insight_of_arcane": {
    id: "insight_of_arcane",
    name: "Insight of Arcane",
    type: "consumable",
    description: "A truth about the arcane that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 6, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_arcane",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "arcane",
      maxRank: 5,
      attack: { arcane: 5 },
      attackGrowth: { arcane: 3 },
      spells: { 1: ["arcane_dart"], 2: ["magic_missile"], 3: ["arcane_blast"], 4: ["mind_siphon"], 5: ["arcane_nova"] }
    }
  },
  "insight_of_light": {
    id: "insight_of_light",
    name: "Insight of Light",
    type: "consumable",
    description: "A truth about light that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 7, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_light",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "light",
      maxRank: 5,
      attack: { light: 5 },
      attackGrowth: { light: 3 },
      spells: { 1: ["spite"], 2: ["purify"], 3: ["healing_rain"], 4: ["bless"], 5: ["radiance"] }
    }
  },
  "insight_of_darkness": {
    id: "insight_of_darkness",
    name: "Insight of Darkness",
    type: "consumable",
    description: "A truth about the dark that nobody was meant to know. Let it in, and it does not leave: the first teaches its first spell, and each one after deepens your understanding (rank 2 to 5), teaching more and strengthening the magic. Each costs some of your soul.",
    value: 100,
    icon: { col: 8, row: 1 },
    iconSheet: "weapons",            // (its element before a sky that is not ours: tools/art/sources/insights)
    useAbility: "read_insight_dark",
    usability: ["overworld"],
    stackable: true,
    maxStack: MAX_STACK,
    insight: {
      element: "dark",
      maxRank: 5,
      attack: { dark: 5 },
      attackGrowth: { dark: 3 },
      spells: { 1: ["spirit_reap"], 2: ["drain_life"], 3: ["raise_skeleton"], 4: ["gravity"], 5: ["soul_harvest"] }
    }
  },

  // --- TATTERED ARMOR SET (Non-Upgradeable Starter Gear) ---
  "tattered_hood": {
    id: "tattered_hood",
    tier: 0,
    name: "Tattered Hood",
    slot: "head",
    type: "armor",
    description: "A tattered hood that barely keeps the rain off.",
    value: 15,
    icon: { col: 0, row: 0 },
    defense: { slash: 1 },
    resistance: { lightning: 0.01, ice: 0.01, wind: 0.01, light: 0.01 }
  },
  "tattered_shirt": {
    id: "tattered_shirt",
    tier: 0,
    name: "Tattered Shirt",
    slot: "torso",
    type: "armor",
    description: "A tattered shirt that offers little physical protection but breathes well.",
    value: 25,
    icon: { col: 0, row: 1 },
    defense: { blunt: 1, slash: 1, pierce: 1 },
    resistance: { pierce: 0.01 }
  },
  "tattered_gloves": {
    id: "tattered_gloves",
    tier: 0,
    name: "Tattered Gloves",
    slot: "arms",
    type: "armor",
    description: "Tattered gloves. Better than bare hands.",
    value: 10,
    icon: { col: 0, row: 2 },
    defense: { fire: 1 },
    resistance: { earth: 0.02 }
  },
  "tattered_pants": {
    id: "tattered_pants",
    tier: 0,
    name: "Tattered Pants",
    slot: "legs",
    type: "armor",
    description: "Tattered trousers.",
    value: 20,
    icon: { col: 0, row: 3 },
    defense: { blunt: 1, slash: 1 },
    resistance: { slash: 0.01 }
  },
  "tattered_boots": {
    id: "tattered_boots",
    tier: 0,
    name: "Tattered Boots",
    slot: "feet",
    type: "armor",
    description: "Tattered boots.",
    value: 12,
    icon: { col: 0, row: 4 },
    defense: { blunt: 1 },
    resistance: { fire: 0.01, earth: 0.01 }
  },

  // --- CLOTH ARMOR SET ---
  "cloth_hood": {
    id: "cloth_hood",
    name: "Cloth Hood",
    slot: "head",
    type: "armor",
    description: "A hood of tightly woven cloth. Quiet to wear, and it hums faintly against hostile magic.",
    value: 110,
    icon: { col: 1, row: 0 },
    tier: 1,
    defense: { slash: 1, ...perMagicType(2) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.03) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: {
      defense: perMagicType(1)
    },
    upgradeCosts: {
      2: { currency: 20, materials: { "soft_wood": 2 } },
      3: { currency: 60, materials: { "leather": 1 } }
    }
  },
  "cloth_robe": {
    id: "cloth_robe",
    name: "Cloth Shirt",
    slot: "torso",
    type: "armor",
    description: "A long-sleeved shirt of faded blue, sewn through with warding thread. Poor against a blade, and very good against a spell.",
    value: 300,
    icon: { col: 1, row: 1 },
    tier: 1,
    grantedAbilities: ["draw_insight"],
    defense: { blunt: 1, slash: 1, pierce: 1, ...perMagicType(4) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.05) },
    resources: { insightRecovery: 2 },
    maxLevel: 5,
    statGrowth: {
      defense: perMagicType(1)
    },
    upgradeCosts: {
      2: { currency: 40, materials: { "soft_wood": 2 } },
      3: { currency: 100, materials: { "leather": 2 } }
    }
  },
  "cloth_gloves": {
    id: "cloth_gloves",
    name: "Cloth Gloves",
    slot: "arms",
    type: "armor",
    description: "Thin gloves stitched with warding thread.",
    value: 90,
    icon: { col: 1, row: 2 },
    tier: 1,
    defense: { blunt: 1, ...perMagicType(1) },
    resistance: perMagicType(0.02),
    maxLevel: 5,
    statGrowth: {
      defense: perMagicType(1)
    },
    upgradeCosts: {
      2: { currency: 15, materials: { "soft_wood": 1 } },
      3: { currency: 45, materials: { "leather": 1 } }
    }
  },
  "cloth_pants": {
    id: "cloth_pants",
    name: "Cloth Pants",
    slot: "legs",
    type: "armor",
    description: "Woven trousers that turn aside a little magic.",
    value: 190,
    icon: { col: 1, row: 3 },
    tier: 1,
    defense: { blunt: 1, slash: 1, ...perMagicType(3) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.03) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: {
      defense: perMagicType(1)
    },
    upgradeCosts: {
      2: { currency: 25, materials: { "soft_wood": 2 } },
      3: { currency: 75, materials: { "leather": 1 } }
    }
  },
  "cloth_shoes": {
    id: "cloth_shoes",
    name: "Cloth Shoes",
    slot: "feet",
    type: "armor",
    description: "Soft-soled shoes. The thread in the hem eases the flow of magic.",
    value: 135,
    icon: { col: 1, row: 4 },
    tier: 1,
    defense: { blunt: 1, ...perMagicType(1) },
    resistance: perMagicType(0.02),
    maxLevel: 5,
    statGrowth: {
      defense: perMagicType(1)
    },
    upgradeCosts: {
      2: { currency: 15, materials: { "soft_wood": 1 } },
      3: { currency: 45, materials: { "leather": 1 } }
    }
  },

  // --- THE ARTIFICERS' ARMOR SET (tier 3: rare, found in encounter loot - battlefield_loot, alterian_officer_loot, ruined_carriage_valuables,
  // iron_chest_loot - now and then on Darius, and very rarely folded away in a wardrobe; lootTableDefinitions.js) ---
  // The working clothes of the king's artificers, who wove magic into cloth and steel. A hybrid that leans to the magical: against blows and
  // blades a little short of leather (blunt 8, slash 11, pierce 8 and 7% resistance for the set, against leather's 9 / 13 / 9 and 9%), and
  // better than cloth against every element (16 defense and 20% resistance to each, against cloth's 11 and 15%). Each piece feeds the wearer's
  // insight (+1 Insight recovery, +5 for the set).
  // Icons: the armor sheet's column 4 (a column per set, a row per slot, head to feet), before the Amputators'.
  "artificers_hood": {
    id: "artificers_hood",
    name: "Artificer's Hood",
    slot: "head",
    type: "armor",
    description: "A deep violet hood over a steel cap, its lining stitched with warding thread. The face inside stays in shadow.",
    value: 510,
    icon: { col: 4, row: 0 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 1, ...perMagicType(3) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.04) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: perMagicType(1) },
    upgradeCosts: {
      2: { currency: 120, materials: { "linen": 2, "iron_ingot": 1 } },
      3: { currency: 320, materials: { "linen": 4, "iron_ingot": 2 } },
      4: { currency: 600, materials: { "linen": 5, "steel_ingot": 2 } },
      5: { currency: 950, materials: { "linen": 6, "steel_ingot": 2 } }
    }
  },
  "artificers_robe": {
    id: "artificers_robe",
    name: "Artificer's Robe",
    slot: "torso",
    type: "armor",
    description: "Layered violet robes belted over a mail shirt, a steel pauldron on the casting shoulder. The king's artificers wove magic into cloth and steel alike.",
    value: 1280,
    icon: { col: 4, row: 1 },
    tier: 3,
    grantedAbilities: ["draw_insight"],
    defense: { blunt: 3, slash: 4, pierce: 3, ...perMagicType(5) },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.06) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, ...perMagicType(1) } },
    upgradeCosts: {
      2: { currency: 280, materials: { "linen": 4, "iron_ingot": 2 } },
      3: { currency: 700, materials: { "linen": 6, "iron_ingot": 2 } },
      4: { currency: 1250, materials: { "linen": 8, "steel_ingot": 2 } },
      5: { currency: 2000, materials: { "linen": 9, "steel_ingot": 4 } }
    }
  },
  "artificers_wraps": {
    id: "artificers_wraps",
    name: "Artificer's Wraps",
    slot: "arms",
    type: "armor",
    description: "Violet cloth bound tight over mail, leaving the fingers bare for fine work. Faint burns score the knuckles.",
    value: 420,
    icon: { col: 4, row: 2 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 1, ...perMagicType(2) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.03) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: perMagicType(1) },
    upgradeCosts: {
      2: { currency: 100, materials: { "linen": 2, "iron_ingot": 1 } },
      3: { currency: 260, materials: { "linen": 3, "iron_ingot": 1 } },
      4: { currency: 480, materials: { "linen": 4, "steel_ingot": 1 } },
      5: { currency: 760, materials: { "linen": 5, "steel_ingot": 2 } }
    }
  },
  "artificers_leggings": {
    id: "artificers_leggings",
    name: "Artificer's Leggings",
    slot: "legs",
    type: "armor",
    description: "Mail leggings under a long violet skirt, tied at the hip with a knotted cord.",
    value: 840,
    icon: { col: 4, row: 3 },
    tier: 3,
    defense: { blunt: 2, slash: 2, pierce: 2, ...perMagicType(4) },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.04) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: perMagicType(1) },
    upgradeCosts: {
      2: { currency: 200, materials: { "linen": 3, "iron_ingot": 1 } },
      3: { currency: 500, materials: { "linen": 5, "iron_ingot": 2 } },
      4: { currency: 900, materials: { "linen": 6, "steel_ingot": 2 } },
      5: { currency: 1400, materials: { "linen": 8, "steel_ingot": 2 } }
    }
  },
  "artificers_boots": {
    id: "artificers_boots",
    name: "Artificer's Boots",
    slot: "feet",
    type: "armor",
    description: "Steel-capped boots wound with violet cloth to the shin, quiet on stone.",
    value: 570,
    icon: { col: 4, row: 4 },
    tier: 3,
    defense: { blunt: 1, slash: 1, pierce: 1, ...perMagicType(2) },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.03) },
    resources: { insightRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: perMagicType(1) },
    upgradeCosts: {
      2: { currency: 130, materials: { "linen": 2, "iron_ingot": 1 } },
      3: { currency: 340, materials: { "linen": 3, "iron_ingot": 1 } },
      4: { currency: 620, materials: { "linen": 5, "steel_ingot": 1 } },
      5: { currency: 980, materials: { "linen": 5, "steel_ingot": 2 } }
    }
  },

  // --- THE AMPUTATORS' ARMOR SET (tier 3: unique, sold only by Senior Surgeon Osric, from act 2; story/covenants.js COVENANTS.amputators.wares) ---
  // Icons: the armor sheet's column 5 (assets/icons/armor.png: a column per set, a row per slot, head to feet).
  // Built like leather (stitched hide, light on the feet) but for a surgeon's work: strong against cuts and stabs (slash 20, pierce 17 for the set,
  // against leather's 13 and 9), weaker against blunt blows (11), and each piece mends the wearer (+1 HP recovery, +5 for the set) where leather
  // gives Stamina recovery and speed. Dark resistance on top of the rest (the curse's own). Several times leather's price.
  "amputators_hood": {
    id: "amputators_hood",
    name: "Amputator's Hood",
    slot: "head",
    type: "armor",
    description: "A stitched leather hood with a bone-stiffened brim. It smells of vinegar and old blood.",
    value: 420,
    icon: { col: 5, row: 0 },
    tier: 3,
    defense: { blunt: 2, slash: 3, pierce: 3 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.02), dark: 0.04 },
    resources: { hpRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 100, materials: { "leather": 2, "bone": 2 } },
      3: { currency: 250, materials: { "leather": 4, "bone": 4, "iron_ingot": 1 } },
      4: { currency: 450, materials: { "leather": 5, "steel_ingot": 1 } },
      5: { currency: 700, materials: { "leather": 6, "steel_ingot": 2, "bone": 6 } }
    }
  },
  "amputators_apron": {
    id: "amputators_apron",
    name: "Amputator's Apron",
    slot: "torso",
    type: "armor",
    description: "A surgeon's heavy leather apron, plated over the heart with boiled bone. The stains never quite come out.",
    value: 1050,
    icon: { col: 5, row: 1 },
    tier: 3,
    defense: { blunt: 4, slash: 7, pierce: 6 },
    resistance: { ...perPhysType(0.05), ...perMagicType(0.03), dark: 0.06 },
    resources: { hpRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: { blunt: 1, slash: 2, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 250, materials: { "leather": 4, "bone": 3 } },
      3: { currency: 600, materials: { "leather": 6, "bone": 5, "iron_ingot": 2 } },
      4: { currency: 1000, materials: { "leather": 8, "steel_ingot": 2 } },
      5: { currency: 1600, materials: { "leather": 9, "steel_ingot": 4, "bone": 8 } }
    }
  },
  "amputators_gloves": {
    id: "amputators_gloves",
    name: "Amputator's Gloves",
    slot: "arms",
    type: "armor",
    description: "Long gauntlet gloves of thin, supple hide, made for steady hands and close work.",
    value: 330,
    icon: { col: 5, row: 2 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), dark: 0.02 },
    resources: { hpRecovery: 1 },
    combat: { accuracy: 3 },             // steady hands
    maxLevel: 5,
    statGrowth: { defense: { slash: 1 } },
    upgradeCosts: {
      2: { currency: 80, materials: { "leather": 2, "bone": 2 } },
      3: { currency: 200, materials: { "leather": 3, "bone": 3, "iron_ingot": 1 } },
      4: { currency: 350, materials: { "leather": 4, "steel_ingot": 1 } },
      5: { currency: 550, materials: { "leather": 5, "steel_ingot": 2, "bone": 5 } }
    }
  },
  "amputators_trousers": {
    id: "amputators_trousers",
    name: "Amputator's Trousers",
    slot: "legs",
    type: "armor",
    description: "Waxed leather trousers, laced tight and padded at the knee for long hours kneeling over the afflicted.",
    value: 680,
    icon: { col: 5, row: 3 },
    tier: 3,
    defense: { blunt: 3, slash: 4, pierce: 4 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.02), dark: 0.03 },
    resources: { hpRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 160, materials: { "leather": 3, "bone": 2 } },
      3: { currency: 400, materials: { "leather": 5, "bone": 4, "iron_ingot": 2 } },
      4: { currency: 700, materials: { "leather": 6, "steel_ingot": 2 } },
      5: { currency: 1100, materials: { "leather": 8, "steel_ingot": 2, "bone": 6 } }
    }
  },
  "amputators_boots": {
    id: "amputators_boots",
    name: "Amputator's Boots",
    slot: "feet",
    type: "armor",
    description: "Hobnailed boots of thick hide, soled for floors slick with blood.",
    value: 480,
    icon: { col: 5, row: 4 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), dark: 0.02 },
    resources: { hpRecovery: 1 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1 } },
    upgradeCosts: {
      2: { currency: 110, materials: { "leather": 2, "bone": 2 } },
      3: { currency: 280, materials: { "leather": 3, "bone": 3, "iron_ingot": 1 } },
      4: { currency: 500, materials: { "leather": 5, "steel_ingot": 1 } },
      5: { currency: 800, materials: { "leather": 5, "steel_ingot": 2, "bone": 5 } }
    }
  },

  // --- THE DREAMERS' ARMOR SET (tier 3: unique, sold only by Kagerou to the sworn Dreamers; story/covenants.js COVENANTS.dreamers.wares) ---
  // Icons: the armor sheet's column 8 (tools/art/dreamersArmorIcons.py), after the Panzerians'. Kagerou's own attire: the straw kasa and mask, the
  // padded coat, the wraps. Cloth and padding for a swordsman who goes light: strong against cuts and stabs (slash 16, pierce 14 for the set),
  // weak against blunt blows (6), and the desert wind in it (wind 10 defense, 15% wind resistance). Each piece sharpens the wearer's blade and
  // their wind magic (+1 slash, pierce and wind attack, +5 each for the set) and quickens them (+1 speed, +5 for the set, where leather's is +1).
  "dreamers_hat": {
    id: "dreamers_hat",
    name: "Dreamer's Hat",
    slot: "head",
    type: "armor",
    description: "A wide conical hat of woven sedge, and a cloth mask beneath its brim. Whoever wears it sees the world a little through the shimmer.",
    value: 420,
    icon: { col: 8, row: 0 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 2, wind: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), wind: 0.03 },
    attack: { slash: 1, pierce: 1, wind: 1 },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, wind: 1 } },
    upgradeCosts: {
      2: { currency: 100, materials: { "linen": 2, "leather": 2 } },
      3: { currency: 250, materials: { "linen": 4, "leather": 2, "iron_ingot": 1 } },
      4: { currency: 450, materials: { "linen": 5, "steel_ingot": 1 } },
      5: { currency: 700, materials: { "linen": 6, "steel_ingot": 2, "leather": 3 } }
    }
  },
  "dreamers_coat": {
    id: "dreamers_coat",
    name: "Dreamer's Coat",
    slot: "torso",
    type: "armor",
    description: "A dark padded coat, wrapped and sashed, frayed at the hem by a long walk across the sand. It moves with the wind, not against it.",
    value: 1050,
    icon: { col: 8, row: 1 },
    tier: 3,
    defense: { blunt: 2, slash: 5, pierce: 4, wind: 3 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.02), wind: 0.05 },
    attack: { slash: 1, pierce: 1, wind: 1 },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, pierce: 1, wind: 1 } },
    upgradeCosts: {
      2: { currency: 250, materials: { "linen": 4, "leather": 2 } },
      3: { currency: 600, materials: { "linen": 6, "leather": 4, "iron_ingot": 2 } },
      4: { currency: 1000, materials: { "linen": 8, "steel_ingot": 2 } },
      5: { currency: 1600, materials: { "linen": 9, "steel_ingot": 4, "leather": 5 } }
    }
  },
  "dreamers_wraps": {
    id: "dreamers_wraps",
    name: "Dreamer's Wraps",
    slot: "arms",
    type: "armor",
    description: "Cloth wrappings bound tight from knuckle to elbow, a small plate of dark leather on the back of each hand. Light enough to forget, until the sword is drawn.",
    value: 330,
    icon: { col: 8, row: 2 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 3, wind: 2 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01), wind: 0.02 },
    attack: { slash: 1, pierce: 1, wind: 1 },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1 } },
    upgradeCosts: {
      2: { currency: 80, materials: { "linen": 2, "leather": 1 } },
      3: { currency: 200, materials: { "linen": 3, "leather": 2, "iron_ingot": 1 } },
      4: { currency: 350, materials: { "linen": 4, "steel_ingot": 1 } },
      5: { currency: 550, materials: { "linen": 5, "steel_ingot": 2, "leather": 2 } }
    }
  },
  "dreamers_hakama": {
    id: "dreamers_hakama",
    name: "Dreamer's Hakama",
    slot: "legs",
    type: "armor",
    description: "Loose dark trousers, wide in the leg, the shins bound in grey cloth and the knees padded for long nights sitting in the sand.",
    value: 680,
    icon: { col: 8, row: 3 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 3, wind: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), wind: 0.03 },
    attack: { slash: 1, pierce: 1, wind: 1 },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 160, materials: { "linen": 3, "leather": 2 } },
      3: { currency: 400, materials: { "linen": 5, "leather": 2, "iron_ingot": 1 } },
      4: { currency: 700, materials: { "linen": 6, "steel_ingot": 2 } },
      5: { currency: 1100, materials: { "linen": 8, "steel_ingot": 2, "leather": 3 } }
    }
  },
  "dreamers_tabi": {
    id: "dreamers_tabi",
    name: "Dreamer's Tabi",
    slot: "feet",
    type: "armor",
    description: "Soft split-toed boots bound to the ankle with cord. They leave almost no track; the wind fills in what little they do.",
    value: 480,
    icon: { col: 8, row: 4 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 2, wind: 1 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01), wind: 0.02 },
    attack: { slash: 1, pierce: 1, wind: 1 },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: { defense: { wind: 1 } },
    upgradeCosts: {
      2: { currency: 110, materials: { "linen": 2, "leather": 1 } },
      3: { currency: 280, materials: { "linen": 3, "leather": 2, "iron_ingot": 1 } },
      4: { currency: 500, materials: { "linen": 5, "steel_ingot": 1 } },
      5: { currency: 800, materials: { "linen": 5, "steel_ingot": 2, "leather": 2 } }
    }
  },

  // --- THE HEADHUNTERS' ARMOR SET (tier 3: unique, sold only by Ignacio Cuervo to the sworn Headhunters; story/covenants.js COVENANTS.headhunters.wares) ---
  // Icons: the armor sheet's column 9 (tools/art/headhunter.py). A hunter's own: dark leather against claws and teeth (slash 13, pierce 13 for the set), little against a
  // heavy blow (6), the dark at home in it (11 defense, 15% resistance). It is worn to kill: +5% critical chance for the set, and +1 pierce, slash and dark attack a piece.
  "headhunters_mask": {
    id: "headhunters_mask",
    name: "Headhunter's Half-Mask",
    slot: "head",
    type: "armor",
    description: "Black leather over the nose and jaw, worn soft by someone else's breath. What you hunt never sees you smile.",
    value: 420,
    icon: { col: 9, row: 0 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 2, dark: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), dark: 0.03 },
    attack: { slash: 1, pierce: 1, dark: 1 },
    combat: { critChance: 0.01 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, dark: 1 } },
    upgradeCosts: {
      2: { currency: 100, materials: { "leather": 2 } },
      3: { currency: 250, materials: { "leather": 3, "iron_ingot": 1 } },
      4: { currency: 450, materials: { "leather": 4, "steel_ingot": 1 } },
      5: { currency: 700, materials: { "leather": 5, "steel_ingot": 2, "bone": 3 } }
    }
  },
  "headhunters_coat": {
    id: "headhunters_coat",
    name: "Headhunter's Coat",
    slot: "torso",
    type: "armor",
    description: "A long crimson duster over a bandolier of fangs, one for each thing that had been called unkillable. The red is the first owner's joke.",
    value: 1080,
    icon: { col: 9, row: 1 },
    tier: 3,
    defense: { blunt: 2, slash: 4, pierce: 4, dark: 4 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.02), dark: 0.05 },
    attack: { slash: 1, pierce: 1, dark: 1 },
    combat: { critChance: 0.02, evasion: 1 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, dark: 1 } },
    upgradeCosts: {
      2: { currency: 250, materials: { "leather": 4 } },
      3: { currency: 600, materials: { "leather": 5, "iron_ingot": 2 } },
      4: { currency: 1000, materials: { "leather": 6, "steel_ingot": 2 } },
      5: { currency: 1600, materials: { "leather": 7, "steel_ingot": 4, "bone": 5 } }
    }
  },
  "headhunters_gloves": {
    id: "headhunters_gloves",
    name: "Headhunter's Gloves",
    slot: "arms",
    type: "armor",
    description: "Thin black kid, the trigger finger worn through and mended, and worn through again.",
    value: 340,
    icon: { col: 9, row: 2 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 2, dark: 2 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01), dark: 0.02 },
    attack: { slash: 1, pierce: 1, dark: 1 },
    combat: { critChance: 0.01 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, dark: 1 } },
    upgradeCosts: {
      2: { currency: 80, materials: { "leather": 2 } },
      3: { currency: 200, materials: { "leather": 3, "iron_ingot": 1 } },
      4: { currency: 350, materials: { "leather": 4, "steel_ingot": 1 } },
      5: { currency: 550, materials: { "leather": 5, "steel_ingot": 2, "bone": 3 } }
    }
  },
  "headhunters_breeches": {
    id: "headhunters_breeches",
    name: "Headhunter's Breeches",
    slot: "legs",
    type: "armor",
    description: "Close-cut black leather with a sheath stitched into each thigh. Neither one is ever empty for long.",
    value: 690,
    icon: { col: 9, row: 3 },
    tier: 3,
    defense: { blunt: 1, slash: 3, pierce: 3, dark: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), dark: 0.03 },
    attack: { slash: 1, pierce: 1, dark: 1 },
    combat: { critChance: 0.01 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, dark: 1 } },
    upgradeCosts: {
      2: { currency: 160, materials: { "leather": 3 } },
      3: { currency: 400, materials: { "leather": 4, "iron_ingot": 1 } },
      4: { currency: 700, materials: { "leather": 5, "steel_ingot": 2 } },
      5: { currency: 1100, materials: { "leather": 6, "steel_ingot": 2, "bone": 4 } }
    }
  },
  "headhunters_boots": {
    id: "headhunters_boots",
    name: "Headhunter's Boots",
    slot: "feet",
    type: "armor",
    description: "Tall, soft-soled, turned down at the knee. They were made to walk a very long way behind something.",
    value: 490,
    icon: { col: 9, row: 4 },
    tier: 3,
    defense: { blunt: 1, slash: 2, pierce: 2, dark: 1 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01), dark: 0.02 },
    attack: { slash: 1, pierce: 1, dark: 1 },
    combat: { speed: 1, evasion: 1 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, dark: 1 } },
    upgradeCosts: {
      2: { currency: 110, materials: { "leather": 2 } },
      3: { currency: 280, materials: { "leather": 3, "iron_ingot": 1 } },
      4: { currency: 500, materials: { "leather": 4, "steel_ingot": 1 } },
      5: { currency: 800, materials: { "leather": 5, "steel_ingot": 2, "bone": 3 } }
    }
  },

  // --- THE ARC KNIGHTS' ARMOR SET (tier 3: dropped, rarely, by Arc Knights; story/encounters/story/arcKnight.js) ---
  // The plate of the king's Arc Knights, his new royal guard (docs/story.md), the artifact's magic worked into the steel: against blows and blades just short of iron (blunt 13, slash
  // 16, pierce 13 and 14% resistance for the set, against iron's 14 / 17 / 14 and 15%), and strong against fire, ice and the arcane (9 defense
  // and 18% resistance to each, where other sets have next to none). The magic carries its weight: no cost to speed (iron's is -4). The metal
  // draws lightning: 10% weaker against it.
  // Icons: the armor sheet's column 6 (a column per set, a row per slot, head to feet), after the Amputators'.
  "arc_knight_helm": {
    id: "arc_knight_helm",
    name: "Arc Knight's Helm",
    slot: "head",
    type: "armor",
    description: "The great helm of the king's new guard: blackened steel, its eye-slit edged with an ember glow that never quite goes out.",
    value: 570,
    icon: { col: 6, row: 0 },
    tier: 3,
    defense: { blunt: 2, slash: 3, pierce: 2, fire: 2, ice: 2, arcane: 2 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.01), fire: 0.04, ice: 0.04, arcane: 0.04, lightning: -0.02 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 150, materials: { "iron_ingot": 2, "steel_ingot": 1 } },
      3: { currency: 400, materials: { "iron_ingot": 3, "steel_ingot": 2 } },
      4: { currency: 750, materials: { "steel_ingot": 4, "coal": 3 } },
      5: { currency: 1200, materials: { "steel_ingot": 6, "coal": 5 } }
    }
  },
  "arc_knight_cuirass": {
    id: "arc_knight_cuirass",
    name: "Arc Knight's Cuirass",
    slot: "torso",
    type: "armor",
    description: "Blackened plate over a scorched gambeson, warm to the touch. The Arc Knights worked the artifact's fire into the steel itself; the old royal guard would not, and was sent home.",
    value: 1420,
    icon: { col: 6, row: 1 },
    tier: 3,
    abilityUnlocks: { 2: ["bolster"] },
    defense: { blunt: 5, slash: 6, pierce: 5, fire: 3, ice: 3, arcane: 3 },
    resistance: { ...perPhysType(0.05), ...perMagicType(0.01), fire: 0.06, ice: 0.06, arcane: 0.06, lightning: -0.02 },
    maxLevel: 5,
    statGrowth: { defense: { blunt: 1, slash: 2, pierce: 1 } },
    upgradeCosts: {
      2: { currency: 300, materials: { "iron_ingot": 2, "steel_ingot": 1 } },
      3: { currency: 800, materials: { "iron_ingot": 3, "steel_ingot": 2 } },
      4: { currency: 1400, materials: { "steel_ingot": 4, "coal": 3 } },
      5: { currency: 2200, materials: { "steel_ingot": 6, "coal": 5 } }
    }
  },
  "arc_knight_gauntlets": {
    id: "arc_knight_gauntlets",
    name: "Arc Knight's Gauntlets",
    slot: "arms",
    type: "armor",
    description: "Articulated steel gauntlets, the palms scorched black from years of holding fire.",
    value: 450,
    icon: { col: 6, row: 2 },
    tier: 3,
    defense: { blunt: 2, slash: 2, pierce: 2, fire: 1, ice: 1, arcane: 1 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), fire: 0.02, ice: 0.02, arcane: 0.02, lightning: -0.02 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1 } },
    upgradeCosts: {
      2: { currency: 120, materials: { "iron_ingot": 2, "steel_ingot": 1 } },
      3: { currency: 320, materials: { "iron_ingot": 3, "steel_ingot": 2 } },
      4: { currency: 600, materials: { "steel_ingot": 4, "coal": 3 } },
      5: { currency: 950, materials: { "steel_ingot": 6, "coal": 5 } }
    }
  },
  "arc_knight_greaves": {
    id: "arc_knight_greaves",
    name: "Arc Knight's Greaves",
    slot: "legs",
    type: "armor",
    description: "Plated greaves, lighter than they look: the magic in them carries the weight.",
    value: 900,
    icon: { col: 6, row: 3 },
    tier: 3,
    defense: { blunt: 2, slash: 3, pierce: 2, fire: 2, ice: 2, arcane: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), fire: 0.04, ice: 0.04, arcane: 0.04, lightning: -0.02 },
    maxLevel: 5,
    statGrowth: { defense: { blunt: 1, slash: 1 } },
    upgradeCosts: {
      2: { currency: 200, materials: { "iron_ingot": 2, "steel_ingot": 1 } },
      3: { currency: 550, materials: { "iron_ingot": 3, "steel_ingot": 2 } },
      4: { currency: 1000, materials: { "steel_ingot": 4, "coal": 3 } },
      5: { currency: 1600, materials: { "steel_ingot": 6, "coal": 5 } }
    }
  },
  "arc_knight_sabatons": {
    id: "arc_knight_sabatons",
    name: "Arc Knight's Sabatons",
    slot: "feet",
    type: "armor",
    description: "Heavy steel sabatons, their soles worn smooth by a watch no one relieved.",
    value: 630,
    icon: { col: 6, row: 4 },
    tier: 3,
    defense: { blunt: 2, slash: 2, pierce: 2, fire: 1, ice: 1, arcane: 1 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01), fire: 0.02, ice: 0.02, arcane: 0.02, lightning: -0.02 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1 } },
    upgradeCosts: {
      2: { currency: 150, materials: { "iron_ingot": 2, "steel_ingot": 1 } },
      3: { currency: 400, materials: { "iron_ingot": 3, "steel_ingot": 2 } },
      4: { currency: 750, materials: { "steel_ingot": 4, "coal": 3 } },
      5: { currency: 1200, materials: { "steel_ingot": 6, "coal": 5 } }
    }
  },

  // --- THE PANZERIAN WARRIORS' ARMOR SET (tier 3: the spoils of a Skirmish outside a Panzerian outpost won on the Panzerians' side, and now and then of one
  // won against both sides; lootTableDefinitions.js panzerian_armor_set, story/encounters/skirmish.js) ---
  // The war plate of the Panzerians of the frozen north, the warlord's own (warlord_hero): blackened steel under a fur mantle, a horned great helm.
  // The heaviest of the tier: against blows and blades past even iron (blunt 21, slash 23, pierce 21 and 20% resistance for the set), and made for the
  // north's own weather, ice and the wind off the peaks (20 defense and 25% resistance to each); against the other elements no better than plate.
  // It is heavy: -3 speed for the set (iron's is -4).
  // Icons: the armor sheet's column 7 (a column per set, a row per slot, head to feet).
  "panzerian_helm": {
    id: "panzerian_helm",
    name: "Panzerian Warrior's Helm",
    slot: "head",
    type: "armor",
    description: "A closed great helm of blackened steel crowned with two curved horns, fur packed thick around the gorget against the wind off the peaks.",
    value: 690,
    icon: { col: 7, row: 0 },
    tier: 3,
    defense: { blunt: 3, slash: 4, pierce: 3, ice: 4, wind: 4 },
    resistance: { ...perPhysType(0.04), ...perMagicType(0.01), ice: 0.05, wind: 0.05 },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, ice: 1, wind: 1 } },
    upgradeCosts: {
      2: { currency: 150, materials: { "iron_ingot": 2, "fur": 2 } },
      3: { currency: 400, materials: { "iron_ingot": 3, "steel_ingot": 2, "fur": 2 } },
      4: { currency: 750, materials: { "steel_ingot": 4, "fur": 3 } },
      5: { currency: 1200, materials: { "steel_ingot": 6, "fur": 5 } }
    }
  },
  "panzerian_cuirass": {
    id: "panzerian_cuirass",
    name: "Panzerian Warrior's Cuirass",
    slot: "torso",
    type: "armor",
    description: "A heavy cuirass of blackened steel under a mantle of grey fur, a dark tabard to the knee. The Panzerians fight in the snow, and dress for it.",
    value: 1470,
    icon: { col: 7, row: 1 },
    tier: 3,
    defense: { blunt: 7, slash: 8, pierce: 7, ice: 6, wind: 6 },
    resistance: { ...perPhysType(0.06), ...perMagicType(0.01), ice: 0.07, wind: 0.07 },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: { defense: { blunt: 1, slash: 2, pierce: 1, ice: 1, wind: 1 } },
    upgradeCosts: {
      2: { currency: 300, materials: { "iron_ingot": 2, "fur": 2 } },
      3: { currency: 800, materials: { "iron_ingot": 3, "steel_ingot": 2, "fur": 2 } },
      4: { currency: 1500, materials: { "steel_ingot": 4, "fur": 3 } },
      5: { currency: 2400, materials: { "steel_ingot": 6, "fur": 5 } }
    }
  },
  "panzerian_gauntlets": {
    id: "panzerian_gauntlets",
    name: "Panzerian Warrior's Gauntlets",
    slot: "arms",
    type: "armor",
    description: "Plate gauntlets of blackened steel with fur-lined cuffs, the knuckles ridged for a blow when the haft breaks.",
    value: 540,
    icon: { col: 7, row: 2 },
    tier: 3,
    defense: { blunt: 3, slash: 3, pierce: 3, ice: 3, wind: 3 },
    resistance: { ...perPhysType(0.03), ice: 0.04, wind: 0.04 },
    maxLevel: 5,
    statGrowth: { defense: { slash: 1, ice: 1 } },
    upgradeCosts: {
      2: { currency: 120, materials: { "iron_ingot": 2, "fur": 2 } },
      3: { currency: 320, materials: { "iron_ingot": 3, "steel_ingot": 2, "fur": 2 } },
      4: { currency: 600, materials: { "steel_ingot": 4, "fur": 3 } },
      5: { currency: 960, materials: { "steel_ingot": 6, "fur": 5 } }
    }
  },
  "panzerian_greaves": {
    id: "panzerian_greaves",
    name: "Panzerian Warrior's Greaves",
    slot: "legs",
    type: "armor",
    description: "Blackened steel greaves and cuisses over a skirt of dark leather, laced tight over wool against the cold.",
    value: 960,
    icon: { col: 7, row: 3 },
    tier: 3,
    defense: { blunt: 5, slash: 5, pierce: 5, ice: 4, wind: 4 },
    resistance: { ...perPhysType(0.04), ...perMagicType(0.01), ice: 0.05, wind: 0.05 },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: { defense: { blunt: 1, slash: 1, pierce: 1, wind: 1 } },
    upgradeCosts: {
      2: { currency: 210, materials: { "iron_ingot": 2, "fur": 2 } },
      3: { currency: 560, materials: { "iron_ingot": 3, "steel_ingot": 2, "fur": 2 } },
      4: { currency: 1050, materials: { "steel_ingot": 4, "fur": 3 } },
      5: { currency: 1680, materials: { "steel_ingot": 6, "fur": 5 } }
    }
  },
  "panzerian_sabatons": {
    id: "panzerian_sabatons",
    name: "Panzerian Warrior's Sabatons",
    slot: "feet",
    type: "armor",
    description: "Heavy sabatons of blackened steel, fur at the ankle, hobnailed for ice.",
    value: 630,
    icon: { col: 7, row: 4 },
    tier: 3,
    defense: { blunt: 3, slash: 3, pierce: 3, ice: 3, wind: 3 },
    resistance: { ...perPhysType(0.03), ice: 0.04, wind: 0.04 },
    maxLevel: 5,
    statGrowth: { defense: { pierce: 1, ice: 1 } },
    upgradeCosts: {
      2: { currency: 150, materials: { "iron_ingot": 2, "fur": 2 } },
      3: { currency: 400, materials: { "iron_ingot": 3, "steel_ingot": 2, "fur": 2 } },
      4: { currency: 750, materials: { "steel_ingot": 4, "fur": 3 } },
      5: { currency: 1200, materials: { "steel_ingot": 6, "fur": 5 } }
    }
  },

  // --- LEATHER ARMOR SET ---
  "leather_helmet": {
    id: "leather_helmet",
    name: "Leather Helmet",
    slot: "head",
    type: "armor",
    description: "A weathered hood and cowl over a boiled leather cap.",
    value: 150,
    icon: { col: 2, row: 0 },
    tier: 1,
    defense: { blunt: 1, slash: 2, pierce: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.02) },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 1 }
    },
    upgradeCosts: {
      2: { currency: 30, materials: { "leather": 2 } },
      3: { currency: 90, materials: { "leather": 3, "iron_ingot": 1 } }
    }
  },
  "leather_armor": {
    id: "leather_armor",
    name: "Leather Armor",
    slot: "torso",
    type: "armor",
    description: "Toughened leather that provides decent protection.",
    value: 400,
    icon: { col: 2, row: 1 },
    tier: 1,
    grantedAbilities: ["recuperate", "hide"],
    abilityUnlocks: {},   // (Hide comes with the armor itself, at level 1)
    defense: { blunt: 4, slash: 4, pierce: 3 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.03) },
    resources: { staminaRecovery: 2 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 2, pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 80, materials: { "leather": 3 } },
      3: { currency: 200, materials: { "leather": 5, "iron_ingot": 2 } }
    }
  },
  "leather_bracers": {
    id: "leather_bracers",
    name: "Leather Bracers",
    slot: "arms",
    type: "armor",
    description: "Stiff leather arm guards.",
    value: 120,
    icon: { col: 2, row: 2 },
    tier: 1,
    defense: { blunt: 1, slash: 2, pierce: 1 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01) },
    resources: { staminaRecovery: 1 },
    maxLevel: 5,
    statGrowth: {
      defense: { slash: 1 }
    },
    upgradeCosts: {
      2: { currency: 25, materials: { "leather": 2 } },
      3: { currency: 70, materials: { "leather": 2, "iron_ingot": 1 } }
    }
  },
  "leather_leggings": {
    id: "leather_leggings",
    name: "Leather Leggings",
    slot: "legs",
    type: "armor",
    description: "Thick leather chaps.",
    value: 250,
    icon: { col: 2, row: 3 },
    tier: 1,
    defense: { blunt: 2, slash: 3, pierce: 2 },
    resistance: { ...perPhysType(0.02), ...perMagicType(0.01) },
    resources: { staminaRecovery: 1 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 1 }
    },
    upgradeCosts: {
      2: { currency: 50, materials: { "leather": 2 } },
      3: { currency: 130, materials: { "leather": 4, "iron_ingot": 1 } }
    }
  },
  "leather_boots": {
    id: "leather_boots",
    name: "Leather Boots",
    slot: "feet",
    type: "armor",
    description: "Sturdy leather boots with good grip.",
    value: 180,
    icon: { col: 2, row: 4 },
    tier: 1,
    defense: { blunt: 1, slash: 2, pierce: 1 },
    resistance: { ...perPhysType(0.01), ...perMagicType(0.01) },
    combat: { speed: 1 },
    maxLevel: 5,
    statGrowth: {
      defense: { pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 35, materials: { "leather": 2 } },
      3: { currency: 100, materials: { "leather": 2, "iron_ingot": 1 } }
    }
  },

  // --- IRON ARMOR SET ---
  "iron_helmet": {
    id: "iron_helmet",
    name: "Iron Helmet",
    slot: "head",
    type: "armor",
    description: "A heavy iron helm that protects the skull.",
    value: 225,
    icon: { col: 3, row: 0 },
    tier: 1,
    defense: { blunt: 2, slash: 3, pierce: 2 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.01) },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 2, pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 100, materials: { "iron_ingot": 2, "leather": 1 } },
      3: { currency: 250, materials: { "iron_ingot": 3, "leather": 2 } }
    }
  },
  "iron_armor": {
    id: "iron_armor",
    name: "Iron Armor",
    slot: "torso",
    type: "armor",
    description: "Heavy iron plates that offer excellent defense.",
    value: 600,
    icon: { col: 3, row: 1 },
    tier: 1,
    grantedAbilities: ["bolster"],
    abilityUnlocks: {},   // (Bolster comes with the armor itself, at level 1)
    defense: { blunt: 5, slash: 6, pierce: 5 },
    resistance: { ...perPhysType(0.05), ...perMagicType(0.01) },
    combat: { speed: -2 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 2, slash: 2, pierce: 2 }
    },
    upgradeCosts: {
      2: { currency: 200, materials: { "iron_ingot": 3, "leather": 2 } },
      3: { currency: 500, materials: { "iron_ingot": 6, "leather": 3 } }
    }
  },
  "iron_gauntlets": {
    id: "iron_gauntlets",
    name: "Iron Gauntlets",
    slot: "arms",
    type: "armor",
    description: "Plated gloves. Heavy but highly protective.",
    value: 180,
    icon: { col: 3, row: 2 },
    tier: 1,
    defense: { blunt: 2, slash: 2, pierce: 2 },
    resistance: { ...perPhysType(0.02) },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 1, pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 80, materials: { "iron_ingot": 2, "leather": 1 } },
      3: { currency: 200, materials: { "iron_ingot": 2, "leather": 2 } }
    }
  },
  "iron_greaves": {
    id: "iron_greaves",
    name: "Iron Greaves",
    slot: "legs",
    type: "armor",
    description: "Solid iron leg guards.",
    value: 375,
    icon: { col: 3, row: 3 },
    tier: 1,
    defense: { blunt: 3, slash: 4, pierce: 3 },
    resistance: { ...perPhysType(0.03), ...perMagicType(0.01) },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 2, pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 150, materials: { "iron_ingot": 2, "leather": 2 } },
      3: { currency: 350, materials: { "iron_ingot": 5, "leather": 2 } }
    }
  },
  "iron_boots": {
    id: "iron_boots",
    name: "Iron Boots",
    slot: "feet",
    type: "armor",
    description: "Heavy iron-shod boots.",
    value: 270,
    icon: { col: 3, row: 4 },
    tier: 1,
    defense: { blunt: 2, slash: 2, pierce: 2 },
    resistance: { ...perPhysType(0.02) },
    combat: { speed: -1 },
    maxLevel: 5,
    statGrowth: {
      defense: { blunt: 1, slash: 1, pierce: 1 }
    },
    upgradeCosts: {
      2: { currency: 90, materials: { "iron_ingot": 2, "leather": 1 } },
      3: { currency: 220, materials: { "iron_ingot": 3, "leather": 2 } }
    }
  },

  // --- MATERIALS ---
  "soft_wood": {
    id: "soft_wood",
    name: "Soft Wood",
    type: "material",
    description: "A piece of soft, easily workable wood.",
    value: 5,
    icon: { col: 0, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "hard_wood": {
    id: "hard_wood",
    name: "Hard Wood",
    type: "material",
    description: "Dense, durable wood ideal for tool handles and weapons.",
    value: 10,
    icon: { col: 1, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "stone": {
    id: "stone",
    name: "Stone",
    type: "material",
    description: "A rough stone.",
    value: 3,
    icon: { col: 5, row: 2 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "flint": {
    id: "flint",
    name: "Flint",
    type: "material",
    description: "A sharp, sparking stone.",
    value: 5,
    icon: { col: 2, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "bone": {
    id: "bone",
    name: "Bone",
    type: "material",
    description: "A sturdy, bleached bone.",
    value: 4,
    icon: { col: 2, row: 2 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "sand": {
    id: "sand",
    name: "Sand",
    type: "material",
    description: "Fine, gritty sand.",
    value: 2,
    icon: { col: 1, row: 2 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "leather": {
    id: "leather",
    name: "Leather",
    type: "material",
    description: "Hide treated with tannin.",
    value: 12,
    icon: { col: 3, row: 0 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "fur": {
    id: "fur",
    name: "Fur",
    type: "material",
    description: "A warm, thick animal pelt.",
    value: 7,
    icon: { col: 3, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "cotton": {
    id: "cotton",
    name: "Cotton",
    type: "material",
    description: "Fluffy raw cotton, ready to be spun.",
    value: 5,
    icon: { col: 4, row: 0 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "linen": {
    id: "linen",
    name: "Linen",
    type: "material",
    description: "Strong cloth woven from refined fibers.",
    value: 10,
    icon: { col: 4, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "wheat": {
    id: "wheat",
    name: "Wheat",
    type: "material",
    description: "A golden sheaf of harvested wheat.",
    value: 4,
    icon: { col: 3, row: 2 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "salt": {
    id: "salt",
    name: "Salt",
    type: "material",
    description: "Coarse rock salt, useful for preserving and alchemy.",
    value: 6,
    icon: { col: 4, row: 2 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "coal": {
    id: "coal",
    name: "Coal",
    type: "material",
    description: "A combustible black rock used for forging.",
    value: 7,
    icon: { col: 2, row: 0 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "iron_ore": {
    id: "iron_ore",
    name: "Iron Ore",
    type: "material",
    description: "Unrefined iron. Needs to be smelted.",
    value: 12,
    icon: { col: 5, row: 0 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "iron_ingot": {
    id: "iron_ingot",
    name: "Iron Ingot",
    type: "material",
    description: "A solid ingot of iron.",
    value: 30,
    icon: { col: 5, row: 1 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "copper_ore": {
    id: "copper_ore",
    name: "Copper Ore",
    type: "material",
    description: "Unrefined copper. Highly conductive.",
    value: 6,
    icon: { col: 6, row: 0 },
    stackable: true,
    maxStack: MAX_STACK
  },
  "tin_ore": {
    id: "tin_ore",
    name: "Tin Ore",
    type: "material",
    description: "Unrefined tin. Soft and silvery.",
    value: 6,
    icon: { col: 7, row: 0 },            // was (3,2), the wheat sheaf
    stackable: true,
    maxStack: MAX_STACK
  },
  "copper_ingot": {
    id: "copper_ingot",
    name: "Copper Ingot",
    type: "material",
    description: "A solid ingot of refined copper. Highly conductive.",
    value: 16,
    icon: { col: 6, row: 1 },            // was (5,2), the grey stone
    stackable: true,
    maxStack: MAX_STACK
  },
  "bronze_ingot": {
    id: "bronze_ingot",
    name: "Bronze Ingot",
    type: "material",
    description: "A heavy, golden-colored alloy ingot.",
    value: 32,
    icon: { col: 9, row: 1 },            // was (6,2), an empty cell. The sprite was also cut across cells 9/10: fixed in materials.png
    stackable: true,
    maxStack: MAX_STACK
  },
  // Iron worked hot with coal until it takes the carbon: harder and keeps an edge. Weapons need it for their last two upgrades.
  "steel_ingot": {
    id: "steel_ingot",
    name: "Steel Ingot",
    type: "material",
    description: "Iron folded with coal in a hot forge. Harder than iron, and it holds an edge.",
    value: 75,
    icon: { col: 7, row: 1 },            // the dark blue-grey ingot on materials.png, unused until now
    stackable: true,
    maxStack: MAX_STACK
  },
  "meteorite": {
    id: "meteorite",
    name: "Fallen Meteorite",
    type: "material",
    description: "A strange, jagged stone fallen from the heavens. It pulses with a faint, otherworldly glow. Staring into it for too long makes your own thoughts feel loud and unfamiliar.",
    value: 1250,
    icon: { col: 3, row: 1 },            // the cratered stone on the CONSUMABLES sheet (assets/icons/consumables.png), though it is a material
    iconSheet: "consumables",            // (iconSheet: which sheet its icon is on, whatever its type says)
                                         // (also a Kurtus Brew ingredient). The stone the Darius quest needs is its own item: grave_meteorite, below.
    usable: true,                        // "Use" in the item menu, on the character viewed: frees a shackled one (see CorruptionSystem). Spent when it works.
    useAbility: "meteorite_unshackle",
    usability: ['overworld'],
    noHotbar: true,                      // the menu only: not something to fire off by key
    stackable: false,
    maxStack: 1
  },
  // UNIQUE QUEST ITEM: the stone dug up at the marked grave (story/encounters/oldGravestone.js his_stone), one in the world. Encounters check
  // for it with { type: "has_item", itemId: "grave_meteorite" } and take it with REMOVE_ITEM: offered at the altar (mysteriousAltar.js) or
  // given to the hooded man (hoodedStranger.js waiting_shackled8_3). It has no Use, and cannot be dropped or sold, so the quest cannot lose it.
  "grave_meteorite": {
    id: "grave_meteorite",
    name: "Glowing Meteorite",
    type: "material",
    description: "A fist-sized stone from the marked grave, wrapped in an old soldier's cloak. It glows faintly, warm as a living hand, and hums softly when held. The hooded man will want to see it.",
    value: 0,
    icon: { col: 3, row: 1 },            // the cratered stone, like the Fallen Meteorite (consumables sheet)
    iconSheet: "consumables",
    questItem: true,
    unique: true,
    noHotbar: true,
    stackable: false,
    maxStack: 1
  },
  // QUEST ITEM: found in the sand cave the tracks from the desert fort lead to (story/encounters/codeyCape.js); handed in to the hooded man (codey_cape)
  "codey_cape_scrap": {
    id: "codey_cape_scrap",
    name: "Torn Black Cloth",
    type: "material",
    description: "A strip torn from a black cape, stiff with dried blood. Someone will want to see it.",
    value: 0,
    icon: { sheet: "iconCodeyCape", col: 0, row: 0, size: 64 },
    questItem: true,
    stackable: false,
    maxStack: 1
  },
  // QUEST ITEM: off the Poacher's Nightmare ("What the Forest Keeps", questDefinitions.js `find`); it goes onto Ignacio Cuervo's rack (story/encounters/story/headhunter.js)
  "nightmare_skull": {
    id: "nightmare_skull",
    name: "The Nightmare's Skull",
    type: "material",
    description: "The stag's skull the Poacher's Nightmare wore for a face, antlers and all. It is heavier than bone should be. There is a hook for it on Ignacio Cuervo's rack.",
    value: 0,
    icon: { sheet: "iconNightmareHead", col: 0, row: 0, size: 64 },
    questItem: true,
    stackable: false,
    maxStack: 1
  },
  // QUEST ITEM: on one of the two magic addicts ("Sparks of the Mad", questDefinitions.js `find`); shown to the hooded man (hoodedStranger.js turnin_shackled3)
  "kill_orders": {
    id: "kill_orders",
    name: "Bloodied Orders",
    type: "material",
    description: "Taken from a dead magic addict, in a hand far steadier than theirs: \"A man in a hood keeps a workshop on the plains. Find him. Kill him.\" The hooded man will want to see it.",
    value: 0,
    icon: { sheet: "iconKillOrders", col: 0, row: 0, size: 64 },
    questItem: true,
    stackable: false,
    maxStack: 1
  },
  // the shopkeeper's: his brother died with his arms round them ("Never Late": story/encounters/ruinedCarriage.js, crazedShopkeeper.js)
  "magic_tonics": {
    id: "magic_tonics",
    name: "Crate of Magic Tonics",
    type: "material",
    description: "Violet bottles packed in straw and a dead man's coat. Not one of them is broken. The shopkeeper will want to count them.",
    value: 0,
    icon: { sheet: "iconMagicTonics", col: 0, row: 0, size: 64 },
    questItem: true,
    stackable: false,
    maxStack: 1
  },
  "plant_fibers": {
    id: "plant_fibers",
    name: "Plant Fibers",
    type: "material",
    description: "Tough fibers extracted from wild stalks like stinging nettle, perfect for hand-twisting into basic reverse-wrap cordage.",
    value: 3,
    icon: { col: 0, row: 3 },
    stackable: true,
    maxStack: MAX_STACK
  },

  "choking_nettle": {
    id: "choking_nettle",
    name: "Choking Nettle",
    type: "material",
    description: "A tall nettle with saw-toothed leaves and fine, pale hairs. Where it stings, the throat begins to close. Boiled down it is a poison. Strained, it is the cure for one.",
    value: 6,
    icon: { col: 1, row: 3 },
    stackable: true,
    maxStack: MAX_STACK
  },

  // --- CONSUMABLES ---
  "healing_herb": {
    id: "healing_herb",
    name: "Healing Herb",
    type: "consumable",
    description: "A simple herb that can be used to treat minor wounds. Restores a tenth of your health.",
    value: 6,
    icon: { col: 0, row: 0 },
    useAbility: "minor_heal",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "invigorating_herb": {
    id: "invigorating_herb",
    name: "Invigorating Herb",
    type: "consumable",
    description: "A refreshing herb that can be used to restore stamina. Restores a tenth of your stamina.",
    value: 6,
    icon: { col: 1, row: 0 },
    useAbility: "minor_recover",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "illuminating_herb": {
    id: "illuminating_herb",
    name: "Illuminating Herb",
    type: "consumable",
    description: "A refreshing herb that can be used to restore insight. Restores a tenth of your insight.",
    value: 6,
    icon: { col: 2, row: 0 },
    useAbility: "minor_channel",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "kurtus_brew": {
    id: "brew_of_madness",
    name: "Kurtus's Brew of Madness",
    type: "consumable",
    useAbility: "brew_of_madness",
    description: "Smells like ozone and bad decisions. Drops you to 1 HP. In a fight it leaves you Enraged: physical attack +50% for 10 turns. Drunk outside one, you forget the trait you gained last, good or bad.",
    icon: { col: 11, row: 1 },   // a sealed bottle of strange ale (its own cell: it used to borrow the invigorating tonic's jar)
    stackable: true,
    maxStack: MAX_STACK   // bottles pile up in one slot (without a maxStack every bottle took a slot of its own)
  },
  // Shmindolyn's Draught (Shmindolyn: a legend of the story, docs/story.md), a physician's rarest tincture: the drinker forgets the Insight rank they learned
  // last, and the corruption it cost them eases (AbilitySystem._world_forget_insight). Found in the ruined carriage on the plains (story/encounters/ruinedCarriage.js).
  // Used from the character's page, outside a fight; on someone who has learned nothing, or someone shackled, it does nothing and is kept. (Traits are
  // forgotten with Kurtus's Brew: the one gained last.)
  "shmindolyns_draught": {
    id: "shmindolyns_draught",
    name: "Shmindolyn's Draught",
    type: "consumable",
    description: "A frothing draught brewed to the recipe of Shmindolyn, a healer of legend: it tastes of honey and woodsmoke. The drinker forgets the Insight they learned last, and the corruption it cost them eases. It cannot reach someone already shackled.",
    value: 300,
    icon: { col: 10, row: 1 },   // a foaming tankard
    useAbility: "shmindolyns_draught",
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "healing_tonic": {
    id: "healing_tonic",
    name: "Healing Tonic",
    type: "consumable",
    description: "A concentrated, alchemically distilled brew. Restores half of your health in a single draught.",
    value: 60,
    icon: { col: 0, row: 1 },
    useAbility: "moderate_heal",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "invigorating_tonic": {
    id: "invigorating_tonic",
    name: "Invigorating Tonic",
    type: "consumable",
    description: "A potent draft that forcefully stimulates the heart. Restores half of your stamina.",
    value: 60,
    icon: { col: 1, row: 1 },
    useAbility: "moderate_recover",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "illuminating_tonic": {
    id: "illuminating_tonic",
    name: "Illuminating Tonic",
    type: "consumable",
    description: "A glowing elixir that abruptly sharpens the senses and clears the mind. Restores half of your insight.",
    value: 60,
    icon: { col: 2, row: 1 },
    useAbility: "moderate_channel",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },

  // --- Status cures: each removes ONE status from the character it is used on (and is only spent if there was something to cure). Icons: consumables sheet cells (7,1) (8,1) (9,1).
  "bandage": {
    id: "bandage",
    name: "Bandage",
    type: "consumable",
    description: "A clean roll of cloth pressed hard over a wound. Stops bleeding and closes the wound a little.",
    value: 8,
    icon: { col: 7, row: 1 },
    useAbility: "item_bandage",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "antidote": {
    id: "antidote",
    name: "Antidote",
    type: "consumable",
    description: "A bitter golden draught that drives venom out of the blood. Cures poison and restores a little health.",
    value: 12,
    icon: { col: 5, row: 1 },
    useAbility: "item_antidote",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "aloe": {
    id: "aloe",
    name: "Aloe",
    type: "consumable",
    description: "A fleshy leaf full of cool gel that soothes scorched skin. Cures burns and restores a little health. Grows wild in the desert.",
    value: 6,
    icon: { col: 8, row: 1 },
    useAbility: "item_aloe",
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },

  // Key item: has no use ability, so it can't be used from a menu. Encounters check for it (has_item) and consume it (REMOVE_ITEM).
  // The icon cell (7, 0) is an unused slot on the item sheet; point it at the real key art.
  "small_iron_key": {
    id: "small_iron_key",
    name: "Small Iron Key",
    type: "consumable",
    description: "A small, rust-flecked iron key. It looks like it would fit the lock of a sturdy chest.",
    value: 25,
    icon: { col: 6, row: 0 },
    usability: [],
    stackable: true,
    maxStack: MAX_STACK
  },
  // QUEST ITEM, same pattern as the small iron key: no useAbility and nothing to use, so it just sits in the bag until an encounter asks for it
  // ({ type: "has_item", itemId: "large_iron_key" } as a condition, REMOVE_ITEM to spend it).
  "large_iron_key": {
    id: "large_iron_key",
    name: "Large Iron Key",
    type: "consumable",
    description: "A heavy, pitted iron key as long as a hand. Whatever it opens was built to keep something in, or someone out.",
    value: 25,
    icon: { col: 6, row: 1 },            // consumables.png
    usability: [],
    stackable: true,
    maxStack: MAX_STACK
  },
  "torch": {
    id: "torch",
    name: "Torch",
    type: "consumable",
    description: "A pitch-soaked brand. Lit, it burns for 8 hours and throws a wide, warm orange light around you.",
    value: 30,
    icon: { col: 5, row: 0 },            // consumables.png
    useAbility: "torchlight",            // what makes it usable from the item menu AND placeable on the hotbar (the light itself is defined by that ability)
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "escape_rope": {
    id: "escape_rope",
    name: "Escape Rope",
    type: "consumable",
    description: "A coil of waxed rope that plays out behind you as you go in. Pull it, and you are hauled back out to the entrance of the cave or building you are in. Does nothing outside.",
    value: 125,
    icon: { col: 9, row: 0 },            // consumables.png
    useAbility: "escape_rope",           // usable from the item menu AND placeable on the hotbar (the effect is defined by that ability)
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "interior_map": {
    id: "interior_map",
    name: "Interior Map",
    type: "consumable",
    description: "A hand-drawn plan of the place you are standing in. Unfold it inside a cave or building and its layout shows on your minimap until you leave. It is used up. Does nothing outside.",
    value: 200,
    icon: { col: 11, row: 0 },           // consumables.png
    useAbility: "read_interior_map",     // usable from the item menu AND placeable on the hotbar (the effect is defined by that ability)
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "bedroll": {
    id: "bedroll",
    name: "Bedroll",
    type: "consumable",
    description: "A rolled-up blanket and a bit of oilcloth. Spread it out to sleep for twelve hours. It wears out and is used up each time.",
    value: 150,
    icon: { col: 10, row: 0 },           // consumables.png
    useAbility: "use_bedroll",           // fades out and moves the clock twelve hours (the hours are in that ability); no encounter
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },

  "waypoint": {
    id: "waypoint",
    name: "Waypoint",
    type: "consumable",
    description: "A cairn, a pole and a bundle of tattered cloth, rolled up for the road. Plant it on the ground in front of you and it unfurls in the colours of your people, standing there for good: open the world map and fast travel back to it, for a price in coins and a stretch of time that grow with the distance. Cannot be planted indoors.",
    value: 900,
    icon: { col: 9, row: 1 },            // consumables.png
    useAbility: "place_waypoint",        // usable from the item menu AND placeable on the hotbar (the effect is defined by that ability)
    usability: ['overworld'],
    stackable: true,
    maxStack: MAX_STACK
  },

  // --- COMBAT ITEMS (thrown or set in a fight; each spends one when used) ---
  // usability is only a note: what decides it is the context of the ability (battle-only for a thrown knife, both for the bear trap).
  "throwing_knife": {
    id: "throwing_knife",
    name: "Throwing Knife",
    type: "consumable",
    description: "A balanced blade made for throwing. Used in battle; it is not recovered.",
    value: 40,
    icon: { col: 7, row: 0 },            // consumables.png
    useAbility: "item_throwing_knife",
    usability: ['battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "poison_throwing_knife": {
    id: "poison_throwing_knife",
    name: "Poison Throwing Knife",
    type: "consumable",
    description: "A throwing knife coated in boiled choking nettle. It hits lightly, but the poison keeps working. Used in battle.",
    value: 100,
    icon: { col: 8, row: 0 },            // consumables.png
    useAbility: "item_poison_knife",
    usability: ['battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "bear_trap": {
    id: "bear_trap",
    name: "Bear Trap",
    type: "consumable",
    description: "Heavy iron jaws on a spring. Set it, in battle or before one, and the next enemy to strike you in melee is bitten and held fast.",
    value: 150,
    icon: { col: 3, row: 0 },            // consumables.png
    useAbility: "item_bear_trap",        // usable from the item menu, in battle, and from the hotbar
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },
  "smoke_bomb": {
    id: "smoke_bomb",
    name: "Smoke Bomb",
    type: "consumable",
    description: "A packed shell of charcoal and sand with a short fuse. In battle it fills the air with thick smoke, making one ally much harder to hit for 3 turns. Set off on the overworld, the smoke hides the whole party for 4 hours: no random battles (story encounters still find you).",
    value: 75,
    icon: { col: 4, row: 1 },            // PLACEHOLDER (empty cell): no smoke bomb art on assets/icons/consumables.png yet
    useAbility: "item_smoke_bomb",       // usable in battle, from the item menu and from the hotbar (the overworld effect is in that ability)
    usability: ['overworld', 'battle'],
    stackable: true,
    maxStack: MAX_STACK
  },

  // --- RARE ACCESSORIES ---
  // Rare drops (lootTableDefinitions.js). `wornBy` says who can wear one (shared/items/equipRules.js): 'humanoid' (people), or 'medium_beast'
  // (a dog, a wolf, a snow leopard: an animal companion of that size). Icons: row 6 of the armor sheet, placeholders (tools/art/accessoryIcons.py).
  "elbow_blade": {
    id: "elbow_blade", name: "Elbow Blade", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A leather bracer with a short, hooked blade riding along the forearm, edge out past the elbow. A sand stalker's last surprise.",
    value: 220, icon: { col: 0, row: 6 },
    attack: { slash: 3 }, combat: { critChance: 0.05 },
    grantedAbilities: ["quick_stab"]
  },
  "panzerian_spring_inserts": {
    id: "panzerian_spring_inserts", name: "Panzerian Spring Inserts", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Steel coil springs set into iron plates, made to be fitted into a pair of boots. Panzerian officers leapt walls with these.",
    value: 300, icon: { col: 1, row: 6 },
    combat: { speed: 2, evasion: 3 },   // (evasion counts from 100: +3%)
    grantedAbilities: ["leaping_slash"]
  },
  "panzerkamfer_saddle": {
    id: "panzerkamfer_saddle", name: "Panzerkamfer Saddle", slot: "accessory", type: "accessory", wornBy: "medium_beast", rarity: "rare",
    description: "A war beast's saddle of iron plate over thick leather, cut down to fit a smaller animal. Only a dog, a wolf or a leopard can bear it.",
    value: 320, icon: { col: 2, row: 6 },
    resources: { maxHp: 25 },
    defense: { slash: 3, pierce: 3, blunt: 2 },
    resistance: { ice: 0.2 }
  },
  "nobles_ring": {
    id: "nobles_ring", name: "Noble's Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A gold signet ring set with a blue stone. Whoever wore it was taught to think before they spoke.",
    value: 350, icon: { col: 3, row: 6 },
    attributes: { intelligence: 4 },
    resources: { maxInsight: 10 }
  },
  "madmans_tooth_necklace": {
    id: "madmans_tooth_necklace", name: "Madman's Tooth Necklace", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Crooked teeth strung on a greasy cord. Not all of them are human. Wear it, and people give you room.",
    value: 160, icon: { col: 4, row: 6 },
    attributes: { strength: 2 }, combat: { critChance: 0.08 },
    grantedAbilities: ["intimidate"]
  },
  "jar_of_shifting_sands": {
    id: "jar_of_shifting_sands", name: "Jar of Shifting Sands", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A corked glass jar of desert sand that never settles. Hold it up to your eye and the room seems to slide aside.",
    value: 280, icon: { col: 5, row: 6 },
    attributes: { attunement: 2 }, combat: { evasion: 5 },
    resistance: { earth: 0.2, wind: 0.2 }
  },
  "quiver": {
    id: "quiver", name: "Quiver", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A well-worn leather quiver, still holding a few good arrows. Every shot comes quicker from a quiver than from a belt.",
    value: 180, icon: { col: 6, row: 6 },
    attributes: { dexterity: 2 }, attack: { pierce: 4 }
  },
  "grim_stag_antler": {
    id: "grim_stag_antler", name: "Grim Stag's Antler", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A pale, branching antler from a grim stag, its base wrapped in a leather thong. Whoever carries it stands a little steadier.",
    value: 200, icon: { col: 7, row: 6 },
    attributes: { vigor: 2 }, attack: { blunt: 3 }
  },

  "royal_guards_signet": {
    id: "royal_guards_signet", name: "Royal Guard's Signet", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A heavy iron signet stamped with the crest of the Royal Guard of Altus. Its wearer swore to stand between the king and harm.",
    value: 320, icon: { col: 8, row: 6 },
    attributes: { vigor: 2 },
    defense: { slash: 2, pierce: 2, blunt: 2 }
  },
  "namuh_charm": {
    id: "namuh_charm", name: "Namuh Charm", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Braided cord, river stones, a sliver of dark wood and two black feathers, made by hand: a gift from the family of a Namuh nightblade, to find their way home.",
    value: 260, icon: { col: 9, row: 6 },
    attributes: { dexterity: 2 }, combat: { evasion: 4 },
    resistance: { dark: 0.2 }
  },

  // --- ELEMENTAL RINGS ---
  // A little attack in their element, and a small chance that a damaging hit on an enemy puts the element's status on it (`hitStatus`, read with the
  // weapon enchantments' in items/enchantments.js enchantmentStatuses: the same roll as an ability's own chance of that status). Poison goes with
  // earth, as the Venomous enchantment does. Icons: row 6 of the armor sheet from column 10 (tools/art/ringIcons.py, PixelLab).
  "poisonous_ring": {
    id: "poisonous_ring", name: "Poisonous Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A tarnished bronze band round a sickly green stone that is always wet. Earth attack +3, and hits on an enemy have a 12% chance to poison it.",
    value: 240, icon: { col: 10, row: 6 },
    attack: { earth: 3 },
    hitStatus: { status: "poison", chance: 0.12, duration: 3 }
  },
  "burning_ring": {
    id: "burning_ring", name: "Burning Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Blackened iron round an ember that never goes out. Warm to wear. Fire attack +3, and hits on an enemy have a 10% chance to burn it.",
    value: 240, icon: { col: 11, row: 6 },
    attack: { fire: 3 },
    hitStatus: { status: "burn", chance: 0.10, duration: 3 }
  },
  "frozen_ring": {
    id: "frozen_ring", name: "Frozen Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "A silver band rimed with frost that no fire melts, set with a shard of blue ice. Ice attack +3, and hits on an enemy have a 6% chance to freeze it.",
    value: 260, icon: { col: 12, row: 6 },
    attack: { ice: 3 },
    hitStatus: { status: "frozen", chance: 0.06, duration: 2 }
  },
  "gusting_ring": {
    id: "gusting_ring", name: "Gusting Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Pale silver cut with curling lines, and a moonstone that hums when the wind blows. Wind attack +3, and hits on an enemy have an 8% chance to knock it down.",
    value: 250, icon: { col: 13, row: 6 },
    attack: { wind: 3 },
    hitStatus: { status: "knocked_down", chance: 0.08, duration: 1 }
  },
  "shocking_ring": {
    id: "shocking_ring", name: "Shocking Ring", slot: "accessory", type: "accessory", wornBy: "humanoid", rarity: "rare",
    description: "Dark steel round a yellow stone that snaps at the fingers that touch it. Lightning attack +3, and hits on an enemy have an 8% chance to paralyze it.",
    value: 260, icon: { col: 14, row: 6 },
    attack: { lightning: 3 },
    hitStatus: { status: "paralyzed", chance: 0.08, duration: 2 }
  },

  // --- AMMO ---
  // Bundles of arrows for the ammo slot, stacked (up to 50 in the slot). They change the bow's Loose Arrow (items/ammo.js: `ammo` says how), and
  // each shot of it in a fight spends one; crafted in tens (craftingRecipeDefinitions.js). Icons: row 1 of
  // the weapons sheet from column 9 (tools/art/ammoIcons.py, PixelLab). Balance: bodkins are the most damage; fire and frost a little less
  // pierce and a blow of their own (flat armour eats a small one: it has to be worth something after it), and a status.
  "hunting_arrows": {
    id: "hunting_arrows", name: "Hunting Arrows", slot: "ammo", type: "ammo", rarity: "common", stackable: true, maxStack: MAX_STACK,
    description: "Straight ash shafts with plain iron points, fletched with goose feathers. Better made than whatever was to hand. Loose Arrow: a little harder and truer. One is spent each shot.",
    value: 30, icon: { col: 9, row: 1 },
    ammo: { power: 0.15, accuracy: 0.02, battleMessage: "{user} looses a hunting arrow at {target}!" }
  },
  "broadhead_arrows": {
    id: "broadhead_arrows", name: "Broadhead Arrows", slot: "ammo", type: "ammo", rarity: "uncommon", stackable: true, maxStack: MAX_STACK,
    description: "Wide, barbed steel heads that open a wound and keep it open. Loose Arrow: a little harder, and often leaves the target bleeding. One is spent each shot.",
    value: 60, icon: { col: 10, row: 1 },
    ammo: { power: 0.1, statusEffects: [{ id: "bleed", chance: 0.35, duration: 3 }], battleMessage: "{user} looses a broadhead arrow at {target}!" }
  },
  "bodkin_arrows": {
    id: "bodkin_arrows", name: "Bodkin Arrows", slot: "ammo", type: "ammo", rarity: "uncommon", stackable: true, maxStack: MAX_STACK,
    description: "Long, narrow steel points made to punch through mail. Loose Arrow: hits much harder. One is spent each shot.",
    value: 70, icon: { col: 11, row: 1 },
    ammo: { power: 0.25, battleMessage: "{user} looses a bodkin arrow at {target}!" }
  },
  "fire_arrows": {
    id: "fire_arrows", name: "Fire Arrows", slot: "ammo", type: "ammo", rarity: "uncommon", stackable: true, maxStack: MAX_STACK,
    description: "Heads wrapped in pitch-soaked cloth, lit as they are nocked. Loose Arrow: the flames burn as well, and may set the target alight. One is spent each shot.",
    value: 90, icon: { col: 12, row: 1 },
    ammo: { power: -0.1, extra: [{ damageType: "fire", attackType: "pierce", power: 0.35 }], statusEffects: [{ id: "burn", chance: 0.3, duration: 3 }], battleMessage: "{user} looses a burning arrow at {target}!" }
  },
  "venom_arrows": {
    id: "venom_arrows", name: "Poison Arrows", slot: "ammo", type: "ammo", rarity: "uncommon", stackable: true, maxStack: MAX_STACK,
    description: "Iron points dipped in boiled choking nettle, a green poison that never quite dries. Loose Arrow: often poisons the target. One is spent each shot.",
    value: 80, icon: { col: 13, row: 1 },
    ammo: { statusEffects: [{ id: "poison", chance: 0.45, duration: 3 }], battleMessage: "{user} looses a poisoned arrow at {target}!" }
  },
  "frost_arrows": {
    id: "frost_arrows", name: "Frost Arrows", slot: "ammo", type: "ammo", rarity: "rare", stackable: true, maxStack: MAX_STACK,
    description: "Points of pale blue ice that do not melt, rimed with frost. Loose Arrow: the cold bites as well, and may slow the target. One is spent each shot.",
    value: 110, icon: { col: 14, row: 1 },
    ammo: { power: -0.1, extra: [{ damageType: "ice", attackType: "pierce", power: 0.3 }], statusEffects: [{ id: "slowed", chance: 0.35, duration: 2 }], battleMessage: "{user} looses a frost arrow at {target}!" }
  },

  // --- ACCESSORIES ---
  "artifact_of_the_dev": {
    id: "artifact_of_the_dev",
    name: "Artifact of the Developer",
    slot: "accessory",
    type: "accessory",
    description: "A testing artifact that buffs EVERYTHING.",
    value: 9999,
    icon: { col: 0, row: 5 },
    // Testing only: grants EVERY ability in abilityDefinitions.js, including the ones you add later (the list is read from there, so it never goes stale).
    grantedAbilities: Object.keys(AbilityDefinitions),
    attributes: { vigor: 10, strength: 10, dexterity: 10, intelligence: 10, attunement: 10 },
    resources: { maxHp: 100, maxStamina: 50, maxInsight: 50, hpRecovery: 10, staminaRecovery: 20, insightRecovery: 5 },
    attack: { blunt: 5, slash: 5, pierce: 5, fire: 5, ice: 5, lightning: 5, arcane: 5 },
    defense: { blunt: 5, slash: 5, pierce: 5 },
    resistance: { fire: 1.0, ice: 1.0, lightning: 1.0, arcane: 1.0 },
    combat: { critChance: 0.10, critMultiplier: 0.50, evasion: 1, corruption: 2, speed: 5 }
  }
};

/* The recipes, as sheets of parchment to find and read (items/recipes.js): one for each that not everyone knows, its id the recipe's own. What it is worth goes by
   what it makes. Icons: what it makes, drawn on the sheet (tools/art/recipeIcons.py: 10 to a row, in this order). */
LOCKED_RECIPES.forEach((recipe, i) => {
  const made = ItemDefinitions[recipe.outputItemId];
  ItemDefinitions[recipe.id] = {
    id: recipe.id, name: `Recipe: ${made.name}`, type: "consumable", rarity: "uncommon",
    description: `A sheet of parchment, much folded: how to make this, step by step: ${made.name}. Read it and your party can make it from then on.`,
    value: Math.max(40, Math.min(350, Math.round((made.value || 40) / 5 * 2) * 5)),
    icon: { col: i % 10, row: Math.floor(i / 10) }, iconSheet: "recipes",
    useAbility: "read_recipe", usability: ["overworld"], stackable: true, maxStack: MAX_STACK
  };
});
