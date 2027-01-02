// backend/test/bossphases.test.js: `npm test`. A boss that gets up again (shared/battle/bossPhases.js): struck down with a phase left it is not slain,
// it plays its change out and fights on as its next phase says; Darius is the first of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { events } from '../../shared/core/eventBus.js';
import { gameState } from '../../shared/core/gameState.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ENTITY_DEFINITIONS as E } from '../../shared/characters/entityDefinitions.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { StatusEffectDefinitions as ST } from '../../shared/abilities/statusEffectDefinitions.js';
import { StatusEffectFactory } from '../../shared/abilities/statusEffectFactory.js';
import { BattleAnimationDefinitions as AN } from '../../shared/battle/animation/battleAnimationDefinition.js';
import { PHASE, TURN_TYPES } from '../../shared/battle/battleConstants.js';
import { registerDeath } from '../../shared/battle/battleState.js';
import { queueDeath, queueSlaughter } from '../../shared/battle/battleQueue.js';
import { nextPhaseOf, applyPhase } from '../../shared/battle/bossPhases.js';
import { BattleController } from '../../frontend/src/screens/battle/battleController.js';
import { serializeEntity, hydrateEntity } from '../../frontend/src/engine/saveManager.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const battle = (enemies) => quiet(() => {
    gameState.party.members = [EntityFactory.create('LEGIONARY', 12), EntityFactory.create('LEGIONARY', 12)];
    const bc = new BattleController({}, { TILE_SIZE: 64 }, {});
    bc.start(enemies, { maxActive: 3 });
    for (let i = 0; i < 60 && bc.state.phase !== PHASE.SELECT_ACTION; i++) bc.update(0.5);
    return bc;
});
const fell = (bc, c) => { c.originalEntity.hp = 0; registerDeath(bc.state, bc.state.partyRoster[0], c); queueDeath(bc.state, c, bc.state.partyRoster[0]); };
/* plays the queue out (no enemy turns of its own); returns the animations seen, in order, with whether the boss was still to be seen */
const play = (bc, seconds = 30) => quiet(() => {
    const seen = [];
    bc.state.phase = PHASE.RESOLVE; bc.timer = 99;
    let last = null;
    for (let t = 0; t < seconds && bc.state.turnQueue.length + (bc.state.activeAnimation ? 1 : 0); t += 0.1) {
        bc.update(0.1);
        const a = bc.state.activeAnimation;
        if (a && a !== last) seen.push({ id: a.id, actor: a.actor, message: bc.state.message, transition: a.transition || null });
        last = a;
    }
    return seen;
});

test('Darius struck down the first time is not slain: no kill, no dust; he speaks, and gets up angrier, whole again, with other moves', () => {
    const bc = battle([EntityFactory.create('DARIUS_THE_GROVELER', 10)]);
    const d = bc.state.enemyRoster[0], kills = [], onKill = (k) => kills.push(k.enemyId);
    events.on('ENEMY_KILLED', onKill);
    const before = { maxHp: d.maxHp, speed: d.stats.speed };
    d.applyStatusEffect(StatusEffectFactory.createEffect('poison', null, bc.state.partyRoster[0]));
    bc.state.turnQueue = [{ type: TURN_TYPES.EXECUTE_ACTION, actor: d, action: d.abilities[0], target: bc.state.partyRoster[0] }];
    fell(bc, d);
    assert.ok(!bc.state.turnQueue.some(t => t.type === TURN_TYPES.EXECUTE_ACTION), 'whatever he was about to do is off');
    assert.ok(!(bc.state.battleLedger || []).some(e => e.type === 'KILL' || e.type === 'DEATH'), 'nobody has killed him yet');
    const seen = play(bc);
    assert.deepEqual(seen.map(s => s.id), ['phase_fall', 'phase_line', 'phase_gather', 'phase_rise']);
    assert.match(seen[1].message, /knees/);
    assert.equal(seen[3].transition.sprite, 'dariusRageRise', 'he is seen getting up');
    assert.equal(kills.length, 0);
    assert.equal(d.name, 'Darius the Unbowed');
    assert.equal(d.hp, d.maxHp);
    assert.ok(d.maxHp < before.maxHp && d.stats.speed > before.speed);
    assert.deepEqual([d.spritePortrait, d.frameSize], ['dariusRagePortrait', 288]);
    const ids = d.abilities.map(a => a.id);
    for (const id of ['wild_swing', 'soul_harvest', 'drain_life', 'arcane_blast', 'earthquake']) assert.ok(ids.includes(id), id);
    for (const id of ['cleanse', 'bless']) assert.ok(!ids.includes(id), id);
    assert.deepEqual(d.statusEffects.map(s => s.id), ['enraged'], 'the poison is off him, the anger is on');

    fell(bc, d);
    const end = play(bc);
    assert.ok(end.some(s => s.id === 'faint'), 'the second time he comes apart');
    assert.deepEqual(kills, ['DARIUS_THE_GROVELER'], 'and the quest hears of it, once');
    events.off('ENEMY_KILLED', onKill);
});

test('the blow that fells it is spent: the rest of it does not land on a boss that is changing, but what was meant for the others does', () => {
    const bc = battle([EntityFactory.create('DARIUS_THE_GROVELER', 10), EntityFactory.create('MAD_MAN', 3)]);
    const [d, m] = bc.state.enemyRoster, hero = bc.state.partyRoster[0];
    const more = (t) => ({ type: TURN_TYPES.APPLY_ABILITY_EFFECTS, actor: hero, action: hero.abilities[0], target: t, targets: [t] });
    bc.state.turnQueue = [more(d), more(m), more(d)];
    fell(bc, d);
    assert.deepEqual(bc.state.turnQueue.filter(t => t.type === TURN_TYPES.APPLY_ABILITY_EFFECTS).map(t => t.target), [m]);
    fell(bc, d);
    assert.equal(bc.state.turnQueue.filter(t => t.type === TURN_TYPES.PHASE_CHANGE).length, 1, 'never twice');
});

test('a phase can turn it into another creature altogether, at its level, with what the phase says on top; the first one counts as slain at the end', () => {
    const boss = EntityFactory.create('MAD_MAN', 9);
    boss.state.phases = [{ entityId: 'SLAG_FIEND', name: 'What Was Inside', restore: { hp: 0.5 }, abilities: { add: ['howl'] }, statusEffects: [{ id: 'fortified', duration: 9 }], bgm: 'x_track' }, { says: ['One.', 'Two.'] }];
    const bc = battle([boss]), c = bc.state.enemyRoster[0], kills = [], music = [], onKill = (k) => kills.push(k.enemyId), onMusic = (m) => music.push(m.id);
    events.on('ENEMY_KILLED', onKill); events.on('BATTLE_MUSIC', onMusic);
    fell(bc, c); play(bc);
    assert.equal(c.templateId, 'SLAG_FIEND');
    assert.equal(c.name, 'What Was Inside');
    assert.equal(c.originalEntity.level, 9);
    assert.equal(c.hp, Math.round(c.maxHp * 0.5));
    assert.ok(c.abilities.some(a => a.id === 'howl'));
    assert.ok(c.statusEffects.some(s => s.id === 'fortified'));
    assert.deepEqual(music, ['x_track']);
    assert.ok(nextPhaseOf(c), 'one more to go');
    fell(bc, c);
    assert.equal(play(bc).filter(s => s.id === 'phase_line').length, 2);
    assert.equal(nextPhaseOf(c), null);
    fell(bc, c); play(bc);
    assert.deepEqual(kills.sort(), ['MAD_MAN', 'SLAG_FIEND']);
    events.off('ENEMY_KILLED', onKill); events.off('BATTLE_MUSIC', onMusic);
});

test('the phase is in the boss itself: a player let into a shared fight finds it as it stands; fewer players, a smaller share of its health in every phase', () => {
    const e = EntityFactory.create('DARIUS_THE_GROVELER', 10);
    const bc = battle([e]), c = bc.state.enemyRoster[0];
    c.originalEntity.hp = 0; applyPhase(bc.state, c);
    const back = hydrateEntity(JSON.parse(JSON.stringify(serializeEntity(c.originalEntity))));
    assert.deepEqual([back.name, back.state.phase, back.state.spritePortrait, back.maxHp], [c.name, 1, 'dariusRagePortrait', c.maxHp]);
    assert.ok(back.abilities.some(a => a.id === 'wild_swing') && !back.abilities.some(a => a.id === 'bless'));
    const alone = EntityFactory.create('DARIUS_THE_GROVELER', 10); alone.state.bossShare = 0.5;
    const bc2 = battle([alone]), c2 = bc2.state.enemyRoster[0];
    c2.originalEntity.hp = 0; applyPhase(bc2.state, c2);
    assert.ok(Math.abs(c2.maxHp - c.maxHp / 2) <= 1, `${c2.maxHp} of ${c.maxHp}`);
    assert.equal(c2.hp, c2.maxHp);
});

test('/kill ends a boss for good; the party and ordinary enemies simply die', () => {
    const bc = battle([EntityFactory.create('DARIUS_THE_GROVELER', 10)]);
    quiet(() => queueSlaughter(bc.state));
    assert.ok(!bc.state.turnQueue.some(t => t.type === TURN_TYPES.PHASE_CHANGE));
    assert.equal(nextPhaseOf(battle([EntityFactory.create('MAD_MAN', 3)]).state.enemyRoster[0]), null);
});

test('every phase written down is playable: its moves, statuses, animations, art and creature exist, and its sheets hold the frames it names', () => {
    const main = readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const png = (key) => {
        const m = main.match(new RegExp(`\\b${key}\\s*:\\s*'([^']+)'`));
        assert.ok(m, `${key} is registered`);
        const file = new URL('../../frontend/src/' + m[1], import.meta.url);
        assert.ok(existsSync(file), m[1]);
        const b = readFileSync(file);
        return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    };
    let count = 0;
    for (const [id, d] of Object.entries(E)) for (const p of d.phases || []) {
        count++;
        assert.ok((d.tags || []).includes('BOSS'), `${id} is a boss`);
        for (const a of Array.isArray(p.abilities) ? p.abilities : p.abilities?.add || []) assert.ok(A[a], `${id}: ${a}`);
        for (const s of p.statusEffects || []) assert.ok(ST[s.id], `${id}: ${s.id}`);
        for (const a of [p.fallAnimation || 'phase_fall', p.gatherAnimation || 'phase_gather', p.riseAnimation || 'phase_rise']) assert.ok(AN[a], a);
        if (p.entityId) assert.ok(E[p.entityId]);
        if (p.spritePortrait) { const i = png(p.spritePortrait), n = p.battlePortraitFramesFront || 32; assert.ok(i.w >= Math.min(16, n) * p.frameSize && i.h >= Math.ceil(n / 16) * p.frameSize, p.spritePortrait); }
        if (p.transition) { const i = png(p.transition.sprite); assert.equal(i.w, p.transition.frames * p.transition.frameSize); assert.equal(i.h, p.transition.frameSize); }
    }
    assert.ok(count >= 1);
});
