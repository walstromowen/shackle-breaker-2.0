export const TRAIT_DEFINITIONS = {
    // ==========================================
    // --- POSITIVE TRAITS ---
    // ==========================================
    'quick': {
        name: "Quick",
        description: "Naturally fleet of foot.",
        stats: { combat: { speed: 5 } }
    },
    'inquisitive': {
        name: "Inquisitive",
        description: "A keen mind that grasps the arcane quickly.",
        attributes: { intelligence: 2, attunement: 1 },
        stats: { attack: { arcane: 3 } }
    },
    'brawler': {
        name: "Brawler",
        description: "Prefers brute force over finesse.",
        stats: { attack: { blunt: 3 }, defense: { slash: -2 } }
    },
    'tough': {
        name: "Tough",
        description: "Hardy and resilient.",
        stats: { resources: { maxHp: 20 } }
    },
    'nimble': {
        name: "Nimble",
        description: "Hard to hit and quick to act.",
        stats: { combat: { evasion: 10, speed: 3 } }
    },
    'deadeye': {
        name: "Deadeye",
        description: "Strikes with lethal precision.",
        stats: { combat: { accuracy: 15, critChance: 0.10, critMultiplier: 0.5 } }
    },
    'pyromaniac': {
        name: "Pyromaniac",
        description: "Has a deep affinity for flames.",
        attributes: { attunement: 1 },
        stats: { attack: { fire: 5 }, resistance: { fire: 0.15, water: -0.10 } }
    },
    'lumbering': {
        name: "Lumbering",
        description: "Massive and slow-moving.",
        attributes: { vigor: 4, strength: 2 },
        stats: { resources: { maxHp: 30 }, combat: { speed: -5, evasion: -10 } }
    },
    'academic': {
        name: "Academic",
        description: "Well-read and highly observant.",
        attributes: { intelligence: 3, attunement: 2 },
        stats: { resources: { maxInsight: 15, insightRecovery: 2 } }
    },
    'athletic': {
        name: "Athletic",
        description: "Possesses incredible cardiovascular endurance.",
        stats: { resources: { maxStamina: 10, staminaRecovery: 5 } }
    },
    'nocturnal': {
        name: "Nocturnal",
        description: "Thrives in the darkness.",
        stats: { resistance: { dark: 0.25, light: -0.25 } }
    },
    'ironhide': {
        name: "Ironhide",
        description: "Thick, leathery skin that naturally deflects blows.",
        stats: { defense: { blunt: 2, slash: 4, pierce: 3 }, combat: { speed: -2 } }
    },

    // ==========================================
    // --- NEGATIVE TRAITS ---
    // ==========================================
    'clumsy': {
        name: "Clumsy",
        description: "Prone to stumbling.",
        stats: { combat: { critChance: -0.05, speed: -3 } }
    },
    'frail': {
        name: "Frail",
        description: "Easily broken.",
        attributes: { vigor: -2 },
        stats: { resources: { maxHp: -15 }, defense: { blunt: -2, slash: -2, pierce: -2 } }
    },
    'myopic': {
        name: "Myopic",
        description: "Struggles to see targets at a distance.",
        stats: { combat: { accuracy: -15 } }
    },
    'superstitious': {
        name: "Superstitious",
        description: "Easily frightened by the arcane.",
        stats: { resistance: { dark: -0.25, arcane: -0.25, light: -0.10 }, combat: { corruption: 5 } }
    },
    'lazy': {
        name: "Lazy",
        description: "Prefers to avoid physical exertion.",
        attributes: { dexterity: -1 },
        stats: { resources: { maxStamina: -5, staminaRecovery: -3 } }
    },
    'dull': {
        name: "Dull",
        description: "Slow-witted and completely uncreative.",
        attributes: { intelligence: -2, attunement: -2 },
        stats: { resources: { maxInsight: -10, insightRecovery: -1 } }
    },
    'sluggish': {
        name: "Sluggish",
        description: "Slow to react to incoming threats.",
        stats: { combat: { speed: -5, evasion: -8 } }
    },

    // ==========================================
    // --- CONDITIONAL TRAITS ---
    // ==========================================
    'berserker': {
        name: "Berserker",
        description: "Goes into a frenzy when wounded.",
        conditionalStats: {
            condition: "hp_below_50_percent",
            stats: { attack: { blunt: 10, slash: 10 }, combat: { critChance: 0.15 }, defense: { blunt: -5, slash: -5 } }
        }
    },
    'claustrophobic': {
        name: "Claustrophobic",
        description: "Fights desperately when cornered.",
        conditionalStats: {
            condition: "hp_below_30_percent",
            stats: { combat: { evasion: 25, speed: 10 } }
        }
    },
    'perfectionist': {
        name: "Perfectionist",
        description: "Performs flawlessly while uninjured.",
        conditionalStats: {
            condition: "hp_full",
            stats: { combat: { accuracy: 20, speed: 5, critChance: 0.10 } }
        }
    },
    'enduring': {
        name: "Enduring",
        description: "Body enters a state of absolute defense when near death.",
        conditionalStats: {
            condition: "hp_below_30_percent",
            stats: { defense: { blunt: 15, slash: 15, pierce: 15 }, resistance: { fire: 0.50, ice: 0.50, lightning: 0.50 } }
        }
    },
    'overconfident': {
        name: "Overconfident",
        description: "Hits incredibly hard right until they take their first hit.",
        conditionalStats: {
            condition: "hp_full",
            stats: { attack: { blunt: 8, slash: 8, pierce: 8 }, combat: { critChance: 0.15 } }
        }
    },

    // ==========================================
    // --- TRIGGER TRAITS ---
    // ==========================================
    'martyr': {
        name: "Martyr",
        description: "Heals allies upon death.",
        triggers: {
            onDeath: { ability: "healing_rain", battleMessage: "In death, {actor} bestows a final blessing!", animationId: "trait_activate" }
        }
    },
    'acidic': {
        name: "Acidic",
        description: "Leaves behind a dangerous pool of acid upon death.",
        triggers: {
            onDeath: { ability: "acid_pool", battleMessage: "{actor}'s remains dissolve into a highly corrosive pool of acid!", animationId: "trait_activate" }
        }
    },
    // the Fulgurite Construct's (nothing teaches it)
    'unstable': {
        name: "Unstable",
        description: "Bursts into splinters upon death, and they do not care whom they hit.",
        triggers: {
            onDeath: { ability: "splinterburst", battleMessage: "{actor} cannot hold together any longer!", animationId: "trait_activate" }
        }
    },
    'iron_willed': {
        name: "Iron Willed",
        description: "Automatically casts Bolster at the start of battle.",
        triggers: {
            onBattleStart: { quiet: true, ability: "bolster", battleMessage: "{actor}'s Iron Will hardens their resolve!", animationId: "trait_activate" }
        }
    },
    'intimidating': {
        name: "Intimidating",
        description: "Automatically casts Intimidate on a random enemy at the start of combat.",
        triggers: {
            onBattleStart: { quiet: true, ability: "intimidate", target: "random_enemy", battleMessage: "{actor} asserts a terrifying presence!", animationId: "trait_activate" }
        }
    },
    'stealthy': {
        name: "Stealthy",
        description: "Automatically shrinks away and casts Hide at the start of combat.",
        triggers: {
            onBattleStart: { quiet: true, ability: "hide", battleMessage: "{actor} quickly ducks into the shadows!", animationId: "trait_activate" }
        }
    },
    // A trait whose onBattleStart is `quiet` casts its ability with no words (battleQueue.queuePreBattleTraits): only the animation plays.
    'airborne': {
        name: "Airborne",
        description: "Takes to the skies at the start of battle and flies for 2 turns, out of reach of melee attacks.",
        triggers: {
            onBattleStart: { quiet: true, ability: "take_flight", battleMessage: "{actor} takes to the air!", animationId: "take_flight" }
        }
    },
    'ghostly': {
        name: "Ghostly",
        description: "Exists partially out of phase with reality.",
        triggers: {
            onBattleStart: { quiet: true, ability: "become_ethereal", battleMessage: "{actor}'s physical form fades...", animationId: "trait_activate" }
        }
    },

    // ==========================================
    // --- MORE TRAITS ---
    // ==========================================
    'hale': { name: 'Hale', description: 'Rarely ill, rarely winded.', attributes: { vigor: 2 } },
    'mighty': { name: 'Mighty', description: 'Arms like a smith.', attributes: { strength: 2 } },
    'deft': { name: 'Deft', description: 'Quick, sure hands.', attributes: { dexterity: 2 } },
    'studious': { name: 'Studious', description: 'Never without a question.', attributes: { intelligence: 2 } },
    'devout': { name: 'Devout', description: 'Hears what others miss.', attributes: { attunement: 2 } },
    'gifted': { name: 'Gifted', description: 'Good at most things, without much trying.', attributes: { vigor: 1, strength: 1, dexterity: 1, intelligence: 1, attunement: 1 } },
    'vigilant': { name: 'Vigilant', description: 'Sleeps with one eye open.', stats: { combat: { speed: 2, accuracy: 5 } } },
    'steady_hand': { name: 'Steady Hand', description: 'Does not flinch when it matters.', stats: { combat: { accuracy: 10 } } },
    'slippery': { name: 'Slippery', description: 'Never quite where the blow lands.', stats: { combat: { evasion: 10 } } },
    'ruthless': { name: 'Ruthless', description: 'Looks for the soft place.', stats: { combat: { critChance: 0.07 } } },
    'executioner': { name: 'Executioner', description: 'Makes the one good hit count.', stats: { combat: { critMultiplier: 0.3 } } },
    'stout': { name: 'Stout', description: 'Carries more weight than it looks.', stats: { resources: { maxHp: 12 }, defense: { blunt: 2 } } },
    'tireless': { name: 'Tireless', description: 'Still walking when the others sit.', stats: { resources: { staminaRecovery: 4 } } },
    'deep_thinker': { name: 'Deep Thinker', description: 'A mind with room to spare.', stats: { resources: { maxInsight: 12 } } },
    'meditative': { name: 'Meditative', description: 'Settles the mind between blows.', stats: { resources: { insightRecovery: 3 } } },
    'quick_healer': { name: 'Quick Healer', description: 'Cuts close over by morning.', stats: { resources: { hpRecovery: 3 } } },
    'swordsman': { name: 'Swordsman', description: 'Raised with a blade in reach.', stats: { attack: { slash: 3 }, defense: { slash: 2 } } },
    'lancer': { name: 'Lancer', description: 'Knows the value of a point.', stats: { attack: { pierce: 3 }, combat: { accuracy: 4 } } },
    'stormtouched': { name: 'Stormtouched', description: 'Hair stands on end before rain.', attributes: { attunement: 1 }, stats: { attack: { lightning: 5 }, resistance: { lightning: 0.15, earth: -0.1 } } },
    'cold_blooded': { name: 'Cold Blooded', description: 'Frost does not trouble them.', attributes: { attunement: 1 }, stats: { attack: { ice: 5 }, resistance: { ice: 0.15, fire: -0.1 } } },
    'riverborn': { name: 'Riverborn', description: 'Learned to swim before walking.', stats: { attack: { water: 5 }, resistance: { water: 0.2, lightning: -0.1 } } },
    'stonefooted': { name: 'Stonefooted', description: 'Hard to move and harder to break.', stats: { attack: { earth: 5 }, resistance: { earth: 0.15, wind: -0.1 } } },
    'windswept': { name: 'Windswept', description: 'Light on their feet.', stats: { attack: { wind: 5 }, combat: { speed: 1 }, resistance: { wind: 0.15, earth: -0.1 } } },
    'sunblessed': { name: 'Sunblessed', description: 'The light seems to favor them.', stats: { attack: { light: 5 }, resistance: { light: 0.2, dark: -0.1 } } },
    'gravetouched': { name: 'Gravetouched', description: 'Has been closer to death than most.', stats: { attack: { dark: 5 }, resistance: { dark: 0.2, light: -0.1 } } },
    'stargazer': { name: 'Stargazer', description: 'Reads shapes in the night sky.', stats: { attack: { arcane: 5 }, resources: { maxInsight: 6 } } },
    'fireproof': { name: 'Fireproof', description: 'Old burns that no longer feel heat.', stats: { resistance: { fire: 0.25 } } },
    'frostproof': { name: 'Frostproof', description: 'Sleeps bare in the snow.', stats: { resistance: { ice: 0.25 } } },
    'grounded': { name: 'Grounded', description: 'Lightning finds them dull company.', stats: { resistance: { lightning: 0.25 } } },
    'warded': { name: 'Warded', description: 'Something watches over them.', stats: { resistance: { arcane: 0.2, dark: 0.1 } } },
    'thick_skinned': { name: 'Thick Skinned', description: 'Blades slide off.', stats: { defense: { slash: 5 } } },
    'padded': { name: 'Padded', description: 'Built to take a beating.', stats: { defense: { blunt: 5 } } },
    'scarred_hide': { name: 'Scarred Hide', description: 'Arrows have found them before.', stats: { defense: { pierce: 5 } } },
    'vengeful': { name: 'Vengeful', description: 'Hurt them and they hit back harder.', conditionalStats: { condition: 'hp_below_50_percent', stats: { attack: { pierce: 10, slash: 6 } } } },
    'cornered_rat': { name: 'Cornered Rat', description: 'Vicious with nowhere left to go.', conditionalStats: { condition: 'hp_below_30_percent', stats: { combat: { critChance: 0.25, critMultiplier: 0.3 } } } },
    'stubborn': { name: 'Stubborn', description: 'Refuses to fall.', conditionalStats: { condition: 'hp_below_30_percent', stats: { resources: { hpRecovery: 8 } } } },
    'grim': { name: 'Grim', description: 'Grows quiet and careful when bleeding.', conditionalStats: { condition: 'hp_below_50_percent', stats: { combat: { accuracy: 15 }, defense: { slash: 4, pierce: 4 } } } },
    'survivor': { name: 'Survivor', description: 'Has crawled out of worse.', conditionalStats: { condition: 'hp_below_30_percent', stats: { combat: { evasion: 20 }, resources: { staminaRecovery: 6 } } } },
    'zealous': { name: 'Zealous', description: 'Pain brings the spells louder.', conditionalStats: { condition: 'hp_below_50_percent', stats: { attack: { fire: 6, light: 6, dark: 6, arcane: 6 } } } },
    'showman': { name: 'Showman', description: 'Best while still looking the part.', conditionalStats: { condition: 'hp_full', stats: { combat: { evasion: 15, accuracy: 10 } } } },
    'fresh_legs': { name: 'Fresh Legs', description: 'Quickest at the start.', conditionalStats: { condition: 'hp_full', stats: { combat: { speed: 8 } } } },
    'confident_caster': { name: 'Confident Caster', description: 'Spells come easy to an unhurt mind.', conditionalStats: { condition: 'hp_full', stats: { attack: { fire: 4, ice: 4, lightning: 4, arcane: 4 } } } },
    'composed': { name: 'Composed', description: 'Keeps a clear head while unharmed.', conditionalStats: { condition: 'hp_full', stats: { resources: { insightRecovery: 4 } } } },
    'bloodied_veteran': { name: 'Bloodied Veteran', description: 'Fights best after the first cut.', conditionalStats: { condition: 'hp_below_50_percent', stats: { attack: { blunt: 5, slash: 5, pierce: 5 }, combat: { speed: 2 } } } },
    'second_winded': { name: 'Second Winded', description: 'Starts every fight already catching their breath.', triggers: { onBattleStart: { quiet: true, ability: 'recuperate', battleMessage: '{actor} draws a second wind!', animationId: 'trait_activate' } } },
    'scholar_of_war': { name: 'Scholar of War', description: 'Studies the field as the fight begins.', triggers: { onBattleStart: { quiet: true, ability: 'draw_insight', battleMessage: '{actor} studies the field.', animationId: 'trait_activate' } } },
    'fencer': { name: 'Fencer', description: 'Takes a guard before anyone moves.', triggers: { onBattleStart: { quiet: true, ability: 'counter_stance', battleMessage: '{actor} takes a guard.', animationId: 'trait_activate' } } },
    'warlord': { name: 'Warlord', description: 'Raises a shout that carries the party.', triggers: { onBattleStart: { quiet: true, ability: 'rally', battleMessage: '{actor} rallies the party!', animationId: 'trait_activate' } } },
    'frostwarden': { name: 'Frostwarden', description: 'The air around them hardens with cold.', triggers: { onBattleStart: { quiet: true, ability: 'frost_ward', battleMessage: 'Frost gathers around {actor}.', animationId: 'trait_activate' } } },
    'blessed_birth': { name: 'Blessed Birth', description: 'Begins each fight under a small grace.', triggers: { onBattleStart: { quiet: true, ability: 'bless', battleMessage: 'A grace settles on {actor}.', animationId: 'trait_activate' } } },
    'howler': { name: 'Howler', description: 'Cannot start a fight quietly.', triggers: { onBattleStart: { quiet: true, ability: 'howl', battleMessage: '{actor} howls!', animationId: 'trait_activate' } } },
    'mistwalker': { name: 'Mistwalker', description: 'The wind hides them as a fight starts.', triggers: { onBattleStart: { quiet: true, ability: 'downwind', battleMessage: 'The wind wraps around {actor}.', animationId: 'trait_activate' } } },
    'asthmatic': { name: 'Asthmatic', description: 'Runs out of breath early.', stats: { resources: { maxStamina: -10 } } },
    'forgetful': { name: 'Forgetful', description: 'Loses the thread of things.', stats: { resources: { maxInsight: -10 } } },
    'anemic': { name: 'Anemic', description: 'Slow to mend.', attributes: { vigor: -1 }, stats: { resources: { maxHp: -8 } } },
    'trembling': { name: 'Trembling', description: 'The hands will not be still.', stats: { combat: { accuracy: -10, critChance: -0.03 } } },
    'limping': { name: 'Limping', description: 'An old break that never set.', stats: { combat: { speed: -3, evasion: -5 } } },
    'weak_willed': { name: 'Weak Willed', description: 'Gives way to voices.', stats: { resistance: { dark: -0.2, arcane: -0.1 } } },
    'burn_shy': { name: 'Burn Shy', description: 'Flinches from any flame.', stats: { resistance: { fire: -0.25 } } },
    'cold_boned': { name: 'Cold Boned', description: 'The chill goes straight through.', stats: { resistance: { ice: -0.25 } } },
    'shaken': { name: 'Shaken', description: 'Jumps at thunder.', stats: { resistance: { lightning: -0.25 } } },
    'brittle_bones': { name: 'Brittle Bones', description: 'Cracks where others bruise.', stats: { defense: { blunt: -5 } } },
    'thin_skinned': { name: 'Thin Skinned', description: 'Every edge finds blood.', stats: { defense: { slash: -5 } } },
    'feeble': { name: 'Feeble', description: 'The swing has no weight in it.', attributes: { strength: -2 } },
    'butterfingers': { name: 'Butterfingers', description: 'Drops what matters.', attributes: { dexterity: -2 } },
    'muddled': { name: 'Muddled', description: 'Cannot keep two ideas at once.', attributes: { intelligence: -2 } },
    'faithless': { name: 'Faithless', description: 'Hears nothing when they listen.', attributes: { attunement: -2 } },
    'reckless_temper': { name: 'Reckless Temper', description: 'Hits hard and forgets to guard.', stats: { attack: { slash: 3, blunt: 3 }, defense: { slash: -4, blunt: -4, pierce: -4 } } },
    'heavy_sleeper': { name: 'Heavy Sleeper', description: 'Always the last to react.', stats: { combat: { speed: -4 }, resources: { hpRecovery: 2 } } },
    'jittery': { name: 'Jittery', description: 'Moves before thinking.', stats: { combat: { speed: 2, accuracy: -10 } } }
};
