// In-game screenshots at fixed world spots, for checking art changes.
//
//   cd backend && PORT=3123 nohup node src/server.js --memory > /tmp/server.log 2>&1 &
//   node tools/art/shot.js <outPrefix> [seed] ['[["name",col,row],...]']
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
  const spots = await p.evaluate(async ([seed, spotsArg]) => {
    const { events } = await import('/shared/core/eventBus.js');
    const { OverworldController } = await import('/frontend/src/screens/overworld/overworldController.js');
    OverworldController.prototype.checkPatrolSight = function () { return false; }; OverworldController.prototype.checkEncounterZones = function () { return false; };
    const orig = OverworldController.prototype.update; OverworldController.prototype.update = function (...a) { window.__oc = this; return orig.apply(this, a); };
    const { CharacterCreatorLogic } = await import('/frontend/src/screens/characterCreator/characterCreatorLogic.js');
    events.emit('CHANGE_SCENE', { scene: 'character-creator' }); await new Promise(r => setTimeout(r, 1500)); const c = new CharacterCreatorLogic(); c.state.name = 'Test'; c.state.seed = seed; c.finalizeCharacter();
    events.emit('CHANGE_SCENE', { scene: 'overworld', data: { buildWorld: true } });
    for (let i = 0; i < 200 && !window.__oc; i++) { await new Promise(r => setTimeout(r, 500)); if (i % 16 === 15 && !window.__oc) events.emit('CHANGE_SCENE', { scene: 'overworld', data: { buildWorld: true } }); }
    await new Promise(r => setTimeout(r, 1500));
    const found = {}; const L = JSON.parse(spotsArg);
    for (const [n, c, r] of L) found[n] = { c, r };
    return found;
  }, [seed, process.argv[4] || DEFAULT_SPOTS]);
  console.log(JSON.stringify(spots));
  await p.waitForTimeout(9000);
  for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyX'); await p.waitForTimeout(400); }
  for (const [n, s] of Object.entries(spots)) {
    await p.evaluate(({ c, r }) => { window.__oc.warpTo(c, r); }, s);
    await p.waitForTimeout(1800);
    await p.keyboard.press('KeyX'); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}_${n}.png` });
  }
  console.log('errors:', errs.join('\n') || 'none');
  await b.close();
})();
