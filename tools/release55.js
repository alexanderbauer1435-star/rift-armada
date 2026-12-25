/* node tools/release55.js build/Rift-Armada-55.html
   Echte Schüsse in einem kontrollierten Gefecht, Pause und WebGL-Verlust. */
'use strict';
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

async function battle(browser, gfx) {
  const page = await browser.newPage({viewport: {width: 740, height: 360}, isMobile: true, hasTouch: true});
  page.setDefaultTimeout(150000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 180)); });
  await page.addInitScript(mode => {
    localStorage.setItem('ra.prefs', JSON.stringify({set: {gfx: mode, gfxUser: true, hints: false, vol: 0, mus: 0, lang: 'de'}, menu: {}}));
    // Die Testschleife bestimmt das Tempo. Vorladen und Oberfläche laufen normal.
    const raf = requestAnimationFrame;
    window.requestAnimationFrame = fn => fn.name === 'frame' ? 0 : raf(fn);
  }, gfx);
  await page.goto(pathToFileURL(process.argv[2] || 'build/rift-armada.html').href);
  await page.waitForFunction(() => typeof beginGame === 'function');
  await page.evaluate(() => {
    beginGame({map: 'expanse', seed: 7, pace: 'tactical', players: [
      {faction: 'alliance', human: true, team: 0}, {faction: 'mars', ai: 0, team: 1}
    ]}, 'skirmish');
  });
  await page.waitForFunction(() => UI.g && !UI.loading);
  const result = await page.evaluate(mode => {
    if (!!R.mode3d !== (mode === '3d')) throw Error('Grafikmodus beim Start');
    const g = UI.g;
    const a = addShip(g, 'archipelago', 0, 2150, 2220, -0.1);
    const m = addShip(g, 'olympus', 1, 2370, 2190, 3.04);
    // Ein beschädigtes Ziel verkürzt den Test. Abschuss und Treffer berechnet das Spiel.
    m.hull = 100; m.shield = 0;
    g.reveals.push({owner: 0, x: 2300, y: 2200, r: 800, until: 1000});
    updateVision(g);
    R.center(2260, 2200);
    for (const [s,t] of [[a,m],[m,a]]) execCmd(g, {t: 'attack', p: s.owner, u: [s.id], e: t.id});
    const events = {};
    let death = null;
    g.ev.length = 0;
    for (let i = 0; i < 600; i++) {
      stepGame(g);
      for (const e of g.ev) events[e.t] = (events[e.t] || 0) + 1;
      if (g.ev.length) { UI.consume(g.ev); R.consume(g.ev); g.ev.length = 0; }
      if (m.dead && death == null) death = i;
      if (i % 3 === 0 || death === i) R.frame(1, .1);
      if (death != null && i >= death + 100) break;
    }
    const before = [R.time, FX.list.length, g.tick];
    for (let i = 0; i < 8; i++) R.frame(.0001, 0);
    const after = [R.time, FX.list.length, g.tick];
    return {events, death, wreck: g.wrecks.some(w => w.id === m.id), before, after, tick: g.tick};
  }, gfx);
  console.log(gfx, result);
  assert(result.events.shot > 0 && result.events.die > 0 && result.death != null && result.wreck);
  assert.deepEqual(result.after, result.before);
  if (gfx === '3d') {
    await page.evaluate(() => RA3D._.S.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());
    await page.waitForFunction(() => !R.mode3d && !UI.loading);
    const state = await page.evaluate(() => {
      stepGame(UI.g); R.frame(1, .033); R.drawMini();
      return [UI.g.tick, R.cv3.hidden, !!saveNow()];
    });
    assert.deepEqual(state, [result.tick + 1, true, true]);
  }
  assert.deepEqual(errors, []);
  await page.close();
}
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    for (const mode of ['2d', '3d']) await battle(browser, mode);
    console.log('OK Gefecht, Wrack, Pause, Grafikwechsel und Speichern');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
