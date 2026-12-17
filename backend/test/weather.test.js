// backend/test/weather.test.js: `npm test`. The weather's own statuses in a fight (statusEffectDefinitions.js `weather: true`): fog and sandstorm spoil
// ranged attacks, a sandstorm strengthens wind and earth, snow strengthens ice and slows; and each is put back every round on anyone who lost it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WeatherDefinitions as W } from '../../shared/world/weatherDefinitions.js';
import { StatusEffectDefinitions as S } from '../../shared/abilities/statusEffectDefinitions.js';
import { StatusEffectFactory } from '../../shared/abilities/statusEffectFactory.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { reapplyWeather } from '../../shared/battle/battleState.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const holder = (...ids) => ({ statusEffects: ids.map(id => ({ id })) });

test('each weather has its own status, for the whole fight', () => {
    assert.equal(W.FOG.appliedStatusId, 'fogbound');
    assert.equal(W.SANDSTORM.appliedStatusId, 'sandblasted');
    assert.equal(W.BLIZZARD.appliedStatusId, 'snowbound');
    for (const w of [W.FOG, W.SANDSTORM, W.BLIZZARD]) {
        const s = S[w.appliedStatusId];
        assert.ok(s && s.weather && s.description && s.icon, w.id);
        assert.ok(w.appliedStatusCharges >= 99, `${w.id} lasts the fight`);
    }
});

test('fog and sandstorm: ranged physical attacks less accurate; melee and spells untouched', () => {
    const bow = A.loose_arrow, sword = A.slash;
    assert.equal(AbilitySystem.weatherAccuracy(bow, holder()), bow.accuracy);
    assert.equal(AbilitySystem.weatherAccuracy(bow, holder('fogbound')), Math.max(0.05, bow.accuracy - 0.3));
    assert.equal(AbilitySystem.weatherAccuracy(bow, holder('sandblasted')), Math.max(0.05, bow.accuracy - 0.3));
    assert.equal(AbilitySystem.weatherAccuracy(sword, holder('fogbound')), sword.accuracy ?? 1, 'a sword swing sees well enough');
    assert.equal(AbilitySystem.weatherAccuracy(A.gust, holder('fogbound')), A.gust.accuracy ?? 1, 'a spell is not an arrow');
    assert.equal(AbilitySystem.weatherAccuracy(bow, holder('snowbound')), bow.accuracy, 'snow does not blind');
});

test('sandstorm: wind and earth 25% stronger; snow: ice 25% stronger and 20% slower', () => {
    assert.equal(AbilitySystem.weatherDamage('wind', holder('sandblasted')), 1.25);
    assert.equal(AbilitySystem.weatherDamage('earth', holder('sandblasted')), 1.25);
    assert.equal(AbilitySystem.weatherDamage('fire', holder('sandblasted')), 1);
    assert.equal(AbilitySystem.weatherDamage('ice', holder('snowbound')), 1.25);
    assert.equal(AbilitySystem.weatherDamage('ice', holder()), 1);
    const man = quiet(() => new CombatantModel(EntityFactory.create('HUMANOID', { level: 1 }), 'party'));
    const before = man.stats.speed;
    quiet(() => man.applyStatusEffect(StatusEffectFactory.createEffect('snowbound', 99, man)));
    assert.ok(man.stats.speed < before, `slowed: ${before} -> ${man.stats.speed}`);
});

test('the weather is put back at the start of a round on anyone who lost it', () => {
    const a = quiet(() => new CombatantModel(EntityFactory.create('HUMANOID', { level: 1 }), 'party'));
    const b = quiet(() => new CombatantModel(EntityFactory.create('MAD_MAN', { level: 1 }), 'enemy'));
    const state = { weather: W.FOG, activeParty: [a], activeEnemies: [b] };
    assert.equal(quiet(() => reapplyWeather(state)), 2, 'neither had it');
    assert.ok(a.statusEffects.some(s => s.id === 'fogbound') && b.statusEffects.some(s => s.id === 'fogbound'));
    quiet(() => a.removeStatusEffect('fogbound'));
    assert.equal(quiet(() => reapplyWeather(state)), 1, 'cleansed: back again');
    assert.equal(quiet(() => reapplyWeather(state)), 0, 'never twice');
    assert.equal(reapplyWeather({ weather: W.CLEAR, activeParty: [a], activeEnemies: [] }), 0);
});
