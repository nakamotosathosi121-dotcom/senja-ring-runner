// render.js — renderer pseudo-3D canvas 2D: langit, terrain heightfield per kolom,
// landasan, cincin, pohon, awan, pesawat (chase view) + efek.
// Proyeksi: scale = focal / fwd; roll kamera global via rotate(-bank).
import { CFG } from './config.js';
import { groundHeight, groundColor, mixHex } from './world.js';

const FOCAL = 760;
const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

// Proyeksi titik dunia ke layar. Mengembalikan null bila di belakang kamera.
export function project(cam, plane, wx, wz, walt) {
  const dx = wx - cam.x;
  const dz = wz - cam.z;
  const fwd = dx * Math.sin(plane.heading) - dz * Math.cos(plane.heading);
  if (fwd < 6) return null;
  const right = dx * Math.cos(plane.heading) + dz * Math.sin(plane.heading);
  const sx = CFG.viewW / 2 + (right / fwd) * FOCAL;
  const horizon = CFG.horizonY - Math.tan(plane.pitch) * FOCAL * 0.55;
  const sy = horizon + ((cam.alt - walt) / fwd) * FOCAL;
  return { sx, sy, fwd, horizon };
}

export function drawWorld(ctx, plane, world, dt, timeSec) {
  const P = CFG.palette;
  const W = CFG.viewW;
  const H = CFG.viewH;
  const cam = { x: plane.x, z: plane.z, alt: plane.alt + 6 };

  // ---------- langit ----------
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.horizonY + 120);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(0.55, P.skyMid);
  sky.addColorStop(1, P.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Laut dasar (di bawah horizon) sebelum terrain menutupinya.
  const sea = ctx.createLinearGradient(0, CFG.horizonY, 0, H);
  sea.addColorStop(0, P.sea);
  sea.addColorStop(1, P.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, CFG.horizonY, W, H - CFG.horizonY);

  // ---------- matahari (azimuth barat, 270°) ----------
  // Selisih bearing matahari vs heading pesawat → posisi layar.
  let headingDeg = ((plane.heading * 180) / Math.PI) % 360;
  if (headingDeg < 0) headingDeg += 360;
  const sunRel = wrapAngle(((270 - headingDeg) * Math.PI) / 180);
  if (Math.abs(sunRel) < 1.1) {
    const sx = W / 2 + Math.tan(sunRel) * FOCAL;
    const sy = CFG.horizonY - 46;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
    glow.addColorStop(0, 'rgba(255, 214, 140, 0.9)');
    glow.addColorStop(0.35, 'rgba(255, 123, 47, 0.45)');
    glow.addColorStop(1, 'rgba(255, 123, 47, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 160, sy - 160, 320, 320);
    ctx.fillStyle = P.sunCore;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, TAU);
    ctx.fill();
    ctx.fillStyle = P.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, TAU);
    ctx.fill();
  }

  // ---------- dunia miring mengikuti bank ----------
  ctx.save();
  ctx.translate(W / 2, CFG.horizonY);
  ctx.rotate(-plane.bank);
  ctx.translate(-W / 2, -CFG.horizonY);

  // ---------- awan (parallax: lapisan jauh digambar dulu) ----------
  drawClouds(ctx, plane, world.clouds);

  // ---------- terrain heightfield per kolom ----------
  drawTerrain(ctx, plane, cam);

  // ---------- landasan ----------
  drawRunway(ctx, plane, cam);

  // ---------- pohon + cincin, diurutkan jauh → dekat ----------
  drawProps(ctx, plane, cam, world, timeSec);

  ctx.restore();

  // ---------- pesawat (chase view, digambar level; dunia yang miring) ----------
  drawPlane(ctx, plane, timeSec);

  // ---------- efek kecepatan / crash / debu ----------
  drawEffects(ctx, plane, dt);
}

function drawClouds(ctx, plane, clouds) {
  const P = CFG.palette;
  const sorted = [...clouds].sort((a, b) => {
    const fa = project({ x: plane.x, z: plane.z, alt: 0 }, plane, a.x, a.z, a.alt);
    const fb = project({ x: plane.x, z: plane.z, alt: 0 }, plane, b.x, b.z, b.alt);
    return (fb ? fb.fwd : 0) - (fa ? fa.fwd : 0);
  });
  for (const c of sorted) {
    const p = project({ x: plane.x, z: plane.z, alt: plane.alt + 6 }, plane, c.x, c.z, c.alt);
    if (!p || p.fwd > 4200) continue;
    const w = (c.w / p.fwd) * FOCAL;
    if (w < 8) continue;
    const alpha = c.layer === 0 ? 0.5 : c.layer === 1 ? 0.65 : 0.8;
    ctx.fillStyle = `rgba(245, 234, 214, ${alpha})`;
    const h = w * 0.28;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, w / 2, h, 0, 0, TAU);
    ctx.ellipse(p.sx - w * 0.28, p.sy + h * 0.35, w * 0.3, h * 0.7, 0, 0, TAU);
    ctx.ellipse(p.sx + w * 0.3, p.sy + h * 0.3, w * 0.32, h * 0.75, 0, 0, TAU);
    ctx.fill();
  }
  void P;
}

function drawTerrain(ctx, plane, cam) {
  const W = CFG.viewW;
  const H = CFG.viewH;
  const P = CFG.palette;
  const r = CFG.runway;
  const yBuf = new Float32Array(W).fill(H);
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const horizon = CFG.horizonY - Math.tan(plane.pitch) * FOCAL * 0.55;
  // Irisan DEKAT → JAUH: irisan dekat menutup bagian bawah layar dulu,
  // irisan jauh hanya mengisi yang belum tertutup (yBuf = batas bawah tersisa).
  let fwd = 24;
  while (fwd < 2600) {
    const step = Math.max(5, fwd * 0.055);
    for (let sx = 0; sx < W; sx += 4) {
      const right = ((sx + 2 - W / 2) / FOCAL) * fwd;
      // Titik dunia pada irisan ini.
      const wx = cam.x + fwd * sinH + right * cosH;
      const wz = cam.z - fwd * cosH + right * sinH;
      const h = groundHeight(wx, wz);
      const sy = horizon + ((cam.alt - h) / fwd) * FOCAL;
      const top = Math.max(0, Math.min(H, sy));
      const bot = yBuf[sx];
      if (top < bot) {
        const nearRunway = Math.abs(wx - r.x) < r.width / 2 + 60 && Math.abs(wz - r.z) < r.length / 2 + 60;
        let col;
        if (h <= 0.5) {
          if (nearRunway) col = P.sand;
          else {
            // Laut membiru gelap GRADUAL dengan jarak — ambang keras fwd>1400
            // dulu membuat pita diagonal gelap saat kamera bank (v1 shot 2).
            const t = Math.min(1, Math.max(0, (fwd - 500) / 1500));
            col = mixHex(P.sea, P.seaDeep, t);
          }
        } else col = groundColor(h, wx, wz);
        ctx.fillStyle = col;
        ctx.fillRect(sx, top, 4, bot - top);
        // yBuf untuk kolom-kolom di strip ini.
        for (let k = 0; k < 4 && sx + k < W; k++) yBuf[sx + k] = top;
      }
    }
    fwd += step;
  }
}

// Proyeksi dengan fwd dijepit (dipakai landasan: sudut dekat bisa berada
// sedikit di belakang kamera — tetap digambar melebar ke bawah layar).
function projectClamped(cam, plane, wx, wz, walt) {
  const dx = wx - cam.x;
  const dz = wz - cam.z;
  const fwdRaw = dx * Math.sin(plane.heading) - dz * Math.cos(plane.heading);
  const fwd = Math.max(8, fwdRaw);
  const right = dx * Math.cos(plane.heading) + dz * Math.sin(plane.heading);
  const sx = CFG.viewW / 2 + (right / fwd) * FOCAL;
  const horizon = CFG.horizonY - Math.tan(plane.pitch) * FOCAL * 0.55;
  const sy = horizon + ((cam.alt - walt) / fwd) * FOCAL;
  return { sx, sy, fwd, horizon };
}

function drawRunway(ctx, plane, cam) {
  const P = CFG.palette;
  const r = CFG.runway;
  const halfL = r.length / 2;
  const halfW = r.width / 2;
  // Empat sudut landasan (heading 0: memanjang sumbu z).
  const corners = [
    projectClamped(cam, plane, r.x - halfW, r.z - halfL, 0),
    projectClamped(cam, plane, r.x + halfW, r.z - halfL, 0),
    projectClamped(cam, plane, r.x + halfW, r.z + halfL, 0),
    projectClamped(cam, plane, r.x - halfW, r.z + halfL, 0),
  ];
  ctx.fillStyle = P.runway;
  ctx.beginPath();
  ctx.moveTo(corners[0].sx, corners[0].sy);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].sx, corners[i].sy);
  ctx.closePath();
  ctx.fill();
  // Garis tengah putus-putus + ambang landasan.
  ctx.fillStyle = P.runwayLine;
  for (let d = -halfL + 40; d < halfL - 20; d += 80) {
    const a = projectClamped(cam, plane, r.x - 1.5, r.z + d, 0.4);
    const b = projectClamped(cam, plane, r.x + 1.5, r.z + d, 0.4);
    const c = projectClamped(cam, plane, r.x + 1.5, r.z + d + 34, 0.4);
    const e = projectClamped(cam, plane, r.x - 1.5, r.z + d + 34, 0.4);
    if (!a || !b || !c || !e) continue;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.lineTo(e.sx, e.sy);
    ctx.closePath();
    ctx.fill();
  }
  // Nomor landasan "18" di ujung dekat — hanya bila cukup jauh (kalau terlalu
  // dekat, proyeksinya membesar tak wajar) dan ukuran dijaga.
  const num = projectClamped(cam, plane, r.x, r.z + halfL - 60, 0.5);
  if (num && num.fwd > 150 && num.fwd < 1500) {
    const s = Math.min(56, Math.max(10, (FOCAL / num.fwd) * 14));
    ctx.fillStyle = P.runwayLine;
    ctx.font = `bold ${Math.round(s)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('18', num.sx, num.sy);
  }
}

function drawProps(ctx, plane, cam, world, timeSec) {
  const P = CFG.palette;
  const items = [];
  for (const t of world.trees) {
    const p = project(cam, plane, t.x, t.z, t.h);
    if (p && p.fwd > 20 && p.fwd < 2400) items.push({ kind: 'tree', p, t });
  }
  for (const ring of world.rings) {
    const p = project(cam, plane, ring.x, ring.z, ring.alt);
    if (p && p.fwd > 12) items.push({ kind: 'ring', p, ring });
  }
  items.sort((a, b) => b.p.fwd - a.p.fwd);
  for (const it of items) {
    if (it.kind === 'tree') {
      const size = (FOCAL / it.p.fwd) * 11 * it.t.s;
      if (size < 2 || it.p.sy > CFG.viewH + 20) continue;
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(it.p.sx - size * 0.06, it.p.sy - size * 0.35, size * 0.12, size * 0.35);
      ctx.fillStyle = it.t.s > 1.2 ? P.hill : P.fieldA;
      ctx.beginPath();
      ctx.moveTo(it.p.sx, it.p.sy - size * 1.15);
      ctx.lineTo(it.p.sx - size * 0.5, it.p.sy - size * 0.3);
      ctx.lineTo(it.p.sx + size * 0.5, it.p.sy - size * 0.3);
      ctx.closePath();
      ctx.fill();
    } else {
      const ring = it.ring;
      const rad = (FOCAL / it.p.fwd) * CFG.ringRadius;
      if (rad < 2) continue;
      // Bayangan di tanah di bawah cincin.
      const sh = project(cam, plane, ring.x, ring.z, 0);
      if (sh && sh.fwd > 12) {
        ctx.fillStyle = 'rgba(20, 40, 50, 0.25)';
        ctx.beginPath();
        ctx.ellipse(sh.sx, sh.sy, rad * 0.9, rad * 0.22, 0, 0, TAU);
        ctx.fill();
      }
      // Pilar cahaya untuk cincin aktif berikutnya.
      if (!ring.passed && world.nextRingIndex === ring.index) {
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3);
        ctx.strokeStyle = `rgba(255, 123, 47, ${0.25 + 0.3 * pulse})`;
        ctx.lineWidth = Math.max(2, rad * 0.06);
        ctx.beginPath();
        ctx.moveTo(it.p.sx, it.p.sy + rad);
        ctx.lineTo(it.p.sx, it.p.sy + rad * 3.2);
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, rad * 0.14);
      ctx.strokeStyle = ring.passed ? P.ringDone : P.ring;
      ctx.beginPath();
      ctx.arc(it.p.sx, it.p.sy, rad, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, rad * 0.05);
      ctx.strokeStyle = 'rgba(245, 234, 214, 0.9)';
      ctx.beginPath();
      ctx.arc(it.p.sx, it.p.sy, rad * 0.86, 0, TAU);
      ctx.stroke();
      // Label nomor cincin.
      if (rad > 14) {
        ctx.fillStyle = ring.passed ? P.ringDone : P.hudText;
        ctx.font = `bold ${Math.max(12, Math.round(rad * 0.5))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ring.index + 1), it.p.sx, it.p.sy - rad - 12);
        ctx.textBaseline = 'alphabetic';
      }
    }
  }
}

function drawPlane(ctx, plane, timeSec) {
  const P = CFG.palette;
  const cx = CFG.viewW / 2;
  const cy = 560;
  // Chase view dari belakang-atas (v2): hidung + baling-baling di ujung JAUH
  // (atas sprite), ekor + stabilizer di ujung DEKAT (bawah sprite), sayap
  // ber-dihedral naik ke ujung. v1 memakai denah tampak-atas (hidung & ekor
  // tertukar) sehingga terbaca bukan chase view.
  ctx.save();
  ctx.translate(cx, cy);
  // Pesawat sedikit naik/turun mengikuti pitch (visual saja).
  ctx.translate(0, -plane.pitch * 120);
  // Bayangan lembut di bawah sprite (kedalaman chase-view).
  ctx.fillStyle = 'rgba(10, 26, 34, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 92, 74, 10, 0, 0, TAU);
  ctx.fill();
  // Bayangan pesawat di tanah saat rendah.
  if (plane.alt < 120 && !plane.onGround) {
    ctx.fillStyle = 'rgba(20, 40, 50, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 150 + (120 - plane.alt), 46, 10, 0, 0, TAU);
    ctx.fill();
  }
  // --- baling-baling: cakram vertikal di hidung (ujung jauh, atas sprite) ---
  const spin = 0.25 + (plane.throttle / 100) * 0.75;
  const propGrad = ctx.createRadialGradient(0, -56, 2, 0, -56, 30);
  propGrad.addColorStop(0, `rgba(43, 43, 43, ${0.35 + spin * 0.3})`);
  propGrad.addColorStop(0.7, `rgba(43, 43, 43, ${0.12 + spin * 0.12})`);
  propGrad.addColorStop(1, 'rgba(43, 43, 43, 0)');
  ctx.fillStyle = propGrad;
  ctx.beginPath();
  ctx.ellipse(0, -56, 26, 30, 0, 0, TAU);
  ctx.fill();
  // --- sayap utama: dihedral naik ke ujung; sisi bawah lebih gelap ---
  ctx.fillStyle = '#d9c9a8'; // sisi bawah sayap (bayangan)
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.lineTo(-118, -18);
  ctx.lineTo(-118, -8);
  ctx.lineTo(-16, 20);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, 10);
  ctx.lineTo(118, -18);
  ctx.lineTo(118, -8);
  ctx.lineTo(16, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.planeCream; // sisi atas sayap (terang)
  ctx.beginPath();
  ctx.moveTo(-16, 2);
  ctx.lineTo(-118, -26);
  ctx.lineTo(-118, -18);
  ctx.lineTo(-16, 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, 2);
  ctx.lineTo(118, -26);
  ctx.lineTo(118, -18);
  ctx.lineTo(16, 10);
  ctx.closePath();
  ctx.fill();
  // Ujung sayap merah.
  ctx.fillStyle = P.planeRed;
  ctx.beginPath();
  ctx.moveTo(-118, -26);
  ctx.lineTo(-108, -24);
  ctx.lineTo(-108, -8);
  ctx.lineTo(-118, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(118, -26);
  ctx.lineTo(108, -24);
  ctx.lineTo(108, -8);
  ctx.lineTo(118, -8);
  ctx.closePath();
  ctx.fill();
  // --- badan: pendek & melebar ke ekor (dekat kamera), meruncing ke hidung ---
  ctx.fillStyle = P.planeCream;
  ctx.beginPath();
  ctx.moveTo(-9, -56);
  ctx.quadraticCurveTo(-16, -20, -20, 22);
  ctx.quadraticCurveTo(-22, 44, -14, 52);
  ctx.quadraticCurveTo(0, 58, 14, 52);
  ctx.quadraticCurveTo(22, 44, 20, 22);
  ctx.quadraticCurveTo(16, -20, 9, -56);
  ctx.quadraticCurveTo(0, -62, -9, -56);
  ctx.closePath();
  ctx.fill();
  // Sisi kanan badan lebih gelap (matahari senja dari barat = kiri).
  ctx.fillStyle = 'rgba(120, 84, 48, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(14, -20, 18, 22);
  ctx.quadraticCurveTo(20, 44, 13, 52);
  ctx.quadraticCurveTo(4, 56, 0, 56);
  ctx.closePath();
  ctx.fill();
  // Garis punggung merah (dari ekor ke kanopi).
  ctx.fillStyle = P.planeRed;
  ctx.beginPath();
  ctx.moveTo(-3, 50);
  ctx.lineTo(3, 50);
  ctx.lineTo(3, -6);
  ctx.lineTo(-3, -6);
  ctx.closePath();
  ctx.fill();
  // Kanopi (jendela kokpit, mengkilap).
  ctx.fillStyle = '#274b5f';
  ctx.beginPath();
  ctx.ellipse(0, -22, 12, 15, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 234, 214, 0.65)';
  ctx.beginPath();
  ctx.ellipse(-4, -27, 4, 6, -0.4, 0, TAU);
  ctx.fill();
  // Spinner (kerucut hidung) — di atas badan.
  ctx.fillStyle = P.planeRed;
  ctx.beginPath();
  ctx.arc(0, -56, 5, 0, TAU);
  ctx.fill();
  // --- ekor (paling dekat kamera, bawah sprite): stabilizer + sirip ---
  ctx.fillStyle = P.planeRed;
  ctx.beginPath();
  ctx.moveTo(-14, 40);
  ctx.lineTo(-78, 28);
  ctx.lineTo(-78, 38);
  ctx.lineTo(-14, 48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 40);
  ctx.lineTo(78, 28);
  ctx.lineTo(78, 38);
  ctx.lineTo(14, 48);
  ctx.closePath();
  ctx.fill();
  // Sirip vertikal: segitiga merah naik dari ekor (terlihat dari belakang).
  ctx.fillStyle = P.planeRed;
  ctx.beginPath();
  ctx.moveTo(-9, 46);
  ctx.lineTo(0, 2);
  ctx.lineTo(9, 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.planeCream;
  ctx.beginPath();
  ctx.moveTo(-3, 40);
  ctx.lineTo(0, 14);
  ctx.lineTo(3, 40);
  ctx.closePath();
  ctx.fill();
  // Lampu navigasi: merah kiri, hijau kanan (ujung sayap), strobo putih ekor.
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-118, -17, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#37e07a';
  ctx.beginPath();
  ctx.arc(118, -17, 4, 0, TAU);
  ctx.fill();
  if (Math.sin(timeSec * 4) > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 54, 3.5, 0, TAU);
    ctx.fill();
  }
  // Roda pendarat (turun saat gearDown) — di bawah badan, dekat ekor.
  if (plane.gearDown) {
    ctx.fillStyle = P.planeDark;
    ctx.fillRect(-16, 52, 6, 14);
    ctx.fillRect(10, 52, 6, 14);
    ctx.beginPath();
    ctx.arc(-13, 68, 6, 0, TAU);
    ctx.arc(13, 68, 6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawEffects(ctx, plane, dt) {
  void dt;
  const P = CFG.palette;
  // Speed lines saat cepat.
  if (plane.speed > 130 && !plane.onGround) {
    ctx.strokeStyle = 'rgba(245, 234, 214, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 120 + i * 110 + ((plane.speed * 7 + i * 53) % 90);
      const x0 = i % 2 === 0 ? 30 : CFG.viewW - 30;
      const len = 40 + plane.speed * 0.25;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(i % 2 === 0 ? x0 + len : x0 - len, y + 6);
      ctx.stroke();
    }
  }
  // Asap saat crash.
  if (plane.crashed) {
    ctx.fillStyle = 'rgba(60, 60, 60, 0.4)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(CFG.viewW / 2 - 30 + i * 16, 520 - i * 14, 16 + i * 5, 0, TAU);
      ctx.fill();
    }
  }
  // Debu saat touchdown.
  if (plane.landed) {
    ctx.fillStyle = 'rgba(232, 201, 138, 0.5)';
    ctx.beginPath();
    ctx.ellipse(CFG.viewW / 2 - 40, 640, 40, 10, 0, 0, TAU);
    ctx.ellipse(CFG.viewW / 2 + 40, 640, 40, 10, 0, 0, TAU);
    ctx.fill();
  }
  void P;
}
