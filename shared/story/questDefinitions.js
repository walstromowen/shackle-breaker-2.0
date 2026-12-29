export const QuestDefinitions = {
    // ========================================================
    // MAIN QUESTLINE (SHACKLED)
    // ========================================================
    // Every step of the questline is handed out, and most are handed in, by the Hooded Stranger (turnIn: talk to him; the journal has no Collect for
    // these). The rest finish by themselves (autoComplete: QuestSystem.settle, as soon as the player is back on the map) and start the next step
    // (rewards.quests). Nothing is ever collected from the journal, and the journal is never without a step of the line: from the first "find
    // someone" to the camp in the snow, the next one starts as the last one ends (backend/test/mainquest.test.js walks the whole line).
    "shackled_stranger": {
        id: "shackled_stranger",
        name: "The Broken Line",
        description: "The chain that bound you to the line has broken, and the convoy marched on into the dark without you. The shackles are still locked around your wrists. Everyone on the road laughs at nothing. Somewhere in the villages, in a workshop where the forge is still lit, there may be someone who can help.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_find_stranger", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Find someone who can help" }
        ],
        rewards: { exp: 20 }
    },
    // The first meeting's gift (hoodedStranger.js meet_5): iron, leather or cloth, of the player's choosing, to use as they see fit; make anything
    // at his stations (craft '*': questSystem.js), and show him (handed in as he greets you, offer_shackled1).
    "stranger_garb_iron": {
        id: "stranger_garb_iron",
        name: "Something Useful",
        description: "The hooded stranger gave you iron and fur. \"You won't survive long with garb like that.\" Make whatever you need of it at the stations in the back of his shop (the anvil works iron). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_iron_armor", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "stranger_garb_cloth": {
        id: "stranger_garb_cloth",
        name: "Something Useful",
        description: "The hooded stranger gave you linen and cotton. \"You won't survive long with garb like that.\" Make whatever you need of it at the stations in the back of his shop (the tailor's bench sews cloth). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_cloth_robe", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "stranger_garb_leather": {
        id: "stranger_garb_leather",
        name: "Something Useful",
        description: "The hooded stranger gave you leather and fur. \"You won't survive long with garb like that.\" Make whatever you need of it at the stations in the back of his shop (the tailor's bench works leather). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_leather_armor", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "shackled1": {
        id: "shackled1",
        name: "Our Neighbors",
        turnIn: "HOODED_STRANGER",
        description: "You went back to the hooded stranger, still determined. \"We are not the first, you and I.\" Others wear the same iron, and laugh in the grass. He wants you to meet them. \"And when you do, make it quick.\"",
        objectives: [
            // any three madmen killed: the ones on the map or any that ambush the party
            { id: "obj_kill_madmen_part_1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3, description: "Kill three madmen" }
        ],
        rewards: { exp: 70, currency: 50 }
    },
    // Not handed in to him: it finishes as the second one falls, and what the last of them raved about starts the search for the stone (shackled7).
    "shackled3": {
        id: "shackled3",
        name: "Sparks of the Mad",
        autoComplete: true,
        description: "The shackles have no keyhole, and the weight on your spirit is as heavy as the iron. The ravings of the mad are not all nonsense: they speak of stones fallen from the sky, and of soldiers in the old colors who search for one still. Many of the mad still conjure sparks and cannot stop. Listen closely, then put them down.",
        objectives: [
            { id: "obj_kill_magic_addicts", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2 }
        ],
        rewards: {
            exp: 410,
            currency: 200,
            items: [
                { id: "healing_tonic", amount: 1 },
                { id: "bedroll", amount: 1 }
            ],
            quests: ["shackled7"]
        }
    },
    // Started when the magic addicts are collected (shackled3). The stone lies under one of three old gravestones pinned on the map (world.strangerGrave,
    // world.strangerGraveDecoys, WorldManager.noticeStrangerGrave); digging it up (story/encounters/oldGravestone.js) grants stranger_stone_dug, and
    // the player takes it to the hooded man (turnIn): the hand-in rouses the Arc Knight at his gate.
    "shackled7": {
        id: "shackled7",
        name: "What the Dead Keep",
        turnIn: "HOODED_STRANGER",
        description: "The last of the casters raved of a stone from the sky, buried in an old grave out where nobody walks. Three old graves near the hooded man's workshop are marked on your map; the stone lies under one of them. A legionary in the old colors is searching for it too: put him down. Dig until you find it, then take it to the hooded man, as he asked.",
        objectives: [
            { id: "obj_kill_legionary", type: "kill_enemy", targetId: "LEGIONARY", amount: 1 },   // the one hunting for it: the chain's only legionary, and no watchmen
            { id: "obj_dig_stone", type: "milestone", targetId: "stranger_stone_dug", amount: 1, description: "Find the stone under one of the marked graves" }
        ],
        rewards: {
            exp: 850,
            currency: 350,
            items: [
                { id: "torch", amount: 3 },
                { id: "interior_map", amount: 1 }
            ] }
    },
    // Started by handing in the stone (hoodedStranger.js turnin_shackled7: the knight at the gate); done when he falls (arc_knight_slain, granted in
    // arcKnight.js fallen_2), and handed in by the scene after the fight, which starts shackled_altar.
    "shackled_knight": {
        id: "shackled_knight",
        name: "The Knight at the Gate",
        turnIn: "HOODED_STRANGER",
        description: "No sooner had you shown the hooded man the stone than he heard someone at the gate of his yard, the only way out. A knight in blackened plate stands there, his sword a bar of living flame. Prepare yourself, then face him.",
        objectives: [
            { id: "obj_slay_arc_knight", type: "milestone", targetId: "arc_knight_slain", amount: 1, description: "Face the knight at the gate" }
        ],
        rewards: { exp: 300 }
    },
    // Started after the Arc Knight (arcKnight.js fallen_m4): he marks a cave with an altar on the map and goes ahead to wait outside it, at its
    // mouth (WorldManager.noticeStrangerAltar pins it). Handed in when he is found there (hoodedStranger.js meet_altar), which gives shackled8, Darius.
    "shackled_altar": {
        id: "shackled_altar",
        name: "Meet Me in the Dark",
        turnIn: "HOODED_STRANGER",
        description: "The knight is dead, and the voices have found you too. \"We can't stay here long.\" The hooded man drew a cave on your map and went on ahead. Gather your things, prepare yourself well, and find him at the mouth of the cave.",
        objectives: [
            { id: "obj_find_stranger_altar", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Find the hooded man outside the marked cave" }
        ],
        rewards: { exp: 100, quests: ["shackled8"] }
    },
    // Done when Darius falls (and handed in by "A Dark Truth", story/encounters/story/actTwo.js): the end of act I. Its rewards start shackled_sands.
    "shackled8": {
        id: "shackled8",
        name: "The Groveler",
        autoComplete: true,
        description: "The hooded man waits at the mouth of the cave he marked on your map. Deep inside, beside an altar, Darius the Groveler, the governor who lost the king's stone, kneels in the dark. Put an end to his groveling.",
        objectives: [
            { id: "obj_kill_darius", type: "kill_enemy", targetId: "DARIUS_THE_GROVELER", amount: 1 }
        ],
        rewards: {
            exp: 1070,
            currency: 400,
            items: [
                { id: "healing_tonic", amount: 3 },
                { id: "invigorating_tonic", amount: 2 }
            ],
            quests: ["shackled_sands"]
        }
    },
    // Act II's first step: Darius is dead and the hooded man has gone ahead to the desert ("Meet me in the sands", hoodedStranger.js stone_given). He
    // is found in the crafting tent of the first desert fort entered (interiorFactory.js workshopResident): turnin_shackled8 hands it in, and goes
    // straight on into the search for Codey.
    "shackled_sands": {
        id: "shackled_sands",
        name: "Meet Me in the Sands",
        turnIn: "HOODED_STRANGER",
        description: "Darius is dead. \"It was never the stone,\" he said at the end. \"Mind what you give.\" Your shackles were warm when you climbed out of the dark, and they have not cooled since. The hooded man went on ahead to the desert. He will be waiting in the crafting tent of a desert fort.",
        objectives: [
            { id: "obj_find_stranger_sands", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Find the hooded man in a desert fort's crafting tent" }
        ],
        rewards: {
            exp: 1150,
            currency: 500,
            items: [
                { id: "healing_tonic", amount: 3 },
                { id: "invigorating_tonic", amount: 2 }
            ]
        }
    },

    // ========================================================
    // THE ROYAL GUARD (started from the officer in the Aftermath encounter)
    // The big iron key opens the iron chests at the bottom of the caves.
    // ========================================================
    "alterian_sealed_orders": {
        id: "alterian_sealed_orders",
        name: "Sealed Orders",
        description: "Sealed orders bearing the Royal Guard crest. The cursed soldiers who stalk the roads are to be put down. The orders end with a promise: an iron key, for those who see it done.",
        objectives: [
            { id: "obj_orders_legionaries", type: "kill_enemy", targetId: "LEGIONARY", amount: 4 },
            { id: "obj_orders_watchmen", type: "kill_enemy", targetId: "WATCHMAN", amount: 2 }
        ],
        rewards: {
            exp: 750,
            currency: 150,
            items: [
                { id: "large_iron_key", amount: 1 },
                { id: "healing_tonic", amount: 2 }
            ]
        }
    },

    // ========================================================
    // GENERAL SIDE QUESTS
    // ========================================================
    "cursed_populace": {
        id: "cursed_populace",
        name: "Cursed Populace",
        description: "A dead man's journal, left in a ruined carriage on the plains: a whole town gone mad. \"They were not themselves. I am no longer sure they are still men.\" The madmen who wander the plains came from somewhere. Find out what they have become.",   // started from the Ruined Carriage (encounters/ruinedCarriage.js)
        objectives: [
            { id: "obj_kill_madmen", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 100 }
    },
    "unnatural_flora": {
        id: "unnatural_flora",
        name: "Unnatural Flora",
        description: "Once ordinary flora seems to pulse with an otherworldly energy.",
        objectives: [
            { id: "obj_get_healing_herbs", type: "obtain_item", targetId: "healing_herb", amount: 2 },
            { id: "obj_get_invigorating_herbs", type: "obtain_item", targetId: "invigorating_herb", amount: 2 }
        ],
        rewards: { exp: 150, items: [{ id: "insight_of_earth", amount: 1 }], currency: 50, quests: ["cure_the_afflicted"] }
    },
    "men_no_less": {
        id: "men_no_less",
        name: "Men No Less",
        description: "Some of the afflicted bear their madness more lightly than the rest. One of them may yet be reached.",
        objectives: [
            { id: "obj_cure_madmen", type: "kill_enemy", targetId: "MAD_MAN", amount: 2 },
            { id: "obj_cure_madmage", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2 },
            { id: "obj_cure_madmen_rotter", type: "kill_enemy", targetId: "ROTTER", amount: 2 }
        ],
        rewards: { 
            exp: 225, 
            currency: 150, 
            companions: [{ id: "MAD_MAN", overrides: { name: "survivor" } }] 
        }
    },
    'blacksmith_apprentice': {
    id: 'blacksmith_apprentice',
    title: 'The Blacksmith\'s Test',
    description: 'Prove your worth by forging a Short Sword.',
    objectives: [
        { 
            type: 'craft',
            targetId: 'shortsword', 
            amount: 1 // <-- Replaced requiredQty: 1
            // Removed currentQty: 0
        }
    ]
},



    // ========================================================
    // TRAVELER QUESTLINE
    // ========================================================
    "bg_traveler_1": {
        id: "bg_traveler_1",
        name: "The Late Arrival",
        description: "You came to Altus for its wonders, and arrived too late. Outside the gates, men laugh with a gleam that is not their own.",
        objectives: [
            { id: "obj_trav1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_traveler_2"] }
    },
    "bg_traveler_2": {
        id: "bg_traveler_2",
        name: "Stark Contrast",
        description: "The towers of the capital stand in the distance. The villages beneath them lie in ruin, and the air is foul. The country road may offer more.",
        objectives: [
            { id: "obj_trav2", type: "obtain_item", targetId: "healing_herb", amount: 3 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_traveler_3"] }
    },
    "bg_traveler_3": {
        id: "bg_traveler_3",
        name: "The Horrifying Truth",
        description: "Men toss a ball of fire and laugh. An armored guard takes the flame from them, and joins the laughter.",
        objectives: [
            { id: "obj_trav3", type: "kill_enemy", targetId: "LEGIONARY", amount: 2 },
            { id: "obj_trav3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "cloth_shoes", amount: 1 },
                { id: "shortbow", amount: 1 },
                { id: "escape_rope", amount: 1 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // BLACKSMITH QUESTLINE
    // ========================================================
    "bg_blacksmith_1": {
        id: "bg_blacksmith_1",
        name: "A Desperate Order",
        description: "No customers since the artifact was found. Then a desperate man wants a sword, and wants it now. Iron is needed.",
        objectives: [
            { id: "obj_bs1", type: "obtain_item", targetId: "iron_ingot", amount: 1 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_blacksmith_2"] }
    },
    "bg_blacksmith_2": {
        id: "bg_blacksmith_2",
        name: "Hard Work",
        description: "The forge asks much of a body. Herbs grow nearby that restore strength.",
        objectives: [
            { id: "obj_bs2", type: "obtain_item", targetId: "invigorating_herb", amount: 3 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_blacksmith_3"] }
    },
    "bg_blacksmith_3": {
        id: "bg_blacksmith_3",
        name: "The Cost of Enabling",
        description: "The sword was meant for a man who now howls at the sky. He is not the last.",
        objectives: [
            { id: "obj_bs3", type: "kill_enemy", targetId: "MAD_MAN", amount: 2 },
            { id: "obj_bs3b", type: "kill_enemy", targetId: "LEGIONARY", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "shortsword", amount: 1 },
                { id: "iron_gauntlets", amount: 1 },
                { id: "warhammer", amount: 1 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // RANGER QUESTLINE
    // ========================================================
    "bg_ranger_1": {
        id: "bg_ranger_1",
        name: "The Shifting Hunt",
        description: "The beasts of the woods are changing. Strange growths, a rabid hunger. The wolves must be culled before it spreads.",
        objectives: [
            { id: "obj_ran1", type: "kill_enemy", targetId: "WOLF", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_ranger_2"] }
    },
    "bg_ranger_2": {
        id: "bg_ranger_2",
        name: "The Bleeding Earth",
        description: "A stream runs glowing from the capital. Cleaner herbs grow deeper in the woods.",
        objectives: [
            { id: "obj_ran2", type: "obtain_item", targetId: "healing_herb", amount: 3 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_ranger_3"] }
    },
    "bg_ranger_3": {
        id: "bg_ranger_3",
        name: "Unnatural Prey",
        description: "Rangers drank the tainted water and became the very things they hunted. The curse seeps into the soil of Altus, and into the beasts of the cold peaks.",
        objectives: [
            { id: "obj_ran3", type: "kill_enemy", targetId: "ROTTER", amount: 2 },
            { id: "obj_ran3b", type: "kill_enemy", targetId: "SNOW_LEOPARD", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "dagger", amount: 1 },
                { id: "leather_armor", amount: 1 },
                { id: "shortbow", amount: 1 },
                { id: "bear_trap", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // SCHOLAR QUESTLINE
    // ========================================================
    "bg_scholar_1": {
        id: "bg_scholar_1",
        name: "A Dangerous Hypothesis",
        description: "Magic is life itself, a colleague claimed. He proved it, and turned rabid.",
        objectives: [
            { id: "obj_sch1", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_scholar_2"] }
    },
    "bg_scholar_2": {
        id: "bg_scholar_2",
        name: "Erratic Variables",
        description: "The residue of magic is erratic, and its nearness brings headaches. Herbs may clear the mind.",
        objectives: [
            { id: "obj_sch2", type: "obtain_item", targetId: "illuminating_herb", amount: 2 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_scholar_3"] }
    },
    "bg_scholar_3": {
        id: "bg_scholar_3",
        name: "A Flawed Science",
        description: "The energy of the artifact is corrosive to the mind, yet the first to fall were the ones who worked with it longest. Perhaps the fault was never the artifact alone.",
        objectives: [
            { id: "obj_sch3", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 3 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_arcane", amount: 1 },
                { id: "cloth_robe", amount: 1 },
                { id: "illuminating_tonic", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // WARRIOR QUESTLINE
    // ========================================================
    "bg_warrior_1": {
        id: "bg_warrior_1",
        name: "A New Fear",
        description: "The warriors of Altus were once respected. Now the guard stands like statues, and falls upon any who approach.",
        objectives: [
            { id: "obj_war1", type: "kill_enemy", targetId: "LEGIONARY", amount: 2 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_warrior_2"] }
    },
    "bg_warrior_2": {
        id: "bg_warrior_2",
        name: "The Cursed Orders",
        description: "The guard was ordered to take the artifact's power into themselves. Stone, at least, is untainted by it.",
        objectives: [
            { id: "obj_war2", type: "obtain_item", targetId: "stone", amount: 2 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_warrior_3"] }
    },
    "bg_warrior_3": {
        id: "bg_warrior_3",
        name: "Monsters in Armor",
        description: "A guard's mind snaps, and he becomes a raving brute. Not elite soldiers, but cursed monsters in armor.",
        objectives: [
            { id: "obj_war3", type: "kill_enemy", targetId: "LEGIONARY", amount: 4 },
            { id: "obj_war3b", type: "kill_enemy", targetId: "SHACKLED_STEED", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "handaxe", amount: 1 },
                { id: "iron_armor", amount: 1 },
                { id: "glaive", amount: 1 },
                { id: "healing_tonic", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // THIEF QUESTLINE
    // ========================================================
    "bg_thief_1": {
        id: "bg_thief_1",
        name: "Easy Pickings",
        description: "The nobles are consumed by their new magic, and it has turned them violent. Their servants have turned as well.",
        objectives: [
            { id: "obj_thf1", type: "kill_enemy", targetId: "MAD_MAN", amount: 2 }
        ],
        rewards: { exp: 150, currency: 30, quests: ["bg_thief_2"] }
    },
    "bg_thief_2": {
        id: "bg_thief_2",
        name: "The Glowing Stash",
        description: "Gold was traded for glowing things that sicken all who hold them. What honest valuables remain are few.",
        objectives: [
            { id: "obj_thf2", type: "obtain_item", targetId: "healing_herb", amount: 2 }
        ],
        rewards: { exp: 300, currency: 60, quests: ["bg_thief_3"] }
    },
    "bg_thief_3": {
        id: "bg_thief_3",
        name: "Poverty's Blessing",
        description: "The nobles hoarded the glowing things, and their minds went with them. Poverty was a mercy.",
        objectives: [
            { id: "obj_thf3", type: "kill_enemy", targetId: "ROTTER", amount: 2 },
            { id: "obj_thf3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 150,
            items: [
                { id: "leather_boots", amount: 1 },
                { id: "throwing_knife", amount: 5 },
                { id: "poison_throwing_knife", amount: 3 },
                { id: "smoke_bomb", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // HERMIT QUESTLINE
    // ========================================================
    "bg_hermit_1": {
        id: "bg_hermit_1",
        name: "Solitary Studies",
        description: "Far from the artifact, travelers still claw at their ears. A maddening static fills the air. Herbs may ward it.",
        objectives: [
            { id: "obj_her1", type: "obtain_item", targetId: "illuminating_herb", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_hermit_2"] }
    },
    "bg_hermit_2": {
        id: "bg_hermit_2",
        name: "The Fringe Effects",
        description: "A clear mind draws the maddened like a beacon. They gather.",
        objectives: [
            { id: "obj_her2", type: "kill_enemy", targetId: "MAD_MAN", amount: 4 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_hermit_3"] }
    },
    "bg_hermit_3": {
        id: "bg_hermit_3",
        name: "A Cursed Proximity",
        description: "The static persists, even here. The artifact sings a corrupting frequency, and all who draw near lose their minds.",
        objectives: [
            { id: "obj_her3", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_fire", amount: 1 },
                { id: "cloth_hood", amount: 1 },
                { id: "bedroll", amount: 1 },
                { id: "torch", amount: 3 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // FARMER QUESTLINE
    // ========================================================
    "bg_farmer_1": {
        id: "bg_farmer_1",
        name: "Unchanging Fields",
        description: "The cities went mad, but the fields did not change. Then city folk came on all fours, tearing at the roots.",
        objectives: [
            { id: "obj_far1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_farmer_2"] }
    },
    "bg_farmer_2": {
        id: "bg_farmer_2",
        name: "Holding the Line",
        description: "More are coming, less like starving men than rabid beasts. Stone can hold a fence.",
        objectives: [
            { id: "obj_far2", type: "obtain_item", targetId: "stone", amount: 4 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_farmer_3"] }
    },
    "bg_farmer_3": {
        id: "bg_farmer_3",
        name: "The Prepared Suffer",
        description: "They break through the fences. They hunger for nothing the earth gives. The kingdom fell while the fields were tended.",
        objectives: [
            { id: "obj_far3", type: "kill_enemy", targetId: "ROTTER", amount: 2 },
            { id: "obj_far3b", type: "kill_enemy", targetId: "MAD_MAN", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "healing_herb", amount: 3 },
                { id: "leather_leggings", amount: 1 },
                { id: "scythe", amount: 1 },
                { id: "healing_herb", amount: 3 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // BOUNTY HUNTER QUESTLINE
    // ========================================================
    "bg_bounty_hunter_1": {
        id: "bg_bounty_hunter_1",
        name: "The Irony of the Hunt",
        description: "Demand for hunters of the mad is high. The latest mark is a hunter himself, gone mad.",
        objectives: [
            { id: "obj_bh1", type: "kill_enemy", targetId: "SHADY_MERCHANT", amount: 1 }
        ],
        rewards: { exp: 150, currency: 50, quests: ["bg_bounty_hunter_2"] }
    },
    "bg_bounty_hunter_2": {
        id: "bg_bounty_hunter_2",
        name: "Lethal Madness",
        description: "His Alterian blade is warped by foul magic. Untainted supplies are scarce.",
        objectives: [
            { id: "obj_bh2", type: "obtain_item", targetId: "healing_herb", amount: 2 }
        ],
        rewards: { exp: 300, currency: 60, quests: ["bg_bounty_hunter_3"] }
    },
    "bg_bounty_hunter_3": {
        id: "bg_bounty_hunter_3",
        name: "No One is Immune",
        description: "The kingdom's magical trinkets melted his mind. The best hunters become the worst monsters.",
        objectives: [
            { id: "obj_bh3", type: "kill_enemy", targetId: "LEGIONARY", amount: 2 },
            { id: "obj_bh3b", type: "kill_enemy", targetId: "SHACKLED_STEED", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 80,
            items: [
                { id: "shortsword", amount: 1 },
                { id: "leather_helmet", amount: 1 },
                { id: "crossbow", amount: 1 },
                { id: "bear_trap", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // DISEASED QUESTLINE
    // ========================================================
    "bg_diseased_1": {
        id: "bg_diseased_1",
        name: "The 'Cure'",
        description: "They called it treatment. The artifact's influence only deepened the delirium. A natural concoction may clear the head.",
        objectives: [
            { id: "obj_dis1", type: "obtain_item", targetId: "healing_herb", amount: 2 }
        ],
        rewards: { exp: 150, currency: 10, quests: ["bg_diseased_2"] }
    },
    "bg_diseased_2": {
        id: "bg_diseased_2",
        name: "Failing Treatments",
        description: "The concoction fades. The scholar who gave the treatment thrashes in the dirt, madder than any patient.",
        objectives: [
            { id: "obj_dis2", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: { exp: 300, currency: 30, quests: ["bg_diseased_3"] }
    },
    "bg_diseased_3": {
        id: "bg_diseased_3",
        name: "A Toxic Remedy",
        description: "The artifact's light does not cure madness. It deepens it, and the patients who were treated most often fell furthest. Something in the treatment itself is rotten.",
        objectives: [
            { id: "obj_dis3", type: "kill_enemy", targetId: "ROTTER", amount: 2 },
            { id: "obj_dis3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "cloth_gloves", amount: 1 },
                { id: "healing_tonic", amount: 2 },
                { id: "healing_herb", amount: 3 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // PHYSICIAN QUESTLINE
    // ========================================================
    "bg_physician_1": {
        id: "bg_physician_1",
        name: "House Calls",
        description: "The old patients still wander the roads near their homes. There is nothing left in them to treat.",
        objectives: [
            { id: "obj_phy1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_physician_2"] }
    },
    "bg_physician_2": {
        id: "bg_physician_2",
        name: "What Still Grows",
        description: "Every tincture has gone sour since the artifact came. The herbs, at least, have not.",
        objectives: [
            { id: "obj_phy2", type: "obtain_item", targetId: "healing_herb", amount: 3 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_physician_3"] }
    },
    "bg_physician_3": {
        id: "bg_physician_3",
        name: "The Last Diagnosis",
        description: "It was never a sickness. They sought it out, and begged for more.",
        objectives: [
            { id: "obj_phy3", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_light", amount: 1 },
                { id: "bandage", amount: 3 },
                { id: "healing_tonic", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // PILGRIM QUESTLINE
    // ========================================================
    "bg_pilgrim_1": {
        id: "bg_pilgrim_1",
        name: "The Long Road",
        description: "Those who walked beside you to Altus never left the roadside. They do not know you now.",
        objectives: [
            { id: "obj_pil1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_pilgrim_2"] }
    },
    "bg_pilgrim_2": {
        id: "bg_pilgrim_2",
        name: "An Offering",
        description: "The faithful once brought herbs that shine in the dark. Perhaps they were not wrong about everything.",
        objectives: [
            { id: "obj_pil2", type: "obtain_item", targetId: "illuminating_herb", amount: 2 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_pilgrim_3"] }
    },
    "bg_pilgrim_3": {
        id: "bg_pilgrim_3",
        name: "What Was Worshipped",
        description: "The holiest among them are the furthest gone. Whatever answered their prayers was no god.",
        objectives: [
            { id: "obj_pil3", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 },
            { id: "obj_pil3b", type: "kill_enemy", targetId: "ROTTER", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_water", amount: 1 },
                { id: "cloth_robe", amount: 1 },
                { id: "bedroll", amount: 1 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // BATTLEMAGE QUESTLINE
    // ========================================================
    "bg_battlemage_1": {
        id: "bg_battlemage_1",
        name: "Old Comrades",
        description: "The regiment still holds its posts. It no longer knows for whom.",
        objectives: [
            { id: "obj_bat1", type: "kill_enemy", targetId: "LEGIONARY", amount: 1 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_battlemage_2"] }
    },
    "bg_battlemage_2": {
        id: "bg_battlemage_2",
        name: "Field Repairs",
        description: "A weapon that carries magic wears thin from the inside. Good iron would steady it.",
        objectives: [
            { id: "obj_bat2", type: "obtain_item", targetId: "iron_ingot", amount: 1 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_battlemage_3"] }
    },
    "bg_battlemage_3": {
        id: "bg_battlemage_3",
        name: "The Pride of the Kingdom",
        description: "The army taught its best to hold steel in one hand and fire in the other. Someone has to put an end to the lesson.",
        objectives: [
            { id: "obj_bat3", type: "kill_enemy", targetId: "LEGIONARY", amount: 2 },
            { id: "obj_bat3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_arcane", amount: 1 },
                { id: "iron_gauntlets", amount: 1 },
                { id: "healing_tonic", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // SAILOR QUESTLINE
    // ========================================================
    "bg_sailor_1": {
        id: "bg_sailor_1",
        name: "Ashore",
        description: "The harbors are silent. The crews came inland, and the storm came with them.",
        objectives: [
            { id: "obj_sai1", type: "kill_enemy", targetId: "MAD_MAN", amount: 3 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_sailor_2"] }
    },
    "bg_sailor_2": {
        id: "bg_sailor_2",
        name: "Sound Timber",
        description: "A sailor without a ship still knows good wood. It may yet be needed.",
        objectives: [
            { id: "obj_sai2", type: "obtain_item", targetId: "hard_wood", amount: 3 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_sailor_3"] }
    },
    "bg_sailor_3": {
        id: "bg_sailor_3",
        name: "What the Storm Wanted",
        description: "It called to them by name, and they answered. It is calling again.",
        objectives: [
            { id: "obj_sai3", type: "kill_enemy", targetId: "ROTTER", amount: 2 },
            { id: "obj_sai3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_lightning", amount: 1 },
                { id: "leather_boots", amount: 1 },
                { id: "escape_rope", amount: 1 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // SPY QUESTLINE
    // ========================================================
    "bg_spy_1": {
        id: "bg_spy_1",
        name: "Loose Ends",
        description: "The war is over, and there is no one left to report to. Those who could name you have forgotten their own names.",
        objectives: [
            { id: "obj_spy1", type: "kill_enemy", targetId: "MAD_MAN", amount: 2 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_spy_2"] }
    },
    "bg_spy_2": {
        id: "bg_spy_2",
        name: "Dead Drop",
        description: "The last letter was never collected. The ink fades for all but those who have taken the right herbs.",
        objectives: [
            { id: "obj_spy2", type: "obtain_item", targetId: "illuminating_herb", amount: 2 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_spy_3"] }
    },
    "bg_spy_3": {
        id: "bg_spy_3",
        name: "Both Sides",
        description: "Alterian or Panzerian, they stole the same secret, and it did the same to them all.",
        objectives: [
            { id: "obj_spy3", type: "kill_enemy", targetId: "LEGIONARY", amount: 1 },
            { id: "obj_spy3b", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_darkness", amount: 1 },
                { id: "throwing_knife", amount: 5 },
                { id: "smoke_bomb", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // ========================================================
    // APPRENTICE QUESTLINE
    // ========================================================
    "bg_apprentice_1": {
        id: "bg_apprentice_1",
        name: "Unfinished Lessons",
        description: "The halls are shut and the masters are gone. One lesson remains: a clear head.",
        objectives: [
            { id: "obj_app1", type: "obtain_item", targetId: "illuminating_herb", amount: 2 }
        ],
        rewards: { exp: 150, currency: 20, quests: ["bg_apprentice_2"] }
    },
    "bg_apprentice_2": {
        id: "bg_apprentice_2",
        name: "Classmates",
        description: "They sat two rows ahead, once. They were always eager to show what they had learned.",
        objectives: [
            { id: "obj_app2", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 1 }
        ],
        rewards: { exp: 300, currency: 40, quests: ["bg_apprentice_3"] }
    },
    "bg_apprentice_3": {
        id: "bg_apprentice_3",
        name: "Graduation",
        description: "No one was ever told what became of those who finished their studies. Now it is plain enough.",
        objectives: [
            { id: "obj_app3", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2 }
        ],
        rewards: {
            exp: 600,
            currency: 50,
            items: [
                { id: "insight_of_ice", amount: 1 },
                { id: "cloth_hood", amount: 1 },
                { id: "illuminating_tonic", amount: 2 },
                { id: "large_iron_key", amount: 1 }
            ]
        }
    },

    // Nikoli's hunt (story/encounters/story/nikoli.js): he mentions the beast after the snow leopards, and asking about it starts this. Handed in
    // to him wherever he is (by his campfire, or in act 2 the Hooded Stranger's old workshop). The Panzerkamfer is found by following the great
    // tracks in the snow of the mountains (story/encounters/tracksInTheSnow.js).
    // ========================================================
    // ACT 2, THE DESERT: "The Hands That Speak" (the Hooded Stranger, in his desert workshop: story/encounters/story/hoodedStranger.js)
    // He is searching for Codey, a Namuh nightblade. The last step's last objective is the Dry Kraken, which holds Codey: it rises out of the open
    // desert where the dead miragewright's sand gathered (story/storyAmbush.js), and its objective reads only "Find Codey".
    // ========================================================
    // act 2, the first step in the desert: tracks from the fort's gate to the nearest sand cave (WorldManager.noticeCodeyTracks), and in it a
    // strip of his cape (story/encounters/codeyCape.js); handed in to the hooded man, it starts the hunt for the sand stalkers (codey1)
    // act 2, before all of that: the fort he waits in is not empty. Every patrol whose home is inside its walls is to be killed (shared/story/hunts.js
    // desert_fort: no running from those fights, and none sent off); WorldManager.noticeDesertFort grants desert_fort_cleared once none is left
    "stranger_fort": {
        id: "stranger_fort",
        name: "Unwelcome Company",
        turnIn: "HOODED_STRANGER",
        description: "The hooded man waits in the crafting tent of a desert fort, and the fort is not empty. Legionaries in the old colors still walk its yard, and they have not found him yet. He wants them gone before anything else is said: every one of them inside the walls. There will be no running from those fights.",
        objectives: [
            { id: "obj_fort_hostiles", type: "milestone", targetId: "desert_fort_cleared", amount: 1, description: "Eliminate all hostiles in the fort" }
        ],
        rewards: { exp: 250, currency: 60, items: [{ id: "healing_tonic", amount: 1 }] }
    },
    "codey_cape": {
        id: "codey_cape",
        name: "Tracks in the Sand",
        turnIn: "HOODED_STRANGER",
        description: "The hooded man was to meet a young Namuh at the desert fort, and he never came. Tracks lead away from the fort's gate across the sand. Follow them, and bring back whatever you find.",
        objectives: [
            { id: "obj_codey_cape", type: "obtain_item", targetId: "codey_cape_scrap", amount: 1, description: "Follow the tracks" }
        ],
        rewards: { exp: 300, currency: 75 }
    },
    "codey1": {
        id: "codey1",
        name: "The Hands That Speak",
        turnIn: "HOODED_STRANGER",
        description: "The hooded stranger has come to the desert after someone: a young Namuh, who walked into the sand and did not walk out. The sand stalkers drag what they kill into the dunes. If he fell, they will know where.",
        objectives: [
            { id: "obj_codey_stalkers", type: "kill_enemy", targetId: "SAND_STALKER", amount: 4, description: "Kill sand stalkers" }
        ],
        rewards: { exp: 600, currency: 150 }
    },
    "codey3": {
        id: "codey3",
        name: "Behind the Mirage",
        turnIn: "HOODED_STRANGER",
        description: "The blood on the young Namuh's cape was not his, and the sand stalkers did not have him: he got away from them. The miragewrights hide what they find. Break one of their illusions, and see what it was hiding.",
        objectives: [
            { id: "obj_codey_miragewrights", type: "kill_enemy", targetId: "MIRAGEWRIGHT", amount: 1, description: "Break a miragewright's illusion" },
            { id: "obj_codey_found", type: "kill_enemy", targetId: "DRY_KRAKEN", amount: 1, description: "Find the young Namuh" }
        ],
        rewards: { exp: 2000, currency: 800, items: [{ id: "shmindolyns_draught", amount: 1 }, { id: "healing_tonic", amount: 3 }] }
    },
    // Act 3: Mentoras sends the player to his camp outside a Panzerian outpost (hoodedStranger.js codey_back_5; pinned by
    // WorldManager.noticeMentorasCamp). Reached (camp_reached: the camp tent entered, interiorFactory.js), what waits there is heard out
    // (camp_heard): Nikoli's reunion, Jaeger at the door, or the tent wrecked and Codey's signs (nikoli.js, heroesNorth.js), which hand it in
    // and give the next step themselves: "Around the Fire", or first "Jaeger" when Mentoras has been taken.
    "mentoras_camp": {
        id: "mentoras_camp",
        name: "Look for the Fire",
        autoComplete: true,
        description: "Codey is back, and the hooded man has a name at last: Mentoras. They are done with the sands. He has a camp in the snowy mountains, a tent outside the walls of a Panzerian outpost. Meet him there, and look for the fire.",
        objectives: [
            { id: "obj_reach_camp", type: "milestone", targetId: "camp_reached", amount: 1, description: "Find Mentoras's camp" },
            { id: "obj_camp_heard", type: "milestone", targetId: "camp_heard", amount: 1, description: "See who is in the tent" }
        ],
        rewards: { exp: 300, currency: 100 }
    },

    // Act 3, "Jaeger only" (story/heroes.js): the camp's tent wrecked, the hooded man taken. Codey's signs point to the catacombs where the player
    // met "Nikoli". Won when the fight there is won (story/encounters/story/heroesNorth.js hands it in itself, and gives "Around the Fire").
    "the_pursuer": {
        id: "the_pursuer",
        name: "Jaeger",
        autoComplete: true,
        description: "The tent of Mentoras's camp is wrecked and white with frost, and the hooded man is gone. Codey, wounded, signed a big man with a greatsword, a hood, hands bound at the wrist, and then a skull, and steps going down into the dark. Bring him back.",
        objectives: [
            { id: "obj_pursuer_free", type: "kill_enemy", targetId: "JAEGER_BOSS", amount: 1, description: "Free the hooded man" }
        ],
        rewards: { exp: 2500, currency: 600, items: [{ id: "healing_tonic", amount: 3 }], quests: ["heroes_council"] }
    },

    // ========================================================
    // ACT III, STILL: THE WAY BELOW (story/encounters/story/heroesNorth.js). The three heroes together at last; the plan: take the artifact back where it was
    // found, to a rift in the ruins under the capital; the way in: under the mountains, through the Panzerian halls.
    // ========================================================
    // Given when what waited in the camp is over (the reunion, Jaeger beaten at the door, or Mentoras freed); handed in by talking to him there,
    // which plays the council (heroes_council) and begins act III's second half.
    "heroes_council": {
        id: "heroes_council",
        name: "Around the Fire",
        turnIn: "HOODED_STRANGER",
        description: "Mentoras, Nikoli and Codey are together at last, in the tent of Mentoras's camp by the Panzerian outpost. Mentoras wants a word with all of you, around the fire.",
        objectives: [
            { id: "obj_council", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Talk to Mentoras in his camp" }
        ],
        rewards: { exp: 500, currency: 150 }
    },
    // Given at the council. The outpost the camp stands outside (WorldManager.noticeCampOutpost pins its gate): the three heroes meet the player
    // before its gate, and the storming plays there (story/storyAmbush.js outpost_storm): its gate's sentries (outpost_breached), then every one of
    // the garrison inside its walls, its patrols, cut down (no running from those fights: encounters/outpostGarrison.js), then the war beast loosed
    // in the yard (outpost_garrison_cut). Won, the outpost is theirs (outpost_stormed).
    "storm_outpost": {
        id: "storm_outpost",
        name: "Storm the Outpost",
        autoComplete: true,
        description: "The way below the capital is under the mountains, through the halls the Panzerians cut long ago, and the way into the halls is under the Panzerian outpost beside Mentoras's camp. Its garrison has gone shackled like everyone else. Meet Mentoras, Nikoli and Codey before its gate, break through it, and eliminate every hostile inside the walls. There will be no running from those fights.",
        objectives: [
            { id: "obj_gate", type: "milestone", targetId: "outpost_breached", amount: 1, description: "Break through the outpost's gate" },
            { id: "obj_garrison", type: "milestone", targetId: "outpost_garrison_cut", amount: 1, description: "Eliminate all hostiles in the outpost" },
            { id: "obj_storm", type: "milestone", targetId: "outpost_stormed", amount: 1, description: "Take the outpost" }
        ],
        rewards: { exp: 1500, currency: 400, items: [{ id: "healing_tonic", amount: 2 }], quests: ["halls_below"] }
    },
    // Given when the outpost falls. Codey found the way down: an iron hatch in the yard (WorldManager.noticeCampOutpost, HALLS_HATCH). Nikoli
    // works at its lock; come back and it is open (hatch_open, HALLS_HATCH_OPEN), and down there are the halls (PANZERIAN_HALLS: halls_entered).
    "halls_below": {
        id: "halls_below",
        name: "The Halls Below",
        autoComplete: true,
        description: "The outpost is taken. Codey found the way down: an iron hatch set in the yard before the command tent, the Panzerian tiger cast in it. Under it are the halls of Panzeria: great stone pillars, rivers of fire, and a city of steam and iron. Somewhere down there is the Maulwurf, the construct the Panzerians built to dig under the walls of Altus.",
        objectives: [
            { id: "obj_hatch", type: "milestone", targetId: "hatch_found", amount: 1, description: "Look at the iron hatch in the outpost's yard" },
            { id: "obj_halls", type: "milestone", targetId: "halls_entered", amount: 1, description: "Go down into the Panzerian halls" }
        ],
        rewards: { exp: 800, currency: 200, quests: ["the_maulwurf"] }
    },
    // In the halls (generators/hallsGenerator.js, world/hallsPuzzle.js): three steam valves, behind the foundry's slag yard, the works' plate room
    // and the clan halls' two, open the great gate (halls_gate_open); behind it, in the hangar, the Maulwurf (maulwurf_found, story maulwurf).
    "the_maulwurf": {
        id: "the_maulwurf",
        name: "The Maulwurf",
        autoComplete: true,
        description: "The halls are a whole city of the Panzerians, built over a sea of fire. The Maulwurf must be in the hangar at the north of it, behind a great gate that steam once opened. Open the city's three valves, in the foundry, the works and the clan halls, and find the construct.",
        objectives: [
            { id: "obj_gate", type: "milestone", targetId: "halls_gate_open", amount: 1, description: "Open the three valves of the great gate" },
            { id: "obj_find", type: "milestone", targetId: "maulwurf_found", amount: 1, description: "Find the Maulwurf in the hangar" }
        ],
        rewards: { exp: 2000, currency: 500, items: [{ id: "healing_tonic", amount: 3 }], quests: ["waking_the_maulwurf"] }
    },
    // The Maulwurf woken (story/encounters/story/maulwurf.js). Jaeger, beaten on the Great Bridge on the way to it, has its heart; Nikoli is fetched from
    // the yard above (story/storyAmbush.js outpost_return), and faces his brother; then its fire, from the great forge, and its water, from the cistern.
    // A save that found the Maulwurf before Jaeger stood on the bridge is given this step too (QuestSystem retireQuests), and meets him there.
    "waking_the_maulwurf": {
        id: "waking_the_maulwurf",
        name: "The Mole Wakes",
        autoComplete: true,
        description: "The Maulwurf stands in the hangar, whole but cold, and it will take Nikoli to wake it. He is above, holding the outpost's yard with Mentoras and Codey. A machine like that needs three things: a living fire, water for its boiler, and a heart.",
        objectives: [
            { id: "obj_bridge", type: "milestone", targetId: "jaeger_halls_won", amount: 1, description: "Cross the Great Bridge between the hangar and the city" },
            { id: "obj_nikoli", type: "milestone", targetId: "nikoli_down", amount: 1, description: "Fetch Nikoli from the outpost's yard" },
            { id: "obj_heart", type: "milestone", targetId: "maulwurf_heart", amount: 1, description: "Get the Maulwurf's heart back: talk to Nikoli in the hangar" },
            { id: "obj_fire", type: "milestone", targetId: "maulwurf_fire", amount: 1, description: "Take living fire from the great forge in the foundry (west)" },
            { id: "obj_water", type: "milestone", targetId: "maulwurf_water", amount: 1, description: "Fetch water from the old cistern in the clan halls (south-east)" },
            { id: "obj_wake", type: "milestone", targetId: "maulwurf_awake", amount: 1, description: "Wake the Maulwurf" }
        ],
        rewards: { exp: 2200, currency: 500, items: [{ id: "healing_tonic", amount: 3 }], quests: ["the_dig"] }
    },
    // The dig: from the Maulwurf (its stage `board`), three fights with no rest between them, then the quiet stop, and the rift at the end of it,
    // which puts the party down in Namuh (dig_done). The main quest ends here for now: what comes after is still to be written (docs/story.md).
    // A fight lost: it begins again from the Maulwurf.
    "the_dig": {
        id: "the_dig",
        name: "Only Down",
        autoComplete: true,
        description: "The outpost is lost, and everyone is down here now. The Maulwurf is awake, and it only knows how to do one thing. Climb aboard when you are ready. Once the drill goes in there will be no stopping, and no rest, until it comes out the other side.",
        objectives: [
            { id: "obj_dig", type: "milestone", targetId: "dig_done", amount: 1, description: "Ride the Maulwurf under the walls of Altus" }
        ],
        rewards: { exp: 3000, currency: 800, items: [{ id: "steel_ingot", amount: 3 }, { id: "kurtus_brew", amount: 2 }] }
    },

    "panzerian_war_beast": {
        id: "panzerian_war_beast",
        name: "Panzerian War Beast",
        turnIn: "NIKOLI",
        description: "Panzeria sent many Panzerkamfers into the war: snow tigers raised on iron and bound in plate, bred to break shield walls. When the Panzerian army broke, they went wild. Nikoli says one of them hunts the snowy mountains. Follow the great tracks through the high snow, kill the beast, and return to Nikoli.",
        objectives: [
            { id: "obj_kill_panzerkamfer", type: "kill_enemy", targetId: "PANZERKAMFER", amount: 1, description: "Kill the Panzerkamfer" }
        ],
        rewards: { exp: 400, currency: 100, items: [{ id: "insight_of_ice", amount: 1 }] }
    },

    // ========================================================
    // THE AMPUTATORS (story/covenants.js, story/encounters/story/amputators.js): Senior Surgeon Osric's errand, before he offers the covenant's oath
    // ========================================================
    "amputators_trial": {
        id: "amputators_trial",
        name: "The Laughing Surgeon",
        turnIn: "AMPUTATOR_OSRIC",
        description: "Senior Surgeon Osric, an old one-armed Amputator, keeps watch over a small graveyard. One of his order, Surgeon Garrick, has begun to hear the chain sing. He was never chained, but since Altus fell no one needs chains to go shackled. Osric cannot bring himself to do it. Garrick keeps to another graveyard, farther off: find him where Osric marked your map, put him to rest, and return to Osric.",
        objectives: [
            { id: "obj_garrick", type: "kill_enemy", targetId: "AMPUTATOR_GARRICK", amount: 1, description: "Put Surgeon Garrick to rest" }
        ],
        // the Amputator's Saw: Osric hands it over with the quest, once per player (not with the oath: a party could swear every member for one)
        rewards: { exp: 140, currency: 90, items: [{ id: "amputators_saw", amount: 1 }, { id: "bandage", amount: 3 }, { id: "healing_tonic", amount: 1 }] }
    },

    // ========================================================
    // KAGEROU (story/encounters/story/kagerou.js): the swordsman by the great bones in the desert, chasing the Sand Castle. Both handed in to him.
    // ========================================================
    "kagerou_stalkers": {
        id: "kagerou_stalkers",
        name: "Teeth in the Dunes",
        turnIn: "KAGEROU",
        description: "Kagerou, a swordsman from across the sea, sits in the shade of a great beast's bones in the desert. He swears there is a castle out there made of sand, one that sinks into the dunes whenever he walks toward it, and that the miragewrights, the sand stalkers who weave illusions, come from where it stood. Kill three of them, and bring back what they leave behind.",
        objectives: [
            { id: "obj_kagerou_stalkers", type: "kill_enemy", targetId: "MIRAGEWRIGHT", amount: 3, description: "Kill miragewrights" }
        ],
        rewards: { exp: 350, currency: 100 }
    },
    "kagerou_castle": {
        id: "kagerou_castle",
        name: "The Castle That Breathes",
        turnIn: "KAGEROU",
        description: "The grit the last miragewright bled was castle mortar: Kagerou was right. The Sand Castle only rises during a sandstorm, out of the open desert, and lies down into the dunes again when the storm passes. Wait for a sandstorm, find the castle in the heart of it, and go inside. Then go back to Kagerou, and tell him it is real. (Afterwards he offers the oath of his covenant, the Dreamers.)",
        objectives: [
            { id: "obj_kagerou_enter", type: "milestone", targetId: "sand_castle_entered", amount: 1, description: "Enter the Sand Castle in a sandstorm" }
        ],
        rewards: { exp: 700, currency: 250, items: [{ id: "healing_tonic", amount: 2 }] }
    }
};

/* The story's quests. In a party of players, one of these started by any player is started for the whole party too (MultiplayerSocial), so
   the party goes through the story together; each player still hands in their own and gets their own rewards (story/worldStory.js). */
export const STORY_QUESTS = new Set([
    'shackled1', 'shackled3', 'shackled7', 'shackled_knight', 'shackled_altar', 'shackled8', 'shackled_sands', 'mentoras_camp',
    'stranger_fort', 'codey_cape', 'codey1', 'codey3', 'the_pursuer', 'heroes_council', 'storm_outpost', 'halls_below', 'the_maulwurf',
    'waking_the_maulwurf', 'the_dig',
    'panzerian_war_beast', 'amputators_trial', 'kagerou_stalkers', 'kagerou_castle'
]);
