// In-game screenshots at fixed world spots, for checking art changes.
//
//   cd backend && PORT=3123 nohup node src/server.js --memory > /tmp/server.log 2>&1 &
//   node tools/art/shot.js <outPrefix> [seed] ['[["name",col,row],...]']
//   a spot can also be ["name","find:<OBJECT_TYPE>"]: the nearest such map object to the start (searched SHOT_RADIUS, default 300, tiles around it),
//   shot from 3 rows below its foot, e.g. '[["craft","find:CRAFTING_HOUSE"],["stable","find:STABLE"]]'; or ["name","biome:DESERT"]: the
//   nearest cell well inside that biome (searched 4 x SHOT_RADIUS tiles around)
//   or ["name","site:SAND_CASTLE"]: the nearest region-picked site of that object
//   SHOT_WAIT (ms, default 1800) is the wait after each warp; SHOT_WEATHER (e.g. SANDSTORM) sets that weather first
//
// Starts an offline game with a fixed seed, turns off encounters and patrols, warps to each spot and saves
// <outPrefix>_<name>.png (1600x900). With no spots given it shoots the plains spots used for the plains art.
// Page errors are printed at the end ("errors: none" is a clean run).
const { chromium } = require('playwright');
const DEFAULT_SPOTS = '[["v1",95,-379],["v0",110,-114],["wild",-5,3]]';
(async () => {
  const out = process.argv[2], seed = process.argv[3] || '1000';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:3123/frontend/src/index.html');
  await p.evaluate(() => { localStorage.setItem('shackle-breaker:graphics', 'full'); localStorage.setItem('shackle-breaker:tips', JSON.stringify(['overworld','encounter','battle','party','character_summary','level_up','journal','world_map','shop','workshop','saves','settings'])); }); await p.reload();
  const g = p.getByText("DON'T SHOW AGAIN", { exact: false }); if (await g.count()) await g.first().click().catch(() => {});
  await p.getByText('Play offline').click(); await p.waitForTimeout(2000);
  const spots = await p.evaluate(async ([seed, spotsArg, R, W]) => {
    const { events } = await import('/shared/core/eventBus.js');
    const { OverworldController } = await import('/frontend/src/screens/overworld/overworldController.js');
    OverworldController.prototype.checkPatrolSight = function () { return false; }; OverworldController.prototype.checkEncounterZones = function () { return false; };
    const orig = OverworldController.prototype.update; OverworldController.prototype.update = function (...a) { window.__oc = this; return orig.apply(this, a); };
    const { CharacterCreatorLogic } = await import('/frontend/src/screens/characterCreator/characterCreatorLogic.js');
    events.emit('CHANGE_SCENE', { scene: 'character-creator' }); await new Promise(r => setTimeout(r, 1500)); const c = new CharacterCreatorLogic(); c.state.name = 'Test'; c.state.seed = seed; c.finalizeCharacter();
    events.emit('CHANGE_SCENE', { scene: 'overworld', data: { buildWorld: true } });
    for (let i = 0; i < 200 && !window.__oc; i++) { await new Promise(r => setTimeout(r, 500)); if (i % 16 === 15 && !window.__oc) events.emit('CHANGE_SCENE', { scene: 'overworld', data: { buildWorld: true } }); }
    await new Promise(r => setTimeout(r, 1500));
    if (W) { const { gameState } = await import('/shared/core/gameState.js'); const { WeatherFactory } = await import('/shared/world/weatherFactory.js'); gameState.world.currentWeather = WeatherFactory.createWeather(W); }
    const found = {}; const L = JSON.parse(spotsArg);
    const wm = window.__oc.worldManager, T = window.__oc.config.TILE_SIZE, p0 = { c: Math.round(window.__oc.player.x / T), r: Math.round(window.__oc.player.y / T) };
    const typeOf = o => o && (o.type || o.id || o.key);
    for (const [n, c, r] of L) {
      if (typeof c === 'string' && c.startsWith('biome:')) {        // the nearest cell of that biome, 6 cells in from its edge (searched every 4 cells)
        const id = c.slice(6), inB = (cc, rr) => wm.getBiomeAt(cc, rr).id === id;
        for (let d = 0; d <= R * 4 && !found[n]; d += 4)
          for (let dc = -d; dc <= d && !found[n]; dc += 4) for (const dr of (Math.abs(dc) === d ? [...Array(d / 2 + 1).keys()].map(i => i * 4 - d) : [-d, d])) {
            const cc = p0.c + dc, rr = p0.r + dr;
            if (inB(cc, rr) && inB(cc + 6, rr) && inB(cc - 6, rr) && inB(cc, rr + 6) && inB(cc, rr - 6)) { found[n] = { c: cc, r: rr }; break; }
          }
        if (!found[n]) console.log('no ' + id + ' within ' + R * 4 + ' tiles');
        continue;
      }
      if (typeof c === 'string' && c.startsWith('site:')) {         // a region-picked site (the sand castle): the nearest region within 4 x SHOT_RADIUS that has one
        const id = c.slice(5); let best = null, bd = Infinity;
        for (let dc = -R * 4; dc <= R * 4; dc += 16) for (let dr = -R * 4; dr <= R * 4; dr += 16) {
          const cc = p0.c + dc, rr = p0.r + dr, bio = wm.getBiomeAt(cc, rr), rules = (bio.mapObjects && bio.mapObjects._ANYWHERE) || [];
          rules.forEach((rule, i) => { if (rule.id !== id || !rule.region) return;
            const at = wm._regionSite(rule, i, Math.floor(cc / rule.region), Math.floor(rr / rule.region), bio.id);
            if (at && Math.hypot(at[0] - p0.c, at[1] - p0.r) < bd) { bd = Math.hypot(at[0] - p0.c, at[1] - p0.r); best = { c: at[0], r: at[1] + 3 }; } });
        }
        if (best) found[n] = best; else console.log('no ' + id + ' site within ' + R * 4 + ' tiles');
        continue;
      }
      if (typeof c !== 'string' || !c.startsWith('find:')) { found[n] = { c, r }; continue; }
      const want = c.slice(5); let best = null;
      for (let d = 0; d <= R && !best; d++)                       // rings outwards from the start
        for (let dc = -d; dc <= d && !best; dc++) for (const dr of (Math.abs(dc) === d ? [...Array(2 * d + 1).keys()].map(i => i - d) : [-d, d])) {
          const o = wm.getObjectAt(p0.c + dc, p0.r + dr); if (typeOf(o) === want) { best = { c: p0.c + dc, r: p0.r + dr + 3 }; break; }
        }
      if (best) found[n] = best; else console.log('not found within ' + R + ' tiles: ' + want);
    }
    return found;
  }, [seed, process.argv[4] || DEFAULT_SPOTS, +(process.env.SHOT_RADIUS || 300), process.env.SHOT_WEATHER || '']);
  console.log(JSON.stringify(spots));
  await p.waitForTimeout(9000);
  for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyX'); await p.waitForTimeout(400); }
  for (const [n, s] of Object.entries(spots)) {
    await p.evaluate(async ([{ c, r }, w]) => {                  // SHOT_WEATHER=SANDSTORM etc.: that weather for the shot (shows weather-only objects)
      if (w) { const { gameState } = await import('/shared/core/gameState.js'); const { WeatherFactory } = await import('/shared/world/weatherFactory.js'); gameState.world.currentWeather = WeatherFactory.createWeather(w); }
      window.__oc.warpTo(c, r);
    }, [s, process.env.SHOT_WEATHER || '']);
    await p.waitForTimeout(+(process.env.SHOT_WAIT||1800));
    await p.keyboard.press('KeyX'); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}_${n}.png` });
  }
  console.log('errors:', errs.join('\n') || 'none');
  await b.close();
})();
