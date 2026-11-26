// shots.js — pose screenshot deterministik (?shot=1..4).
// Mengatur state pesawat + dunia ke momen tetap, lalu main.js me-render SATU
// frame dari state itu — jadi screenshot adalah render asli kode game sendiri,
// dapat direproduksi kapan saja dengan parameter yang sama.
import { CFG } from './config.js';
import { createPlane } from './physics.js';

// Mengembalikan { plane, rings, message, submessage } siap render.
export function poseForShot(n) {
  const plane = createPlane();
  const rings = CFG.rings.map((r, i) => ({ ...r, index: i, passed: false }));
  const base = { message: '', submessage: '' };

  if (n === 1) {
    // START — di landasan, mesin meraung, landasan lurus di depan.
    plane.throttle = 82;
    plane.speed = 64;
    plane.onGround = true;
    plane.alt = 0;
    return { plane, rings, ...base, message: 'W / ↑ THROTTLE — LEPAS LANDAS', submessage: 'Tembus 6 cincin, lalu mendarat kembali' };
  }
  if (n === 2) {
    // MANUVER — bank 20° menuju cincin 6, di atas pulau utama; cincin DI
    // TENGAH frame, landasan tampak di kejauhan. (v1: cincin 2 di tepi frame
    // di atas laut + pita diagonal gelap — diperbaiki di v2.)
    plane.x = 600;
    plane.z = 1200;
    plane.alt = 135;
    plane.heading = -0.588; // belok kiri menuju cincin 6 (400, 900)
    plane.bank = 0.35; // ~20°
    plane.pitch = 0.04;
    plane.speed = 128;
    plane.throttle = 68;
    plane.onGround = false;
    plane.fuel = 88;
    plane.ringsPassed = 5;
    plane.score = 500;
    for (let i = 0; i < 5; i++) rings[i].passed = true;
    return { plane, rings, ...base, message: '', submessage: '' };
  }
  if (n === 3) {
    // APPROACH — final ke landasan, ketinggian rendah, roda turun.
    // Cukup dekat (520 m) supaya landasan terbaca besar di frame.
    plane.x = -10;
    plane.z = 520;
    plane.alt = 28;
    plane.heading = 0; // menghadap utara → landasan (z=0) lurus di depan
    plane.pitch = -0.05;
    plane.speed = 88;
    plane.throttle = 30;
    plane.onGround = false;
    plane.gearDown = true;
    plane.fuel = 41;
    plane.ringsPassed = 6;
    plane.score = 600;
    for (const r of rings) r.passed = true;
    return { plane, rings, ...base, message: 'FINAL APPROACH — JAGA KECEPATAN', submessage: 'Turun pelan, sentuh landasan dengan lembut' };
  }
  // n === 4 — FINISH — touchdown, misi selesai + panel skor.
  plane.x = 0;
  plane.z = 60;
  plane.alt = 0;
  plane.heading = 0;
  plane.speed = 0;
  plane.throttle = 0;
  plane.onGround = true;
  plane.landed = true;
  plane.fuel = 34;
  plane.ringsPassed = 6;
  plane.score = 600 + 300 + 180 + 68 + 120; // cincin + landing + lembut + fuel + waktu
  plane.landingBreakdown = { softBonus: 180, timeBonus: 120, fuelBonus: 68 };
  for (const r of rings) r.passed = true;
  // Panel skor (drawDonePanel) sudah menampilkan MISSION COMPLETE — HUD tidak
  // perlu mengulanginya di bawah pesawat.
  return { plane, rings, ...base, message: '', submessage: '' };
}

// Daftar pose yang tersedia (dipakai main.js & dokumentasi).
export const SHOT_COUNT = 4;
