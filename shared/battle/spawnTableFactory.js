import { SpawnTableDefinitions } from './spawnTableDefinitions.js';
import { SpawnTableModel } from './spawnTableModel.js';
import { ActSystem } from '../story/actSystem.js';
import { Dolos } from '../story/dolos.js';

/* A bigger party meets bigger groups. EXTRA_ENEMIES[n - 1] is added to both ends of the spawn table's group size when n party members can
   fight (alive, up to the 3 that fit on the field); a fraction is a chance of one more (1.5 = one or two), and a lone fighter meets one fewer
   (never less than one). Without it two companions turned every fight into a rout: 99% wins (tools/playthroughSim.mjs, PARTY=3); with it an
   ordinary fight is usually won (about 95% for a party) but costs about a quarter of the party's HP, so three or so in a row without
   healing wear a party down.
   A party of several players (multiplayer) meets the same number of enemies as one player with that many fighters (EXTRA_ENEMIES_PER_PLAYER
   0), but every player beyond the first adds LEVELS_PER_PLAYER levels to every enemy in the fight (sceneManager START_BATTLE), since they
   bring deeper reserves and the whole group's abilities. */
/* How many enemies an ambush (a random fight on the overworld, BiomeModel.getBattle) can bring, whatever the table and the party size say:
   one to three on easy and normal, up to four on hard, and two to four on nightmare. Story and encounter fights keep their own sizes. */
export const AMBUSH_SIZE = { easy: [1, 3], normal: [1, 3], hard: [1, 4], nightmare: [2, 4] };
/* How many come, within AMBUSH_SIZE: a weighted roll over 1, 2, 3, 4 by how many fighters the party has. A bigger party meets bigger groups
   but still meets a lone enemy now and then (a full party used to meet three nearly every time). Dolos tilts it (AMBUSH_TILT: each size's
   weight times tilt^(size - 1)): smaller groups in his respite, bigger as he stirs and watches, never past the difficulty's most. */
export const AMBUSH_WEIGHTS = { 1: [62, 30, 8, 2], 2: [36, 40, 20, 4], 3: [20, 38, 36, 6] };
export const AMBUSH_TILT = { respite: 0.7, calm: 1, stirring: 1.2, gaze: 1.45 };
/* An outnumbered ambush is a better-prepared one, not a stronger one: it comes readied by Dolos (story/dolos.js counter, forced: the trait
   that blunts the party's damage, armour against it, a weapon forged to the party's level; a lone one against a full party is Tough too;
   only once he has woken, and the traits only in the later acts: dolos.js COUNTER_TRAITS), but
   at the party's own level: OUTNUMBERED.levels for each fighter it is short (0: none), and none of its table's chance to roll a level or two
   higher. `outnumbered` on the config is how many fighters it is short (SceneManager readies it). */
export const OUTNUMBERED = { levels: 0 };
/* Before act 2, and in any act during Dolos's respite, an ambush never brings more enemies than the party has fighters (a lone player at the
   start of the game meets one at a time), and none of them above the party's level (its table's chance to roll a level or two higher is
   dropped; the difficulty's own offset still counts): the start of the game, and his rests, are a breather. */
export const AMBUSH_FAIR = { untilAct: 2, phases: ['respite'] };
export function ambushCap(fighters = 1, act = ActSystem.getAct(), phase = Dolos.effects().phase) {
    const f = Math.max(1, Math.min(3, fighters || 1));
    return act < AMBUSH_FAIR.untilAct || AMBUSH_FAIR.phases.includes(phase) ? f : Infinity;
}
export function ambushSize(difficulty = 'normal', fighters = 1, phase = 'calm', rand = Math.random) {
    const [min, max] = AMBUSH_SIZE[difficulty] || AMBUSH_SIZE.normal;
    const base = AMBUSH_WEIGHTS[Math.max(1, Math.min(3, fighters || 1))];
    const tilt = AMBUSH_TILT[phase] ?? 1;
    const sizes = [];
    for (let n = min; n <= max; n++) sizes.push([n, (base[n - 1] ?? base[base.length - 1]) * Math.pow(tilt, n - 1)]);
    let r = rand() * sizes.reduce((s, [, w]) => s + w, 0);
    for (const [n, w] of sizes) { r -= w; if (r <= 0) return n; }
    return sizes[sizes.length - 1][0];
}

export const PARTY_SCALING = { EXTRA_ENEMIES: [-1, 0, 1.5], MAX_FIGHTERS: 3, EXTRA_ENEMIES_PER_PLAYER: 0, LEVELS_PER_PLAYER: 1,
    // A boss is tuned for a party of THREE players (Darius the Groveler was, playtested): with fewer it has this share of its health (1, 2, 3 players).
    // Two players field the same six fighters as three (multiplayerParty.js MAX_LINEUP), so they face nearly all of it (tools/krakenSim.mjs BOSS=...)
    BOSS_HP_BY_PLAYERS: [0.5, 0.9, 1] };

/** The share of its health a boss fights with when `players` players share the fight (PARTY_SCALING.BOSS_HP_BY_PLAYERS; 3 or more: all of it). */
export function bossHpFactor(players = 1, scaling = PARTY_SCALING) {
    const t = scaling.BOSS_HP_BY_PLAYERS || [];
    const i = Math.max(1, Math.floor(players || 1)) - 1;
    return t.length ? (i < t.length ? t[i] : t[t.length - 1]) : 1;
}

export class SpawnTableFactory {
    /* `fighters`: how many of the party can fight at once (1-3); `players`: how many players share the fight. See PARTY_SCALING.
       Without them the table's own group size is used as written. */
    static generateBattle(tableId, difficulty = 'normal', { fighters, players = 1, ambush = false } = {}, scaling = PARTY_SCALING) {
        const table = SpawnTableDefinitions[tableId];
        if (!table || table.type !== 'faction_pool') {
            console.error(`SpawnTableFactory: Table '${tableId}' not found or invalid type.`);
            return new SpawnTableModel([]);
        }

        // 1. Roll to see which Faction we are fighting. A pool (or a member) can be limited to some acts with `minAct` / `maxAct` (story/actDefinitions.js):
        //    act 2 adds its own enemies to the same tables. A table that leaves nothing for the current act is used whole, so it can never come up empty.
        const actPools = table.pools.filter(p => ActSystem.isAvailable(p) && p.members.some(m => ActSystem.isAvailable(m)));
        const factionPool = this._rollWeighted(actPools.length ? actPools : table.pools);
        if (!factionPool) return new SpawnTableModel([]);
        const actMembers = factionPool.members.filter(m => ActSystem.isAvailable(m));
        const members = actMembers.length ? actMembers : factionPool.members;

        // 2. Determine party size based on difficulty
        const diffSettings = factionPool.difficultySettings[difficulty] || factionPool.difficultySettings['normal'];
        // `fixedSize: true` on a table (a boss): exactly the group it lists, whatever the size of the party, never scaled
        const want = table.fixedSize ? 0 : ((fighters ? scaling.EXTRA_ENEMIES[Math.min(scaling.MAX_FIGHTERS, Math.max(1, fighters)) - 1] || 0 : 0)
            + Math.max(0, players - 1) * (scaling.EXTRA_ENEMIES_PER_PLAYER || 0));
        const extra = Math.floor(want) + (Math.random() < want - Math.floor(want) ? 1 : 0);
        const lo = Math.max(1, diffSettings.minSize + extra);
        let partySize = this._getRandomInt(lo, Math.max(lo, diffSettings.maxSize + extra));
        if (ambush) partySize = Math.min(ambushSize(difficulty, fighters, Dolos.effects().phase), ambushCap(fighters));   // 1-3 on normal, weighted by party size and Dolos's phase; never more than the party before act 2 or in his respite
        const outnumbered = ambush ? Math.max(0, Math.min(3, fighters || 1) - partySize) : 0;
        const atPartyLevel = ambush && (outnumbered > 0 || ambushCap(fighters) !== Infinity);   // (AMBUSH_FAIR, OUTNUMBERED: never above the party)

        // 3. Generate the specific enemies
        const generatedEnemies = [];
        for (let i = 0; i < partySize; i++) {
            const rolledMember = this._rollWeighted(members);
            const enemyConfig = this._applyModifiers(rolledMember);
            // The shackled are the cursed: every one of them is born at the top of the corruption scale (see CORRUPTION in core/constants.js)
            if (factionPool.factionId === 'shackled') enemyConfig.baseStats = { corruption: 100, naturalCorruption: true };
            if (atPartyLevel && enemyConfig.levelOffset > 0) delete enemyConfig.levelOffset;
            if (outnumbered) {   // fewer of them, each better prepared
                if (OUTNUMBERED.levels) enemyConfig.levelOffset = (enemyConfig.levelOffset || 0) + outnumbered * OUTNUMBERED.levels;
                enemyConfig.outnumbered = outnumbered;
            }
            generatedEnemies.push(enemyConfig);
        }

        return new SpawnTableModel(generatedEnemies);
    }
    
    static generateEncounter(tableId, timeOfDay) {
        const table = SpawnTableDefinitions[tableId];
        if (!table || table.type !== 'time_weighted') return new SpawnTableModel([]);
        
        const validPools = table.pools.filter(p => !p.allowedTimes || p.allowedTimes.includes(timeOfDay));
        if (validPools.length === 0) return new SpawnTableModel([]);
        
        const rolledEncounter = this._rollWeighted(validPools);
        if (!rolledEncounter) return new SpawnTableModel([]);
        
        return new SpawnTableModel([], rolledEncounter.id);
    }

    // ==========================================
    // INTERNAL HELPER METHODS
    // ==========================================
    static _applyModifiers(memberData) {
        // Start with the base ID
        const config = { id: memberData.id };
        const mods = memberData.modifiers;

        if (!mods) return config;

        // Apply Level Offset
        if (mods.levelOffset && Math.random() <= mods.levelOffset.chance) {
            config.levelOffset = this._getRandomInt(mods.levelOffset.min, mods.levelOffset.max);
        }

        // Apply Equipment
        if (mods.equipment && mods.equipment.length > 0) {
            config.equipment = {};
            mods.equipment.forEach(eqModifier => {
                if (Math.random() <= eqModifier.chance) {
                    const randomItem = eqModifier.items[Math.floor(Math.random() * eqModifier.items.length)];
                    config.equipment[eqModifier.slot] = randomItem;
                }
            });
        }

        // Apply Abilities (extra ones this enemy can use, each with its own chance)
        if (mods.abilities && mods.abilities.length > 0) {
            config.abilities = [];
            mods.abilities.forEach(abilityModifier => {
                if (Math.random() <= abilityModifier.chance) {
                    config.abilities.push(abilityModifier.id);
                }
            });
        }

        // Apply Traits
        if (mods.traits && mods.traits.length > 0) {
            config.traits = [];
            mods.traits.forEach(traitModifier => {
                if (Math.random() <= traitModifier.chance) {
                    config.traits.push(traitModifier.id);
                }
            });
        }

        return config;
    }

    static _rollWeighted(pool) {
        if (!pool || pool.length === 0) return null;
        const totalWeight = pool.reduce((sum, entry) => sum + (entry.weight || 1), 0);
        let random = Math.random() * totalWeight;

        for (const entry of pool) {
            random -= (entry.weight || 1);
            if (random <= 0) return entry;
        }
        return pool[0];
    }

    static _getRandomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
}
