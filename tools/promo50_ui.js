/* Update-Video Fassung 43 »Chronicles«: Standbilder der neuen Funktionen in 1920×1080 (960×540 mit doppelter Dichte,
   damit die Bedienung so groß ist wie auf dem Telefon) – Ausbildungsseite, drei Chroniken im Einsatz (Funkspruch,
   hervorgehobene Taste), Heimatwelten dreier Völker.
   node tools/promo50_ui.js build/rift-armada.html [train,chron,home] → tools/promo/u-train, u-chron, u-home */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html'), OUT = path.join(__dirname, 'promo'), ONLY = process.argv[3] || 'train,chron,home';
const dir = n => { const d = path.join(OUT, 'u-' + n); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; };
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = async () => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '3d', lang: 'en', vol: 0, mus: 0, gfxUser: true, qual: 'ultra', hints: false, dust: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
    await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(2000);
    await p.addStyleTag({ content: '#fpsBox, #hintCard, #toasts, #errHint, #perfHint, #vers { display: none !important; }' }); return p;
  };
  const shot = (p, f) => p.screenshot({ path: f, type: 'jpeg', quality: 93 });
  if (ONLY.includes('train')) {
    const p = await page(), d = dir('train');
    await p.click('#mTrain'); await p.waitForTimeout(800); await shot(p, path.join(d, '1.jpg'));
    await p.evaluate(() => openBrief('cL')); await p.waitForTimeout(800); await shot(p, path.join(d, '2.jpg')); await p.close();
  }
  if (ONLY.includes('chron')) {
    const d = dir('chron'); let k = 1;
    for (const [id, pick] of [['cA', 'aegis'], ['cM', 'spear'], ['cB', 'larva']]) {
      const p = await page();
      await p.evaluate(id => misStart(id), id);
      /* warten, bis der erste Funkspruch ausgeschrieben ist (ohne Grafikkarte läuft die Spielzeit langsam) */
      for (let i = 0; i < 40; i++) { await p.waitForTimeout(1500); if (await p.evaluate(() => UI.g.time > 7)) break; }
      await p.evaluate(pick => { const g = UI.g, own = g.ships.filter(u => u.owner === UI.me && !u.dead); let x = 0, y = 0; for (const u of own) { x += u.x; y += u.y; }
        R.cam.z = 1.15; R.center(x / own.length, y / own.length); const s = own.filter(u => u.type === pick); setSel(s.length ? [s[0]] : own.slice(0, 1)); }, pick);
      await p.waitForTimeout(2500);
      console.log(id, await p.evaluate(() => ({ t: Math.round(UI.g.time), sel: UI.sel.size })));
      await shot(p, path.join(d, k++ + '.jpg')); await p.close();
    }
  }
  if (ONLY.includes('home')) {
    const d = dir('home'); let k = 1;
    for (const fac of ['alliance', 'mars', 'legion']) {
      const p = await page();
      await p.evaluate(f => beginGame({ map: 'expanse', seed: 7, pace: 'tactical', players: [{ faction: f, human: true, team: 0 }, { faction: f === 'mars' ? 'alliance' : 'mars', ai: 0, team: 1 }] }, 'skirmish'), fac);
      await p.waitForTimeout(4000);
      await p.evaluate(() => { const c = R.cam, cx = c.x + R.cssW / c.z / 2, cy = c.y + R.cssH / c.z / 2; c.z *= 0.5; R.center(cx, cy); }); await p.waitForTimeout(1200);
      await shot(p, path.join(d, k++ + '.jpg')); await p.close();
    }
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
