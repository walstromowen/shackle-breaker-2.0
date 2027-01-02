/* Armour costs the same for every kind in the same slot (ARMOR_COST: the main material, and what binds it): an iron cuirass is 7 iron ingots
   and 3 fur, a leather chest piece 7 leather and 3 fur, a cloth robe 7 linen and 3 cotton. ARMOR_MATERIALS[kind][slot] is a recipe's materials. */
export const ARMOR_COST = { torso: [7, 3], legs: [5, 2], head: [4, 2], feet: [4, 2], arms: [3, 2] };
export const ARMOR_KINDS = { iron: ['iron_ingot', 'fur'], leather: ['leather', 'fur'], cloth: ['linen', 'cotton'] };
export const ARMOR_MATERIALS = Object.fromEntries(Object.entries(ARMOR_KINDS).map(([kind, [main, bind]]) =>
    [kind, Object.fromEntries(Object.entries(ARMOR_COST).map(([slot, [a, b]]) => [slot, { [main]: a, [bind]: b }]))]));

/* What everyone knows how to make. Every other recipe is `locked` (set at the foot of this file) until someone in the party reads it: the item of the
   same id, a sheet of parchment (itemDefinitions.js, items/recipes.js). */
export const KNOWN_RECIPES = ['recipe_healing_tonic', 'recipe_invigorating_tonic', 'recipe_illuminating_tonic', 'recipe_torch', 'recipe_hunting_arrows', 'recipe_waypoint', 'recipe_bedroll'];

// Weapons cost about twice the ingots and wood they once did: a good blade is something to find (or salvage for its metal), not a cheap
// craft (see items/salvage.js).
export const craftingRecipeDefinitions = {
  // --- GEAR RECIPES ---
  "recipe_shortsword": {
    id: "recipe_shortsword",
    outputItemId: "shortsword",
    station: "anvil",
    materials: {
      "iron_ingot": 6,   // the blade
      "hard_wood": 2,   // the hilt
      "leather": 2   // the grip
    }
  },
  "recipe_spear": {
    id: "recipe_spear",
    outputItemId: "spear",
    station: "anvil",
    materials: {
      "hard_wood": 5,   // the shaft
      "iron_ingot": 3,   // the spearhead
      "plant_fibers": 4   // binds the head
    }
  },
  "recipe_dagger": {
    id: "recipe_dagger",
    outputItemId: "dagger",
    station: "anvil",
    materials: {
      "iron_ingot": 3,   // the blade
      "leather": 2   // the grip
    }
  },
  "recipe_handaxe": {
    id: "recipe_handaxe",
    outputItemId: "handaxe",
    station: "anvil",
    materials: {
      "iron_ingot": 4,   // the head
      "hard_wood": 3,   // the haft
      "plant_fibers": 3   // binds head to haft
    }
  },
  "recipe_pickaxe": {
    id: "recipe_pickaxe",
    outputItemId: "pickaxe",
    station: "anvil",
    materials: {
      "stone": 4,   // the head (a stone head, as its description says)
      "hard_wood": 3,   // the haft
      "plant_fibers": 3   // lashing
    }
  },
  "recipe_shortbow": {
    id: "recipe_shortbow",
    outputItemId: "shortbow",
    station: "carpenters_bench",
    materials: {
      "hard_wood": 6,   // the stave
      "plant_fibers": 8,   // the bowstring
      "leather": 2   // the grip
    }
  },

  // --- MORE WEAPONS ---
  "recipe_quarterstaff": {
    id: "recipe_quarterstaff",
    outputItemId: "quarterstaff",
    station: "carpenters_bench",
    materials: {
      "hard_wood": 7,   // the pole
      "leather": 1   // the grip
    }
  },
  "recipe_crossbow": {
    id: "recipe_crossbow",
    outputItemId: "crossbow",
    station: "carpenters_bench",
    materials: {
      "hard_wood": 8,   // the stock and prod
      "iron_ingot": 3,   // the trigger and latch
      "plant_fibers": 6,   // the string
      "leather": 2   // the grip
    }
  },
  "recipe_warhammer": {
    id: "recipe_warhammer",
    outputItemId: "warhammer",
    station: "anvil",
    materials: {
      "iron_ingot": 8,   // the head
      "hard_wood": 4,   // the haft
      "leather": 2   // the grip
    }
  },
  "recipe_scythe": {
    id: "recipe_scythe",
    outputItemId: "scythe",
    station: "anvil",
    materials: {
      "iron_ingot": 5,   // the blade
      "hard_wood": 6,   // the snath
      "plant_fibers": 3   // binds blade to snath
    }
  },
  "recipe_glaive": {
    id: "recipe_glaive",
    outputItemId: "glaive",
    station: "anvil",
    materials: {
      "iron_ingot": 6,   // the blade
      "hard_wood": 7,   // the pole
      "leather": 2   // the grip
    }
  },
  "recipe_wooden_buckler": {
    id: "recipe_wooden_buckler",
    outputItemId: "wooden_buckler",
    station: "carpenters_bench",
    materials: {
      "hard_wood": 8,   // the boards
      "iron_ingot": 2,   // the boss
      "leather": 2   // the handle strap
    }
  },

  // --- CLOTH ARMOR (tailor's bench): linen, padded with cotton (the villages' crop fields grow it) ---
  "recipe_cloth_hood": {
    id: "recipe_cloth_hood",
    outputItemId: "cloth_hood",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.cloth.head
  },
  "recipe_cloth_robe": {
    id: "recipe_cloth_robe",
    outputItemId: "cloth_robe",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.cloth.torso
  },
  "recipe_cloth_gloves": {
    id: "recipe_cloth_gloves",
    outputItemId: "cloth_gloves",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.cloth.arms
  },
  "recipe_cloth_pants": {
    id: "recipe_cloth_pants",
    outputItemId: "cloth_pants",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.cloth.legs
  },
  "recipe_cloth_shoes": {
    id: "recipe_cloth_shoes",
    outputItemId: "cloth_shoes",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.cloth.feet
  },

  // --- LEATHER ARMOR (tailor's bench) ---
  "recipe_leather_helmet": {
    id: "recipe_leather_helmet",
    outputItemId: "leather_helmet",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.leather.head
  },
  "recipe_leather_armor": {
    id: "recipe_leather_armor",
    outputItemId: "leather_armor",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.leather.torso
  },
  "recipe_leather_bracers": {
    id: "recipe_leather_bracers",
    outputItemId: "leather_bracers",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.leather.arms
  },
  "recipe_leather_leggings": {
    id: "recipe_leather_leggings",
    outputItemId: "leather_leggings",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.leather.legs
  },
  "recipe_leather_boots": {
    id: "recipe_leather_boots",
    outputItemId: "leather_boots",
    station: "tailors_bench",
    materials: ARMOR_MATERIALS.leather.feet
  },

  "recipe_iron_helmet": {
    id: "recipe_iron_helmet",
    outputItemId: "iron_helmet",
    station: "anvil",
    materials: ARMOR_MATERIALS.iron.head
  },

  // --- IRON ARMOR (anvil; the helmet is above) ---
  "recipe_iron_armor": {
    id: "recipe_iron_armor",
    outputItemId: "iron_armor",
    station: "anvil",
    materials: ARMOR_MATERIALS.iron.torso
  },
  "recipe_iron_gauntlets": {
    id: "recipe_iron_gauntlets",
    outputItemId: "iron_gauntlets",
    station: "anvil",
    materials: ARMOR_MATERIALS.iron.arms
  },
  "recipe_iron_greaves": {
    id: "recipe_iron_greaves",
    outputItemId: "iron_greaves",
    station: "anvil",
    materials: ARMOR_MATERIALS.iron.legs
  },
  "recipe_iron_boots": {
    id: "recipe_iron_boots",
    outputItemId: "iron_boots",
    station: "anvil",
    materials: ARMOR_MATERIALS.iron.feet
  },

  // --- REFINING RECIPES (Materials to Materials) ---
  "recipe_iron_ingot": {
    id: "recipe_iron_ingot",
    outputItemId: "iron_ingot",
    station: "forge",
    materials: {
      "iron_ore": 2,
      "coal": 1
    }
  },
  "recipe_linen": {
    id: "recipe_linen",
    outputItemId: "linen",
    station: "tailors_bench",   // Renamed from weaving_loom
    materials: {
      "plant_fibers": 10   // woven into cloth
    }
  },
  "recipe_leather": {
    id: "recipe_leather",
    outputItemId: "leather",
    station: "tailors_bench",   // Moved from "any"
    materials: {
      "fur": 2,
      "salt": 1 // Salt used for curing/tanning the hide
    }
  },
  "recipe_copper_ingot": {
    id: "recipe_copper_ingot",
    outputItemId: "copper_ingot",
    station: "forge",
    materials: {
      "copper_ore": 2,
      "coal": 1
    }
  },
  "recipe_bronze_ingot": {
    id: "recipe_bronze_ingot",
    outputItemId: "bronze_ingot",
    station: "forge",
    materials: {
      "copper_ingot": 1,
      "tin_ore": 2,   // Now uses raw Tin Ore directly
      "coal": 1
    }
  },
  "recipe_steel_ingot": {
    id: "recipe_steel_ingot",
    outputItemId: "steel_ingot",
    station: "forge",
    materials: {
      "iron_ingot": 2,
      "coal": 2   // the carbon that makes it steel
    }
  },

  // --- CONSUMABLE RECIPES ---
  "recipe_torch": {
    id: "recipe_torch",
    outputItemId: "torch",
    station: "any",
    materials: {
      "soft_wood": 2,
      "plant_fibers": 2
    }
  },
  "recipe_healing_tonic": {
    id: "recipe_healing_tonic",
    outputItemId: "healing_tonic",
    station: "any",
    materials: {
      "healing_herb": 3,
      "bone": 2
    }
  },
  "recipe_invigorating_tonic": {
    id: "recipe_invigorating_tonic",
    outputItemId: "invigorating_tonic",
    station: "any",
    materials: {
      "invigorating_herb": 3,
      "bone": 2
    }
  },
  "recipe_illuminating_tonic": {
    id: "recipe_illuminating_tonic",
    outputItemId: "illuminating_tonic",
    station: "any",
    materials: {
      "illuminating_herb": 3,
      "bone": 2
    }
  },
  "recipe_bandage": {
    id: "recipe_bandage",
    outputItemId: "bandage",
    station: "any",
    materials: {
      "linen": 1,
      "plant_fibers": 1
    }
  },
  "recipe_antidote": {
    id: "recipe_antidote",
    outputItemId: "antidote",
    station: "any",
    materials: {
      "choking_nettle": 2,    // a little of what chokes you, boiled and strained
      "salt": 1
    }
  },
  "recipe_kurtus_brew": {
    id: "recipe_kurtus_brew",
    outputItemId: "kurtus_brew",
    station: "any",
    materials: {
      "illuminating_herb": 3,   // (no meteorite: that stone is kept for freeing the shackled)
      "coal": 2,      // To deeply char and steep the brew
      "sand": 1       // Adds a terrible texture, fits the "bad decisions" theme
    }
  },

  // --- COMBAT & TRAVEL CONSUMABLES ---
  "recipe_escape_rope": {
    id: "recipe_escape_rope",
    outputItemId: "escape_rope",
    station: "any",
    materials: {
      "plant_fibers": 30
    }
  },
  "recipe_throwing_knife": {
    id: "recipe_throwing_knife",
    outputItemId: "throwing_knife",
    outputQuantity: 3,        // one batch makes three blades
    station: "any",
    materials: {
      "flint": 3,
      "plant_fibers": 1,      // Grip wrap
      "soft_wood": 1          // Handle
    }
  },
  "recipe_poison_throwing_knife": {
    id: "recipe_poison_throwing_knife",
    outputItemId: "poison_throwing_knife",
    station: "any",
    materials: {
      "throwing_knife": 1,
      "choking_nettle": 2     // boiled down until it clings
    }
  },
  // --- ARROWS (the ammo slot: items/ammo.js). Ten to a batch; the special ones are made from plain hunting arrows ---
  "recipe_hunting_arrows": {
    id: "recipe_hunting_arrows",
    outputItemId: "hunting_arrows",
    outputQuantity: 10,
    station: "any",
    materials: {
      "soft_wood": 2,      // the shafts
      "flint": 2,          // knapped points
      "plant_fibers": 2    // binding and fletching
    }
  },
  "recipe_broadhead_arrows": {
    id: "recipe_broadhead_arrows",
    outputItemId: "broadhead_arrows",
    outputQuantity: 10,
    station: "anvil",
    materials: {
      "hunting_arrows": 10,
      "iron_ingot": 1      // wide barbed heads
    }
  },
  "recipe_bodkin_arrows": {
    id: "recipe_bodkin_arrows",
    outputItemId: "bodkin_arrows",
    outputQuantity: 10,
    station: "anvil",
    materials: {
      "hard_wood": 2,      // stiffer shafts for the heavier heads
      "iron_ingot": 2,     // long needle points
      "plant_fibers": 2
    }
  },
  "recipe_fire_arrows": {
    id: "recipe_fire_arrows",
    outputItemId: "fire_arrows",
    outputQuantity: 10,
    station: "any",
    materials: {
      "hunting_arrows": 10,
      "coal": 2,           // ground into the pitch
      "linen": 1           // wrapped round the heads
    }
  },
  "recipe_venom_arrows": {
    id: "recipe_venom_arrows",
    outputItemId: "venom_arrows",
    outputQuantity: 10,
    station: "any",
    materials: {
      "hunting_arrows": 10,
      "choking_nettle": 3      // as for the Poison Throwing Knife
    }
  },
  "recipe_frost_arrows": {
    id: "recipe_frost_arrows",
    outputItemId: "frost_arrows",
    outputQuantity: 10,
    station: "anvil",
    materials: {
      "hunting_arrows": 10,
      "salt": 4,           // packed round the heads with snow, salt makes a freezing brine (a cold no fire draws out)
      "copper_ingot": 1    // thin caps to hold the ice
    }
  },
  "recipe_bear_trap": {
    id: "recipe_bear_trap",
    outputItemId: "bear_trap",
    station: "any",
    materials: {
      "iron_ingot": 1
    }
  },
  "recipe_interior_map": {
    id: "recipe_interior_map",
    outputItemId: "interior_map",
    station: "any",
    materials: {
      "linen": 1,
      "coal": 1               // charcoal to draw the plan with
    }
  },
  "recipe_bedroll": {
    id: "recipe_bedroll",
    outputItemId: "bedroll",
    station: "any",
    materials: {
      "leather": 2,           // the waterproof outside
      "linen": 2,             // the blanket
      "wheat": 3,             // straw to stuff it (the villages' crop fields grow wheat)
      "plant_fibers": 4       // cord to tie it
    }
  },
  "recipe_waypoint": {
    id: "recipe_waypoint",
    outputItemId: "waypoint",
    station: "stone_banker",  // the cairn is mason's work: only at a Stone Banker (village workshops)
    materials: {
      "stone": 50,            // the cairn
      "soft_wood": 50,        // the frame and the stakes
      "iron_ingot": 2,        // the fittings
      "linen": 5,             // the banner
      "hard_wood": 10         // the pole
    }
  },
  "recipe_smoke_bomb": {
    id: "recipe_smoke_bomb",
    outputItemId: "smoke_bomb",
    outputQuantity: 2,        // one batch makes two
    station: "any",
    materials: {
      "coal": 2,              // the smoke
      "sand": 1,              // packing
      "plant_fibers": 1       // fuse
    }
  }
};

for (const recipe of Object.values(craftingRecipeDefinitions)) if (!KNOWN_RECIPES.includes(recipe.id)) recipe.locked = true;
