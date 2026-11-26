// world.js — dunia prosedural: terrain heightfield, cincin, landasan, pohon, awan.
// Semua dari seed tetap (CFG.worldSeed) → sama di tiap run & tiap screenshot.
import { CFG } from './config.js';
import { mulberry32, smoothNoise2, hash2 } from './rng.js';

// Tinggi terrain (meter) di (x, z). Laut = 0. Pulau utama di sekitar landasan,
// pulau-pulau kecil tersebar; bukit naik ke utara & timur.
export function groundHeight(x, z) {
  // Pulau utama: gumpalan halus di sekitar (0,0).
  const dMain = Math.sqrt(x * x + z * z);
  const island = 26 * Math.max(0, 1 - dMain / 1500) ** 1.4;
  // Bukit: noise skala besar, hanya di atas pulau.
  const hills = 22 * Math.max(0, smoothNoise2(x * 0.0011 + 7, z * 0.0011 + 3));
  // Pulau kecil di timur laut & barat daya.
  const dNE = Math.hypot(x - 1600, z + 900);
  const isleNE = 16 * Math.max(0, 1 - dNE / 520) ** 1.6;
  const dSW = Math.hypot(x + 1400, z - 1100);
  const isleSW = 13 * Math.max(0, 1 - dSW / 460) ** 1.6;
  const h = island + hills * Math.max(0, 1 - dMain / 1600) + isleNE + isleSW;
  // Landasan harus datar: ratakan di sekitar runway.
  const r = CFG.runway;
  const dx = Math.abs(x - r.x);
  const dz = Math.abs(z - r.z);
  if (dx < r.width / 2 + 60 && dz < r.length / 2 + 60) return 0;
  return Math.max(0, h);
}

export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`;
}

// Terangkan/gelapkan warna hex dengan faktor f (1 = sama).
export function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// Warna terrain dari ketinggian: pasir pantai → sawah → bukit.
// Transisi DIBLEND (bukan ambang keras) + variasi butir halus — ambang keras
// dulu membuat garis/teras bertingkat di render per-kolom (v1 shot 3).
export function groundColor(h, x, z) {
  const P = CFG.palette;
  // Petak sawah: pola kotak dari noise.
  const patch = smoothNoise2(Math.floor(x / 260) * 1.7 + 11, Math.floor(z / 260) * 1.7 + 5);
  // Butir halus: variasi kecerahan per petak ~53 m (tekstur tanah).
  // Amplitudo dijaga kecil (0.03): 0.05 membuat petak-petak kasar di shot 3.
  const grain = hash2(Math.floor(x / 53), Math.floor(z / 53));
  const bright = 1 + grain * 0.03;
  const field = patch > 0 ? P.fieldA : P.fieldB;
  let base;
  if (h < 1.0) base = P.sand;
  else if (h < 2.5) base = mixHex(P.sand, field, (h - 1.0) / 1.5);
  else if (h < 14) base = field;
  else if (h < 26) base = mixHex(field, P.hill, (h - 14) / 12);
  else base = mixHex(P.hill, P.hillFar, Math.min(1, (h - 26) / 14));
  return shadeHex(base, bright);
}

// Daftar cincin dunia (salinan CFG + status).
export function buildRings() {
  return CFG.rings.map((r, i) => ({ ...r, index: i, passed: false }));
}

// Pohon: posisi deterministik di darat (h > 2), di luar landasan & cincin.
export function buildTrees(count = 260) {
  const rand = mulberry32(CFG.worldSeed + 101);
  const trees = [];
  let guard = 0;
  while (trees.length < count && guard < count * 40) {
    guard++;
    const x = (rand() * 2 - 1) * 2400;
    const z = (rand() * 2 - 1) * 2400;
    const h = groundHeight(x, z);
    if (h < 2.5) continue;
    const r = CFG.runway;
    if (Math.abs(x - r.x) < r.width / 2 + 40 && Math.abs(z - r.z) < r.length / 2 + 40) continue;
    trees.push({ x, z, h, s: 0.7 + rand() * 0.9 });
  }
  return trees;
}

// Awan: gumpalan elips di ketinggian 260–420 m, parallax berlapis.
export function buildClouds(count = 26) {
  const rand = mulberry32(CFG.worldSeed + 202);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (rand() * 2 - 1) * 3800,
      z: (rand() * 2 - 1) * 3800,
      alt: 260 + rand() * 160,
      w: 120 + rand() * 220,
      layer: i % 3, // 0 jauh, 2 dekat
    });
  }
  return clouds;
}

// Jarak & arah ke cincin aktif berikutnya (atau landasan bila semua lolos).
export function nextTarget(plane, rings) {
  const next = rings.find((r) => !r.passed);
  if (next) return { kind: 'ring', x: next.x, z: next.z, alt: next.alt, index: next.index };
  return { kind: 'runway', x: CFG.runway.x, z: CFG.runway.z, alt: 0, index: -1 };
}
