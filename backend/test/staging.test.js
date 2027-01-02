// Encounters acted out on the map (shared/story/staging/staging.js): what every scene asks for exists, and how people move, fall and leave in one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Staging, VERBS, MARKS, DIRS, DEATH } from '../../shared/story/staging/staging.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as MAP_OBJECTS } from '../../shared/world/mapObjectDefinitions.js';
import { decodePng } from './pngDecode.js';
import { MapScene } from '../../frontend/src/screens/encounter/mapScene.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const sheets = new Map([...main.matchAll(/^\s*(\w+): '\.\/(assets\/[^']+)'/gm)].map((m) => [m[1], m[2]]));
const open = { canMove: () => true };
const scene = (cast, more = {}) => new Staging({ cast, world: open, hero: { col: 10, row: 10, dir: 'RIGHT' }, met: { col: 13, row: 10, w: 1, sprite: 'bearSprite' }, ...more });
const run = (s, t) => { for (let i = 0; i < t * 30; i++) s.update(1 / 30); };
/** the other sheets someone takes on in a scene (`become`) */
const changed = (e, who) => Object.values(e.stages || {}).flatMap((s) => s.play || []).filter((c) => c[1] === who && c[2] === 'become').map((c) => c[3]);

test('every scene on the map calls only for people, places, sounds and pictures that exist', () => {
    const wrong = [];
    for (const [id, e] of Object.entries(encounterDefinitions)) {
        const cast = e.cast || {}, can = new Set(['hero', 'party', 'party1', 'party2', 'camera', 'screen', ...Object.keys(cast)]), say = (s, w) => wrong.push(`${id}.${s}: ${w}`);
        const place = (p) => (p && p.before ? can.has(p.before) : p && p.of ? can.has(p.of) && can.has(p.to) && Number.isFinite(p.by) : Array.isArray(p) ? p.length === 3 ? can.has(p[0]) : p.length === 2 && p.every(Number.isFinite) : p === 'off' || p === 'door' || p === 'next' || p === 'from' || p === 'post' || can.has(p) || p in DIRS || p === 'away');
        for (const [name, c] of Object.entries(cast)) {
            if (c.sprite && !sheets.has(c.sprite)) say(name, `no sheet ${c.sprite}`);
            if (c.sprite && c.dead && !sheets.has(`${c.sprite}Death`)) say(name, `lies there without a death ${c.sprite}`);
            if (c.prop && !MAP_OBJECTS[c.prop]) say(name, `no such thing ${c.prop}`);
            if (c.lies && !MAP_OBJECTS[c.lies]) say(name, `no such thing ${c.lies}`);
            if (c.at && !place(c.at)) say(name, `no such place ${c.at}`);
            if (c.picture && !sheets.has(c.picture.sheet)) say(name, `no picture ${c.picture.sheet}`);
            if (!c.met && !c.find && !c.betrayer && !c.sprite && !c.prop && !c.picture && !c.here) say(name, 'nobody');
        }
        for (const [key, s] of Object.entries(e.stages || {})) for (const cue of s.play || []) {
            if (!e.cast) { say(key, 'acts without a cast'); break; }
            const [t, who, verb, a1, a2] = cue, at = `${key} [${cue}]`;
            if (!Number.isFinite(Number(t))) say(at, 'when');
            if (!can.has(who)) say(at, 'who');
            if (!VERBS.includes(verb)) say(at, 'verb');
            if (['walk', 'run', 'back', 'come', 'look', 'throw', 'shoot'].includes(verb) && a1 !== undefined && !place(a1)) say(at, 'where');
            if (verb === 'come' && a2 !== undefined && !place(a2)) say(at, 'where to');
            if (verb === 'mark' && !MARKS.includes(a1)) say(at, 'mark');
            if (verb === 'sfx' && !sheets.has(a1)) say(at, 'sound');
            if (verb === 'become' && !(cast[who] && cast[who].sprite ? sheets.has(a1) : MAP_OBJECTS[a1])) say(at, 'thing');
            if (['fall', 'rise'].includes(verb) && cast[who] && cast[who].sprite && ![cast[who].sprite, ...changed(e, who)].some((x) => sheets.has(`${x}Death`))) say(at, `no death ${cast[who].sprite}`);
        }
    }
    assert.deepEqual(wrong, []);
});

// the prologue is a scene of its own (story/convoyScene), and the test encounter is never met
const UNSTAGED = ['prologue', 'test_encounter'];
test('every encounter is acted out on the map where it happens', () => {
    for (const [id, e] of Object.entries(encounterDefinitions)) {
        if (UNSTAGED.includes(id)) continue;
        assert.ok(e.cast, `${id} has a cast`);
        assert.ok(Object.values(e.stages).some((s) => s.play), `${id} is acted`);
    }
});

test('every fall is nine frames a row, one row for each way to face', () => {
    let n = 0;
    for (const [key, file] of sheets) {
        if (!/SpriteDeath$/.test(key)) continue;
        const { w: width, h: height } = decodePng(fs.readFileSync(new URL(`../../frontend/src/${file}`, import.meta.url)));
        assert.equal(width / DEATH.frames, height / 4, key); n++;
    }
    assert.ok(n >= 25);
});

test('someone walks up to another and stops beside them, facing them; nobody walks through anybody', () => {
    const s = scene({ bear: { met: true }, wolf: { sprite: 'wolfSprite', at: [5, 2] } });
    s.open('a', { play: [[0, 'bear', 'run', 'hero'], [0, 'wolf', 'walk', 'hero']] }); assert.equal(s.still, false);
    run(s, 6);
    const [h, b, w] = ['hero', 'bear', 'wolf'].map((n) => s.get(n)), by = (a, c) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y);
    assert.equal(by(b, h), 1); assert.equal(b.dir, 'LEFT'); assert.equal(by(w, h), 1); assert.ok(by(w, b) >= 1); assert.ok(s.still);
});

test('the hero, and who is behind them, turn to whoever comes at them, and keep facing them', () => {
    const s = scene({ bear: { met: true }, gang: { sprite: 'madmanSprite', at: [-6, 3], out: true } }, { trail: [{ col: 9, row: 10, dir: 'RIGHT' }] });
    assert.equal(s.get('hero').dir, 'RIGHT');
    s.open('a', { play: [[0, 'gang', 'come', [-6, 3], 'hero']] });
    run(s, 0.4); assert.notEqual(s.get('hero').dir, 'RIGHT', 'turned before they are there');
    run(s, 6); const h = s.get('hero'), g = s.get('gang'), p = s.get('party1');
    assert.equal(h.dir, s.facing(h, g)); assert.equal(p.dir, s.facing(p, g));
    s.open('b', { play: [[0, 'hero', 'look', 'bear']] }); run(s, 1); assert.equal(h.dir, 'RIGHT', 'unless they are told to look elsewhere');
    // every encounter: once all have come, the hero looks at one of them
    const wrong = [];
    for (const [id, e] of Object.entries(encounterDefinitions)) for (const [k, st] of Object.entries((e.cast && e.stages) || {})) {
        const comes = (st.play || []).filter(([, who, verb, a1, a2]) => who !== 'hero' && !who.startsWith('party') && ((['walk', 'run'].includes(verb) && a1 === 'hero') || (verb === 'come' && (a2 || 'hero') === 'hero'))).map((c) => c[1]);
        const last = (st.play || []).filter(([, who, verb]) => who === 'hero' && ['walk', 'run', 'look'].includes(verb)).pop();
        if (!comes.length || (last && last[2] === 'look' && !comes.includes(last[3]))) continue;
        const cast = Object.fromEntries(Object.entries(e.cast).map(([n, c]) => [n, c.betrayer ? { sprite: 'madmanSprite', at: [1, 1] } : c]));
        const t = scene(cast); t.open(k, st); run(t, 14);
        const hero = t.get('hero'); if (!comes.some((n) => { const a = t.get(n); return !a || hero.dir === t.facing(hero, a); })) wrong.push(`${id}.${k}: ${hero.dir}`);
    }
    assert.deepEqual(wrong, []);
});

test('in a house somebody can come from the next room, and go out by the front door', () => {
    const s = scene({ bear: { met: true }, gang: { sprite: 'madmanSprite', at: [6, 1], out: true } }); s.world.next = { col: 15, row: 13 }; s.world.door = { col: 8, row: 15 };
    s.open('a', { play: [[0, 'bear', 'walk', 'door'], [0, 'gang', 'come', 'next', 'door']] }); s.update(0.01);
    const g = s.get('gang'), b = s.get('bear'); assert.ok(Math.hypot(g.x - 15, g.y - 13) < 1 && g.alpha === 1); run(s, 8);
    assert.deepEqual([b.x, b.y, b.alpha], [8, 15, 0], 'out of it, and gone'); assert.equal(g.alpha, 0);
});

test('one who falls stays down, a fall is over before anyone gets up from it, and a stage left early is finished at once', () => {
    const s = scene({ bear: { met: true }, gang: { sprite: 'madmanSprite', at: [6, 1], out: true } });
    s.open('a', { play: [[0, 'bear', 'fall'], [0, 'hero', 'fall'], [0.4, 'hero', 'rise'], [30, 'gang', 'come', [6, 1], 'hero']] });
    run(s, 1.2); assert.equal(s.get('bear').dying, DEATH.frames - 1); assert.ok(s.get('hero').rising, 'only now');
    run(s, 2); assert.equal(s.get('hero').dying, -1); assert.equal(s.get('gang').out, true);
    s.open('b', {}); assert.equal(s.get('gang').out, false); assert.equal(s.get('bear').dying, DEATH.frames - 1);
});

test("a cue timed from the words waits for them; and the party goes on from where the hero ended up", () => {
    const s = scene({ bear: { met: true } });
    s.open('a', { play: [['+0.5', 'hero', 'walk', [-2, 0]]] });
    for (let i = 0; i < 60; i++) s.update(1 / 30, false);
    assert.equal(s.ended(), null);
    run(s, 4); assert.deepEqual(s.ended(), { col: 8, row: 10, dir: 'LEFT' });
});

test("a shared encounter: the other players' characters stand beside the one it is about, in the same places on every screen, and one let in later joins them", () => {
    const a = scene({ bear: { met: true } }), b = scene({ bear: { met: true } }), at = (s) => [...s.actors.values()].filter((x) => x.party).map((x) => [x.name, x.col, x.row, x.dir]);
    a.join(2); b.join(1); b.join(2); b.join(2);
    assert.equal(at(a).length, 2);
    assert.deepEqual(at(a), at(b));
    const cells = [...a.actors.values()].map((x) => `${x.col},${x.row}`);
    assert.equal(new Set(cells).size, cells.length, 'nobody stands on anybody');
    for (const [, c, , dir] of at(a)) { assert.ok(c <= 10, 'not between them and the bear'); assert.equal(dir, 'RIGHT', 'they face it too'); }
});

test('an encounter on the map keeps its attributes on screen all through it, and draws every player in it', () => {
    const src = (f) => fs.readFileSync(new URL(`../../frontend/src/screens/encounter/${f}.js`, import.meta.url), 'utf8');
    assert.match(src('encounterRenderer'), /this\._foot = scene \? ease1\(this\._foot \|\| 0, scene\.map \? 1 : 0, 5\) : 1;/);
    assert.match(src('encounterRenderer'), /this\.drawAttributes\(ctx, ui, party\[0\], sceneAlpha \* this\._foot, attrCells\)/);
    assert.match(src('mapScene'), /if \(this\.host\.shared\) this\.staging\.join\(party\.length - 1\);/);
});

test('who backs away goes back to the tile they came from when it caught them, or stays where they stood', () => {
    const away = { scene: {}, play: [[0, 'hero', 'back', 'from'], [0.15, 'party', 'back', 'from']] };
    const a = scene({ bear: { met: true } }, { from: { col: 10, row: 11 }, trail: [{ col: 9, row: 10, dir: 'RIGHT' }] });
    a.open('back_away', away); run(a, 3);
    assert.deepEqual([a.ended().col, a.ended().row, a.backed], [10, 11, true]);
    const p = a.get('party1'); assert.ok(p.col !== 10 || p.row !== 11, 'nobody stands on anybody');
    const b = scene({ bear: { met: true } }); b.open('s', { play: [[0, 'hero', 'walk', [2, 0]]] }); run(b, 3); b.open('back_away', away); run(b, 3);
    assert.equal(b.ended(), null, 'back where they stood: nothing moves on the map');
});

test('nobody is walked past, or off the picture, by leaving: the scarecrow, the deer, the battlefield and the rest end where the player was', () => {
    for (const id of ['peculiar_scarecrow', 'wild_hunt', 'aftermath', 'arc_knight', 'amputator_garrick']) {
        const s = encounterDefinitions[id].stages.back_away; assert.ok(s, id);
        assert.deepEqual(s.play[0], [0, 'hero', 'back', 'from'], id);
    }
    const off = [];
    for (const [id, e] of Object.entries(encounterDefinitions)) for (const [k, s] of Object.entries(e.stages)) {
        const ends = (s.decisions || []).some((d) => (d.outcomes || []).some((o) => o.results.some((r) => r.type === 'END_ENCOUNTER')));
        if (ends && (s.play || []).some(([, who, , to]) => who === 'hero' && to === 'off')) off.push(`${id}.${k}`);
    }
    assert.deepEqual(off, []);
    const crow = encounterDefinitions.peculiar_scarecrow.stages.discovery;
    assert.match(crow.text, /^A scarecrow stands on a post/, 'the narrator says what it is');
    assert.ok(crow.decisions.some((d) => /Back away/.test(d.text) && d.type === 'skill_check'));
});

test('nobody is asked what to do without being told what they have come upon: every choice, and every find, has its words', () => {
    // (what is only watched on the way to the next words, `scene.auto`, may say nothing; so may the prologue, and a fight that has already begun)
    const QUIET = new Set(['prologue']), mute = [];
    for (const [id, e] of Object.entries(encounterDefinitions)) for (const [k, s] of Object.entries(e.stages)) {
        if (QUIET.has(id) || s.text) continue;
        const said = new Set((s.decisions || []).filter((d) => d.type !== 'switch_character').map((d) => d.text));
        const rolls = (s.decisions || []).some((d) => d.type === 'skill_check');
        if (said.size > 1 || rolls) mute.push(`${id}.${k}`);
    }
    assert.deepEqual(mute, []);
    assert.match(encounterDefinitions.aftermath.stages.aftermath.text, /^Your party stumbles upon an old battlefield/);
});

test('the dead of the battlefield are legionaries and madmen, nobody else', () => {
    const dead = Object.values(encounterDefinitions.aftermath.cast).filter((c) => c.dead);
    assert.deepEqual([...new Set(dead.map((c) => c.sprite))].sort(), ['legionaryPatrolSprite', 'madmanSprite']);
    assert.ok(dead.filter((c) => c.sprite === 'madmanSprite').length >= 3);
});

test('an encounter on the map ends there: the camera pans home, and who was only in the scene fades', () => {
    const player = { x: 320, y: 320, direction: 'RIGHT' }, world = { canMove: () => true, getObject: () => null };
    const scene = new MapScene({ world, player, followers: [], biomeAt: () => null, sheet: () => true }, { cast: { body: { sprite: 'madmanSprite', at: [4, 0], dead: true } } });
    for (let i = 0; i < 60; i++) scene.update(0.05, 'a', { play: [] }, [{ spriteOverworld: 'legionaryHeroSprite' }]);
    const from = scene.cam.x;
    assert.ok(from > player.x + 32, 'it looked at both of them');
    scene.leave([player]);
    assert.ok(scene.partFor(0.05, player.x, player.y));
    assert.ok(Math.abs(scene.cam.x - from) < 8, 'no jump');
    assert.deepEqual(scene.ghosts().map((e) => e.actor.name), ['body'], 'the hero is the map\'s own again');
    const faint = scene.ghosts()[0].alpha;
    scene.partFor(0.3, player.x, player.y);
    assert.ok(scene.ghosts()[0].alpha < faint);
    assert.equal(scene.partFor(2, player.x, player.y), false);
    assert.deepEqual([scene.cam.x, scene.cam.y, scene.ghosts().length], [player.x, player.y, 0]);
    const manager = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.match(manager, /encounterController\.map && !\(data && data\.travel\)\) this\._leaveEncounter\(run\)/, 'only the prologue, and a ride elsewhere, fade');
});

test('a night by the fire: the hours pass, and do their good, while the screen is dark', () => {
    const { stages } = encounterDefinitions.bonfire;
    for (const o of stages.discovery.decisions[0].successOutcomes) assert.deepEqual(o.results.map((r) => r.type), ['ADVANCE_STAGE'], 'nothing has passed before they lie down');
    for (const id of ['rest_success_loot', 'rest_success_normal']) {
        const rest = EncounterLogic.entryResults(stages[id]), at = (verb) => { const c = stages[id].play.find((q) => q[1] === 'screen' && q[2] === verb); return [c[0], c[3]]; };
        assert.deepEqual(rest.map((r) => r.type), ['MODIFY_VITALS', 'MODIFY_VITALS', 'ADVANCE_TIME'], id);
        const [dark, fades] = at('dark'), [light] = at('light');
        for (const r of rest) assert.ok(r.payload.at >= dark + fades && r.payload.at < light, `${id}: ${r.type} at ${r.payload.at}`);
    }
});

test('Osric has one portrait, and the mad of the prologue speak of HIM', () => {
    const pictures = Object.values(encounterDefinitions.amputator_osric.stages).filter((s) => s.image).map((s) => `${s.image.sheet}:${s.image.col}`);
    assert.equal(new Set(pictures).size, 1, [...new Set(pictures)].join(', '));
    const said = Object.values(encounterDefinitions.prologue.stages).map((s) => s.text).join(' ');
    assert.ok(!/magic say/i.test(said)); assert.match(said, /HE say do not worry! .*HE say must be done!/);
});

test('the disturbing sight: he is overpowered, not stoned from afar, and has something to say about every failed try at him', () => {
    const { stages } = encounterDefinitions.a_disturbing_sight, text = JSON.stringify(stages);
    assert.ok(!/"throw"|\brock\b/i.test(text));
    const tries = stages.discovery.decisions.filter((d) => d.type === 'skill_check'), at = (outcomes) => outcomes.map((o) => o.results.find((r) => r.type === 'ADVANCE_STAGE').payload.stageId);
    assert.equal(tries.length, 3);
    for (const id of [...tries.flatMap((d) => at(d.failureOutcomes)), 'enraged_lunatic']) assert.match(stages[id].text, /"[^"]+"/, `${id}: he speaks`);
    for (const id of at([...tries[1].successOutcomes, ...tries[1].failureOutcomes])) {
        assert.deepEqual(stages[id].play[0], [0, 'hero', 'walk', 'man'], `${id}: up to him`);
        assert.ok(stages[id].play.every((c) => !(c[1] === 'hero' && c[2] === 'back')), `${id}: never backwards`);
    }
    // overpowering him is a fight either way: with him hurt, or with the one who heard him call. No wolves, no second try
    const battle = (id) => stages[id].decisions[0].outcomes[0].results.find((r) => r.type === 'START_BATTLE').payload, fight = (id) => battle(id).enemies;
    assert.ok(!battle('enraged_lunatic').tableId && battle('enraged_lunatic').alone, 'hurt, he is alone; another comes when he calls');
    assert.deepEqual([at(tries[1].successOutcomes), at(tries[1].failureOutcomes)], [['enraged_lunatic'], ['calls_for_help']]);
    assert.ok(fight('enraged_lunatic').length === 1 && fight('enraged_lunatic')[0].startingHpPercent < 1);
    assert.deepEqual(fight('calls_for_help'), ['MAD_MAN', 'MAD_MAN']); assert.ok(stages.calls_for_help.play.some((c) => c[1] === 'pack1' && c[2] === 'come'));
    assert.ok(!/wolf/i.test(JSON.stringify(encounterDefinitions.a_disturbing_sight)));
});

test('the wounded dog lies on its side on the map as in its scene, and once it is on its feet it faces whoever helped it, from whichever side they came', () => {
    const dog = encounterDefinitions.wounded_mutt, on = MAP_OBJECTS.DOG_NPC.character;
    assert.ok(on.lying && on.facing === dog.cast.dog.facing && ['LEFT', 'RIGHT'].includes(on.facing) && dog.cast.dog.dead);
    for (const [col, row, dir] of [[7, 10, 'RIGHT'], [13, 10, 'LEFT'], [10, 7, 'DOWN'], [10, 13, 'UP']]) {
        const s = scene(dog.cast, { met: { col, row, w: 1, sprite: 'germanSheepherdSprite' } });
        s.open('discovery', dog.stages.discovery); for (let i = 0; i < 60; i++) s.update(0.05);
        assert.ok(s.get('dog').dying >= DEATH.down, 'lying');
        s.open('offer_help', dog.stages.offer_help); for (let i = 0; i < 80; i++) s.update(0.05);
        assert.deepEqual([s.get('dog').dying, s.get('dog').dir], [-1, dir]);
    }
});

test('the deer keeps its head at the grass through its scenes, and raises it once, only when something is up', () => {
    const { cast, stages } = encounterDefinitions.wild_hunt, met = { col: 13, row: 10, w: 1, sprite: 'deerSprite', facing: 'RIGHT' }, frames = (s, t) => { const out = []; for (let i = 0; i < t * 30; i++) { s.update(1 / 30); out.push(s.standing(s.get('deer'))); } return out; };
    const s = scene(cast, { met }); s.open('discovery', stages.discovery);
    assert.ok(frames(s, 40).every((f) => f >= 5), 'grazing, all the while the player thinks about it');
    assert.equal(s.standing(s.get('hero')), undefined, 'everyone else breathes as ever');
    s.open('deep_woods', stages.deep_woods); const f = frames(s, 12), up = f.lastIndexOf(0);
    assert.ok(up > 0 && f.slice(-150).every((x) => x >= 5), 'it walks on, looks up, and grazes again');
    for (let i = 1; i < f.length; i++) if (f[i] < 5 && f[i - 1] < 5) assert.ok(Math.abs(f[i] - f[i - 1]) <= 1, 'its head never snaps');
    const h = scene(cast, { met: { ...met, head: 0 } }); h.open('discovery', stages.discovery); const g = frames(h, 3);
    assert.ok(g[0] < 2 && g.at(-1) >= 5, 'met with its head up, it lowers it');
});

test('nothing is told of leaving the shopkeeper: the player is still in his house', () => {
    for (const [id, st] of Object.entries(encounterDefinitions.crazed_shopkeeper.stages)) for (const d of st.decisions) assert.ok(!d.customActionText, id);
});
