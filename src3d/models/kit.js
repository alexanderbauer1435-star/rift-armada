/* =====================================================================
   Rift Armada – 3D-Baukasten für Schiffe. Alles wird im Code erzeugt (keine Dateien): Materialien mit Plattentexturen,
   Rumpf aus Querschnitten (loft), Module (Triebwerk, Turm, Antenne, Schüssel, Kühlrippen, Fensterbänder, Lichter,
   Aufschriften), organische Teile (Brood) und Kristalle (Nexus).
   Koordinaten: Bug zeigt nach +Z, oben ist +Y, Mitte im Ursprung. Länge in Spieleinheiten (data.js len).
   Animation über userData: flame (Triebwerksflamme), blink (Positionslicht), spin {axis, speed}, pulse {amp, speed},
   orbit {r, speed, y} (kreist um die Elternmitte), bob {amp, speed}.
   ===================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* ------------------------------------------------------------ Zufall */
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const R0 = rng(4242);

/* ------------------------------------------------------------ Texturen */
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, srgb, rep) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(rep, rep); return t; }
/* Plattenmuster (Graustufen): Platten mit Fugen, Nieten, Lüftungsschlitze. Dient als Helligkeit und als Relief. */
function panelCanvas(seed, density = 1, style = 'plate') {
  const base = panelBase(seed, density, style);
  if (FINE <= 1) return base;
  /* Fassung 24 »Ultra«: doppelte Auflösung und eine zweite, feine Lage – Teilfugen und Nieten (Platten),
     Poren und Adern (Brood), Facettenlinien (Nexus); wirkt als Farbe und als Relief */
  const r = rng(seed + 991);
  return canvas(1024, 1024, (x, w, h) => {
    x.imageSmoothingEnabled = true; x.drawImage(base, 0, 0, w, h);
    if (style === 'organic') {
      for (let i = 0; i < 2600; i++) { const v = r() < 0.5 ? 70 : 210; x.fillStyle = `rgba(${v},${v},${v},${0.18 + r() * 0.2})`; x.beginPath(); x.arc(r() * w, r() * h, 0.8 + r() * 2.2, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(50,50,50,0.35)'; x.lineWidth = 1; for (let i = 0; i < 140; i++) { let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
    } else if (style === 'crystal') {
      for (let i = 0; i < 260; i++) { const px = r() * w, py = r() * h, a = r() * 3.14, l = 20 + r() * 90; x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(40,40,40,0.28)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    } else {
      const cell = 32 * density;
      for (let gy = 0; gy < h; gy += cell) for (let gx = 0; gx < w; gx += cell) {
        if (r() < 0.35) { x.fillStyle = 'rgba(60,60,60,0.5)'; if (r() < 0.5) x.fillRect(gx + cell / 2, gy + 2, 1.2, cell - 4); else x.fillRect(gx + 2, gy + cell / 2, cell - 4, 1.2); }
        if (r() < 0.3) { x.fillStyle = 'rgba(225,225,225,0.55)'; for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(gx + 4 + (k % 2) * (cell - 8), gy + 4 + (k >> 1) * (cell - 8), 1.3, 0, 7); x.fill(); } }
        if (r() < 0.06) { x.fillStyle = 'rgba(40,40,40,0.55)'; for (let k = 0; k < 5; k++) x.fillRect(gx + 6, gy + 6 + k * 4, cell - 12, 1.4); }
      }
      x.strokeStyle = 'rgba(235,235,235,0.12)'; x.lineWidth = 0.8; for (let i = 0; i < 220; i++) { const px = r() * w, py = r() * h, a = r() * 3.14, l = 6 + r() * 26; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    }
  });
}
function panelBase(seed, density = 1, style = 'plate') {
  const r = rng(seed);
  return canvas(512, 512, (x, w, h) => {
    x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, w, h);
    if (style === 'organic') {
      for (let i = 0; i < 900; i++) { const v = 120 + r() * 120 | 0; x.fillStyle = `rgba(${v},${v},${v},0.35)`; x.beginPath(); x.ellipse(r() * w, r() * h, 6 + r() * 30, 4 + r() * 18, r() * 3, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(40,40,40,0.55)'; x.lineCap = 'round';
      for (let i = 0; i < 70; i++) { let px = r() * w, py = r() * h; x.lineWidth = 1 + r() * 3; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += (r() - 0.5) * 70; py += (r() - 0.5) * 70; x.lineTo(px, py); } x.stroke(); }
      return;
    }
    if (style === 'crystal') {
      for (let i = 0; i < 120; i++) { const v = 150 + r() * 105 | 0; x.fillStyle = `rgba(${v},${v},${v},0.5)`; x.beginPath(); const cx = r() * w, cy = r() * h, s = 10 + r() * 60; x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.5, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.5, cy); x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 40; i++) { x.lineWidth = 0.5 + r(); x.beginPath(); x.moveTo(r() * w, r() * h); x.lineTo(r() * w, r() * h); x.stroke(); }
      return;
    }
    const n = Math.round(240 * density);
    for (let i = 0; i < n; i++) {
      const pw = 14 + r() * 110, ph = 10 + r() * 70, px = r() * w, py = r() * h, v = r() < 0.12 ? 95 + r() * 40 : 165 + r() * 70;
      x.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; x.fillRect(px, py, pw, ph);
      x.strokeStyle = 'rgba(30,30,30,0.7)'; x.lineWidth = 1.3; x.strokeRect(px + 0.5, py + 0.5, pw, ph);
      if (r() < 0.25) { x.fillStyle = 'rgba(40,40,40,0.8)'; for (let k = 0; k < 4; k++) { x.fillRect(px + 3, py + 3 + k * 4, 2, 2); x.fillRect(px + pw - 5, py + 3 + k * 4, 2, 2); } }
      if (r() < 0.08) { x.fillStyle = 'rgba(30,30,30,0.85)'; for (let k = 0; k < 6; k++) x.fillRect(px + 4, py + 4 + k * 5, pw * 0.5, 2); }
    }
    /* Abnutzung */
    for (let i = 0; i < 30; i++) { const cx = r() * w, cy = r() * h, g = x.createRadialGradient(cx, cy, 0, cx, cy, 30 + r() * 60); g.addColorStop(0, 'rgba(50,50,50,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  });
}
/* eingefärbte Version des Musters */
function tint(src, color, contrast = 1) {
  const c = new THREE.Color(color);
  return canvas(src.width, src.height, (x) => {
    x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, src.width, src.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const l = Math.pow(p[i] / 180, contrast); p[i] = Math.min(255, c.r * 255 * l); p[i + 1] = Math.min(255, c.g * 255 * l); p[i + 2] = Math.min(255, c.b * 255 * l); }
    x.putImageData(d, 0, 0);
  });
}
/* Fensterreihen (emissiv) */
function windowCanvas(seed, warm = 0.25, col1 = '#bff2ff', col2 = '#ffd9a0') {
  const r = rng(seed);
  return canvas(512, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let row = 0; row < 4; row++) for (let i = 0; i < 64; i++) { if (r() < 0.38) continue; x.fillStyle = r() < warm ? col2 : col1; x.fillRect(i * 8 + 2, 14 + row * 28, 4, 6); } });
}
/* Buntglas (Legion) */
function glassCanvas(seed) {
  const r = rng(seed), cols = ['#c9a0ff', '#ffcf6a', '#ff6a5a', '#6ab0ff', '#ffe9b0'];
  return canvas(256, 256, (x, w, h) => { x.fillStyle = '#100808'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = cols[r() * cols.length | 0]; x.globalAlpha = 0.5 + r() * 0.5; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } x.globalAlpha = 1; });
}
const CACHE = {};
function cached(key, make) { return CACHE[key] || (CACHE[key] = make()); }

/* ------------------------------------------------------------ Materialien je Fraktion */
export const PAL = {
  alliance: { hull: '#e6ecf3', hull2: '#8496ab', dark: '#2f3946', trim: '#3f8cff', glow: '#8fe3ff', plume: '#9fdcff', win: ['#c8f4ff', '#ffe2b0'], light: '#ffffff' },
  mars: { hull: '#8a7d70', hull2: '#4d4843', dark: '#24221f', trim: '#c8402a', glow: '#ffb070', plume: '#cfe0ff', win: ['#ffd27a', '#fff1d0'], light: '#ffb070', hazard: '#e8b923' },
  legion: { hull: '#f6e8cd', hull2: '#503127', dark: '#2a2016', trim: '#d4a53a', glow: '#ffd27a', plume: '#ffe2a0', win: ['#ffd9a0', '#c9a0ff'], light: '#ffe9b0', gold: '#e39729' },
  nexus: { hull: '#ece6ff', hull2: '#9a86c9', dark: '#2a2140', trim: '#b48cff', glow: '#e4d4ff', plume: '#d8c8ff', win: ['#ffffff', '#d9c8ff'], light: '#f0e8ff' },
  brood: { hull: '#4a2c5a', hull2: '#2b1a35', dark: '#140b18', trim: '#b4ff3c', glow: '#b4ff3c', plume: '#d6ff6a', win: ['#b4ff3c', '#ff9ad6'], light: '#b4ff3c', flesh: '#c46a8a', bone: '#d9c9b0' },
  guardian: { hull: '#8fa39b', hull2: '#4a5c55', dark: '#1f2a26', trim: '#9ff0c0', glow: '#9ff0c0', plume: '#b8ffd8', win: ['#b8ffd8', '#ffffff'], light: '#9ff0c0' }
};
export function mats(f, team) {
  /* Spielerfarbe: nur »trim« hängt an ihr – alle übrigen Materialien (und ihre teuren Texturen) teilt der Satz mit
     dem Grundsatz der Fraktion; so kostet eine neue Spielerfarbe kein Neuerzeugen der Plattentexturen. */
  if (team && PAL[f] && team !== PAL[f].trim) return cached('m|' + f + '|' + team + (FINE > 1 ? '|u' : ''), () => {
    /* abgeleitete Zwischenspeicher der Modelle (M._halo, M._ast … – teils mit der Teamfarbe) nicht übernehmen */
    const B = mats(f), M = {}; for (const k in B) if (k[0] !== '_' || k.startsWith('_win')) M[k] = B[k];
    M.trim = new THREE.MeshStandardMaterial({ color: team, metalness: 0.4, roughness: 0.3, emissive: team, emissiveIntensity: 0.35 });
    return M;
  });
  return cached('m|' + f + '|' + (FINE > 1 ? 'u' : ''), () => {
    const P = PAL[f], trim = P.trim, style = f === 'brood' ? 'organic' : f === 'nexus' ? 'crystal' : 'plate';
    const pc = panelCanvas(f.length * 77 + 5, f === 'mars' ? 1.3 : 1, style);
    const bump = tex(pc, false, 1), bk = FINE > 1 ? 1.35 : 1;
    const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(tint(pc, color, f === 'mars' ? 1.25 : 1), true), bumpMap: bump, bumpScale: 0.6 * bk, roughnessMap: bump, metalness: 0.55, roughness: 0.45 }, o));
    const M = {
      hull: std(P.hull, f === 'nexus' ? { metalness: 0.15, roughness: 0.12, transparent: true, opacity: 0.92, emissive: new THREE.Color(P.trim), emissiveIntensity: 0.18 } : f === 'brood' ? { metalness: 0.2, roughness: 0.35 } : {}),
      hull2: std(P.hull2, f === 'brood' ? { metalness: 0.15, roughness: 0.5 } : {}),
      dark: new THREE.MeshStandardMaterial({ color: P.dark, metalness: 0.8, roughness: 0.35, bumpMap: bump, bumpScale: 0.4 }),
      trim: new THREE.MeshStandardMaterial({ color: trim, metalness: 0.4, roughness: 0.3, emissive: trim, emissiveIntensity: 0.35 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(2.3) }),
      glowSoft: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(1.6) }),
      plume: plumeMat(P.plume),
      light: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.light).multiplyScalar(4) }),
      red: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b3b').multiplyScalar(4) }),
      green: new THREE.MeshBasicMaterial({ color: new THREE.Color('#3bff6a').multiplyScalar(4) }),
      glass: new THREE.MeshStandardMaterial({ color: '#0d2a40', metalness: 0.9, roughness: 0.05, emissive: f === 'mars' ? '#7a3b10' : '#1b6b9a', emissiveIntensity: 0.7 }),
      windows: new THREE.MeshStandardMaterial({ color: P.hull2, metalness: 0.5, roughness: 0.5, emissiveMap: tex(windowCanvas(f.length * 13, 0.3, P.win[0], P.win[1]), true), emissive: '#ffffff', emissiveIntensity: 1.2 })
    };
    if (f === 'mars') M.hazard = new THREE.MeshStandardMaterial({ map: tex(canvas(128, 32, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#1a1a1a' : P.hazard; x.beginPath(); x.moveTo(i * 12 - 16, 32); x.lineTo(i * 12, 0); x.lineTo(i * 12 + 12, 0); x.lineTo(i * 12 - 4, 32); x.fill(); } }), true), metalness: 0.3, roughness: 0.6 });
    if (f === 'legion') {
      M.gold = new THREE.MeshStandardMaterial({ color: P.gold, metalness: 1, roughness: 0.22, bumpMap: bump, bumpScale: 0.3 });
      M.stained = new THREE.MeshStandardMaterial({ color: '#221a14', metalness: 0.3, roughness: 0.4, emissiveMap: tex(glassCanvas(9), true), emissive: '#ffffff', emissiveIntensity: 1.6 });
    }
    if (f === 'nexus') {
      M.crystal = new THREE.MeshStandardMaterial({ color: '#efe8ff', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.78, emissive: '#9b6cff', emissiveIntensity: 0.35, flatShading: true, envMapIntensity: 2 });
      M.crystalDark = new THREE.MeshStandardMaterial({ color: '#4b3a7a', metalness: 0.3, roughness: 0.1, emissive: '#5a2fd0', emissiveIntensity: 0.4, flatShading: true });
      M.core = new THREE.MeshBasicMaterial({ color: new THREE.Color('#f2e8ff').multiplyScalar(3.5) });
    }
    if (f === 'brood') {
      const oc = panelCanvas(31, 1, 'organic');
      M.flesh = new THREE.MeshStandardMaterial({ map: tex(tint(oc, P.flesh), true), bumpMap: tex(oc, false), bumpScale: 1, metalness: 0.05, roughness: 0.55, emissive: '#5a1030', emissiveIntensity: 0.25 });
      M.bone = new THREE.MeshStandardMaterial({ color: P.bone, metalness: 0.05, roughness: 0.6, bumpMap: tex(oc, false), bumpScale: 0.5 });
      M.chitin = new THREE.MeshStandardMaterial({ map: tex(tint(oc, P.hull, 1.2), true), bumpMap: tex(oc, false), bumpScale: 0.8, metalness: 0.35, roughness: 0.25 });
      M.acid = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(2.6) });
    }
    return M;
  });
}
function plumeMat(col) {
  const g = canvas(64, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); const sg = x.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(0.5, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = sg; x.fillRect(0, 0, w, h); });
  return new THREE.MeshBasicMaterial({ map: tex(g, true), color: new THREE.Color(col).multiplyScalar(1.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
}

/* ------------------------------------------------------------ Grundformen */
const mk = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };
export { mk as mesh };
/* Achteck-Querschnitt: Rechteck w × h mit Fase c (Punkte gegen den Uhrzeigersinn), dy hebt den Querschnitt an */
export function oct(w, h, c = Math.min(w, h) * 0.25, dy = 0) {
  c = Math.min(c, w / 2 - 0.01, h / 2 - 0.01);
  return [[w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c], [-w / 2 + c, -h / 2], [w / 2 - c, -h / 2]].map(([x, y]) => [x, y + dy]);
}
/* Vieleck (n Ecken) mit Radien rx, ry */
export function ngon(n, rx, ry = rx, rot = 0, dy = 0) { const p = []; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; p.push([Math.cos(a) * rx, Math.sin(a) * ry + dy]); } return p; }
/* Rumpf aus Querschnitten entlang Z: sections = [{z, pts}] (gleiche Punktzahl). Harte Kanten (flach schattiert),
   außer smooth = true. Deckel an beiden Enden. */
export function loft(sections, mat, opts = {}) {
  const pos = [], uv = [], n = sections[0].pts.length, s = opts.uv || 1 / 36;
  const cen = sec => { let x = 0, y = 0; for (const [a, b] of sec.pts) { x += a; y += b; } return [x / n, y / n]; };
  const tri = (a, b, c, ua, ub, uc, ref) => {
    const v1 = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), v2 = new THREE.Vector3(...c).sub(new THREE.Vector3(...a)), nn = v1.cross(v2);
    const m = new THREE.Vector3(...a).add(new THREE.Vector3(...b)).add(new THREE.Vector3(...c)).multiplyScalar(1 / 3);
    if (nn.dot(m.sub(ref)) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc);
  };
  for (let i = 0; i < sections.length - 1; i++) {
    const A = sections[i], B = sections[i + 1], ca = cen(A), cb = cen(B);
    let per = 0;
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const a = [A.pts[j][0], A.pts[j][1], A.z], b = [A.pts[k][0], A.pts[k][1], A.z], c = [B.pts[k][0], B.pts[k][1], B.z], d = [B.pts[j][0], B.pts[j][1], B.z];
      const el = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u0 = per * s, u1 = (per + el) * s; per += el;
      const ref = new THREE.Vector3((ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2, (A.z + B.z) / 2);
      tri(a, b, c, [u0, A.z * s], [u1, A.z * s], [u1, B.z * s], ref);
      tri(a, c, d, [u0, A.z * s], [u1, B.z * s], [u0, B.z * s], ref);
    }
  }
  const cap = (S, dir) => { const c = cen(S); const ref = new THREE.Vector3(c[0], c[1], S.z - dir); for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri([c[0], c[1], S.z], [S.pts[j][0], S.pts[j][1], S.z], [S.pts[k][0], S.pts[k][1], S.z], [c[0] * s, c[1] * s], [S.pts[j][0] * s, S.pts[j][1] * s], [S.pts[k][0] * s, S.pts[k][1] * s], ref); } };
  if (opts.capStart !== false) cap(sections[0], 1);
  if (opts.capEnd !== false) cap(sections[sections.length - 1], -1);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (opts.smooth) { g = mergeVerts(g); }
  g.computeVertexNormals();
  return mk(g, mat);
}
function mergeVerts(g) {
  /* gleiche Positionen zusammenlegen, damit die Normalen weich werden */
  const p = g.attributes.position, uv = g.attributes.uv, map = new Map(), np = [], nuv = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const key = Math.round(p.getX(i) * 100) + ',' + Math.round(p.getY(i) * 100) + ',' + Math.round(p.getZ(i) * 100);
    let k = map.get(key);
    if (k === undefined) { k = np.length / 3; map.set(key, k); np.push(p.getX(i), p.getY(i), p.getZ(i)); nuv.push(uv.getX(i), uv.getY(i)); }
    idx.push(k);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(nuv, 2)); o.setIndex(idx); return o;
}
/* Kurzform: Rumpf mit Achteck-Querschnitten. prof = [[z, w, h, c?, dy?], …] von hinten nach vorn */
export function hull(prof, mat, opts) { return loft(prof.map(([z, w, h, c, dy]) => ({ z, pts: oct(w, h, c === undefined ? Math.min(w, h) * 0.28 : c, dy || 0) })), mat, opts); }
/* Kasten mit abgerundeten Kanten (Fase) */
/* Texturmaßstab an die Größe anpassen (gleich große Platten auf großen und kleinen Teilen) */
export function uvScale(g, su, sv = su) { const uv = g.attributes.uv; if (!uv) return g; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
/* Fassung 24 »Ultra«: runde Teile feiner (nur Rundungen ab 10 Teilen – Sechs- und Achtkanter bleiben kantig) */
let FINE = 1;
export function setFine(on) { FINE = on ? 1.4 : 1; }   /* 1,75 kostete +38 % Dreiecke; 1,4 sieht kaum anders aus */
const fs = n => n >= 10 ? Math.round(n * FINE) : n;
export function box(w, h, d, mat, r = Math.min(w, h, d) * 0.12) { const k = Math.max(0.12, Math.max(w, h, d) / 36); return mk(uvScale(new RoundedBoxGeometry(w, h, d, FINE > 1 ? 3 : 2, Math.max(0.05, r)), k), mat); }
/* Zylinder entlang Z */
export function cyl(r1, r2, len, mat, seg = 16, open = false) { const g = uvScale(new THREE.CylinderGeometry(r2, r1, len, fs(seg), 1, open), Math.max(0.1, Math.PI * (r1 + r2) / 36), Math.max(0.1, len / 36)); g.rotateX(Math.PI / 2); return mk(g, mat); }
/* einfacher Kasten ohne Fase (12 Dreiecke) für kleine Teile und Greebles; Texturmaßstab wie box */
export function blk(w, h, d, mat) { const k = Math.max(0.12, Math.max(w, h, d) / 36); return mk(uvScale(new THREE.BoxGeometry(w, h, d), k), mat); }
/* Drehkörper um die Y-Achse: prof = [[r, y], …]. Reihenfolge so, dass die Außenseite links der Laufrichtung liegt:
   außen von unten nach oben, Deckel von außen nach innen, Innenwand von oben nach unten, Boden von innen nach außen.
   hard = true (Standard) gibt harte Kanten an jedem Profilpunkt (Technik); false für weiche Kuppeln. */
export function lathe(prof, mat, seg = 32, opts = {}) {
  const hard = opts.hard !== false, pts = [];
  prof.forEach(([r, y], i) => { const v = new THREE.Vector2(Math.max(0.0001, r), y); pts.push(v); if (hard && i > 0 && i < prof.length - 1) pts.push(v.clone()); });
  const g = new THREE.LatheGeometry(pts, fs(seg), opts.phi0 || 0, opts.phiLen || Math.PI * 2);
  let rmax = 0, y0 = Infinity, y1 = -Infinity; for (const [r, y] of prof) { rmax = Math.max(rmax, r); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  uvScale(g, Math.max(0.1, Math.PI * 2 * rmax / 36), Math.max(0.1, (y1 - y0 + rmax) / 36));
  return mk(g, mat);
}
/* flacher Ring in der XZ-Ebene: Innenradius ri, Außenradius ro, Höhe h, rechteckiger Querschnitt */
export function annulus(ri, ro, h, mat, seg = 48) { return lathe([[ri, -h / 2], [ro, -h / 2], [ro, h / 2], [ri, h / 2], [ri, -h / 2]], mat, seg); }
/* Kreis aus n gleichen Teilen: make(i, winkel) liefert ein Objekt, das bei (r, y, 0) in Richtung +X steht und um Y gedreht wird */
export function radial(n, r, make, y = 0, a0 = 0) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, o = make(i, a); const h = new THREE.Group(); o.position.x += r; o.position.y += y; h.add(o); h.rotation.y = -a; g.add(h); } return g; }
export function sphere(r, mat, ws = 20, hs = 14) { return mk(uvScale(new THREE.SphereGeometry(r, fs(ws), fs(hs)), Math.max(0.1, r * 6.28 / 36), Math.max(0.1, r * 3.14 / 36)), mat); }
export function at(o, x, y, z, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
/* Spiegelkopie an der Längsachse (x → −x) */
export function mirror(o) { const c = o.clone(true); c.position.x = -c.position.x; c.scale.x *= -1; c.rotation.y = -c.rotation.y; c.rotation.z = -c.rotation.z; return c; }
/* beidseitig anbringen */
export function both(g, o) { g.add(o); g.add(mirror(o)); return o; }

/* ------------------------------------------------------------ Module */
/* Triebwerk: Düse (Glocke), Glutscheibe, Flamme nach hinten (−Z). r Radius, len Düsenlänge, M = mats */
export function engine(M, r, len = r * 1.4, plume = r * 6, glow = M.glow) {
  const g = new THREE.Group(); plume *= 0.6;
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new THREE.Vector2(r * (0.7 + 0.35 * t * t), -t * len)); }
  const bell = new THREE.LatheGeometry(prof, 20); bell.rotateX(-Math.PI / 2); bell.rotateX(Math.PI);
  /* Lathe läuft entlang Y; nach dem Drehen zeigt die Öffnung nach −Z */
  g.add(mk(bell, M.dark));
  const ring = mk(new THREE.TorusGeometry(r * 1.02, r * 0.12, 6, 20), M.hull2); ring.position.z = -len * 0.15; g.add(ring);
  const disc = mk(new THREE.CircleGeometry(r * 0.95, 20), glow, false); disc.rotation.y = Math.PI; disc.position.z = -len * 0.55; g.add(disc);
  if (plume > 0) {
    const pg = new THREE.CylinderGeometry(r * 0.9, r * 0.25, plume, 16, 1, true); pg.translate(0, -plume / 2, 0); pg.rotateX(Math.PI / 2);
    const fl = new THREE.Mesh(pg, M.plume); fl.position.z = -len * 0.55; fl.userData.flame = true; fl.renderOrder = 2; g.add(fl);
  }
  return g;
}
/* Geschützturm: Sockel, Gehäuse, n Rohre entlang +Z */
export function turret(M, s = 3, barrels = 2, long = 2.2, mat = M.hull2) {
  const g = new THREE.Group();
  g.add(at(cyl(s * 1.1, s * 1.2, s * 0.5, M.dark, 14), 0, 0, 0, Math.PI / 2));
  const house = box(s * 1.6, s * 0.9, s * 1.8, mat, s * 0.2); house.position.y = s * 0.6; g.add(house);
  for (let i = 0; i < barrels; i++) { const b = cyl(s * 0.18, s * 0.14, s * long, M.dark, 8); b.position.set((i - (barrels - 1) / 2) * s * 0.45, s * 0.65, s * (0.8 + long / 2)); g.add(b); }
  g.userData.turret = true;
  return g;
}
/* Antenne / Mast */
export function antenna(M, h, r = h * 0.03) { const g = new THREE.Group(); const m = mk(new THREE.CylinderGeometry(r * 0.5, r, h, 6), M.dark); m.position.y = h / 2; g.add(m); for (let i = 1; i <= 2; i++) { const c = mk(new THREE.CylinderGeometry(h * 0.08, h * 0.08, r * 1.2, 8), M.dark); c.position.y = h * (0.35 + i * 0.2); g.add(c); } const tip = mk(new THREE.SphereGeometry(r * 1.6, 8, 6), M.red, false); tip.position.y = h; tip.userData.blink = 1.3; g.add(tip); return g; }
/* Radarschüssel (dreht sich) */
export function dish(M, r) { const g = new THREE.Group(); const d = mk(new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), M.hull2); d.material = M.hull2; d.rotation.x = Math.PI; d.position.y = r * 1.1; g.add(d); const st = mk(new THREE.CylinderGeometry(r * 0.08, r * 0.12, r, 6), M.dark); st.position.y = r * 0.5; g.add(st); const f = mk(new THREE.ConeGeometry(r * 0.06, r * 0.6, 6), M.dark); f.position.y = r * 0.55; g.add(f); g.userData.spin = { axis: 'y', speed: 0.6 }; return g; }
/* Kühlrippen (Radiator): Fläche aus Lamellen */
export function radiator(M, w, len, fins = 8, mat = M.hull2) { const g = new THREE.Group(); for (let i = 0; i < fins; i++) { const f = box(w, 0.25, len / fins * 0.75, mat, 0.08); f.position.z = (i - (fins - 1) / 2) * len / fins; g.add(f); } const sp = box(w * 0.12, 0.5, len, M.dark, 0.1); sp.position.x = -w / 2; g.add(sp); return g; }
/* Fensterband (flache Platte mit leuchtenden Fenstern). Material je Fensterdichte, damit Bänder verschiedener Länge
   dieselbe Fenstergröße haben (früher teilten sich alle Bänder eine Wiederholung). */
export function windows(M, len, h = 1.5) {
  const k = Math.max(0.25, Math.round(len / 40 * 4) / 4), key = '_win' + k;
  if (!M[key]) { const m = M.windows.clone(); m.emissiveMap = M.windows.emissiveMap.clone(); m.emissiveMap.repeat.set(k, 1); m.emissiveMap.needsUpdate = true; M[key] = m; }
  return mk(new THREE.PlaneGeometry(len, h), M[key], false);
}
/* Positionslicht, blinkend */
export function navLight(M, r, color = 'light', rate = 1) { const m = mk(new THREE.SphereGeometry(r, 8, 6), M[color] || M.light, false); m.userData.blink = rate; return m; }
/* Leuchtstreifen */
export function strip(M, w, h, len, mat = M.glow) { return mk(new THREE.BoxGeometry(w, h, len), mat, false); }
/* Aufschrift (z. B. Rumpfnummer). Ebene, Normale +X (Seitenwand); für oben rx = −π/2 */
export function decal(text, w, h, color = '#ffffff', font = 'bold 72px "Barlow Condensed", sans-serif') {
  const c = canvas(512, 128, (x, cw, ch) => { x.clearRect(0, 0, cw, ch); x.fillStyle = color; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cw / 2, ch / 2 + 4); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(c, true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, metalness: 0.2, roughness: 0.6 }));
  m.rotation.y = Math.PI / 2; return m;
}
/* kleine Aufbauten (Greebles) auf einer Fläche: x0..x1, z0..z1 in Höhe y */
export function greebles(M, g, x0, x1, z0, z1, y, n, seed = 1, size = 1.4, mat = M.hull2) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const w = size * (0.4 + r()), d = size * (0.4 + r() * 1.6), h = size * (0.2 + r() * 0.6); const b = box(w, h, d, r() < 0.3 ? M.dark : mat, 0.06); b.position.set(x0 + r() * (x1 - x0), y + h / 2, z0 + r() * (z1 - z0)); g.add(b); }
}
/* Panzerplatten in Reihe (seitlich angesetzt) */
export function platesRow(M, n, w, h, d, gap, mat = M.hull2) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const b = box(w, h, d, mat, 0.15); b.position.z = (i - (n - 1) / 2) * (d + gap); g.add(b); } return g; }

/* ------------------------------------------------------------ Organisch (Brood) */
/* verjüngte Röhre entlang Punkten (Tentakel, Rippen). pts: [[x,y,z],…], r0 → r1 */
export function tube(pts, r0, r1, mat, seg = 24, rad = 10, wobble = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(seg, false), pos = [], idx = [], uv = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, P = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i], r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2, w = 1 + wobble * Math.sin(a * 3 + t * 9); pos.push(P.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r * w, P.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r * w, P.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r * w); uv.push(j / rad, t * 3); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return mk(g, mat);
}
/* Körper aus Ellipsen-Querschnitten, weich, mit Beulen (noise) */
export function body(prof, mat, opts = {}) {
  /* prof: [[z, rx, ry, dy?], …] */
  const n = opts.n || 18, r = rng(opts.seed || 3), noise = opts.noise || 0;
  const secs = prof.map(([z, rx, ry, dy]) => ({ z, pts: ngon(n, rx, ry, 0, dy || 0).map(([x, y]) => { const k = 1 + (r() - 0.5) * noise; return [x * k, y * k]; }) }));
  return loft(secs, mat, Object.assign({ smooth: true, uv: 1 / 30 }, opts));
}
/* Panzerschuppe aus Chitin: gebogene Platte über dem Rücken */
export function carapace(M, len, w, h, mat = M.chitin) {
  const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45); g.scale(w, h, len); return mk(g, mat);
}
export function spike(M, len, r, mat = M.bone) { const g = new THREE.ConeGeometry(r, len, 8); g.translate(0, len / 2, 0); return mk(g, mat); }
/* leuchtender Pustel- oder Augenpunkt */
export function orb(M, r, mat = M.acid) { const m = mk(new THREE.SphereGeometry(r, 12, 8), mat, false); m.userData.pulse = { amp: 0.15, speed: 2 + Math.random() * 2 }; return m; }

/* ------------------------------------------------------------ Kristalle (Nexus) */
/* langgezogener Kristall entlang Z: Prisma mit Spitzen an beiden Enden */
export function crystal(M, len, r, sides = 6, mat = M.crystal, tip = 0.3) {
  const pts = ngon(sides, r, r * 0.85, Math.PI / sides);
  const tiny = pts.map(([x, y]) => [x * 0.02, y * 0.02]);
  return loft([{ z: -len / 2, pts: tiny }, { z: -len / 2 + len * tip, pts }, { z: len / 2 - len * tip, pts: pts.map(([x, y]) => [x * 0.92, y * 0.92]) }, { z: len / 2, pts: tiny }], mat, { uv: 1 / 20 });
}
/* Splitter (unregelmäßig) */
export function shard(M, size, seed = 1, mat = M.crystal) {
  const r = rng(seed), g = new THREE.OctahedronGeometry(size, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.5 + r() * 0.6), p.getY(i) * (0.5 + r() * 0.8), p.getZ(i) * (1 + r() * 1.2));
  g.computeVertexNormals(); return mk(g, mat);
}

/* ------------------------------------------------------------ Register */
export const BUILD = {};
/* register('lancer', M => group): M = mats(Fraktion) */
export function register(id, fn) { BUILD[id] = fn; }
/* Stationen: registerB('alliance', 'yard', (M, d, lv) => group), lv = 1, 2 oder 3, d = Eintrag aus stations.json.
   Mitte im Ursprung, oben +Y, Grundfläche im Kreis mit Radius d.r (XZ-Ebene). Kennzeichen für das Spiel:
   userData.aim (Kopf eines Geschützes, dreht um Y zum Ziel), charge (wächst mit der Ladung der Superwaffe),
   chargeAt: x (leuchtet ab Ladung x), berth {len} (Bauplatz der Werft, Bug +Z), dock (Andockplatz, Bug des Frachters +Z). */
export const BUILDB = {};
export function registerB(f, role, fn) { BUILDB[f + ':' + role] = fn; }
/* Kartenobjekte: registerW('ice', (M, o) => group) – o = { kind, r, seed, state, mode, w, h, … } aus der Karte (map.js).
   Mitte im Ursprung, oben +Y, Grundfläche im Kreis mit Radius o.r. M = mats('guardian') für Erbauer-Stätten/Tore,
   natürliche Objekte bringen eigene Materialien mit (zwischenspeichern!). */
export const BUILDW = {};
export function registerW(kind, fn) { BUILDW[kind] = fn; }
/* Ladung der Superwaffe 0…1 auf alle Kennzeichen übertragen */
export function setCharge(root, k) {
  root.traverse(o => { const u = o.userData; if (u.charge) o.scale.setScalar(Math.max(0.02, k) * (u.chargeBase || 1)); if (u.chargeAt !== undefined) o.visible = k >= u.chargeAt; });
}

/* Animation aller Kennzeichen im Baum */
export function animate(root, t, dt) {
  root.traverse(o => {
    const u = o.userData;
    if (u.flame) { const s = 0.8 + Math.sin(t * 37 + o.id) * 0.12 + Math.sin(t * 13 + o.id * 3) * 0.08; o.scale.set(1, 1, s); }
    if (u.blink) o.visible = ((t * u.blink + o.id * 0.137) % 1) < 0.45;
    if (u.spin) o.rotation[u.spin.axis] += u.spin.speed * dt;
    if (u.pulse) { const k = 1 + Math.sin(t * u.pulse.speed + o.id) * u.pulse.amp; o.scale.setScalar(k * (u.pulse.base || 1)); }
    if (u.orbit) { const a = t * u.orbit.speed + (u.orbit.phase || 0); o.position.set(Math.cos(a) * u.orbit.r, (u.orbit.y || 0) + Math.sin(a * 2) * (u.orbit.wob || 0), Math.sin(a) * u.orbit.r * (u.orbit.flat || 1) + (u.orbit.z || 0)); o.rotation.y += dt * 0.8; }
    if (u.bob) { o.position.y = (u.bob.y0 || 0) + Math.sin(t * u.bob.speed + o.id) * u.bob.amp; }
    if (u.sway) { o.rotation[u.sway.axis || 'y'] = (u.sway.base || 0) + Math.sin(t * u.sway.speed + (u.sway.phase || 0)) * u.sway.amp; }
    /* Geschützköpfe schwenken im Betrachter langsam; im Spiel setzt die Zielrichtung den Winkel */
    if (u.aim && !u.aimHold) o.rotation.y = (u.aim.base || 0) + Math.sin(t * 0.35 + (u.aim.phase || 0)) * 1.1;
  });
}

/* ------------------------------------------------------------ Verschmelzen für das Spiel (bake)
   Der Spielrenderer zeigt viele Modelle zugleich; jeder Knoten mit eigenem Material kostet einen Draw-Call.
   bake(root, opts) fasst alle unbewegten Teile unter demselben »lebendigen« Knoten je Material zu einem Mesh
   zusammen. Lebendig sind Knoten mit Kennzeichen (LIVE: flame, blink, spin, pulse, orbit, bob, sway, aim,
   charge, chargeAt, berth, dock) – sie bleiben eigene Knoten und werden in sich verschmolzen, damit animate(),
   setCharge() und das Spiel sie weiter bewegen können. Dazu:
   - Klone eines Materials, die sich nur in Kachelung/Versatz der Textur unterscheiden (windows(), Nebelstreifen),
     werden in die Texturkoordinaten gefaltet und teilen sich ein Material.
   - Einfarbige MeshBasicMaterial (Leuchtteile glow/light/red/green …) werden mit Vertexfarben zu einem Material
     je Mischmodus zusammengelegt (Farbwerte > 1 bleiben für den Bloom erhalten).
   - Sprites ohne Kennzeichen werden zu flachen Quads (opts.face: 'cam' zur festen Spielkamera, 'up' liegend,
     sonst bleiben sie Sprites) und ebenfalls verschmolzen; Punkte (Points) je Material zusammengelegt.
   - Meshes mit Kindern werden zu Gruppen, ihr Körper wandert in den Puffer; leere Gruppen fallen weg.
   opts: { keep: Kennzeichenliste (Standard LIVE), face: 'cam' | 'up' | null, faceDir: Vector3, drop: Liste von
   Kennzeichen, die vor dem Verschmelzen gelöscht werden (z. B. ['pulse', 'bob'] für Nebelschwaden),
   flames: alle Triebwerksflammen zu EINEM Mesh (Streckung im Vertex-Shader, siehe flameMat),
   station: Geschützköpfe (aim) und Ladesegmente (chargeAt) mit einbacken und im Shader drehen/ausblenden
   (stationMat, applyAim, applyCharge) – ein Materialklon je Station und Material }.
   Das Ergebnis ist derselbe Wurzelknoten; Draw-Calls je Modell ≈ Anzahl der Materialien + lebendige Knoten. */
export const LIVE = ['flame', 'blink', 'spin', 'pulse', 'orbit', 'bob', 'sway', 'aim', 'charge', 'chargeAt', 'berth', 'dock'];
export function isLive(o, keep = LIVE) { const u = o.userData; for (const k of keep) if (u[k] !== undefined && u[k] !== false) return true; return false; }
/* Kennzeichen, die im Spiel je Detailstufe lebendig bleiben (alles andere wird eingebacken). Flammen werden immer
   zu EINEM Mesh je Modell verschmolzen (opts.flames) und im Shader gestreckt; aim/charge/berth/dock braucht das Spiel. */
export function keepFor(kind, detail) {
  const d = Math.max(0, Math.min(2, detail | 0));
  /* Schiffe: alles eingebacken (Instanzen teilen eine Vorlage; Wiegen/Drehen kleiner Teile sieht man von oben nicht,
     kostete bei Detail 2 aber je Teil einen Draw-Call). Stationen: nur Drehteile ab Detail 1, Umlauf ab Detail 2. */
  if (kind === 'ship') return [];
  if (kind === 'station') return d === 0 ? ['aim', 'charge', 'chargeAt', 'berth', 'dock'] : d === 1 ? ['aim', 'charge', 'chargeAt', 'berth', 'dock', 'spin'] : ['aim', 'charge', 'chargeAt', 'berth', 'dock', 'spin', 'orbit'];
  return d === 0 ? ['charge', 'chargeAt', 'berth', 'spin'] : d === 1 ? ['charge', 'chargeAt', 'berth', 'spin', 'orbit', 'sway', 'pulse'] : ['charge', 'chargeAt', 'berth', 'spin', 'orbit', 'sway', 'pulse', 'bob', 'blink'];
}
const BAKE = { glow: new Map(), quad: new Map(), fold: new Map(), quadGeo: null, flame: new Map() };
/* Flammenmaterial: Klon des Plume-Materials; der Vertex-Shader streckt jede Flamme entlang ihrer Achse
   (Attribut fdir = Anteil der Ecke entlang der Düsenachse) um den Faktor iFlame (je Instanz; ohne Instanzen 1)
   mal Flackern (Attribut fphase wie o.id in animate()). uT = Zeit, von entities.js gesetzt (flameTime). */
function flameMat(plume) {
  let m = BAKE.flame.get(plume); if (m) return m;
  m = plume.clone(); m.name = 'bakedFlame'; m.userData.isFlame = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = FLAME_T;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 fdir; attribute float fphase; uniform float uT;\n#ifdef USE_INSTANCING\nattribute float iFlame;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float fk = 1.0;\n#ifdef USE_INSTANCING\nfk = iFlame;\n#endif\nfloat fs = fk * (0.8 + sin(uT * 37.0 + fphase) * 0.12 + sin(uT * 13.0 + fphase * 3.0) * 0.08); transformed += fdir * (fs - 1.0); }');
  };
  m.customProgramCacheKey = () => 'bakedFlame';
  BAKE.flame.set(plume, m); return m;
}
/* Zeit aller Flammen-Shader setzen */
const FLAME_T = { value: 0 };   /* gemeinsame Zeit aller Flammen-Shader (auch geklonter Materialien) */
export function flameTime(t) { FLAME_T.value = t; }
/* Material klonen MIT Shader-Patch: Material.clone() übernimmt onBeforeCompile/customProgramCacheKey nicht (der Klon
   wäre ein ungepatchtes Standardmaterial) und kopiert userData per JSON – hier flach. */
export function cloneMat(m) {
  const ud = m.userData; m.userData = {};
  const c = m.clone(); m.userData = ud; c.userData = Object.assign({}, ud);
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
  return c;
}
/* Stations-Variante eines Materials (ein Klon je Station und Material, opts.station): Geschützköpfe (userData.aim)
   und Ladesegmente (userData.chargeAt) werden mit eingebacken; der Vertex-Shader dreht jede Ecke um den Drehpunkt
   ihres Kopfes (Attribute aimIdx, aimPivot; uniform uAim[16], Index 15 = kein Kopf) und der Fragment-Shader lässt
   Ecken mit Ladeschwelle cAt > uCharge weg. u = gemeinsame Uniform-Objekte der Station (userData.u). */
const AIM_N = 16;
function stationMat(m, u, ctx) {
  let c = ctx.get(m); if (c) return c;
  c = m.clone(); c.name = (m.name || '') + '+station'; c.userData.isStation = true; c.userData.u = u;
  /* Uniforms aus dem Material selbst (this.userData.u): ein Klon (cloneMat) mit eigenem u gehört zu einer anderen Station */
  c.onBeforeCompile = function (sh) {
    const uu = this.userData.u || u;
    sh.uniforms.uKick61=uu.uKick61; sh.uniforms.uAim = uu.uAim; sh.uniforms.uCharge = uu.uCharge;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uKick61; attribute float aimIdx; attribute vec3 aimPivot; attribute float cAt; uniform float uAim[' + AIM_N + ']; varying float vCAt;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float nA = uAim[int(aimIdx + 0.5)]; float nC = cos(nA), nS = sin(nA); objectNormal = vec3(nC * objectNormal.x + nS * objectNormal.z, objectNormal.y, -nS * objectNormal.x + nC * objectNormal.z); }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float pA = uAim[int(aimIdx + 0.5)]; float pC = cos(pA), pS = sin(pA); vec3 d = transformed - aimPivot; transformed = aimPivot + vec3(pC * d.x + pS * d.z, d.y, -pS * d.x + pC * d.z); if(aimIdx < 0.5) transformed.xz -= uKick61; vCAt = cAt; }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCharge; varying float vCAt;')
      .replace('#include <clipping_planes_fragment>', 'if (vCAt >= 0.0 && vCAt > uCharge) discard;\n#include <clipping_planes_fragment>');
  };
  const base = m.customProgramCacheKey && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? m.customProgramCacheKey() : '';
  c.customProgramCacheKey = () => 'station|' + base;
  ctx.set(m, c); return c;
}
/* Gebackene Station (Vorlage, bake mit station: true) für eine weitere Station klonen: Geometrien geteilt, eigene
   Uniforms (Zielwinkel, Ladung) und dazu je Material ein Klon, der sie benutzt. */
export function cloneStation(T) {
  const u = T.userData.u, heads = T.userData.heads; T.userData.u = undefined; T.userData.heads = undefined;
  const g = T.clone(true); T.userData.u = u; T.userData.heads = heads;
  if (!u) return g;
  /* ohne Geschützköpfe und Ladesegmente braucht die Station keine eigenen Uniforms: Materialien der Vorlage teilen
     (gleiches Material hintereinander → three.js spart das Neusetzen aller Uniforms je Draw-Call) */
  if (T.userData.cAt === undefined) { let c = false; T.traverse(o => { if (o.geometry && o.geometry.attributes.cAt && o.geometry.attributes.cAt.array.some(v => v >= 0)) c = true; }); T.userData.cAt = c; }
  if (!heads.length && !T.userData.cAt) { g.userData.u = u; g.userData.heads = heads; return g; }
  const U = { uKick61:{value:new THREE.Vector2()}, uAim: { value: new Float32Array(AIM_N) }, uCharge: { value: 1 } }, map = new Map();
  g.traverse(o => { if (o.material && o.material.userData.isStation) { let c = map.get(o.material); if (!c) { c = cloneMat(o.material); c.userData.u = U; map.set(o.material, c); } o.material = c; } });
  g.userData.u = U; g.userData.heads = heads;
  return g;
}
/* Ladung 0…1 einer gebackenen Station/eines Tores: Shader-Segmente und lebendige charge-Knoten */
export function applyCharge(root, k) { if (root.userData.u) root.userData.u.uCharge.value = k; setCharge(root, k); }
/* Zielwinkel (rad wie ang) aller Geschützköpfe einer gebackenen Station */
export function applyAim(root, aimA) {
  const u = root.userData.u, heads = root.userData.heads; if (!u || !heads) return;
  for (let i = 0; i < heads.length; i++) u.uAim.value[i] = Math.PI / 2 - aimA - heads[i].base;
}
/* Textur-Kennung (Bildquelle) für Material-Signaturen */
const texId = t => t && t.source ? t.source.uuid : t ? t.uuid : '';
/* Signatur: gleiche Signatur → dasselbe Material nach dem Falten der Texturkachelung */
function matSig(m) {
  if (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && m.customProgramCacheKey() !== '') return 'u|' + m.uuid;
  const base = [m.type, m.transparent ? 1 : 0, m.opacity, m.blending, m.side, m.depthWrite ? 1 : 0, m.depthTest ? 1 : 0, m.toneMapped ? 1 : 0, m.vertexColors ? 1 : 0, m.polygonOffset ? m.polygonOffsetFactor : '', m.alphaTest];
  if (m.isMeshStandardMaterial) return 'std|' + base.join(',') + '|' + m.color.getHex() + '|' + m.emissive.getHex() + '|' + m.emissiveIntensity + '|' + m.metalness + '|' + m.roughness + '|' + (m.flatShading ? 1 : 0) + '|' + m.bumpScale + '|' + m.envMapIntensity + '|' + texId(m.map) + '|' + texId(m.bumpMap) + '|' + texId(m.emissiveMap) + '|' + texId(m.roughnessMap) + '|' + texId(m.metalnessMap) + '|' + texId(m.alphaMap) + '|' + texId(m.normalMap);
  if (m.isMeshBasicMaterial) return 'bas|' + base.join(',') + '|' + (m.map ? m.color.getHex() : 'vc') + '|' + texId(m.map) + '|' + texId(m.alphaMap);
  return 'u|' + m.uuid;
}
/* Texturkachelung des Materials: alle Texturen müssen dieselbe haben, sonst nicht faltbar */
function matTile(m) {
  let rep = null;
  for (const k of ['map', 'bumpMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'normalMap']) {
    const t = m[k]; if (!t) continue;
    const r = [t.repeat.x, t.repeat.y, t.offset.x, t.offset.y];
    if (!rep) rep = r; else if (r.some((v, i) => Math.abs(v - rep[i]) > 1e-6)) return null;
  }
  return rep || [1, 1, 0, 0];
}
/* kanonisches Material je Signatur (Kachelung 1, Versatz 0); einfarbige Basismaterialien → Vertexfarben */
function canonMat(m) {
  if (m.isMeshBasicMaterial && !m.map && !m.alphaMap && !m.vertexColors) {
    const key = ['g', m.transparent ? 1 : 0, m.opacity, m.blending, m.side, m.depthWrite ? 1 : 0, m.depthTest ? 1 : 0, m.toneMapped ? 1 : 0].join(',');
    let c = BAKE.glow.get(key);
    if (!c) { c = m.clone(); c.color.set(1, 1, 1); c.vertexColors = true; c.name = 'bakedGlow'; BAKE.glow.set(key, c); }
    return { mat: c, color: m.color, tile: [1, 1, 0, 0] };
  }
  const tile = matTile(m);
  if (!tile) return { mat: m, color: null, tile: null };
  const sig = matSig(m);
  if (sig.startsWith('u|')) return { mat: m, color: null, tile: null };
  let c = BAKE.fold.get(sig);
  if (!c) {
    if (tile[0] === 1 && tile[1] === 1 && tile[2] === 0 && tile[3] === 0) c = m;
    else {
      c = m.clone();
      for (const k of ['map', 'bumpMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'normalMap']) if (c[k]) { c[k] = c[k].clone(); c[k].repeat.set(1, 1); c[k].offset.set(0, 0); c[k].needsUpdate = true; }
    }
    BAKE.fold.set(sig, c);
  }
  return { mat: c, color: null, tile: c === m ? null : tile };
}
/* Sprite-Material → Quad-Material (zwischengespeichert) */
function quadMat(sm) {
  let q = BAKE.quad.get(sm);
  if (!q) { q = new THREE.MeshBasicMaterial({ map: sm.map, color: sm.color.clone(), transparent: true, opacity: sm.opacity, blending: sm.blending, depthWrite: false, depthTest: sm.depthTest, side: THREE.DoubleSide, toneMapped: sm.toneMapped, fog: false }); BAKE.quad.set(sm, q); }
  return q;
}
export function bake(root, opts = {}) {
  const keep = (opts.keep || LIVE).filter(k => !(opts.flames && k === 'flame') && !(opts.station && (k === 'aim' || k === 'chargeAt'))), live = o => o === root || isLive(o, keep);
  /* nächster Knoten mit Kennzeichen key (eigener oder Vorfahr) bis zum lebendigen Besitzer */
  const upTo = (o, key) => { for (let p = o; p && p !== root && !(p !== o && live(p)); p = p.parent) if (p.userData[key] !== undefined && p.userData[key] !== false) return p; return null; };
  const flameOf = o => opts.flames ? upTo(o, 'flame') : null;
  /* Station: Geschützköpfe nummerieren (höchstens 15), gemeinsame Uniforms, Materialklone je Station */
  let heads = null, U = null; const ctx = new Map();
  if (opts.station) {
    heads = []; root.traverse(o => { if (o.userData.aim && heads.length < AIM_N - 1) { heads.push({ node: o, base: o.rotation.y }); o.userData.aimHold = true; } });
    U = { uKick61:{value:new THREE.Vector2()}, uAim: { value: new Float32Array(AIM_N) }, uCharge: { value: 1 } };
    root.userData.u = U; root.userData.heads = heads;
  }
  if (opts.drop) root.traverse(o => { for (const k of opts.drop) delete o.userData[k]; });
  /* Fassung 37: Schiffe – Geschütztürme (userData.turret) mit senkrechter Achse bekommen je Ecke Drehpunkt und
     Ruherichtung (Attribut tAim: an, Drehpunkt x, z, Ruhewinkel um Y); der Shader dreht sie je Instanz zum Ziel.
     Seitlich oder schräg montierte Türme bleiben fest. */
  let turs = null;
  if (opts.shipAim) {
    root.updateMatrixWorld(true); const iv = new THREE.Matrix4().copy(root.matrixWorld).invert(), tm = new THREE.Matrix4();
    root.traverse(o => { if (!o.userData.turret || turs && turs.has(o)) return; for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.turret) return;
      tm.multiplyMatrices(iv, o.matrixWorld); const e = tm.elements, ux = e[4], uy = e[5], uz = e[6], ul = Math.hypot(ux, uy, uz) || 1;
      if (Math.abs(uy / ul) < 0.9) return;
      /* Fassung 38: Rohrmündung (Höhe, Länge entlang der Ruherichtung) für Mündungsfeuer und Strahlen */
      const rest = Math.atan2(e[8], e[10]), dx = Math.sin(rest), dz = Math.cos(rest), bb = new THREE.Box3().setFromObject(o); let len = 0;
      for (const cx of [bb.min.x, bb.max.x]) for (const cz of [bb.min.z, bb.max.z]) len = Math.max(len, (cx - e[12]) * dx + (cz - e[14]) * dz);
      (turs || (turs = new Map())).set(o, { x: e[12], z: e[14], rest, y: bb.isEmpty() ? e[13] : bb.min.y * 0.35 + bb.max.y * 0.65, len: Math.max(0.5, len) }); });
    if (turs) root.userData.turs = [...turs.values()];
  }
  /* Meshes mit Kindern: Körper abtrennen, Knoten wird Gruppe */
  const split = [];
  root.traverse(o => { if ((o.isMesh || o.isSprite) && o.children.length && !o.isInstancedMesh) split.push(o); });
  for (const o of split) {
    const g = new THREE.Group(); g.position.copy(o.position); g.rotation.copy(o.rotation); g.scale.copy(o.scale); g.userData = o.userData; g.name = o.name; g.visible = o.visible;
    for (const c of [...o.children]) g.add(c);
    const body = o.isMesh ? new THREE.Mesh(o.geometry, o.material) : new THREE.Sprite(o.material); body.castShadow = o.castShadow; body.receiveShadow = o.receiveShadow; body.renderOrder = o.renderOrder;
    g.add(body); o.parent.add(g); o.parent.remove(o);
  }
  /* Sprites → Quads */
  if (opts.face) {
    if (!BAKE.quadGeo) BAKE.quadGeo = new THREE.PlaneGeometry(1, 1);
    root.updateMatrixWorld(true);
    const q = []; root.traverse(o => { if (o.isSprite && !live(o)) q.push(o); });
    const dir = opts.faceDir || new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3(), rq = new THREE.Quaternion();
    for (const s of q) {
      s.matrixWorld.decompose(p, rq, sc);
      const mesh = new THREE.Mesh(BAKE.quadGeo, quadMat(s.material)); mesh.renderOrder = s.renderOrder;
      /* Weltlage: Mitte des Sprites, Größe aus der Skalierung, Blick zur Kamera (cam) oder nach oben (up) */
      const par = s.parent; par.updateMatrixWorld(true); m4.copy(par.matrixWorld).invert();
      mesh.position.copy(p).applyMatrix4(m4);
      const up = opts.face === 'up' ? new THREE.Vector3(0, 1, 0) : dir;
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up.clone().normalize());
      const inv = new THREE.Quaternion(); par.matrixWorld.decompose(new THREE.Vector3(), inv, new THREE.Vector3()); mesh.quaternion.premultiply(inv.invert());
      if (s.material.rotation) mesh.rotateZ(s.material.rotation);
      mesh.scale.set(sc.x, sc.y, 1); mesh.userData = s.userData; mesh.name = s.name;
      par.add(mesh); par.remove(s);
    }
  }
  root.updateMatrixWorld(true);
  /* Eimer: lebendiger Besitzer → (Schlüssel → Liste) */
  const owner = o => { let p = o.parent; while (p && !live(p)) p = p.parent; return p || root; };
  const buckets = new Map(), rm = [];
  root.traverse(o => {
    if (o === root || live(o) || o.isInstancedMesh || o.isLine) return;
    if (!(o.isMesh || o.isPoints)) return;
    if (o.children.length) return;
    /* unsichtbare Teile fallen weg – außer Ladesegmente (chargeAt), die nur gerade aus sind */
    let vis = true; for (let p = o.parent; p && p !== root && !live(p); p = p.parent) if (!p.visible && p.userData.chargeAt === undefined) { vis = false; break; }
    if ((!o.visible && o.userData.chargeAt === undefined) || !vis) { rm.push(o); return; }
    const fl = flameOf(o), geo = o.geometry; let c = fl ? { mat: flameMat(o.material), color: null, tile: null } : canonMat(o.material);
    if (!geo || !geo.attributes.position) return;
    const st = !!(opts.station && !fl && !o.isPoints); if (st) c = { mat: stationMat(c.mat, U, ctx), color: c.color, tile: c.tile };
    const attrs = Object.keys(geo.attributes).filter(k => k !== 'color' || !c.color).sort().join(',');
    const key = (o.isPoints ? 'P' : 'M') + '|' + c.mat.uuid + '|' + attrs + '|' + (c.mat.isMeshBasicMaterial ? 0 : o.castShadow ? 1 : 0) + '|' + o.renderOrder + (fl ? '|F' : '');
    const b = owner(o); if (!buckets.has(b)) buckets.set(b, new Map());
    const mm = buckets.get(b); if (!mm.has(key)) mm.set(key, { mat: c.mat, items: [], points: o.isPoints, shadow: false, recv: false, order: o.renderOrder, flame: !!fl, station: st });
    const e = mm.get(key); const hd = st ? upTo(o, 'aim') : null, ca = st ? upTo(o, 'chargeAt') : null;
    let tu = null; if (turs && !fl && !o.isPoints) for (let p = o; p && p !== root; p = p.parent) if (turs.has(p)) { tu = turs.get(p); break; }
    if (tu) e.tur = true;
    e.items.push({ o, color: c.color, tile: c.tile, fl, head: hd ? heads.findIndex(h => h.node === hd) : -1, cat: ca ? ca.userData.chargeAt : -1, tu }); e.shadow ||= o.castShadow && !c.mat.isMeshBasicMaterial; e.recv ||= o.receiveShadow;
  });
  for (const o of rm) o.parent.remove(o);
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [b, mm] of buckets) {
    inv.copy(b.matrixWorld).invert();
    for (const e of mm.values()) {
      const one = e.items.length === 1 && !e.items[0].color && !e.items[0].tile && !e.flame && !e.station && !e.tur && e.items[0].o.parent === b;
      if (one) continue; /* schon ein einzelnes Mesh direkt am Besitzer */
      /* Attribute des Ergebnisses: alle gemeinsamen (position, normal, uv, color, vein, …); nicht indiziert */
      const first = e.items[0].o.geometry, names = Object.keys(first.attributes).filter(k => k !== 'color' || !e.items[0].color).sort((a, b) => (a === 'position' ? -1 : b === 'position' ? 1 : 0));
      const sizes = {}; for (const k of names) sizes[k] = first.attributes[k].itemSize;
      const wantColor = !!e.items[0].color; if (wantColor) { names.push('color'); sizes.color = 3; }
      const needNormal = !e.points && !names.includes('normal'); if (needNormal) { names.push('normal'); sizes.normal = 3; }
      if (e.flame) { names.push('fdir', 'fphase'); sizes.fdir = 3; sizes.fphase = 1; }
      if (e.station) { names.push('aimIdx', 'aimPivot', 'cAt'); sizes.aimIdx = 1; sizes.aimPivot = 3; sizes.cAt = 1; }
      if (e.tur) { names.push('tAim'); sizes.tAim = 4; }
      const fb = new THREE.Vector3(), fa = new THREE.Vector3(), fm = new THREE.Matrix4(), pv = new THREE.Vector3();
      let total = 0; for (const it of e.items) { const g = it.o.geometry; total += g.index ? g.index.count : g.attributes.position.count; }
      const out = {}; for (const k of names) out[k] = new Float32Array(total * sizes[k]);
      let w = 0;
      for (const it of e.items) {
        const o = it.o, g = o.geometry; if (needNormal && !g.attributes.normal) g.computeVertexNormals();
        rel.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(rel);
        const flip = !e.points && rel.determinant() < 0, idx = g.index, cnt = idx ? idx.count : g.attributes.position.count, step = e.points ? 1 : 3;
        /* Flamme: Düsenursprung und -achse (lokal +Z des Flammenknotens) im Besitzerraum */
        if (it.fl) { fm.multiplyMatrices(inv, it.fl.matrixWorld); fb.setFromMatrixPosition(fm); fa.set(fm.elements[8], fm.elements[9], fm.elements[10]).normalize(); }
        /* Geschützkopf: Drehpunkt im Besitzerraum */
        if (it.head >= 0) { fm.multiplyMatrices(inv, heads[it.head].node.matrixWorld); pv.setFromMatrixPosition(fm); }
        for (let i = 0; i < cnt; i += step) for (let j = 0; j < step; j++) {
          const vi = idx ? idx.getX(i + (flip ? [0, 2, 1][j] : j)) : i + (flip ? [0, 2, 1][j] : j);
          for (const k of names) {
            const a = g.attributes[k], s = sizes[k], dst = out[k], base = w * s;
            if (k === 'position') { v.fromBufferAttribute(a, vi).applyMatrix4(rel); dst[base] = v.x; dst[base + 1] = v.y; dst[base + 2] = v.z; }
            else if (k === 'normal') { if (a) { v.fromBufferAttribute(a, vi).applyMatrix3(n3).normalize(); dst[base] = v.x; dst[base + 1] = v.y; dst[base + 2] = v.z; } }
            else if (k === 'color' && it.color) { dst[base] = it.color.r; dst[base + 1] = it.color.g; dst[base + 2] = it.color.b; }
            else if (k === 'uv' && it.tile) { dst[base] = a.getX(vi) * it.tile[0] + it.tile[2]; dst[base + 1] = a.getY(vi) * it.tile[1] + it.tile[3]; }
            else if (k === 'fdir') { const d = (out.position[w * 3] - fb.x) * fa.x + (out.position[w * 3 + 1] - fb.y) * fa.y + (out.position[w * 3 + 2] - fb.z) * fa.z; dst[base] = fa.x * d; dst[base + 1] = fa.y * d; dst[base + 2] = fa.z * d; }
            else if (k === 'fphase') dst[base] = (it.fl.id % 1000) * 0.137;
            else if (k === 'aimIdx') dst[base] = it.head >= 0 ? it.head : AIM_N - 1;
            else if (k === 'aimPivot') { if (it.head >= 0) { dst[base] = pv.x; dst[base + 1] = pv.y; dst[base + 2] = pv.z; } }
            else if (k === 'cAt') dst[base] = it.cat;
            else if (k === 'tAim') { if (it.tu) { dst[base] = 1; dst[base + 1] = it.tu.x; dst[base + 2] = it.tu.z; dst[base + 3] = it.tu.rest; } }
            else if (a) { for (let c = 0; c < s; c++) dst[base + c] = a.array[vi * a.itemSize + c]; }
          }
          w++;
        }
        o.parent.remove(o);
      }
      const geo = new THREE.BufferGeometry();
      for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(out[k], sizes[k]));
      geo.computeBoundingSphere();
      let m;
      if (e.points) m = new THREE.Points(geo, e.mat);
      else { m = new THREE.Mesh(geo, e.mat); m.castShadow = e.shadow; m.receiveShadow = e.recv; }
      m.renderOrder = e.order; m.name = 'baked'; b.add(m);
    }
  }
  /* leere Gruppen entfernen */
  const prune = o => { for (const c of [...o.children]) { prune(c); if (!c.isMesh && !c.isSprite && !c.isPoints && !c.isLine && !c.children.length && !live(c)) o.remove(c); } };
  prune(root);
  return root;
}
/* Anzahl der Zeichenaufrufe eines Baums (sichtbare Meshes, Sprites, Punkte, Linien) */
export function drawCount(root) { let n = 0; root.traverse(o => { if ((o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.visible) n++; }); return n; }

/* ------------------------------------------------------------ Fernmodell (LOD)
   Für kleine Zoomstufen: das ganze (ungebackene) Modell als EIN Mesh mit Vertexfarben – je Teil die mittlere
   Farbe seines Materials (Grundfarbe × Mittelwert der Textur) und sein Leuchten (emissive × Intensität, bei
   Leuchtmaterialien die Farbe selbst) im Attribut ecol. Teile kleiner als minR Einheiten (Nieten, Lichter,
   Antennen), Sprites, Punkte, Flammen und sehr durchsichtige Teile fallen weg. Ein Draw-Call je Modell, deutlich
   weniger Dreiecke; aus zwei Metern Abstand nicht vom Vollmodell zu unterscheiden. */
const FAR = { avg: new Map(), mat: new Map(), col: new WeakMap() };
function texAvg(t) {
  const k = t.source ? t.source.uuid : t.uuid; let c = FAR.avg.get(k); if (c) return c;
  c = new THREE.Color(1, 1, 1);
  try { const img = t.image; if (img && img.width) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(img, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; c.setRGB(d[0] / 255, d[1] / 255, d[2] / 255, t.colorSpace === THREE.SRGBColorSpace ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace); } } catch (e) { /* ohne Bild: weiß */ }
  FAR.avg.set(k, c); return c;
}
function matColor(m) {
  let r = FAR.col.get(m); if (r) return r;
  const col = new THREE.Color(0, 0, 0), ecol = new THREE.Color(0, 0, 0);
  if (m.isMeshBasicMaterial) { ecol.copy(m.color); if (m.map) ecol.multiply(texAvg(m.map)); }
  else { col.copy(m.color || new THREE.Color(1, 1, 1)); if (m.map) col.multiply(texAvg(m.map)); if (m.emissive && m.emissiveIntensity > 0) { ecol.copy(m.emissive).multiplyScalar(m.emissiveIntensity); if (m.emissiveMap) ecol.multiply(texAvg(m.emissiveMap)); } }
  r = { col, ecol, vc: !!m.vertexColors }; FAR.col.set(m, r); return r;
}
export function farMaterial(kind = 'normal') {
  let m = FAR.mat.get(kind); if (m) return m;
  m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.52, flatShading: false }); m.name = 'far|' + kind;   /* Fassung 25: weniger Metall – sonst wirken die Detailstufen dunkler als das volle Modell */ m.userData.uEmis = { value: kind === 'wreck' ? 0.08 : 1 };
  if (kind === 'wreck') { m.color.setScalar(0.4); m.roughness = 0.8; } else m.color.setScalar(1.3);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uEmis = m.userData.uEmis;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 ecol; varying vec3 vEcol;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEcol = ecol;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEmis; varying vec3 vEcol;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEcol * uEmis;');
  };
  m.customProgramCacheKey = () => 'far';
  FAR.mat.set(kind, m); return m;
}
export function farGeometry(model, minR = 1.5) {
  model.updateMatrixWorld(true);
  const list = [], v = new THREE.Vector3(), sc = new THREE.Vector3();
  model.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
    for (let p = o.parent; p && p !== model; p = p.parent) if (!p.visible && p.userData.chargeAt === undefined) return;
    if (o.userData.flame || (o.material.transparent && o.material.opacity < 0.5) || (o.material.map && o.material.transparent && o.material.depthWrite === false)) return;
    const g = o.geometry; if (!g || !g.attributes.position) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    sc.setFromMatrixScale(o.matrixWorld); const R = g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z);
    if (R < minR) return;
    list.push(o);
  });
  let total = 0; for (const o of list) { const g = o.geometry; total += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), E = new Float32Array(total * 3);
  const n3 = new THREE.Matrix3(); let w = 0;
  for (const o of list) {
    const g = o.geometry, mc = matColor(o.material), m4 = o.matrixWorld; n3.getNormalMatrix(m4);
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal, vc = mc.vc ? g.attributes.color : null, idx = g.index, cnt = idx ? idx.count : pos.count, flip = m4.determinant() < 0;
    for (let i = 0; i < cnt; i += 3) for (let j = 0; j < 3; j++) {
      const vi = idx ? idx.getX(i + (flip ? [0, 2, 1][j] : j)) : i + (flip ? [0, 2, 1][j] : j);
      v.fromBufferAttribute(pos, vi).applyMatrix4(m4); P[w * 3] = v.x; P[w * 3 + 1] = v.y; P[w * 3 + 2] = v.z;
      v.fromBufferAttribute(nor, vi).applyMatrix3(n3).normalize(); N[w * 3] = v.x; N[w * 3 + 1] = v.y; N[w * 3 + 2] = v.z;
      let cr = mc.col.r, cg = mc.col.g, cb = mc.col.b, er = mc.ecol.r, eg = mc.ecol.g, eb = mc.ecol.b;
      if (vc) { const r = vc.getX(vi), gg = vc.getY(vi), b = vc.getZ(vi); if (o.material.isMeshBasicMaterial) { er *= r; eg *= gg; eb *= b; } else { cr *= r; cg *= gg; cb *= b; } }
      C[w * 3] = cr; C[w * 3 + 1] = cg; C[w * 3 + 2] = cb; E[w * 3] = er; E[w * 3 + 1] = eg; E[w * 3 + 2] = eb;
      w++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('ecol', new THREE.BufferAttribute(E, 3));
  geo.computeBoundingSphere();
  return geo;
}

/* Fassung 25: Vereinfachung für Detailstufen – Eckpunkt-Bündelung auf einem Raster (schnell, O(n)) über der flachen
   Dreieckssuppe aus farGeometry (position, normal, color, ecol, nicht indiziert). Eckpunkte in derselben Rasterzelle
   verschmelzen auf ihren Mittelpunkt; Dreiecke mit zwei Ecken in einer Zelle fallen weg, doppelte (gleich orientierte)
   ebenso. Die Zellgröße wird per Halbierung gesucht, bis die Dreieckszahl ungefähr dem Ziel entspricht. Dünne Teile
   (Flügel, Platten) bleiben als Fläche in der Mitte erhalten; Farben bleiben je Dreieck. */
function clusterOnce(P, N, cell, mn, out) {
  const n = P.length / 3, cid = new Int32Array(n), map = new Map(); let k = 0;
  const inv = 1 / cell;
  for (let i = 0; i < n; i++) {
    const x = Math.floor((P[i * 3] - mn.x) * inv), y = Math.floor((P[i * 3 + 1] - mn.y) * inv), z = Math.floor((P[i * 3 + 2] - mn.z) * inv);
    const key = x + y * 2048 + z * 4194304; let c = map.get(key); if (c === undefined) { c = k++; map.set(key, c); } cid[i] = c;
  }
  const keep = [], seen = new Set();
  for (let t = 0; t < n / 3; t++) {
    const a = cid[t * 3], b = cid[t * 3 + 1], c = cid[t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    /* gleiche Orientierung = gleiche zyklische Folge: kleinste Zelle nach vorn drehen */
    let p = a, q = b, r = c; if (q < p && q < r) { p = b; q = c; r = a; } else if (r < p && r < q) { p = c; q = a; r = b; }
    const key = p + ',' + q + ',' + r; if (seen.has(key)) continue; seen.add(key); keep.push(t);
  }
  if (out) { out.cid = cid; out.k = k; }
  return keep;
}
export function decimateGeometry(geo, target) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.color.array, Ec = geo.attributes.ecol ? geo.attributes.ecol.array : null;
  const tris = P.length / 9; if (tris <= target * 1.15) return geo;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox, mn = bb.min, size = Math.max(bb.max.x - mn.x, bb.max.y - mn.y, bb.max.z - mn.z, 1e-3);
  let lo = size / 400, hi = size / 3, best = null, bestCell = hi;
  for (let it = 0; it < 12; it++) {
    const cell = Math.sqrt(lo * hi), keep = clusterOnce(P, N, cell, mn, null);
    if (keep.length > target) lo = cell; else { hi = cell; best = keep; bestCell = cell; }
    if (best && Math.abs(best.length - target) < target * 0.12) break;
  }
  const out = {}; const keep = clusterOnce(P, N, bestCell, mn, out); const cid = out.cid, k = out.k;
  /* Mittelpunkte und gemittelte Normalen je Zelle */
  const cp = new Float32Array(k * 3), cn = new Float32Array(k * 3), cc = new Uint32Array(k);
  for (let i = 0; i < cid.length; i++) { const c = cid[i]; cp[c * 3] += P[i * 3]; cp[c * 3 + 1] += P[i * 3 + 1]; cp[c * 3 + 2] += P[i * 3 + 2]; cn[c * 3] += N[i * 3]; cn[c * 3 + 1] += N[i * 3 + 1]; cn[c * 3 + 2] += N[i * 3 + 2]; cc[c]++; }
  for (let c = 0; c < k; c++) { const m = 1 / Math.max(1, cc[c]); cp[c * 3] *= m; cp[c * 3 + 1] *= m; cp[c * 3 + 2] *= m; const l = Math.hypot(cn[c * 3], cn[c * 3 + 1], cn[c * 3 + 2]) || 1; cn[c * 3] /= l; cn[c * 3 + 1] /= l; cn[c * 3 + 2] /= l; }
  const m = keep.length * 3, P2 = new Float32Array(m * 3), N2 = new Float32Array(m * 3), C2 = new Float32Array(m * 3), E2 = new Float32Array(m * 3);
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
  let w = 0;
  for (const t of keep) {
    const i0 = t * 3, c0 = cid[i0], c1 = cid[i0 + 1], c2 = cid[i0 + 2];
    /* Flächennormale als Rückfall, wenn die gemittelte Zellnormale gegen die Fläche zeigt (Kanten verschmolzen) */
    e1.set(cp[c1 * 3] - cp[c0 * 3], cp[c1 * 3 + 1] - cp[c0 * 3 + 1], cp[c1 * 3 + 2] - cp[c0 * 3 + 2]); e2.set(cp[c2 * 3] - cp[c0 * 3], cp[c2 * 3 + 1] - cp[c0 * 3 + 1], cp[c2 * 3 + 2] - cp[c0 * 3 + 2]); fn.crossVectors(e1, e2).normalize();
    for (let j = 0; j < 3; j++) {
      const i = i0 + j, c = cid[i];
      P2[w * 3] = cp[c * 3]; P2[w * 3 + 1] = cp[c * 3 + 1]; P2[w * 3 + 2] = cp[c * 3 + 2];
      let nx = cn[c * 3], ny = cn[c * 3 + 1], nz = cn[c * 3 + 2]; if (nx * fn.x + ny * fn.y + nz * fn.z < 0.35) { nx = fn.x; ny = fn.y; nz = fn.z; }
      N2[w * 3] = nx; N2[w * 3 + 1] = ny; N2[w * 3 + 2] = nz;
      C2[w * 3] = C[i * 3]; C2[w * 3 + 1] = C[i * 3 + 1]; C2[w * 3 + 2] = C[i * 3 + 2];
      if (Ec) { E2[w * 3] = Ec[i * 3]; E2[w * 3 + 1] = Ec[i * 3 + 1]; E2[w * 3 + 2] = Ec[i * 3 + 2]; }
      w++;
    }
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g2.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(C2, 3)); g2.setAttribute('ecol', new THREE.BufferAttribute(E2, 3));
  g2.computeBoundingSphere(); g2.computeBoundingBox();
  return g2;
}
