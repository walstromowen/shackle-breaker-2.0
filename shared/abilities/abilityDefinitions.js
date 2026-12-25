/**
 * shared/abilities/abilityDefinitions.js
 * CENTRAL REGISTRY FOR BATTLE ABILITIES
 * Organized by Damage Type and Utility Function
 */

export const AbilityDefinitions = {
    // =========================================================================
    // 1. PHYSICAL - BLUNT
    // =========================================================================
    "punch": {
        id: "punch",
        name: "Punch",
        description: "A simple unarmed strike.",
        range: "melee",
        tags: ["physical", "contact", "blunt"],
        battleMessage: "{user} throws a heavy {ability} at {target}!",
        icon: { col: 0, row: 12 },
        speedModifier: 1.2,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 5 },
        accuracy: 1.0,
        animationId: "punch",
        effects: [{ type: "damage", damageType: "blunt", power: 0.95 }]
    },
    "strike": {
        id: "strike",
        name: "Strike",
        description: "Strike a target with the blunt edge of one's weapon.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "weapon"],
        battleMessage: "{user} lands a solid {ability} on {target}!",
        icon: { col: 0, row: 1 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 8 },
        accuracy: 1.0,
        animationId: "strike",
        effects: [{ type: "damage", damageType: "blunt", power: 1.25 }],
    },
    "shield_bash": {
        id: "shield_bash",
        name: "Shield Bash",
        description: "Slam with shield. Damage scales with your Defense.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "shield"],
        battleMessage: "{user} slams into {target} with a {ability}!",
        icon: { col: 20, row: 15 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 0.90,
        animationId: "shield_bash",
        effects: [{ type: "damage", damageType: "blunt", power: 1.0, statScaling: { attacker: "defense", target: "defense" } }]
    },
    "reckless_charge": {
        id: "reckless_charge",
        name: "Reckless Charge",
        description: "A massive slam that hurts the user due to impact.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "heavy"],
        battleMessage: "{user} launches into a {ability} at {target}!",
        icon: { col: 2, row: 1 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 15 },
        accuracy: 0.80,
        animationId: "reckless_charge",
        effects: [{ type: "damage", damageType: "blunt", power: 1.85, recoil: 0.25 }]   // twice a blow's damage
    },
    // A blow meant for a raised guard: against a Fortified target it shatters the guard (the status is gone) and lands far harder.
    "guard_break": {
        id: "guard_break",
        name: "Guard Break",
        description: "A crushing blow aimed at the guard. Against a Fortified target it shatters the guard and deals heavy bonus damage.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "heavy"],
        battleMessage: "{user} brings a {ability} down on {target}!",
        icon: { col: 6, row: 1 },
        animationId: "guard_break",
        speedModifier: 0.95,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 16 },
        accuracy: 0.9,
        effects: [{ type: "damage", damageType: "blunt", power: 1.4, shatter: { status: "fortified", multiplier: 1.75, message: "{target}'s guard is broken!" } }]
    },
    "wild_swing": {
        id: "wild_swing",
        name: "Wild Swing",
        description: "Swing blindly, hitting a random enemy.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "chaotic"],
        battleMessage: "{user} unleashes a {ability}!",
        icon: { col: 1, row: 1 },
        targeting: { scope: "random_enemy", select: "random", count: 1 },
        cost: { stamina: 15 },
        accuracy: 0.70,
        animationId: "wild_swing",
        effects: [{ type: "damage", damageType: "blunt", power: 1.85 }]
    },
    "fire_punch": {
        id: "fire_punch",
        name: "Fire Punch",
        description: "A heavy physical strike cloaked in flames. Has a chance to burn the target.",
        range: "melee",
        tags: ["physical", "magical", "contact", "blunt", "fire"],
        battleMessage: "{user} delivers a blazing {ability} to {target}!",
        icon: { col: 21, row: 15 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 12, insight: 8 },
        accuracy: 0.90,
        animationId: "fire_punch",
        effects: [
            { type: "damage", damageType: "blunt", power: 0.8 },
            { type: "damage", damageType: "fire", power: 0.8 }
        ],
        statusEffects: [{ id: "burn", chance: 0.25, duration: 3 }]
    },

    // =========================================================================
    // 2. PHYSICAL - SLASH
    // =========================================================================
    /* The four plain cuts and bites, each with its own job (backend/test/ambushers.test.js keeps them apart):
         Slash         a weapon's steady stroke: the baseline (power 1.25, 10 stamina, ordinary speed)
         Claw          fast and cheap, the lightest blow, but it opens wounds: strikes early, bleeds most
         Bite          a beast's Thrust: as fast and as dear as Slash, a little harder (1.35) and a little less sure (90%), so on par with them
         Talon Strike  the sure one: the dive never misses (sureHit), whatever the target's evasion, for a lighter blow */
    "slash": {
        id: "slash",
        name: "Slash",
        description: "A horizontal strike with a sharp blade. Has a chance to cause bleeding.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash"],
        battleMessage: "{user} steps forward to {ability} {target}!",
        icon: { col: 0, row: 0 },
        speedModifier: 1,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        animationId: "slash",
        effects: [{ type: "damage", damageType: "slash", power: 1.25 }],
        statusEffects: [{ id: "bleed", chance: 0.1, duration: 3 }],
        traitRewards: []
    },
    "uppercut": {
        id: "uppercut",
        name: "Uppercut",
        description: "A heavy strike that can knock opponents down.",
        range: "melee",
        tags: ["physical", "contact", "slash", "heavy"],
        battleMessage: "{user} delivers a brutal {ability} to {target}!",
        icon: { col: 4, row: 0 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 20 },
        accuracy: 0.85,
        animationId: "uppercut",
        effects: [{ type: "damage", damageType: "slash", power: 1.5 }],
        statusEffects: [{ id: "knocked_down", chance: 0.20 }]
    },
    "execute": {
        id: "execute",
        name: "Execute",
        description: "Deals massive damage to enemies below 30% HP.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "lethal"],
        battleMessage: "{user} attempts to {ability} {target}!",
        icon: { col: 3, row: 0 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 20 },
        accuracy: 0.95,
        animationId: "execute",
        effects: [{ type: "damage", damageType: "slash", power: 1.0, condition: { target_hp_below: 0.30, multiplier: 2.5 } }]
    },
    "hit_and_run": {
        id: "hit_and_run",
        name: "Hit & Run",
        description: "Strike the enemy, then switch with a reserve ally.",
        range: "melee",
        tags: ["physical", "contact", "slash", "tactical"],
        battleMessage: "{user} performs a {ability} on {target} and falls back!",
        icon: { col: 22, row: 15 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 20 },
        speedModifier: 1.2,
        accuracy: 0.95,
        animationId: "hit_and_run",
        effects: [
            { type: "damage", damageType: "slash", power: 1.0 },
            { type: "switch_self", method: "menu" }
        ]
    },
    // A spin with the blade held out: every enemy on the field takes a cut of middling weight.
    "whirlwind_slash": {
        id: "whirlwind_slash",
        name: "Whirlwind Slash",
        description: "Spin with the blade held wide, cutting every enemy on the field.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "aoe"],
        battleMessage: "{user} spins into a {ability}!",
        icon: { col: 7, row: 0 },
        animationId: "whirlwind_slash",
        speedModifier: 0.9,
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { stamina: 22 },
        accuracy: 0.85,
        effects: [{ type: "damage", damageType: "slash", power: 1.1 }]
    },
    // A great beast's answer to a line of fighters (the Panzerkamfer, bred to break shield walls): claws and armoured bulk through all of them.
    "rampage": {
        id: "rampage",
        name: "Rampage",
        description: "Tear through the whole line with claws and armoured bulk, cutting every enemy on the field.",
        range: "melee",
        tags: ["physical", "contact", "slash", "beast", "aoe"],
        battleMessage: "{user} rampages through the line!",
        icon: { col: 23, row: 15 },   // Claw's: the same claws, through every one of them
        animationId: "whirlwind_slash",
        speedModifier: 0.9,
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { stamina: 24 },
        accuracy: 0.85,
        effects: [{ type: "damage", damageType: "slash", power: 1.0 }]
    },
    // A cut at the legs: it can take the target off their feet (they lose their next turn), make them bleed, or both.
    "low_sweep": {
        id: "low_sweep",
        name: "Low Sweep",
        description: "A low cut at the legs. Can knock the target down, make them bleed, or both.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash"],
        battleMessage: "{user} sweeps low at {target}'s legs!",
        icon: { col: 8, row: 0 },
        animationId: "low_sweep",
        speedModifier: 1.1,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 14 },
        accuracy: 0.9,
        effects: [{ type: "damage", damageType: "slash", power: 1.0 }],
        statusEffects: [{ id: "knocked_down", chance: 0.3 }, { id: "bleed", chance: 0.35, duration: 3 }]
    },
    // A leap and a falling cut: the hardest single slash there is, at a heavy price in stamina, and the landing leaves the wielder open (Vulnerable).
    "leaping_slash": {
        id: "leaping_slash",
        name: "Leaping Slash",
        description: "Leap high and bring the blade down with your whole weight. Hits very hard and costs a lot of stamina, but the landing leaves you Vulnerable.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "heavy"],
        battleMessage: "{user} leaps at {target} with a {ability}!",
        icon: { col: 9, row: 0 },
        animationId: "leaping_slash",
        speedModifier: 0.8,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 30 },
        accuracy: 0.85,
        effects: [{ type: "damage", damageType: "slash", power: 2.0 }],
        selfStatusEffects: [{ id: "vulnerable", chance: 1.0, duration: 2 }]
    },
    "cleave": {
        id: "cleave",
        name: "Cleave",
        description: "Swing wide to strike two enemies at once.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "aoe"],
        battleMessage: "{user} swings wide to {ability} the enemies!",
        icon: { col: 1, row: 0 },
        animationId: "cleave",
        targeting: { scope: "enemy", select: "multiple", count: 2 },
        cost: { stamina: 15 },
        accuracy: 0.85,
        effects: [{ type: "damage", damageType: "slash", power: 1.0 }]
    },
    "flurry": {
        id: "flurry",
        name: "Flurry",
        description: "Slash a target with a series of quick strikes.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "multihit"],
        battleMessage: "{user} unleashes a {ability} of strikes on {target}!",
        icon: { col: 2, row: 0 },
        animationId: "flurry",
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 25 },
        accuracy: 0.85,
        multihit: { min: 3, max: 3, distinctChecks: true },
        effects: [{ type: "damage", damageType: "slash", power: 0.9 }],
        statusEffects: [{ id: "bleed", chance: 0.2 }]
    },
    "claw": {
        id: "claw",
        name: "Claw",
        description: "A quick rake of the claws: light, fast and cheap, and the likeliest of any blow to open a bleeding wound.",
        range: "melee",
        tags: ["physical", "contact", "slash", "beast"],
        battleMessage: "{user} rakes {target} with a vicious {ability}!",
        icon: { col: 5, row: 0 },
        speedModifier: 1.3,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 6 },
        accuracy: 1.0,
        animationId: "claw",
        effects: [{ type: "damage", damageType: "slash", power: 0.95 }],
        statusEffects: [{ id: "bleed", chance: 0.35, duration: 3 }]
    },
    "eviscerate": {
        id: "eviscerate",
        name: "Eviscerate",
        description: "A devastating strike that deals critical damage to bleeding targets.",
        range: "melee",
        tags: ["physical", "contact", "blade", "slash", "lethal"],
        battleMessage: "{user} moves to {ability} {target} mercilessly!",
        icon: { col: 1, row: 2 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 25 },
        accuracy: 0.85,
        animationId: "eviscerate",
        effects: [{ type: "damage", damageType: "slash", power: 1.25, condition: { target_has_status: "bleed", multiplier: 1.8 } }]
    },
    "rally": {
        id: "rally",
        name: "Rally",
        description: "A rousing battle cry that raises the physical attack power of all allies by 20% for 3 turns; again, and it rises a level (35%, then 50%).",
        range: "self",
        tags: ["support", "sound", "buff"],
        battleMessage: "{user} lets out a fierce {ability}, boosting the party's strength!",
        icon: { col: 6, row: 0 },
        targeting: { scope: "all_allies", select: "auto" },
        cost: { stamina: 15 },
        accuracy: 1.0,
        animationId: "rally",
        effects: [],
        statusEffects: [{ id: "enraged", chance: 1.0, duration: 3 }]
    },
    // The Infernus Sentinels' (boss) cry: Intimidate on the whole enemy party at once.
    "mass_fear": {
        id: "mass_fear",
        name: "Mass Fear",
        description: "A dread that falls on every enemy at once, weakening each of their slash, blunt and pierce attacks by 20% for 3 turns (more if they are already weakened).",
        range: "ranged",
        tags: ["support", "sound", "debuff", "fear", "aoe"],
        battleMessage: "{user} turns its gaze on them all. Dread takes hold!",
        icon: { col: 1, row: 16 },
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { stamina: 22 },
        accuracy: 1.0,
        animationId: "mass_fear",
        effects: [],
        statusEffects: [{ id: "weakened", chance: 1.0, duration: 3 }]
    },
    "intimidate": {
        id: "intimidate",
        name: "Intimidate",
        description: "A terrifying display that lowers a single target's attack power by 20% for 5 turns. Using it again raises it a level (35%, then 50%) and resets the turns.",
        range: "ranged",
        tags: ["support", "sound", "debuff", "fear"],
        battleMessage: "{user} glares intensely to {ability} {target}!",
        icon: { col: 4, row: 11 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        animationId: "intimidate",
        effects: [],
        statusEffects: [{ id: "weakened", chance: 1.0, duration: 5 }]
    },
    "howl": {
        id: "howl",
        name: "Howl",
        description: "A primal howl that awakens a target's fighting spirit, raising their attack power by 20% for 5 turns. Using it again raises it a level (35%, then 50%) and resets the turns.",
        range: "ranged",
        tags: ["support", "sound", "buff", "beast"],
        battleMessage: "{user} lets out a ferocious {ability}, boosting {target}'s strength!",
        icon: { col: 3, row: 2 },
        targeting: { scope: "ally", select: "single" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        animationId: "howl",
        effects: [],
        statusEffects: [{ id: "enraged", chance: 1.0, duration: 5 }]
    },
    "hide": {
        id: "hide",
        name: "Hide",
        description: "The user melts into the shadows, raising their evasion by 20% for 10 turns. Using it again raises it a level (35%, then 50%) and resets the turns.",
        range: "self",
        tags: ["utility", "stealth", "buff"],
        battleMessage: "{user} uses a smoke trick to {ability} in the shadows!",
        icon: { col: 5, row: 2 },
        targeting: { scope: "self", select: "auto" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        animationId: "hide",
        effects: [],
        statusEffects: [{ id: "evasive", chance: 1.0, duration: 10 }]   // a self buff lasts 10 turns
    },

    // =========================================================================
    // 3. PHYSICAL - PIERCE
    // =========================================================================
    "thrust": {
        id: "thrust",
        name: "Thrust",
        description: "A forward thrust. Has a chance to bleed the target.",
        range: "melee",
        tags: ["physical", "contact", "weapon", "pierce"],
        battleMessage: "{user} performs a piercing {ability} against {target}!",
        icon: { col: 0, row: 2 },
        speedModifier: 1,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        animationId: "thrust",
        effects: [{ type: "damage", damageType: "pierce", power: 1.25 }],
        statusEffects: [{ id: "bleed", chance: 0.1, duration: 3 }]
    },
    "bite": {
        id: "bite",
        name: "Bite",
        description: "Sink the fangs in: a beast's Thrust, a little harder but a little easier to dodge, and it may draw blood.",
        range: "melee",
        tags: ["physical", "contact", "beast", "pierce"],
        battleMessage: "{user} sinks their teeth into {target} with a vicious {ability}!",
        icon: { col: 4, row: 2 },
        speedModifier: 1,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 0.9,   // on par with Slash and Thrust (1.25 at 100%): a bit harder, a bit less sure
        animationId: "bite",
        effects: [{ type: "damage", damageType: "pierce", power: 1.35 }],
        statusEffects: [{ id: "bleed", chance: 0.1, duration: 3 }]
    },
    // A dog's leap (the Dog): it throws its whole weight at the target. Blunt, a little slow to wind up, and it can bowl the target over.
    "pounce": {
        id: "pounce",
        name: "Pounce",
        description: "Leap on the target with your full weight. A heavy blow with a chance to knock it off its feet.",
        range: "melee",
        tags: ["physical", "contact", "beast", "blunt"],
        battleMessage: "{user} leaps and slams into {target}!",
        icon: { col: 12, row: 2 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 14 },
        accuracy: 0.9,
        speedModifier: 0.95,
        animationId: "pounce",
        effects: [{ type: "damage", damageType: "blunt", power: 1.15 }],
        statusEffects: [{ id: "knocked_down", chance: 0.2, duration: 1 }]
    },
    // A bird of prey's attack (the Hawk): it drops out of the sky talons first. Pierce, which armour stops less well than slash.
    "talon_strike": {
        id: "talon_strike",
        name: "Talon Strike",
        description: "Drop on the target talons first: a dive that never misses, however nimble the target, and may draw blood.",
        range: "melee",
        tags: ["physical", "contact", "beast", "pierce"],
        battleMessage: "{user} drops on {target} talons first!",
        icon: { col: 0, row: 13 },   // the artist's talons
        speedModifier: 1.1,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        accuracy: 1.0,
        sureHit: true,
        animationId: "talon_strike",
        effects: [{ type: "damage", damageType: "pierce", power: 1.0 }],
        statusEffects: [{ id: "bleed", chance: 0.25, duration: 3 }]
    },
    "quick_stab": {
        id: "quick_stab",
        name: "Quick Stab",
        description: "A fast, weak strike that often hits first.",
        range: "melee",
        tags: ["physical", "contact", "weapon", "pierce", "fast"],
        battleMessage: "{user} lunges with a {ability} at {target}!",
        icon: { col: 2, row: 2 },
        speedModifier: 1.5,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 5 },
        accuracy: 0.9,
        animationId: "quick_stab",
        effects: [{ type: "damage", damageType: "pierce", power: 1.0 }]
    },
    // Thrown by the "throwing_knife" item. Plain damage, no status: the poison version below trades damage for poison.
    "item_throwing_knife": {
        id: "item_throwing_knife",
        name: "Throwing Knife",
        description: "Hurl a balanced blade at the target.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "item"],
        battleMessage: "{user} hurls a {ability} at {target}!",
        icon: { col: 10, row: 2 },            // PLACEHOLDER: shares a cell with another ability icon; point it at a free one
        animationId: "throw_dagger",
        targeting: { scope: "enemy", select: "single" },
        speedModifier: 1.25,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "pierce", power: 1.25 }]
    },
    "item_poison_knife": {
        id: "item_poison_knife",
        name: "Poison Knife",
        description: "Throw a coated blade. Causes poison.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "item"],
        battleMessage: "{user} throws a {ability} at {target}!",
        icon: { col: 16, row: 16 },
        animationId: "throw_poison_dagger",
        targeting: { scope: "enemy", select: "single" },
        speedModifier: 1.25,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "pierce", power: 0.8 }],
        statusEffects: [{ id: "poison", chance: 1.0, duration: 3 }]
    },
    // The Poison Knife item's throw as a dagger skill (taught by the dagger at level 3): same hit, same poison, but it costs stamina instead of using up an item.
    "throw_poison_dagger": {
        id: "throw_poison_dagger",
        name: "Throw Poison Dagger",
        description: "Throw a poison-coated dagger. Causes poison.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "dagger"],
        battleMessage: "{user} throws a poisoned dagger at {target}!",
        icon: { col: 11, row: 2 },           // shares the Poison Knife item's icon
        animationId: "throw_poison_dagger",
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 10 },
        speedModifier: 1.25,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "pierce", power: 0.8 }],
        statusEffects: [{ id: "poison", chance: 1.0, duration: 3 }]
    },

    // =========================================================================
    // 4. PHYSICAL - RANGED
    // =========================================================================
    "item_throw_net": {
        id: "item_throw_net",
        name: "Throw Net",
        description: "Entangle the target, preventing movement.",
        range: "ranged",
        tags: ["physical", "projectile", "utility", "item"],
        battleMessage: "{user} tosses a {ability} at {target}!",
        icon: { col: 2, row: 16 },
        animationId: "item_throw_net",
        targeting: { scope: "enemy", select: "single" },
        speedModifier: 1.25,
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "ranged", power: 0.1 }],
        statusEffects: [{ id: "bound", chance: 1.0, duration: 2 }]
    },
    // The Abductor's (castle grounds) way of taking someone: a sack over the head, hauled tight.
    "sack_snatch": {
        id: "sack_snatch",
        name: "Snatch",
        description: "Throw a sack over the target's head and haul on it. Deals blunt damage, with a strong chance to bind them so they lose their next turn, and may leave them weakened as they struggle.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "utility"],
        battleMessage: "{user} throws a sack over {target}'s head!",
        icon: { col: 3, row: 16 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 14 },
        speedModifier: 1.1,
        accuracy: 0.85,
        animationId: "item_throw_net",
        effects: [{ type: "damage", damageType: "blunt", power: 0.9 }],
        statusEffects: [{ id: "bound", chance: 0.6, duration: 1 }, { id: "weakened", chance: 0.4, duration: 2 }]
    },
    "loose_arrow": {
        id: "loose_arrow",
        name: "Loose Arrow",
        description: "Fire an arrow at the target. A reliable ranged attack. The arrows in the ammo slot change the shot: harder, burning, poisoned, freezing... With none it is a weak shot.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "bow"],
        battleMessage: "{user} looses an arrow at {target}!",
        usesAmmo: true,   // the arrows in the ammo slot change it (items/ammo.js)
        icon: { col: 6, row: 2 }, 
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 8 },
        accuracy: 0.95,
        animationId: "loose_arrow",
        effects: [{ type: "damage", damageType: "pierce", power: 1.1 }]   // + the arrow's (items/ammo.js): 1.25 with hunting arrows, a sword's Slash
    },

    "quick_draw": {
        id: "quick_draw",
        name: "Quick Draw",
        description: "A rapid snapshot that often strikes before the enemy can react.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "bow", "fast"],
        battleMessage: "{user} quickly shoots {target}!",
        usesAmmo: true,   // an arrow from the ammo slot (items/ammo.js)
        icon: { col: 9, row: 2 },
        speedModifier: 1.5,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 5 },
        accuracy: 0.90,
        animationId: "quick_draw",
        effects: [{ type: "damage", damageType: "pierce", power: 0.85 }]   // + the arrow's: 1.0 with hunting arrows (it is fast and cheap)
    },

    "triple_shot": {
        id: "triple_shot",
        name: "Triple Shot",
        description: "Nock and loose three arrows at once, each at a different enemy.",
        range: "ranged",
        tags: ["physical", "projectile", "weapon", "pierce", "bow", "multihit"],
        battleMessage: "{user} unleashes {ability} on {target}!",
        usesAmmo: true,   // an arrow from the ammo slot for each target (items/ammo.js)
        icon: { col: 8, row: 2 },
        speedModifier: 0.9, 
        targeting: { scope: "enemy", select: "multiple", count: 3 },
        cost: { stamina: 20 },
        accuracy: 0.85,
        animationId: "loose_arrow",
        effects: [{ type: "damage", damageType: "pierce", power: 0.8 }]   // + the arrow's, at each of three: 0.95 apiece with hunting arrows
    },

    // =========================================================================
    // 5. MAGICAL - ARCANE
    // =========================================================================
    // ---- the Insights' newer spells (itemDefinitions: insight_of_wind / water / ice / lightning, unlocked as each is raised) ----
    // Icons: cells of abilities.png that are blank and no other ability names, left for their art (ice row 4, lightning row 5, water row 8; wind's
    // own row 14).
    // WIND: the Insight of Wind's own spells (it gave only a plain Strike before)
    "gust": {
        id: "gust",
        name: "Gust",
        description: "Hurl a hard blast of wind at one enemy. Has a chance to knock it off its feet.",
        range: "ranged",
        tags: ["magical", "projectile", "wind"],
        battleMessage: "{user} hurls a {ability} at {target}!",
        icon: { col: 0, row: 14 },
        animationId: "gust",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 12 },
        accuracy: 0.95,
        speedModifier: 1.05,
        effects: [{ type: "damage", damageType: "wind", power: 1.25 }],
        statusEffects: [{ id: "knocked_down", chance: 0.15, duration: 1 }]
    },
    "downwind": {
        id: "downwind",
        name: "Downwind",
        description: "Call up a wind at the party's backs: everyone on the field becomes harder to hit for 3 turns.",
        range: "self",
        tags: ["magical", "support", "buff", "wind"],
        battleMessage: "{user} calls up a {ability} behind the party!",
        icon: { col: 1, row: 14 },
        animationId: "downwind",
        targeting: { scope: "all_allies", select: "auto" },
        cost: { insight: 18 },
        accuracy: 1.0,
        effects: [],
        statusEffects: [{ id: "evasive", chance: 1.0, duration: 3 }]   // a group buff lasts 3 turns
    },
    "tempest": {
        id: "tempest",
        name: "Tempest",
        description: "Loose a howling storm on every enemy. Has a chance to slow each of them.",
        range: "ranged",
        tags: ["magical", "aoe", "wind"],
        battleMessage: "{user} looses a {ability}!",
        icon: { col: 2, row: 14 },
        animationId: "tempest",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 26 },
        accuracy: 0.9,
        speedModifier: 0.9,
        effects: [{ type: "damage", damageType: "wind", power: 1.0 }],
        statusEffects: [{ id: "slowed", chance: 0.4, duration: 2 }]
    },
    // WATER
    "tidal_wave": {
        id: "tidal_wave",
        name: "Tidal Wave",
        description: "Bring a great wave down on every enemy. Has a good chance to leave each of them soaked.",
        range: "ranged",
        tags: ["magical", "aoe", "water"],
        battleMessage: "{user} brings down a {ability}!",
        icon: { col: 3, row: 8 },
        animationId: "tidal_wave",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 26 },
        accuracy: 0.95,
        speedModifier: 0.9,
        effects: [{ type: "damage", damageType: "water", power: 1.0 }],
        statusEffects: [{ id: "wet", chance: 0.6, duration: 3 }]
    },
    "mending_tide": {
        id: "mending_tide",
        name: "Mending Tide",
        description: "Wash an ally in cool water: it heals a fifth of their health and puts out any burning.",
        range: "ranged",
        tags: ["magical", "support", "healing", "water"],
        battleMessage: "{user} washes {target} in a {ability}!",
        icon: { col: 9, row: 8 },
        animationId: "mending_tide",
        targeting: { scope: "ally", select: "single" },
        cost: { insight: 14 },
        accuracy: 1.0,
        effects: [
            { type: "dispel", tags: ["burn"] },
            { type: "recover", resource: "hp", calculation: "percent", power: 0.2 }
        ]
    },
    "maelstrom": {
        id: "maelstrom",
        name: "Maelstrom",
        description: "Drag one enemy down into a churning whirlpool. Crushing damage, half as much again if it is already soaked, and it leaves it slowed.",
        range: "ranged",
        tags: ["magical", "water", "heavy"],
        battleMessage: "{user} drags {target} into a {ability}!",
        icon: { col: 10, row: 8 },
        animationId: "maelstrom",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 28 },
        accuracy: 0.95,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "water", power: 1.75, condition: { target_has_status: "wet", multiplier: 1.5 } }],
        statusEffects: [{ id: "slowed", chance: 1.0, duration: 2 }]
    },
    // ICE
    "glacial_spike": {
        id: "glacial_spike",
        name: "Glacial Spike",
        description: "Drive a great spike of ice into one enemy. Slow to form and heavy, with a good chance to freeze.",
        range: "ranged",
        tags: ["magical", "projectile", "ice", "heavy"],
        battleMessage: "{user} drives a {ability} into {target}!",
        icon: { col: 4, row: 4 },
        animationId: "glacial_spike",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 20 },
        accuracy: 0.9,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "ice", power: 1.8 }],
        statusEffects: [{ id: "frozen", chance: 0.35, duration: 2 }]
    },
    "frost_ward": {
        id: "frost_ward",
        name: "Frost Ward",
        description: "Sheathe an ally in a skin of ice for 3 turns: they take 20% less slash, blunt and pierce damage, more if cast again.",
        range: "ranged",
        tags: ["magical", "support", "buff", "ice"],
        battleMessage: "{user} sheathes {target} in a {ability}!",
        icon: { col: 5, row: 4 },
        animationId: "frost_ward",
        targeting: { scope: "ally", select: "single" },
        cost: { insight: 14 },
        accuracy: 1.0,
        effects: [],
        statusEffects: [{ id: "fortified", chance: 1.0, duration: 3 }]
    },
    "blizzard": {
        id: "blizzard",
        name: "Blizzard",
        description: "Bury every enemy in a howling blizzard. It slows them all, with a chance to freeze each.",
        range: "ranged",
        tags: ["magical", "aoe", "ice"],
        battleMessage: "{user} unleashes a {ability}!",
        icon: { col: 6, row: 4 },
        animationId: "blizzard",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 32 },
        accuracy: 0.9,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "ice", power: 1.3 }],
        statusEffects: [{ id: "slowed", chance: 1.0, duration: 2 }, { id: "frozen", chance: 0.2, duration: 2 }]
    },
    // LIGHTNING
    "chain_lightning": {
        id: "chain_lightning",
        name: "Chain Lightning",
        description: "Lightning that leaps from enemy to enemy: strikes up to three different targets, with a chance to paralyze each.",
        range: "ranged",
        tags: ["magical", "lightning", "multihit"],
        battleMessage: "{user} looses {ability}!",
        icon: { col: 3, row: 5 },
        animationId: "chain_lightning",
        targeting: { scope: "enemy", select: "multiple", count: 3 },
        cost: { insight: 22 },
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "lightning", power: 1.0 }],
        statusEffects: [{ id: "paralyzed", chance: 0.15, duration: 2 }]
    },
    "lightning_strike": {
        id: "lightning_strike",
        name: "Lightning Strike",
        description: "Call a bolt down out of the sky onto one enemy. Slow and devastating, with a good chance to paralyze.",
        range: "ranged",
        tags: ["magical", "lightning", "heavy"],
        battleMessage: "{user} calls down a {ability} on {target}!",
        icon: { col: 4, row: 5 },
        animationId: "lightning_strike",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 24 },
        accuracy: 0.9,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "lightning", power: 1.8 }],
        statusEffects: [{ id: "paralyzed", chance: 0.35, duration: 2 }]
    },
    "thunderstorm": {
        id: "thunderstorm",
        name: "Thunderstorm",
        description: "Call a storm down over the enemy: four to six bolts fall among them at random, each with a chance to paralyze.",
        range: "ranged",
        tags: ["magical", "lightning", "multihit"],
        battleMessage: "{user} calls down a {ability}!",
        icon: { col: 6, row: 5 },
        animationId: "thunderstorm",
        targeting: { scope: "random_enemy", select: "random", allowRepeats: true },
        multihit: { min: 4, max: 6, distinctChecks: true },
        cost: { insight: 32 },
        accuracy: 0.85,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "lightning", power: 0.85 }],
        statusEffects: [{ id: "paralyzed", chance: 0.15, duration: 2 }]
    },
    "arcane_dart": {
        id: "arcane_dart",
        name: "Arcane Dart",
        description: "Condense raw insight into a projectile. A reliable source of magical damage.",
        range: "ranged",
        tags: ["magical", "projectile", "arcane"],
        battleMessage: "{user} fires an {ability} toward {target}!",
        icon: { col: 0, row: 9 },
        animationId: "arcane_dart",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 8 },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "damage", damageType: "arcane", power: 1.25 }]
    },
    "magic_missile": {
        id: "magic_missile",
        name: "Magic Missile",
        description: "Fire three bolts. Can hit the same target multiple times.",
        range: "ranged",
        tags: ["magical", "projectile", "arcane", "multihit"],
        battleMessage: "{user} unleashes a {ability} barrage!",
        icon: { col: 1, row: 9 },
        animationId: "arcane_dart",
        targeting: { scope: "enemy", select: "multiple", count: 3, allowRepeats: true },
        cost: { insight: 12 },
        accuracy: 1.0,
        effects: [{ type: "damage", damageType: "arcane", power: 0.9 }]
    },
    // The heaviest arcane attack: a slow, roaring beam that hits enormously hard, but the user must recharge on their next turn (the 'recharging' status skips it).
    "arcane_blast": {
        id: "arcane_blast",
        name: "Arcane Blast",
        description: "Pour raw insight into a roaring beam of arcane force. Slow to gather and devastating, but the user must recharge next turn.",
        range: "ranged",
        tags: ["magical", "projectile", "arcane", "heavy"],
        battleMessage: "{user} unleashes an {ability} at {target}!",
        icon: { col: 4, row: 9 },
        animationId: "arcane_blast",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 16 },
        speedModifier: 0.85,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "arcane", power: 1.8 }],
        selfStatusEffects: [{ id: "recharging", chance: 1.0, duration: 1 }]
    },
    "mind_siphon": {
        id: "mind_siphon",
        name: "Mind Siphon",
        description: "Tear the insight out of one enemy's mind, and keep half of what you take.",
        range: "ranged",
        tags: ["magical", "arcane", "leech"],
        battleMessage: "{user} reaches into {target}'s mind with {ability}!",
        icon: { col: 6, row: 9 },
        animationId: "mind_siphon",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 10 },
        accuracy: 1.0,
        effects: [{ type: "damage", damageType: "arcane", resource: "insight", power: 3, drain: 0.5 }]
    },
    "arcane_nova": {
        id: "arcane_nova",
        name: "Arcane Nova",
        description: "Let all your insight go at once in a ring of arcane force that strikes every enemy. Devastating, but you must recharge next turn.",
        range: "ranged",
        tags: ["magical", "aoe", "arcane", "heavy"],
        battleMessage: "{user} unleashes an {ability}!",
        icon: { col: 7, row: 9 },
        animationId: "arcane_nova",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 30 },
        speedModifier: 0.85,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "arcane", power: 1.7 }],
        selfStatusEffects: [{ id: "recharging", chance: 1, duration: 1 }]
    },

    // =========================================================================
    // 6. MAGICAL - FIRE
    // =========================================================================
    "fireball": {
        id: "fireball",
        name: "Fireball",
        description: "Hurl a glob of volatile flame. Deals high damage with a chance to burn.",
        range: "ranged",
        tags: ["magical", "projectile", "fire"],
        battleMessage: "{user} hurls a blazing {ability} at {target}!",
        icon: { col: 0, row: 3 },
        animationId: "fireball",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 15 },
        speedModifier: 0.9,
        accuracy: 0.9,
        effects: [{ type: "damage", damageType: "fire", power: 1.25 }],
        statusEffects: [{ id: "burn", chance: 0.3, duration: 3 }]
    },
    "meteor_shower": {
        id: "meteor_shower",
        name: "Meteor Shower",
        description: "Calls down fiery meteors from the sky, striking random enemies 3 to 5 times.",
        range: "ranged",
        tags: ["magical", "aoe", "fire", "multihit"],
        battleMessage: "{user} calls down a devastating {ability}!",
        icon: { col: 3, row: 3 },
        speedModifier: 0.85,
        targeting: { scope: "random_enemy", select: "random", allowRepeats: true },
        cost: { insight: 30 },
        accuracy: 0.85,
        animationId: "meteor_shower",
        multihit: { min: 3, max: 5, distinctChecks: true },
        effects: [{ type: "damage", damageType: "fire", power: 1.0 }],
        statusEffects: [{ id: "burn", chance: 0.25, duration: 3 }]
    },
    "inferno": {
        id: "inferno",
        name: "Inferno",
        description: "Unleashes a devastating firestorm on all active targets. The intense heat damages the caster as well.",
        range: "ranged",
        tags: ["magical", "aoe", "fire", "heavy"],
        battleMessage: "{user} unleashes a blazing {ability}!",
        icon: { col: 2, row: 3 },
        animationId: "inferno",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 30 },
        speedModifier: 0.8,
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "fire", power: 1.6, recoil: 0.30 }]   // was 2.5
    },
    "flamethrower": {
        id: "flamethrower",
        name: "Flamethrower",
        description: "Spews a continuous stream of fire at two enemies.",
        range: "ranged",
        tags: ["magical", "aoe", "fire"],
        battleMessage: "{user} unleashes a {ability}!",
        icon: { col: 5, row: 3 },
        animationId: "flamethrower",
        targeting: { scope: "enemy", select: "multiple", count: 2 },
        cost: { insight: 20 },
        speedModifier: 0.95,
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "fire", power: 1.0 }],
        statusEffects: [{ id: "burn", chance: 0.35, duration: 3 }]
    },
    "immolate": {
        id: "immolate",
        name: "Immolate",
        description: "Wrap one enemy in a roaring column of fire. Heavy damage, and it is sure to burn.",
        range: "ranged",
        tags: ["magical", "fire", "heavy"],
        battleMessage: "{user} sets {target} ablaze with {ability}!",
        icon: { col: 7, row: 3 },
        animationId: "immolate",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 22 },
        speedModifier: 0.9,
        accuracy: 0.9,
        effects: [{ type: "damage", damageType: "fire", power: 1.8 }],
        statusEffects: [{ id: "burn", chance: 1.0, duration: 3 }]
    },

    // =========================================================================
    // 7. MAGICAL - WATER
    // =========================================================================
    "water_blast": {
        id: "water_blast",
        name: "Water Blast",
        description: "Unleash a high-pressure torrent of water. Has a 50% chance to leave the target soaked.",
        range: "ranged",
        tags: ["magical", "projectile", "water"],
        battleMessage: "{user} unleashes a {ability} at {target}!",
        icon: { col: 0, row: 8 },
        animationId: "water_blast",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 12 },
        speedModifier: 0.95,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "water", power: 1.25 }],
        statusEffects: [{ id: "wet", chance: 0.50, duration: 3 }]
    },
    "waterfall": {
        id: "waterfall",
        name: "Waterfall",
        description: "A crashing wave of water that splashes across two targets.",
        range: "ranged",
        tags: ["magical", "aoe", "water"],
        battleMessage: "{user} summons a crashing {ability}!",
        icon: { col: 1, row: 8 },
        animationId: "waterfall",
        targeting: { scope: "enemy", select: "multiple", count: 2 },
        cost: { insight: 18 },
        speedModifier: 1.0,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "water", power: 1.0 }]
    },

    // =========================================================================
    // 8. MAGICAL - ICE
    // =========================================================================
    "ice_shard": {
        id: "ice_shard",
        name: "Ice Shard",
        description: "Hurls a jagged shard of ice. Deals damage and has a chance to freeze the target.",
        range: "ranged",
        tags: ["magical", "projectile", "ice"],
        battleMessage: "{user} launches a freezing {ability} at {target}!",
        icon: { col: 0, row: 4 },
        animationId: "ice_shard",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 12 },
        speedModifier: 0.95,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "ice", power: 1.25 }],
        statusEffects: [{ id: "frozen", chance: 0.25, duration: 2 }]
    },
    "frigid_gale": {
        id: "frigid_gale",
        name: "Frigid Gale",
        description: "A blast of freezing wind that strikes up to two enemies and slows them.",
        range: "ranged",
        tags: ["magical", "aoe", "ice", "wind"],
        battleMessage: "{user} conjures a {ability}!",
        icon: { col: 1, row: 4 },
        animationId: "frigid_gale",
        targeting: { scope: "enemy", select: "multiple", count: 2 },
        cost: { insight: 16 },
        speedModifier: 1.0,
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "ice", power: 1.0 }],
        statusEffects: [{ id: "slowed", chance: 1.0, duration: 3 }, { id: "frozen", chance: 0.15, duration: 2 }]
    },

    // =========================================================================
    // 9. MAGICAL - LIGHTNING
    // =========================================================================
    "shock": {
        id: "shock",
        name: "Shock",
        description: "Shoot a a chain of electricity from one's hand. Has a chance to paralyze the target.",
        range: "ranged",
        tags: ["magical", "projectile", "lightning"],
        battleMessage: "{user} shocks {target}!",
        icon: { col: 0, row: 5 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 18 },
        accuracy: 0.95,
        animationId: "shock",
        effects: [{ type: "damage", damageType: "lightning", power: 1.25 }],
        statusEffects: [{ id: "paralyzed", chance: 0.10, duration: 2 }]
    },
    "overload": {
        id: "overload",
        name: "Overload",
        description: "Releases pent-up electricity, violently shocking all enemies.",
        range: "ranged",
        tags: ["magical", "aoe", "lightning"],
        battleMessage: "{user} lets loose a massive {ability}!",
        icon: { col: 1, row: 5 },
        animationId: "overload",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 25 },
        speedModifier: 0.90,
        accuracy: 0.95,
        effects: [{ type: "damage", damageType: "lightning", power: 1.0 }],
        statusEffects: [{ id: "paralyzed", chance: 0.20, duration: 2 }]
    },

    // =========================================================================
    // 10. MAGICAL - EARTH
    // =========================================================================
    "earthquake": {
        id: "earthquake",
        name: "Earthquake",
        description: "Shake the ground to damage the entire enemy party.",
        range: "ranged",
        tags: ["magical", "aoe", "earth", "ground"],
        battleMessage: "{user} slams the ground, triggering an {ability}!",
        icon: { col: 0, row: 6 },
        animationId: "earthquake",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { stamina: 30 },
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "earth", power: 1.15 }]   // (was 1.0: a little more for its cost)
    },
    "acid_pool": {
        id: "acid_pool",
        name: "Acid Pool",
        description: "Create a pool of acid that damages all enemies in the area. High chance to poison.",
        range: "ranged",
        tags: ["magical", "aoe", "earth", "poison"],
        battleMessage: "{user} conjures an {ability} beneath the enemies!",
        icon: { col: 1, row: 6 },
        animationId: "acid_pool",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { stamina: 20, insight: 20 },
        accuracy: 0.90,
        effects: [{ type: "damage", damageType: "earth", power: 0.9 }],
        statusEffects: [{ id: "poison", chance: 0.5 }]
    },
    "vine_lash": {
        id: "vine_lash",
        name: "Vine Lash",
        description: "Whip the target with thorny vines. Can restrict movement.",
        range: "melee",
        tags: ["magical", "contact", "earth", "plant"],
        battleMessage: "{user} strikes {target} with a {ability}!",
        icon: { col: 3, row: 6 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 8, stamina: 5 },
        accuracy: 0.95,
        animationId: "vine_lash",
        effects: [{ type: "damage", damageType: "earth", power: 1.25 }],
        statusEffects: [{ id: "bound", chance: 0.15, duration: 2 }]
    },
    // The Dry Kraken's tentacles (entityDefinitions.js DRY_KRAKEN_TENTACLE): a sand-crusted arm coils round the target and crushes, and as often as
    // not holds them fast (bound: they lose their next turn and cannot dodge; a flier is dragged down).
    "wrap": {
        id: "wrap",
        name: "Wrap",
        description: "Coil round the target and crush. Deals blunt damage, with a good chance to trap them, so they lose their next turn.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "beast"],
        battleMessage: "{user} wraps round {target} and crushes!",
        icon: { col: 10, row: 16 },
        speedModifier: 1.0,
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 12 },
        accuracy: 0.9,
        animationId: "vine_lash",
        effects: [{ type: "damage", damageType: "blunt", power: 1.2 }],
        statusEffects: [{ id: "bound", chance: 0.45, duration: 1 }]
    },
    // The Infernus Sentinels' (boss) blow: a stone fist that crushes (blunt) and grinds (earth) into the target's magic, sapping their insight into its own.
    "sapping_slam": {
        id: "sapping_slam",
        name: "Sapping Slam",
        description: "A crushing blow of living stone. Deals blunt damage, then grinds earth into the target's magic, draining their insight; half of what it drains becomes its own stamina.",
        range: "melee",
        tags: ["physical", "contact", "blunt", "earth", "heavy", "leech"],
        battleMessage: "{user} brings down a {ability} on {target}!",
        icon: { col: 7, row: 16 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 18 },
        speedModifier: 0.9,
        accuracy: 0.9,
        animationId: "sapping_slam",
        effects: [
            { type: "damage", damageType: "blunt", power: 1.3 },
            { type: "damage", damageType: "earth", resource: "insight", power: 1.6, drain: 0.5, drainResource: "stamina" }
        ]
    },
    "boulder_throw": {
        id: "boulder_throw",
        name: "Boulder Throw",
        description: "Hurls a massive rock at the target. Medium accuracy, but has a high chance to knock the target over.",
        range: "ranged",
        tags: ["physical", "projectile", "earth", "heavy"],
        battleMessage: "{user} hurls a {ability} at {target}!",
        icon: { col: 4, row: 6 },
        animationId: "boulder_throw",
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 18 },
        speedModifier: 0.85,
        accuracy: 0.70,
        effects: [{ type: "damage", damageType: "blunt", power: 1.00 }, { type: "damage", damageType: "earth", power: 0.5 }],
        statusEffects: [{ id: "knocked_down", chance: 0.40 }]
    },

    // =========================================================================
    // 11. MAGICAL - LIGHT
    // =========================================================================
    /* Storm Front: the heaviest wind spell (the Insight of Wind, rank 4). Like Arcane Blast, a slow, devastating blow, but surer (it hardly misses)
       and its cost comes first: the turn it is chosen it only gathers (`behavior: 'charge_attack'`, turnManager), and while it gathers the user is
       wrapped in the Eye of the Storm (half damage from fire, ice, lightning, earth, water and wind); the next turn it breaks on the same target. */
    "storm_front": {
        id: "storm_front",
        name: "Storm Front",
        description: "Gather a storm on the first turn, safe in its eye (half damage from fire, ice, lightning, earth, water and wind); on the next, it breaks on the target: a devastating blast of wind that rarely misses.",
        range: "ranged",
        tags: ["magical", "projectile", "wind", "heavy"],
        battleMessage: "The Storm Front breaks on {target}!",
        icon: { col: 3, row: 14 },
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 16 },
        speedModifier: 0.85,
        accuracy: 1.0,   // surer than Arcane Blast (95%)
        behavior: "charge_attack",
        chargeStatus: "eye_of_the_storm",
        chargeMessage: "{user} gathers a Storm Front!",
        chargeAnimationId: "downwind",
        animationId: "storm_front",
        effects: [{ type: "damage", damageType: "wind", power: 1.8 }]
    },
    "hurricane": {
        id: "hurricane",
        name: "Hurricane",
        description: "Raise a hurricane over the whole enemy line. Heavy wind damage to every enemy, with a good chance to knock each off its feet.",
        range: "ranged",
        tags: ["magical", "aoe", "wind"],
        battleMessage: "{user} raises a {ability}!",
        icon: { col: 4, row: 14 },
        animationId: "hurricane",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 32 },
        accuracy: 0.9,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "wind", power: 1.5 }],
        statusEffects: [{ id: "knocked_down", chance: 0.3, duration: 1 }]
    },
    "spite": {
        id: "spite",
        name: "Spite",
        description: "A malicious light attack that deals devastating extra damage to undead targets.",
        range: "ranged",
        tags: ["magical", "projectile", "light"],
        battleMessage: "{user} strikes {target} with {ability}!",
        icon: { col: 1, row: 10 },
        animationId: "spite",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 10 },
        speedModifier: 1.1,
        accuracy: 1.0,
        effects: [{ type: "damage", damageType: "light", power: 1.0, condition: { target_has_tag: "undead", multiplier: 2.5 } }]
    },
    "radiance": {
        id: "radiance",
        name: "Radiance",
        description: "Blaze with holy light that sears every enemy, and the undead far worse.",
        range: "ranged",
        tags: ["magical", "aoe", "light"],
        battleMessage: "{user} blazes with {ability}!",
        icon: { col: 4, row: 10 },
        animationId: "radiance",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 28 },
        speedModifier: 0.95,
        accuracy: 1.0,
        effects: [{ type: "damage", damageType: "light", power: 1.0, condition: { target_has_tag: "undead", multiplier: 2.5 } }]
    },

    // =========================================================================
    // 12. MAGICAL - DARK
    // =========================================================================
    "gravity": {
        id: "gravity",
        name: "Gravity",
        description: "Crushes the target, halving their current HP.",
        range: "ranged",
        tags: ["magical", "dark", "gravity"],
        battleMessage: "{user} attempts to crush {target} with intense {ability}!",
        icon: { col: 4, row: 16 },
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 25 },
        accuracy: 0.90,
        animationId: "gravity",
        effects: [{ type: "damage", damageType: "dark", calculation: "percent_current", power: 0.5 }]
    },
    "soul_harvest": {
        id: "soul_harvest",
        name: "Soul Harvest",
        description: "Reap at the souls of every enemy at once, and take a share of the life torn from each.",
        range: "ranged",
        tags: ["magical", "aoe", "dark", "leech"],
        battleMessage: "{user} reaps a {ability}!",
        icon: { col: 5, row: 11 },
        animationId: "soul_harvest",
        targeting: { scope: "all_enemies", select: "auto" },
        cost: { insight: 32 },
        accuracy: 0.95,
        speedModifier: 0.85,
        effects: [{ type: "damage", damageType: "dark", power: 1.1, drain: 0.35 }]
    },
    "spirit_reap": {
        id: "spirit_reap",
        name: "Spirit Reap",
        description: "A spectral reaping that tears at the target's spirit. Deals heavy dark damage (three times a normal blow) to stamina, steals half of the stamina it takes to replenish your own, and wounds a little (a third of a normal blow to health).",
        range: "ranged",
        tags: ["magical", "dark", "leech"],
        battleMessage: "{user} reaps {target}'s spirit!",
        icon: { col: 3, row: 11 },
        animationId: "spirit_reap",
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 20 },
        effects: [
            { type: "damage", damageType: "dark", resource: "stamina", power: 3.0, drain: 0.5 },
            { type: "damage", damageType: "dark", power: 0.3 }   // and a little to health
        ]
    },
    "drain_life": {
        id: "drain_life",
        name: "Drain Life",
        description: "Absorb health from the target.",
        range: "ranged",
        tags: ["magical", "dark", "leech"],
        battleMessage: "{user} attempts to {ability} from {target}!",
        icon: { col: 5, row: 16 },
        targeting: { scope: "enemy", select: "single" },
        cost: { insight: 15 },
        accuracy: 1.0,
        animationId: "drain_life",
        effects: [{ type: "damage", damageType: "dark", power: 1.0, drain: 0.5 }]
    },

    // =========================================================================
    // 13. RESTORATION & HEALING
    // =========================================================================
    "healing_rain": {
        id: "healing_rain",
        name: "Healing Rain",
        description: "Restore health to all allies, including those in reserve.",
        range: "self",
        tags: ["magical", "support", "healing", "water", "aoe"],
        battleMessage: "{user} calls down a {ability} to restore the party!",
        icon: { col: 2, row: 5 },
        targeting: { scope: "full_ally_party", select: "auto" },
        cost: { insight: 25 },
        accuracy: 1.0,
        animationId: "healing_rain",
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.3 }]
    },
    // Bless: a holy light that settles on the target and mends them a little every turn (Blessed: 6 percent of max HP at the end of each turn, for 5 turns).
    "bless": {
        id: "bless",
        name: "Bless",
        description: "Bathe an ally in holy light. They recover a share of their health at the end of each turn, for 5 turns.",
        range: "ranged",
        tags: ["magical", "support", "healing", "light"],
        battleMessage: "{user} calls down a {ability} upon {target}!",
        icon: { col: 0, row: 10 },
        targeting: { scope: "ally", select: "single" },
        cost: { insight: 14 },
        accuracy: 1.0,
        animationId: "bless",
        effects: [],
        statusEffects: [{ id: "blessed", chance: 1.0, duration: 5 }]
    },
    // Cleanse: the caster throws off every harmful effect at once.
    "cleanse": {
        id: "cleanse",
        name: "Cleanse",
        description: "Throw off every harmful effect: poison, bleeding, burns, chills, bonds and curses alike.",
        range: "self",
        tags: ["magical", "support", "light"],
        battleMessage: "{user} uses {ability}!",
        icon: { col: 11, row: 16 },
        targeting: { scope: "self", select: "auto" },
        cost: { insight: 12 },
        accuracy: 1.0,
        animationId: "holy_purify",
        effects: [{ type: "dispel", tags: ["poison", "bleed", "burn", "frozen", "wet", "slowed", "knocked_down", "bound", "paralyzed", "dimmed", "weakened", "suppressed", "vulnerable", "exposed", "living_bomb"] }]
    },
    "purify": {
        id: "purify",
        name: "Purify",
        description: "Cleanse a negative status effect from a target.",
        range: "ranged",
        tags: ["magical", "support", "healing", "light"],
        battleMessage: "{user} casts {ability} on {target}!",
        icon: { col: 12, row: 16 },
        targeting: { scope: "ally", select: "single" },
        cost: { insight: 10 },
        accuracy: 1.0,
        animationId: "holy_purify",
        effects: [
            { type: "dispel", tags: ["poison", "bleed", "burn", "frozen", "bound", "paralyzed", "knocked_down", "wet"] },
            { type: "recover", resource: "hp", calculation: "percent", power: 0.1 }
        ]
    },
    "item_bandage": {
        id: "item_bandage",
        name: "Bandage",
        description: "Bind a wound, stop it bleeding and restore a little health.",
        range: "ranged",
        tags: ["support", "healing", "item"],
        battleMessage: "{user} binds the wound of {target} with a bandage.",
        icon: { col: 13, row: 16 },
        animationId: "purify",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.05 }, { type: "dispel", tags: ["bleed"] }]   // heals half of what a healing herb does (minor_heal 0.1)
    },
    "item_antidote": {
        id: "item_antidote",
        name: "Antidote",
        description: "Drink an antidote to cure poison and restore a little health.",
        range: "ranged",
        tags: ["support", "healing", "item"],
        battleMessage: "{user} gives {target} an antidote.",
        icon: { col: 14, row: 16 },
        animationId: "purify",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.05 }, { type: "dispel", tags: ["poison"] }]
    },
    "item_aloe": {
        id: "item_aloe",
        name: "Aloe",
        description: "Spread cooling aloe gel over a burn and restore a little health.",
        range: "ranged",
        tags: ["support", "healing", "item"],
        battleMessage: "{user} soothes the burns of {target} with aloe.",
        icon: { col: 15, row: 16 },
        animationId: "purify",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.05 }, { type: "dispel", tags: ["burn"] }]
    },
    "rest": {
        id: "rest",
        name: "Rest",
        description: "Catch your breath and steady your mind. Recovers stamina and insight.",
        range: "self",
        tags: ["physical", "support", "healing"],
        battleMessage: "{user} takes a moment to {ability} and recover.",
        icon: { col: 3, row: 12 },
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        animationId: "rest",
        effects: [
            { type: "recover", resource: "stamina", calculation: "percent", power: 0.25 },
            { type: "recover", resource: "insight", calculation: "percent", power: 0.25 }
        ]
    },
    "brew_of_madness": {
        id: "brew_of_madness",
        name: "Madness Brew",
        icon: { col: 13, row: 15 },   // tools/art/missingAbilityIcons.py
        range: "self",
        tags: ["utility", "item", "buff"],
        battleMessage: "{user} chugs a {ability}!",
        targeting: { scope: "self" },
        animationId: "brew_of_madness",
        // Kurtus's brew: oblivion for a price. Health drops to 1. In a fight the drinker is Enraged (physical attack +50% for 3 turns);
        // drunk outside one, they wake having forgotten who they had become: their most recent trait, good or bad, is gone.
        effects: [
            { type: "set", resource: "hp", value: 1 },
            {
                type: "forget_trait",                // AbilitySystem._world_forget_trait (outside a fight only)
                message: "The world tilts. When it rights itself, {target} is no longer {trait}.",
                nothingToForget: "{target} sleeps it off, and forgets nothing worth forgetting."
            }
        ],
        statusEffects: [{ id: "enraged", chance: 1.0, duration: 10, battleOnly: true }]
    },
    "minor_heal": {
        id: "minor_heal",
        name: "Minor Heal",
        description: "Restores a tenth of the user's health.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 5, row: 8 },
        animationId: "minor_heal",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.1 }]
    },
    "minor_recover": {
        id: "minor_recover",
        name: "Minor Recover",
        description: "Restores a tenth of the user's stamina.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 6, row: 8 },
        animationId: "minor_recover",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "stamina", calculation: "percent", power: 0.1 }]
    },
    "minor_channel": {
        id: "minor_channel",
        name: "Minor Channel",
        description: "Restores a tenth of the user's insight.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 7, row: 8 },
        animationId: "minor_channel",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "insight", calculation: "percent", power: 0.1 }]
    },
    "moderate_heal": {
        id: "moderate_heal",
        name: "Moderate Heal",
        description: "Restores half of the user's health.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 0, row: 15 },
        animationId: "moderate_heal",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        // a Healing Tonic is worth five Healing Herbs (minor_heal is 30% of max HP each), so buying or brewing one pays off
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.5 }]
    },
    "moderate_recover": {
        id: "moderate_recover",
        name: "Moderate Recover",
        description: "Restores half of the user's stamina.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 1, row: 15 },
        animationId: "moderate_recover",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "stamina", calculation: "percent", power: 0.5 }]
    },
    "moderate_channel": {
        id: "moderate_channel",
        name: "Moderate Channel",
        description: "Restores half of the user's insight.",
        range: "ranged",
        tags: ["magical", "support", "healing"],
        battleMessage: "{user} uses a {ability}!",
        icon: { col: 2, row: 15 },
        animationId: "moderate_channel",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.0,
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "insight", calculation: "percent", power: 0.5 }]
    },

    // =========================================================================
    // 14. RESOURCE DRAIN & SUMMONS
    // =========================================================================
    "osmose": {
        id: "osmose",
        name: "Osmose",
        description: "Drain insight from the target.",
        range: "ranged",
        tags: ["magical", "leech", "arcane"],
        battleMessage: "{user} uses {ability} to drain insight from {target}!",
        icon: { col: 6, row: 16 },
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 5 },
        accuracy: 1.0,
        animationId: "osmose",
        effects: [{ type: "damage", resource: "insight", power: 0.5, drain: 1.0 }]
    },
    "raise_skeleton": {
        id: "raise_skeleton",
        name: "Raise Skeleton",
        description: "Raise a skeleton warrior at your side. It fights right after each of your turns and sometimes takes a blow meant for you, until it is destroyed. One summon at a time: casting again replaces it with a fresh one.",
        range: "self",
        tags: ["magical", "summon", "dark"],
        battleMessage: "{user} uses {ability} to summon an undead ally!",
        icon: { col: 8, row: 16 },
        targeting: { scope: "self", select: "auto" },
        cost: { insight: 30 },
        accuracy: 1.0,
        animationId: "raise_skeleton",
        effects: [{ type: "summon", familiar: true, entityId: "SKELETAL_WARRIOR", levelScale: 1.0, hpShare: 0.4 }]   // a familiar (battle/summons.js): no slot of its own
    },
    "bear_form": {
        id: "bear_form",
        name: "Bear Form",
        description: "Shift into a great bear for 10 turns: slash, blunt and pierce attacks 60% stronger, physical hits hurt a third less, a quarter of your health back, and you fight with claw, bite, pounce and rampage until you turn back.",
        range: "self",
        tags: ["magical", "summon", "shapeshift"],
        battleMessage: "{user} shifts into a fierce {ability}!",
        icon: { col: 9, row: 16 },
        targeting: { scope: "self", select: "auto" },
        cost: { insight: 20 },
        accuracy: 1.0,
        animationId: "bear_form",
        effects: [{ type: "transform", form: "bear", duration: 10 }]   // in its own slot (battle/summons.js FORMS)
    },

    // =========================================================================
    // 15. UTILITY, TACTICS & TRAPS
    // =========================================================================
    "recuperate": {
        id: "recuperate",
        name: "Recuperate",
        description: "Steady your breathing and let the body recover, regaining stamina equal to your stamina recovery at the end of each of your turns for 10 turns.",
        range: "self",
        tags: ["utility", "support", "buff"],
        battleMessage: "{user} recuperates.",
        icon: { col: 5, row: 1 },
        targeting: { scope: "self", select: "auto" },
        cost: { stamina: 5 },
        speedModifier: 1.0,
        accuracy: 1.0,
        animationId: "recuperate",
        effects: [],
        statusEffects: [{ id: "second_wind", chance: 1.0, duration: 10 }]
    },
    "draw_insight": {
        id: "draw_insight",
        name: "Draw Insight",
        description: "Quiet your thoughts and gather your focus, regaining insight equal to your insight recovery at the end of each of your turns for 10 turns.",
        range: "self",
        tags: ["utility", "support", "buff", "magical"],
        battleMessage: "{user} draws insight.",
        icon: { col: 5, row: 9 },
        targeting: { scope: "self", select: "auto" },
        cost: { stamina: 5 },
        speedModifier: 1.0,
        accuracy: 1.0,
        animationId: "draw_insight",
        effects: [],
        statusEffects: [{ id: "drawing_insight", chance: 1.0, duration: 10 }]
    },
    "bolster": {
        id: "bolster",
        name: "Bolster",
        description: "Hardens your defenses, raising resistance to physical attacks by 20% for 10 turns. Using it again raises it a level (35%, then 50%) and resets the turns.",
        range: "self",
        tags: ["physical", "support", "buff", "tactical"],
        battleMessage: "{user} bolsters their physical defenses!",
        icon: { col: 3, row: 1 },
        targeting: { scope: "self", select: "single" },
        cost: { stamina: 15 },
        speedModifier: 1.2,
        accuracy: 1.0,
        animationId: "bolster",
        effects: [],
        statusEffects: [{ id: "fortified", chance: 1.0, duration: 10 }]
    },
    "baton_pass": {
        id: "baton_pass",
        name: "Baton Pass",
        description: "Switch with an ally, passing your current buffs to them.",
        range: "self",
        tags: ["utility", "tactical"],
        battleMessage: "{user} uses {ability} to switch out and pass effects!",
        icon: { col: 0, row: 16 },
        targeting: { scope: "self", select: "auto" },
        cost: { insight: 15 },
        speedModifier: 1.0,
        accuracy: 1.0,
        animationId: "baton_pass",
        effects: [{ type: "switch_self", method: "menu", keepBuffs: true }]
    },
    "counter_stance": {
        id: "counter_stance",
        name: "Counter Stance",
        description: "Prepare to strike back against physical attacks.",
        range: "self",
        tags: ["physical", "tactical", "buff"],
        battleMessage: "{user} drops into a defensive {ability}!",
        icon: { col: 0, row: 7 },
        speedModifier: 2.0,
        targeting: { scope: "self", select: "auto" },
        cost: { stamina: 15 },
        accuracy: 1.0,
        animationId: "counter_stance",
        statusEffects: [{ id: "counter_ready", chance: 1.0, duration: 1 }]
    },
    "retreat": {
        id: "retreat",
        name: "Retreat",
        description: "The entire party attempts to escape the battle.",
        range: "self",
        tags: ["utility", "tactical", "escape"],
        battleMessage: "{user} signals the party to {ability}!",
        icon: { col: 2, row: 12 },
        targeting: { scope: "all_allies", select: "auto" },
        behavior: "flee_battle",
        animationId: "flee",
        accuracy: 1.0
    },
    "switch_combatant": {
        id: "switch_combatant",
        name: "Switch",
        description: "Swap with a reserve party member.",
        range: "self",
        tags: ["utility", "tactical"],
        battleMessage: "{user} decides to {ability} places!",
        icon: { col: 5, row: 7 },
        targeting: { scope: "ally", select: "menu" },
        behavior: "switch_party",
        animationId: "switch_combatant",
        accuracy: 1.0
    },
    // =========================================================================
    // 16. TRAIT TRIGGERS & PASSIVES
    // =========================================================================
    "take_flight": {
      id: "take_flight",
      name: "Take Flight",
      description: "Launches into the sky for 2 turns: melee attacks cannot reach it until it lands (arrows, spells and thrown weapons still can).",
      range: "self",
      tags: ["utility", "buff", "movement", "trait_trigger"],
      // Note: The trait's onBattleStart logic will likely override this message, 
      // but it's good practice to have a fallback here.
      battleMessage: "{user} launches into the air!", 
      icon: { col: 1, row: 13 },   // the artist's wings, as on the Flying status
      targeting: { scope: "self", select: "auto" },
      // a trait that casts it at the start of a fight (Airborne) pays nothing (battleQueue: ignoreCost); taking off again later costs stamina
      cost: { stamina: 15 },
      accuracy: 1.0,
      animationId: "take_flight",
      effects: [],
      // This applies the mechanical buff. You'll need a corresponding "flying" 
      // or "airborne" status in your StatusDefinitions to handle the actual 
      // stat changes (like evasion up or ground immunity).
      statusEffects: [{ id: "flying", chance: 1.0, duration: 2 }]   // 2 turns in the air, then it lands 
    },
    "item_bear_trap": {
        id: "item_bear_trap",
        name: "Bear Trap",
        description: "Set a trap that snaps shut on the next enemy to strike you in melee, hurting and binding it. Usable in battle or out of it: a trap set before a fight is still there when it starts.",
        range: "self",
        tags: ["physical", "tactical", "trap", "item"],
        battleMessage: "{user} hurriedly sets a {ability}!",
        icon: { col: 2, row: 8 },
        animationId: "item_bear_trap",
        targeting: { scope: "self", select: "auto" },
        speedModifier: 1.25,
        accuracy: 1.0,
        // no duration: "trap_set" lasts until it springs. skipIfActive: setting a second one does nothing and keeps the item.
        statusEffects: [{
            id: "trap_set", chance: 1.0, skipIfActive: true,
            applyMessage: "The trap will snap shut on the next enemy to strike {user} in melee.",
            activeMessage: "A trap is already set."
        }]
    },
    "item_smoke_bomb": {
        id: "item_smoke_bomb",
        name: "Smoke Bomb",
        description: "Throw down a smoke bomb. In a fight the smoke hides one ally, raising their evasion for 3 turns. On the overworld it hides the whole party for 4 hours: no random battles.",
        context: "both",                              // in a fight, or on the overworld (the world_buff below only runs there; the evasion only in a fight)
        range: "self",
        tags: ["utility", "tactical", "item"],
        battleMessage: "{user} drops a {ability} at their feet!",
        icon: { col: 4, row: 8 },
        animationId: "item_smoke_bomb",
        targeting: { scope: "ally", select: "single" },
        speedModifier: 1.25,
        accuracy: 1.0,
        // was "evasion_up", which is not a status in statusEffectDefinitions.js (the bomb did nothing); "evasive" is the +20% (per stack) evasion status.
        // skipIfActive: an ally who is already hidden is not stacked or refreshed, and the bomb is kept.
        statusEffects: [{
            id: "evasive", chance: 1.0, duration: 3, skipIfActive: true, battleOnly: true,   // battleOnly: not applied when thrown on the overworld (it would linger into the next fight)
            applyMessage: "{target} is hidden in the smoke!",
            activeMessage: "{target} is already hidden by smoke."
        }],
        // On the overworld: a world buff with no light. While it runs, the 'no_ambush' grant keeps random battles from starting (OverworldController.checkTileEvents asks
        // AbilitySystem.hasWorldGrant). Story encounters are not random battles and still happen. A second bomb does nothing (and is kept) while more than half is left.
        effects: [{
            type: "world_buff", id: "smoke_cover", name: "Smoke Cover", hours: 4,   // in-game hours (2 game minutes per real second, so 4 h = 2 real minutes)
            refreshBelow: 0.5, stillActive: "The smoke still hides you.",
            grants: ["no_ambush"],
            message: "You set off a smoke bomb and let the smoke drift over the party. Nothing will pick you out for the next {hours} hours."
        }]
    },
    // Paste into AbilityDefinitions (shared/abilities/abilityDefinitions.js), e.g. at the end of section 15 (UTILITY, TACTICS & TRAPS).
    "torchlight": {
        id: "torchlight",
        name: "Torchlight",
        icon: { col: 15, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Light a torch. It throws a wide, warm orange light around you for 8 hours.",
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "world_buff", id: "torchlight", hours: 8,   // in-game hours (2 game minutes per real second, so 8 h = 4 real minutes)
            refreshBelow: 0.5, stillActive: "Your torch is still burning well.",   // lighting another while this one has more than half left does nothing (and keeps the torch)
            light: { radius: 7, color: '255, 130, 40', maxAlpha: 0.8, flickerAmp: 0.5, flickerSpeed: 0.12 },   // the player's normal light is radius 4, '255, 200, 100', 0.5
            message: "You light a torch. It will burn for {hours} hours."
        }]
    },
    // Carried by the "meteorite" item. Frees the character it is used on from the shackles (CorruptionSystem.unshackle); anyone else is not touched and the meteorite is kept.
    "meteorite_unshackle": {
        id: "meteorite_unshackle",
        name: "Break the Shackles",
        icon: { col: 12, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Press the meteorite to a shackled companion. Its glow burns the iron away.",
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "unshackle",                       // AbilitySystem._world_unshackle
            message: "The meteorite flares and the iron falls away. {target} gasps and wakes.",
            notShackled: "{target} is not shackled."
        }]
    },
    // The Shmindolyn's Draught (item shmindolyns_draught): eases the corruption of the character it is used on.
    "shmindolyns_draught": {
        id: "shmindolyns_draught",
        name: "Shmindolyn's Draught",
        icon: { col: 14, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "The drinker forgets the Insight they learned last (one rank of it), and the corruption it cost them eases.",
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "forget_insight",                  // AbilitySystem._world_forget_insight
            message: "Warmth spreads through {target}, and the {element} they learned last slips away like a dream on waking ({before} to {after} corruption).",
            nothingToForget: "{target} has learned no Insight to forget.",
            shackledMessage: "The draught cannot reach {target} through the iron."
        }]
    },
    // Paste into AbilityDefinitions next to "torchlight". Carried by the "escape_rope" item.
    "escape_rope": {
        id: "escape_rope",
        name: "Escape Rope",
        icon: { col: 16, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Haul yourself out of a cave or other interior, back to its entrance.",
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "exit_interior",                   // AbilitySystem._world_exit_interior: only works while inside (nothing is spent otherwise)
            message: "The rope pulls taut and hauls you back out to the entrance.",
            notInside: "There is nothing to escape from out here."
        }]
    },
    // Paste next to "escape_rope". Carried by the "interior_map" item.
    "read_interior_map": {
        id: "read_interior_map",
        name: "Read Map",
        icon: { col: 17, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Unfold a map of the cave or building you are in. Its layout shows on the minimap, and on the map screen (M), until you leave.",
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "show_interior_map",               // AbilitySystem._world_show_interior_map: only works inside (nothing is spent otherwise)
            message: "You unfold the map. The layout of this place appears on your minimap; press M to see all of it.",
            notInside: "There is nothing here to map.",
            alreadyOpen: "You already have this place mapped."
        }]
    },
    // Carried by the "waypoint" item. Plants a waypoint banner on the tile in front of the player (shared/world/waypoints.js); nothing is spent when it cannot stand there.
    "place_waypoint": {
        id: "place_waypoint",
        name: "Plant Waypoint",
        icon: { col: 19, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Plant a banner on the ground in front of you. Open the world map to return to it later, for a price.",
        context: "overworld",
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "place_waypoint",                  // AbilitySystem._world_place_waypoint: asks the scene for the tile in front of the player
            notHere: "A banner cannot be planted here."
        }]
    },
    // Paste next to "escape_rope". Carried by the "bedroll" item.
    "use_bedroll": {
        id: "use_bedroll",
        name: "Make Camp",
        icon: { col: 18, row: 15 },   // tools/art/missingAbilityIcons.py
        description: "Spread out the bedroll and sleep for twelve hours. The day turns to night, or the night to day.",
        context: "overworld",
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{
            type: "advance_time",                    // AbilitySystem._world_advance_time: fade out, move the clock while the screen is dark, fade in (no encounter)
            hours: 12,                               // the same twelve hours as resting at a bonfire
            message: "You spread out the bedroll and sleep."
        }]
    },

    // =========================================================================
    // THE FULGURITE CONSTRUCT'S OWN: nothing it does comes out the same twice (powerRange, damageTypes, randomStatus: AbilitySystem._rolled).
    // No weapon, spell or Insight teaches them.
    // =========================================================================
    "crooked_lash": {
        id: "crooked_lash",
        name: "Crooked Lash",
        description: "A limb goes out at some angle or other. It cuts, stabs or clubs, and may graze or cleave.",
        range: "melee",
        tags: ["physical", "contact", "chaotic"],
        battleMessage: "{user} lashes out at {target}, all angles!",
        icon: { col: 17, row: 16 },
        animationId: "crooked_lash",
        targeting: { scope: "enemy", select: "single" },
        cost: { stamina: 8 },
        accuracy: 0.85,
        hitMessage: "{target} takes {damage} {type} damage",
        critMessage: "{target} takes {damage} {type} damage (Critical)",
        effects: [{ type: "damage", damageType: "slash", damageTypes: ["slash", "pierce", "blunt"], power: 1.3, powerRange: [0.3, 2.3] }]
    },
    "wild_discharge": {
        id: "wild_discharge",
        name: "Wild Discharge",
        description: "The lightning inside gets out. Two to six bolts strike anyone on the field at random: enemies, allies and the one who let them go.",
        range: "ranged",
        tags: ["magical", "lightning", "multihit", "chaotic"],
        battleMessage: "Lightning bursts out of {user} and goes where it likes!",
        icon: { col: 18, row: 16 },
        animationId: "wild_discharge",
        targeting: { scope: "random_any", select: "random", allowRepeats: true },
        multihit: { min: 2, max: 6, distinctChecks: true },
        cost: { insight: 14 },
        accuracy: 0.9,
        speedModifier: 0.9,
        effects: [{ type: "damage", damageType: "lightning", power: 1, powerRange: [0.4, 1.6] }],
        statusEffects: [{ id: "paralyzed", chance: 0.12, duration: 1 }]
    },
    "refraction": {
        id: "refraction",
        name: "Refraction",
        description: "Light goes into the glass and comes out as something else: one to four blasts at random enemies, each of a random element, and now and then a random affliction.",
        range: "ranged",
        tags: ["magical", "multihit", "chaotic"],
        battleMessage: "The storm's light bends through {user} and comes out wrong!",
        icon: { col: 19, row: 16 },
        animationId: "refraction",
        targeting: { scope: "random_enemy", select: "random", allowRepeats: true },
        multihit: { min: 1, max: 4, distinctChecks: true },
        cost: { insight: 12 },
        accuracy: 0.9,
        hitMessage: "{target} takes {damage} {type} damage",
        critMessage: "{target} takes {damage} {type} damage (Critical)",
        effects: [{ type: "damage", damageType: "arcane", damageTypes: ["fire", "ice", "lightning", "water", "wind", "earth", "arcane", "light", "dark"], power: 0.85, powerRange: [0.3, 1.4] }],
        randomStatus: { chance: 0.2, pool: [
            { id: "burn", duration: 3 }, { id: "wet", duration: 3 }, { id: "slowed", duration: 3 }, { id: "exposed", duration: 3 }, { id: "vulnerable", duration: 3 },
            { id: "weakened", duration: 3 }, { id: "dimmed", duration: 3 }, { id: "suppressed", duration: 3 }, { id: "frozen", duration: 1 }, { id: "enraged", duration: 3 }
        ] }
    },
    "reassemble": {
        id: "reassemble",
        name: "Reassemble",
        description: "Falls apart and gets up as something else: mended a little or a lot, and changed at random, for better or worse.",
        range: "self",
        tags: ["support", "chaotic"],
        battleMessage: "{user} comes apart, and puts itself back together some other way!",
        icon: { col: 20, row: 16 },
        animationId: "reassemble",
        targeting: { scope: "self", select: "auto" },
        cost: { stamina: 6, insight: 6 },
        accuracy: 1.0,
        effects: [{ type: "recover", resource: "hp", calculation: "percent", power: 0.12, powerRange: [0.02, 0.22] }],
        randomStatus: { chance: 1, pool: [
            { id: "fortified", duration: 3 }, { id: "evasive", duration: 3 }, { id: "enraged", duration: 3 }, { id: "attuned", duration: 3 }, { id: "thorns", duration: 2 },
            { id: "vulnerable", duration: 3 }, { id: "exposed", duration: 3 }, { id: "slowed", duration: 3 }
        ] }
    },
    // What is left of it when it dies (the Unstable trait).
    "splinterburst": {
        id: "splinterburst",
        name: "Splinterburst",
        description: "Bursts into splinters of glass that hit one to four of those still standing, whoever they are.",
        range: "ranged",
        tags: ["physical", "multihit", "chaotic"],
        battleMessage: "Splinters of glass fly in every direction!",
        icon: { col: 21, row: 16 },
        animationId: "splinterburst",
        targeting: { scope: "random_any", select: "random", allowRepeats: true },
        multihit: { min: 1, max: 4, distinctChecks: true },
        cost: {},
        accuracy: 0.85,
        effects: [{ type: "damage", damageType: "pierce", power: 0.8, powerRange: [0.3, 1.3] }],
        statusEffects: [{ id: "bleed", chance: 0.25 }]
    },
};

// Reading an Insight (itemDefinitions: insight_of_fire ...), from the character's page outside a fight: the reader's rank in its element rises by one
// (AbilitySystem._world_learn_insight, abilities/insights.js). One per element, so the item's useAbility alone says which. With the rank already at its
// most, or the reader's attributes short of what the next rank asks, nothing happens and the Insight is kept.
const INSIGHT_READING = { fire: 'Fire', water: 'Water', earth: 'Earth', lightning: 'Lightning', ice: 'Ice', wind: 'Wind', arcane: 'Arcane', light: 'Light', dark: 'Darkness' };
// each shows its Insight's own picture (copied into the ability sheet by tools/art/missingAbilityIcons.py)
const INSIGHT_READING_ICON = { fire: { col: 3, row: 15 }, water: { col: 4, row: 15 }, earth: { col: 5, row: 15 }, lightning: { col: 6, row: 15 }, ice: { col: 7, row: 15 }, wind: { col: 8, row: 15 }, arcane: { col: 9, row: 15 }, light: { col: 10, row: 15 }, dark: { col: 11, row: 15 } };
for (const [element, name] of Object.entries(INSIGHT_READING)) {
    AbilityDefinitions[`read_insight_${element}`] = {
        id: `read_insight_${element}`,
        name: `Read the Insight of ${name}`,
        icon: INSIGHT_READING_ICON[element],
        description: `Learn of ${name.toLowerCase()}: the first teaches its first spell, each one after deepens the understanding. Each costs corruption.`,
        context: "overworld",                       // never offered in a battle
        range: "self",
        tags: ["utility", "item"],
        targeting: { scope: "self", select: "auto" },
        accuracy: 1.0,
        effects: [{ type: "learn_insight", element }]
    };
}
