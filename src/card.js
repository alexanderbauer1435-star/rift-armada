/* ===== card.js ===== (Fassung 39)
   SIEGKARTE – nach einem Sieg (Gefecht, Einsatz, Tageseinsatz, Mission) ein Bild zum Teilen: Titel, Volk und Spielzeit,
   Abschüsse, Verluste, zerstörte Stationen, das beste Schiff der Partie (Name, Rang, Abschüsse) groß im Bild, Sterne
   und Serie beim Tageseinsatz, unten ein QR-Code zur Store-Seite. Hochformat 1080 × 1350 (passt in die üblichen
   Netzwerke). Teilen: in der App über Filesystem (Bild im Cache) und das Share-Plugin ins Android-Teilen-Menü, im
   Browser über navigator.share mit Datei, sonst als Download. Es wird nichts hochgeladen – das Bild verlässt das Gerät
   nur, wenn der Spieler es selbst teilt. */
'use strict';
const CARD = { url: 'https://play.google.com/store/apps/details?id=com.riftarmada.game', cv: null, data: null };
/* Daten fürs Bild, gesetzt am Ende der Partie (showEnd / misShowEnd) */
function cardSet(won, extra) {
  const g = UI.g, P = UI.P; CARD.data = null; CARD.cv = null;
  const b = $('eShare'); if (b) b.hidden = !won;
  if (!won || !g || !P) return;
  CARD.data = Object.assign({ faction: P.faction, time: g.time, kills: P.stats.kills | 0, lost: P.stats.lost | 0, razed: P.stats.razed | 0, built: P.stats.built | 0, ace: P.ace ? Object.assign({}, P.ace) : null, title: L('Sieg') }, extra || {});
}
/* Sternenhimmel und Nebel in Volksfarbe, Startwert aus der Spielzeit (gleiche Partie → gleiches Bild) */
function cardSky(x, W, H, col, seed) {
  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#03050c'); bg.addColorStop(0.55, '#070b18'); bg.addColorStop(1, '#02030a');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  let s = (seed | 0) + 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { const cx = W * (0.15 + rnd() * 0.7), cy = H * (0.2 + rnd() * 0.5), r = 260 + rnd() * 420, gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, hexA(i % 2 ? '#8fb8ff' : col, 0.16)); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, H); }
  for (let i = 0; i < 520; i++) { const r = rnd(), a = 0.25 + rnd() * 0.75; x.fillStyle = 'rgba(' + (200 + rnd() * 55 | 0) + ',' + (210 + rnd() * 45 | 0) + ',255,' + a.toFixed(2) + ')'; x.fillRect(rnd() * W, rnd() * H, r > 0.97 ? 3 : r > 0.85 ? 2 : 1, r > 0.97 ? 3 : r > 0.85 ? 2 : 1); }
  x.globalCompositeOperation = 'source-over';
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function cardMake() {
  const D = CARD.data; if (!D) return null;
  if (D.streak === -1) D.streak = typeof progStreak === 'function' ? progStreak() : 0;   /* Serie erst nach der Auswertung (progress.js) */
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), F = FACTIONS[D.faction] || FACTIONS.alliance, col = F.team, gold = '#ffd27a';
  cardSky(x, W, H, col, Math.round(D.time * 10));
  /* bestes Schiff groß, leicht schräg, mit Lichthof */
  const type = D.ace && SHIPS[D.ace.type] ? D.ace.type : cardHero(D.faction);
  try {
    const sp = shipSprite(type, SHIPS[type].f, col, 3), k = Math.min(2.6, 820 / Math.max(sp.width, 1));
    x.save(); x.translate(W / 2, 560); const gl = x.createRadialGradient(0, 0, 0, 0, 0, 430); gl.addColorStop(0, hexA(col, 0.28)); gl.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gl; x.fillRect(-540, -440, 1080, 880);
    x.rotate(-0.42); x.shadowColor = hexA(col, 0.6); x.shadowBlur = 40; x.drawImage(sp, -sp.width * k / 2, -sp.height * k / 2, sp.width * k, sp.height * k); x.restore();
  } catch (e) { /* ohne Schiffsbild */ }
  const T = (s, px, y, c, w, al) => { x.font = (w || 700) + ' ' + px + 'px ' + FONT; x.fillStyle = c || '#fff'; x.textAlign = al || 'center'; x.fillText(s, W / 2, y); };
  x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 18;
  x.letterSpacing = '12px'; T('RIFT ARMADA', 40, 92, 'rgba(220,235,255,0.85)', 600); x.letterSpacing = '0px';
  T(D.title.toUpperCase(), 132, 230, gold, 800);
  T(D.sub || L(F.name), 44, 292, 'rgba(230,240,255,0.92)', 600);
  if (D.stars !== undefined) T('★'.repeat(D.stars) + '☆'.repeat(Math.max(0, 3 - D.stars)), 64, 362, gold, 700);
  /* Name des besten Schiffs */
  if (D.ace) {
    const nm = L(SHIPS[D.ace.type] ? SHIPS[D.ace.type].name : '') + (D.ace.nm ? ' ' + qt(L(D.ace.nm)) : '');
    T(L('Bestes Schiff'), 32, 860, 'rgba(200,215,240,0.8)', 600);
    T(nm, 58, 922, '#fff', 700);
    T((D.ace.rank ? '★'.repeat(D.ace.rank) + ' ' + L(RANK_NAMES[D.ace.rank]) + ' · ' : '') + L('{0} Abschüsse', D.ace.nk), 36, 972, gold, 600);
  }
  /* Werte */
  const cells = [[clock(D.time), L('Spielzeit')], [D.kills, L('Abschüsse')], [D.lost, L('Verluste')], [D.razed, L('Stationen zerstört')]];
  if (D.streak) cells[3] = [D.streak, L('Serie')];
  x.shadowBlur = 0;
  cells.forEach((c, i) => {
    const cx = 153 + i * 258, y = 1040; x.fillStyle = 'rgba(10,18,36,0.72)'; x.strokeStyle = hexA(col, 0.55); x.lineWidth = 2;
    cardRound(x, cx - 114, y, 228, 128, 14); x.fill(); x.stroke();
    x.font = '700 54px ' + FONT; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(String(c[0]), cx, y + 64);
    x.font = '600 26px ' + FONT; x.fillStyle = 'rgba(200,215,240,0.85)'; x.fillText(c[1], cx, y + 104);
  });
  /* Fußzeile mit QR-Code zur Store-Seite */
  try {
    const qc = document.createElement('canvas'); qrDraw(qc, qrMake(CARD.url, 'M'), 150);
    x.fillStyle = '#fff'; cardRound(x, 60, 1196, 128, 128, 10); x.fill(); x.imageSmoothingEnabled = false; x.drawImage(qc, 64, 1200, 120, 120); x.imageSmoothingEnabled = true;
  } catch (e) { /* ohne QR */ }
  x.textAlign = 'left'; x.font = '700 40px ' + FONT; x.fillStyle = '#fff'; x.fillText(L('Rift Armada – jetzt bei Google Play'), 214, 1250);
  x.font = '500 28px ' + FONT; x.fillStyle = 'rgba(200,215,240,0.8)'; x.fillText(L('Echtzeit-Strategie im All'), 214, 1294);
  CARD.cv = cv; return cv;
}
function cardHero(f) { return { alliance: 'archipelago', mars: 'olympus', legion: 'sovereign', nexus: 'monolith', brood: 'leviathan' }[f] || 'archipelago'; }
function cardRound(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
/* Vorschau anzeigen (Overlay #card) */
function cardShow() {
  const cv = cardMake(); if (!cv) return;
  cardShowCv(cv, L('Siegkarte'), L('Sieg in Rift Armada!'));
}
/* Fassung 40: beliebiges Bild (auch aus dem Fotomodus) zeigen, teilen, speichern */
function cardShowCv(cv, title, text) {
  CARD.cv = cv; CARD.txt = text; setText('cardTitle', title);
  const img = $('cardImg'); img.src = cv.toDataURL('image/png'); $('card').hidden = false; $('cardSave').hidden = appNative(); SND.play('click');   /* in der App speichert das Teilen-Menü */
}
function cardText() { return (CARD.txt || L('Sieg in Rift Armada!')) + ' ' + CARD.url; }
/* Teilen: App (Datei im Cache + Teilen-Menü), Browser mit Dateiteilen, sonst Download */
async function cardShare() {
  const cv = CARD.cv || cardMake(); if (!cv) return;
  const big = cv.width * cv.height > 2.5e6, name = 'rift-armada-' + Date.now() + (big ? '.jpg' : '.png'), url = big ? cv.toDataURL('image/jpeg', 0.92) : cv.toDataURL('image/png');   /* große Fotos als JPEG */
  try {
    const S = appPlugin('Share'), FS = appPlugin('Filesystem');
    if (appNative() && S && FS) {
      const w = await FS.writeFile({ path: name, data: url.split(',')[1], directory: 'CACHE' });
      await S.share({ title: 'Rift Armada', text: cardText(), files: [w.uri], dialogTitle: L('Teilen') });
      return 'app';
    }
    if (navigator.share && navigator.canShare) {
      const tp = big ? 'image/jpeg' : 'image/png', blob = await new Promise(res => cv.toBlob(res, tp, 0.92)), file = new File([blob], name, { type: tp });
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: cardText(), title: 'Rift Armada' }); return 'web'; }
    }
  } catch (e) { if (e && e.name === 'AbortError') return 'abort'; /* sonst Download */ }
  cardSave(url, name); return 'dl';
}
function cardSave(url, name) {
  try { const a = document.createElement('a'); a.href = url || CARD.cv.toDataURL('image/png'); a.download = name || 'rift-armada-' + Date.now() + '.png'; document.body.appendChild(a); a.click(); a.remove(); toast(L('Bild gespeichert'), 'good', 2500); } catch (e) { toast(L('Speichern ist hier nicht möglich.'), 'warn'); }
}
function cardInit() {
  const b = $('eShare'); if (!b) return;
  b.addEventListener('click', cardShow);
  $('cardShare').addEventListener('click', () => { SND.play('click'); cardShare(); });
  $('cardSave').addEventListener('click', () => { SND.play('click'); cardSave(); });
  $('cardClose').addEventListener('click', () => { SND.play('click'); $('card').hidden = true; });
}
