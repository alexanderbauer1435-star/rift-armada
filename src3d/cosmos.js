/* Fassung 51: Nahtlose, deterministische Nebel und Planeten. Die aufwendige
   Struktur wird beim Kartenaufbau erzeugt. Pro Bild genügen Texturzugriffe.
   Alle Zufallsfolgen bleiben vom Spielzustand getrennt. */
import { rng } from './models/kit.js';

const TAU = Math.PI * 2;
const saturate = v => Math.max(0, Math.min(1, v));
function smooth(a, b, x) {
  const t = saturate((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/* Periodisches Werterauschen mit geschlossenen Kanten auf beiden Achsen.
   n ist stets eine Zweierpotenz. */
function lattice(seed) {
  const r = rng(seed), a = new Float32Array(256 * 256);
  for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
  return (u, v, n) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let fx = x - i, fy = y - j;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const mask = n - 1, p = i & mask, q = (i + 1) & mask;
    const k = (j & mask) << 8, l = ((j + 1) & mask) << 8;
    const t = a[k + p] * (1 - fx) + a[k + q] * fx;
    return t + fy * (a[l + p] * (1 - fx) + a[l + q] * fx - t);
  };
}
function pixels(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), data = ctx.createImageData(w, h), d = data.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    draw(d, i, (x + 0.5) / w, (y + 0.5) / h);
    d[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

/* Warmes Staubband an einer zerklüfteten Emissionsfront. Die dunklen Taschen
   halten helle Antriebe, Strahlen und Ressourcensymbole gut erkennbar. */
export function deepSpace(map, low, ultra) {
  const side = low ? 384 : ultra ? 1024 : 640;
  const n = lattice(317), rand = rng(841), storm = ['storm', 'maelstrom', 'crown', 'quarantine'].includes(map.id);
  const ash = ['ashfall', 'narrows', 'pinwheel', 'keep'].includes(map.id);
  const diffuse = ash ? [46, 22, 16] : storm ? [27, 21, 54] : [9, 33, 54];
  const ridge = ash ? [56, 32, 12] : storm ? [28, 38, 51] : [14, 33, 36];
  const dust = ash ? [34, 15, 25] : storm ? [36, 16, 29] : [38, 14, 32];
  const tex = pixels(side, side, (d, i, u, v) => {
    const x = u + 0.096 * n(u, v, 4) + 0.014 * n(u, v, 16);
    const y = v + 0.068 * n(u + 0.36, v, 4) + 0.009 * n(v, u, 32);
    const detail = 0.15 * n(x, y, 32) + 0.09 * n(x, y, 64) + 0.074 * n(x, y, 128) + 0.041 * n(x, y, 256);
    const f = n(x, y, 4) * 0.56 + n(x, y, 8) * 0.3 + n(x, y, 16) * 0.18 + detail;
    const plane = Math.sin(TAU * (x - y + 0.15 * f));
    const arm = Math.exp(-3.3 * plane * plane);
    const intensity = (0.25 + 0.75 * arm) * smooth(-0.74, 0.74, f);
    const core = (0.15 + 0.85 * arm) * smooth(0.48, 0.0, Math.abs(f + 0.09)) * (0.7 + detail);
    const warm = Math.max(0, n(u + 0.2, v, 4) + 0.25) * smooth(0.18, -0.5, f) * (0.3 + arm);
    const light = rand() * 2 + (rand() > 0.979 ? rand() * (16 + 44 * core) : 0);
    d[i] = 4 + diffuse[0] * intensity + ridge[0] * core + dust[0] * warm + light;
    d[i + 1] = 7 + diffuse[1] * intensity + ridge[1] * core + dust[1] * warm + light;
    d[i + 2] = 15 + diffuse[2] * intensity + ridge[2] * core + dust[2] * warm + light;
  });
  const ctx = tex.getContext('2d');
  /* Wenige ferne Sterne mit weichen Höfen, keine animierten Lichtblitze. */
  for (let i = 0; i < 80; i++) {
    const x = (0.018 + rand() * 0.964) * side, y = (0.018 + rand() * 0.964) * side;
    const size = (0.0016 + 0.0095 * Math.pow(rand(), 4)) * side;
    const col = i % 4 === 0 ? '255,199,155' : '142,195,255';
    const halo = ctx.createRadialGradient(x, y, 0, x, y, size);
    halo.addColorStop(0, 'rgba(255,255,255,.82)'); halo.addColorStop(0.15, 'rgba(' + col + ',.3)');
    halo.addColorStop(0.5, 'rgba(' + col + ',.07)'); halo.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = halo; ctx.fillRect(x - size, y - size, 2 * size, 2 * size);
  }
  return tex;
}

/* Eine Wolkenkarte für alle Planeten. Orange Punkte auf dem zweiten Kanal
   ergeben kleine Lichtinseln auf der Nachtseite. */
export function weather(low) {
  const n = lattice(971), r = rng(96), width = low ? 256 : 512;
  return pixels(width, width / 2, (d, i, u, v) => {
    const x = u + 0.04 * n(u, v, 8) + 0.05 * Math.sin(v * TAU * 3);
    const y = v + 0.06 * n(u, v, 4);
    const f = n(x, y, 8) * 0.49 + n(x, y, 16) * 0.28 + n(x, y, 32) * 0.15 + n(x, y, 64) * 0.12 + n(x, y, 128) * 0.09;
    d[i] = smooth(-0.02, 0.55, f) * 255;
    const urban = n(x, y, 16) * 0.6 + n(x, y, 32) * 0.41 + 0.23 * n(x, y, 64);
    d[i + 1] = smooth(0.06, 0.76, urban) * (r() > 0.81 ? 220 : 8);
    d[i + 2] = 128 + n(x, y, 64) * 126;
  });
}
export function rockyWorld(fac, low, ultra) {
  const mars = fac === 'mars', n = lattice(mars ? 147 : 431);
  const w = low ? 384 : ultra ? 1024 : 640;
  const c = pixels(w, w / 2, (d, i, u, v) => {
    const x = u + 0.036 * n(u, v, 8), y = v + 0.046 * n(v, u, 8);
    const f = n(x, y, 4) * 0.56 + n(x, y, 8) * 0.3 + n(x, y, 16) * 0.18 +
      n(x, y, 32) * 0.12 + n(x, y, 64) * 0.07 + n(x, y, 128) * 0.05 + n(x, y, 256) * 0.04;
    const lat = Math.abs(v - 0.5) * 2;
    const ice = smooth(mars ? 0.87 : 0.68, 0.96, lat + f * 0.19 + n(x, y, 32) * 0.035);
    let red, green, blue;
    if (mars) {
      const relief = f * 65 + n(x, y, 128) * 9;
      const rift = smooth(0.028, 0.004, Math.abs(y - 0.55 - 0.04 * Math.sin(x * 13))) * smooth(0.1, 0.3, x) * smooth(0.83, 0.76, x);
      red = 166 + relief - 75 * rift; green = 75 + relief - 44 * rift; blue = 38 + relief * 0.55 - 22 * rift;
    } else {
      const shore = smooth(0.01, 0.11, f), sand = smooth(0.15, 0.06, f);
      const high = smooth(0.27, 0.72, f), shelf = smooth(-0.2, 0.08, f);
      const arid = smooth(0.56, 0.18, lat + n(x, y, 8) * 0.32);
      red = 10 + shelf * 18 + shore * (16 + 70 * arid + 38 * sand + high * 48);
      green = (45 + shelf * 80) * (1 - shore) + (92 + 25 * arid + high * 24 + 15 * n(x, y, 64)) * shore;
      blue = (99 + shelf * 69) * (1 - shore) + (69 + 11 * arid + high * 36) * shore;
    }
    d[i] = red * (1 - ice) + 208 * ice;
    d[i + 1] = green * (1 - ice) + 228 * ice;
    d[i + 2] = blue * (1 - ice) + 243 * ice;
  });
  if (mars) {
    const ctx = c.getContext('2d'), r = rng(657);
    for (let i = 0; i < 340; i++) {
      const x = r() * w, y = (0.06 + r() * 0.88) * w / 2, size = (0.001 + Math.pow(r(), 4) * 0.009) * w;
      ctx.fillStyle = 'rgba(67,30,17,.20)'; ctx.strokeStyle = 'rgba(255,186,124,.35)'; ctx.lineWidth = Math.max(0.5, w / 1000);
      for (const pos of [x, x > w / 2 ? x - w : x + w]) {
        ctx.beginPath(); ctx.arc(pos, y, size, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(pos, y, size, 0.4, 2.5); ctx.stroke();
      }
    }
  }
  return c;
}
