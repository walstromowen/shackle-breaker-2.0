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
        description: "The hooded stranger gave you iron and fur, and a recipe to read. \"My shop is your shop.\" Make whatever you need of it at the stations in the back of his shop (the anvil works iron). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_iron_armor", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "stranger_garb_cloth": {
        id: "stranger_garb_cloth",
        name: "Something Useful",
        description: "The hooded stranger gave you linen and cotton, and a recipe to read. \"My shop is your shop.\" Make whatever you need of it at the stations in the back of his shop (the tailor's bench sews cloth). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_cloth_robe", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "stranger_garb_leather": {
        id: "stranger_garb_leather",
        name: "Something Useful",
        description: "The hooded stranger gave you leather and fur, and a recipe to read. \"My shop is your shop.\" Make whatever you need of it at the stations in the back of his shop (the tailor's bench works leather). Then show him.",
        turnIn: "HOODED_STRANGER",
        objectives: [
            { id: "obj_craft_leather_armor", type: "craft", targetId: "*", amount: 1, description: "Craft something in the back of his shop" }
        ],
        rewards: { exp: 20 }
    },
    "shackled1": {
        id: "shackled1",
        name: "Our Neighbors",
        autoComplete: true,
        description: "",   // (the step says no more than its objective)
        objectives: [
            // three houses by the workshop (WorldManager.noticeNeighbors): the shopkeeper's, who calls out as the player comes in (crazedShopkeeper.js "neighbors"), and two whose
            // neighbours are past talking to (encounters/neighbors.js)
            { id: "obj_neighbors", type: "milestone", targetIds: ["shopkeeper_asked", "neighbor_one_met", "neighbor_two_met"], amount: 3, description: "Meet the neighbors" }
        ],
        rewards: { exp: 60, quests: ["shackled_return"] }
    },
    // The shopkeeper's own, beside the hooded man's: handed in to him, and only then does he trade (crazedShopkeeper.js `shopOpen`)
    "shopkeepers_brother": {
        id: "shopkeepers_brother",
        name: "Never Late",
        turnIn: "CRAZED_SHOPKEEPER",
        description: "The shopkeeper's brother took a carriage to fetch their magic tonics, days ago, and has not come back. Carriages keep to the roads. Find him, and bring back the tonics. All of them.",
        objectives: [
            // in the carriage (encounters/ruinedCarriage.js "brother")
            { id: "obj_brother", type: "milestone", targetId: "brother_found", description: "Find the brother's carriage" }
        ],
        rewards: { exp: 70, currency: 50 }
    },
    "shackled_return": {
        id: "shackled_return",
        name: "Still Yourself",
        turnIn: "HOODED_STRANGER",
        description: "You have met the neighbors. The hooded man in the workshop will want to see who came back.",
        objectives: [
            { id: "obj_back_to_stranger", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Go back to the hooded man" }
        ],
        rewards: { exp: 20 }
    },
    // The two magic addicts in the cave he marks on the map (`where`: only a kill there counts; world.strangerAltarCave, story/encounters/story/altarFollowers.js). One of them carries orders (`find`: an item found once the objectives are done, in the spoils of the fight that
    // did it, or back on the map: QuestModel.findsOwed), and the player shows them to the hooded man: the hand-in rouses the Arc Knight at his gate.
    "shackled3": {
        id: "shackled3",
        name: "Sparks of the Mad",
        turnIn: "HOODED_STRANGER",
        find: "kill_orders",
        description: "The casters, the scholars and all who practiced the artifact's magic went mad first; the plain folk came after. Darius the Groveler was told to execute them all. Now the mad follow him, blindly, and some still conjure sparks and cannot stop. The hooded man wants Darius dead. He is looking for someone important to him, too, and thinks that Darius knows where they are. Two of Darius's followers meet before an altar of dark stone, at the bottom of a cave on the plains that he has marked on your map. Go down, put them both down, search the bodies, and take what you find to him.",
        objectives: [
            { id: "obj_kill_magic_addicts", type: "kill_enemy", targetId: "MAGIC_ADDICT", amount: 2, where: "strangerAltarCave", description: "Find Darius's followers" }
        ],
        rewards: {
            exp: 1260,   // (with what the search for the stone used to pay: the Arc Knight is next)
            currency: 550,
            items: [
                { id: "healing_tonic", amount: 1 },
                { id: "bedroll", amount: 1 },
                { id: "torch", amount: 3 },
                { id: "interior_map", amount: 1 }
            ]
        }
    },
    // No longer a step of the story (shackled3 goes straight on to the knight): nothing starts it, but a save already on it can finish it. The stone lies under one of three old gravestones pinned on the map (world.strangerGrave,
    // world.strangerGraveDecoys, WorldManager.noticeStrangerGrave); digging it up (story/encounters/oldGravestone.js) grants stranger_stone_dug, and
    // the player takes it to the hooded man (turnIn): the hand-in rouses the Arc Knight at his gate.
    "shackled7": {
        id: "shackled7",
        name: "What the Dead Keep",
        turnIn: "HOODED_STRANGER",
        description: "The last of the mad raved of a stone from the sky, buried in an old grave out where nobody walks. Three old graves near the hooded man's workshop are marked on your map; the stone lies under one of them. A legionary in the old colors is searching for it too: put him down. Dig until you find it, then take it to the hooded man.",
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
    // Started by showing him the orders (hoodedStranger.js turnin_shackled3: a fist on the door); done when he falls (arc_knight_slain, granted in
    // arcKnight.js fallen_2), and handed in by the scene after the fight, which starts shackled_altar.
    "shackled_knight": {
        id: "shackled_knight",
        name: "The Knight at the Gate",
        turnIn: "HOODED_STRANGER",
        description: "No sooner had the hooded man read the orders than a fist pounded on his door. A knight in blackened plate stands in the gate of the yard, the only way out, his sword a bar of living flame. Prepare yourself, then face him.",
        objectives: [
            { id: "obj_slay_arc_knight", type: "milestone", targetId: "arc_knight_slain", amount: 1, description: "Face the knight at the gate" }
        ],
        rewards: { exp: 300 }
    },
    // Started after the Arc Knight (arcKnight.js fallen_m4): the hooded man goes ahead to his camp in the Marionette Forest, and the player walks there (world/paludis.js; WorldManager.noticePaludis
    // pins it). Handed in when the player has chosen how to get into the town (hoodedStranger.js camp_choice), which gives shackled8, Darius.
    "shackled_altar": {
        id: "shackled_altar",
        name: "A Fire in the Marionettes",
        turnIn: "HOODED_STRANGER",
        description: "The knight is dead, and the voices have found you too. The hooded man has gone ahead, out of the plains, to a camp hidden in the Marionette Forest. It is marked on your map. Meet him there, in his tent.",
        objectives: [
            { id: "obj_find_stranger_altar", type: "talk", targetId: "HOODED_STRANGER", amount: 1, description: "Meet the hooded man at his camp" }
        ],
        rewards: { exp: 100, quests: ["paludis_survivors"] }
    },
    // Given in the tent (hoodedStranger.js camp_ask_2): a report of the village: six houses of it, and in each a letter from its governor (world/paludis.js HOUSES, story/encounters/story/paludisLetters.js).
    // Handed in to him in the town's main street, where the way into the mansion is chosen (quiet_choice); its rewards start shackled8.
    "paludis_survivors": {
        id: "paludis_survivors",
        name: "The Quiet Houses",
        turnIn: "HOODED_STRANGER",
        description: "Vicus Paludis, the walled town north of the camp, was home to thousands. The King left them in the care of their governor, Darius. Now the gate stands open, and only the mad walk its streets. Before anything is done about Darius, the hooded man wants a report of the village. Go into the houses, and take note of anything that catches your eye. Keep away from the square: what is left of the legion stands guard before the mansion.",
        objectives: [
            { id: "obj_quiet_houses", type: "milestone", targetIds: ["paludis_letter_1", "paludis_letter_2", "paludis_letter_3", "paludis_letter_4", "paludis_letter_5", "paludis_letter_6"], amount: 6, description: "Search the houses for anything that catches your eye" }
        ],
        rewards: { exp: 450, currency: 150, items: [{ id: "healing_tonic", amount: 2 }], quests: ["shackled8"] }
    },
    // Given with shackled8 to whoever means to sneak in (quiet_choice): which house of the northwest quadrant has the cellar (world/paludis.js cellarArea, story/encounters/story/paludisCellar.js). Done when it
    // is found, or when the doors are stormed after all (paludis_front).
    "paludis_cellar": {
        id: "paludis_cellar",
        name: "Beneath the Floorboards",
        description: "An old cellar runs beneath the square of Vicus Paludis and comes up inside the governor's mansion. The way down is under the floor of a house somewhere in the northwest quadrant of the city. The hooded man does not know which. Look under the rug in the back room of each. The whole watch is out in the streets, so stay out of sight.",
        objectives: [
            { id: "obj_cellar", type: "milestone", targetId: "paludis_cellar_found", amount: 1, description: "Find the cellar in the northwest quadrant" }
        ],
        rewards: {}
    },
    // Done when Darius falls (and handed in by "A Dark Truth", story/encounters/story/actTwo.js): the end of act I. Its rewards start nikolai_camp.
    "shackled8": {
        id: "shackled8",
        name: "The Groveler",
        autoComplete: true,
        description: "There is nobody sane left in Vicus Paludis. Darius was told to keep them safe. When he could not stop the mad, he turned to those who had not gone mad yet, house by house, until only the mad were left to walk the streets. What is left of the legion stands before his mansion, at the heart of the town. Get inside, and put an end to his groveling.",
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
            quests: ["nikolai_camp"]
        }
    },
    // Act II's first step: over the King's letter Mentoras has given his name and gone ahead to Panzeria, to look for an old friend who could get them into the capital (actTwo.js). The camp is somewhere in a wide
    // ring at the edge of the snow (world/nikolaiCamp.js campArea); what is found there: story/encounters/story/nikolaiCamp.js.
    "nikolai_camp": {
        id: "nikolai_camp",
        name: "An Old Acquaintance",
        autoComplete: true,
        description: "The hooded man's name is Mentoras. The one he has been looking for is alive, in the capital, where the artifact is, and nobody has walked in there since the King shut it. He knows of one man who could get you both inside: Nikolai Ironson, once a general of Panzeria and once his friend. He camps by himself in the north, where the snow begins. If you have not come across his fire already, search inside the ring on your map. Mentoras has gone ahead, and will meet you there.",
        objectives: [
            { id: "obj_camp_found", type: "milestone", targetId: "nikolai_camp_found", amount: 1, description: "Search the edge of the snow for Nikolai's camp" },
            { id: "obj_camp_cleared", type: "milestone", targetId: "nikolai_camp_cleared", amount: 1, description: "Kill the snow leopards at the camp" },
            { id: "obj_camp_orders", type: "milestone", targetId: "nikolai_orders_read", amount: 1, description: "Examine the bodies" }
        ],
        rewards: { exp: 1150, currency: 500, items: [{ id: "healing_tonic", amount: 3 }, { id: "invigorating_tonic", amount: 2 }], quests: ["frozen_towns"] }
    },
    // He was dragged off alive, through three towns of Panzeria, whose people went mad laughing at their work and never went in out of the cold (world/frozenTowns.js; story/encounters/story/frozenTowns.js).
    // He left a sign in each.
    "frozen_towns": {
        id: "frozen_towns",
        name: "Nobody Goes Inside",
        autoComplete: true,
        description: "Nikolai Ironson was taken alive. Four men dragged him from his camp, along a road with three towns on it: Holzheim, Aschfeld and Hohenfest. Look for any sign of him in each of them. Mentoras has gone over the ridge to find out where the road ends, and he has warned you: the people up here are as mad as those of Altus, and it is a good deal colder.",
        objectives: [
            { id: "obj_frozen_holzheim", type: "milestone", targetId: "frozen_sign_1", amount: 1, description: "Search Holzheim for a sign of Nikolai" },
            { id: "obj_frozen_aschfeld", type: "milestone", targetId: "frozen_sign_2", amount: 1, description: "Search Aschfeld for a sign of Nikolai" },
            { id: "obj_frozen_hohenfest", type: "milestone", targetId: "frozen_sign_3", amount: 1, description: "Search Hohenfest for a sign of Nikolai" }
        ],
        rewards: { exp: 1500, currency: 600, items: [{ id: "healing_tonic", amount: 3 }, { id: "invigorating_tonic", amount: 3 }], quests: ["road_outpost"] }
    },
    // The one trip (story/encounters/story/roadNorth.js). Mentoras has his tent and his fire up by the Panzerian outpost the road ends at (world.mentorasCamp, WorldManager.noticeMentorasCamp) and goes in with
    // the player (story/companions.js): its gate (north_gate), its garrison cut down to the last (encounters/outpostGarrison.js: no running from those fights), its war beast, and on its collar the key to the hatch.
    "road_outpost": {
        id: "road_outpost",
        name: "Where the Road Ends",
        autoComplete: true,
        description: "The men who took Nikolai Ironson brought him to a Panzerian outpost, built over halls far older than it is. Mentoras is waiting below its gate, and has put up a tent and lit a fire in the rocks beside it. Rest there first, if you need to. Then go in together, and leave nobody standing inside the walls. There will be no running from those fights.",
        objectives: [
            { id: "obj_road_gate", type: "milestone", targetId: "outpost_breached", amount: 1, description: "Meet Mentoras before the outpost's gate, and get through it" },
            { id: "obj_road_garrison", type: "milestone", targetId: "outpost_garrison_cut", amount: 1, description: "Eliminate all hostiles in the outpost" },
            { id: "obj_road_taken", type: "milestone", targetId: "hatch_open", amount: 1, description: "Open the iron hatch in the outpost's yard" }
        ],
        rewards: { exp: 1800, currency: 600, items: [{ id: "healing_tonic", amount: 3 }], quests: ["road_halls"] }
    },
    // In the halls (generators/hallsGenerator.js): the lever of the ward's gate is in the barracks, and so is Nikolai, in a cage (north_cage). He knows what the Maulwurf wants, so its fire and its water can be
    // taken on the way to the three valves, in the same quarters (maulwurf.js great_forge, halls_cistern; world/hallsPuzzle.js).
    "road_halls": {
        id: "road_halls",
        name: "The City Under the Ice",
        autoComplete: true,
        description: "Under the outpost is a city, built over a sea of fire, and somewhere in it is Nikolai Ironson. Mentoras thinks that prisoners would be kept near the soldiers: the barracks, to the west. What else there is down here, and what it is good for, Nikolai will know.",
        objectives: [
            { id: "obj_road_nikolai", type: "milestone", targetId: "nikolai_freed", amount: 1, description: "Find Nikolai in the barracks of the halls (west)" },
            { id: "obj_road_fire", type: "milestone", targetId: "maulwurf_fire", amount: 1, description: "Take living fire from the great forge in the foundry (west)" },
            { id: "obj_road_water", type: "milestone", targetId: "maulwurf_water", amount: 1, description: "Fetch water from the old cistern in the clan halls (south-east)" },
            { id: "obj_road_valves", type: "milestone", targetId: "halls_gate_open", amount: 1, description: "Open the three valves of the great gate" }
        ],
        rewards: { exp: 2400, currency: 700, items: [{ id: "healing_tonic", amount: 3 }, { id: "invigorating_tonic", amount: 3 }], quests: ["road_maulwurf"] }
    },
    // Jaeger on the Great Bridge, with two Arc Knights and the Maulwurf's heart in his coat (north_bridge), and the machine behind him. The main story stops there for now: next is the dig.
    "road_maulwurf": {
        id: "road_maulwurf",
        name: "The Mole Wakes",
        autoComplete: true,
        description: "The Maulwurf is the machine the Panzerians built to dig under the walls of Altus, and it stands in the hangar at the north end of the city, over the Great Bridge. It has its fire and its water. The last thing it needs is its heart, and Nikolai is sure that his brother has it.",
        objectives: [
            { id: "obj_road_bridge", type: "milestone", targetId: "maulwurf_heart", amount: 1, description: "Cross the Great Bridge" },
            { id: "obj_road_find", type: "milestone", targetId: "maulwurf_found", amount: 1, description: "Find the Maulwurf in the hangar" },
            { id: "obj_road_wake", type: "milestone", targetId: "maulwurf_awake", amount: 1, description: "Wake the Maulwurf" }
        ],
        rewards: { exp: 3000, currency: 900, items: [{ id: "steel_ingot", amount: 3 }, { id: "healing_tonic", amount: 3 }] }
    },
    // THE OLD ROAD (heroes.js oldRoad), from here to the_dig: only for a save that was on it before Mentoras parted ways with the player.
    // Darius is dead, the King's letter about Gwen Mentoras has been read over his body (actTwo.js, gwenLetter.js), and the hooded man has gone ahead to the
    // desert ("We regroup there"). He is found in the crafting tent of the first desert fort entered (interiorFactory.js workshopResident): sands_meet hands it in, and goes
    // straight on into the search for Codey.
    "shackled_sands": {
        id: "shackled_sands",
        name: "Regroup in the Shifting Sands",
        turnIn: "HOODED_STRANGER",
        description: "Darius is dead. In his sleeve was a letter from the King: Gwen Mentoras, the wife of Commander Mentoras, is held in the capital beside the artifact, and every night it takes a little more of her. The hooded man read it twice. He means to break into the capital, bring her out, and destroy the artifact. First you regroup in the Shifting Sands: he will be waiting in the crafting tent of a desert fort.",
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
        description: "Coins were traded for glowing things that sicken all who hold them. What honest valuables remain are few.",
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

    // Nikolai's hunt (story/encounters/story/nikoli.js): he mentions the beast after the snow leopards, and asking about it starts this. Handed in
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
    // (camp_heard): Nikolai's reunion, Jaeger at the door, or the tent wrecked and Codey's signs (nikoli.js, heroesNorth.js), which hand it in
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
    // met "Nikolai". Won when the fight there is won (story/encounters/story/heroesNorth.js hands it in itself, and gives "Around the Fire").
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
        description: "Mentoras, Nikolai and Codey are together at last, in the tent of Mentoras's camp by the Panzerian outpost. Mentoras wants a word with all of you, around the fire.",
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
        description: "The way below the capital is under the mountains, through the halls the Panzerians cut long ago, and the way into the halls is under the Panzerian outpost beside Mentoras's camp. Its garrison has gone shackled like everyone else. Meet Mentoras, Nikolai and Codey before its gate, break through it, and eliminate every hostile inside the walls. There will be no running from those fights.",
        objectives: [
            { id: "obj_gate", type: "milestone", targetId: "outpost_breached", amount: 1, description: "Break through the outpost's gate" },
            { id: "obj_garrison", type: "milestone", targetId: "outpost_garrison_cut", amount: 1, description: "Eliminate all hostiles in the outpost" },
            { id: "obj_storm", type: "milestone", targetId: "outpost_stormed", amount: 1, description: "Take the outpost" }
        ],
        rewards: { exp: 1500, currency: 400, items: [{ id: "healing_tonic", amount: 2 }], quests: ["halls_below"] }
    },
    // Given when the outpost falls. Codey found the way down: an iron hatch in the yard (WorldManager.noticeCampOutpost, HALLS_HATCH). Nikolai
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
    // The Maulwurf woken (story/encounters/story/maulwurf.js). Jaeger, beaten on the Great Bridge on the way to it, has its heart; Nikolai is fetched from
    // the yard above (story/storyAmbush.js outpost_return), and faces his brother; then its fire, from the great forge, and its water, from the cistern.
    // A save that found the Maulwurf before Jaeger stood on the bridge is given this step too (QuestSystem retireQuests), and meets him there.
    "waking_the_maulwurf": {
        id: "waking_the_maulwurf",
        name: "The Mole Wakes",
        autoComplete: true,
        description: "The Maulwurf stands in the hangar, whole but cold, and it will take Nikolai to wake it. He is above, holding the outpost's yard with Mentoras and Codey. A machine like that needs three things: a living fire, water for its boiler, and a heart.",
        objectives: [
            { id: "obj_bridge", type: "milestone", targetId: "jaeger_halls_won", amount: 1, description: "Cross the Great Bridge between the hangar and the city" },
            { id: "obj_nikoli", type: "milestone", targetId: "nikoli_down", amount: 1, description: "Fetch Nikolai from the outpost's yard" },
            { id: "obj_heart", type: "milestone", targetId: "maulwurf_heart", amount: 1, description: "Get the Maulwurf's heart back: talk to Nikolai in the hangar" },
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
        description: "Panzeria sent many Panzerkamfers into the war: snow tigers raised on iron and bound in plate, bred to break shield walls. When the Panzerian army broke, they went wild. Nikolai says one of them hunts the snowy mountains. Follow the great tracks through the high snow, kill the beast, and return to Nikolai.",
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
    },

    // ========================================================
    // THE HEADHUNTERS (story/covenants.js, story/encounters/story/headhunter.js, world/headhunter.js): Ignacio Cuervo's hunt, before he offers the covenant's oath
    // ========================================================
    "headhunters_trial": {
        id: "headhunters_trial",
        name: "What the Forest Keeps",
        turnIn: "HEADHUNTER_IGNACIO",
        find: "nightmare_skull",   // (the beast has it on)
        description: "Ignacio Cuervo, a bounty hunter of the Headhunters, has a fire in the Marionette Forest and an empty hook on his trophy rack. It is for the Poacher's Nightmare, the thing that has emptied these woods of birds and of poachers. Its tracks begin at his camp. Follow them, however far they go, to the cave it sleeps in, and bring him its head.",
        objectives: [
            { id: "obj_nightmare_trail", type: "milestone", targetIds: ["nightmare_sign_3"], amount: 1, description: "Follow the Nightmare's tracks" },
            { id: "obj_kill_nightmare", type: "kill_enemy", targetId: "POACHERS_NIGHTMARE", amount: 1, description: "Kill the Poacher's Nightmare in its cave" }
        ],
        rewards: { exp: 900, currency: 400, items: [{ id: "healing_tonic", amount: 2 }] }
    }
};

/* The story's quests. In a party of players, one of these started by any player is started for the whole party too (MultiplayerSocial), so
   the party goes through the story together; each player still hands in their own and gets their own rewards (story/worldStory.js). */
export const STORY_QUESTS = new Set([
    'shackled1', 'shopkeepers_brother', 'shackled_return', 'shackled3', 'shackled7', 'shackled_knight', 'shackled_altar', 'paludis_survivors', 'shackled8', 'paludis_cellar', 'nikolai_camp', 'frozen_towns', 'road_outpost', 'road_halls', 'road_maulwurf', 'shackled_sands', 'mentoras_camp',
    'stranger_fort', 'codey_cape', 'codey1', 'codey3', 'the_pursuer', 'heroes_council', 'storm_outpost', 'halls_below', 'the_maulwurf',
    'waking_the_maulwurf', 'the_dig',
    'panzerian_war_beast', 'amputators_trial', 'kagerou_stalkers', 'kagerou_castle', 'headhunters_trial'
]);
