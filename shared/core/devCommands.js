// shared/core/devCommands.js: the commands of the developer console (the "/" box in the overworld, frontend/src/ui/devConsole.js). Browser-free.
//
// Each command does what the game itself does for the same thing, by calling the same code, so a quick test here is a real test: /additem is
// InventorySystem.addItem (the GIVE_ITEM result of an encounter), /addentity is PartyManager.addMember, /awardxp is ExperienceSystem.addXp, /milestone is
// ActSystem.grantMilestone, /encounter is the START_ENCOUNTER event, and so on. /help lists them by GROUPS.
//
// A weapon is given (/additem) or changed on whoever wears it (/gear) with modifiers, words of the form name=value, in any order:
//   level=3            1 up to the item's own highest
//   enchant=searing    an enchantment (items/enchantments.js) by id or name; fire_wrought:40 turns 40% of the attack; an element ('fire') rolls one of its own
//   temper=keen        a temper (items/weaponTraits.js) by id or name
//   'random' rolls either as the game would; 'none' (/gear) takes it off
//
// To add a command: add an entry to COMMANDS below ({ group, usage, summary, run(args, host), complete?(index, typed, args) }). `run` returns a list of lines
// (use ok / info / fail) and may add `closeConsole: true`. `host` is whatever the screen offers (all optional, so tests run without it):
//   host.lockWorld()      stops the overworld taking input while a scene it started is loading
//   host.battleSetup()    { background, weather } for a battle started from where the player stands
//   host.battle()         the fight under way, or null (BattleController.devBattle): { shared, killAll() }
//   host.teleport(to)     { ok, message }      host.questTargets()   where the quests under way lead (world/questMarkers.js)
// The console opens in a battle too. There only the commands marked `inBattle` run, and those marked `needsBattle` run nowhere else.
// In the game only the console runs them. What they switch on is in devFlags.js.
import { gameState } from './gameState.js';
import { DEV_FLAGS } from './devFlags.js';
import { PARTY_PULL_RADIUS } from './multiplayerParty.js';
import { events } from './eventBus.js';
import { InventorySystem } from '../items/inventorySystem.js';
import { ItemDefinitions } from '../items/itemDefinitions.js';
import { ItemFactory } from '../items/itemFactory.js';
import { ENCHANTMENTS, CONVERT_SHARE_MIN, CONVERT_SHARE_MAX, canEnchant, makeEnchantment, rollEnchantment } from '../items/enchantments.js';
import { WEAPON_TRAITS, rollTrait } from '../items/weaponTraits.js';
import { rollsVariant, variantName } from '../items/dropVariants.js';
import { ENTITY_DEFINITIONS } from '../characters/entityDefinitions.js';
import { EntityFactory } from '../characters/entityFactory.js';
import { PartyManager } from '../characters/partyManager.js';
import { ExperienceSystem, MAX_LEVEL } from '../characters/experienceSystem.js';
import { CorruptionSystem } from '../characters/corruptionSystem.js';
import { ATTRIBUTE_CAPS } from '../characters/attributeCaps.js';
import { TRAIT_DEFINITIONS } from '../abilities/traitDefinitions.js';
import { INSIGHT_ELEMENTS, maxRank, rankOf, spellsAt } from '../abilities/insights.js';
import { AbilityDefinitions } from '../abilities/abilityDefinitions.js';
import { StatusEffectDefinitions } from '../abilities/statusEffectDefinitions.js';
import { StatusEffectFactory } from '../abilities/statusEffectFactory.js';
import { encounterDefinitions } from '../story/encounterDefinitions.js';
import { ACT_DEFINITIONS } from '../story/actDefinitions.js';
import { ActSystem } from '../story/actSystem.js';
import { WORLD_FLAGS, clearWorldFlag, isWorldFlag } from '../story/worldStory.js';
import { QuestDefinitions } from '../story/questDefinitions.js';
import { QuestModel } from '../story/questModel.js';
import { COVENANTS, Covenants } from '../story/covenants.js';
import { TIERS } from '../story/bestiary.js';
import { TimeSystem } from '../world/timeSystem.js';
import { WeatherDefinitions } from '../world/weatherDefinitions.js';
import { ExploredMap } from '../world/exploredMap.js';
import { coins } from '../items/shortfall.js';

const ok = (text) => ({ kind: 'ok', text });
const info = (text) => ({ kind: 'info', text });
const fail = (text) => ({ kind: 'error', text });

const MAX_LISTED = 40;
const norm = (s) => String(s).toLowerCase();

/* "Legionary Companion" can be typed as legionary_companion, in quotes, or as a start of it. */
const nameKey = (s) => norm(s).replace(/[_-]/g, ' ').trim();

/** Splits a line into words; "double quotes" keep spaces together. */
export function tokenize(line) {
    const out = [];
    const re = /"([^"]*)"|(\S+)/g;
    let m;
    while ((m = re.exec(line)) !== null) out.push(m[1] !== undefined ? m[1] : m[2]);
    return out;
}

const members = () => (gameState.party && gameState.party.members) || [];

/** An id typed in any case, matched to the game's own spelling (items are snake_case, entities UPPER_CASE). */
const resolveId = (table, typed) => {
    if (typed === undefined) return null;
    if (Object.prototype.hasOwnProperty.call(table, typed)) return typed;
    const want = norm(typed);
    return Object.keys(table).find(k => norm(k) === want) || null;
};

/** The same, or by the name the player sees ("Flame-Wrought" is fire_wrought), or the start of either when only one fits. */
const resolveNamed = (table, typed) => {
    const id = resolveId(table, typed);
    if (id || !typed) return id;
    const want = nameKey(typed), keys = Object.keys(table), fits = (f) => keys.filter(k => f(nameKey(k)) || f(nameKey(table[k].name || '')));
    const exact = fits(n => n === want), starts = fits(n => n.startsWith(want));
    return exact[0] || (starts.length === 1 ? starts[0] : null);
};

/** Which party members a word means: nothing = the leader, "all", a place in the party (1 is the leader), or part of a name. Returns { list } or { error }. */
function pickMembers(word) {
    const all = members();
    if (all.length === 0) return { error: 'There is no party yet.' };
    if (word === undefined) return { list: [all[0]] };
    if (['all', 'party', '*'].includes(norm(word))) return { list: [...all] };
    if (/^\d+$/.test(word)) {
        const m = all[Number(word) - 1];
        return m ? { list: [m] } : { error: `The party has ${all.length} member${all.length === 1 ? '' : 's'}: there is no member ${word}.` };
    }
    const key = nameKey(word);
    const exact = all.filter(m => nameKey(m.name) === key);
    const starts = all.filter(m => nameKey(m.name).startsWith(key));
    const inside = all.filter(m => nameKey(m.name).includes(key));
    const found = exact.length ? exact : starts.length ? starts : inside;
    if (found.length === 0) return { error: `No party member matches "${word}". Members: ${all.map((m, i) => `${i + 1} ${m.name}`).join(', ')}.` };
    if (found.length > 1) return { error: `"${word}" fits more than one member (${found.map(m => m.name).join(', ')}): type more of the name or a number.` };
    return { list: found };
}

const toInt = (word) => (/^-?\d+$/.test(String(word)) ? parseInt(word, 10) : null);

const memberNames = () => members().map(m => m.name.replace(/ /g, '_'));
const starting = (list, typed) => list.filter(x => norm(x).startsWith(norm(typed)));
const who = (typed) => starting(['all', ...memberNames()], typed);

// the acts' milestones, and the Arc Knight's (it wakes the voices inside act 1: story/dolos.js)
const actMilestones = () => [...new Set(['arc_knight_slain', ...Object.values(ACT_DEFINITIONS).map(d => d.milestone).filter(Boolean)])];
// ... and every other mark the story keeps (story/worldStory.js; act2 and act3 are what older saves call the acts)
const milestoneIds = () => [...new Set([...actMilestones(), ...WORLD_FLAGS])].filter(id => !/^act\d$/.test(id));

const LISTABLE = {
    items: () => Object.keys(ItemDefinitions),
    entities: () => Object.keys(ENTITY_DEFINITIONS),
    encounters: () => Object.keys(encounterDefinitions),
    milestones: () => milestoneIds(),
    quests: () => Object.keys(QuestDefinitions),
    traits: () => Object.keys(TRAIT_DEFINITIONS),
    tempers: () => Object.keys(WEAPON_TRAITS),
    enchantments: () => Object.keys(ENCHANTMENTS),
    statuses: () => Object.keys(StatusEffectDefinitions),
    weather: () => Object.keys(WeatherDefinitions),
    covenants: () => Object.keys(COVENANTS),
    insights: () => [...INSIGHT_ELEMENTS],
};

/* ---- modifiers: name=value ---- */
const MOD_NAMES = { level: 'level', lvl: 'level', lv: 'level', enchant: 'enchant', enchantment: 'enchant', temper: 'temper', stage: 'stage', turns: 'turns' };
/** Parts the name=value words from the rest: { words, mods }, or { error } for one this command does not know. */
function splitMods(args, allowed) {
    const words = [], mods = {};
    for (const a of args) {
        const m = /^([a-z]+)[=:](.*)$/i.exec(a);
        if (!m) { words.push(a); continue; }
        const name = MOD_NAMES[norm(m[1])];
        if (!name || !allowed.includes(name)) return { error: `"${m[1]}" is not one of: ${allowed.map(n => `${n}=`).join(' ')}` };
        if (!m[2]) return { error: `${name}= needs a value.` };
        mods[name] = m[2];
    }
    return { words, mods };
}
/** What fits a modifier being typed; its values are offered after the "=" */
function completeMods(typed, values) {
    const at = typed.indexOf('=');
    if (at < 0) return starting(Object.keys(values).map(n => `${n}=`), typed);
    const name = MOD_NAMES[norm(typed.slice(0, at))], list = name && values[name];
    return list ? starting(list().map(v => `${name}=${v}`), `${name}=${typed.slice(at + 1)}`) : [];
}
const levelsOf = (defId) => Array.from({ length: (ItemDefinitions[defId] || {}).maxLevel || 1 }, (_, i) => String(i + 1));
const GEAR_MODS = ['level', 'enchant', 'temper'];
const gearValues = (defId) => {
    const def = ItemDefinitions[defId] || {}, out = {};
    if ((def.maxLevel || 1) > 1) out.level = () => levelsOf(defId);
    if (canEnchant({ defId, definition: def })) out.enchant = () => ['random', ...Object.keys(ENCHANTMENTS), ...new Set(Object.values(ENCHANTMENTS).map(e => e.element))];
    if (rollsVariant(defId)) out.temper = () => ['random', ...Object.keys(WEAPON_TRAITS)];
    return out;
};

/** What the modifiers make of an item: { level?, enchantment?, trait? } (null: taken off), or { error }. Rolled anew at each call. */
function gearState(defId, mods) {
    const def = ItemDefinitions[defId], out = {};
    if (mods.level !== undefined) {
        const level = toInt(mods.level), most = def.maxLevel || 1;
        if (level === null || level < 1 || level > most) return { error: most > 1 ? `${def.name} goes from level 1 to ${most}.` : `${def.name} has no levels.` };
        out.level = level;
    }
    if (mods.enchant !== undefined) {
        if (!canEnchant({ defId, definition: def })) return { error: `${def.name} cannot be enchanted (only a weapon with a physical attack).` };
        const [typed, share] = mods.enchant.split(':'), elements = [...new Set(Object.values(ENCHANTMENTS).map(e => e.element))];
        if (norm(typed) === 'none') out.enchantment = null;
        else if (norm(typed) === 'random') out.enchantment = rollEnchantment(elements[Math.floor(Math.random() * elements.length)]);
        else {
            const id = resolveNamed(ENCHANTMENTS, typed);
            out.enchantment = id ? makeEnchantment(id) : elements.includes(norm(typed)) ? rollEnchantment(norm(typed)) : null;
            if (!out.enchantment) return { error: `No enchantment "${typed}". Try /list enchantments` };
        }
        if (share !== undefined && out.enchantment) {
            const pct = toInt(share), least = CONVERT_SHARE_MIN * 100, most = CONVERT_SHARE_MAX * 100;
            if (out.enchantment.share === undefined) return { error: `${ENCHANTMENTS[out.enchantment.id].name} turns no part of the attack: leave out ":${share}".` };
            if (pct === null || pct < least || pct > most) return { error: `An enchantment turns ${least} to ${most}% of the attack.` };
            out.enchantment.share = pct / 100;
        }
    }
    if (mods.temper !== undefined) {
        if (!rollsVariant(defId)) return { error: `${def.name} cannot carry a temper (only a weapon).` };
        const id = norm(mods.temper) === 'none' ? null : norm(mods.temper) === 'random' ? rollTrait() : resolveNamed(WEAPON_TRAITS, mods.temper);
        if (!id && norm(mods.temper) !== 'none') return { error: `No temper "${mods.temper}". Try /list tempers` };
        out.trait = id;
    }
    return out;
}
const gearName = (item) => variantName(item.defId, item);
const wornSlots = () => [...new Set(members().flatMap(m => Object.keys(m.equipment || {})))];

const CLOCK = { midnight: 0, dawn: 6, morning: 9, noon: 12, dusk: 19, night: 22 };
const clockText = (t) => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ATTRIBUTES = ['vigor', 'strength', 'dexterity', 'intelligence', 'attunement'];
const REVEAL = { usual: 150, most: 600 };   // tiles

/** What /help lists together, in its order. */
export const GROUPS = { battle: 'Battle', items: 'Items', party: 'Party', story: 'Story', world: 'World', console: 'Console' };

/* /autowin and /god: on, off, or the other way from how it is */
const SWITCH = ['on', 'off'];
const switchFlag = (flag, word, on, off, usage) => {
    if (word !== undefined && !SWITCH.includes(norm(word))) return [fail(`Usage: ${usage}`)];
    DEV_FLAGS[flag] = word === undefined ? !DEV_FLAGS[flag] : norm(word) === 'on';
    return [ok(DEV_FLAGS[flag] ? on : off)];
};

const COMMANDS = {
    /* ---- battle ---- */
    kill: {
        group: 'battle', inBattle: true, needsBattle: true,
        usage: '/kill',
        summary: 'Every enemy in this battle falls, those still waiting to step in too. You win it as if you had fought it: XP, loot, quests and the story go on.',
        run(args, host) {
            const fight = host.battle();
            if (fight.shared) return [fail('Not in a battle shared with other players.')];
            const fell = fight.killAll();
            return { lines: [ok(`${fell} ${fell === 1 ? 'enemy falls' : 'enemies fall'}.`)], closeConsole: true };
        },
    },

    autowin: {
        group: 'battle', inBattle: true,
        usage: '/autowin [on|off]',
        summary: 'Win every battle the moment it begins, until you turn it off or reload the page.',
        run: (args) => switchFlag('autowin', args[0], 'From now on every battle is won as it begins. /autowin off ends it. (Not in battles shared with other players.)', 'Battles are fought again.', COMMANDS.autowin.usage),
        complete: (i, typed) => (i === 0 ? starting(SWITCH, typed) : []),
    },

    god: {
        group: 'battle', inBattle: true,
        usage: '/god [on|off]',
        summary: 'The party loses no health in battle, until you turn it off or reload the page.',
        run: (args) => switchFlag('god', args[0], 'The party loses no health in battle. /god off ends it. (Not in battles shared with other players.)', 'The party can be hurt again.', COMMANDS.god.usage),
        complete: (i, typed) => (i === 0 ? starting(SWITCH, typed) : []),
    },

    /* ---- items ---- */
    additem: {
        group: 'items', inBattle: true,
        usage: '/additem <itemId> [quantity] [level=N] [enchant=id] [temper=id]',
        summary: 'Put an item in the bag. A weapon can come with a level, an enchantment and a temper (random rolls one), armor with a level: /additem shortsword level=3 enchant=searing temper=keen',
        run(args) {
            const { words, mods, error } = splitMods(args, GEAR_MODS);
            if (error) return [fail(error)];
            if (!words[0]) return [fail(`Usage: ${COMMANDS.additem.usage}`)];
            const id = resolveId(ItemDefinitions, words[0]);
            if (!id) return [fail(`No item "${words[0]}". Try /list items ${words[0]}`)];
            const qty = words[1] === undefined ? 1 : toInt(words[1]);
            if (qty === null || qty < 1) return [fail('The quantity must be a whole number of at least 1.')];
            if (!Object.keys(mods).length) {
                InventorySystem.addItem(id, qty);
                return [ok(`Added ${qty} x ${id}.`)];
            }
            if (qty > 50) return [fail('At most 50 at a time with modifiers.')];
            const names = [];
            for (let i = 0; i < qty; i++) {   // (one by one: 'random' rolls each its own)
                const state = gearState(id, mods);
                if (state.error) return [fail(state.error)];
                InventorySystem.addItem(id, 1, state);
                names.push(variantName(id, state));
            }
            return [ok(`Added ${names.join(', ')}.`)];
        },
        complete: (i, typed, args) => (i === 0 ? starting(LISTABLE.items(), typed) : completeMods(typed, gearValues(resolveId(ItemDefinitions, args[0])))),
    },

    gear: {
        group: 'items',
        usage: '/gear <slot> [member] [level=N] [enchant=id|none] [temper=id|none]',
        summary: 'Change what someone is wearing where it is: /gear mainHand level=4 temper=random. With no modifier, show it.',
        run(args) {
            const { words, mods, error } = splitMods(args, GEAR_MODS);
            if (error) return [fail(error)];
            const slot = wornSlots().find(s => norm(s) === norm(words[0] || ''));
            if (!slot) return [fail(`Usage: ${COMMANDS.gear.usage}   Slots: ${wornSlots().join(', ')}`)];
            const picked = pickMembers(words[1]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                let item = (m.equipment || {})[slot];
                if (!item) return fail(`${m.name} wears nothing there (${slot}).`);
                // (what a companion came with is only named: made an item of its own, as the bag's are)
                if (!item.defId) { item = ItemFactory.createItem(item.id || item); m.equipment[slot] = item; }
                const state = gearState(item.defId, mods);
                if (state.error) return fail(state.error);
                Object.assign(item, state);
                m.hp = m.hp; m.stamina = m.stamina; m.insight = m.insight;   // (never above what the change leaves room for)
                return ok(`${m.name}: ${gearName(item)}.`);
            });
        },
        complete: (i, typed, args) => {
            if (i === 0) return starting(wornSlots(), typed);
            const { list } = pickMembers(args[1] && !args[1].includes('=') && args.length > 2 ? args[1] : undefined), item = list && Object.entries(list[0].equipment || {}).find(([s]) => norm(s) === norm(args[0]));
            return [...(i === 1 ? who(typed) : []), ...(item && item[1] ? completeMods(typed, gearValues(item[1].defId || item[1].id || item[1])) : [])];
        },
    },

    coins: {
        group: 'items', inBattle: true,
        usage: '/coins <amount>',
        summary: 'Add (or with a minus, take away) coins.',
        run(args) {
            const amount = toInt(args[0]);
            if (amount === null || amount === 0) return [fail('Usage: /coins <amount>   (a minus takes it away)')];
            if (typeof gameState.party.currency === 'undefined') gameState.party.currency = 0;
            gameState.party.currency = Math.max(0, gameState.party.currency + amount);
            return [ok(`The party now has ${coins(gameState.party.currency)}.`)];
        },
    },

    /* ---- party ---- */
    addentity: {
        group: 'party',
        usage: '/addentity <entityId> [level]',
        summary: 'Add a character or creature to the party (the party holds 6).',
        run(args) {
            if (!args[0]) return [fail('Usage: /addentity <entityId> [level]')];
            const id = resolveId(ENTITY_DEFINITIONS, args[0]);
            if (!id) return [fail(`No entity "${args[0]}". Try /list entities ${args[0]}`)];
            const overrides = {};
            if (args[1] !== undefined) {
                const level = toInt(String(args[1]).replace(/^level=/i, ''));
                if (level === null || level < 1) return [fail('The level must be a whole number of at least 1.')];
                overrides.level = level;
            }
            // as the RECRUIT_CHARACTER result does it: the newcomer arrives rested and without the enemy-only level HP bonus
            const recruit = PartyManager.addMember(id, overrides);
            if (!recruit) return [fail('The party is full (6), or that entity could not be built.')];
            EntityFactory.removeLevelEdge(recruit);
            recruit.hp = recruit.maxHp;
            recruit.stamina = recruit.maxStamina;
            recruit.insight = recruit.maxInsight;
            return [ok(`${recruit.name} (level ${recruit.level}) joined the party as member ${members().length}.`)];
        },
        complete: (i, typed) => (i === 0 ? starting(LISTABLE.entities(), typed) : []),
    },

    // /recruit: the same as /addentity, under the name you would look for
    get recruit() {
        return { ...this.addentity, usage: '/recruit <entityId> [level]', summary: 'The same as /addentity.' };
    },

    dismiss: {
        group: 'party',
        usage: '/dismiss <member>',
        summary: 'Send a member away for good, with what they wear.',
        run(args) {
            if (!args[0]) return [fail('Usage: /dismiss <member>')];
            const picked = pickMembers(args[0]);
            if (picked.error) return [fail(picked.error)];
            if (picked.list.length > 1 || members().length < 2) return [fail('Someone has to stay.')];
            members().splice(members().indexOf(picked.list[0]), 1);
            PartyManager.ensureLivingLeader();
            return [ok(`${picked.list[0].name} left the party.`)];
        },
        complete: (i, typed) => (i === 0 ? starting(memberNames(), typed) : []),
    },

    trait: {
        group: 'party',
        usage: '/trait <traitId> [member|all]  |  /trait remove <traitId|all> [member|all]  |  /trait',
        summary: 'Give a character a trait, or take one away. With nothing, show who has what.',
        run(args) {
            if (!args[0]) return members().length ? members().map(m => info(`${m.name}: ${(m.traits || []).join(', ') || 'no traits'}`)) : [fail('There is no party yet.')];
            const off = ['remove', 'lose'].includes(norm(args[0])), [typed, member] = off || norm(args[0]) === 'add' ? args.slice(1) : args;
            if (!typed) return [fail(`Usage: ${COMMANDS.trait.usage}`)];
            const every = off && norm(typed) === 'all', id = every ? null : resolveNamed(TRAIT_DEFINITIONS, typed);
            if (!id && !every) return [fail(`No trait "${typed}". Try /list traits ${typed}`)];
            const picked = pickMembers(member);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                const had = [...(m.traits || [])], name = every ? 'every trait' : TRAIT_DEFINITIONS[id].name;
                if (off) {
                    const gone = every ? had : had.filter(t => t === id);
                    gone.forEach(t => m.removeTrait(t));
                    return gone.length ? ok(`${m.name} lost ${name}.`) : info(`${m.name} has no such trait.`);
                }
                if (had.includes(id)) return info(`${m.name} already has ${name}.`);
                m.addTrait(id);
                return ok(`${m.name} gained ${name}: ${TRAIT_DEFINITIONS[id].description}`);
            });
        },
        complete: (i, typed, args) => {
            const off = ['remove', 'lose', 'add'].includes(norm(args[0] || '')) && i > 0 ? 1 : 0;
            if (i === off) return starting([...(off ? (norm(args[0]) === 'add' ? [] : ['all']) : ['remove']), ...LISTABLE.traits()], typed);
            return i === off + 1 ? who(typed) : [];
        },
    },

    level: {
        group: 'party',
        usage: '/level <level> [member|all]',
        summary: `Raise someone to a level (up to ${MAX_LEVEL}), with the skill points it brings.`,
        run(args) {
            const level = toInt(args[0]);
            if (level === null || level < 1 || level > MAX_LEVEL) return [fail(`Usage: ${COMMANDS.level.usage}`)];
            const picked = pickMembers(args[1]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                if (m.level >= level) return info(`${m.name} is level ${m.level} already (a level is never taken back).`);
                while (m.level < level) ExperienceSystem.addXp(m, Math.max(1, ExperienceSystem.getMaxXP(m.level) - (m.xp || 0)));
                return ok(`${m.name} is level ${m.level}, with ${m.skillPoints} skill point${m.skillPoints === 1 ? '' : 's'} to spend.`);
            });
        },
        complete: (i, typed) => (i === 1 ? who(typed) : []),
    },

    awardxp: {
        group: 'party',
        usage: '/awardxp <amount> [member|all]',
        summary: 'Give XP to the leader, a member (a number, or part of the name) or everyone.',
        run(args) {
            const amount = toInt(args[0]);
            if (amount === null || amount < 1) return [fail('Usage: /awardxp <amount> [member|all]')];
            const picked = pickMembers(args[1]);
            if (picked.error) return [fail(picked.error)];
            const lines = [];
            for (const m of picked.list) {
                const levelled = ExperienceSystem.addXp(m, amount);
                lines.push(ok(`${m.name} gained ${amount} XP${levelled ? ` and reached level ${m.level}!` : ` (${m.xp}/${m.maxXp}).`}`));
            }
            return lines;
        },
        complete: (i, typed) => (i === 1 ? who(typed) : []),
    },

    points: {
        group: 'party',
        usage: '/points <amount> [member|all]',
        summary: 'Give skill points to spend on the character screen.',
        run(args) {
            const amount = toInt(args[0]);
            if (amount === null || amount === 0) return [fail(`Usage: ${COMMANDS.points.usage}`)];
            const picked = pickMembers(args[1]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => { m.skillPoints = Math.max(0, (m.skillPoints || 0) + amount); return ok(`${m.name} has ${m.skillPoints} skill points.`); });
        },
        complete: (i, typed) => (i === 1 ? who(typed) : []),
    },

    attribute: {
        group: 'party',
        usage: '/attribute <name> <value|+N|-N> [member|all]',
        summary: `Set or change an attribute (${ATTRIBUTES.join(', ')}).`,
        run(args) {
            const name = args[0] && ATTRIBUTES.find(a => a.startsWith(norm(args[0]))), typed = String(args[1] || ''), n = toInt(typed.replace(/^\+/, ''));
            if (!name || n === null) return [fail(`Usage: ${COMMANDS.attribute.usage}`)];
            const picked = pickMembers(args[2]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                const at = m.state.attributes, was = at[name] || 0;
                at[name] = Math.max(1, Math.min(ATTRIBUTE_CAPS.HARD, /^[+-]/.test(typed) ? was + n : n));
                m.hp = m.hp; m.stamina = m.stamina; m.insight = m.insight;
                return ok(`${m.name}: ${name} ${was} -> ${at[name]}.`);
            });
        },
        complete: (i, typed) => (i === 0 ? starting(ATTRIBUTES, typed) : i === 2 ? who(typed) : []),
    },

    insight: {
        group: 'party',
        usage: '/insight <element> <rank> [member|all]',
        summary: 'Set how deep someone knows an element (0 forgets it): its spells and its attack. It costs no corruption and asks for no attributes.',
        run(args) {
            const el = args[0] && (INSIGHT_ELEMENTS.find(e => e === norm(args[0])) || INSIGHT_ELEMENTS.find(e => norm(args[0]).length > 1 && e.startsWith(norm(args[0])))), rank = toInt(args[1]);
            if (!el || rank === null || rank < 0 || rank > maxRank(el)) return [fail(`Usage: ${COMMANDS.insight.usage}   Elements: ${INSIGHT_ELEMENTS.join(', ')}. Ranks 0 to ${maxRank(el || 'fire')}.`)];
            const picked = pickMembers(args[2]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                const insights = { ...(m.state.insights || {}) }, was = rankOf(m, el);
                if (rank) insights[el] = rank; else delete insights[el];
                m.state.insights = insights;
                if (m.state.insightLog) m.state.insightLog = m.state.insightLog.filter(e => e.element !== el || e.rank <= rank);
                m.insight = m.insight;
                const spells = spellsAt(el, rank).map(id => (AbilityDefinitions[id] || {}).name || id);
                return ok(`${m.name}: ${el} rank ${was} -> ${rank}${spells.length ? ` (${spells.join(', ')})` : ''}.`);
            });
        },
        complete: (i, typed) => (i === 0 ? starting(INSIGHT_ELEMENTS, typed) : i === 2 ? who(typed) : []),
    },

    heal: {
        group: 'party', inBattle: true,
        usage: '/heal [member|all]',
        summary: 'Fill health, stamina and insight. (A shackled member stays down until a meteorite frees them.)',
        run(args, host = {}) {
            const picked = pickMembers(args[0] === undefined ? 'all' : args[0]), fighting = !!(host.battle && host.battle());
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                if (fighting && m.hp <= 0) return info(`${m.name} has fallen and stays down until the battle is over.`);
                m.hp = m.maxHp;
                m.stamina = m.maxStamina;
                m.insight = m.maxInsight;
                return CorruptionSystem.isShackled(m) ? info(`${m.name} is shackled and stays down.`) : ok(`${m.name} is fully restored.`);
            });
        },
        complete: (i, typed) => (i === 0 ? who(typed) : []),
    },

    status: {
        group: 'party', inBattle: true,
        usage: '/status <statusId> [member|all] [level=N] [turns=N]  |  /status clear [member|all]',
        summary: 'Put a status on someone (poison, bleed, burn...), or take them all off.',
        run(args) {
            const { words, mods, error } = splitMods(args, ['level', 'turns']);
            if (error) return [fail(error)];
            const clear = norm(words[0] || '') === 'clear', id = clear ? null : resolveNamed(StatusEffectDefinitions, words[0]);
            if (!words[0]) return [fail(`Usage: ${COMMANDS.status.usage}`)];
            if (!clear && !id) return [fail(`No status "${words[0]}". Try /list statuses`)];
            const level = mods.level === undefined ? 1 : toInt(mods.level), turns = mods.turns === undefined ? null : toInt(mods.turns);
            if (level === null || level < 1 || (mods.turns !== undefined && (turns === null || turns < 1))) return [fail('level and turns must be whole numbers of at least 1.')];
            const picked = pickMembers(words[1]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                if (clear) { m.clearAllStatusEffects(); return ok(`${m.name} is free of every status.`); }
                const effect = StatusEffectFactory.createEffect(id, turns, null, level);
                return m.applyStatusEffect(effect) === false ? info(`${m.name} is immune to ${effect.name}.`) : ok(`${m.name}: ${effect.name}.`);
            });
        },
        complete: (i, typed) => (i === 0 ? starting(['clear', ...LISTABLE.statuses()], typed) : [...(i === 1 ? who(typed) : []), ...completeMods(typed, { level: () => ['1', '2', '3'], turns: () => [] })]),
    },

    corruption: {
        group: 'party',
        usage: '/corruption <amount> [member|all]',
        summary: 'Raise (or with a minus, lower) corruption. Before act 2 it stops at 49: use /act 2 first to go further.',
        run(args) {
            const amount = toInt(args[0]);
            if (amount === null || amount === 0) return [fail('Usage: /corruption <amount> [member|all]')];
            const picked = pickMembers(args[1]);
            if (picked.error) return [fail(picked.error)];
            const lines = [];
            for (const m of picked.list) {
                const change = CorruptionSystem.change(m, amount);
                lines.push(ok(`${m.name}: corruption ${change.before}% -> ${change.after}%.`));
                change.messages.forEach(text => lines.push(info(text)));
            }
            if (!CorruptionSystem.isRevealed() && amount > 0) lines.push(info(`Before act 2: corruption cannot pass ${CorruptionSystem.ceiling()}% yet (/act 2).`));
            return lines;
        },
        complete: (i, typed) => (i === 1 ? who(typed) : []),
    },

    covenant: {
        group: 'party',
        usage: '/covenant <covenantId> [member|all]  |  /covenant reputation <amount> [member|all]  |  /covenant leave [member|all]',
        summary: 'Swear someone to a covenant, raise their standing in it, or break the oath.',
        run(args) {
            const word = norm(args[0] || ''), rep = word && 'reputation'.startsWith(word) && word.length > 2, leave = word === 'leave';
            const id = resolveNamed(COVENANTS, args[0]) || resolveNamed(COVENANTS, `the ${args[0]}`), amount = rep ? toInt(args[1]) : null;
            if (!rep && !leave && !id) return [fail(`Usage: ${COMMANDS.covenant.usage}   Covenants: ${LISTABLE.covenants().join(', ')}`)];
            if (rep && (amount === null || amount < 1)) return [fail('The reputation must be a whole number of at least 1.')];
            const picked = pickMembers(args[rep ? 2 : 1]);
            if (picked.error) return [fail(picked.error)];
            return picked.list.map(m => {
                const now = Covenants.label(m);
                if (leave) return Covenants.renounce(m) ? ok(`${m.name} left ${now}.`) : info(`${m.name} is sworn to no one.`);
                if (rep) {
                    if (!now) return fail(`${m.name} is sworn to no one: /covenant <covenantId> first.`);
                    Covenants.addReputation(m, amount);
                    return ok(`${m.name}: ${Covenants.label(m)}, ${Covenants.reputationOf(m)} reputation.`);
                }
                return Covenants.join(id, m) ? ok(`${m.name} joined ${Covenants.label(m)}.`) : info(`${m.name} is already of ${now}.`);
            });
        },
        complete: (i, typed, args) => (i === 0 ? starting([...LISTABLE.covenants(), 'reputation', 'leave'], typed) : i === (/^rep/i.test(args[0]) ? 2 : 1) ? who(typed) : []),
    },

    /* ---- story ---- */
    act: {
        group: 'story',
        usage: '/act [number]',
        summary: 'Go on to an act: its enemies, its drops, its shops. (The quests on the way are left as they are: see /quest.) With no number, say which it is.',
        run(args) {
            const acts = Object.keys(ACT_DEFINITIONS).map(Number), n = toInt(args[0]);
            if (args[0] === undefined) return [info(`Act ${ActSystem.getAct()}.`)];
            if (!acts.includes(n)) return [fail(`The acts are ${acts.join(', ')}.`)];
            if (n <= ActSystem.getAct()) return [info(`It is act ${ActSystem.getAct()} already (to go back: /milestone remove ${ACT_DEFINITIONS[Math.min(n + 1, acts.length)].milestone}).`)];
            for (const a of acts) if (a <= n && ACT_DEFINITIONS[a].milestone) ActSystem.grantMilestone(ACT_DEFINITIONS[a].milestone);
            return [ok(`Now act ${ActSystem.getAct()}.`)];
        },
        complete: (i, typed) => (i === 0 ? starting(Object.keys(ACT_DEFINITIONS), typed) : []),
    },

    milestone: {
        group: 'story',
        usage: '/milestone [id]  |  /milestone remove <id>',
        summary: 'Grant a mark of the story (osric_met, darius_slain...), or take it back so that its scenes can be played again. With no id, show the ones reached.',
        run(args) {
            const reached = () => [...new Set([...ActSystem.getMilestones(), ...milestoneIds().filter(id => ActSystem.hasMilestone(id))])];
            if (!args[0]) return [info(`Act ${ActSystem.getAct()}. Milestones reached: ${reached().length ? reached().join(', ') : 'none'}. Act milestones: ${actMilestones().join(', ')}. The others: /list milestones`)];
            const off = norm(args[0]) === 'remove', id = off ? args[1] : args[0];
            if (!id) return [fail('Usage: /milestone remove <id>')];
            if (off) {
                if (!ActSystem.hasMilestone(id)) return [info(`The party does not have "${id}".`)];
                if (isWorldFlag(id)) clearWorldFlag(id);
                gameState.milestones = (gameState.milestones || []).filter(m => m !== id);
                return [ActSystem.hasMilestone(id) ? fail(`"${id}" stands: a finished quest says so (/quest forget).`) : ok(`Milestone "${id}" taken back: now act ${ActSystem.getAct()}.`)];
            }
            const first = ActSystem.grantMilestone(id);
            return [first ? ok(`Milestone "${id}" granted: now act ${ActSystem.getAct()}.`) : info(`The party already has "${id}".`),
                ...(milestoneIds().includes(id) ? [] : [info(`("${id}" is not one the world's story keeps: /list milestones)`)])];
        },
        complete: (i, typed, args) => (i === 0 ? starting(['remove', ...milestoneIds()], typed) : i === 1 && norm(args[0]) === 'remove' ? starting(milestoneIds().filter(id => ActSystem.hasMilestone(id)), typed) : []),
    },

    quest: {
        group: 'story',
        usage: '/quest [start|finish|forget <questId>]',
        summary: 'Start a quest, finish it with its rewards (and the quest it leads to), or forget it so it can be given again. With nothing, show the ones under way.',
        run(args) {
            const quests = gameState.quests, under = () => Object.keys(quests.active).filter(id => QuestDefinitions[id]);
            if (!args[0]) return under().length ? under().map(id => info(`${id}: ${QuestDefinitions[id].name}${QuestModel.checkCompletion(gameState, id) ? ' (done, to be handed in)' : ''}`)) : [info('No quest is under way.')];
            const what = ['start', 'finish', 'forget'].find(w => w === norm(args[0])), id = resolveId(QuestDefinitions, args[1]);
            if (!what) return [fail(`Usage: ${COMMANDS.quest.usage}`)];
            if (!id) return [fail(`No quest "${args[1] || ''}". Try /list quests`)];
            const name = QuestDefinitions[id].name, finished = quests.completed.includes(id), before = new Set(under());
            if (what === 'forget') {
                delete quests.active[id];
                for (const list of ['completed', 'trackedIds']) quests[list] = (quests[list] || []).filter(q => q !== id);
                return [ok(`"${name}" is as if it had never been given.`)];
            }
            if (finished) return [info(`"${name}" is finished already (/quest forget ${id} to play it again).`)];
            if (!quests.active[id]) {
                QuestModel.startQuest(gameState, id);
                events.emit('QUEST_STARTED', { questId: id });
            } else if (what === 'start') return [info(`"${name}" is under way already.`)];
            if (what === 'start') return [ok(`Quest started: ${name}.`)];
            for (const o of QuestDefinitions[id].objectives) quests.active[id].progress[o.id] = o.amount || 1;
            if (!QuestModel.completeQuest(gameState, id)) return [fail(`"${name}" could not be finished.`)];
            events.emit('QUEST_COMPLETED', { questId: id });
            const next = under().filter(q => !before.has(q) && q !== id);
            return [ok(`Quest finished: ${name}.`), ...next.map(q => info(`Next: ${QuestDefinitions[q].name} (${q})`))];
        },
        complete: (i, typed, args) => (i === 0 ? starting(['start', 'finish', 'forget'], typed) : i === 1 ? starting(norm(args[0]) === 'finish' && !typed ? Object.keys(gameState.quests.active) : LISTABLE.quests(), typed) : []),
    },

    encounter: {
        group: 'story',
        usage: '/encounter <encounterId> [stage=id]',
        summary: 'Start an encounter now, as if a step had triggered it; stage= opens it part of the way in.',
        run(args, host = {}) {
            const { words, mods, error } = splitMods(args, ['stage']);
            if (error) return [fail(error)];
            if (!words[0]) return [fail(`Usage: ${COMMANDS.encounter.usage}`)];
            const id = resolveId(encounterDefinitions, words[0]);
            if (!id) return [fail(`No encounter "${words[0]}". Try /list encounters ${words[0]}`)];
            let context;
            if (id === 'shackled_betrayal') {
                // the same context BiomeModel.getEncounter gives it: who the shackled member is
                const betrayer = CorruptionSystem.pickBetrayer();
                if (!betrayer) return [fail('The Shackling needs a shackled member and someone else still standing (/act 2, then /corruption 100 <member>).')];
                context = { betrayerIndex: members().indexOf(betrayer), betrayerName: betrayer.name };
            }
            if (mods.stage) {
                const stage = resolveId(encounterDefinitions[id].stages, mods.stage);
                if (!stage) return [fail(`${id} has no stage "${mods.stage}". It has: ${Object.keys(encounterDefinitions[id].stages).join(', ')}`)];
                context = { ...(context || {}), openAt: stage };
            }
            if (host.lockWorld) host.lockWorld();
            events.emit('START_ENCOUNTER', { encounterId: id, context });
            return { lines: [ok(`Starting ${id}${context && context.openAt ? ` at ${context.openAt}` : ''}.`)], closeConsole: true };
        },
        complete: (i, typed, args) => {
            if (i === 0) return starting(LISTABLE.encounters(), typed);
            const def = encounterDefinitions[resolveId(encounterDefinitions, args[0])];
            return i === 1 && def ? completeMods(typed, { stage: () => Object.keys(def.stages) }) : [];
        },
    },

    battle: {
        group: 'story',
        usage: '/battle <entityId> [entityId ...] [level=N]',
        summary: 'Start a battle against those enemies now, as if an ambush had triggered it (without level=, at the level the game would give them).',
        run(args, host = {}) {
            const { words, mods, error } = splitMods(args, ['level']);
            if (error) return [fail(error)];
            if (!words.length) return [fail(`Usage: ${COMMANDS.battle.usage}`)];
            const level = mods.level === undefined ? null : toInt(mods.level);
            if (mods.level !== undefined && (level === null || level < 1 || level > MAX_LEVEL)) return [fail(`The level must be from 1 to ${MAX_LEVEL}.`)];
            const ids = [];
            for (const a of words) {
                const id = resolveId(ENTITY_DEFINITIONS, a);
                if (!id) return [fail(`No entity "${a}". Try /list entities ${a}`)];
                ids.push(id);
            }
            if (ids.length > 6) return [fail('At most 6 enemies.')];
            if (host.lockWorld) host.lockWorld();
            const setup = host.battleSetup ? host.battleSetup() : {};
            events.emit('START_BATTLE', { enemies: ids.map(id => ({ id, ...(level ? { level } : {}) })), background: setup.background, weather: setup.weather });
            return { lines: [ok(`Battle against ${ids.join(', ')}${level ? ` at level ${level}` : ''}.`)], closeConsole: true };
        },
        complete: (i, typed) => (/^l\w*=/i.test(typed) ? [] : starting(LISTABLE.entities(), typed)),
    },

    bestiary: {
        group: 'story',
        usage: '/bestiary <full|empty>',
        summary: 'Write every creature into the bestiary, all of it known, or empty the book.',
        run(args) {
            const what = norm(args[0] || '');
            if (!['full', 'empty'].includes(what)) return [fail('Usage: /bestiary <full|empty>')];
            const kills = Math.max(...Object.values(TIERS)), book = {};
            if (what === 'full') for (const id of LISTABLE.entities()) if (!(ENTITY_DEFINITIONS[id].tags || []).includes('ENTITY')) book[id] = { seen: kills, kills };
            gameState.bestiary = book;
            return [ok(what === 'full' ? `The bestiary holds all ${Object.keys(book).length}.` : 'The bestiary is empty.')];
        },
        complete: (i, typed) => (i === 0 ? starting(['full', 'empty'], typed) : []),
    },

    /* ---- world ---- */
    tp: {
        group: 'world',
        usage: '/tp [col row]  |  /tp world <col> <row>  |  /tp quest [name]  |  /tp <player>',
        summary: 'Teleport: to a tile of the map you are on, out of an interior to an overworld tile, to where a quest leads, or to another player. /tp alone says where you are.',
        run(args, host = {}) {
            const p = gameState.player;
            const where = () => `You are at ${p.col}, ${p.row} ${gameState.world.isInterior ? `in interior ${gameState.world.interiorId}` : 'on the overworld'}.`;
            if (!args.length) return [info(where())];
            if (!host.teleport) return [fail('Teleporting needs the overworld.')];
            let target;
            if (norm(args[0]) === 'quest') {
                const all = (host.questTargets && host.questTargets()) || [], key = nameKey(args[1] || '');
                const t = all.find(q => nameKey(q.questId).startsWith(key) || nameKey(q.name).includes(key));
                if (!t) return [fail(all.length ? `The quests with a place are: ${all.map(q => q.name).join(', ')}.` : 'No quest under way leads to a place on the map.')];
                target = { world: true, col: t.col, row: t.row };
            } else if (norm(args[0]) === 'world') target = { world: true, col: toInt(args[1]), row: toInt(args[2]) };
            else if (toInt(args[0]) !== null) target = { col: toInt(args[0]), row: toInt(args[1]) };
            else target = { player: args[0] };
            if (!target.player && (target.col === null || target.row === null)) return [fail(`Usage: ${COMMANDS.tp.usage}`)];
            const r = host.teleport(target);
            return r.ok ? { lines: [ok(r.message)], closeConsole: true } : [fail(r.message)];
        },
        complete: (i, typed) => (i === 0 ? starting(['world', 'quest'], typed) : []),
    },

    time: {
        group: 'world',
        usage: `/time [hour | hour:minutes | +hours | ${Object.keys(CLOCK).join(' | ')}]`,
        summary: 'Move the clock on to an hour of the day (the next day when that hour is past), or by so many hours.',
        run(args) {
            const now = gameState.world.time || 0, say = () => `Day ${gameState.world.day || 1}, ${clockText(gameState.world.time || 0)}.`;
            if (args[0] === undefined) return [info(say())];
            if (TimeSystem.followsWeather) return [fail('The host keeps the clock in this world.')];
            const word = norm(args[0]), m = /^(\+?)(\d{1,2})(?::(\d\d))?$/.exec(word);
            const at = CLOCK[word] !== undefined ? CLOCK[word] * 60 : m ? Number(m[2]) * 60 + Number(m[3] || 0) : null;
            if (at === null || (!(m && m[1]) && at >= 24 * 60) || (m && Number(m[3] || 0) > 59)) return [fail(`Usage: ${COMMANDS.time.usage}`)];
            TimeSystem.advance(m && m[1] ? at : ((at - now) % 1440 + 1440) % 1440);
            return [ok(say())];
        },
        complete: (i, typed) => (i === 0 ? starting(Object.keys(CLOCK), typed) : []),
    },

    weather: {
        group: 'world',
        usage: '/weather <weatherId>',
        summary: 'Change the weather, to one the biome you are in can have.',
        run(args) {
            const biome = gameState.world.currentBiome, can = [...TimeSystem.allowedWeatherFor(biome)], id = resolveNamed(WeatherDefinitions, args[0]);
            if (!id) return [fail(`Usage: /weather <${can.join('|')}>`)];
            if (TimeSystem.followsWeather) return [fail('The host keeps the weather in this world.')];
            const always = TimeSystem.permanentWeatherFor(biome);
            if (always && always !== id) return [fail(`The weather here is always ${always}.`)];
            if (!can.includes(id)) return [fail(`There is no ${id} here (${biome || 'nowhere yet'}): ${can.join(', ')}.`)];
            TimeSystem.setWeather(id);
            return [ok(`The weather turns: ${id}.`)];
        },
        complete: (i, typed) => (i === 0 ? starting([...TimeSystem.allowedWeatherFor(gameState.world.currentBiome)], typed) : []),
    },

    reveal: {
        group: 'world',
        usage: '/reveal [tiles]',
        summary: `Draw the map around you as if you had walked it (${REVEAL.usual} tiles each way, up to ${REVEAL.most}).`,
        run(args) {
            const r = args[0] === undefined ? REVEAL.usual : toInt(args[0]);
            if (r === null || r < 1 || r > REVEAL.most) return [fail(`Usage: /reveal [1 to ${REVEAL.most}]`)];
            if (gameState.world.isInterior) return [fail('The map is of the overworld: step outside first.')];
            ExploredMap.of().reveal(gameState.player.col, gameState.player.row, r, r);
            return [ok(`The map shows ${r} tiles around you.`)];
        },
    },

    seed: {
        group: 'world', inBattle: true,
        free: true,   // changes nothing: allowed in a game made without Cheats too
        usage: '/seed',
        summary: 'Show the world seed (the one to type into World Seed in the character creator to get this world again).',
        run() {
            const w = gameState.world;
            // inside a house or cave the game runs on the interior's own seed; the world's is the one kept for the way back out
            const world = w.isInterior && w.savedOverworld ? w.savedOverworld.seed : gameState.seed;
            if (world === null || world === undefined) return [fail('There is no world yet.')];
            const lines = [ok(`World seed: ${world}`)];
            if (w.isInterior && gameState.seed !== world) lines.push(info(`(this interior runs on its own seed, ${gameState.seed})`));
            return lines;
        },
    },

    radius: {
        group: 'world',
        usage: '/radius',
        summary: `Show or hide the party pull radius: the players within ${PARTY_PULL_RADIUS} tiles are pulled into a fight or encounter you start.`,
        run() {
            DEV_FLAGS.showPullRadius = !DEV_FLAGS.showPullRadius;
            return { lines: [ok(DEV_FLAGS.showPullRadius ? `Party pull radius shown: ${PARTY_PULL_RADIUS} tiles each way. /radius again hides it.` : 'Party pull radius hidden.')], closeConsole: true };
        },
    },

    /* ---- console ---- */
    list: {
        group: 'console', inBattle: true,
        usage: `/list <${Object.keys(LISTABLE).join('|')}> [filter]`,
        summary: 'Show the ids you can use (only those containing the filter).',
        run(args) {
            const kind = args[0] && Object.keys(LISTABLE).find(k => k.startsWith(norm(args[0])));
            if (!kind) return [fail(`Usage: ${COMMANDS.list.usage}`)];
            const filter = args[1] ? norm(args[1]) : '';
            const ids = LISTABLE[kind]().filter(id => norm(id).includes(filter));
            if (ids.length === 0) return [info(`No ${kind} contain "${args[1]}".`)];
            const shown = ids.slice(0, MAX_LISTED);
            return [info(`${ids.length} ${kind}${filter ? ` containing "${args[1]}"` : ''}:`), info(shown.join(', ') + (ids.length > shown.length ? `, ... (${ids.length - shown.length} more: add a filter)` : ''))];
        },
        complete: (i, typed) => (i === 0 ? starting(Object.keys(LISTABLE), typed) : []),
    },

    help: {
        group: 'console', inBattle: true,
        usage: '/help [command]',
        summary: 'List the commands, or explain one.',
        run(args) {
            if (args[0]) {
                const name = norm(args[0]).replace(/^\//, '');
                const c = COMMANDS[name];
                return c ? [info(c.usage), info(c.summary)] : [fail(`Unknown command "${name}". Type /help for the list.`)];
            }
            const of = (group) => Object.entries(COMMANDS).filter(([, c]) => c.group === group).map(([name]) => `/${name}`).join('  ');
            return [info('Commands (Tab completes, Up / Down repeat the last ones, /help <command> explains one, /clear empties this box):'),
                ...Object.entries(GROUPS).map(([group, name]) => info(`  ${name}:  ${of(group)}`)),
                info('Members: a number (1 is the leader), part of a name, or all. Weapons: level=3 enchant=searing temper=keen.')];
        },
        complete: (i, typed) => (i === 0 ? starting(Object.keys(COMMANDS), typed) : []),
    },
};

export const DevCommands = {
    /** The command names, for completion and the help list. */
    names() { return Object.keys(COMMANDS); },

    /** Whether a line is a command that changes nothing (`free`), and so may run in a game made without Cheats (/seed). */
    isFree(line) {
        const name = norm(tokenize(String(line || '').trim().replace(/^\//, ''))[0] || '');
        return !!(COMMANDS[name] && COMMANDS[name].free);
    },

    /**
     * Runs one line ("/additem meteorite 2"; the slash is optional). Returns { lines: [{ kind: 'ok' | 'info' | 'error', text }], closeConsole }.
     * `host` is described at the top of this file.
     */
    run(line, host = {}) {
        const words = tokenize(String(line || '').trim().replace(/^\//, ''));
        if (words.length === 0) return { lines: [], closeConsole: false };
        const name = norm(words[0]);
        const command = COMMANDS[name];
        if (!command) return { lines: [fail(`Unknown command "${name}". Type /help for the list.`)], closeConsole: false };
        const fighting = !!(host.battle && host.battle());
        if (fighting && !command.inBattle) return { lines: [fail(`/${name} does not work in a battle. These do: ${Object.keys(COMMANDS).filter(n => COMMANDS[n].inBattle).map(n => `/${n}`).join('  ')}`)], closeConsole: false };
        if (!fighting && command.needsBattle) return { lines: [fail(`/${name} only works in a battle.`)], closeConsole: false };
        let result;
        try {
            result = command.run(words.slice(1), host);
        } catch (e) {
            console.error(`[DevCommands] /${name} failed:`, e);
            return { lines: [fail(`/${name} failed: ${e.message}`)], closeConsole: false };
        }
        const lines = Array.isArray(result) ? result : result.lines;
        return { lines, closeConsole: !!(result && result.closeConsole) };
    },

    /**
     * Tab completion for what has been typed so far. Returns { start, options }: `options` are the whole words that fit the word being typed (the word
     * that starts at index `start` of the line), or none.
     */
    complete(line) {
        const text = String(line || '');
        const withoutSlash = text.replace(/^\//, '');
        const offset = text.length - withoutSlash.length;
        const endsInSpace = /\s$/.test(withoutSlash);
        const words = tokenize(withoutSlash);
        const typed = endsInSpace ? '' : (words.length ? words[words.length - 1] : '');
        const index = endsInSpace ? words.length : Math.max(0, words.length - 1);
        const start = offset + withoutSlash.length - typed.length;
        if (index === 0) return { start, options: starting(Object.keys(COMMANDS), typed) };
        const command = COMMANDS[norm(words[0])];
        if (!command || !command.complete) return { start, options: [] };
        return { start, options: command.complete(index - 1, typed, words.slice(1)) };
    },
};
