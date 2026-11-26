// physics.js — model terbang arcade: throttle, bank, pitch, stall, angin, bahan bakar.
// State pesawat murni data; step() murni fungsi (dt tetap) → gampang diuji &
// dipakai ulang oleh mode screenshot deterministik.
import { CFG } from './config.js';

export function createPlane() {
  return {
    // Posisi dunia (meter): x timur, z utara, alt meter di atas laut.
    x: CFG.runway.x,
    z: CFG.runway.z + CFG.runway.length / 2 - 40,
    alt: 0,
    heading: CFG.runway.heading, // radian, 0 = utara (-z)
    pitch: 0, // radian, + = hidung naik
    bank: 0, // radian, + = bank kanan
    speed: 0, // knot
    throttle: 0, // 0..100
    vspeed: 0, // m/detik, + = naik
    fuel: CFG.fuelMax,
    gearDown: true,
    onGround: true,
    crashed: false,
    landed: false,
    ringsPassed: 0,
    score: 0,
    timeSec: 0,
  };
}

// Satu langkah simulasi. `ctl` = { throttleUp, throttleDown, bankLeft, bankRight,
// pitchUp, pitchDown }. `groundH(x,z)` = tinggi terrain. Mengembalikan event:
// 'stall' | 'ring' | 'touchdown' | 'crash' | null (dipakai main.js & audio).
export function stepPlane(p, ctl, dt, groundH, nextRing) {
  if (p.crashed || p.landed) return null;
  p.timeSec += dt;

  // --- throttle ---
  const thrRate = 55; // %/detik
  if (ctl.throttleUp) p.throttle = Math.min(100, p.throttle + thrRate * dt);
  if (ctl.throttleDown) p.throttle = Math.max(0, p.throttle - thrRate * dt);

  // --- kecepatan: dorong mesin lawan drag ---
  const target = (p.throttle / 100) * CFG.maxSpeed;
  const accel = (target - p.speed) * 0.45 + (p.throttle / 100) * 6;
  p.speed = Math.max(0, p.speed + accel * dt);
  if (p.speed > CFG.maxSpeed) p.speed = CFG.maxSpeed;

  // --- bank → belok; bank kembali netral saat dilepas ---
  // Bank kanan (bank+) → heading bertambah (belok kanan, menuju timur).
  const bankTarget = ctl.bankLeft ? -CFG.maxBank : ctl.bankRight ? CFG.maxBank : 0;
  p.bank += (bankTarget - p.bank) * Math.min(1, 3.2 * dt);
  const turn = Math.sin(p.bank) * CFG.turnRate * Math.min(1, p.speed / 90);
  p.heading += turn * dt;

  // --- pitch: tombol I/K, plus otomatis naik saat cepat & throttle tinggi ---
  let pitchTarget = 0;
  if (ctl.pitchUp) pitchTarget = 0.22;
  if (ctl.pitchDown) pitchTarget = -0.28;
  if (!ctl.pitchUp && !ctl.pitchDown) {
    // Trim: pesawat cenderung naik pelan saat cepat, turun saat lambat.
    pitchTarget = p.speed > 95 ? 0.05 : p.speed < CFG.stallSpeed ? -0.06 : 0;
  }
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, 2.4 * dt);

  // --- gerak ---
  const stalled = p.speed < CFG.stallSpeed && !p.onGround;
  const climb = stalled ? -CFG.sinkRate : Math.sin(p.pitch) * CFG.climbRate * (p.speed / 90);
  p.vspeed = climb;
  const ms = p.speed * 0.514444; // knot → m/detik
  const dirX = Math.sin(p.heading);
  const dirZ = -Math.cos(p.heading);
  // Angin silang: dorong pelan ke timur (dari barat).
  const windX = (CFG.windKnots * 0.514444) * Math.sin((CFG.windFromDeg * Math.PI) / 180 + Math.PI);
  const windZ = (CFG.windKnots * 0.514444) * Math.cos((CFG.windFromDeg * Math.PI) / 180 + Math.PI);
  p.x += (dirX * ms + windX * 0.25) * dt;
  p.z += (dirZ * ms + windZ * 0.25) * dt;
  p.alt += climb * dt;

  // --- bahan bakar ---
  const burn = CFG.fuelBurnCruise + (CFG.fuelBurnFull - CFG.fuelBurnCruise) * (p.throttle / 100);
  p.fuel = Math.max(0, p.fuel - burn * dt);

  // --- cincin ---
  if (nextRing) {
    const dx = p.x - nextRing.x;
    const dz = p.z - nextRing.z;
    const da = p.alt - nextRing.alt;
    const dist = Math.sqrt(dx * dx + dz * dz + da * da);
    if (dist < CFG.ringRadius) {
      p.ringsPassed += 1;
      p.score += CFG.scoreRing;
      return 'ring';
    }
  }

  // --- tanah ---
  const ground = groundH(p.x, p.z);
  if (p.alt <= ground) {
    p.alt = ground;
    if (p.onGround) {
      // Masih di landasan / taxi: butuh kecepatan untuk lepas landas.
      if (p.speed > 78 && p.pitch > 0.02) {
        p.onGround = false;
        return 'takeoff';
      }
      return null;
    }
    // Menyentuh tanah saat terbang: mendarat atau crash.
    const onRunway = isOnRunway(p.x, p.z);
    const soft = Math.abs(p.vspeed) < 3.2 && p.speed < 105;
    if (onRunway && soft && p.gearDown) {
      p.landed = true;
      p.onGround = true;
      const softBonus = Math.round(
        CFG.scoreLandSoftMax * Math.max(0, 1 - Math.abs(p.vspeed) / 3.2),
      );
      const timeBonus = Math.max(
        0,
        Math.round(CFG.scoreTimeMax * Math.max(0, 1 - p.timeSec / (CFG.parTimeSec * 1.6))),
      );
      const fuelBonus = Math.round(p.fuel * CFG.scoreFuelMult);
      p.score += CFG.scoreLandBase + softBonus + timeBonus + fuelBonus;
      p.landingBreakdown = { softBonus, timeBonus, fuelBonus };
      return 'touchdown';
    }
    p.crashed = true;
    return 'crash';
  }

  // Lepas landas otomatis saat cukup cepat & pitch naik (jaga-jaga).
  if (p.onGround && p.speed > 78 && p.pitch > 0.02) {
    p.onGround = false;
    return 'takeoff';
  }

  // Bahan bakar habis di udara → meluncur turun sampai menyentuh tanah.
  if (p.fuel <= 0 && !p.onGround) {
    p.throttle = 0;
    p.speed = Math.max(48, p.speed - 8 * dt);
  }
  if (stalled) return 'stall';
  return null;
}

// Apakah (x,z) berada di atas landasan (persegi panjang berorientasi heading 0)?
export function isOnRunway(x, z) {
  const r = CFG.runway;
  const halfL = r.length / 2;
  const halfW = r.width / 2;
  return Math.abs(x - r.x) <= halfW + 6 && Math.abs(z - r.z) <= halfL;
}

// Arah (derajat 0-360) dari pesawat ke target — dipakai kompas HUD.
export function bearingTo(p, tx, tz) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

export function headingDeg(p) {
  let deg = ((p.heading * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  return deg;
}
