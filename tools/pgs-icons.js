/* Symbole für Google Play Spiele (Fassung 45): node tools/pgs-icons.js [Zielordner] → 512 × 512 PNG je Erfolg und Rangliste.
   Ohne Text (dasselbe Symbol gilt für alle Sprachen), Motiv in der Mitte (Play schneidet die Ecken rund ab). */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'app', 'pgs-icons'));
const A = '#5fb8ff', M = '#ff7a4a', L = '#f2c14e', N = '#c9a0ff', B = '#8be04a', W = '#dfe8f2', R = '#ff5a5a';
const star = (cx, cy, r, f) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; p += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1); } return `<path d="${p}Z" fill="${f}"/>`; };
const ship = (c, s = 1, x = 256, y = 256, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 -120 L44 -10 L96 60 L40 52 L28 96 L-28 96 L-40 52 L-96 60 L-44 -10Z" fill="${c}"/><path d="M0 -70 L14 -6 L-14 -6Z" fill="#0b1220" opacity=".55"/></g>`;
const ring = (c, r = 120, w = 22) => `<circle cx="256" cy="256" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const bolt = c => `<path d="M286 110 L170 280 L246 280 L216 402 L346 222 L266 222Z" fill="${c}"/>`;
const shield = (c, extra = '') => `<path d="M256 112 L372 156 V262 C372 330 320 380 256 404 C192 380 140 330 140 262 V156Z" fill="${c}"/>${extra}`;
const cal = (c, n) => `<rect x="146" y="150" width="220" height="210" rx="22" fill="none" stroke="${c}" stroke-width="20"/><rect x="146" y="150" width="220" height="56" rx="22" fill="${c}"/>` + Array.from({ length: n }, (_, i) => `<circle cx="${256 + (i - (n - 1) / 2) * (n > 3 ? 26 : 52)}" cy="286" r="${n > 3 ? 9 : 16}" fill="${c}"/>`).join('');
const ICONS = {
  first: [W, star(256, 256, 130, W)],
  f_alliance: [A, ship(A)], f_mars: [M, ship(M)], f_legion: [L, ship(L)], f_nexus: [N, ship(N)], f_brood: [B, ship(B)],
  hard: [R, `<path d="M256 120 L300 200 L390 180 L350 270 L400 350 L306 340 L256 410 L206 340 L112 350 L162 270 L122 180 L212 200Z" fill="${R}"/><circle cx="256" cy="272" r="38" fill="#0b1220"/>`],
  odds: [W, ship(W, 0.62, 256, 316) + ship(R, 0.34, 150, 170, 180) + ship(R, 0.34, 256, 140, 180) + ship(R, 0.34, 362, 170, 180)],
  blitz: [L, bolt(L)],
  fortress: [A, shield(A, `<path d="M206 258 L244 296 L312 216" fill="none" stroke="#0b1220" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`)],
  ace: [R, ring(R, 124, 18) + `<path d="M256 96 V190 M256 322 V416 M96 256 H190 M322 256 H416" stroke="${R}" stroke-width="18" stroke-linecap="round"/><circle cx="256" cy="256" r="26" fill="${R}"/>`],
  flank: [M, ship(W, 0.7, 256, 200) + `<path d="M256 420 V330 M216 366 L256 322 L296 366" fill="none" stroke="${M}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>`],
  salvage: [L, `<path d="M150 330 L210 190 L300 230 L250 350Z" fill="${W}" opacity=".85"/><path d="M290 380 L330 250 L392 300 L360 392Z" fill="${L}"/><path d="M170 150 L206 128 L196 170Z" fill="${L}"/>`],
  super: [N, `<circle cx="256" cy="256" r="46" fill="${N}"/>` + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, r1 = 76, r2 = i % 2 ? 128 : 156; return `<path d="M${256 + Math.cos(a) * r1} ${256 + Math.sin(a) * r1} L${256 + Math.cos(a) * r2} ${256 + Math.sin(a) * r2}" stroke="${N}" stroke-width="16" stroke-linecap="round"/>`; }).join('')],
  keep: [M, `<path d="M150 380 V210 H186 V170 H222 V210 H290 V170 H326 V210 H362 V380Z" fill="${W}"/><path d="M226 380 V306 A30 30 0 0 1 286 306 V380Z" fill="#0b1220"/><path d="M256 60 V150 M256 70 L320 96 L256 122" fill="${M}" stroke="${M}" stroke-width="12" stroke-linejoin="round"/>`],
  team: [A, ship(A, 0.62, 186, 266) + ship(L, 0.62, 326, 266)],
  waves20: [A, [150, 210, 270, 330].map((y, i) => `<path d="M120 ${y} Q188 ${y - 46} 256 ${y} T392 ${y}" fill="none" stroke="${i < 2 ? A : W}" stroke-width="20" stroke-linecap="round" opacity="${1 - i * 0.17}"/>`).join('') + shield(L).replace('<path', '<path transform="translate(154 250) scale(.4)"')],
  daily: [W, cal(W, 1)], daily7: [L, cal(L, 7)],
  all5: [L, [A, M, L, N, B].map((c, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return ship(c, 0.4, 256 + Math.cos(a) * 112, 256 + Math.sin(a) * 112, i * 72); }).join('') + star(256, 256, 40, W)],
  sortie: [A, `<path d="M256 110 L372 380 L256 318 L140 380Z" fill="${A}"/>`],
  streak3: [M, [0, 1, 2].map(i => `<path transform="translate(${-88 + i * 88} 0)" d="M256 150 C300 210 300 250 286 286 C310 276 318 256 318 256 C330 330 296 372 256 372 C216 372 182 330 204 262 C212 280 226 288 226 288 C216 240 232 196 256 150Z" fill="${i === 1 ? L : M}"/>`).join('')],
  streak7: [L, `<path d="M256 96 C330 196 334 262 308 324 C350 306 362 270 362 270 C384 396 326 430 256 430 C186 430 128 396 164 280 C178 312 204 326 204 326 C186 244 214 172 256 96Z" fill="${L}"/><path d="M256 250 C286 300 290 330 256 392 C222 330 226 300 256 250Z" fill="${M}"/>`],
  stars: [L, star(256, 176, 76, L) + star(170, 318, 76, L) + star(342, 318, 76, L)],
  'lb-daily': [A, `<circle cx="256" cy="270" r="118" fill="none" stroke="${A}" stroke-width="22"/><path d="M256 270 V190 M256 270 L310 300" stroke="${W}" stroke-width="20" stroke-linecap="round"/><rect x="226" y="104" width="60" height="30" rx="8" fill="${A}"/>`],
  'lb-xp': [L, `<path d="M150 360 V280 H210 V360Z M226 360 V210 H286 V360Z M302 360 V150 H362 V360Z" fill="${L}"/><path d="M130 384 H382" stroke="${W}" stroke-width="16" stroke-linecap="round"/>`],
  'lb-streak': [M, `<path d="M256 96 C330 196 334 262 308 324 C350 306 362 270 362 270 C384 396 326 430 256 430 C186 430 128 396 164 280 C178 312 204 326 204 326 C186 244 214 172 256 96Z" fill="${M}"/>`]
};
(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) }), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, [col, body]] of Object.entries(ICONS)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><radialGradient id="g" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#1c2a44"/><stop offset="1" stop-color="#070b14"/></radialGradient></defs><rect width="512" height="512" fill="#070b14"/><circle cx="256" cy="256" r="232" fill="url(#g)" stroke="${col}" stroke-width="12"/><g transform="translate(256 256) scale(.82) translate(-256 -256)">${body}</g></svg>`;
    await p.setContent('<html><body style="margin:0;background:#070b14">' + svg + '</body></html>');
    await p.locator('svg').screenshot({ path: path.join(OUT, k + '.png') });
  }
  await b.close(); console.log(Object.keys(ICONS).length + ' Symbole → ' + OUT);
})();
