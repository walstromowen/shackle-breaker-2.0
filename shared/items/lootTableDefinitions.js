export const LootTableDefinitions = {
    // ==========================================
    // WEIGHTED POOLS (Pick exactly 1 item per roll)
    // ==========================================
    // What picking up a stick gives: one piece of wood, hard wood one time in four
    "stick_wood": {
        type: "weighted",
        items: [
            { id: "soft_wood", weight: 3 },
            { id: "hard_wood", weight: 2 }
        ]
    },
    "plains": {
        type: "weighted",
        items: [
            // --- MATERIALS (High Drop Rate, Multiple Quantities) ---
            { id: "soft_wood", weight: 50, min: 1, max: 3 },
            { id: "stone", weight: 50, min: 1, max: 3 },
            { id: "leather", weight: 64, min: 1, max: 2 },
            { id: "iron_ingot", weight: 20, min: 1, max: 2 },
            { id: "hard_wood", weight: 44, min: 1, max: 2 },
            { id: "flint", weight: 22, min: 1, max: 2 },
            { id: "plant_fibers", weight: 30, min: 1, max: 3 },
            { id: "wheat", weight: 20, min: 1, max: 3 },
            { id: "cotton", weight: 14, min: 1, max: 2 },
            { id: "linen", weight: 6, min: 1, max: 2 },
            { id: "fur", weight: 10, min: 1, max: 2 },

            // --- CONSUMABLES (Medium Drop Rate, Multiple Quantities) ---
            { id: "healing_herb", weight: 65, min: 1, max: 2 },
            { id: "invigorating_herb", weight: 40, min: 1, max: 2 },
            { id: "illuminating_herb", weight: 40, min: 1, max: 2 },
            { id: "choking_nettle", weight: 20, min: 1, max: 3 },
            { id: "kurtus_brew", weight: 5, min: 1, max: 1 },
            { id: "torch", weight: 20, min: 1, max: 2 },
            { id: "throwing_knife", weight: 15, min: 1, max: 3 },
            { id: "healing_tonic", weight: 8, min: 1, max: 1 },
            { id: "invigorating_tonic", weight: 6, min: 1, max: 1 },
            { id: "illuminating_tonic", weight: 6, min: 1, max: 1 },
            { id: "bedroll", weight: 6, min: 1, max: 1 },
            { id: "escape_rope", weight: 5, min: 1, max: 1 },
            { id: "bear_trap", weight: 6, min: 1, max: 1 },
            { id: "smoke_bomb", weight: 6, min: 1, max: 2 },
            { id: "poison_throwing_knife", weight: 4, min: 1, max: 2 },
            { id: "interior_map", weight: 3, min: 1, max: 1 },
            { id: "small_iron_key", weight: 3, min: 1, max: 1 },

            // --- WEAPONS & SHIELDS (Standard Drop Rate) ---
            { id: "wooden_club", weight: 30, min: 1, max: 1 },
            { id: "quarterstaff", weight: 15, min: 1, max: 1 },
            { id: "dagger", weight: 20, min: 1, max: 1 },
            { id: "shortsword", weight: 15, min: 1, max: 1 },
            { id: "handaxe", weight: 15, min: 1, max: 1 },
            { id: "warhammer", weight: 10, min: 1, max: 1 },
            { id: "spear", weight: 15, min: 1, max: 1 },
            { id: "wooden_buckler", weight: 20, min: 1, max: 1 },
            { id: "scythe", weight: 15, min: 1, max: 1 },
            { id: "pickaxe", weight: 8, min: 1, max: 1 },
            { id: "shortbow", weight: 8, min: 1, max: 1 },
            { id: "crossbow", weight: 4, min: 1, max: 1 },

            // --- INSIGHT WEAPONS (Rare Drop Rate) ---
            { id: "insight_of_fire", weight: 5, min: 1, max: 1 },
            { id: "insight_of_water", weight: 5, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 5, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 5, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 5, min: 1, max: 1 },
            { id: "insight_of_wind", weight: 5, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 5, min: 1, max: 1 },
            { id: "insight_of_light", weight: 5, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 5, min: 1, max: 1 },

            // --- TATTERED ARMOR (Common Drop Rate) ---
            { id: "tattered_hood", weight: 10, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 10, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 10, min: 1, max: 1 },
            { id: "tattered_pants", weight: 10, min: 1, max: 1 },
            { id: "tattered_boots", weight: 10, min: 1, max: 1 },

            // --- CLOTH ARMOR (Standard Drop Rate) ---
            { id: "cloth_hood", weight: 15, min: 1, max: 1 },
            { id: "cloth_robe", weight: 15, min: 1, max: 1 },
            { id: "cloth_gloves", weight: 15, min: 1, max: 1 },
            { id: "cloth_pants", weight: 15, min: 1, max: 1 },
            { id: "cloth_shoes", weight: 15, min: 1, max: 1 },

            // --- LEATHER ARMOR (Uncommon Drop Rate) ---
            { id: "leather_helmet", weight: 10, min: 1, max: 1 },
            { id: "leather_armor", weight: 10, min: 1, max: 1 },
            { id: "leather_bracers", weight: 10, min: 1, max: 1 },
            { id: "leather_leggings", weight: 10, min: 1, max: 1 },
            { id: "leather_boots", weight: 10, min: 1, max: 1 },

            // --- IRON ARMOR (Rare Drop Rate) ---
            { id: "iron_helmet", weight: 5, min: 1, max: 1 },
            { id: "iron_armor", weight: 5, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 5, min: 1, max: 1 },
            { id: "iron_greaves", weight: 5, min: 1, max: 1 },
            { id: "iron_boots", weight: 5, min: 1, max: 1 },
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "hunting_arrows", weight: 8, min: 5, max: 12 },
            { id: "broadhead_arrows", weight: 3, min: 5, max: 12 },
            { id: "venom_arrows", weight: 2, min: 5, max: 12 },
        ]
    },
    "desert": {
        type: "weighted",
        items: [
            // --- MATERIALS (High Drop Rate, Multiple Quantities) ---
            { id: "soft_wood", weight: 50, min: 1, max: 3 },
            { id: "stone", weight: 50, min: 1, max: 3 },
            { id: "leather", weight: 64, min: 1, max: 2 },
            { id: "iron_ingot", weight: 20, min: 1, max: 2 },
            { id: "sand", weight: 50, min: 1, max: 3 },
            { id: "salt", weight: 25, min: 1, max: 2 },
            { id: "hard_wood", weight: 16, min: 1, max: 2 },
            { id: "flint", weight: 15, min: 1, max: 2 },
            { id: "plant_fibers", weight: 20, min: 1, max: 2 },
            { id: "bone", weight: 15, min: 1, max: 2 },
            { id: "cotton", weight: 20, min: 1, max: 2 },
            { id: "linen", weight: 10, min: 1, max: 2 },
            { id: "copper_ore", weight: 15, min: 1, max: 2 },
            { id: "copper_ingot", weight: 8, min: 1, max: 1 },

            // --- CONSUMABLES (Medium Drop Rate, Multiple Quantities) ---
            { id: "healing_herb", weight: 65, min: 1, max: 2 },
            { id: "invigorating_herb", weight: 40, min: 1, max: 2 },
            { id: "illuminating_herb", weight: 40, min: 1, max: 2 },
            { id: "kurtus_brew", weight: 5, min: 1, max: 1 },
            { id: "torch", weight: 15, min: 1, max: 2 },
            { id: "throwing_knife", weight: 15, min: 1, max: 3 },
            { id: "poison_throwing_knife", weight: 8, min: 1, max: 2 },
            { id: "smoke_bomb", weight: 10, min: 1, max: 2 },
            { id: "healing_tonic", weight: 8, min: 1, max: 1 },
            { id: "invigorating_tonic", weight: 6, min: 1, max: 1 },
            { id: "illuminating_tonic", weight: 6, min: 1, max: 1 },
            { id: "bedroll", weight: 8, min: 1, max: 1 },
            { id: "escape_rope", weight: 6, min: 1, max: 1 },
            { id: "bear_trap", weight: 5, min: 1, max: 1 },
            { id: "small_iron_key", weight: 3, min: 1, max: 1 },

            // --- WEAPONS & SHIELDS (Standard Drop Rate) ---
            { id: "wooden_club", weight: 30, min: 1, max: 1 },
            { id: "quarterstaff", weight: 15, min: 1, max: 1 },
            { id: "dagger", weight: 20, min: 1, max: 1 },
            { id: "shortsword", weight: 15, min: 1, max: 1 },
            { id: "handaxe", weight: 15, min: 1, max: 1 },
            { id: "warhammer", weight: 10, min: 1, max: 1 },
            { id: "spear", weight: 15, min: 1, max: 1 },
            { id: "wooden_buckler", weight: 20, min: 1, max: 1 },
            { id: "scythe", weight: 15, min: 1, max: 1 },
            { id: "shortbow", weight: 8, min: 1, max: 1 },
            { id: "crossbow", weight: 4, min: 1, max: 1 },
            { id: "glaive", weight: 3, min: 1, max: 1 },

            // --- INSIGHT WEAPONS (Rare Drop Rate) ---
            { id: "insight_of_fire", weight: 5, min: 1, max: 1 },
            { id: "insight_of_water", weight: 5, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 5, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 5, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 5, min: 1, max: 1 },
            { id: "insight_of_wind", weight: 5, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 5, min: 1, max: 1 },
            { id: "insight_of_light", weight: 5, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 5, min: 1, max: 1 },

            // --- TATTERED ARMOR (Common Drop Rate) ---
            { id: "tattered_hood", weight: 10, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 10, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 10, min: 1, max: 1 },
            { id: "tattered_pants", weight: 10, min: 1, max: 1 },
            { id: "tattered_boots", weight: 10, min: 1, max: 1 },

            // --- CLOTH ARMOR (Standard Drop Rate) ---
            { id: "cloth_hood", weight: 15, min: 1, max: 1 },
            { id: "cloth_robe", weight: 15, min: 1, max: 1 },
            { id: "cloth_gloves", weight: 15, min: 1, max: 1 },
            { id: "cloth_pants", weight: 15, min: 1, max: 1 },
            { id: "cloth_shoes", weight: 15, min: 1, max: 1 },

            // --- LEATHER ARMOR (Uncommon Drop Rate) ---
            { id: "leather_helmet", weight: 10, min: 1, max: 1 },
            { id: "leather_armor", weight: 10, min: 1, max: 1 },
            { id: "leather_bracers", weight: 10, min: 1, max: 1 },
            { id: "leather_leggings", weight: 10, min: 1, max: 1 },
            { id: "leather_boots", weight: 10, min: 1, max: 1 },

            // --- IRON ARMOR (Rare Drop Rate) ---
            { id: "iron_helmet", weight: 5, min: 1, max: 1 },
            { id: "iron_armor", weight: 5, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 5, min: 1, max: 1 },
            { id: "iron_greaves", weight: 5, min: 1, max: 1 },
            { id: "iron_boots", weight: 5, min: 1, max: 1 },
            { id: "jar_of_shifting_sands", weight: 2, min: 1, max: 1 },   // rare: the sand never settles in it
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "hunting_arrows", weight: 6, min: 5, max: 12 },
            { id: "fire_arrows", weight: 3, min: 5, max: 12 },
            { id: "bodkin_arrows", weight: 2, min: 5, max: 12 },
        ]
    },

    // The caves: a chest, a stash or a dead explorer's pack. Ore, coal and flint skew high, plus bones, torches and the odd real find.
    "cave": {
        type: "weighted",
        items: [
            // --- MATERIALS (High Drop Rate) ---
            { id: "stone", weight: 60, min: 1, max: 4 },
            { id: "coal", weight: 40, min: 1, max: 3 },
            { id: "iron_ore", weight: 35, min: 1, max: 3 },
            { id: "copper_ore", weight: 25, min: 1, max: 2 },
            { id: "tin_ore", weight: 25, min: 1, max: 2 },
            { id: "flint", weight: 30, min: 1, max: 2 },
            { id: "bone", weight: 30, min: 1, max: 3 },
            { id: "iron_ingot", weight: 15, min: 1, max: 2 },
            { id: "bronze_ingot", weight: 6, min: 1, max: 1 },
            { id: "copper_ingot", weight: 10, min: 1, max: 2 },
            { id: "hard_wood", weight: 16, min: 1, max: 2 },
            { id: "plant_fibers", weight: 12, min: 1, max: 2 },
            { id: "meteorite", weight: 1, min: 1, max: 1 },

            // --- CONSUMABLES ---
            { id: "torch", weight: 30, min: 1, max: 3 },
            { id: "healing_herb", weight: 45, min: 1, max: 2 },
            { id: "illuminating_herb", weight: 25, min: 1, max: 2 },
            { id: "healing_tonic", weight: 6, min: 1, max: 1 },
            { id: "kurtus_brew", weight: 5, min: 1, max: 1 },
            { id: "invigorating_tonic", weight: 4, min: 1, max: 1 },
            { id: "illuminating_tonic", weight: 5, min: 1, max: 1 },
            { id: "escape_rope", weight: 8, min: 1, max: 1 },
            { id: "interior_map", weight: 6, min: 1, max: 1 },
            { id: "throwing_knife", weight: 10, min: 1, max: 3 },
            { id: "smoke_bomb", weight: 8, min: 1, max: 2 },
            { id: "bear_trap", weight: 6, min: 1, max: 1 },
            { id: "small_iron_key", weight: 6, min: 1, max: 1 },
            { id: "large_iron_key", weight: 6, min: 1, max: 1 },

            // --- WEAPONS & SHIELDS ---
            { id: "pickaxe", weight: 12, min: 1, max: 1 },
            { id: "dagger", weight: 15, min: 1, max: 1 },
            { id: "shortsword", weight: 12, min: 1, max: 1 },
            { id: "handaxe", weight: 12, min: 1, max: 1 },
            { id: "warhammer", weight: 8, min: 1, max: 1 },
            { id: "shortbow", weight: 5, min: 1, max: 1 },
            { id: "crossbow", weight: 4, min: 1, max: 1 },
            { id: "glaive", weight: 3, min: 1, max: 1 },
            { id: "wooden_buckler", weight: 12, min: 1, max: 1 },

            // --- INSIGHT WEAPONS (Rare) ---
            { id: "insight_of_earth", weight: 6, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 6, min: 1, max: 1 },
            { id: "insight_of_light", weight: 4, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 4, min: 1, max: 1 },
            { id: "insight_of_fire", weight: 3, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 3, min: 1, max: 1 },

            // --- ARMOR ---
            { id: "tattered_hood", weight: 6, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 6, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 6, min: 1, max: 1 },
            { id: "tattered_pants", weight: 6, min: 1, max: 1 },
            { id: "tattered_boots", weight: 6, min: 1, max: 1 },
            { id: "leather_helmet", weight: 8, min: 1, max: 1 },
            { id: "leather_armor", weight: 8, min: 1, max: 1 },
            { id: "leather_bracers", weight: 8, min: 1, max: 1 },
            { id: "leather_leggings", weight: 8, min: 1, max: 1 },
            { id: "leather_boots", weight: 8, min: 1, max: 1 },
            { id: "iron_helmet", weight: 6, min: 1, max: 1 },
            { id: "iron_armor", weight: 6, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 6, min: 1, max: 1 },
            { id: "iron_greaves", weight: 6, min: 1, max: 1 },
            { id: "iron_boots", weight: 6, min: 1, max: 1 }
        ]
    },

    // ==========================================
    // AFTERMATH ENCOUNTER TABLES
    // ==========================================
    // Scavenging an old battlefield: weapons, armor and metal skew higher than the plains table.
    "battlefield_loot": {
        type: "weighted",
        items: [
            // a fallen standard-bearer's waypoint (about 1 roll in 20)
            { id: "waypoint", weight: 30, min: 1, max: 1 },
            // --- MATERIALS ---
            { id: "iron_ingot", weight: 40, min: 1, max: 3 },
            { id: "leather", weight: 48, min: 1, max: 2 },
            { id: "bronze_ingot", weight: 10, min: 1, max: 2 },
            { id: "copper_ingot", weight: 10, min: 1, max: 2 },
            { id: "hard_wood", weight: 24, min: 1, max: 2 },
            { id: "plant_fibers", weight: 15, min: 1, max: 3 },

            // --- CONSUMABLES ---
            { id: "healing_herb", weight: 55, min: 1, max: 3 },
            { id: "kurtus_brew", weight: 8, min: 1, max: 1 },
            { id: "healing_tonic", weight: 10, min: 1, max: 1 },
            { id: "invigorating_tonic", weight: 6, min: 1, max: 1 },
            { id: "throwing_knife", weight: 15, min: 1, max: 3 },
            { id: "poison_throwing_knife", weight: 4, min: 1, max: 2 },
            { id: "smoke_bomb", weight: 8, min: 1, max: 2 },
            { id: "bear_trap", weight: 6, min: 1, max: 1 },
            { id: "escape_rope", weight: 6, min: 1, max: 1 },
            { id: "small_iron_key", weight: 6, min: 1, max: 1 },

            // --- WEAPONS & SHIELDS ---
            { id: "shortsword", weight: 25, min: 1, max: 1 },
            { id: "spear", weight: 25, min: 1, max: 1 },
            { id: "handaxe", weight: 20, min: 1, max: 1 },
            { id: "warhammer", weight: 15, min: 1, max: 1 },
            { id: "crossbow", weight: 10, min: 1, max: 1 },
            { id: "shortbow", weight: 10, min: 1, max: 1 },
            { id: "glaive", weight: 6, min: 1, max: 1 },
            { id: "wooden_buckler", weight: 20, min: 1, max: 1 },

            // --- TATTERED ARMOR ---
            { id: "tattered_hood", weight: 6, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 6, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 6, min: 1, max: 1 },
            { id: "tattered_pants", weight: 6, min: 1, max: 1 },
            { id: "tattered_boots", weight: 6, min: 1, max: 1 },

            // --- LEATHER ARMOR ---
            { id: "leather_helmet", weight: 15, min: 1, max: 1 },
            { id: "leather_armor", weight: 15, min: 1, max: 1 },
            { id: "leather_bracers", weight: 15, min: 1, max: 1 },
            { id: "leather_leggings", weight: 15, min: 1, max: 1 },
            { id: "leather_boots", weight: 15, min: 1, max: 1 },

            // --- IRON ARMOR ---
            { id: "iron_helmet", weight: 8, min: 1, max: 1 },
            { id: "iron_armor", weight: 8, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 8, min: 1, max: 1 },
            { id: "iron_greaves", weight: 8, min: 1, max: 1 },
            { id: "iron_boots", weight: 8, min: 1, max: 1 },

            // --- INSIGHT WEAPONS (very rare) ---
            { id: "insight_of_fire", weight: 2, min: 1, max: 1 },
            { id: "insight_of_water", weight: 2, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 2, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 2, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 2, min: 1, max: 1 },
            { id: "insight_of_wind", weight: 2, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 2, min: 1, max: 1 },
            { id: "insight_of_light", weight: 2, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 2, min: 1, max: 1 },
            // --- THE ARTIFICERS' ARMOR (rare: about 1 roll in 300 for each piece, 1 in 60 for any) ---
            { id: "artificers_hood", weight: 2, min: 1, max: 1 },
            { id: "artificers_robe", weight: 2, min: 1, max: 1 },
            { id: "artificers_wraps", weight: 2, min: 1, max: 1 },
            { id: "artificers_leggings", weight: 2, min: 1, max: 1 },
            { id: "artificers_boots", weight: 2, min: 1, max: 1 },
            { id: "namuh_charm", weight: 10, min: 1, max: 1 },   // rare (about 1 in 60): the Namuh fell here too
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "hunting_arrows", weight: 8, min: 5, max: 12 },
            { id: "bodkin_arrows", weight: 5, min: 5, max: 12 },
            { id: "broadhead_arrows", weight: 5, min: 5, max: 12 },
            { id: "fire_arrows", weight: 3, min: 5, max: 12 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "burning_ring", weight: 1, min: 1, max: 1 },
            { id: "shocking_ring", weight: 1, min: 1, max: 1 },
        ]
    },

    // The fallen Royal Guard officer's satchel: no junk, better odds at iron gear and insight weapons.
    "alterian_officer_loot": {
        type: "weighted",
        items: [
            { id: "iron_ingot", weight: 20, min: 2, max: 4 },
            { id: "healing_herb", weight: 25, min: 2, max: 3 },
            { id: "kurtus_brew", weight: 20, min: 1, max: 2 },
            { id: "healing_tonic", weight: 15, min: 1, max: 2 },
            { id: "invigorating_tonic", weight: 10, min: 1, max: 1 },
            { id: "illuminating_tonic", weight: 8, min: 1, max: 1 },
            { id: "bronze_ingot", weight: 12, min: 1, max: 2 },
            { id: "throwing_knife", weight: 12, min: 2, max: 4 },
            { id: "smoke_bomb", weight: 10, min: 1, max: 2 },
            { id: "escape_rope", weight: 8, min: 1, max: 1 },
            { id: "interior_map", weight: 6, min: 1, max: 1 },
            { id: "small_iron_key", weight: 12, min: 1, max: 1 },
            { id: "large_iron_key", weight: 12, min: 1, max: 1 },

            { id: "shortsword", weight: 15, min: 1, max: 1 },
            { id: "spear", weight: 15, min: 1, max: 1 },
            { id: "warhammer", weight: 15, min: 1, max: 1 },
            { id: "glaive", weight: 12, min: 1, max: 1 },
            { id: "crossbow", weight: 12, min: 1, max: 1 },

            { id: "iron_helmet", weight: 15, min: 1, max: 1 },
            { id: "iron_armor", weight: 15, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 15, min: 1, max: 1 },
            { id: "iron_greaves", weight: 15, min: 1, max: 1 },
            { id: "iron_boots", weight: 15, min: 1, max: 1 },

            { id: "insight_of_light", weight: 8, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 6, min: 1, max: 1 },
            // --- THE ARTIFICERS' ARMOR (rare: about 1 roll in 170 for each piece, 1 in 35 for any) ---
            { id: "artificers_hood", weight: 2, min: 1, max: 1 },
            { id: "artificers_robe", weight: 2, min: 1, max: 1 },
            { id: "artificers_wraps", weight: 2, min: 1, max: 1 },
            { id: "artificers_leggings", weight: 2, min: 1, max: 1 },
            { id: "artificers_boots", weight: 2, min: 1, max: 1 },
            { id: "royal_guards_signet", weight: 8, min: 1, max: 1 },   // rare (about 1 in 40): an officer of the Royal Guard
        ]
    },

    // Used by old_gravestone: what the dead were buried with. Mostly bones and old, plain gear; a tonic or a key now and then.
    "old_grave_loot": {
        type: "weighted",
        items: [
            { id: "bone", weight: 30, min: 1, max: 3 },
            { id: "dagger", weight: 12, min: 1, max: 1 },
            { id: "shortsword", weight: 10, min: 1, max: 1 },
            { id: "handaxe", weight: 10, min: 1, max: 1 },
            { id: "tattered_hood", weight: 5, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 5, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 5, min: 1, max: 1 },
            { id: "healing_tonic", weight: 12, min: 1, max: 1 },
            { id: "bronze_ingot", weight: 10, min: 1, max: 2 },
            { id: "iron_ingot", weight: 8, min: 1, max: 2 },
            { id: "small_iron_key", weight: 8, min: 1, max: 1 },
            { id: "throwing_knife", weight: 6, min: 2, max: 3 },
            { id: "namuh_charm", weight: 3, min: 1, max: 1 },   // rare: left with someone who did not make it home
        ]
    },

    // The big iron chest: the best the game hands out. Quality over quantity, so roll it only 2 to 3 times.
    // Iron armor and the heavy weapons lead, then the tonics and rare brews, then bronze and iron stock, with a sliver of meteorite.
    // a merchant's cargo in the ruined carriage on the plains (story/encounters/ruinedCarriage.js): the valuable things a carriage carried
    "ruined_carriage_valuables": {
        type: "weighted",
        items: [
            { id: "shmindolyns_draught", weight: 8, min: 1, max: 1 },   // eases corruption (itemDefinitions.js)
            { id: "bronze_ingot", weight: 10, min: 3, max: 5 },
            { id: "iron_ingot", weight: 12, min: 3, max: 6 },
            { id: "healing_tonic", weight: 12, min: 2, max: 3 },
            { id: "invigorating_tonic", weight: 8, min: 1, max: 2 },
            { id: "illuminating_tonic", weight: 8, min: 1, max: 2 },
            { id: "kurtus_brew", weight: 6, min: 1, max: 2 },
            { id: "waypoint", weight: 5, min: 1, max: 1 },
            { id: "iron_helmet", weight: 5, min: 1, max: 1 },
            { id: "iron_armor", weight: 4, min: 1, max: 1 },
            { id: "crossbow", weight: 4, min: 1, max: 1 },
            { id: "insight_of_fire", weight: 2, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 2, min: 1, max: 1 },
            { id: "insight_of_light", weight: 2, min: 1, max: 1 },
            { id: "nobles_ring", weight: 2, min: 1, max: 1 },   // rare: a merchant's best
            { id: "artificers_hood", weight: 1, min: 1, max: 1 },   // rare: the Artificers' armor
            { id: "artificers_robe", weight: 1, min: 1, max: 1 },   // rare: the Artificers' armor
            { id: "artificers_wraps", weight: 1, min: 1, max: 1 },   // rare: the Artificers' armor
            { id: "artificers_leggings", weight: 1, min: 1, max: 1 },   // rare: the Artificers' armor
            { id: "artificers_boots", weight: 1, min: 1, max: 1 },   // rare: the Artificers' armor
        ]
    },
    "iron_chest_loot": {
        type: "weighted",
        items: [
            // --- IRON ARMOR (best armor in the game) ---
            { id: "iron_helmet", weight: 12, min: 1, max: 1 },
            { id: "iron_armor", weight: 12, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 12, min: 1, max: 1 },
            { id: "iron_greaves", weight: 12, min: 1, max: 1 },
            { id: "iron_boots", weight: 12, min: 1, max: 1 },

            // --- BEST WEAPONS ---
            { id: "glaive", weight: 12, min: 1, max: 1 },
            { id: "warhammer", weight: 10, min: 1, max: 1 },
            { id: "crossbow", weight: 10, min: 1, max: 1 },
            { id: "shortbow", weight: 8, min: 1, max: 1 },
            { id: "spear", weight: 6, min: 1, max: 1 },

            // --- INSIGHT WEAPONS ---
            { id: "insight_of_fire", weight: 4, min: 1, max: 1 },
            { id: "insight_of_water", weight: 4, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 4, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 4, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 4, min: 1, max: 1 },
            { id: "insight_of_wind", weight: 4, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 4, min: 1, max: 1 },
            { id: "insight_of_light", weight: 4, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 4, min: 1, max: 1 },

            // --- TONICS AND BREWS ---
            { id: "healing_tonic", weight: 16, min: 1, max: 3 },
            { id: "invigorating_tonic", weight: 12, min: 1, max: 2 },
            { id: "illuminating_tonic", weight: 12, min: 1, max: 2 },
            { id: "kurtus_brew", weight: 10, min: 1, max: 2 },

            // --- FINE MATERIALS ---
            { id: "bronze_ingot", weight: 14, min: 2, max: 4 },
            { id: "iron_ingot", weight: 18, min: 3, max: 6 },
            { id: "steel_ingot", weight: 5, min: 1, max: 2 },
            { id: "meteorite", weight: 2, min: 1, max: 1 },

            // --- TOOLS OF THE TRADE ---
            { id: "bear_trap", weight: 8, min: 1, max: 2 },
            { id: "smoke_bomb", weight: 8, min: 1, max: 3 },
            { id: "poison_throwing_knife", weight: 8, min: 3, max: 6 },
            { id: "escape_rope", weight: 5, min: 1, max: 1 },
            // --- THE ARTIFICERS' ARMOR (rare: about 1 roll in 140 for each piece, 1 in 28 for any) ---
            { id: "artificers_hood", weight: 2, min: 1, max: 1 },
            { id: "artificers_robe", weight: 2, min: 1, max: 1 },
            { id: "artificers_wraps", weight: 2, min: 1, max: 1 },
            { id: "artificers_leggings", weight: 2, min: 1, max: 1 },
            { id: "artificers_boots", weight: 2, min: 1, max: 1 },
            { id: "royal_guards_signet", weight: 3, min: 1, max: 1 },   // rare: the Royal Guard kept these chests
            { id: "shmindolyns_draught", weight: 3, min: 1, max: 1 },   // rare: worth locking away
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "bodkin_arrows", weight: 5, min: 5, max: 12 },
            { id: "fire_arrows", weight: 4, min: 5, max: 12 },
            { id: "venom_arrows", weight: 3, min: 5, max: 12 },
            { id: "frost_arrows", weight: 2, min: 5, max: 12 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "poisonous_ring", weight: 2, min: 1, max: 1 },
            { id: "burning_ring", weight: 2, min: 1, max: 1 },
            { id: "frozen_ring", weight: 2, min: 1, max: 1 },
            { id: "gusting_ring", weight: 2, min: 1, max: 1 },
            { id: "shocking_ring", weight: 2, min: 1, max: 1 },
        ]
    },

    "house_interior": {
        type: "weighted",
        items: [
            // --- MATERIALS (High Drop Rate, Multiple Quantities) ---
            { id: "soft_wood", weight: 50, min: 1, max: 3 },
            { id: "stone", weight: 50, min: 1, max: 3 },
            { id: "leather", weight: 64, min: 1, max: 2 },
            { id: "iron_ingot", weight: 20, min: 1, max: 2 },
            { id: "hard_wood", weight: 50, min: 1, max: 2 },
            { id: "plant_fibers", weight: 20, min: 1, max: 3 },
            { id: "wheat", weight: 25, min: 1, max: 3 },
            { id: "salt", weight: 20, min: 1, max: 2 },
            { id: "cotton", weight: 25, min: 1, max: 3 },
            { id: "linen", weight: 20, min: 1, max: 2 },
            { id: "copper_ingot", weight: 8, min: 1, max: 1 },

            // --- CONSUMABLES (Medium Drop Rate, Multiple Quantities) ---
            { id: "healing_herb", weight: 70, min: 1, max: 2 },
            { id: "invigorating_herb", weight: 40, min: 1, max: 2 },
            { id: "illuminating_herb", weight: 40, min: 1, max: 2 },
            { id: "kurtus_brew", weight: 5, min: 1, max: 1 },
            { id: "torch", weight: 25, min: 1, max: 2 },
            { id: "throwing_knife", weight: 10, min: 1, max: 2 },
            { id: "healing_tonic", weight: 10, min: 1, max: 1 },
            { id: "invigorating_tonic", weight: 6, min: 1, max: 1 },
            { id: "illuminating_tonic", weight: 6, min: 1, max: 1 },
            { id: "bedroll", weight: 10, min: 1, max: 1 },
            { id: "escape_rope", weight: 6, min: 1, max: 1 },
            { id: "interior_map", weight: 6, min: 1, max: 1 },
            { id: "small_iron_key", weight: 8, min: 1, max: 1 },

            // --- WEAPONS & SHIELDS (Standard Drop Rate) ---
            { id: "wooden_club", weight: 30, min: 1, max: 1 },
            { id: "quarterstaff", weight: 15, min: 1, max: 1 },
            { id: "dagger", weight: 20, min: 1, max: 1 },
            { id: "shortsword", weight: 15, min: 1, max: 1 },
            { id: "handaxe", weight: 15, min: 1, max: 1 },
            { id: "warhammer", weight: 10, min: 1, max: 1 },
            { id: "spear", weight: 15, min: 1, max: 1 },
            { id: "wooden_buckler", weight: 20, min: 1, max: 1 },
            { id: "scythe", weight: 15, min: 1, max: 1 },
            { id: "shortbow", weight: 6, min: 1, max: 1 },

            // --- INSIGHT WEAPONS (Rare Drop Rate) ---
            { id: "insight_of_fire", weight: 5, min: 1, max: 1 },
            { id: "insight_of_water", weight: 5, min: 1, max: 1 },
            { id: "insight_of_earth", weight: 5, min: 1, max: 1 },
            { id: "insight_of_lightning", weight: 5, min: 1, max: 1 },
            { id: "insight_of_ice", weight: 5, min: 1, max: 1 },
            { id: "insight_of_wind", weight: 5, min: 1, max: 1 },
            { id: "insight_of_arcane", weight: 5, min: 1, max: 1 },
            { id: "insight_of_light", weight: 5, min: 1, max: 1 },
            { id: "insight_of_darkness", weight: 5, min: 1, max: 1 },

            // --- TATTERED ARMOR (Common Drop Rate) ---
            { id: "tattered_hood", weight: 10, min: 1, max: 1 },
            { id: "tattered_shirt", weight: 10, min: 1, max: 1 },
            { id: "tattered_gloves", weight: 10, min: 1, max: 1 },
            { id: "tattered_pants", weight: 10, min: 1, max: 1 },
            { id: "tattered_boots", weight: 10, min: 1, max: 1 },

            // --- CLOTH ARMOR (Standard Drop Rate) ---
            { id: "cloth_hood", weight: 15, min: 1, max: 1 },
            { id: "cloth_robe", weight: 15, min: 1, max: 1 },
            { id: "cloth_gloves", weight: 15, min: 1, max: 1 },
            { id: "cloth_pants", weight: 15, min: 1, max: 1 },
            { id: "cloth_shoes", weight: 15, min: 1, max: 1 },

            // --- LEATHER ARMOR (Uncommon Drop Rate) ---
            { id: "leather_helmet", weight: 10, min: 1, max: 1 },
            { id: "leather_armor", weight: 10, min: 1, max: 1 },
            { id: "leather_bracers", weight: 10, min: 1, max: 1 },
            { id: "leather_leggings", weight: 10, min: 1, max: 1 },
            { id: "leather_boots", weight: 10, min: 1, max: 1 },

            // --- IRON ARMOR (Rare Drop Rate) ---
            { id: "iron_helmet", weight: 5, min: 1, max: 1 },
            { id: "iron_armor", weight: 5, min: 1, max: 1 },
            { id: "iron_gauntlets", weight: 5, min: 1, max: 1 },
            { id: "iron_greaves", weight: 5, min: 1, max: 1 },
            { id: "iron_boots", weight: 5, min: 1, max: 1 },
        ]
    },

    // ==========================================
    // INDEPENDENT TABLES (Roll every item individually)
    // ==========================================
    // ------------------------------------------
    // THE COMMON FOES (the plains' ambushes from act 1): each leaves something of its own about two kills in three, and now and then
    // something worth the fight (the last lines of each table)
    // ------------------------------------------
    // The Shady Merchant: the pockets of a man who sells to madmen (keys, bombs, a tonic, a map)
    "merchant_drops": {
        type: "independent",
        items: [
            { id: "small_iron_key", dropRate: 0.20 },
            { id: "throwing_knife", dropRate: 0.15, min: 1, max: 3 },
            { id: "smoke_bomb", dropRate: 0.10 },
            { id: "healing_tonic", dropRate: 0.10 },
            { id: "escape_rope", dropRate: 0.06 },
            { id: "poison_throwing_knife", dropRate: 0.05, min: 1, max: 2 },
            { id: "interior_map", dropRate: 0.05 },
            { id: "kurtus_brew", dropRate: 0.05 },
        ]
    },
    // The legionary's own (entityDefinitions.js LEGIONARY, and the patrol searched after a quiet kill): a soldier of the old garrison, his
    // kit, rations and arms, and now and then a piece of the Artificers' armour from the garrison's stores
    "legionary_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.28, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.18 },
            { id: "healing_herb", dropRate: 0.15, min: 1, max: 2 },
            { id: "bandage", dropRate: 0.10 },
            { id: "hunting_arrows", dropRate: 0.06, min: 3, max: 6 },
            { id: "spear", dropRate: 0.05 },
            { id: "wooden_buckler", dropRate: 0.04 },
            { id: "shortsword", dropRate: 0.04 },
            { id: "small_iron_key", dropRate: 0.03 },
            { id: "warhammer", dropRate: 0.02 },
            { id: "artificers_hood", dropRate: 0.015 },   // rare: the Artificers' armour
            { id: "artificers_robe", dropRate: 0.015 },   // rare: the Artificers' armour
            { id: "artificers_wraps", dropRate: 0.015 },   // rare: the Artificers' armour
            { id: "artificers_leggings", dropRate: 0.015 },   // rare: the Artificers' armour
            { id: "artificers_boots", dropRate: 0.015 },   // rare: the Artificers' armour
        ]
    },
    // The madman's own: rags, scavenged herbs and blades, a flint for his fires; a very rare piece of leather armor, and his tooth necklace
    "madman_drops": {
        type: "independent",
        items: [
            { id: "healing_herb", dropRate: 0.28, min: 1, max: 2 },
            { id: "plant_fibers", dropRate: 0.18, min: 1, max: 2 },
            { id: "cotton", dropRate: 0.12, min: 1, max: 2 },
            { id: "dagger", dropRate: 0.08 },
            { id: "throwing_knife", dropRate: 0.08, min: 1, max: 2 },
            { id: "flint", dropRate: 0.08 },
            { id: "torch", dropRate: 0.05 },
            { id: "small_iron_key", dropRate: 0.03 },
            { id: "leather_helmet", dropRate: 0.01 },
            { id: "leather_armor", dropRate: 0.01 },
            { id: "leather_bracers", dropRate: 0.01 },
            { id: "leather_leggings", dropRate: 0.01 },
            { id: "leather_boots", dropRate: 0.01 },
            { id: "madmans_tooth_necklace", dropRate: 0.03 },   // rare
        ]
    },
    // The rotter's own: the walking dead, bones and grave wrappings, the herbs that grew on him; a very rare piece of the iron armor
    // he was buried in (1% each)
    "rotter_drops": {
        type: "independent",
        items: [
            { id: "bone", dropRate: 0.40, min: 1, max: 2 },
            { id: "plant_fibers", dropRate: 0.12, min: 1, max: 2 },
            { id: "linen", dropRate: 0.10 },
            { id: "healing_herb", dropRate: 0.10 },
            { id: "illuminating_herb", dropRate: 0.06 },
            { id: "antidote", dropRate: 0.06 },
            { id: "small_iron_key", dropRate: 0.03 },
            { id: "iron_helmet", dropRate: 0.01 },
            { id: "iron_armor", dropRate: 0.01 },
            { id: "iron_gauntlets", dropRate: 0.01 },
            { id: "iron_greaves", dropRate: 0.01 },
            { id: "iron_boots", dropRate: 0.01 },
        ]
    },
    // The Shackled Steed: hide and bone
    "steed_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.45, min: 1, max: 2 },
            { id: "bone", dropRate: 0.30, min: 1, max: 2 },
            { id: "fur", dropRate: 0.15 },
            { id: "healing_herb", dropRate: 0.05 },
        ]
    },
    // A hawk: light bones and what was in its nest; rarely the wind it rode
    "hawk_drops": {
        type: "independent",
        items: [
            { id: "bone", dropRate: 0.40 },
            { id: "plant_fibers", dropRate: 0.15, min: 1, max: 2 },
            { id: "insight_of_wind", dropRate: 0.04 },
            { id: "gusting_ring", dropRate: 0.02 },   // rare: an elemental ring
        ]
    },
    "magic_addict_drops": {
        type: "independent",
        items: [
            // the addict's fix: the herb and tonic that feed insight, and the insights he hoards
            { id: "illuminating_herb", dropRate: 0.32, min: 1, max: 2 },
            { id: "insight_of_arcane", dropRate: 0.15 },
            { id: "healing_herb", dropRate: 0.10 },
            { id: "illuminating_tonic", dropRate: 0.08 },
            { id: "cotton", dropRate: 0.08 },
            { id: "insight_of_fire", dropRate: 0.03 },
            { id: "insight_of_lightning", dropRate: 0.03 },
            { id: "small_iron_key", dropRate: 0.03 },
            // a rare piece of cloth armor (1.5% each)
            { id: "cloth_hood", dropRate: 0.015 },
            { id: "cloth_robe", dropRate: 0.015 },
            { id: "cloth_gloves", dropRate: 0.015 },
            { id: "cloth_pants", dropRate: 0.015 },
            { id: "cloth_shoes", dropRate: 0.015 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "burning_ring", dropRate: 0.02 },
            { id: "shocking_ring", dropRate: 0.02 },
        ]
    },
    // the castle grounds' executioner and abductor (entityDefinitions EXECUTIONER, ABDUCTOR)
    "executioner_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.36, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.18, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.15 },
            { id: "small_iron_key", dropRate: 0.06 },
            { id: "executioners_axe", dropRate: 0.04 },
            { id: "iron_helmet", dropRate: 0.02 },
            { id: "tattered_hood", dropRate: 0.016 },
        ]
    },
    "abductor_drops": {
        type: "independent",
        items: [
            { id: "cotton", dropRate: 0.15, min: 1, max: 2 },
            { id: "plant_fibers", dropRate: 0.2, min: 1, max: 3 },
            { id: "leather", dropRate: 0.16 },
            { id: "healing_herb", dropRate: 0.15 },
            { id: "bandage", dropRate: 0.08 },
            { id: "escape_rope", dropRate: 0.06 },
            { id: "wooden_club", dropRate: 0.05 },
            { id: "small_iron_key", dropRate: 0.03 },
        ]
    },
    // Surgeon Garrick (the Amputators' quest): what the mad surgeon had on him
    "garrick_drops": {
        type: "independent",
        items: [
            { id: "bandage", dropRate: 1.0, min: 2, max: 3 },
            { id: "healing_herb", dropRate: 0.6, min: 1, max: 2 },
            { id: "leather", dropRate: 0.5, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.3 },
        ]
    },
    // an Arc Knight (act 1's mini boss, story/encounters/story/arcKnight.js): what was left of his kit
    "arc_knight_drops": {
        type: "independent",
        items: [
            { id: "healing_tonic", dropRate: 1.0 },
            { id: "iron_ingot", dropRate: 1.0, min: 2, max: 4 },
            { id: "steel_ingot", dropRate: 0.5, min: 1, max: 2 },
            { id: "iron_helmet", dropRate: 0.35 },
            { id: "iron_gauntlets", dropRate: 0.35 },
            // the Arc Knights' own armor: a low chance of each piece (about one fight in five leaves one)
            { id: "arc_knight_helm", dropRate: 0.05 },
            { id: "arc_knight_cuirass", dropRate: 0.05 },
            { id: "arc_knight_gauntlets", dropRate: 0.05 },
            { id: "arc_knight_greaves", dropRate: 0.05 },
            { id: "arc_knight_sabatons", dropRate: 0.05 },
        ]
    },
    // the Arc Knights beside Jaeger in the Panzerian halls: mostly ash
    "arc_knight_escort_drops": {
        type: "independent",
        items: [
            { id: "iron_ingot", dropRate: 0.6, min: 1, max: 2 },
            { id: "steel_ingot", dropRate: 0.25 },
        ]
    },
    "hollow_harvester_drops": {
        type: "independent",
        items: [
            { id: "scythe", dropRate: 0.02 },
            { id: "tattered_hood", dropRate: 0.008 },
            { id: "tattered_shirt", dropRate: 0.008 },
            { id: "tattered_gloves", dropRate: 0.008 },
            { id: "tattered_pants", dropRate: 0.008 },
            { id: "tattered_boots", dropRate: 0.008 },
            { id: "wheat", dropRate: 0.3, min: 1, max: 3 },
            { id: "plant_fibers", dropRate: 0.2, min: 1, max: 3 },
            { id: "hard_wood", dropRate: 0.2 },
            { id: "cotton", dropRate: 0.08 },
        ]
    },
    // wolves and wild dogs: hide, fur and bone, about four kills in five
    "canine_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.45, min: 1, max: 2 },
            { id: "fur", dropRate: 0.35, min: 1, max: 2 },
            { id: "bone", dropRate: 0.25, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.05 },
        ]
    },
    // ------------------------------------------
    // DESERT HUMANOIDS
    // ------------------------------------------
    "scorched_vagrant_drops": {
        type: "independent",
        items: [
            { id: "healing_herb", dropRate: 0.154 },
            { id: "illuminating_herb", dropRate: 0.10 },
            { id: "stone", dropRate: 0.20, min: 1, max: 2 },
            { id: "insight_of_fire", dropRate: 0.06 },
            { id: "cloth_hood", dropRate: 0.05 },
            { id: "cloth_robe", dropRate: 0.05 },
            { id: "cloth_gloves", dropRate: 0.04 },
            { id: "kurtus_brew", dropRate: 0.03 },
            { id: "sand", dropRate: 0.25, min: 1, max: 2 },
            { id: "salt", dropRate: 0.1 },
            { id: "cotton", dropRate: 0.1 },
            { id: "throwing_knife", dropRate: 0.04 },
            { id: "small_iron_key", dropRate: 0.02 },
        ]
    },
    "sand_stalker_drops": {
        type: "independent",
        items: [
            { id: "invigorating_herb", dropRate: 0.10 },
            { id: "leather", dropRate: 0.32, min: 1, max: 2 },
            { id: "dagger", dropRate: 0.10 },
            { id: "shortsword", dropRate: 0.08 },
            { id: "leather_bracers", dropRate: 0.04 },
            { id: "leather_boots", dropRate: 0.05 },
            { id: "insight_of_wind", dropRate: 0.04 },
            { id: "throwing_knife", dropRate: 0.1, min: 1, max: 2 },
            { id: "poison_throwing_knife", dropRate: 0.06 },
            { id: "smoke_bomb", dropRate: 0.05 },
            { id: "salt", dropRate: 0.08 },
            { id: "bone", dropRate: 0.1 },
            { id: "elbow_blade", dropRate: 0.03 },   // rare
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "gusting_ring", dropRate: 0.02 },
            { id: "poisonous_ring", dropRate: 0.02 },
        ]
    },
    "miragewright_drops": {
        type: "independent",
        items: [
            { id: "illuminating_herb", dropRate: 0.15, min: 1, max: 2 },
            { id: "kurtus_brew", dropRate: 0.08 },
            { id: "insight_of_darkness", dropRate: 0.12 },
            { id: "insight_of_ice", dropRate: 0.05 },
            { id: "insight_of_wind", dropRate: 0.05 },
            { id: "cloth_robe", dropRate: 0.12 },
            { id: "cloth_hood", dropRate: 0.10 },
            { id: "cloth_gloves", dropRate: 0.08 },
            { id: "illuminating_tonic", dropRate: 0.06 },
            { id: "linen", dropRate: 0.1 },
            { id: "smoke_bomb", dropRate: 0.06 },
            { id: "jar_of_shifting_sands", dropRate: 0.03 },   // rare
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "gusting_ring", dropRate: 0.04 },
        ]
    },
    "calcified_crusader_drops": {
        type: "independent",
        items: [
            { id: "stone", dropRate: 0.60, min: 2, max: 4 },
            { id: "iron_ingot", dropRate: 0.35, min: 1, max: 3 },
            { id: "glaive", dropRate: 0.10 },
            { id: "warhammer", dropRate: 0.06 },
            { id: "insight_of_earth", dropRate: 0.05 },
            { id: "iron_helmet", dropRate: 0.06 },
            { id: "iron_armor", dropRate: 0.06 },
            { id: "iron_gauntlets", dropRate: 0.05 },
            { id: "iron_greaves", dropRate: 0.05 },
            { id: "iron_boots", dropRate: 0.05 },
            { id: "sand", dropRate: 0.3, min: 1, max: 2 },
            { id: "salt", dropRate: 0.15 },
            { id: "bronze_ingot", dropRate: 0.08 },
            { id: "small_iron_key", dropRate: 0.06 },
            { id: "large_iron_key", dropRate: 0.05 },
        ]
    },

    // ------------------------------------------
    // BEASTS
    // ------------------------------------------
    "grim_stag_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.9, min: 2, max: 4 },
            { id: "healing_herb", dropRate: 0.10 },
            { id: "invigorating_herb", dropRate: 0.10 },
            { id: "insight_of_darkness", dropRate: 0.04 },
            { id: "fur", dropRate: 0.3, min: 1, max: 2 },
            { id: "bone", dropRate: 0.4, min: 1, max: 3 },
            { id: "grim_stag_antler", dropRate: 0.04 },   // rare
        ]
    },
    "dune_maw_drops": {
        type: "independent",
        items: [
            { id: "stone", dropRate: 0.50, min: 1, max: 3 },
            { id: "leather", dropRate: 0.64, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.10 },
            { id: "insight_of_earth", dropRate: 0.04 },
            { id: "sand", dropRate: 0.35, min: 1, max: 3 },
            { id: "bone", dropRate: 0.3, min: 1, max: 2 },
        ]
    },
    "icecoil_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.64, min: 1, max: 2 },
            { id: "bone", dropRate: 0.35, min: 1, max: 2 },
            { id: "stone", dropRate: 0.30, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.08 },
            { id: "insight_of_ice", dropRate: 0.04 },
        ]
    },
    "fulgurite_construct_drops": {
        type: "independent",
        items: [
            { id: "sand", dropRate: 0.5, min: 1, max: 4 },
            { id: "salt", dropRate: 0.2 },
            { id: "coal", dropRate: 0.15, min: 1, max: 3 },
            { id: "insight_of_lightning", dropRate: 0.10 },
            { id: "insight_of_arcane", dropRate: 0.03 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "shocking_ring", dropRate: 0.04 },
        ]
    },
    "glass_golem_drops": {
        type: "independent",
        items: [
            { id: "sand", dropRate: 0.7, min: 2, max: 5 },
            { id: "coal", dropRate: 0.25, min: 1, max: 3 },
            { id: "salt", dropRate: 0.25 },
            { id: "insight_of_light", dropRate: 0.08 },
            { id: "insight_of_earth", dropRate: 0.06 },
        ]
    },
    // The Panzerian halls' foes
    "tiger_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 0.6, min: 1, max: 3 },
            { id: "leather", dropRate: 0.4, min: 1, max: 2 },
            { id: "bone", dropRate: 0.25, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.06 },
        ]
    },
    "beast_handler_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 0.5, min: 1, max: 3 },
            { id: "fur", dropRate: 0.3, min: 1, max: 2 },
            { id: "spear", dropRate: 0.06 },
            { id: "leather_bracers", dropRate: 0.05 },
            { id: "healing_tonic", dropRate: 0.08 },
            { id: "kurtus_brew", dropRate: 0.04 },
            { id: "large_iron_key", dropRate: 0.05 },
        ]
    },
    "war_construct_drops": {
        type: "independent",
        items: [
            { id: "iron_ingot", dropRate: 0.6, min: 1, max: 3 },
            { id: "bronze_ingot", dropRate: 0.35, min: 1, max: 2 },
            { id: "coal", dropRate: 0.5, min: 1, max: 3 },
            { id: "steel_ingot", dropRate: 0.12 },
            { id: "panzerian_spring_inserts", dropRate: 0.02 },
        ]
    },
    // the Namuh Wastes: the Lost Shadows carry little
    "namuh_shadow_drops": {
        type: "independent",
        items: [
            { id: "shortsword", dropRate: 0.04 },
            { id: "linen", dropRate: 0.3, min: 1, max: 2 },
            { id: "insight_of_darkness", dropRate: 0.05 },
            { id: "illuminating_herb", dropRate: 0.15 },
        ]
    },
    // a Hanging Shroud: the sack, the rope and what they were sewn in with
    "hanging_shroud_drops": {
        type: "independent",
        items: [
            { id: "cotton", dropRate: 0.35, min: 1, max: 2 },
            { id: "plant_fibers", dropRate: 0.35, min: 1, max: 3 },
            { id: "escape_rope", dropRate: 0.12 },   // its own
            { id: "bandage", dropRate: 0.12 },
            { id: "healing_herb", dropRate: 0.1 },
            { id: "small_iron_key", dropRate: 0.04 },
        ]
    },
    "slag_fiend_drops": {
        type: "independent",
        items: [
            { id: "coal", dropRate: 0.6, min: 1, max: 3 },
            { id: "iron_ingot", dropRate: 0.4, min: 1, max: 2 },
            { id: "steel_ingot", dropRate: 0.15 },
            { id: "warhammer", dropRate: 0.05 },
            { id: "insight_of_fire", dropRate: 0.06 },
            { id: "panzerian_gauntlets", dropRate: 0.015 },   // rare: the Panzerian Warriors' armour, still on the bench
            { id: "panzerian_helm", dropRate: 0.015 },
        ]
    },
    "thunder_locust_drops": {
        type: "independent",
        items: [
            { id: "invigorating_herb", dropRate: 0.32 },
            { id: "illuminating_herb", dropRate: 0.15 },
            { id: "plant_fibers", dropRate: 0.15, min: 1, max: 2 },
            { id: "insight_of_lightning", dropRate: 0.10 },
            { id: "insight_of_wind", dropRate: 0.05 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "shocking_ring", dropRate: 0.03 },
        ]
    },

    // ------------------------------------------
    // BOSSES
    // ------------------------------------------
    "boss_poachers_nightmare_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 1.0, min: 4, max: 6 },
            { id: "healing_herb", dropRate: 0.80, min: 2, max: 3 },
            { id: "iron_ingot", dropRate: 0.60, min: 2, max: 4 },
            { id: "kurtus_brew", dropRate: 0.50, min: 1, max: 2 },
            { id: "insight_of_earth", dropRate: 0.25 },
            { id: "insight_of_darkness", dropRate: 0.20 },
            { id: "leather_helmet", dropRate: 0.30 },
            { id: "leather_armor", dropRate: 0.35 },
            { id: "leather_bracers", dropRate: 0.30 },
            { id: "leather_leggings", dropRate: 0.30 },
            { id: "leather_boots", dropRate: 0.30 },
            { id: "iron_helmet", dropRate: 0.12 },
            { id: "iron_armor", dropRate: 0.12 },
            { id: "fur", dropRate: 0.8, min: 2, max: 4 },
            { id: "bone", dropRate: 0.6, min: 2, max: 4 },
            { id: "bear_trap", dropRate: 0.5, min: 1, max: 2 },
            { id: "throwing_knife", dropRate: 0.4, min: 2, max: 4 },
            { id: "healing_tonic", dropRate: 0.4, min: 1, max: 2 },
            { id: "shortbow", dropRate: 0.15 },
            { id: "crossbow", dropRate: 0.15 },
            { id: "small_iron_key", dropRate: 0.4 },
            { id: "large_iron_key", dropRate: 0.5 },
        ]
    },
    // Panzerkamfer: a war beast bound in plate. Hide and bone, a lot of the iron it wore, and a real chance at a set of that armor.
    "boss_panzerkamfer_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 1.0, min: 4, max: 6 },
            { id: "bone", dropRate: 0.90, min: 3, max: 5 },
            { id: "leather", dropRate: 0.8, min: 3, max: 5 },
            { id: "iron_ingot", dropRate: 0.85, min: 3, max: 6 },
            { id: "healing_tonic", dropRate: 0.50, min: 1, max: 2 },
            { id: "invigorating_tonic", dropRate: 0.30 },
            { id: "kurtus_brew", dropRate: 0.40, min: 1, max: 2 },
            { id: "insight_of_ice", dropRate: 0.30 },
            { id: "insight_of_earth", dropRate: 0.10 },
            { id: "iron_helmet", dropRate: 0.30 },
            { id: "iron_armor", dropRate: 0.30 },
            { id: "iron_gauntlets", dropRate: 0.25 },
            { id: "iron_greaves", dropRate: 0.25 },
            { id: "iron_boots", dropRate: 0.25 },
            { id: "leather_armor", dropRate: 0.20 },
            { id: "leather_leggings", dropRate: 0.20 },
            { id: "bronze_ingot", dropRate: 0.4, min: 1, max: 3 },
            { id: "steel_ingot", dropRate: 0.3, min: 1, max: 2 },
            { id: "warhammer", dropRate: 0.1 },
            { id: "glaive", dropRate: 0.08 },
            { id: "large_iron_key", dropRate: 0.5 },
            { id: "panzerkamfer_saddle", dropRate: 0.35 },        // the war beast's own saddle, cut down
            { id: "panzerian_spring_inserts", dropRate: 0.15 },
        ]
    },
    // Jaeger (act 3, JAEGER_BOSS): a Panzerian general's kit: his spring boots' inserts, his greatsword, the cold of the north. Beaten, he flees,
    // and leaves behind what came loose in the fight.
    "boss_jaeger_drops": {
        type: "independent",
        items: [
            { id: "panzerian_spring_inserts", dropRate: 0.5 },
            { id: "panzerian_greatsword", dropRate: 0.3 },
            { id: "insight_of_ice", dropRate: 0.5 },
            { id: "iron_gauntlets", dropRate: 0.3 },
            { id: "iron_boots", dropRate: 0.3 },
            { id: "steel_ingot", dropRate: 0.6, min: 2, max: 4 },   // a general's kit is steel
            { id: "iron_ingot", dropRate: 0.8, min: 2, max: 5 },
            { id: "healing_tonic", dropRate: 0.6, min: 1, max: 2 },
            { id: "kurtus_brew", dropRate: 0.4, min: 1, max: 2 },
            { id: "large_iron_key", dropRate: 0.5 },
        ]
    },
    // The Dry Kraken: salt and hide from the deep, what it swallowed on the sea floor and under the dunes, and the insights of earth and water.
    "boss_dry_kraken_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 1.0, min: 4, max: 7 },
            { id: "bone", dropRate: 0.8, min: 2, max: 4 },
            { id: "healing_tonic", dropRate: 0.6, min: 1, max: 3 },
            { id: "invigorating_tonic", dropRate: 0.4, min: 1, max: 2 },
            { id: "kurtus_brew", dropRate: 0.4, min: 1, max: 2 },
            { id: "insight_of_earth", dropRate: 0.3 },
            { id: "insight_of_water", dropRate: 0.3 },
            { id: "iron_ingot", dropRate: 0.5, min: 2, max: 4 },
            { id: "bronze_ingot", dropRate: 0.4, min: 1, max: 3 },
            { id: "steel_ingot", dropRate: 0.4, min: 1, max: 3 },   // blades it swallowed, from soldiers who went down with their ships
            { id: "shmindolyns_draught", dropRate: 0.15 },
            { id: "large_iron_key", dropRate: 0.5 },
            { id: "jar_of_shifting_sands", dropRate: 0.25 },
        ]
    },
    "boss_darius_drops": {
        type: "independent",
        items: [
            { id: "illuminating_herb", dropRate: 0.80, min: 2, max: 3 },
            { id: "healing_herb", dropRate: 0.50, min: 1, max: 3 },
            { id: "kurtus_brew", dropRate: 0.60, min: 1, max: 2 },
            { id: "insight_of_arcane", dropRate: 0.50 },
            { id: "insight_of_darkness", dropRate: 0.15 },
            { id: "tattered_hood", dropRate: 0.16 },
            { id: "cloth_hood", dropRate: 0.30 },
            { id: "cloth_robe", dropRate: 0.35 },
            { id: "cloth_gloves", dropRate: 0.30 },
            { id: "cloth_pants", dropRate: 0.30 },
            { id: "cloth_shoes", dropRate: 0.30 },
            { id: "illuminating_tonic", dropRate: 0.5, min: 1, max: 2 },
            { id: "healing_tonic", dropRate: 0.3 },
            { id: "smoke_bomb", dropRate: 0.4, min: 1, max: 2 },
            { id: "interior_map", dropRate: 0.3 },
            { id: "escape_rope", dropRate: 0.3 },
            { id: "linen", dropRate: 0.5, min: 2, max: 3 },
            { id: "small_iron_key", dropRate: 0.4 },
            { id: "large_iron_key", dropRate: 0.5 },
            { id: "nobles_ring", dropRate: 0.25 },   // a governor's ring
            // the Artificers' armor: Darius is the only one who carries any of it (rare)
            { id: "artificers_hood", dropRate: 0.04 },
            { id: "artificers_robe", dropRate: 0.04 },
            { id: "artificers_wraps", dropRate: 0.04 },
            { id: "artificers_leggings", dropRate: 0.04 },
            { id: "artificers_boots", dropRate: 0.04 },
        ]
    },
    // An Infernus Sentinel (the catacombs' boss): the large iron key to the hoard's iron chest beyond the last gate is always found in its rubble, with stone,
    // the arms of an older kingdom, and now and then a sliver of the night it was made of.
    "boss_sentinel_drops": {
        type: "independent",
        items: [
            { id: "large_iron_key", dropRate: 1.0 },
            { id: "stone", dropRate: 0.9, min: 3, max: 6 },
            { id: "iron_ingot", dropRate: 0.6, min: 1, max: 3 },
            { id: "iron_helmet", dropRate: 0.3 },
            { id: "iron_armor", dropRate: 0.25 },
            { id: "iron_gauntlets", dropRate: 0.3 },
            { id: "glaive", dropRate: 0.2 },
            { id: "warhammer", dropRate: 0.2 },
            { id: "insight_of_arcane", dropRate: 0.2 },
            { id: "insight_of_darkness", dropRate: 0.1 },
            { id: "kurtus_brew", dropRate: 0.5, min: 1, max: 2 },
            { id: "healing_tonic", dropRate: 0.5, min: 1, max: 2 },
            { id: "invigorating_tonic", dropRate: 0.4 },
            { id: "small_iron_key", dropRate: 0.35 },
        ]
    },

    // ------------------------------------------
    // SNOW AND CAVE CREATURES
    // ------------------------------------------
    // Bears: a heavy pelt, hide and bones; now and then one has eaten something that was not only earth (Bear Form is Insight of Earth's).
    "bear_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 0.70, min: 1, max: 3 },
            { id: "leather", dropRate: 0.64, min: 1, max: 2 },
            { id: "bone", dropRate: 0.30, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.08 },
            { id: "insight_of_earth", dropRate: 0.03 }
        ]
    },
    "snow_leopard_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 0.60, min: 1, max: 2 },
            { id: "leather", dropRate: 0.4, min: 1, max: 2 },
            { id: "bone", dropRate: 0.25, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.05 },
            { id: "insight_of_ice", dropRate: 0.03 }
        ]
    },
    // Cave spiders: webbing (as plant fibers), a few bones and cave stone; the rare one carries a bit of the cave's earth.
    "arachnid_drops": {
        type: "independent",
        items: [
            { id: "plant_fibers", dropRate: 0.30, min: 1, max: 2 },
            { id: "bone", dropRate: 0.20 },
            { id: "stone", dropRate: 0.15, min: 1, max: 2 },
            { id: "flint", dropRate: 0.10 },
            { id: "invigorating_herb", dropRate: 0.08 },
            { id: "insight_of_earth", dropRate: 0.02 },
            { id: "poison_throwing_knife", dropRate: 0.02 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "poisonous_ring", dropRate: 0.03 },
        ]
    },

    // ------------------------------------------
    // SNOWBOUND HUMANOIDS
    // ------------------------------------------
    // Frozen trapper: furs and traps-and-gear of a hunter lost to the cold, plus a spear and the odd frost focus.
    // the snow trio's heavy: what he carried into the cold, and the ice he froze in (characters/entityDefinitions.js FROSTBITTEN_WARRIOR)
    "frostbitten_warrior_drops": {
        type: "independent",
        items: [
            { id: "iron_ingot", dropRate: 0.35, min: 1, max: 3 },
            { id: "fur", dropRate: 0.30, min: 1, max: 2 },
            { id: "stone", dropRate: 0.25, min: 1, max: 2 },
            { id: "warhammer", dropRate: 0.08 },
            { id: "mace", dropRate: 0.06 },
            { id: "insight_of_ice", dropRate: 0.05 },
            { id: "iron_helmet", dropRate: 0.06 },
            { id: "iron_armor", dropRate: 0.05 },
            { id: "iron_gauntlets", dropRate: 0.05 },
            { id: "healing_herb", dropRate: 0.12 },
            { id: "kurtus_brew", dropRate: 0.03 },   // rare
            { id: "panzerian_helm", dropRate: 0.02 },   // rare: the Panzerian Warriors' armour (a frozen warrior wears it)
            { id: "panzerian_cuirass", dropRate: 0.02 },   // rare: the Panzerian Warriors' armour (a frozen warrior wears it)
            { id: "panzerian_gauntlets", dropRate: 0.02 },   // rare: the Panzerian Warriors' armour (a frozen warrior wears it)
            { id: "panzerian_greaves", dropRate: 0.02 },   // rare: the Panzerian Warriors' armour (a frozen warrior wears it)
            { id: "panzerian_sabatons", dropRate: 0.02 },   // rare: the Panzerian Warriors' armour (a frozen warrior wears it)
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "frozen_ring", dropRate: 0.03 },
        ]
    },
    // the snow trio's caster (characters/entityDefinitions.js RIME_HERMIT)
    "rime_hermit_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 0.35, min: 1, max: 2 },
            { id: "illuminating_herb", dropRate: 0.15, min: 1, max: 2 },
            { id: "insight_of_ice", dropRate: 0.12 },
            { id: "insight_of_wind", dropRate: 0.05 },
            { id: "cloth_robe", dropRate: 0.12 },
            { id: "cloth_hood", dropRate: 0.10 },
            { id: "tattered_hood", dropRate: 0.032 },
            { id: "illuminating_tonic", dropRate: 0.06 },
            { id: "linen", dropRate: 0.1 },
            { id: "smoke_bomb", dropRate: 0.05 },
            { id: "kurtus_brew", dropRate: 0.06 },
            // rare: an elemental ring (itemDefinitions.js ELEMENTAL RINGS)
            { id: "frozen_ring", dropRate: 0.04 },
        ]
    },
    "frozen_trapper_drops": {
        type: "independent",
        items: [
            { id: "fur", dropRate: 0.40, min: 1, max: 2 },
            { id: "leather", dropRate: 0.4, min: 1, max: 2 },
            { id: "flint", dropRate: 0.15 },
            { id: "torch", dropRate: 0.15 },
            { id: "healing_herb", dropRate: 0.172 },
            { id: "spear", dropRate: 0.08 },
            { id: "dagger", dropRate: 0.05 },
            { id: "tattered_hood", dropRate: 0.04 },
            { id: "tattered_gloves", dropRate: 0.024 },
            { id: "tattered_boots", dropRate: 0.024 },
            { id: "leather_boots", dropRate: 0.03 },
            { id: "leather_bracers", dropRate: 0.03 },
            { id: "insight_of_ice", dropRate: 0.10 },
            { id: "bear_trap", dropRate: 0.12 },
            { id: "throwing_knife", dropRate: 0.15, min: 1, max: 3 },
            { id: "poison_throwing_knife", dropRate: 0.05 },
            { id: "bedroll", dropRate: 0.05 },
            { id: "shortbow", dropRate: 0.05 },
            { id: "small_iron_key", dropRate: 0.06 },
            { id: "large_iron_key", dropRate: 0.02 },
            { id: "quiver", dropRate: 0.03 },   // rare
            { id: "panzerian_helm", dropRate: 0.01 },   // rare: the Panzerian Warriors' armour
            { id: "panzerian_cuirass", dropRate: 0.01 },   // rare: the Panzerian Warriors' armour
            { id: "panzerian_gauntlets", dropRate: 0.01 },   // rare: the Panzerian Warriors' armour
            { id: "panzerian_greaves", dropRate: 0.01 },   // rare: the Panzerian Warriors' armour
            { id: "panzerian_sabatons", dropRate: 0.01 },   // rare: the Panzerian Warriors' armour
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "hunting_arrows", dropRate: 0.08, min: 3, max: 8 },
            { id: "broadhead_arrows", dropRate: 0.04, min: 3, max: 8 },
            { id: "frost_arrows", dropRate: 0.03, min: 3, max: 8 },
        ]
    },
    // ------------------------------------------
    // SHACKLED UNDEAD (the caves)
    // ------------------------------------------
    // Old bones and what the dead still carry: bones to grind, a rusted blade, scraps of armor.
    "skeletal_warrior_drops": {
        type: "independent",
        items: [
            { id: "bone", dropRate: 0.60, min: 1, max: 3 },
            { id: "iron_ingot", dropRate: 0.10 },
            { id: "shortsword", dropRate: 0.08 },
            { id: "spear", dropRate: 0.05 },
            { id: "wooden_buckler", dropRate: 0.05 },
            { id: "tattered_shirt", dropRate: 0.016 },
            { id: "tattered_gloves", dropRate: 0.016 },
            { id: "tattered_pants", dropRate: 0.016 },
            { id: "tattered_boots", dropRate: 0.016 },
            { id: "iron_helmet", dropRate: 0.02 },
            { id: "iron_armor", dropRate: 0.02 },
            { id: "insight_of_darkness", dropRate: 0.02 },
            { id: "small_iron_key", dropRate: 0.05 },
            { id: "large_iron_key", dropRate: 0.03 },
        ]
    },
    // A skull that carried a spark of the old magic: bone, a little insight, the odd dark or arcane focus.
    "floating_skull_drops": {
        type: "independent",
        items: [
            { id: "bone", dropRate: 0.50, min: 1, max: 2 },
            { id: "illuminating_herb", dropRate: 0.10 },
            { id: "kurtus_brew", dropRate: 0.03 },
            { id: "insight_of_darkness", dropRate: 0.08 },
            { id: "insight_of_arcane", dropRate: 0.05 }
        ]
    },
    // The robed dead of a forgotten order: cloth, herbs and the focus of each half of their rites (light and dark).
    "ancient_cultist_drops": {
        type: "independent",
        items: [
            { id: "bone", dropRate: 0.40, min: 1, max: 2 },
            { id: "illuminating_herb", dropRate: 0.15, min: 1, max: 2 },
            { id: "healing_herb", dropRate: 0.08 },
            { id: "kurtus_brew", dropRate: 0.10 },
            { id: "insight_of_darkness", dropRate: 0.20 },
            { id: "insight_of_light", dropRate: 0.20 },
            { id: "tattered_hood", dropRate: 0.08 },
            { id: "cloth_hood", dropRate: 0.10 },
            { id: "cloth_robe", dropRate: 0.12 },
            { id: "cloth_gloves", dropRate: 0.08 },
            { id: "cloth_pants", dropRate: 0.06 },
            { id: "cloth_shoes", dropRate: 0.06 },
            { id: "linen", dropRate: 0.1 },
            { id: "illuminating_tonic", dropRate: 0.05 },
            { id: "small_iron_key", dropRate: 0.06 },
            { id: "large_iron_key", dropRate: 0.06 },
        ]
    },

    "watchman_drops": {
        type: "independent",
        items: [
            { id: "healing_herb", dropRate: 0.19 },
            { id: "leather", dropRate: 0.24, min: 1, max: 2 },
            { id: "iron_ingot", dropRate: 0.10, min: 1, max: 2 },
            { id: "crossbow", dropRate: 0.06 },
            { id: "leather_helmet", dropRate: 0.04 },
            { id: "leather_armor", dropRate: 0.04 },
            { id: "iron_helmet", dropRate: 0.02 },
            { id: "torch", dropRate: 0.15 },
            { id: "throwing_knife", dropRate: 0.1, min: 1, max: 2 },
            { id: "bronze_ingot", dropRate: 0.04 },
            { id: "shortbow", dropRate: 0.04 },
            { id: "glaive", dropRate: 0.03 },
            { id: "small_iron_key", dropRate: 0.1 },
            { id: "large_iron_key", dropRate: 0.04 },
            { id: "quiver", dropRate: 0.03 },   // rare
            { id: "artificers_hood", dropRate: 0.015 },   // rare: the Artificers' armour (the garrison's quartermaster's)
            { id: "artificers_robe", dropRate: 0.015 },   // rare: the Artificers' armour (the garrison's quartermaster's)
            { id: "artificers_wraps", dropRate: 0.015 },   // rare: the Artificers' armour (the garrison's quartermaster's)
            { id: "artificers_leggings", dropRate: 0.015 },   // rare: the Artificers' armour (the garrison's quartermaster's)
            { id: "artificers_boots", dropRate: 0.015 },   // rare: the Artificers' armour (the garrison's quartermaster's)
            // arrows for the ammo slot (items/ammo.js), a handful at a time: each shot spends one
            { id: "hunting_arrows", dropRate: 0.06, min: 3, max: 8 },
            { id: "bodkin_arrows", dropRate: 0.03, min: 3, max: 8 },
        ]
    },
    // the Wild Hunt's clean kill (story/encounters/wildHunt.js successful_hunt): a whole deer skinned, a large haul of leather
    "wild_hunt_deer": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 1.0, min: 10, max: 14 },
            { id: "fur", dropRate: 0.6, min: 2, max: 4 },
            { id: "bone", dropRate: 0.6, min: 2, max: 3 },
        ]
    },
    "deer_drops": {
        type: "independent",
        items: [
            { id: "leather", dropRate: 1.0, min: 2, max: 4 },
            { id: "bone", dropRate: 0.4, min: 1, max: 2 },
            { id: "fur", dropRate: 0.25, min: 1, max: 2 },
        ]
    }
};

// ==========================================
// CONTAINERS you search on the map (map objects with `interaction.type: 'SEARCH'`, see world/mapObjectDefinitions.js): each holds what you would
// expect to find in it. One item per roll; the searcher rolls 1 or 2 times, and now and then finds the thing empty.
// What everyone can make from the start (torches, tonics, bedrolls: craftingRecipeDefinitions.js KNOWN_RECIPES) and ingots are scarce in all of them.
// ==========================================
// A crate: cargo and building stock, and the odd tool.
LootTableDefinitions.container_crate = {
    type: "weighted",
    items: [
        { id: "soft_wood", weight: 30, min: 1, max: 3 },
        { id: "hard_wood", weight: 22, min: 1, max: 2 },   // (a crate: still copper often, ambushers.test.js)
        { id: "stone", weight: 14, min: 1, max: 3 },
        { id: "coal", weight: 14, min: 1, max: 2 },
        { id: "iron_ore", weight: 10, min: 1, max: 2 },
        { id: "copper_ore", weight: 32, min: 1, max: 3 },     // copper and small keys: much more common in crates and barrels than anywhere else
        { id: "copper_ingot", weight: 2, min: 1, max: 2 },
        { id: "small_iron_key", weight: 14, min: 1, max: 1 },
        { id: "tin_ore", weight: 8, min: 1, max: 2 },
        { id: "iron_ingot", weight: 1, min: 1, max: 2 },
        { id: "torch", weight: 2, min: 1, max: 2 },
        { id: "escape_rope", weight: 4, min: 1, max: 1 },
        { id: "pickaxe", weight: 2, min: 1, max: 1 },
        { id: "kurtus_brew", weight: 3, min: 1, max: 1 }      // rare: a bottle someone hid in the cargo
    ]
};
// A barrel: stored provisions and drink, and now and then something useful tucked in among them.
LootTableDefinitions.container_barrel = {
    type: "weighted",
    items: [
        { id: "salt", weight: 24, min: 1, max: 3 },
        { id: "wheat", weight: 22, min: 1, max: 3 },
        { id: "kurtus_brew", weight: 2, min: 1, max: 1 },     // rare: a bottle of Kurtus's Brew in among the stores (in every crate and barrel)
        { id: "coal", weight: 12, min: 1, max: 2 },
        { id: "flint", weight: 10, min: 1, max: 2 },
        { id: "torch", weight: 1.5, min: 1, max: 2 },
        { id: "plant_fibers", weight: 8, min: 1, max: 2 },
        { id: "healing_herb", weight: 8, min: 1, max: 1 },
        { id: "healing_tonic", weight: 0.6, min: 1, max: 1 },
        { id: "escape_rope", weight: 3, min: 1, max: 1 },
        { id: "copper_ore", weight: 14, min: 1, max: 2 },     // copper and small keys tucked in among the stores
        { id: "copper_ingot", weight: 1.5, min: 1, max: 1 },
        { id: "small_iron_key", weight: 12, min: 1, max: 1 }
    ]
};
// An ancient barrel in the catacombs: what the dead were sent off with, oils and tonics gone strange with age, bones.
LootTableDefinitions.container_ancient_barrel = {
    type: "weighted",
    items: [
        { id: "bone", weight: 24, min: 1, max: 3 },
        { id: "linen", weight: 18, min: 1, max: 2 },
        { id: "torch", weight: 1.5, min: 1, max: 2 },
        { id: "bandage", weight: 12, min: 1, max: 2 },
        { id: "healing_tonic", weight: 1, min: 1, max: 1 },
        { id: "invigorating_tonic", weight: 1, min: 1, max: 1 },
        { id: "illuminating_tonic", weight: 1, min: 1, max: 1 },
        { id: "antidote", weight: 6, min: 1, max: 1 },
        { id: "illuminating_herb", weight: 6, min: 1, max: 2 },
        { id: "kurtus_brew", weight: 2, min: 1, max: 1 },     // rare
        { id: "copper_ore", weight: 6, min: 1, max: 2 },
        { id: "copper_ingot", weight: 1, min: 1, max: 2 },   // grave goods: copper, and the keys to what the dead left locked
        { id: "small_iron_key", weight: 12, min: 1, max: 1 }
    ]
};
// A ruined barrel in the catacombs: burst long ago; mostly its own staves, and whatever rolled out and was never picked up.
LootTableDefinitions.container_ruined_barrel = {
    type: "weighted",
    items: [
        { id: "soft_wood", weight: 40, min: 1, max: 2 },
        { id: "bone", weight: 22, min: 1, max: 2 },
        { id: "plant_fibers", weight: 12, min: 1, max: 2 },
        { id: "linen", weight: 10, min: 1, max: 1 },
        { id: "torch", weight: 1.5, min: 1, max: 1 },
        { id: "salt", weight: 6, min: 1, max: 1 },
        { id: "copper_ore", weight: 10, min: 1, max: 2 },
        { id: "small_iron_key", weight: 8, min: 1, max: 1 },
        { id: "kurtus_brew", weight: 2, min: 1, max: 1 }      // rare: one bottle that never broke
    ]
};
// A crate packed with sacks: provisions and dry goods.
LootTableDefinitions.container_crate_sack = {
    type: "weighted",
    items: [
        { id: "wheat", weight: 34, min: 1, max: 3 },
        { id: "salt", weight: 18, min: 1, max: 2 },
        { id: "plant_fibers", weight: 14, min: 1, max: 3 },
        { id: "cotton", weight: 12, min: 1, max: 2 },
        { id: "healing_herb", weight: 12, min: 1, max: 2 },
        { id: "bandage", weight: 10, min: 1, max: 2 },
        { id: "aloe", weight: 6, min: 1, max: 1 },
        { id: "antidote", weight: 4, min: 1, max: 1 },
        { id: "copper_ore", weight: 9, min: 1, max: 2 },
        { id: "copper_ingot", weight: 1.5, min: 1, max: 1 },
        { id: "small_iron_key", weight: 10, min: 1, max: 1 },
        { id: "kurtus_brew", weight: 2, min: 1, max: 1 }      // rare
    ]
};
// A traveller's pack, or a sack of goods: grain, supplies and bedding.
LootTableDefinitions.container_sacks = {
    type: "weighted",
    items: [
        { id: "wheat", weight: 26, min: 1, max: 3 },
        { id: "cotton", weight: 14, min: 1, max: 2 },
        { id: "plant_fibers", weight: 12, min: 1, max: 2 },
        { id: "fur", weight: 8, min: 1, max: 1 },
        { id: "leather", weight: 13, min: 1, max: 1 },
        { id: "bandage", weight: 12, min: 1, max: 2 },
        { id: "healing_herb", weight: 10, min: 1, max: 2 },
        { id: "torch", weight: 1.5, min: 1, max: 1 },
        { id: "throwing_knife", weight: 5, min: 1, max: 2 },
        { id: "bedroll", weight: 0.6, min: 1, max: 1 },
        { id: "small_iron_key", weight: 2, min: 1, max: 1 }
    ]
};
// A wardrobe: clothes, cloth and whatever has been folded away in it (a leather piece now and then, an artificer's very rarely).
LootTableDefinitions.container_wardrobe = {
    type: "weighted",
    items: [
        { id: "tattered_hood", weight: 5 },
        { id: "tattered_shirt", weight: 5 },
        { id: "tattered_gloves", weight: 5 },
        { id: "tattered_pants", weight: 5 },
        { id: "tattered_boots", weight: 5 },
        { id: "cloth_hood", weight: 6 },
        { id: "cloth_robe", weight: 4 },
        { id: "cloth_gloves", weight: 6 },
        { id: "cloth_pants", weight: 5 },
        { id: "cloth_shoes", weight: 6 },
        // now and then a leather piece put away (about one search in fifteen), and very rarely an artificer's (about one in 250)
        { id: "leather_helmet", weight: 1.6 },
        { id: "leather_armor", weight: 1.6 },
        { id: "leather_bracers", weight: 1.6 },
        { id: "leather_leggings", weight: 1.6 },
        { id: "leather_boots", weight: 1.6 },
        { id: "artificers_hood", weight: 0.1 },
        { id: "artificers_robe", weight: 0.1 },
        { id: "artificers_wraps", weight: 0.1 },
        { id: "artificers_leggings", weight: 0.1 },
        { id: "artificers_boots", weight: 0.1 },
        { id: "cotton", weight: 14, min: 1, max: 3 },
        { id: "linen", weight: 8, min: 1, max: 2 },
        { id: "fur", weight: 6, min: 1, max: 2 },
        { id: "bedroll", weight: 3, min: 1, max: 1 }
    ]
};

// Chests inside a ruined castle (biome CASTLE_INTERIOR's defaultLootTable): the garrison's stores, its arms and armour, coin's worth of metal
LootTableDefinitions.castle = {
    type: "weighted",
    items: [
        { id: "iron_ingot", weight: 40, min: 1, max: 3 },
        { id: "bronze_ingot", weight: 25, min: 1, max: 2 },
        { id: "steel_ingot", weight: 6, min: 1, max: 1 },
        { id: "leather", weight: 40, min: 1, max: 2 },
        { id: "healing_herb", weight: 40, min: 1, max: 3 },
        { id: "bandage", weight: 25, min: 1, max: 2 },
        { id: "healing_tonic", weight: 10, min: 1, max: 1 },
        { id: "kurtus_brew", weight: 5, min: 1, max: 1 },
        { id: "torch", weight: 20, min: 1, max: 2 },
        { id: "throwing_knife", weight: 18, min: 1, max: 3 },
        { id: "shortsword", weight: 8 },
        { id: "spear", weight: 7 },
        { id: "warhammer", weight: 6 },
        { id: "glaive", weight: 5 },
        { id: "crossbow", weight: 5 },
        { id: "executioners_axe", weight: 2 },
        { id: "leather_armor", weight: 8 },
        { id: "iron_helmet", weight: 6 },
        { id: "iron_armor", weight: 4 },
        { id: "iron_gauntlets", weight: 5 },
        { id: "iron_greaves", weight: 5 },
        { id: "iron_boots", weight: 5 }
    ]
};

// The HOUSE_INTERIOR biome's defaultLootTable is "house"; point it at the house_interior table.
LootTableDefinitions.house = LootTableDefinitions.house_interior;

/* The chance, each roll, of a recipe the party does not know yet (items/recipes.js): chests most of all, then whoever still had a trade, or a pack.
   In a crate or a barrel, hardly ever. */
const RECIPE_CHANCES = {
    plains: 0.12, desert: 0.12, cave: 0.12, castle: 0.12, house_interior: 0.12, battlefield_loot: 0.08, alterian_officer_loot: 0.1, old_grave_loot: 0.06,
    ruined_carriage_valuables: 0.1, iron_chest_loot: 0.15,
    merchant_drops: 0.5, legionary_drops: 0.06, madman_drops: 0.06, magic_addict_drops: 0.05, scorched_vagrant_drops: 0.06, watchman_drops: 0.06,
    frozen_trapper_drops: 0.06, ancient_cultist_drops: 0.05, arc_knight_drops: 0.2,
    container_crate: 0.01, container_barrel: 0.01, container_crate_sack: 0.01, container_sacks: 0.02, container_wardrobe: 0.03,
};
for (const [id, chance] of Object.entries(RECIPE_CHANCES)) LootTableDefinitions[id].recipe = chance;

/* Items a roll can leave out (a ROLL_LOOT_TABLE payload `exclude`: set names from here and / or plain item ids). A chest is a find, so it never
   hands out the common stuff you trip over on the road: raw wood, fibres, stone, flint and the like, and the tattered rags. */
export const LootExclusionSets = {
    /* The common crafting materials: what lies about on the ground or comes off any carcass. No encounter hands them out, chests included (every
       encounter's ROLL_LOOT_TABLE leaves them out, frontend/src/screens/encounter/encounterLogic.js): a reward is something worth the trouble.
       Crates, barrels and sacks still hold them: that is what they are for. Ores and ingots are not on it, nor hard wood or leather (worth having). */
    common_materials: ['plant_fibers', 'soft_wood', 'stone', 'flint', 'sand', 'wheat', 'cotton', 'bone', 'salt', 'coal', 'fur'],
    low_tier: [
        'plant_fibers', 'soft_wood', 'hard_wood', 'stone', 'flint', 'sand', 'wheat', 'cotton', 'bone',
        'tattered_hood', 'tattered_shirt', 'tattered_gloves', 'tattered_pants', 'tattered_boots',
        'wooden_club', 'quarterstaff', 'fur', 'salt', 'coal', 'copper_ore', 'tin_ore', 'iron_ore', 'leather', 'torch',
        'healing_herb', 'invigorating_herb', 'illuminating_herb', 'choking_nettle', 'bandage', 'aloe', 'antidote', 'linen', 'copper_ingot',
    ],
};
