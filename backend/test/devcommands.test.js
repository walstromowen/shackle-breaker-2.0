// The developer console's commands (shared/core/devCommands.js): each one does what the game does for the same thing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { DevCommands, tokenize } from '../../shared/core/devCommands.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CorruptionSystem } from '../../shared/characters/corruptionSystem.js';
import { ExperienceSystem } from '../../shared/characters/experienceSystem.js';
import { ActSystem } from '../../shared/story/actSystem.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const run = (line, host) => quiet(() => DevCommands.run(line, host));
const text = (result) => result.lines.map(l => l.text).join('\n');
const kinds = (result) => result.lines.map(l => l.kind);

function freshParty(...names) {
    gameState.party.members = names.map(name => quiet(() => EntityFactory.create('HUMANOID', { name })));
    gameState.party.inventory.length = 0;
    gameState.party.currency = 0;
    gameState.milestones = [];
    // the story's world flags (story/worldStory.js) live in the world's changes: a fresh start has none
    for (const k of Object.keys(gameState.world.changes || {})) if (k.startsWith('story:')) delete gameState.world.changes[k];
}

test('words are split on spaces, and "quotes" keep a name together', () => {
    assert.deepEqual(tokenize('additem meteorite 2'), ['additem', 'meteorite', '2']);
    assert.deepEqual(tokenize('awardxp 50 "Legionary Companion"'), ['awardxp', '50', 'Legionary Companion']);
    assert.deepEqual(tokenize('   '), []);
});

test('/additem puts the item in the inventory the way an encounter does, in any case, with a quantity', () => {
    freshParty('Hero');
    let r = run('/additem meteorite');
    assert.deepEqual(kinds(r), ['ok']);
    assert.equal(gameState.party.inventory.filter(i => i.defId === 'meteorite').length >= 1, true);
    const before = gameState.party.inventory.reduce((n, i) => n + (i.defId === 'copper_ore' ? i.qty : 0), 0);
    r = run('/ADDITEM Copper_Ore 5');
    assert.match(text(r), /Added 5 x copper_ore/);
    assert.equal(gameState.party.inventory.reduce((n, i) => n + (i.defId === 'copper_ore' ? i.qty : 0), 0), before + 5);
    assert.deepEqual(kinds(run('/additem no_such_thing')), ['error']);
    assert.deepEqual(kinds(run('/additem meteorite 0')), ['error']);
    assert.deepEqual(kinds(run('/additem meteorite x')), ['error']);
    assert.deepEqual(kinds(run('/additem')), ['error']);
});

test('/addentity adds a rested party member (the RECRUIT_CHARACTER way), at a level if asked, and refuses past 6', () => {
    freshParty('Hero');
    let r = run('/addentity legionary_companion');
    assert.match(text(r), /joined the party as member 2/);
    const recruit = gameState.party.members[1];
    assert.equal(recruit.hp, recruit.maxHp);
    assert.equal(recruit.state.levelEdgeHp || 0, 0, 'the enemy-only level HP bonus is taken off');
    r = run('/addentity LEGIONARY_COMPANION 7');
    assert.equal(gameState.party.members[2].level, 7);
    assert.deepEqual(kinds(run('/addentity nobody')), ['error']);
    assert.deepEqual(kinds(run('/addentity wolf 0')), ['error']);
    while (gameState.party.members.length < 6) run('/addentity wolf');
    r = run('/addentity wolf');
    assert.deepEqual(kinds(r), ['error']);
    assert.match(text(r), /full/);
    assert.equal(gameState.party.members.length, 6);
});

test('/awardxp gives XP through ExperienceSystem: to the leader, a number, part of a name or everyone, and says when a level was gained', () => {
    freshParty('Aldric', 'Brenna Stone', 'Cass');
    const [a, b, c] = gameState.party.members;
    let r = run('/awardxp 10');
    assert.equal(a.xp, 10); assert.equal(b.xp, 0);
    run('/awardxp 5 3');
    assert.equal(c.xp, 5);
    run('/awardxp 7 brenna');
    assert.equal(b.xp, 7);
    run('/awardxp 4 "Brenna Stone"'); run('/awardxp 4 brenna_stone');
    assert.equal(b.xp, 15);
    r = run('/awardxp 1 all');
    assert.deepEqual([a.xp, b.xp, c.xp], [11, 16, 6]);
    assert.equal(r.lines.length, 3);
    const need = a.maxXp - a.xp;
    r = run(`/awardxp ${need} aldric`);
    assert.match(text(r), /reached level 2/);
    assert.equal(a.level, 2);
    assert.ok(a.skillPoints >= 1, 'the level-up skill point is given by the game\'s own code');
    assert.deepEqual(kinds(run('/awardxp abc')), ['error']);
    assert.deepEqual(kinds(run('/awardxp 5 9')), ['error']);
    assert.deepEqual(kinds(run('/awardxp 5 zzz')), ['error']);
    freshParty('Ann', 'Anna');
    assert.match(text(run('/awardxp 5 ann')), /Ann gained/, 'an exact name wins over a longer one');
    assert.match(text(run('/awardxp 5 an')), /more than one/);
});

test('/coins, /heal and /corruption use the game\'s own rules', () => {
    freshParty('Hero', 'Friend');
    run('/coins 50'); assert.equal(gameState.party.currency, 50);
    run('/coins -80'); assert.equal(gameState.party.currency, 0, 'never below nothing');
    assert.deepEqual(kinds(run('/coins 0')), ['error']);

    const [hero, friend] = gameState.party.members;
    hero.hp = 1; friend.hp = 1; hero.stamina = 0; hero.insight = 0;
    run('/heal');
    assert.equal(hero.hp, hero.maxHp); assert.equal(hero.stamina, hero.maxStamina); assert.equal(hero.insight, hero.maxInsight);
    assert.equal(friend.hp, friend.maxHp);

    // act 1: corruption stops short of the first tier (CorruptionSystem), and the console says so
    let r = run('/corruption 80');
    assert.equal(CorruptionSystem.valueOf(hero), CorruptionSystem.ceiling());
    assert.match(text(r), /Before act 2/);
    assert.match(text(run('/milestone darius_slain')), /granted: now act 2/);
    run('/corruption 80 friend');
    assert.equal(CorruptionSystem.valueOf(friend), 80);
    r = run('/corruption 20 friend');
    assert.equal(CorruptionSystem.isShackled(friend), true, 'the 100th point shackles, as in the game');
    assert.match(text(r), /Iron shackles bind/);
    run('/heal all');
    assert.equal(friend.hp, 0, 'a shackled member stays down');
    run('/corruption -30 hero');
    assert.ok(CorruptionSystem.valueOf(hero) < 50);
});

test('/milestone grants through ActSystem and shows the ones reached', () => {
    freshParty('Hero');
    assert.match(text(run('/milestone')), /Act 1\. Milestones reached: none/);
    assert.equal(ActSystem.getAct(), 1);
    assert.doesNotMatch(text(run('/milestone arc_knight_slain')), /not one the world's story keeps/, 'the voices\' milestone is listed');
    assert.equal(ActSystem.getAct(), 1, 'the first Arc Knight: still act 1 (the voices wake)');
    run('/milestone darius_slain');
    assert.equal(ActSystem.getAct(), 2, 'Darius: act 2');
    assert.match(text(run('/milestone darius_slain')), /already/);
    assert.match(text(run('/milestone')), /Act 2\. Milestones reached: arc_knight_slain, darius_slain/);
    assert.match(text(run('/milestone custom_flag')), /not one the world's story keeps/);
    // taken back, so that its scenes can be played again
    assert.match(text(run('/milestone remove darius_slain')), /taken back: now act 1/);
    assert.equal(ActSystem.getAct(), 1);
    assert.match(text(run('/milestone remove darius_slain')), /does not have/);
    assert.match(text(run('/act 3')), /Now act 3/); assert.equal(ActSystem.getAct(), 3); assert.ok(ActSystem.hasMilestone('darius_slain'), 'the acts before it too');
    assert.match(text(run('/act 2')), /act 3 already/); assert.deepEqual(kinds(run('/act 9')), ['error']);
});

test('/encounter and /battle emit what the overworld emits, lock the world first and close the console; the Shackling gets its context', () => {
    freshParty('Hero', 'Friend');
    const heard = [];
    const off = [events.on('START_ENCOUNTER', d => heard.push(['enc', d])), events.on('START_BATTLE', d => heard.push(['battle', d]))];
    let locked = 0;
    const host = { lockWorld: () => locked++, battleSetup: () => ({ background: 'plainsDay', weather: 'CLEAR' }) };
    try {
        let r = run('/encounter wounded_mutt', host);
        assert.equal(r.closeConsole, true);
        assert.equal(heard[0][0], 'enc');
        assert.equal(heard[0][1].encounterId, 'wounded_mutt');
        assert.equal(locked, 1);
        r = run('/battle wolf ROTTER', host);
        assert.equal(r.closeConsole, true);
        assert.deepEqual(heard[1][1].enemies, [{ id: 'WOLF' }, { id: 'ROTTER' }]);
        assert.equal(heard[1][1].background, 'plainsDay');
        assert.equal(locked, 2);
        // nothing is started (or locked) for a mistake
        r = run('/encounter nope', host); assert.deepEqual(kinds(r), ['error']); assert.equal(r.closeConsole, false);
        r = run('/battle wolf nope', host); assert.deepEqual(kinds(r), ['error']);
        r = run('/battle', host); assert.deepEqual(kinds(r), ['error']);
        assert.equal(locked, 2); assert.equal(heard.length, 2);
        // the Shackling: refused with nobody shackled, started with the betrayer in its context otherwise
        r = run('/encounter shackled_betrayal', host);
        assert.deepEqual(kinds(r), ['error']);
        run('/milestone darius_slain'); run('/corruption 100 friend');
        r = run('/encounter shackled_betrayal', host);
        assert.equal(r.closeConsole, true);
        assert.deepEqual(heard[2][1].context, { betrayerIndex: 1, betrayerName: 'Friend' });
    } finally { off.forEach(o => typeof o === 'function' && o()); }
});

test('/list, /help and unknown commands answer, and Tab completion offers commands, ids and member names', () => {
    freshParty('Hero', 'Brenna Stone');
    assert.match(text(run('/list items cop')), /copper_ore/);
    assert.match(text(run('/list entities legionary')), /LEGIONARY/);
    assert.match(text(run('/list enc mutt')), /wounded_mutt/);
    assert.match(text(run('/list items zzzzzz')), /No items/);
    assert.deepEqual(kinds(run('/list')), ['error']);
    const help = text(run('/help'));
    for (const name of DevCommands.names()) assert.ok(help.includes(`/${name}`), `help lists /${name}`);
    assert.match(text(run('/help additem')), /\/additem <itemId>/);
    assert.deepEqual(kinds(run('/frobnicate')), ['error']);
    assert.deepEqual(run('').lines, []);
    for (const need of ['additem', 'addentity', 'awardxp']) assert.ok(DevCommands.names().includes(need));

    assert.deepEqual(DevCommands.complete('/addi'), { start: 1, options: ['additem'] });
    assert.deepEqual(DevCommands.complete('/add').options.sort(), ['additem', 'addentity'].sort());
    assert.deepEqual(DevCommands.complete('/additem meteo'), { start: 9, options: ['meteorite'] });
    assert.ok(DevCommands.complete('/addentity legion').options.every(o => /^LEGION/.test(o)));
    assert.deepEqual(DevCommands.complete('/awardxp 5 bre').options, ['Brenna_Stone']);
    assert.ok(DevCommands.complete('/awardxp 5 ').options.includes('all'));
    assert.deepEqual(DevCommands.complete('/additem meteorite 3').options, []);
});

test('the console is wired in: "/" opens it only in the overworld, it can be switched off, and the files follow the architecture', () => {
    const scene = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.match(scene, /e\.code === 'Slash'/);
    assert.match(scene, /this\.currentScene === 'overworld'/);
    assert.match(scene, /DEV_CONSOLE\.ENABLED/);
    const consts = fs.readFileSync(new URL('../../shared/core/constants.js', import.meta.url), 'utf8');
    assert.match(consts, /DEV_CONSOLE = \{\s*ENABLED: true/);
    const arch = fs.readFileSync(new URL('../../ARCHITECTURE.md', import.meta.url), 'utf8');
    assert.match(arch, /devConsole/);
    // nothing in shared/ imports the commands: only the console does
    for (const dir of ['abilities', 'battle', 'characters', 'core', 'items', 'story', 'world']) {
        for (const f of fs.readdirSync(new URL(`../../shared/${dir}/`, import.meta.url)).filter(n => n.endsWith('.js') && n !== 'devCommands.js')) {
            assert.ok(!/from\s*['"][^'"]*devCommands/.test(fs.readFileSync(new URL(`../../shared/${dir}/${f}`, import.meta.url), 'utf8')), `${dir}/${f} must not import devCommands`);
        }
    }
});

test('/seed shows the world seed, also from inside an interior', async () => {
    const { DevCommands } = await import('../../shared/core/devCommands.js');
    const { gameState } = await import('../../shared/core/gameState.js');
    const saved = { seed: gameState.seed, isInterior: gameState.world.isInterior, savedOverworld: gameState.world.savedOverworld };
    try {
        gameState.seed = 424242; gameState.world.isInterior = false;
        assert.match(DevCommands.run('/seed').lines[0].text, /World seed: 424242/);
        gameState.world.isInterior = true; gameState.world.savedOverworld = { seed: 424242 }; gameState.seed = 999;
        const r = DevCommands.run('seed').lines.map(l => l.text).join(' ');
        assert.match(r, /World seed: 424242/);
        assert.match(r, /its own seed, 999/);
    } finally { Object.assign(gameState, { seed: saved.seed }); gameState.world.isInterior = saved.isInterior; gameState.world.savedOverworld = saved.savedOverworld; }
});

test('/seed changes nothing, so it runs without Cheats; the other commands do not', async () => {
    const { DevCommands } = await import('../../shared/core/devCommands.js');
    assert.equal(DevCommands.isFree('/seed'), true);
    assert.equal(DevCommands.isFree('seed'), true);
    assert.equal(DevCommands.isFree('/additem meteorite 2'), false);
});

test('any entity in the game can be added to the party, by /addentity or its alias /recruit', async () => {
    const { ENTITY_DEFINITIONS } = await import('../../shared/characters/entityDefinitions.js');
    for (const id of Object.keys(ENTITY_DEFINITIONS)) {
        for (const cmd of ['addentity', 'recruit']) {
            freshParty('Hero');
            const r = run(`/${cmd} ${id} 10`);
            assert.deepEqual(kinds(r), ['ok'], `${cmd} ${id}: ${text(r)}`);
            const m = gameState.party.members[1];
            assert.equal(m.level, 10, `${id} at level 10`);
            assert.equal(m.hp, m.maxHp, `${id} arrives rested`);
        }
    }
    assert.match(text(run('/help recruit')), /\/recruit <entityId> \[level\]/);
});

test('/additem and /gear: a level, an enchantment and a temper, by id, by name or rolled; what the item cannot have is refused and nothing is given', () => {
    freshParty('Hero');
    const last = () => gameState.party.inventory.at(-1);
    let r = run('/additem shortsword level=3 enchant=searing temper=keen');
    assert.match(text(r), /Lv 3 Keen Searing Shortsword/);
    assert.deepEqual([last().level, last().enchantment.id, last().trait], [3, 'searing', 'keen']);
    run('/additem shortsword 2 lvl=2 enchantment=flame-wrought:40 temper=random');
    assert.equal(gameState.party.inventory.length, 3, 'one by one');
    assert.deepEqual([last().level, last().enchantment.id, last().enchantment.share, !!last().trait], [2, 'fire_wrought', 0.4, true]);
    run('/additem shortsword enchant=dark'); assert.equal(last().enchantment.id, 'dark_wrought', 'an element rolls one of its own');
    const n = gameState.party.inventory.length;
    for (const bad of ['shortsword level=99', 'shortsword level=x', 'shortsword enchant=nope', 'shortsword enchant=searing:40', 'shortsword enchant=fire_wrought:90', 'shortsword temper=nope', 'copper_ore temper=keen', 'copper_ore level=2', 'copper_ore enchant=fire', 'shortsword colour=red', 'shortsword temper=']) assert.deepEqual(kinds(run(`/additem ${bad}`)), ['error'], bad);
    assert.equal(gameState.party.inventory.length, n);

    run('/addentity legionary'); const m = gameState.party.members[1];
    assert.match(text(run('/gear mainhand 2 level=2 temper=vampiric')), /Lv 2 Vampiric/);
    const worn = m.equipment.mainHand; assert.deepEqual([worn.level, worn.trait], [2, 'vampiric']);
    assert.ok(worn.attack && worn.toJSON().trait === 'vampiric', 'an item like any other, saved with it');
    run('/gear mainHand 2 temper=none'); assert.deepEqual([worn.level, worn.trait], [2, null]);
    assert.deepEqual(kinds(run('/gear nose')), ['error']);

    assert.deepEqual(DevCommands.complete('/additem shortsword ').options, ['level=', 'enchant=', 'temper=']);
    assert.deepEqual(DevCommands.complete('/additem shortsword level=3 temper=ke').options, ['temper=keen']);
});

test('/trait gives a trait to anyone in the party, by id or name, and takes it away', () => {
    freshParty('Hero', 'Friend');
    const [hero, friend] = gameState.party.members, hp = hero.maxHp;
    assert.match(text(run('/trait tough')), /Hero gained Tough/);
    assert.equal(hero.maxHp, hp + 20, 'it counts at once');
    assert.match(text(run('/trait Tough')), /already has/);
    run('/trait add quick all'); assert.deepEqual([hero.traits, friend.traits], [['tough', 'quick'], ['quick']]);
    run('/trait remove quick friend'); assert.deepEqual(friend.traits, []);
    run('/trait remove all'); assert.deepEqual(hero.traits, []);
    assert.deepEqual(kinds(run('/trait no_such_trait')), ['error']);
    assert.ok(DevCommands.complete('/trait remove to').options.includes('tough'));
});

test('/level, /points, /attribute, /insight, /status, /covenant and /dismiss change a character as the game does', () => {
    freshParty('Hero', 'Friend');
    const [hero, friend] = gameState.party.members;
    run('/level 5'); assert.deepEqual([hero.level, hero.skillPoints, hero.xp], [5, 4, 0]);
    assert.deepEqual(kinds(run('/level 2')), ['info']);
    run('/points 3'); assert.equal(hero.skillPoints, 7);
    run('/attribute str 20'); run('/attribute strength +5'); assert.equal(hero.state.attributes.strength, 25);
    run('/attribute strength 500'); assert.equal(hero.state.attributes.strength, 99, 'the hard cap');
    run('/insight fire 2 friend'); assert.equal(friend.state.insights.fire, 2); assert.ok(friend.abilities.some(a => a.id === 'fireball'));
    run('/insight fire 0 friend'); assert.equal(friend.state.insights.fire, undefined);
    assert.deepEqual(kinds(run('/insight fire 9')), ['error']);
    run('/status poison 1 turns=4'); assert.equal(hero.statusEffects.find(e => e.id === 'poison').charges, 4);
    run('/status clear'); assert.equal(hero.statusEffects.length, 0);
    assert.deepEqual(kinds(run('/covenant rep 5')), ['error'], 'sworn to no one');
    run('/covenant amputators'); assert.match(text(run('/covenant rep 400')), /The Amputators \(Surgeon\), 400/);
    assert.match(text(run('/covenant leave')), /left/);
    run('/dismiss friend'); assert.equal(gameState.party.members.length, 1);
    assert.deepEqual(kinds(run('/dismiss 1')), ['error']);
});

test('/quest starts, finishes (with its rewards and what it leads to) and forgets; /bestiary fills the book', () => {
    freshParty('Hero'); gameState.quests = { active: {}, completed: [], trackedIds: [] };
    run('/quest start amputators_trial'); assert.ok(gameState.quests.active.amputators_trial);
    assert.match(text(run('/quest')), /Put Surgeon Garrick to rest|amputators_trial/);
    run('/quest finish amputators_trial'); assert.deepEqual(gameState.quests.completed, ['amputators_trial']);
    assert.ok(InventorySystem.hasItem('amputators_saw'), 'its reward');
    assert.deepEqual(kinds(run('/quest start amputators_trial')), ['info']);
    run('/quest forget amputators_trial'); assert.deepEqual(gameState.quests.completed, []);
    assert.deepEqual(kinds(run('/quest start nothing')), ['error']);
    run('/bestiary full'); assert.ok(gameState.bestiary.WOLF.kills >= 5); run('/bestiary empty'); assert.deepEqual(gameState.bestiary, {});
});

test('/time only moves on, /weather keeps to what the biome can have, /reveal draws the map, /tp quest goes where a quest leads', () => {
    freshParty('Hero');
    const w = gameState.world, was = { time: w.time, day: w.day, biome: w.currentBiome, chunks: w.discoveredChunks, inside: w.isInterior, weather: w.currentWeather };
    Object.assign(w, { time: 600, day: 1, currentBiome: 'PLAINS', discoveredChunks: [], isInterior: false });
    run('/time dusk'); assert.deepEqual([w.day, w.time], [1, 19 * 60]);
    run('/time 6'); assert.deepEqual([w.day, w.time], [2, 6 * 60], 'the next morning');
    run('/time +2'); assert.equal(w.time, 8 * 60);
    assert.deepEqual(kinds(run('/time 25')), ['error']);
    run('/weather rain'); assert.equal(String(w.currentWeather.id).toUpperCase(), 'RAIN');
    assert.deepEqual(kinds(run('/weather blizzard')), ['error']);
    run('/reveal 40'); assert.ok(w.discoveredChunks.length > 0);
    const went = [], host = { teleport: (t) => { went.push(t); return { ok: true, message: 'There.' }; }, questTargets: () => [{ questId: 'amputators_trial', name: 'The Amputators', col: 5, row: 6 }] };
    assert.equal(run('/tp quest', host).closeConsole, true); assert.deepEqual(went, [{ world: true, col: 5, row: 6 }]);
    assert.deepEqual(kinds(run('/tp quest', { ...host, questTargets: () => [] })), ['error']);
    Object.assign(w, { time: was.time, day: was.day, currentBiome: was.biome, discoveredChunks: was.chunks, isInterior: was.inside, currentWeather: was.weather });
});

test('/encounter stage= opens it part of the way in, /battle level= sets the level; every command has its group, and help finds it', () => {
    freshParty('Hero');
    const heard = [], off = [events.on('START_ENCOUNTER', d => heard.push(d)), events.on('START_BATTLE', d => heard.push(d))];
    try {
        run('/encounter amputator_garrick stage=g_3'); assert.equal(heard[0].context.openAt, 'g_3');
        assert.deepEqual(kinds(run('/encounter amputator_garrick stage=nope')), ['error']);
        run('/battle wolf level=9'); assert.deepEqual(heard[1].enemies, [{ id: 'WOLF', level: 9 }]);
    } finally { off.forEach(o => typeof o === 'function' && o()); }
    for (const name of DevCommands.names()) assert.match(text(run(`/help ${name}`)), new RegExp(`/${name}\\b`));
});
