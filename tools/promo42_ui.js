/* Release-Trailer (Fassung 42): Aufnahmen der neuen Funktionen in 1920×1080 – Flottenkodex (drehendes Modell, drei
   Völker), Fotomodus (drei Bilder mit der Umlaufkamera des Spiels, wie der Spieler sie aufnimmt), Siegkarte.
   node tools/promo42_ui.js build/rift-armada.html → tools/promo/u-codex/*.jpg, u-photo/*.jpg, u-card/card.png */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html'), OUT = path.join(__dirname, 'promo'), ONLY = process.argv[3] || 'codex,photo,card';
const dir = n => { const d = path.join(OUT, 'u-' + n); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = async () => {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '3d', lang: 'en', vol: 0, mus: 0, gfxUser: true, qual: 'ultra', lod: 'full', hints: false, dust: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
    await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(2500); return p;
  };
  /* ---- Kodex: je Schiff ein Bild der Oberfläche (ohne Modell) und das Modell Bild für Bild als PNG mit Alpha ---- */
  if (ONLY.includes('codex')) {
    const p = await page(), d = dir('codex');
    await p.addStyleTag({ content: '.cxWin { width: 1560px !important; height: 940px !important; font-size: 21px !important; } #cxViewWrap { height: 430px !important; } #menu { filter: blur(3px) brightness(0.55); }' });
    await p.evaluate(() => { const dd = progLoad(); dd.ships = {}; for (const id in SHIPS) if ((id.charCodeAt(0) + id.length) % 5) dd.ships[id] = { b: 3 + (id.length * 7) % 20, l: (id.length * 3) % 9, k: (id.length * 5) % 30 }; progSave(); cxOpen('alliance', 'archipelago'); });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { cancelAnimationFrame(CX.raf); window.requestAnimationFrame = () => 0; document.getElementById('view3d').style.display = 'none'; });
    const plan = [['alliance', 'archipelago', 44], ['legion', 'sovereign', 44], ['brood', 'leviathan', 44]], rects = [];
    for (let s = 0; s < plan.length; s++) {
      const [f, id, n] = plan[s];
      const r = await p.evaluate(([f, id]) => { CX.f = f; cxTabs(); cxList(); cxPick(id); const it = document.querySelector('.cxItem.on'); if (it) it.scrollIntoView({ block: 'center' });
        const w = document.getElementById('cxViewWrap').getBoundingClientRect(); CX.pv.size(Math.round(w.width), Math.round(w.height), 1); document.getElementById('cxView').style.visibility = 'hidden'; return { x: Math.round(w.left), y: Math.round(w.top), w: Math.round(w.width), h: Math.round(w.height) }; }, [f, id]);
      await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(d, 'bg' + s + '.jpg'), type: 'jpeg', quality: 93 }); rects.push(r);
      for (let i = 0; i < n; i++) {
        const url = await p.evaluate(i => { const yaw = 0.5 + i * 0.035; CX.pv.draw(i / 30, yaw, 0.38); return document.getElementById('cxView').toDataURL('image/png'); }, i);
        fs.writeFileSync(path.join(d, s + '_' + String(i).padStart(3, '0') + '.png'), Buffer.from(url.split(',')[1], 'base64'));
      }
    }
    fs.writeFileSync(path.join(d, 'rects.json'), JSON.stringify({ rects, plan }));
    console.log('codex', rects); await p.close();
  }
  /* ---- Fotomodus ---- */
  if (ONLY.includes('photo')) {
    const p = await page(), d = dir('photo');
    await p.evaluate(() => beginGame({ map: 'expanse', seed: 7, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }, { faction: 'brood', ai: 0, team: 2 }] }, 'skirmish'));
    await p.waitForTimeout(3500);
    await p.evaluate(() => {
      const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true; for (const u of g.ships.slice()) removeShip(g, u);
      for (let i = 0; i < g.players[me].explored.length; i++) g.players[me].explored[i] = 1; g.reveals.push({ x: 2000, y: 2000, r: 99999, owner: me, until: 1e9 });
      const put = (o, list, x, y, a) => list.map(([id, dx, dy]) => addShip(g, id, o, x + Math.cos(a) * dx - Math.sin(a) * dy, y + Math.sin(a) * dx + Math.cos(a) * dy, a));
      const cx = 1300, cy = 3300;
      const A = put(0, [['archipelago', 0, 0], ['bulwark', 10, 120], ['bulwark', 10, -120], ['aegis', -50, 230], ['haven', -90, -220], ['lancer', 60, 60], ['lancer', 60, -60], ['wren', 90, 170]], cx, cy, 0);
      const M = put(1, [['olympus', 0, 0], ['hammer', 0, 130], ['hammer', 0, -130], ['spear', 30, 240], ['spear', 30, -240], ['hedgehog', 60, 70]], cx + 360, cy, Math.PI);
      const B = put(2, [['leviathan', 0, 0], ['ravager', 40, -60], ['ravager', 40, 60], ['swarm', 80, 0], ['spitter', 20, 120]], cx + 200, cy + 330, -Math.PI / 2);
      for (const u of A.concat(M, B)) { u.hullMax *= 8; u.hull = u.hullMax; u.o = { t: 'hold' }; }
      window.__C = { x: cx + 180, y: cy + 60 }; R.cam.z = 1.6; R.center(__C.x, __C.y); UI.speed = 0.7;
    });
    await p.waitForTimeout(6000);
    const shots = [[28, 44, 2.4, 40, 0], [-40, 40, 2.4, 60, 120], [70, 50, 2.0, -20, 60]];
    for (let i = 0; i < shots.length; i++) {
      const [yaw, tilt, z, dx, dy] = shots[i];
      await p.evaluate(() => { setPaused(false); });
      await p.waitForTimeout(i ? 1800 : 100);
      const url = await p.evaluate(([yaw, tilt, z, dx, dy]) => new Promise(res => {
        if (!PH.on) phEnter(); R.cam.z = z; R.center(__C.x + dx, __C.y + dy);
        const y = document.getElementById('phYaw'); y.value = yaw; y.dispatchEvent(new Event('input'));
        const t = document.getElementById('phTilt'); t.value = tilt; t.dispatchEvent(new Event('input'));
        setTimeout(() => phShot(cv => res(cv.toDataURL('image/jpeg', 0.94))), 700);
      }), [yaw, tilt, z, dx, dy]);
      fs.writeFileSync(path.join(d, (i + 1) + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
      await p.evaluate(() => { phExit(); });
    }
    console.log('photo', shots.length); await p.close();
  }
  /* ---- Siegkarte ---- */
  if (ONLY.includes('card')) {
    const p = await page(), d = dir('card');
    await p.evaluate(() => beginGame({ map: 'expanse', seed: 3, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'));
    await p.waitForTimeout(2500);
    const url = await p.evaluate(() => { const P = UI.P, g = UI.g; g.time = 18 * 60 + 42; P.stats.kills = 37; P.stats.lost = 9; P.stats.razed = 6; P.ace = { id: 1, type: 'haven', nm: 'Lantern', nk: 14, rank: 2 }; cardSet(true, { sub: 'The Alliance · Victory over the Martian Republic' }); return cardMake().toDataURL('image/png'); });
    fs.writeFileSync(path.join(d, 'card.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('card'); await p.close();
  }
  await b.close();
})();
